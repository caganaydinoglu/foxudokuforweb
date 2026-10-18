export type ThemeColor = 'ORANGE' | 'CYAN' | 'EMERALD' | 'PURPLE' | 'GOLD' | 'ROSE'
export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK'

export interface AppSettings {
  relaxationMode: boolean
  ambientEnabled: boolean
  ambientVolume: number
  vibrationEnabled: boolean
  hardcoreMode: boolean
  notificationsEnabled: boolean
  themeColor: ThemeColor
  themeMode: ThemeMode
}

const KEY = 'foxudoku-settings-v1'
const UPDATED_KEY = 'foxudoku-settings-updated-v1'

const THEME_COLORS: ThemeColor[] = ['ORANGE', 'CYAN', 'EMERALD', 'PURPLE', 'GOLD', 'ROSE']
const THEME_MODES: ThemeMode[] = ['SYSTEM', 'LIGHT', 'DARK']

export const defaultSettings: AppSettings = {
  relaxationMode: false,
  ambientEnabled: false,
  ambientVolume: 0.1,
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

// Kullanıcı bir ayarı gerçekten değiştirdiğinde damgayı güncelle (yükleme damgayı bozmaz).
export function updateSettings(s: AppSettings) {
  saveSettings(s)
  try {
    localStorage.setItem(UPDATED_KEY, String(Date.now()))
  } catch {
    /* yoksay */
  }
}

export function settingsUpdatedAt(): number {
  try {
    return Number(localStorage.getItem(UPDATED_KEY) ?? 0) || 0
  } catch {
    return 0
  }
}

// Buluttan gelen ham veriyi güvenli bir AppSettings'e çevirir.
export function parseSettings(raw: unknown): AppSettings {
  const v = (raw ?? {}) as Partial<AppSettings>
  return {
    relaxationMode: typeof v.relaxationMode === 'boolean' ? v.relaxationMode : defaultSettings.relaxationMode,
    ambientEnabled: typeof v.ambientEnabled === 'boolean' ? v.ambientEnabled : defaultSettings.ambientEnabled,
    ambientVolume: typeof v.ambientVolume === 'number' && v.ambientVolume >= 0 && v.ambientVolume <= 1 ? v.ambientVolume : defaultSettings.ambientVolume,
    vibrationEnabled: typeof v.vibrationEnabled === 'boolean' ? v.vibrationEnabled : defaultSettings.vibrationEnabled,
    hardcoreMode: typeof v.hardcoreMode === 'boolean' ? v.hardcoreMode : defaultSettings.hardcoreMode,
    notificationsEnabled:
      typeof v.notificationsEnabled === 'boolean' ? v.notificationsEnabled : defaultSettings.notificationsEnabled,
    themeColor: THEME_COLORS.includes(v.themeColor as ThemeColor) ? (v.themeColor as ThemeColor) : defaultSettings.themeColor,
    themeMode: THEME_MODES.includes(v.themeMode as ThemeMode) ? (v.themeMode as ThemeMode) : defaultSettings.themeMode,
  }
}
