import type { Difficulty } from '../domain/sudoku'

/** Oyun türü: tek kişilik (klasik), düello veya ortak çözüm. Eski kayıtlarda alan yok = solo. */
export type GameMode = 'solo' | 'duel' | 'coop'

/** Düello turunun bitiş biçimi. */
export type DuelResultKind = 'solved' | 'opponent-failed' | 'walkover' | 'lost' | 'draw'

export interface GameStat {
  id: string
  gridSize: number
  difficulty: Difficulty
  timeTakenSeconds: number
  hintsUsed: number
  score: number
  badge: string | null
  timestamp: number
  /** 'duel' ise bu oyun düelloda oynandı (yoksa klasik). */
  mode?: GameMode
  /** Düelloda rakibin görünen adı. */
  opponent?: string | null
  /** Düello turunun sonucu. */
  duelResult?: DuelResultKind | null
  /** Düelloda kaçıncı tur olduğu. */
  duelRound?: number | null
  /** Ortak çözümde arkadaşın görünen adı. */
  partner?: string | null
}

const KEY = 'foxudoku-stats-v1'
export const MS_PER_DAY = 1000 * 60 * 60 * 24

// Yerel takvim günü indeksi. `Math.floor(ts / MS_PER_DAY)` UTC sınırı kullanır ve
// Türkiye (UTC+3) gibi dilimlerde 00.00–03.00 arası kazanılan oyunlar "dün" sayılır;
// bu da seriyi bozar. Bu yüzden gün sınırını kullanıcının yerel saatine çekiyoruz.
export function dayIndex(ts: number): number {
  return Math.floor((ts - new Date(ts).getTimezoneOffset() * 60000) / MS_PER_DAY)
}

export function todayIndex(now: number = Date.now()): number {
  return dayIndex(now)
}

// Yerel gün indeksinin öğle vaktine denk gelen Date'i (etiket/ay hesabı için).
export function dayIndexToNoon(day: number): Date {
  const guess = new Date(day * MS_PER_DAY)
  guess.setHours(12, 0, 0, 0)
  // Yaz saati kaymalarında bir gün ileri/geri düşerse düzelt
  const drift = dayIndex(guess.getTime()) - day
  if (drift !== 0) guess.setDate(guess.getDate() - drift)
  return guess
}

export function loadStats(): GameStat[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw) as GameStat[]
    return Array.isArray(arr) ? arr.sort((a, b) => b.timestamp - a.timestamp) : []
  } catch {
    return []
  }
}

export function insertStat(s: Omit<GameStat, 'id' | 'timestamp'> & { timestamp?: number }): GameStat[] {
  const stat: GameStat = {
    ...s,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: s.timestamp ?? Date.now(),
  }
  const all = [stat, ...loadStats()]
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* yoksay */
  }
  return all
}

export function clearStats() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* yoksay */
  }
}

export function replaceStats(all: GameStat[]): GameStat[] {
  const sorted = [...all].sort((a, b) => b.timestamp - a.timestamp)
  try {
    localStorage.setItem(KEY, JSON.stringify(sorted))
  } catch {
    /* yoksay */
  }
  return sorted
}

export function successfulDays(stats: GameStat[]): number[] {
  return [
    ...new Set(
      stats
        .filter((s) => s.badge !== 'Başarısız' && s.score > 0)
        .map((s) => dayIndex(s.timestamp)),
    ),
  ].sort((a, b) => b - a)
}

export function calcCurrentStreak(stats: GameStat[]): number {
  const days = successfulDays(stats)
  if (days.length === 0) return 0
  const today = todayIndex()
  const first = days[0]
  if (first !== today && first !== today - 1) return 0
  let streak = 1
  let prev = first
  for (let i = 1; i < days.length; i++) {
    if (days[i] === prev - 1) {
      streak++
      prev = days[i]
    } else break
  }
  return streak
}

export function calcMaxStreak(stats: GameStat[]): number {
  const days = successfulDays(stats)
  if (days.length === 0) return 0
  let max = 1
  let cur = 1
  let prev = days[0]
  for (let i = 1; i < days.length; i++) {
    if (days[i] === prev - 1) cur++
    else {
      if (cur > max) max = cur
      cur = 1
    }
    prev = days[i]
  }
  if (cur > max) max = cur
  return max
}

// Kazanma sonrası streak rozeti (Android ile aynı)
export function streakBadgeOverride(pastStats: GameStat[]): string | null {
  const days = pastStats.map((s) => dayIndex(s.timestamp))
  const today = todayIndex()
  let streak = 1
  let prev = today
  const uniq = [...new Set(days)].sort((a, b) => b - a)
  for (const d of uniq) {
    if (d === today) continue
    if (d === prev - 1) {
      streak++
      prev = d
    } else break
  }
  if (streak === 3) return '3 Günlük Seri İradeli'
  if (streak === 7) return '7 Günlük Seri Azimli'
  if (streak === 30) return '30 Günlük Seri Sudoku Efsanesi'
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// DÜELLO KARNESİ — istatistik ekranındaki ayrı bölüm için özet
// ─────────────────────────────────────────────────────────────────────────────

export interface DuelSummary {
  total: number
  wins: number
  /** Gerçekten çözerek kazanılan turlar */
  solvedWins: number
  /** Rakip 3 hata yaptığı/ayrıldığı için kazanılan turlar */
  walkoverWins: number
  losses: number
  draws: number
  bestScore: number
  fastestSeconds: number | null
  recent: GameStat[]
}

export function isDuelStat(s: GameStat): boolean {
  return s.mode === 'duel'
}

/** Düello turu kazanılmış mı? (sonuç alanı olmayan eski kayıtta puana bakılır) */
export function duelIsWin(s: GameStat): boolean {
  if (s.duelResult === 'solved' || s.duelResult === 'opponent-failed' || s.duelResult === 'walkover') return true
  if (s.duelResult === 'lost' || s.duelResult === 'draw') return false
  return s.score > 0
}

export function duelSummary(stats: GameStat[]): DuelSummary {
  const duels = stats.filter(isDuelStat)
  let wins = 0
  let solvedWins = 0
  let walkoverWins = 0
  let losses = 0
  let draws = 0
  let bestScore = 0
  let fastestSeconds: number | null = null
  for (const s of duels) {
    if (s.duelResult === 'draw') {
      draws++
    } else if (duelIsWin(s)) {
      wins++
      if (s.duelResult === 'solved') solvedWins++
      else walkoverWins++
    } else {
      losses++
    }
    if (s.score > bestScore) bestScore = s.score
    if (s.duelResult === 'solved' && (fastestSeconds === null || s.timeTakenSeconds < fastestSeconds)) {
      fastestSeconds = s.timeTakenSeconds
    }
  }
  return {
    total: duels.length,
    wins,
    solvedWins,
    walkoverWins,
    losses,
    draws,
    bestScore,
    fastestSeconds,
    recent: duels.slice(0, 6),
  }
}
