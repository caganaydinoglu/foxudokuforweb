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
import {
  isGone,
  isOnline,
  makeShareLink,
  randomCode,
  randomSeed,
  readCodeFromUrl as readCodeFromUrlParam,
  WALKOVER_MS,
  type RoomMeta,
} from '../domain/roomCode'
import i18n from '../i18n'

// Oda kodu / varlık / paylaşım yardımcıları ortak dosyada (src/domain/roomCode.ts);
// ortak çözüm modülü de aynılarını kullanır. Buradan yeniden dışa verilir.
export { isGone, isOnline, WALKOVER_MS }
export type { RoomMeta }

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
  /** Rakibin hata sayısı — canlı gösterilir */
  mistakes: number
}

export interface DuelFinish {
  won: boolean
  /** Sunucu saatiyle bitiş anı (ms) — kazananı bu belirler */
  at: number
  timeSeconds: number
  score: number
}

export interface DuelRequest {
  /** İsteği gönderen oyuncunun uid'si */
  from: string
  at: number
}

export interface DuelRoom {
  code: string
  status: DuelStatus
  seed: number
  gridSize: number
  difficulty: Difficulty
  /** Kaçıncı tur (1'den başlar) — aynı oda birden çok tur oynanabilir. */
  round: number
  /** Tur sonuçları: { '1': 'host', '2': 'draw' … } */
  results: Record<string, 'host' | 'guest' | 'draw'>
  /** Bekleyen rövanş isteği */
  rematch: DuelRequest | null
  /** Son reddedilen rövanş isteği (isteyene "reddedildi" demek için) */
  rematchRejected: DuelRequest | null
  host: DuelPlayer
  guest: DuelPlayer | null
  hostFinish: DuelFinish | null
  guestFinish: DuelFinish | null
}

// Karıştırılmasın diye I, O, 0, 1 kullanılmıyor — üretim/normalizasyon ortak dosyada.

function toPlayer(u: AuthUser, filled = 0, total = 0): DuelPlayer {
  return { uid: u.uid, name: u.displayName ?? 'Oyuncu', photo: u.photoUrl, seen: Date.now(), filled, total, mistakes: 0 }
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
    mistakes: typeof v.mistakes === 'number' ? v.mistakes : 0,
  }
}

function fromRequest(raw: unknown): DuelRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Record<string, unknown>
  if (typeof v.from !== 'string' || v.from.length === 0) return null
  return { from: v.from, at: typeof v.at === 'number' ? v.at : 0 }
}

function fromResults(raw: unknown): Record<string, 'host' | 'guest' | 'draw'> {
  const out: Record<string, 'host' | 'guest' | 'draw'> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, val] of Object.entries(raw as Record<string, unknown>)) {
    if (val === 'host' || val === 'guest' || val === 'draw') out[k] = val
  }
  return out
}

function fromFinish(raw: unknown): DuelFinish | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Record<string, unknown>
  // `at` sunucu zaman damgasıyla (serverTimestamp) yazılır; istemcide Firestore
  // Timestamp nesnesi olarak gelir (toMillis/seconds). Yerel bekleyen yazmada
  // henüz çözülmemiş olabilir → o durumda bitişi yok say.
  let at: number | null = null
  const rawAt = v.at
  if (typeof rawAt === 'number' && Number.isFinite(rawAt)) {
    at = rawAt
  } else if (rawAt && typeof rawAt === 'object') {
    const t = rawAt as { toMillis?: () => number; seconds?: number; nanoseconds?: number }
    if (typeof t.toMillis === 'function') {
      try { at = t.toMillis() } catch { at = null }
    } else if (typeof t.seconds === 'number') {
      at = t.seconds * 1000 + Math.floor((t.nanoseconds ?? 0) / 1e6)
    }
  }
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
  // Aynı koleksiyonu paylaşan ortak çözüm odaları düello odası sayılmaz.
  if (v.mode === 'coop') return null
  const host = fromPlayer(v.host)
  if (!host) return null
  const size = v.gridSize === 6 ? 6 : 9
  return {
    code,
    status: v.status === 'playing' || v.status === 'finished' ? (v.status as DuelStatus) : 'waiting',
    seed: typeof v.seed === 'number' ? v.seed : 0,
    gridSize: size,
    difficulty: (v.difficulty === 'KOLAY' || v.difficulty === 'ZOR' ? v.difficulty : 'ORTA') as Difficulty,
    round: typeof v.round === 'number' && v.round >= 1 ? Math.floor(v.round) : 1,
    results: fromResults(v.results),
    rematch: fromRequest(v.rematch),
    rematchRejected: fromRequest(v.rematchRejected),
    host,
    guest: fromPlayer(v.guest),
    hostFinish: fromFinish(v.hostFinish),
    guestFinish: fromFinish(v.guestFinish),
  }
}

/** Odadaki tur skoru (kaç tur kazandı). */
export function duelScore(room: DuelRoom): { host: number; guest: number; draw: number } {
  let host = 0
  let guest = 0
  let draw = 0
  for (const r of Object.values(room.results)) {
    if (r === 'host') host++
    else if (r === 'guest') guest++
    else draw++
  }
  return { host, guest, draw }
}

/** Bu turun sonucu kaydedilmiş mi? */
export function roundResult(room: DuelRoom): 'host' | 'guest' | 'draw' | null {
  return room.results[String(room.round)] ?? null
}

async function fs() {
  const db = await getFirestoreDb()
  if (!db) throw new Error(i18n.t('errors.duelNoCloud'))
  const { doc, getDoc, onSnapshot, setDoc, updateDoc, serverTimestamp, increment } = await import('firebase/firestore')
  return { db, doc, getDoc, onSnapshot, setDoc, updateDoc, serverTimestamp, increment }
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
      round: 1,
      results: {},
      rematch: null,
      rematchRejected: null,
      host: toPlayer(user),
      guest: null,
      hostFinish: null,
      guestFinish: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return code
  }
  throw new Error(i18n.t('errors.duelEmptyCode'))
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
  if (!snap.exists()) throw new Error(i18n.t('errors.duelRoomNotFound'))
  const raw = snap.data() as { mode?: unknown } | undefined
  if (raw?.mode === 'coop') throw new Error(i18n.t('errors.notDuelRoom'))
  const room = parseRoom(snap.data(), code)
  if (!room) throw new Error(i18n.t('errors.duelRoomUnreadable'))
  if (room.host.uid === user.uid) {
    // Tarayıcı tek bir Google oturumunu sekmeler arasında paylaşır; iki sekmede iki
    // hesap açılsa bile ikisi de son giren hesabı görür. Bu durumda misafir hiç
    // yazılmaz ve oyun asla başlamaz — sessizce beklemek yerine açıkça söylüyoruz.
    throw new Error(i18n.t('duel.sameAccount'))
  }
  if (room.guest && room.guest.uid !== user.uid) throw new Error(i18n.t('errors.duelRoomFull'))
  if (!room.guest) {
    await updateDoc(ref, { guest: toPlayer(user), updatedAt: Date.now() })
  }
  return { ...room, guest: room.guest ?? toPlayer(user) }
}

export type RoomListener = (room: DuelRoom | null, meta?: RoomMeta) => void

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
      (snap: {
        exists: () => boolean
        data: () => unknown
        metadata?: { fromCache?: boolean }
      }) => {
        const meta: RoomMeta = { fromCache: !!snap.metadata?.fromCache, error: false }
        cb(snap.exists() ? parseRoom(snap.data(), code) : null, meta)
      },
      (err: unknown) => {
        console.warn('[düello] oda dinlenemedi', err)
        cb(null, { fromCache: false, error: true })
      },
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

export async function sendProgress(
  code: string,
  isHost: boolean,
  progress: { filled: number; total: number; mistakes: number },
): Promise<void> {
  try {
    const { db, doc, updateDoc } = await fs()
    const field = isHost ? 'host' : 'guest'
    // Sadece kendi alanımızı güncelliyoruz; hata olursa sessizce geç (oyun akışını bozmaz).
    await updateDoc(doc(db, 'rooms', code), {
      [`${field}.filled`]: progress.filled,
      [`${field}.total`]: progress.total,
      [`${field}.mistakes`]: progress.mistakes,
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

/**
 * Tur sonucunu odada sakla (tur skoru için).
 * İki cihaz da aynı sonucu hesapladığı için aynı değeri yazar — çakışma olmaz.
 */
export async function recordResult(code: string, round: number, winner: 'host' | 'guest' | 'draw'): Promise<void> {
  try {
    const { db, doc, updateDoc } = await fs()
    await updateDoc(doc(db, 'rooms', code), { [`results.${round}`]: winner, updatedAt: Date.now() })
  } catch {
    /* yoksay */
  }
}

/** Rövans isteği gönder. */
export async function requestRematch(code: string, fromUid: string): Promise<void> {
  const { db, doc, updateDoc } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    rematch: { from: fromUid, at: Date.now() },
    rematchRejected: null,
    updatedAt: Date.now(),
  })
}

/** Gönderilen isteği geri çek. */
export async function cancelRematch(code: string): Promise<void> {
  try {
    const { db, doc, updateDoc } = await fs()
    await updateDoc(doc(db, 'rooms', code), { rematch: null, updatedAt: Date.now() })
  } catch {
    /* yoksay */
  }
}

/** İsteği reddet. */
export async function rejectRematch(code: string, byUid: string): Promise<void> {
  const { db, doc, updateDoc } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    rematch: null,
    rematchRejected: { from: byUid, at: Date.now() },
    updatedAt: Date.now(),
  })
}

/** İsteği kabul et: aynı odada yeni tur başlar (yeni bulmaca, iki tarafta geri sayım). */
export async function acceptRematch(code: string): Promise<void> {
  const { db, doc, updateDoc, increment } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    status: 'waiting',
    seed: randomSeed(),
    round: increment(1),
    rematch: null,
    rematchRejected: null,
    hostFinish: null,
    guestFinish: null,
    startedAt: null,
    // Yeni turda ilerleme göstergeleri de sıfırlansın.
    'host.filled': 0,
    'host.mistakes': 0,
    'guest.filled': 0,
    'guest.mistakes': 0,
    updatedAt: Date.now(),
  })
}

/**
 * Oyuncu gerçekten gitmiş mi? Sekme arkada kalınca tarayıcı zamanlayıcıları
 * yavaşlattığı için varlık kontrolü cömert tutulur (kalp atışı 5 sn'de bir).
 * (Uygulama: src/domain/roomCode.ts — ortak çözüm modülü de aynısını kullanır.)
 */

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

export interface DuelOutcome {
  winner: DuelWinner
  reason: DuelReason
  /** Sonuç net mi? Net ise tur skoruna yazılabilir. */
  final: boolean
}

/** Sonucun sebebini elde olan bitişlerden çıkar (skorda sebep ayrıca saklanmaz). */
function deriveReason(room: DuelRoom, winner: 'host' | 'guest'): DuelReason {
  const wf = winner === 'host' ? room.hostFinish : room.guestFinish
  if (wf?.won) return 'solved'
  const lf = winner === 'host' ? room.guestFinish : room.hostFinish
  if (lf && !lf.won) return 'opponent-failed'
  return 'walkover'
}

/**
 * Turun kazananını belirle.
 * - Odaya yazılmış tur sonucu varsa o geçerlidir (iki cihaz aynı şeyi görsün).
 * - İki taraf da bitirdiyse: çözen kaybedeni yener; ikisi de çözdüyse sunucu
 *   saat damgası erken olan kazanır (saat kaymasından etkilenmez).
 * - Tek taraf bitirdiyse: çözdüyse kazanır; 3 hata yaptıysa rakibi kazanır.
 * - Hiç bitiren yoksa: rakibi 30 sn'dir sessizse hükmen kazanır.
 */
export function decideWinner(room: DuelRoom, now = Date.now()): DuelOutcome {
  const recorded = room.results[String(room.round)]
  if (recorded === 'draw') return { winner: 'draw', reason: null, final: true }
  if (recorded === 'host' || recorded === 'guest') {
    return { winner: recorded, reason: deriveReason(room, recorded), final: true }
  }

  const h = room.hostFinish
  const g = room.guestFinish
  if (h && g) {
    if (h.won !== g.won) return { winner: h.won ? 'host' : 'guest', reason: 'solved', final: true }
    if (h.won) return { winner: h.at <= g.at ? 'host' : 'guest', reason: 'solved', final: true }
    return { winner: 'draw', reason: null, final: true } // ikisi de 3 hata yaptı
  }
  if (h) {
    return h.won
      ? { winner: 'host', reason: 'solved', final: true }
      : { winner: 'guest', reason: 'opponent-failed', final: true }
  }
  if (g) {
    return g.won
      ? { winner: 'guest', reason: 'solved', final: true }
      : { winner: 'host', reason: 'opponent-failed', final: true }
  }
  if (room.status === 'waiting') return { winner: null, reason: null, final: false }
  // Hiç bitiren yok: ancak rakip gerçekten sessizleştiyse hükmen (sekme arkada
  // kalınca zamanlayıcılar yavaşladığı için cömert bir eşik kullanıyoruz).
  if (room.guest && isGone(room.guest, now)) return { winner: 'host', reason: 'walkover', final: true }
  if (isGone(room.host, now)) return { winner: 'guest', reason: 'walkover', final: true }
  return { winner: null, reason: null, final: false }
}

/** Düello paylaşım bağlantısı: `?oda=KOD` */
export function shareLink(code: string): string {
  return makeShareLink('oda', code)
}

/** URL'deki düello oda kodunu oku (`?oda=`). */
export function readCodeFromUrl(): string | null {
  return readCodeFromUrlParam('oda')
}
