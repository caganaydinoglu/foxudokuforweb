// Web Push aboneliği + Firestore kaydı.
//
// Akış:
//   1. Ayarlarda hatırlatıcı açılır (kullanıcı hareketi) → izin istenir.
//   2. Service worker'a push aboneliği yapılır (VAPID).
//   3. Abonelik + tercihler Firestore'a `push_subscriptions/{sha256(endpoint)}`
//      olarak yazılır. Gönderici (scheduler/) bu koleksiyonu okur.
//
// Gizlilik: e-posta/uid saklanmaz. Yalnızca push endpoint'i, saat dilimi,
// dil, seri sayısı ve "bugün oynadı mı" bilgisi tutulur.
import { VAPID_PUBLIC_KEY } from '../config/push'
import { getFirestoreDb, isFirebaseConfigured } from './firebase'

export const PUSH_COLLECTION = 'push_subscriptions'

export type PushSetupResult = 'granted' | 'denied' | 'unsupported' | 'error'

export interface PushPrefs {
  /** Yerel saat, "20:00" biçiminde. */
  reminderTime: string
  /** i18n dil kodu (ör. "tr"). Bildirim metni bu dilde gönderilir. */
  language: string
  /** Korunacak seri (0 ise gönderici bildirim yollamaz). */
  streak: number
  /** Seri dondurma sayısı — mesajı yumuşatır. */
  freezes: number
  /** Bugün başarılı oyun varsa yerel gün anahtarı, yoksa null. */
  lastSuccessDay: string | null
}

/** Tarayıcı/cihaz Web Push'u destekliyor mu? */
export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

/** iOS/iPadOS mı? (bildirim için ana ekrana eklenmesi gerekir) */
export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
}

/** iOS'ta uygulama ana ekrana eklenmiş (standalone) mi? */
export function isIosStandalone(): boolean {
  if (typeof window === 'undefined' || !isIos()) return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches
}

/** Tarayıcının mevcut bildirim izni. Desteklenmiyorsa "unsupported". */
export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported'
  return Notification.permission
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Tarayıcı push servisi yanıt vermezse sonsuza kadar beklemeyi önler. */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => window.setTimeout(() => reject(new Error(message)), ms)),
  ])
}

/**
 * Aktif service worker kaydını bekler. Geliştirme sunucusunda PWA kapalıyken
 * `ready` hiç çözülmeyebilir; bu yüzden zaman aşımı vardır.
 */
async function getRegistration(timeoutMs = 8000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
    ])
  } catch {
    return null
  }
}

async function writeSubscription(
  subscription: PushSubscription,
  prefs: PushPrefs,
  enabled: boolean,
): Promise<void> {
  const db = await getFirestoreDb()
  if (!db) throw new Error('firebase-not-configured')
  const json = subscription.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('invalid-subscription')
  }
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
  const id = await sha256Hex(json.endpoint)
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  await setDoc(
    doc(db, PUSH_COLLECTION, id),
    {
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      timezone,
      reminderTime: prefs.reminderTime,
      language: prefs.language,
      streak: prefs.streak,
      freezes: prefs.freezes,
      lastSuccessLocalDay: prefs.lastSuccessDay,
      enabled,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

/**
 * Hatırlatıcıyı açar: izin ister, push aboneliği kurar ve Firestore'a yazar.
 * Kullanıcı hareketiyle (toggle tıklaması) çağrılmalıdır.
 */
export async function subscribeToPush(prefs: PushPrefs): Promise<PushSetupResult> {
  if (!isFirebaseConfigured || !VAPID_PUBLIC_KEY) return 'unsupported'
  if (!isPushSupported()) return 'unsupported'
  try {
    const permission =
      Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    if (permission !== 'granted') return 'denied'

    const reg = await getRegistration()
    if (!reg) return 'error'

    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      // İlk abonelik tarayıcının push servisine bağlanır; birkaç saniye (bazen
      // ~30 sn) sürebilir. Sonsuza kadar beklemesin.
      sub = await withTimeout(
        reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        }),
        45_000,
        'push-subscribe-timeout',
      )
    }
    await writeSubscription(sub, prefs, true)
    return 'granted'
  } catch (error) {
    // Kullanıcıya "kurulamadı" denir; teşhis için konsola yaz (gizli veri yok).
    console.warn('[push] abonelik kurulamadı:', error)
    return 'error'
  }
}

/**
 * Mevcut aboneliğin tercihlerini günceller (saat, dil, seri, bugün oynadı mı).
 * İzin yoksa sessizce çıkar. Abonelik yoksa yeni abonelik OLUŞTURMAZ —
 * o yalnızca kullanıcı hareketiyle (subscribeToPush) yapılır.
 */
export async function syncPushSubscription(prefs: PushPrefs): Promise<void> {
  if (!isFirebaseConfigured || !VAPID_PUBLIC_KEY) return
  if (!isPushSupported() || Notification.permission !== 'granted') return
  const reg = await getRegistration()
  if (!reg) return
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return
  await writeSubscription(sub, prefs, true).catch(() => {})
}

/** İzin geri alınmışsa göndericiyi durdur (belgeyi silmeden enabled=false). */
export async function markPushDisabled(): Promise<void> {
  if (!isFirebaseConfigured) return
  const reg = await getRegistration()
  if (!reg) return
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return
  const json = sub.toJSON()
  if (!json.endpoint) return
  try {
    const db = await getFirestoreDb()
    if (!db) return
    const { doc, updateDoc, serverTimestamp } = await import('firebase/firestore')
    await updateDoc(doc(db, PUSH_COLLECTION, await sha256Hex(json.endpoint)), {
      enabled: false,
      updatedAt: serverTimestamp(),
    })
  } catch {
    /* belge yoksa yoksay */
  }
}

/** Hatırlatıcıyı kapatır: Firestore belgesini siler ve aboneliği iptal eder. */
export async function disablePush(): Promise<void> {
  if (!isFirebaseConfigured) return
  const reg = await getRegistration()
  if (!reg) return
  const sub = await reg.pushManager.getSubscription()
  if (!sub) return
  const json = sub.toJSON()
  if (json.endpoint) {
    try {
      const db = await getFirestoreDb()
      if (db) {
        const { doc, deleteDoc } = await import('firebase/firestore')
        await deleteDoc(doc(db, PUSH_COLLECTION, await sha256Hex(json.endpoint)))
      }
    } catch {
      /* yoksay */
    }
  }
  await sub.unsubscribe().catch(() => {})
}

/** Yerel test bildirimi (push sunucusunu atlar; SW'nin gösterebildiğini doğrular). */
export async function showTestNotification(title: string, body: string): Promise<boolean> {
  if (!isPushSupported() || Notification.permission !== 'granted') return false
  const reg = await getRegistration()
  if (!reg) return false
  try {
    await reg.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: 'foxudoku-test',
    })
    return true
  } catch {
    return false
  }
}
