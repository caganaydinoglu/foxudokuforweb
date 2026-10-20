// Gönderici tarafının saf yardımcıları (tarayıcı API'si yok, test edilebilir).
// İstemci tarafındaki karşılığı: src/domain/streakReminder.ts

/** "20:00" -> 1200 (dakika). Geçersizse null. */
export function parseTime(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(String(value ?? ''))
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  return hour * 60 + minute
}

/**
 * Verilen anda belirtilen IANA saat dilimindeki yerel gün ve dakika.
 * Geçersiz saat diliminde UTC'ye düşer (gönderici asla patlamamalı).
 */
export function localParts(now, timeZone) {
  const options = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }
  let formatter
  try {
    formatter = new Intl.DateTimeFormat('en-CA', { ...options, timeZone })
  } catch {
    formatter = new Intl.DateTimeFormat('en-CA', { ...options, timeZone: 'UTC' })
  }
  const parts = Object.fromEntries(
    formatter.formatToParts(now).map((part) => [part.type, part.value]),
  )
  const day = `${parts.year}-${parts.month}-${parts.day}`
  const minutes = Number(parts.hour) * 60 + Number(parts.minute)
  return {
    day,
    minutes,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  }
}

/**
 * Bildirim gönderilmeli mi?
 *
 * Koşullar:
 *  - seri >= 1 (korunacak bir seri olmalı)
 *  - hatırlatma saati geçerli ve yerel saatte geçmiş olmalı
 *  - aynı yerel gün için daha önce gönderilmemiş olmalı
 *  - bugün başarılı oyun yoksa
 *  - gecikme `windowMinutes` içinde (gece yarısını aşan geç gönderimleri engeller)
 */
export function shouldSend({
  now,
  timeZone,
  reminderTime,
  lastSentDay,
  lastSuccessDay,
  streak,
  freezes = 0,
  windowMinutes = 180,
}) {
  if (!Number.isFinite(streak) || streak < 1) return false
  const target = parseTime(reminderTime)
  if (target === null) return false

  const local = localParts(now, timeZone)
  if (typeof lastSentDay === 'string' && local.day === lastSentDay) return false
  if (typeof lastSuccessDay === 'string' && local.day === lastSuccessDay) return false

  // Seri hâlâ canlı mı? Dünden eski bir başarı ve hiç dondurma yoksa seri
  // zaten kırılmıştır; bayat bir "serin bitecek" bildirimi göndermeyelim.
  if (typeof lastSuccessDay === 'string') {
    const yesterday = localParts(new Date(now.getTime() - 86_400_000), timeZone).day
    if (lastSuccessDay !== yesterday && Number(freezes) <= 0) return false
  }

  const delta = local.minutes - target
  if (delta < 0) return false
  if (delta > windowMinutes) return false
  return true
}

/** {{değişken}} yer tutucularını doldurur. */
export function interpolate(template, vars) {
  return String(template ?? '').replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, key) => {
    const value = vars[key.trim()]
    return value === undefined || value === null ? '' : String(value)
  })
}
