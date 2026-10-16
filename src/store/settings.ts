export type ThemeColor = 'ORANGE' | 'CYAN' | 'EMERALD' | 'PURPLE' | 'GOLD' | 'ROSE'
export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK'

export interface AppSettings {
  relaxationMode: boolean
  vibrationEnabled: boolean
  hardcoreMode: boolean
  notificationsEnabled: boolean
  themeColor: ThemeColor
  themeMode: ThemeMode
}

const KEY = 'foxudoku-settings-v1'

export const defaultSettings: AppSettings = {
  relaxationMode: false,
  vibrationEnabled: true,
  hardcoreMode: false,
  notificationsEnabled: true,
  themeColor: 'ORANGE',
  themeMode: 'DARK',
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultSettings
    return { ...defaultSettings, ...(JSON.parse(raw) as Partial<AppSettings>) }
  } catch {
    return defaultSettings
  }
}

export function saveSettings(s: AppSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* yoksay */
  }
}
