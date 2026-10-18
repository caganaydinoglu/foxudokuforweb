import { beforeEach, describe, expect, it } from 'vitest'
import {
  defaultSettings,
  loadSettings,
  parseSettings,
  saveSettings,
  settingsUpdatedAt,
  updateSettings,
} from './settings'

beforeEach(() => {
  localStorage.clear()
})

describe('parseSettings', () => {
  it('bilinmeyen/kaldırılmış alanları sonuca koymaz', () => {
    const s = parseSettings({ hardcoreMode: true, notificationsEnabled: true, eskiAlan: 'x' })
    expect(s.hardcoreMode).toBe(true)
    expect('notificationsEnabled' in s).toBe(false)
    expect('eskiAlan' in s).toBe(false)
  })

  it('geçersiz değerleri varsayılana çeker', () => {
    const s = parseSettings({
      ambientVolume: 5,
      themeColor: 'MOR',
      themeMode: 'AUTO',
      vibrationEnabled: 'evet',
    })
    expect(s.ambientVolume).toBe(defaultSettings.ambientVolume)
    expect(s.themeColor).toBe(defaultSettings.themeColor)
    expect(s.themeMode).toBe(defaultSettings.themeMode)
    expect(s.vibrationEnabled).toBe(defaultSettings.vibrationEnabled)
  })

  it('undefined/null girdide tam varsayılan döner', () => {
    expect(parseSettings(undefined)).toEqual(defaultSettings)
    expect(parseSettings(null)).toEqual(defaultSettings)
  })
})

describe('loadSettings / saveSettings', () => {
  it('kayıt yoksa varsayılan döner', () => {
    expect(loadSettings()).toEqual(defaultSettings)
  })

  it('kaydedilen ayarlar geri okunur', () => {
    const s = { ...defaultSettings, themeColor: 'ROSE' as const, ambientEnabled: true }
    saveSettings(s)
    expect(loadSettings()).toEqual(s)
  })

  it('eski sürümden kalan notificationsEnabled alanını temizler', () => {
    localStorage.setItem('foxudoku-settings-v1', JSON.stringify({ ...defaultSettings, notificationsEnabled: true }))
    expect('notificationsEnabled' in loadSettings()).toBe(false)
  })

  it('bozuk kayıtta varsayılana döner', () => {
    localStorage.setItem('foxudoku-settings-v1', '{bozuk json')
    expect(loadSettings()).toEqual(defaultSettings)
  })
})

describe('settingsUpdatedAt / updateSettings', () => {
  it('loadSettings damgayı değiştirmez', () => {
    loadSettings()
    expect(settingsUpdatedAt()).toBe(0)
  })

  it('updateSettings ayarı ve damgayı kaydeder', () => {
    updateSettings({ ...defaultSettings, hardcoreMode: true })
    expect(settingsUpdatedAt()).toBeGreaterThan(0)
    expect(loadSettings().hardcoreMode).toBe(true)
  })
})
