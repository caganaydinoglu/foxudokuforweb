// i18n yapılandırması — varsayılan dil Türkçe; tarayıcı dili otomatik algılanmaz,
// kullanıcı Ayarlar'dan manuel seçer. Eksik çeviriler Türkçe'ye düşer (fallback).
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import tr from './tr.json'
import en from './en.json'

// Çevirileri tembel yüklemek için: sadece tr ve en başlangıçta dahil.
// Diğer diller gerektiğinde dinamik import ile yüklenir.
export const SUPPORTED_LANGUAGES = [
  { code: 'tr', name: 'Türkçe', native: 'Türkçe' },
  { code: 'en', name: 'English', native: 'English' },
  { code: 'de', name: 'Deutsch', native: 'Deutsch' },
  { code: 'es', name: 'Español', native: 'Español' },
  { code: 'fr', name: 'Français', native: 'Français' },
  { code: 'it', name: 'Italiano', native: 'Italiano' },
  { code: 'pt', name: 'Português', native: 'Português' },
  { code: 'ru', name: 'Русский', native: 'Русский' },
  { code: 'ar', name: 'العربية', native: 'العربية' },
  { code: 'zh', name: '中文', native: '中文' },
  { code: 'ja', name: '日本語', native: '日本語' },
  { code: 'ko', name: '한국어', native: '한국어' },
  { code: 'nl', name: 'Nederlands', native: 'Nederlands' },
  { code: 'pl', name: 'Polski', native: 'Polski' },
] as const

export type LangCode = (typeof SUPPORTED_LANGUAGES)[number]['code']

const STORAGE_KEY = 'foxudoku-lang-v1'

export function getStoredLang(): LangCode {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    if (v && SUPPORTED_LANGUAGES.some((l) => l.code === v)) return v as LangCode
  } catch {
    /* yoksay */
  }
  return 'tr'
}

export function setStoredLang(code: LangCode) {
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch {
    /* yoksay */
  }
}

// Başlangıçta sadece tr ve en yüklenir; diğerleri lazy.
const resources: Record<string, { translation: any }> = {
  tr: { translation: tr },
  en: { translation: en },
}

i18n.use(initReactI18next).init({
  resources,
  lng: getStoredLang(),
  fallbackLng: 'tr',
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
})

// Diğer dilleri tembel yükle.
export async function loadLanguage(code: LangCode) {
  if (i18n.hasResourceBundle(code, 'translation')) return
  try {
    const mod = await import(`./languages/${code}.json`)
    i18n.addResourceBundle(code, 'translation', mod.default ?? mod, true, true)
  } catch (e) {
    console.warn('Dil yüklenemedi:', code, e)
  }
}

export default i18n
