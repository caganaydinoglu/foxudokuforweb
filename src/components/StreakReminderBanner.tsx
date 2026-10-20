// Akşam hatırlatıcısının uygulama içi yedeği.
//
// Push izni verilmemişse, tarayıcı desteklemiyorsa veya gönderici henüz
// kurulmadıysa kullanıcı yine de uyarıyı görsün diye oyun ekranında ince bir
// şerit gösterilir. Odak modunda (GameScreen erken return) render edilmez.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Flame, X } from 'lucide-react'
import type { AppSettings } from '../store/settings'
import type { GameStat } from '../store/stats'
import { hasSuccessToday, isPastReminderTime, localDayKey } from '../domain/streakReminder'

const DISMISS_KEY = 'foxudoku-reminder-dismissed-v1'

export function StreakReminderBanner({
  settings,
  stats,
  streak,
  freezes,
}: {
  settings: AppSettings
  stats: GameStat[]
  streak: number
  freezes: number
}) {
  const { t } = useTranslation()
  const [now, setNow] = useState(() => Date.now())
  const [dismissed, setDismissed] = useState<string | null>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY)
    } catch {
      return null
    }
  })

  // Uygulama açıkken saat geçerse şerit kendiliğinden görünsün.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  if (!settings.streakReminderEnabled) return null
  if (streak < 1) return null
  if (hasSuccessToday(stats, now)) return null
  if (!isPastReminderTime(settings.streakReminderTime, now)) return null

  const today = localDayKey(now)
  if (dismissed === today) return null

  const body =
    freezes > 0
      ? t('reminder.bannerBodyFreeze', { streak })
      : t('reminder.bannerBody', { streak })

  return (
    <div className="streak-reminder" role="status">
      <Flame size={18} className="streak-reminder-icon" />
      <div className="streak-reminder-text">
        <b>{t('reminder.bannerTitle')}</b>
        <span>{body}</span>
      </div>
      <button
        className="icon-btn"
        aria-label={t('common.close')}
        onClick={() => {
          try {
            localStorage.setItem(DISMISS_KEY, today)
          } catch {
            /* yoksay */
          }
          setDismissed(today)
        }}
      >
        <X size={16} />
      </button>
    </div>
  )
}
