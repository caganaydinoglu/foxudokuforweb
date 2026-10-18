import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, Lock } from 'lucide-react'
import {
  ACHIEVEMENTS,
  CATEGORIES,
  evaluateAchievements,
  type CategoryKey,
} from '../store/achievements'
import type { GameStat } from '../store/stats'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges'

export function BadgesScreen({ stats, onNav }: { stats: GameStat[]; onNav: (n: Nav) => void }) {
  const [cat, setCat] = useState<CategoryKey | 'all'>('all')
  const { t } = useTranslation()
  const evaluated = useMemo(() => evaluateAchievements(stats), [stats])
  const unlockedCount = evaluated.filter((e) => e.unlocked).length
  const shown = cat === 'all' ? evaluated : evaluated.filter((e) => e.def.category === cat)

  return (
    <>
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-btn" onClick={() => onNav('game')} title={t('badges.back')}>
            <ArrowLeft size={20} />
          </button>
          <h1 className="page-title">{t('badges.title')}</h1>
        </div>
      </header>

      <div className="page">
        <div className="summary">
          <div>{t('badges.unlocked')}</div>
          <div className="total">
            {unlockedCount}/{ACHIEVEMENTS.length}
          </div>
          <div className="badge-bar">
            <div className="badge-bar-fill" style={{ width: `${(unlockedCount / ACHIEVEMENTS.length) * 100}%` }} />
          </div>
        </div>

        <div className="chip-row">
          <button className={cat === 'all' ? 'chip sel' : 'chip'} onClick={() => setCat('all')}>
            {t('badges.all')}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              className={cat === c.key ? 'chip sel' : 'chip'}
              onClick={() => setCat(c.key)}
            >
              {t(`badges.categories.${c.key}`)}
            </button>
          ))}
        </div>

        <div className="badge-grid">
          {shown.map(({ def, progress, unlocked }) => {
            const Icon = def.icon
            return (
              <div key={def.id} className={unlocked ? 'badge-tile open' : 'badge-tile'}>
                <div className={`badge-ico cat-${def.category}`}>
                  <Icon size={26} />
                  {!unlocked && (
                    <span className="badge-lock">
                      <Lock size={12} />
                    </span>
                  )}
                </div>
                <b>{t(`badges.defs.${def.id}.name`)}</b>
                <span>{t(`badges.defs.${def.id}.desc`)}</span>
                {def.target > 1 && !unlocked && (
                  <div className="badge-prog">
                    <div className="badge-prog-fill" style={{ width: `${(progress / def.target) * 100}%` }} />
                  </div>
                )}
                {def.target > 1 && !unlocked && (
                  <span className="badge-count">
                    {progress}/{def.target}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
