import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Flame, LayoutGrid, Lightbulb } from 'lucide-react'
import { FoxLogo } from './FoxLogo'

const KEY = 'foxudoku-onboarded-v1'

export function shouldShowOnboarding(): boolean {
  try {
    if (localStorage.getItem(KEY)) return false
    // Oyun geçmişi olanlar eski oyuncudur: turu gösterme, bayrağı sessizce işaretle
    const raw = localStorage.getItem('foxudoku-stats-v1')
    if (raw && (JSON.parse(raw) as unknown[]).length > 0) {
      localStorage.setItem(KEY, '1')
      return false
    }
    return true
  } catch {
    return false
  }
}

export function markOnboarded() {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    /* yoksay */
  }
}

const STEPS = [
  { key: 'step1', icon: <LayoutGrid size={44} color="var(--primary)" /> },
  { key: 'step2', icon: <Lightbulb size={44} color="var(--primary)" /> },
  { key: 'step3', icon: <Flame size={44} color="var(--primary)" /> },
]

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const { t } = useTranslation()
  const last = step === STEPS.length - 1
  const stepKey = STEPS[step].key

  return (
    <div className="overlay">
      <div className="dialog ob-card">
        <FoxLogo size={56} />
        <div className="ob-icon">{STEPS[step].icon}</div>
        <h2>{t(`onboarding.${stepKey}Title`)}</h2>
        <p>{t(`onboarding.${stepKey}Text`)}</p>
        <div className="ob-dots">
          {STEPS.map((_, i) => (
            <span key={i} className={i === step ? 'ob-dot on' : 'ob-dot'} />
          ))}
        </div>
        <div className="btn-row">
          {step > 0 ? (
            <button className="btn ghost" onClick={() => setStep(step - 1)}>
              {t('onboarding.back')}
            </button>
          ) : (
            <button className="btn ghost" onClick={onDone}>
              {t('onboarding.skip')}
            </button>
          )}
          <button
            className="btn"
            style={{ marginTop: 16 }}
            onClick={() => {
              if (last) onDone()
              else setStep(step + 1)
            }}
          >
            {last ? t('onboarding.done') : t('onboarding.next')}
          </button>
        </div>
      </div>
    </div>
  )
}
