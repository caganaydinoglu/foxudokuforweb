// Android ana ekran widget'ı için küçük, herkese açık okunabilen anlık görüntü.
//
// Neden ayrı bir belge? Widget'ın çalışması için Google girişi yapmasına gerek
// kalmasın. Web uygulaması, giriş yapmış kullanıcının seri/hafta verisini
// `widget_snapshots/{token}` belgesine yazar. Belge kimliği olan token yalnızca
// kullanıcının cihazında saklanır; widget uygulaması bu token ile okur.
//
// Belgede e-posta/ad yoktur; yalnızca seri, dondurma sayısı, son 14 günün
// başarılı oyun günleri, dil ve tema rengi bulunur.
import type { AuthUser } from './firebase'
import type { GameStat } from './stats'
import { dayIndexToNoon, successfulDays, todayIndex } from './stats'
import type { AppSettings } from './settings'

const TOKEN_KEY = 'foxudoku-widget-token-v1'
const TOKEN_RE = /^[A-Za-z0-9_-]{20,40}$/
const SNAPSHOT_DAYS = 14

export interface WidgetSnapshot {
  uid: string
  streak: number
  freezes: number
  /** Son 14 başarılı oyun günü, YYYY-MM-DD (yerel takvim). */
  playedDays: string[]
  todayPlayed: boolean
  language: string
  themeColor: AppSettings['themeColor']
  updatedAt: number
}

export interface WidgetSnapshotInput {
  uid: string
  stats: GameStat[]
  streak: number
  freezes: number
  language: string
  themeColor: AppSettings['themeColor']
  now?: number
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length)
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes)
    return bytes
  }
  // Çok eski tarayıcılar için son çare; hedef tarayıcılarda crypto vardır.
  for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256)
  return bytes
}

/** URL'de ve Firestore belge kimliğinde güvenle kullanılabilen rastgele token. */
export function generateWidgetToken(): string {
  const bytes = randomBytes(18)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function peekWidgetToken(): string | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    return token && TOKEN_RE.test(token) ? token : null
  } catch {
    return null
  }
}

export function getOrCreateWidgetToken(): string {
  const existing = peekWidgetToken()
  if (existing) return existing
  const token = generateWidgetToken()
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    /* depolama kapalıysa token yalnızca bu oturumda yaşar */
  }
  return token
}

export function clearWidgetToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* yoksay */
  }
}

/** Yerel takvim gününü YYYY-MM-DD olarak biçimlendirir (UTC kaydırması yok). */
export function localIsoDay(day: number): string {
  const date = dayIndexToNoon(day)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const dayOfMonth = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${dayOfMonth}`
}

export function buildWidgetSnapshot(input: WidgetSnapshotInput): WidgetSnapshot {
  const now = input.now ?? Date.now()
  const days = successfulDays(input.stats)
  const today = todayIndex(now)
  return {
    uid: input.uid,
    streak: Math.max(0, Math.floor(input.streak)),
    freezes: Math.max(0, Math.floor(input.freezes)),
    playedDays: days.slice(0, SNAPSHOT_DAYS).map(localIsoDay),
    todayPlayed: days.includes(today),
    language: (input.language || 'tr').split('-')[0]!,
    themeColor: input.themeColor,
    updatedAt: now,
  }
}

/**
 * Anlık görüntüyü Firestore'a yazar. Giriş yoksa, Firebase yapılandırılmamışsa
 * veya ağ yoksa sessizce false döner; oyun verisi etkilenmez.
 */
export async function publishWidgetSnapshot(input: {
  user: AuthUser
  stats: GameStat[]
  streak: number
  freezes: number
  language: string
  themeColor: AppSettings['themeColor']
}): Promise<boolean> {
  try {
    const { getFirestoreDb } = await import('./firebase')
    const db = await getFirestoreDb()
    if (!db) return false
    const { doc, setDoc } = await import('firebase/firestore')
    const token = getOrCreateWidgetToken()
    const snapshot = buildWidgetSnapshot({
      uid: input.user.uid,
      stats: input.stats,
      streak: input.streak,
      freezes: input.freezes,
      language: input.language,
      themeColor: input.themeColor,
    })
    await setDoc(doc(db, 'widget_snapshots', token), snapshot, { merge: true })
    return true
  } catch {
    return false
  }
}

/** Kullanıcı bağlantıyı keserken eski anlık görüntüyü siler. */
export async function deleteWidgetSnapshot(): Promise<void> {
  const token = peekWidgetToken()
  if (!token) return
  try {
    const { getFirestoreDb } = await import('./firebase')
    const db = await getFirestoreDb()
    if (!db) return
    const { deleteDoc, doc } = await import('firebase/firestore')
    await deleteDoc(doc(db, 'widget_snapshots', token))
  } catch {
    /* yoksay */
  }
}
