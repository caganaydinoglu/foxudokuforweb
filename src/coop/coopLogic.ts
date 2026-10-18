// ─────────────────────────────────────────────────────────────────────────────
// ORTAK ÇÖZÜM — saf mantık (Firestore'a dokunmaz, test edilebilir çekirdek)
//
// Tahta iki cihazda da aynı tohumdan üretilir; sunucuda yalnızca HAMLELER durur:
//   moves["3-4"] = { v: 7, by: 'host', at: 1712345678901 }
// Böylece "kim hangi hücreyi doldurdu" bilgisi tek yerden gelir; hücre renkleri,
// geri al/sil yetkisi, ilerleme ve çakışma uyarısı bu kayıttan türetilir.
//
// Ortak kaynaklar: hata hakkı (3) ve ipucu (3) ikisine de ortaktır; süre
// odadaki `startedAt` anından hesaplanır → iki tarafta aynı sayı görünür.
// ─────────────────────────────────────────────────────────────────────────────
import { cloneGrid, isBoardFull, matchesSolution, winScore, type Difficulty, type SudokuCell } from '../domain/sudoku'

export type CoopSide = 'host' | 'guest'
export type CoopStatus = 'waiting' | 'playing' | 'finished'
export type CoopOutcome = 'won' | 'lost'

/** İki oyuncunun rengi (kimin hangi hücreyi doldurduğu tahtada görünür). */
export const COOP_COLORS: Record<CoopSide, string> = { host: '#3b82f6', guest: '#a855f7' }

/** Ortak hata hakkı — dolunca oyun biter. */
export const COOP_MISTAKES = 3
/** Ortak ipucu hakkı. */
export const COOP_HINTS = 3

export interface CoopMove {
  /** Hücreye yazılan sayı (1..boyut) */
  v: number
  by: CoopSide
  /** Yazma anı (istemci saati, ms) — yalnızca sıralama/uyarı için */
  at: number
  /** İpucuyla mı dolduruldu (ipucu hamleleri geri alınamaz) */
  hint?: boolean
}

/** "r-c" → hamle */
export type CoopMoves = Record<string, CoopMove>

export interface CoopCursor {
  r: number
  c: number
  /** İmlecin son güncellenme anı (ms) — eski imleç gösterilmez */
  at: number
}

export interface CoopPlayer {
  uid: string
  name: string
  photo: string | null
  /** Kalp atışı (ms) */
  seen: number
  color: string
}

export interface CoopRoom {
  code: string
  mode: 'coop'
  status: CoopStatus
  seed: number
  gridSize: number
  difficulty: Difficulty
  /** Ortak sürenin başlangıcı (ms) — 0 ise oyun henüz başlamadı */
  startedAt: number
  moves: CoopMoves
  /** Ortak hata sayısı */
  mistakes: number
  /** Kalan ortak ipucu */
  hintsLeft: number
  cursors: Record<CoopSide, CoopCursor | null>
  host: CoopPlayer
  guest: CoopPlayer | null
  outcome: CoopOutcome | null
  finishedAt: number
  timeSeconds: number
  score: number
}

export function cellKey(r: number, c: number): string {
  return `${r}-${c}`
}

export function parseCellKey(key: string): { r: number; c: number } | null {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(key)
  if (!m) return null
  return { r: Number(m[1]), c: Number(m[2]) }
}

export function otherSide(side: CoopSide): CoopSide {
  return side === 'host' ? 'guest' : 'host'
}

/** Odadaki tarafım (yoksa null). */
export function sideOf(room: CoopRoom, uid: string | null | undefined): CoopSide | null {
  if (!uid) return null
  if (room.host.uid === uid) return 'host'
  if (room.guest && room.guest.uid === uid) return 'guest'
  return null
}

/** Odadaki oyuncu (taraf) — yoksa null. */
export function playerOf(room: CoopRoom, side: CoopSide): CoopPlayer | null {
  return side === 'host' ? room.host : room.guest
}

// ── Tahta ────────────────────────────────────────────────────────────────────

/** Ortak hamleleri tahtaya uygular: verilen (sabit) hücreler değişmez. */
export function applyMoves(grid: SudokuCell[][], moves: CoopMoves): SudokuCell[][] {
  const next = cloneGrid(grid)
  const size = next.length
  for (const [key, move] of Object.entries(moves)) {
    const pos = parseCellKey(key)
    if (!pos) continue
    const cell = next[pos.r]?.[pos.c]
    if (!cell || cell.isFixed) continue
    // 0 = boş; tahtadan büyük değerler de yazılmaz (bozuk belge tahtayı bozmasın).
    if (typeof move?.v !== 'number' || !Number.isInteger(move.v) || move.v < 1 || move.v > size) continue
    cell.value = move.v
  }
  return next
}

/** Hücreyi kim doldurdu? (boş/sabit ise null) */
export function ownerOf(moves: CoopMoves, r: number, c: number): CoopSide | null {
  return moves[cellKey(r, c)]?.by ?? null
}

export function moveAt(moves: CoopMoves, r: number, c: number): CoopMove | null {
  return moves[cellKey(r, c)] ?? null
}

/** Bir oyuncunun tahtaya koyduğu hücre sayısı (renk göstergesinin yanında yazar). */
export function filledBySide(moves: CoopMoves, side: CoopSide): number {
  return Object.values(moves).filter((m) => m.by === side).length
}

/** Doğru doldurulmuş (kullanıcı) hücre sayısı — ilerleme göstergesi. */
export function correctCount(grid: SudokuCell[][], solution: SudokuCell[][]): number {
  const sol = solution.flat()
  return grid.flat().filter((c, i) => !c.isFixed && c.value !== 0 && c.value === sol[i]?.value).length
}

/**
 * En son yapılan YANLIŞ hamlenin hücresi (iki oyuncu da aynı hücreyi kırmızı
 * görsün diye hamle kaydından türetilir; yerel "hata" durumu paylaşılmaz).
 */
export function latestWrongMove(
  moves: CoopMoves,
  solution: SudokuCell[][],
): { r: number; c: number } | null {
  let bestKey: string | null = null
  let bestAt = -Infinity
  for (const [key, move] of Object.entries(moves)) {
    const pos = parseCellKey(key)
    if (!pos) continue
    const correct = solution[pos.r]?.[pos.c]?.value
    if (correct === undefined || move.v === correct) continue
    if (move.at > bestAt || (move.at === bestAt && bestKey !== null && key > bestKey)) {
      bestKey = key
      bestAt = move.at
    }
  }
  return bestKey ? parseCellKey(bestKey) : null
}

/**
 * Geri alınabilir en son hamle: YALNIZCA kendi yazdığın ve ipucu olmayan
 * hamleler (arkadaşının koyduğu sayıya dokunulmaz).
 */
export function lastUndoableMove(moves: CoopMoves, side: CoopSide): string | null {
  let bestKey: string | null = null
  let bestAt = -Infinity
  for (const [key, move] of Object.entries(moves)) {
    if (move.by !== side || move.hint) continue
    if (move.at > bestAt || (move.at === bestAt && bestKey !== null && key > bestKey)) {
      bestKey = key
      bestAt = move.at
    }
  }
  return bestKey
}

/** Seçili hücreyi silebilir miyim? (yalnızca kendi yazdığım, sabit olmayan hücre) */
export function canErase(
  moves: CoopMoves,
  side: CoopSide,
  grid: SudokuCell[][],
  r: number,
  c: number,
): boolean {
  const cell = grid[r]?.[c]
  if (!cell || cell.isFixed || cell.value === 0) return false
  return ownerOf(moves, r, c) === side
}

// ── Çakışma uyarısı ──────────────────────────────────────────────────────────

/** Kendi yazdığım hücreler: "r-c" → { v, at } (yerel, sunucuya gitmez). */
export type MyWrites = Record<string, { v: number; at: number }>

/**
 * Aynı hücreye iki kişi yazdıysa: son yazan kazanır (Firestore'daki değer
 * geçerlidir), kaybedene küçük bir uyarı gösterilir.
 */
export function detectConflict(
  myWrites: MyWrites,
  moves: CoopMoves,
  side: CoopSide,
  windowMs = 6000,
  now = Date.now(),
): string | null {
  for (const [key, mine] of Object.entries(myWrites)) {
    if (now - mine.at > windowMs) continue
    const m = moves[key]
    if (!m || m.by === side || m.v === mine.v) continue
    return key
  }
  return null
}

// ── Süre ve bitiş ────────────────────────────────────────────────────────────

export function elapsedSeconds(startedAt: number, now = Date.now()): number {
  return startedAt > 0 ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0
}

export interface CoopConclusion {
  outcome: CoopOutcome
  timeSeconds: number
  hintsUsed: number
  score: number
}

/**
 * Oyun bitti mi? İki cihaz da aynı veriden aynı sonucu hesaplar (düellodaki
 * "iki taraf da aynı değeri yazar" yaklaşımı).
 */
export function concludeGame(opts: {
  grid: SudokuCell[][]
  solution: SudokuCell[][]
  gridSize: number
  difficulty: Difficulty
  mistakes: number
  hintsLeft: number
  startedAt: number
  now?: number
}): CoopConclusion | null {
  const { grid, solution, gridSize, difficulty, mistakes, hintsLeft, startedAt } = opts
  const now = opts.now ?? Date.now()
  const timeSeconds = elapsedSeconds(startedAt, now)
  const hintsUsed = Math.max(0, COOP_HINTS - hintsLeft)
  if (mistakes >= COOP_MISTAKES) return { outcome: 'lost', timeSeconds, hintsUsed, score: 0 }
  if (isBoardFull(grid) && matchesSolution(grid, solution)) {
    return { outcome: 'won', timeSeconds, hintsUsed, score: winScore(gridSize, difficulty, timeSeconds, hintsUsed) }
  }
  return null
}

// ── Oda belgesini okuma ──────────────────────────────────────────────────────

function num(raw: unknown, fallback = 0): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback
}

function fromPlayer(raw: unknown): CoopPlayer | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Record<string, unknown>
  if (typeof v.uid !== 'string' || v.uid.length === 0) return null
  return {
    uid: v.uid,
    name: typeof v.name === 'string' && v.name ? v.name : 'Oyuncu',
    photo: typeof v.photo === 'string' ? v.photo : null,
    seen: num(v.seen),
    color: typeof v.color === 'string' && v.color ? v.color : COOP_COLORS.host,
  }
}

function fromMoves(raw: unknown, gridSize: number): CoopMoves {
  const out: CoopMoves = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const pos = parseCellKey(key)
    if (!pos || pos.r >= gridSize || pos.c >= gridSize) continue
    if (!val || typeof val !== 'object') continue
    const m = val as Record<string, unknown>
    const v = num(m.v)
    if (v < 1 || v > gridSize) continue
    const by = m.by === 'guest' ? 'guest' : m.by === 'host' ? 'host' : null
    if (!by) continue
    out[key] = { v, by, at: num(m.at), ...(m.hint === true ? { hint: true } : {}) }
  }
  return out
}

function fromCursor(raw: unknown, gridSize: number): CoopCursor | null {
  if (!raw || typeof raw !== 'object') return null
  const v = raw as Record<string, unknown>
  const r = num(v.r, -1)
  const c = num(v.c, -1)
  if (r < 0 || c < 0 || r >= gridSize || c >= gridSize) return null
  return { r, c, at: num(v.at) }
}

/** Ortak çözüm odası mı? (aynı koleksiyondaki düello odaları `mode` ile ayrılır) */
export function parseCoopRoom(data: unknown, code: string): CoopRoom | null {
  if (!data || typeof data !== 'object') return null
  const v = data as Record<string, unknown>
  if (v.mode !== 'coop') return null
  const host = fromPlayer(v.host)
  if (!host) return null
  const gridSize = v.gridSize === 6 ? 6 : 9
  const cursorsRaw = (v.cursors ?? {}) as Record<string, unknown>
  const outcome = v.outcome === 'won' ? 'won' : v.outcome === 'lost' ? 'lost' : null
  return {
    code,
    mode: 'coop',
    status: v.status === 'playing' || v.status === 'finished' ? (v.status as CoopStatus) : 'waiting',
    seed: num(v.seed),
    gridSize,
    difficulty: (v.difficulty === 'KOLAY' || v.difficulty === 'ZOR' ? v.difficulty : 'ORTA') as Difficulty,
    startedAt: num(v.startedAt),
    moves: fromMoves(v.moves, gridSize),
    mistakes: Math.max(0, num(v.mistakes)),
    hintsLeft: Math.min(COOP_HINTS, Math.max(0, num(v.hintsLeft, COOP_HINTS))),
    cursors: { host: fromCursor(cursorsRaw.host, gridSize), guest: fromCursor(cursorsRaw.guest, gridSize) },
    host,
    guest: fromPlayer(v.guest),
    outcome,
    finishedAt: num(v.finishedAt),
    timeSeconds: num(v.timeSeconds),
    score: num(v.score),
  }
}
