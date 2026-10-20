import { describe, it, expect } from 'vitest'
import { parseTime, localParts, shouldSend, interpolate } from './reminder-logic.mjs'

describe('parseTime', () => {
  it('geçerli saatleri dakikaya çevirir', () => {
    expect(parseTime('00:00')).toBe(0)
    expect(parseTime('20:00')).toBe(1200)
    expect(parseTime('23:30')).toBe(1410)
  })

  it('geçersizleri reddeder', () => {
    expect(parseTime('24:00')).toBe(null)
    expect(parseTime('20:60')).toBe(null)
    expect(parseTime('')).toBe(null)
    expect(parseTime(null)).toBe(null)
  })
})

describe('localParts', () => {
  it('IANA saat dilimine göre yerel gün ve dakika verir', () => {
    // 2026-10-20 17:30 UTC = 20:30 Istanbul (UTC+3)
    const parts = localParts(new Date('2026-10-20T17:30:00Z'), 'Europe/Istanbul')
    expect(parts.day).toBe('2026-10-20')
    expect(parts.minutes).toBe(20 * 60 + 30)
  })

  it('geçersiz saat diliminde UTCye düşer', () => {
    const parts = localParts(new Date('2026-10-20T17:30:00Z'), 'Boyle/BirSeyYok')
    expect(parts.day).toBe('2026-10-20')
    expect(parts.minutes).toBe(17 * 60 + 30)
  })
})

describe('shouldSend', () => {
  const base = {
    timeZone: 'Europe/Istanbul',
    reminderTime: '20:00',
    lastSentDay: null,
    lastSuccessDay: null,
    streak: 5,
  }

  it('saat geldiyse ve bugün oynanmadıysa gönderir', () => {
    expect(shouldSend({ ...base, now: new Date('2026-10-20T17:30:00Z') })).toBe(true)
  })

  it('saat gelmediyse göndermez', () => {
    expect(shouldSend({ ...base, now: new Date('2026-10-20T16:30:00Z') })).toBe(false)
  })

  it('aynı gün daha önce gönderildiyse göndermez', () => {
    expect(
      shouldSend({
        ...base,
        now: new Date('2026-10-20T17:30:00Z'),
        lastSentDay: '2026-10-20',
      }),
    ).toBe(false)
  })

  it('bugün başarılı oyun varsa göndermez', () => {
    expect(
      shouldSend({
        ...base,
        now: new Date('2026-10-20T17:30:00Z'),
        lastSuccessDay: '2026-10-20',
      }),
    ).toBe(false)
  })

  it('seri 0 ise göndermez', () => {
    expect(shouldSend({ ...base, now: new Date('2026-10-20T17:30:00Z'), streak: 0 })).toBe(false)
  })

  it('seri zaten kırıldıysa (dün de oynanmadı, dondurma yok) göndermez', () => {
    expect(
      shouldSend({
        ...base,
        now: new Date('2026-10-20T17:30:00Z'),
        lastSuccessDay: '2026-10-17',
        freezes: 0,
      }),
    ).toBe(false)
  })

  it('dondurma varsa eski seri için gönderir', () => {
    expect(
      shouldSend({
        ...base,
        now: new Date('2026-10-20T17:30:00Z'),
        lastSuccessDay: '2026-10-17',
        freezes: 1,
      }),
    ).toBe(true)
  })

  it('3 saatten fazla gecikmişse göndermez (gece yarısı spamı yok)', () => {
    // 20:30 UTC = 23:30 Istanbul; 20:00 hatırlatmasından 3.5 saat sonra
    expect(shouldSend({ ...base, now: new Date('2026-10-20T20:30:00Z') })).toBe(false)
  })

  it('tam 3 saatlik gecikmeyi kabul eder', () => {
    // 20:00 UTC = 23:00 Istanbul
    expect(shouldSend({ ...base, now: new Date('2026-10-20T20:00:00Z') })).toBe(true)
  })
})

describe('interpolate', () => {
  it('yer tutucuları doldurur', () => {
    expect(interpolate('Serin {{streak}} gün!', { streak: 7 })).toBe('Serin 7 gün!')
    expect(interpolate('{{ bos }}', {})).toBe('')
  })
})
