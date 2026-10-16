import { useState } from 'react'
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
  {
    icon: <LayoutGrid size={44} color="var(--primary)" />,
    title: 'Tahtaya dokun, sayıyı yaz',
    text: 'Boş hücreye dokun, alttan rakamı seç. Her satır, sütun ve kutuda rakamlar bir kez olur. Klavyen varsa 1-9 tuşları da çalışır.',
  },
  {
    icon: <Lightbulb size={44} color="var(--primary)" />,
    title: '3 hata, 3 ipucu',
    text: '3 yanlışta oyun biter, ama geri al sınırsızdır. Takılırsan ipucu kullan; bitirdiğin her oyun para ve rozet kazandırır.',
  },
  {
    icon: <Flame size={44} color="var(--primary)" />,
    title: 'Her gün oyna, serini büyüt',
    text: 'Günde tek zafer serini korur. Kaçırırsan dondurma kurtarır — mağazadan almayı unutma. İyi oyunlar, tilki seninle!',
  },
]

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0)
  const last = step === STEPS.length - 1

  return (
    <div className="overlay">
      <div className="dialog ob-card">
        <FoxLogo size={56} />
        <div className="ob-icon">{STEPS[step].icon}</div>
        <h2>{STEPS[step].title}</h2>
        <p>{STEPS[step].text}</p>
        <div className="ob-dots">
          {STEPS.map((_, i) => (
            <span key={i} className={i === step ? 'ob-dot on' : 'ob-dot'} />
          ))}
        </div>
        <div className="btn-row">
          {step > 0 ? (
            <button className="btn ghost" onClick={() => setStep(step - 1)}>
              Geri
            </button>
          ) : (
            <button className="btn ghost" onClick={onDone}>
              Geç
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
            {last ? 'Oynamaya Başla' : 'İleri'}
          </button>
        </div>
      </div>
    </div>
  )
}
