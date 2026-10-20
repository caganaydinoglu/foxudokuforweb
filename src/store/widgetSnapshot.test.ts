import { beforeEach, describe, expect, it } from 'vitest'
import {
  buildWidgetSnapshot,
  clearWidgetToken,
  generateWidgetToken,
  getOrCreateWidgetToken,
  localIsoDay,
  peekWidgetToken,
} from './widgetSnapshot'
import { dayIndexToNoon, todayIndex, type GameStat } from './stats'

function statAt(dayOffset: number, overrides: Partial<GameStat> = {}): GameStat {
  const day = todayIndex() + dayOffset
  return {
    id: `stat-${day}`,
    gridSize: 9,
    difficulty: 'ORTA',
    timeTakenSeconds: 120,
    hintsUsed: 0,
    score: 100,
    badge: 'İradeli',
    timestamp: dayIndexToNoon(day).getTime(),
    ...overrides,
  }
}

describe('widgetSnapshot', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('son başarılı günleri ve bugün durumunu üretir', () => {
    const now = Date.now()
    const snapshot = buildWidgetSnapshot({
      uid: 'uid-1',
      stats: [
        statAt(0),
        statAt(-1),
        statAt(-3),
        statAt(0, { badge: 'Başarısız', score: 0 }),
      ],
      streak: 2,
      freezes: 1,
      language: 'tr-TR',
      themeColor: 'ORANGE',
      now,
    })

    expect(snapshot.uid).toBe('uid-1')
    expect(snapshot.streak).toBe(2)
    expect(snapshot.freezes).toBe(1)
    expect(snapshot.todayPlayed).toBe(true)
    expect(snapshot.playedDays).toEqual([
      localIsoDay(todayIndex(now)),
      localIsoDay(todayIndex(now) - 1),
      localIsoDay(todayIndex(now) - 3),
    ])
    expect(snapshot.language).toBe('tr')
    expect(snapshot.themeColor).toBe('ORANGE')
    expect(snapshot.updatedAt).toBe(now)
  })

  it('başarısız oyunu gün saymaz', () => {
    const snapshot = buildWidgetSnapshot({
      uid: 'uid-1',
      stats: [statAt(-1), statAt(0, { badge: 'Başarısız', score: 0 })],
      streak: 0,
      freezes: 0,
      language: 'en',
      themeColor: 'CYAN',
    })
    expect(snapshot.todayPlayed).toBe(false)
    expect(snapshot.playedDays).toEqual([localIsoDay(todayIndex() - 1)])
  })

  it('negatif seri/dondurma değerlerini sıfıra çeker', () => {
    const snapshot = buildWidgetSnapshot({
      uid: 'uid-1',
      stats: [],
      streak: -4,
      freezes: -2.7,
      language: '',
      themeColor: 'EMERALD',
    })
    expect(snapshot.streak).toBe(0)
    expect(snapshot.freezes).toBe(0)
    expect(snapshot.language).toBe('tr')
  })

  it('token üretir, saklar ve temizler', () => {
    expect(peekWidgetToken()).toBeNull()
    const first = getOrCreateWidgetToken()
    expect(first).toMatch(/^[A-Za-z0-9_-]{20,40}$/)
    expect(getOrCreateWidgetToken()).toBe(first)
    expect(peekWidgetToken()).toBe(first)
    const second = generateWidgetToken()
    expect(second).toMatch(/^[A-Za-z0-9_-]{20,40}$/)
    expect(second).not.toBe(first)
    clearWidgetToken()
    expect(peekWidgetToken()).toBeNull()
  })
})
