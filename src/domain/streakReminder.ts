// Akşam seri hatırlatıcısının saf (React'siz, tarayıcısız) yardımcıları.
// Gönderici tarafındaki karşılığı: scheduler/reminder-logic.mjs
import { dayIndex, type GameStat } from '../store/stats'

/** Varsayılan hatırlatma saati (yerel saat). */
export const DEFAULT_REMINDER_TIME = '20:00'

/**
 * Gönderici 30 dakikada bir çalıştığı için saatler 30 dakikalık dilimlere
 * yuvarlanır. Böylece kullanıcının gördüğü saat ile bildirimin geldiği saat
 * birbirini tutar.
 */
export const REMINDER_SLOT_MINUTES = 30

/** "20:00" biçiminde geçerli bir saat mi? */
export function isValidReminderTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(value)
}

/** Saati en yakın 30 dakikalık dilime yuvarlar; geçersizse varsayılana döner. */
export function snapReminderTime(value: string): string {
  if (!isValidReminderTime(value)) return DEFAULT_REMINDER_TIME
  const [h, m] = value.split(':').map(Number)
  const total = Math.min(
    23 * 60 + 30,
    Math.round((h * 60 + m) / REMINDER_SLOT_MINUTES) * REMINDER_SLOT_MINUTES,
  )
  const hh = String(Math.floor(total / 60)).padStart(2, '0')
  const mm = String(total % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

/**
 * Yerel takvim günü anahtarı: "2026-10-20".
 * Gönderici de aynı biçimi kullanır (IANA saat dilimi ile).
 */
export function localDayKey(now: number = Date.now(), timeZone?: string): string {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(now)
      const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
      const y = get('year')
      const m = get('month')
      const d = get('day')
      if (y && m && d) return `${y}-${m}-${d}`
    } catch {
      /* geçersiz saat dilimi → yerel saate düş */
    }
  }
  const d = new Date(now)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Bugün başarılı (kazanılmış) bir oyun var mı? Seri korunmuş sayılır. */
export function hasSuccessToday(stats: GameStat[], now: number = Date.now()): boolean {
  const today = dayIndex(now)
  return stats.some(
    (s) => s.badge !== 'Başarısız' && s.score > 0 && dayIndex(s.timestamp) === today,
  )
}

/** Yerel saat, seçilen hatırlatma saatini geçti mi? */
export function isPastReminderTime(reminderTime: string, now: number = Date.now()): boolean {
  if (!isValidReminderTime(reminderTime)) return false
  const [h, m] = reminderTime.split(':').map(Number)
  const d = new Date(now)
  return d.getHours() * 60 + d.getMinutes() >= h * 60 + m
}
