// Test amaçlı sahte Firestore odası — gerçek Firestore yerine bellek içi store.
// (Gerçek dosya: src/duel/room.ts. Bu harness dosyası testten sonra silinir.)
import type { Difficulty } from '../src/domain/sudoku'
import type { AuthUser } from '../src/store/firebase'
import { generateSudoku } from '../src/domain/sudoku'
import {
  decideWinner,
  isOnline,
  parseRoom,
  randomCode,
  randomSeed,
  readCodeFromUrl,
  shareLink,
  type DuelFinish,
  type DuelPlayer,
  type DuelRoom,
} from '@realroom'

export { decideWinner, isOnline, parseRoom, randomCode, randomSeed, readCodeFromUrl, shareLink }
export type { DuelFinish, DuelPlayer, DuelRoom }
export type DuelStatus = 'waiting' | 'playing' | 'finished'
export type DuelWinner = 'host' | 'guest' | 'draw' | null
export type DuelReason = 'solved' | 'opponent-failed' | 'walkover' | null
export type RoomListener = (room: DuelRoom | null) => void

const rooms = new Map<string, DuelRoom>()
const subs = new Map<string, Set<RoomListener>>()
const wait = (ms = 25) => new Promise((r) => setTimeout(r, ms))

function emit(code: string) {
  const r = rooms.get(code)
  const out = r ? { ...r, host: { ...r.host }, guest: r.guest ? { ...r.guest } : null } : null
  for (const cb of subs.get(code) ?? []) cb(out)
}

function player(u: AuthUser, filled = 0, total = 0): DuelPlayer {
  return { uid: u.uid, name: u.displayName ?? 'Oyuncu', photo: u.photoUrl, seen: Date.now(), filled, total }
}

export async function createRoom(user: AuthUser, opts: { gridSize: number; difficulty: Difficulty }): Promise<string> {
  await wait()
  const code = randomCode()
  rooms.set(code, {
    code,
    status: 'waiting',
    seed: randomSeed(),
    gridSize: opts.gridSize,
    difficulty: opts.difficulty,
    host: player(user),
    guest: null,
    hostFinish: null,
    guestFinish: null,
  })
  emit(code)
  return code
}

export async function joinRoom(user: AuthUser, code: string): Promise<DuelRoom> {
  await wait()
  const r = rooms.get(code)
  if (!r) throw new Error('Oda bulunamadı. Kodu kontrol et.')
  if (r.host.uid === user.uid) return r
  if (r.guest && r.guest.uid !== user.uid) throw new Error('Oda dolu.')
  if (!r.guest) {
    r.guest = player(user)
    emit(code)
  }
  return r
}

export function watchRoom(code: string, cb: RoomListener): () => void {
  if (!subs.has(code)) subs.set(code, new Set())
  subs.get(code)!.add(cb)
  void wait(10).then(() => cb(rooms.get(code) ? { ...rooms.get(code)! } : null))
  return () => {
    subs.get(code)?.delete(cb)
  }
}

export async function startRoom(code: string): Promise<void> {
  await wait(5)
  const r = rooms.get(code)
  if (!r) return
  r.status = 'playing'
  emit(code)
}

export async function sendFinish(code: string, isHost: boolean, f: { won: boolean; timeSeconds: number; score: number }): Promise<void> {
  await wait(5)
  const r = rooms.get(code)
  if (!r) return
  r[isHost ? 'hostFinish' : 'guestFinish'] = { ...f, at: Date.now() }
  r.status = 'finished'
  emit(code)
}

export async function sendProgress(code: string, isHost: boolean, filled: number, total: number): Promise<void> {
  await wait(5)
  const r = rooms.get(code)
  if (!r) return
  const p = isHost ? r.host : r.guest
  if (!p) return
  p.filled = filled
  p.total = total
  p.seen = Date.now()
  emit(code)
}

export async function sendHeartbeat(code: string, isHost: boolean): Promise<void> {
  await wait(5)
  const r = rooms.get(code)
  if (!r) return
  const p = isHost ? r.host : r.guest
  if (!p) return
  p.seen = Date.now()
  emit(code)
}

export async function rematch(code: string): Promise<void> {
  await wait(5)
  const r = rooms.get(code)
  if (!r) return
  r.status = 'waiting'
  r.seed = randomSeed()
  r.hostFinish = null
  r.guestFinish = null
  emit(code)
}

export async function deleteRoom(code: string): Promise<void> {
  await wait(5)
  rooms.delete(code)
  emit(code)
}

// ── Test yardımcıları ────────────────────────────────────────────────────────
/** Belirli bir kodla oda oluştur (paylaşım linki testi için). */
export function __seedRoom(code: string, host: AuthUser, opts: { gridSize: number; difficulty: Difficulty }) {
  rooms.set(code, {
    code,
    status: 'waiting',
    seed: randomSeed(),
    gridSize: opts.gridSize,
    difficulty: opts.difficulty,
    host: player(host),
    guest: null,
    hostFinish: null,
    guestFinish: null,
  })
  emit(code)
}

declare global {
  interface Window {
    __mock: typeof import('./mockRoom')
    __host: AuthUser
    __guest: AuthUser
    __duelRooms: Map<string, DuelRoom>
    __duelSolution: (code: string) => number[][] | null
  }
}

export function __install(host: AuthUser, guest: AuthUser) {  window.__mock = (window.__mock ?? {}) as unknown as typeof import('./mockRoom')
  window.__duelRooms = rooms
  window.__duelSolution = (code: string) => {
    const r = rooms.get(code)
    if (!r) return null
    const { solution } = generateSudoku(r.gridSize, r.difficulty, r.seed)
    return solution.map((row) => row.map((c) => c.value))
  }
  window.__host = host
  window.__guest = guest
}
