// FOXUDOKU — akşam seri hatırlatıcısı göndericisi.
//
// GitHub Actions tarafından 30 dakikada bir çalıştırılır. Firestore'daki
// `push_subscriptions` belgelerini okur, yerel saati seçilen hatırlatma
// saatini geçmiş ve bugün henüz oynanmamış olanlara Web Push gönderir.
//
// Gerekli ortam değişkenleri:
//   FIREBASE_SERVICE_ACCOUNT  service account JSON (tek satır)
//   VAPID_PUBLIC_KEY          istemcideki genel anahtar
//   VAPID_PRIVATE_KEY         gizli anahtar (yalnızca secret)
//   VAPID_SUBJECT             mailto:... veya https://...
//
// İsteğe bağlı:
//   DRY_RUN=1                 göndermez, yalnızca loglar
//   FORCE=1                   zaman/seri kontrollerini atlar (dikkat!)
//   ONLY_DOC=<docId>          yalnızca tek belgeyi işler (test)
//   ONLY_ENDPOINT=<url>       yalnızca tek endpoint'i işler (test)
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import admin from 'firebase-admin'
import webpush from 'web-push'
import { shouldSend, interpolate, localParts } from './reminder-logic.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const i18nDir = join(here, '..', 'src', 'i18n')

const DRY_RUN = process.env.DRY_RUN === '1' || process.argv.includes('--dry-run')
const FORCE = process.env.FORCE === '1' || process.argv.includes('--force')
const ONLY_DOC = process.env.ONLY_DOC ?? ''
const ONLY_ENDPOINT = process.env.ONLY_ENDPOINT ?? ''

const VAPID_PUBLIC_KEY = (process.env.VAPID_PUBLIC_KEY ?? '').trim()
const VAPID_PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY ?? '').trim()
const VAPID_SUBJECT = (process.env.VAPID_SUBJECT ?? 'mailto:aydinoglucagan@gmail.com').trim()
const SERVICE_ACCOUNT_RAW = process.env.FIREBASE_SERVICE_ACCOUNT ?? ''

function fail(message) {
  console.error(`✖ ${message}`)
  process.exit(1)
}

if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  fail('VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY eksik.')
}
if (!SERVICE_ACCOUNT_RAW) {
  fail('FIREBASE_SERVICE_ACCOUNT eksik (service account JSON).')
}

let serviceAccount
try {
  serviceAccount = JSON.parse(SERVICE_ACCOUNT_RAW)
} catch {
  fail('FIREBASE_SERVICE_ACCOUNT geçerli JSON değil.')
}

// Gizli olmayan kimlik alanları: yanlış proje/hesap teşhisinde işe yarar.
console.log(
  `service account: ${serviceAccount.client_email ?? '?'} (proje: ${serviceAccount.project_id ?? '?'})`,
)

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) })
const db = admin.firestore()

// ── Bildirim metinleri (i18n dosyalarından) ─────────────────────────────────
function loadMessages() {
  const out = {}
  const load = (code, path) => {
    if (!existsSync(path)) return
    try {
      const json = JSON.parse(readFileSync(path, 'utf8'))
      const reminder = json.reminder ?? {}
      out[code] = {
        title: reminder.pushTitle ?? '',
        body: reminder.pushBody ?? '',
        bodyFreeze: reminder.pushBodyFreeze ?? '',
      }
    } catch (error) {
      console.warn(`! ${code} mesajları okunamadı: ${error.message}`)
    }
  }
  load('tr', join(i18nDir, 'tr.json'))
  load('en', join(i18nDir, 'en.json'))
  const languagesDir = join(i18nDir, 'languages')
  if (existsSync(languagesDir)) {
    for (const file of readdirSync(languagesDir).filter((f) => f.endsWith('.json'))) {
      load(file.replace(/\.json$/, ''), join(languagesDir, file))
    }
  }
  return out
}

const messages = loadMessages()

function messageFor(language, streak, freezes) {
  const base = messages[language] ?? {}
  const fallback = messages.en ?? messages.tr ?? {}
  const pick = (key) => base[key] || fallback[key] || ''
  const useFreeze = Number(freezes) > 0
  const template = useFreeze ? pick('bodyFreeze') : pick('body')
  return {
    title: pick('title') || 'FOXUDOKU',
    body: interpolate(template, { streak }),
  }
}

// ── Ana döngü ───────────────────────────────────────────────────────────────
async function main() {
  const now = new Date()
  const snapshot = await db.collection('push_subscriptions').where('enabled', '==', true).get()
  console.log(`taranan abonelik: ${snapshot.size}`)

  let sent = 0
  let skipped = 0
  let removed = 0
  let failed = 0

  for (const docSnap of snapshot.docs) {
    if (ONLY_DOC && docSnap.id !== ONLY_DOC) {
      skipped++
      continue
    }
    const data = docSnap.data() ?? {}
    if (ONLY_ENDPOINT && data.endpoint !== ONLY_ENDPOINT) {
      skipped++
      continue
    }

    const subscription = {
      endpoint: data.endpoint,
      keys: data.keys,
    }
    if (!subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
      skipped++
      continue
    }

    const timeZone = data.timezone || 'UTC'
    const streak = Number(data.streak) || 0
    const freezes = Number(data.freezes) || 0

    const due =
      FORCE ||
      shouldSend({
        now,
        timeZone,
        reminderTime: data.reminderTime,
        lastSentDay: data.lastSentLocalDay ?? null,
        lastSuccessDay: data.lastSuccessLocalDay ?? null,
        streak,
        freezes,
      })

    if (!due) {
      skipped++
      continue
    }

    const message = messageFor(data.language || 'tr', streak, freezes)
    const payload = JSON.stringify({
      title: message.title,
      body: message.body,
      url: '/',
      tag: 'foxudoku-streak',
    })

    const shortId = docSnap.id.slice(0, 10)

    if (DRY_RUN) {
      console.log(`[dry-run] ${shortId} (${data.language || 'tr'}) → ${message.title} | ${message.body}`)
      sent++
      continue
    }

    try {
      await webpush.sendNotification(subscription, payload, {
        TTL: 60 * 60,
        urgency: 'normal',
      })
      sent++
      const local = localParts(now, timeZone)
      await docSnap.ref.set(
        {
          lastSentLocalDay: local.day,
          lastSentAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true },
      )
      console.log(`✓ ${shortId} (${data.language || 'tr'}, ${local.day}) gönderildi`)
    } catch (error) {
      const status = error?.statusCode
      if (status === 404 || status === 410) {
        // Abonelik ölmüş: belgeyi temizle.
        await docSnap.ref.delete().catch(() => {})
        removed++
        console.log(`– ${shortId} abonelik geçersiz, silindi`)
      } else {
        failed++
        console.error(`✖ ${shortId} gönderilemedi: ${status ?? ''} ${error?.message ?? error}`)
      }
    }
  }

  console.log(
    `bitti: gönderilen=${sent} atlanan=${skipped} silinen=${removed} hata=${failed}` +
      (DRY_RUN ? ' (dry-run)' : '') +
      (FORCE ? ' (force)' : ''),
  )
}

main().catch((error) => {
  const code = error?.code
  const message = String(error?.message ?? error)
  if (code === 7 || /PERMISSION_DENIED/.test(message)) {
    console.error(
      '✖ Firestore izni yok. Service account\'a "Cloud Datastore User" (veya "Firebase Admin SDK Administrator Service Agent") rolü gerekli.',
    )
    console.error(
      '  Google Cloud Console → IAM & Admin → IAM: service account satırına rolü ekle. Ayrıntı: docs/STREAK-REMINDERS.md',
    )
  }
  console.error('✖ beklenmeyen hata:', error)
  process.exit(1)
})
