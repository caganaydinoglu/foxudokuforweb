// Firebase Auth (Google) + Firestore senkronu.
// Android'deki FirebaseManager'ın web karşılığı:
// koleksiyon: users/{uid}/game_stats, docId: `${timestamp}_${gridSize}_${score}`
// Firebase SDK lazy-load edilir — giriş yapılmadıkça ana pakete girmez.
import type { FirebaseApp } from 'firebase/app'
import type { Auth, User } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'
import { replaceStats, type GameStat } from './stats'
import { mergeWallets, parseWallet, type Wallet } from './wallet'
import { parseSettings, settingsUpdatedAt, type AppSettings } from './settings'
import i18n from '../i18n'

export interface AuthUser {
  uid: string
  displayName: string | null
  email: string | null
  photoUrl: string | null
}

function env(name: string): string {
  return (import.meta.env[name] as string | undefined ?? '').trim()
}

export const isFirebaseConfigured =
  env('VITE_FIREBASE_API_KEY').length > 0 &&
  env('VITE_FIREBASE_AUTH_DOMAIN').length > 0 &&
  env('VITE_FIREBASE_PROJECT_ID').length > 0

let app: FirebaseApp | null = null
let auth: Auth | null = null
let db: Firestore | null = null
let loadPromise: Promise<{ auth: Auth; db: Firestore } | null> | null = null

function getFirebase(): Promise<{ auth: Auth; db: Firestore } | null> {
  if (!isFirebaseConfigured) return Promise.resolve(null)
  if (auth && db) return Promise.resolve({ auth, db })
  if (!loadPromise) {
    loadPromise = (async () => {
      try {
        const { initializeApp, getApps } = await import('firebase/app')
        if (!app) {
          app =
            getApps().length > 0
              ? getApps()[0]!
              : initializeApp({
                  apiKey: env('VITE_FIREBASE_API_KEY'),
                  authDomain: env('VITE_FIREBASE_AUTH_DOMAIN'),
                  projectId: env('VITE_FIREBASE_PROJECT_ID'),
                  storageBucket: env('VITE_FIREBASE_STORAGE_BUCKET') || undefined,
                  messagingSenderId: env('VITE_FIREBASE_MESSAGING_SENDER_ID') || undefined,
                  appId: env('VITE_FIREBASE_APP_ID') || undefined,
                })
        }
        const { getAuth } = await import('firebase/auth')
        const { getFirestore } = await import('firebase/firestore')
        auth = getAuth(app)
        db = getFirestore(app)
        return { auth, db }
      } catch {
        loadPromise = null
        return null
      }
    })()
  }
  return loadPromise
}

// Ek modüller (ör. düello) için Firestore erişimi. Yapılandırma yoksa null.
export async function getFirestoreDb(): Promise<Firestore | null> {
  const fb = await getFirebase()
  return fb ? fb.db : null
}

export function toAuthUser(u: User): AuthUser {  return {
    uid: u.uid,
    displayName: u.displayName ?? u.email?.split('@')[0] ?? i18n.t('auth.defaultUser'),
    email: u.email,
    photoUrl: u.photoURL,
  }
}

export function subscribeAuth(cb: (u: AuthUser | null) => void): () => void {
  if (!isFirebaseConfigured) return () => {}
  let unsub: (() => void) | null = null
  let cancelled = false
  void (async () => {
    const fb = await getFirebase()
    if (!fb || cancelled) return
    const { onAuthStateChanged } = await import('firebase/auth')
    if (cancelled) return
    unsub = onAuthStateChanged(fb.auth, (u) => cb(u ? toAuthUser(u) : null))
  })()
  return () => {
    cancelled = true
    unsub?.()
  }
}

export async function signInWithGoogle(): Promise<AuthUser> {
  const fb = await getFirebase()
  if (!fb) throw new Error(i18n.t('errors.notConfigured'))
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth')
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    const cred = await signInWithPopup(fb.auth, provider)
    return toAuthUser(cred.user)
  } catch (e: unknown) {
    const code = (e as { code?: string })?.code ?? ''
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error(i18n.t('errors.signInCancelled'))
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(i18n.t('errors.popupBlocked'))
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(i18n.t('errors.domainNotAuthorized'))
    }
    if (code === 'auth/network-request-failed' || !navigator.onLine) {
      throw new Error(i18n.t('errors.offlineSignIn'))
    }
    throw new Error(i18n.t('errors.signInFailed'))
  }
}

/**
 * ⚠️ SADECE TEST: e-posta + parola ile giriş (gizli test girişi).
 * Google oturumu headless tarayıcıda açılamadığı için eklendi; canlı
 * Firestore/oda davranışını gerçek hesaplarla test edebilmek için.
 * Hesap AÇMAZ (createUser yok) ve yetki yükseltmez — normal bir oturumdur.
 * Arayüzü: src/components/TestLoginDialog.tsx (yalnızca gizli dokunuşla açılır).
 */
export async function signInWithEmailPassword(email: string, password: string): Promise<AuthUser> {
  const fb = await getFirebase()
  if (!fb) throw new Error(i18n.t('errors.notConfigured'))
  const { signInWithEmailAndPassword } = await import('firebase/auth')
  const cred = await signInWithEmailAndPassword(fb.auth, email.trim(), password)
  return toAuthUser(cred.user)
}

export async function signOutUser(): Promise<void> {
  const fb = await getFirebase()
  if (!fb) return
  const { signOut } = await import('firebase/auth')
  await signOut(fb.auth)
}

function statDoc(stat: { timestamp: number; gridSize: number; score: number }) {
  return `${stat.timestamp}_${stat.gridSize}_${stat.score}`
}

/** Kayda yazılacak istatistik alanları (düello alanları opsiyonel). */
type StatFields = {
  gridSize: number
  difficulty: string
  timeTakenSeconds: number
  hintsUsed: number
  score: number
  badge: string | null
  timestamp: number
  mode?: string
  opponent?: string | null
  partner?: string | null
  duelResult?: string | null
  duelRound?: number | null
}

/**
 * Firestore'a yazılacak alanlar. Düello alanları yalnızca düello kaydında eklenir:
 * Firestore `undefined` kabul etmez, ayrıca Android aynı koleksiyonu okuduğu için
 * klasik kayıtların şekli hiç değişmesin.
 */
function statData(stat: StatFields): Record<string, unknown> {
  const data: Record<string, unknown> = {
    gridSize: stat.gridSize,
    difficulty: stat.difficulty,
    timeTakenSeconds: stat.timeTakenSeconds,
    hintsUsed: stat.hintsUsed,
    score: stat.score,
    badge: stat.badge,
    timestamp: stat.timestamp,
  }
  if (stat.mode === 'duel') {
    data.mode = 'duel'
    data.opponent = stat.opponent ?? null
    data.duelResult = stat.duelResult ?? null
    data.duelRound = stat.duelRound ?? null
  } else if (stat.mode === 'coop') {
    data.mode = 'coop'
    data.partner = stat.partner ?? null
  }
  return data
}

export async function uploadStat(user: AuthUser, stat: StatFields): Promise<void> {
  const fb = await getFirebase()
  if (!fb) return
  try {
    const { doc, setDoc } = await import('firebase/firestore')
    const ref = doc(fb.db, 'users', user.uid, 'game_stats', statDoc(stat))
    await setDoc(ref, statData(stat), { merge: true })
  } catch {
    /* çevrimdışı vb. — yerel kayıt durur, sonraki senkron tamamlar */
  }
}

export interface SyncResult {
  merged: GameStat[]
  uploaded: number
  downloaded: number
}

// Android syncWithCloud ile aynı iki yönlü birleştirme
export async function syncWithCloud(user: AuthUser, local: GameStat[]): Promise<SyncResult> {
  const fb = await getFirebase()
  if (!fb) throw new Error(i18n.t('errors.firebaseInit'))
  const { collection, getDocs, doc, setDoc } = await import('firebase/firestore')
  const col = collection(fb.db, 'users', user.uid, 'game_stats')
  const snap = await getDocs(col)
  const remote: GameStat[] = snap.docs.map((d) => {
    const v = d.data() as Record<string, unknown>
    const stat: GameStat = {
      id: d.id,
      gridSize: typeof v.gridSize === 'number' ? v.gridSize : 9,
      difficulty: (typeof v.difficulty === 'string' ? v.difficulty : 'ORTA') as GameStat['difficulty'],
      timeTakenSeconds: typeof v.timeTakenSeconds === 'number' ? v.timeTakenSeconds : 0,
      hintsUsed: typeof v.hintsUsed === 'number' ? v.hintsUsed : 0,
      score: typeof v.score === 'number' ? v.score : 0,
      badge: typeof v.badge === 'string' ? v.badge : null,
      timestamp: typeof v.timestamp === 'number' ? v.timestamp : 0,
    }
    // Düello kayıtları (Android bu alanları yok sayar, sorun değil)
    if (v.mode === 'duel') {
      stat.mode = 'duel'
      stat.opponent = typeof v.opponent === 'string' ? v.opponent : null
      const kind = v.duelResult
      if (kind === 'solved' || kind === 'opponent-failed' || kind === 'walkover' || kind === 'lost' || kind === 'draw') {
        stat.duelResult = kind
      }
      if (typeof v.duelRound === 'number') stat.duelRound = v.duelRound
    } else if (v.mode === 'coop') {
      stat.mode = 'coop'
      stat.partner = typeof v.partner === 'string' ? v.partner : null
    }
    return stat
  })

  let uploaded = 0
  for (const l of local) {
    const exists = remote.some((r) => r.timestamp === l.timestamp && r.score === l.score)
    if (!exists) {
      await setDoc(doc(col, statDoc(l)), statData(l), { merge: true })
      uploaded++
    }
  }

  let downloaded = 0
  const merged = [...local]
  for (const r of remote) {
    const exists = local.some((l) => l.timestamp === r.timestamp && l.score === r.score)
    if (!exists) {
      merged.push({ ...r, id: `cloud-${r.timestamp}-${r.score}` })
      downloaded++
    }
  }

  return { merged: replaceStats(merged), uploaded, downloaded }
}

export interface MetaSyncResult {
  wallet: Wallet
  settings: AppSettings
  settingsAdopted: boolean
  walletAdopted: boolean
  /** Buluttaki cüzdan ile birleşim sonucu birbirinden farklıysa true (kullanıcıya "eşitlendi" demek için). */
  walletChanged: boolean
}

// Cüzdan + ayarları bulutla senkronlar. Skorlardan farkı: bunlar tek bir belgede tutulur.
//   - Cüzdan: kayıp olmasın diye alan alan birleştirilir (taşma/OR/max).
//   - Ayarlar: kullanıcı tercihi olduğu için en son değiştiren kazanır (updatedAt).
export async function syncMeta(
  user: AuthUser,
  local: { wallet: Wallet; settings: AppSettings },
): Promise<MetaSyncResult> {
  const fb = await getFirebase()
  if (!fb) throw new Error(i18n.t('errors.firebaseInit'))
  const { doc, getDoc, setDoc } = await import('firebase/firestore')

  const walletRef = doc(fb.db, 'users', user.uid, 'meta', 'wallet')
  const settingsRef = doc(fb.db, 'users', user.uid, 'meta', 'settings')
  const [wSnap, sSnap] = await Promise.all([getDoc(walletRef), getDoc(settingsRef)])

  // --- Cüzdan: kayıpsız birleştirme (hangi cihaz yeni olursa olsun hiçbir kazanım kaybolmaz) ---
  const rawRemoteWallet = wSnap.exists() ? wSnap.data() : null
  const remoteWallet = rawRemoteWallet ? parseWallet(rawRemoteWallet) : null
  const wallet = mergeWallets(local.wallet, remoteWallet ?? local.wallet)
  const walletAdopted = remoteWallet !== null
  const walletChanged = remoteWallet !== null && JSON.stringify(remoteWallet) !== JSON.stringify(wallet)
  if (!remoteWallet || walletChanged) {
    await setDoc(walletRef, { ...wallet, updatedAt: Date.now() })
  }

  // --- Ayarlar: en son değiştiren kazanır ---
  const localStamp = settingsUpdatedAt()
  const rawRemoteSettings = sSnap.exists() ? sSnap.data() : null
  const remoteSettings = rawRemoteSettings ? parseSettings(rawRemoteSettings) : null
  const remoteSettingsStamp =
    rawRemoteSettings && typeof rawRemoteSettings.updatedAt === 'number' ? rawRemoteSettings.updatedAt : 0
  const settingsAdopted = remoteSettings !== null && remoteSettingsStamp > localStamp
  const settings = settingsAdopted && remoteSettings ? remoteSettings : local.settings
  if (!settingsAdopted && (!remoteSettings || JSON.stringify(remoteSettings) !== JSON.stringify(settings))) {
    await setDoc(settingsRef, { ...settings, updatedAt: localStamp > 0 ? localStamp : Date.now() })
  }

  return { wallet, settings, settingsAdopted, walletAdopted, walletChanged }
}
