import type { Difficulty } from '../domain/sudoku'

export interface GameStat {
  id: string
  gridSize: number
  difficulty: Difficulty
  timeTakenSeconds: number
  hintsUsed: number
  score: number
  badge: string | null
  timestamp: number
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
