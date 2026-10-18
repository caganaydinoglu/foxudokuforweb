import { ArrowLeft, BarChart3, Coins, Flame } from 'lucide-react'
import { useTranslation } from 'react-i18next'

type Nav = 'game' | 'streak' | 'stats' | 'settings' | 'badges' | 'shop'

export function StreakScreen({ streak, freezes, coins, onNav }: { streak: number; freezes: number; coins: number; onNav: (n: Nav) => void }) {
  const { t } = useTranslation()
  return (
    <>
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-btn" onClick={() => onNav('game')} title={t('common.back')}>
            <ArrowLeft size={20} />
          </button>
          <h1 className="page-title">{t('streak.title')}</h1>
        </div>
      </header>
      <div className="page" style={{ alignItems: 'center' }}>
        <div className="streak-hero">
          <div className="fire">
            <Flame size={100} color="var(--primary)" strokeWidth={1.5} />
          </div>
          <div className="n">{t('streak.days', { count: streak })}</div>
          <div style={{ color: 'var(--on-surface-variant)' }}>{t('streak.currentStreak')}</div>
          <button className="freeze-line" onClick={() => onNav('shop')}>
            <Coins size={14} /> {t('streak.coinsFreezes', { coins, freezes })}
          </button>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <h3>{t('streak.howItWorks')}</h3>
          {t('streak.howItWorksDetail')}
        </div>
        <div style={{ height: 40 }} />
        <button className="btn ghost" onClick={() => onNav('stats')}>
          <BarChart3 size={18} /> {t('streak.viewStats')}
        </button>
      </div>
    </>
  )
}
