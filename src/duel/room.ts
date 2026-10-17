// ─────────────────────────────────────────────────────────────────────────────
// DÜELLO MODÜLÜ — oda yönetimi (Firestore)
//
// Bu dosya düello modunun tamamı gibi `src/duel/` altında izole durur.
// Modu kaldırmak için: bu klasörü sil + GameScreen'deki tuşu + App.tsx'teki
// 'duel' satırlarını kaldır. Anasayfa akışına hiçbir bağımlılığı yoktur.
// ─────────────────────────────────────────────────────────────────────────────
import type { AuthUser } from '../store/firebase'
import { getFirestoreDb } from '../store/firebase'
import type { Difficulty } from '../domain/sudoku'

export type DuelStatus = 'waiting' | 'playing' | 'finished'

export interface DuelPlayer {
  uid: string
  name: string
  photo: string | null
  /** Kalp atışı: çevrimiçi olup olmadığını anlamak için (ms) */
  seen: number
  /** Tahtada doldurulmuş hücre sayısı (rakip ilerlemesi) */
  filled: number
  total: number
}

export interface DuelFinish {
  won: boolean
  /** Sunucu saatiyle bitiş anı (ms) — kazananı bu belirler */
  at: number
  timeSeconds: number
  score: number
}

export interface DuelRoom {
  code: string
  status: DuelStatus
  seed: number
  gridSize: number
  difficulty: Difficulty
  host: DuelPlayer
  guest: DuelPlayer | null
  hostFinish: DuelFinish | null
  guestFinish: DuelFinish | null
}

// Karıştırılmasın diye I, O, 0, 1 kullanılmıyor.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function randomCode(len = 4): string {
  let out = ''
  for (let i = 0; i < len; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  return out
}

export function randomSeed(): number {
  // 0 kullanmıyoruz: 0 "tohum yok" anlamına geliyor.
  return 1 + Math.floor(Math.random() * (2 ** 31 - 1))
}

function toPlayer(u: AuthUser, filled = 0, total = 0): DuelPlayer {
  return { uid: u.uid, name: u.displayName ?? 'Oyuncu', photo: u.photoUrl, seen: Date.now(), filled, total }
}

function fromPlayer(raw: unknown): DuelPlayer | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Record<string, unknown>
  if (typeof v.uid !== 'string' || v.uid.length === 0) return null
  return {
    uid: v.uid,
    name: typeof v.name === 'string' ? v.name : 'Oyuncu',
    photo: typeof v.photo === 'string' ? v.photo : null,
    seen: typeof v.seen === 'number' ? v.seen : 0,
    filled: typeof v.filled === 'number' ? v.filled : 0,
    total: typeof v.total === 'number' ? v.total : 0,
  }
}

function fromFinish(raw: unknown): DuelFinish | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Record<string, unknown>
  // serverTimestamp henüz çözülmediyse (yerel bekleyen yazma) at null gelir; bitişi yok say.
  const at = typeof v.at === 'number' ? v.at : null
  if (at === null) return null
  return {
    won: v.won === true,
    at,
    timeSeconds: typeof v.timeSeconds === 'number' ? v.timeSeconds : 0,
    score: typeof v.score === 'number' ? v.score : 0,
  }
}

export function parseRoom(data: unknown, code: string): DuelRoom | null {
  if (!data || typeof data !== 'object') return null
  const v = data as Record<string, unknown>
  const host = fromPlayer(v.host)
  if (!host) return null
  const size = v.gridSize === 6 ? 6 : 9
  return {
    code,
    status: v.status === 'playing' || v.status === 'finished' ? (v.status as DuelStatus) : 'waiting',
    seed: typeof v.seed === 'number' ? v.seed : 0,
    gridSize: size,
    difficulty: (v.difficulty === 'KOLAY' || v.difficulty === 'ZOR' ? v.difficulty : 'ORTA') as Difficulty,
    host,
    guest: fromPlayer(v.guest),
    hostFinish: fromFinish(v.hostFinish),
    guestFinish: fromFinish(v.guestFinish),
  }
}

async function fs() {
  const db = await getFirestoreDb()
  if (!db) throw new Error('Bulut bağlantısı yok. Düello için internet ve Google girişi gerekir.')
  const { doc, getDoc, onSnapshot, setDoc, updateDoc, serverTimestamp } = await import('firebase/firestore')
  return { db, doc, getDoc, onSnapshot, setDoc, updateDoc, serverTimestamp }
}

/** Yeni oda kur (kurucu host olur). Kod çakışırsa birkaç kez dener. */
export async function createRoom(
  user: AuthUser,
  opts: { gridSize: number; difficulty: Difficulty },
): Promise<string> {
  const { db, doc, getDoc, setDoc, serverTimestamp } = await fs()
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = randomCode()
    const ref = doc(db, 'rooms', code)
    const snap = await getDoc(ref)
    if (snap.exists()) continue
    await setDoc(ref, {
      code,
      status: 'waiting',
      seed: randomSeed(),
      gridSize: opts.gridSize,
      difficulty: opts.difficulty,
      host: toPlayer(user),
      guest: null,
      hostFinish: null,
      guestFinish: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return code
  }
  throw new Error('Boş oda kodu bulunamadı, tekrar dene.')
}

export async function roomExists(code: string): Promise<boolean> {
  const { db, doc, getDoc } = await fs()
  const snap = await getDoc(doc(db, 'rooms', code))
  return snap.exists()
}

/** Odaya misafir olarak katıl. Oda yoksa/boşsa hata döner. */
export async function joinRoom(user: AuthUser, code: string): Promise<DuelRoom> {
  const { db, doc, getDoc, updateDoc } = await fs()
  const ref = doc(db, 'rooms', code)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error('Oda bulunamadı. Kodu kontrol et.')
  const room = parseRoom(snap.data(), code)
  if (!room) throw new Error('Oda okunamadı.')
  if (room.host.uid === user.uid) return room // kendi odasına tekrar giriyor
  if (room.guest && room.guest.uid !== user.uid) throw new Error('Oda dolu.')
  if (!room.guest) {
    await updateDoc(ref, { guest: toPlayer(user), updatedAt: Date.now() })
  }
  return { ...room, guest: room.guest ?? toPlayer(user) }
}

export type RoomListener = (room: DuelRoom | null) => void

/** Odayı canlı dinle. Dönüş: abonelikten çıkma fonksiyonu. */
export function watchRoom(code: string, cb: RoomListener): () => void {
  let unsub: (() => void) | null = null
  let cancelled = false
  void (async () => {
    const mod = await fs()
    if (cancelled) return
    const ref = mod.doc(mod.db, 'rooms', code)
    unsub = mod.onSnapshot(
      ref,
      (snap: { exists: () => boolean; data: () => unknown }) => {
        cb(snap.exists() ? parseRoom(snap.data(), code) : null)
      },
      () => cb(null),
    )
  })()
  return () => {
    cancelled = true
    unsub?.()
  }
}

export async function startRoom(code: string): Promise<void> {
  const { db, doc, updateDoc, serverTimestamp } = await fs()
  await updateDoc(doc(db, 'rooms', code), { status: 'playing', startedAt: serverTimestamp(), updatedAt: Date.now() })
}

export async function sendFinish(
  code: string,
  isHost: boolean,
  finish: { won: boolean; timeSeconds: number; score: number },
): Promise<void> {
  const { db, doc, updateDoc, serverTimestamp } = await fs()
  const field = isHost ? 'hostFinish' : 'guestFinish'
  await updateDoc(doc(db, 'rooms', code), {
    [field]: { ...finish, at: serverTimestamp() },
    status: 'finished',
    updatedAt: Date.now(),
  })
}

export async function sendProgress(code: string, isHost: boolean, filled: number, total: number): Promise<void> {
  try {
    const { db, doc, updateDoc } = await fs()
    const field = isHost ? 'host' : 'guest'
    // Sadece kendi alanımızı güncelliyoruz; hata olursa sessizce geç (oyun akışını bozmaz).
    await updateDoc(doc(db, 'rooms', code), {
      [`${field}.filled`]: filled,
      [`${field}.total`]: total,
      updatedAt: Date.now(),
    })
  } catch {
    /* yoksay */
  }
}

export async function sendHeartbeat(code: string, isHost: boolean): Promise<void> {
  try {
    const { db, doc, updateDoc } = await fs()
    await updateDoc(doc(db, 'rooms', code), { [`${isHost ? 'host' : 'guest'}.seen`]: Date.now() })
  } catch {
    /* yoksay */
  }
}

/** Rövanş: kalan oyuncular aynı odada yeni bulmacaya geçer. */export async function rematch(code: string): Promise<void> {
  const { db, doc, updateDoc } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    status: 'waiting',
    seed: randomSeed(),
    hostFinish: null,
    guestFinish: null,
    startedAt: null,
    updatedAt: Date.now(),
  })
}

export function isOnline(p: DuelPlayer | null, now = Date.now()): boolean {
  return !!p && now - p.seen < 30_000
}

/** Odayı kapat (yalnızca kurucu; bekleyen odalar için). */
export async function deleteRoom(code: string): Promise<void> {
  try {
    const { doc, deleteDoc } = await import('firebase/firestore')
    const database = await getFirestoreDb()
    if (!database) return
    await deleteDoc(doc(database, 'rooms', code))
  } catch {
    /* yoksay */
  }
}

export type DuelWinner = 'host' | 'guest' | 'draw' | null
export type DuelReason = 'solved' | 'opponent-failed' | 'walkover' | null

/**
 * Kazananı belirle.
 * - İki taraf da bitirdiyse: çözen kaybedeni yener; ikisi de çözdüyse sunucu
 *   saat damgası erken olan kazanır (saat kaymasından etkilenmez).
 * - Tek taraf bitirdiyse: çözdüyse kazanır; 3 hata yaptıysa rakibi kazanır.
 * - Hiç bitiren yoksa: rakibi 30 sn'dir sessizse hükmen kazanır.
 */
export function decideWinner(
  room: DuelRoom,
  now = Date.now(),
): { winner: DuelWinner; reason: DuelReason } {
  const h = room.hostFinish
  const g = room.guestFinish
  if (h && g) {
    if (h.won !== g.won) return { winner: h.won ? 'host' : 'guest', reason: 'solved' }
    if (h.won) return { winner: h.at <= g.at ? 'host' : 'guest', reason: 'solved' }
    return { winner: 'draw', reason: null } // ikisi de 3 hata yaptı
  }
  if (h) return h.won ? { winner: 'host', reason: 'solved' } : { winner: 'guest', reason: 'opponent-failed' }
  if (g) return g.won ? { winner: 'guest', reason: 'solved' } : { winner: 'host', reason: 'opponent-failed' }
  if (room.status === 'waiting') return { winner: null, reason: null }
  if (room.guest && !isOnline(room.guest, now)) return { winner: 'host', reason: 'walkover' }
  if (!isOnline(room.host, now)) return { winner: 'guest', reason: 'walkover' }
  return { winner: null, reason: null }
}

export function shareLink(code: string): string {
  return `${location.origin}/?oda=${code}`
}

export function readCodeFromUrl(): string | null {
  try {
    const code = new URLSearchParams(location.search).get('oda')
    if (!code) return null
    const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
    return clean.length >= 3 && clean.length <= 6 ? clean : null
  } catch {
    return null
  }
}
