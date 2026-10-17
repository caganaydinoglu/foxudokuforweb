import { useMemo } from 'react'
import { ArrowLeft, Medal, Trophy, X } from 'lucide-react'
import { formatTime } from '../domain/sudoku'
import { calcCurrentStreak, calcMaxStreak, dayIndex, dayIndexToNoon, todayIndex, type GameStat } from '../store/stats'
import { ACHIEVEMENTS, evaluateAchievements } from '../store/achievements'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges'

export function StatsScreen({ stats, streak, onNav }: { stats: GameStat[]; streak?: number; onNav: (n: Nav) => void }) {
  const total = useMemo(() => stats.reduce((a, s) => a + s.score, 0), [stats])
  const max = useMemo(() => calcMaxStreak(stats), [stats])
  // Başlıktaki seri ile aynı olması için (dondurma hakkı kullanılmışsa o kazanır) dışarıdan gelen değeri tercih ederiz.
  const cur = useMemo(() => streak ?? calcCurrentStreak(stats), [streak, stats])

  return (
    <>
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-btn" onClick={() => onNav('game')} title="Geri">
            <ArrowLeft size={20} />
          </button>
          <div>
            <div style={{ color: 'var(--primary)', fontWeight: 800 }}>FOXUDOKU</div>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--on-surface-variant)' }}>GEÇMİŞ İSTATİSTİKLER</div>
          </div>
        </div>
      </header>

      <div className="page">
        {stats.length === 0 ? (
          <div className="center" style={{ padding: 60, color: 'var(--on-surface-variant)' }}>
            Henüz oyun oynanmadı.
          </div>
        ) : (
          <>
            <div className="summary">
              <div>Toplam Puan</div>
              <div className="total">{total}</div>
              <div>{stats.length} Oyun Oynandı</div>
              <div className="split">
                <div>
                  <div style={{ fontSize: 12 }}>Şu Anki Seri</div>
                  <div style={{ fontWeight: 900, fontSize: 20 }}>{cur} Gün</div>
                </div>
                <div>
                  <div style={{ fontSize: 12 }}>En Yüksek Seri</div>
                  <div style={{ fontWeight: 900, fontSize: 20 }}>{max} Gün</div>
                </div>
              </div>
            </div>

            <WeeklyChart stats={stats} />

            <BadgeTeaser stats={stats} onNav={onNav} />

            <ActivityHeatmap stats={stats} />

            <h3 style={{ margin: '4px 4px 0' }}>Oyun Geçmişi</h3>
            {stats.map((s) => (
              <div key={s.id} className="stat-card">
                <div className="top">
                  <b style={{ color: 'var(--on-bg)' }}>
                    {s.gridSize}x{s.gridSize} - {s.difficulty}
                  </b>
                  <span className="pts">{s.score} Puan</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                  <span>Süre: {formatTime(s.timeTakenSeconds)}</span>
                  <span>İpucu: {s.hintsUsed}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 12 }}>
                  {s.badge ? (
                    <span className={s.badge === 'Başarısız' ? 'badge-pill bad' : 'badge-pill'} style={{ marginTop: 0 }}>
                      {s.badge === 'Başarısız' ? <X size={13} /> : <Medal size={13} />} {s.badge}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                    {new Date(s.timestamp).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </>
  )
}

function WeeklyChart({ stats }: { stats: GameStat[] }) {
  const today = todayIndex()
  const days = Array.from({ length: 7 }, (_, k) => {
    const idx = today - (6 - k)
    const sum = stats.filter((s) => dayIndex(s.timestamp) === idx).reduce((a, s) => a + s.score, 0)
    const label =
      k === 6
        ? 'Bugün'
        : dayIndexToNoon(idx)
            .toLocaleDateString('tr-TR', { weekday: 'short' })
            .replace('.', '')
            .slice(0, 3)
    return { label, sum }
  })
  const max = Math.max(0, ...days.map((d) => d.sum))
  const min = Math.min(0, ...days.map((d) => d.sum))

  return (
    <div className="card">
      <h3>Son 7 Günlük Puan</h3>
      <div className="chart">
        {days.map((d, i) => (
          <div key={i} className="bar-col">
            <div className="bar-pos">
              {d.sum > 0 && max > 0 && (
                <div className="bar" style={{ height: `${Math.max(8, (d.sum / max) * 60)}px` }} />
              )}
            </div>
            <div className="baseline" />
            <div className="bar-neg" style={{ minHeight: min < 0 ? 30 : 0 }}>
              {d.sum < 0 && min < 0 && (
                <div className="bar neg" style={{ height: `${Math.max(8, (Math.abs(d.sum) / Math.abs(min)) * 30)}px` }} />
              )}
            </div>
            <div className="bar-label" style={{ color: d.sum > 0 ? 'var(--primary)' : d.sum < 0 ? 'var(--error)' : 'var(--on-surface-variant)' }}>
              {d.sum}
            </div>
            <div className="day-label">{d.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

const HEAT_WEEKS = 26
const MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

function ActivityHeatmap({ stats }: { stats: GameStat[] }) {
  const MS = 1000 * 60 * 60 * 24
  const now = new Date()
  now.setHours(12, 0, 0, 0)
  const todayIdx = (now.getDay() + 6) % 7 // Pazartesi=0
  const start = new Date(now.getTime() - ((HEAT_WEEKS - 1) * 7 + todayIdx) * MS)

  const byDay = new Map<number, { games: number; score: number }>()
  for (const s of stats) {
    const d = new Date(s.timestamp)
    d.setHours(12, 0, 0, 0)
    const key = d.getTime()
    const cur = byDay.get(key) ?? { games: 0, score: 0 }
    cur.games += 1
    cur.score += s.score
    byDay.set(key, cur)
  }
  const maxScore = Math.max(0, ...[...byDay.values()].map((v) => v.score))

  const weeks: { date: Date; future: boolean; games: number; score: number }[][] = []
  for (let w = 0; w < HEAT_WEEKS; w++) {
    const days = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getTime() + (w * 7 + d) * MS)
      const future = date.getTime() > now.getTime()
      const v = future ? null : byDay.get(date.getTime())
      days.push({ date, future, games: v?.games ?? 0, score: v?.score ?? 0 })
    }
    weeks.push(days)
  }

  const totalGames = weeks.flat().reduce((a, d) => a + d.games, 0)
  const totalScore = weeks.flat().reduce((a, d) => a + d.score, 0)

  const level = (score: number) =>
    score <= 0 || maxScore <= 0 ? 0 : Math.min(4, Math.ceil((score / maxScore) * 4))

  let lastMonth = -1

  return (
    <div className="card">
      <h3>Aktivite</h3>
      <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 12 }}>
        Son 6 ay: {totalGames} oyun • {totalScore} puan
      </div>
      <div className="heat-scroll">
        <div className="heat">
          {weeks.map((days, w) => {
            const m = days[0].date.getMonth()
            const showMonth = m !== lastMonth
            lastMonth = m
            return (
              <div key={w} className="heat-week">
                <div className="heat-month">{showMonth ? MONTHS_TR[m] : ''}</div>
                {days.map((d, i) => (
                  <div
                    key={i}
                    className={d.future ? 'heat-cell future' : `heat-cell lv${level(d.score)}`}
                    title={
                      d.future
                        ? ''
                        : `${d.date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}: ` +
                          (d.games > 0 ? `${d.games} oyun, ${d.score} puan` : 'oynanmadı')
                    }
                  />
                ))}
              </div>
            )
          })}
        </div>
      </div>
      <div className="heat-legend">
        <span>Az</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={`heat-cell lv${l}`} />
        ))}
        <span>Çok</span>
      </div>
    </div>
  )
}

function BadgeTeaser({ stats, onNav }: { stats: GameStat[]; onNav: (n: 'game' | 'streak' | 'stats' | 'settings' | 'badges') => void }) {
  const unlocked = evaluateAchievements(stats).filter((e) => e.unlocked).length
  return (
    <button className="stat-card badge-teaser" onClick={() => onNav('badges')}>
      <span className="badge-ico cat-rozet">
        <Trophy size={24} />
      </span>
      <span style={{ flex: 1, textAlign: 'left' }}>
        <b style={{ display: 'block', color: 'var(--on-bg)' }}>Rozetlerim</b>
        <span style={{ fontSize: 12 }}>{unlocked}/{ACHIEVEMENTS.length} açıldı</span>
      </span>
      <span style={{ color: 'var(--primary)', fontWeight: 900 }}>→</span>
    </button>
  )
}
