// ─────────────────────────────────────────────────────────────────────────────
// ORTAK ÇÖZÜM — oda katmanı (Firestore)
//
// Düello ile AYNI `rooms` koleksiyonunu kullanır, ama belgeye `mode: 'coop'`
// yazılır; iki mod birbirinin odasını açmaz (bkz. parseCoopRoom / duel parseRoom).
// Mevcut güvenlik kuralı (host/guest güncelleyebilir) hamle/imleç/hata alanları
// için de geçerlidir; ek kural gerekmez.
//
// Modu kaldırmak için: bu klasörü sil, App.tsx'teki 'coop' rotasını ve
// GameScreen'deki tuşu kaldır.
// ─────────────────────────────────────────────────────────────────────────────
import type { AuthUser } from '../store/firebase'
import { getFirestoreDb } from '../store/firebase'
import type { Difficulty } from '../domain/sudoku'
import { makeShareLink, randomCode, randomSeed, readCodeFromUrl, type RoomMeta } from '../domain/roomCode'
import i18n from '../i18n'
import {
  COOP_COLORS,
  COOP_HINTS,
  parseCoopRoom,
  type CoopConclusion,
  type CoopRoom,
  type CoopSide,
} from './coopLogic'

async function fs() {
  const db = await getFirestoreDb()
  if (!db) throw new Error(i18n.t('errors.coopNoCloud'))
  const { doc, getDoc, onSnapshot, setDoc, updateDoc, deleteField, increment, serverTimestamp } = await import(
    'firebase/firestore'
  )
  return { db, doc, getDoc, onSnapshot, setDoc, updateDoc, deleteField, increment, serverTimestamp }
}

function toPlayer(u: AuthUser, side: CoopSide) {
  return {
    uid: u.uid,
    name: u.displayName ?? 'Oyuncu',
    photo: u.photoUrl,
    seen: Date.now(),
    color: COOP_COLORS[side],
  }
}

export function coopShareLink(code: string): string {
  return makeShareLink('ortak', code)
}

/** `?ortak=KOD` bağlantısıyla gelen kod. */
export function readCoopCodeFromUrl(): string | null {
  return readCodeFromUrl('ortak')
}

/** Yeni ortak çözüm odası kur (kurucu host olur). Kod çakışırsa birkaç kez dener. */
export async function createCoopRoom(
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
      mode: 'coop',
      status: 'waiting',
      seed: randomSeed(),
      gridSize: opts.gridSize,
      difficulty: opts.difficulty,
      startedAt: 0,
      moves: {},
      mistakes: 0,
      hintsLeft: COOP_HINTS,
      cursors: {},
      host: toPlayer(user, 'host'),
      guest: null,
      outcome: null,
      finishedAt: 0,
      timeSeconds: 0,
      score: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return code
  }
  throw new Error(i18n.t('errors.coopEmptyCode'))
}

/**
 * Odaya katıl (ilk gelişte misafir olur). Kendi odana dönmek (yenileme) ve
 * misafir olarak geri dönmek serbest; oda başkasıyla doluysa hata.
 */
export async function joinCoopRoom(user: AuthUser, code: string): Promise<CoopRoom> {
  const { db, doc, getDoc, updateDoc } = await fs()
  const ref = doc(db, 'rooms', code)
  const snap = await getDoc(ref)
  if (!snap.exists()) throw new Error(i18n.t('errors.coopRoomNotFound'))
  const room = parseCoopRoom(snap.data(), code)
  if (!room) throw new Error(i18n.t('errors.notCoopRoom'))
  if (room.host.uid === user.uid) return room
  if (room.guest && room.guest.uid !== user.uid) throw new Error(i18n.t('errors.coopRoomFull'))
  if (!room.guest) {
    const guest = toPlayer(user, 'guest')
    await updateDoc(ref, { guest, updatedAt: Date.now() })
    return { ...room, guest }
  }
  return room
}

/** Odayı canlı dinle. Dönüş: abonelikten çıkma fonksiyonu. */
export function watchCoopRoom(
  code: string,
  cb: (room: CoopRoom | null, meta?: RoomMeta) => void,
): () => void {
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
        cb(snap.exists() ? parseCoopRoom(snap.data(), code) : null, meta)
      },
      (err: unknown) => {
        console.warn('[ortak çözüm] oda dinlenemedi', err)
        cb(null, { fromCache: false, error: true })
      },
    )
  })()
  return () => {
    cancelled = true
    unsub?.()
  }
}

/** İki oyuncu da hazır olunca oyunu başlat (ortak süre bu andan işler). */
export async function startCoopGame(code: string): Promise<void> {
  const { db, doc, updateDoc } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    status: 'playing',
    startedAt: Date.now(),
    updatedAt: Date.now(),
  })
}

/** Doğru hamle: hücreye yaz. */
export async function sendMove(
  code: string,
  key: string,
  move: { v: number; by: CoopSide; at: number },
): Promise<void> {
  const { db, doc, updateDoc } = await fs()
  await updateDoc(doc(db, 'rooms', code), { [`moves.${key}`]: move, updatedAt: Date.now() })
}

/** Yanlış hamle: hücreye yaz + ortak hata hakkını bir azalt (atomik). */
export async function sendWrongMove(
  code: string,
  key: string,
  move: { v: number; by: CoopSide; at: number },
): Promise<void> {
  const { db, doc, updateDoc, increment } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    [`moves.${key}`]: move,
    mistakes: increment(1),
    updatedAt: Date.now(),
  })
}

/** İpucu: doğru sayıyı yaz + ortak ipucu hakkını bir azalt (atomik). */
export async function sendHintMove(
  code: string,
  key: string,
  move: { v: number; by: CoopSide; at: number; hint: true },
): Promise<void> {
  const { db, doc, updateDoc, increment } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    [`moves.${key}`]: move,
    hintsLeft: increment(-1),
    updatedAt: Date.now(),
  })
}

/** Kendi hamlemi sil (geri al / sil düğmesi). */
export async function clearMove(code: string, key: string): Promise<void> {
  const { db, doc, updateDoc, deleteField } = await fs()
  await updateDoc(doc(db, 'rooms', code), { [`moves.${key}`]: deleteField(), updatedAt: Date.now() })
}

/** Bitişi odaya yaz (iki cihaz da aynı değeri hesaplar → çakışma olmaz). */
export async function finishCoopRoom(code: string, c: CoopConclusion): Promise<void> {
  const { db, doc, updateDoc } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    status: 'finished',
    outcome: c.outcome,
    finishedAt: Date.now(),
    timeSeconds: c.timeSeconds,
    score: c.score,
    updatedAt: Date.now(),
  })
}

/** Aynı odada yeni bulmaca (yeni tohum, temiz tahta) — iki taraf da devam eder. */
export async function restartCoopRoom(code: string): Promise<void> {
  const { db, doc, updateDoc } = await fs()
  await updateDoc(doc(db, 'rooms', code), {
    status: 'playing',
    seed: randomSeed(),
    startedAt: Date.now(),
    moves: {},
    mistakes: 0,
    hintsLeft: COOP_HINTS,
    cursors: {},
    outcome: null,
    finishedAt: 0,
    timeSeconds: 0,
    score: 0,
    updatedAt: Date.now(),
  })
}

/** Seçili hücremi arkadaşıma göster (başarısız olursa oyunu bozmaz). */
export async function sendCursor(code: string, side: CoopSide, r: number, c: number): Promise<void> {
  try {
    const { db, doc, updateDoc } = await fs()
    await updateDoc(doc(db, 'rooms', code), { [`cursors.${side}`]: { r, c, at: Date.now() } })
  } catch {
    /* yoksay */
  }
}

/** Kalp atışı: odada olduğumu belli et. */
export async function sendCoopHeartbeat(code: string, side: CoopSide): Promise<void> {
  try {
    const { db, doc, updateDoc } = await fs()
    await updateDoc(doc(db, 'rooms', code), { [`${side}.seen`]: Date.now() })
  } catch {
    /* yoksay */
  }
}

/** Odayı kapat (yalnızca kurucu; bekleyen odalar için). */
export async function deleteCoopRoom(code: string): Promise<void> {
  try {
    const { doc, deleteDoc } = await import('firebase/firestore')
    const database = await getFirestoreDb()
    if (!database) return
    await deleteDoc(doc(database, 'rooms', code))
  } catch {
    /* yoksay */
  }
}
