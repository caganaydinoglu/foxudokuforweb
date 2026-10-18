// Tilki maskotunun söylediği bilgi, taktik ve notlar.
// Türkçe ve İngilizce bilgiler paketle birlikte gelir; diğer diller
// `src/i18n/index.ts` içindeki loadLanguage() ile tembel yüklenip kaydedilir.
import trFacts from '../i18n/facts/tr.json'
import enFacts from '../i18n/facts/en.json'

const tables: Record<string, string[]> = {
  tr: trFacts.facts,
  en: enFacts.facts,
}

/** Seçili dil için bilgileri kaydet (dil paketiyle birlikte yüklenir). */
export function registerFacts(lang: string, facts: string[]): void {
  if (Array.isArray(facts) && facts.length > 0) tables[lang] = facts
}

/** Dilin bilgileri hazır mı? (değilse Türkçe'ye düşülür) */
export function hasFactsFor(lang: string): boolean {
  return Array.isArray(tables[lang])
}

export function randomFact(lang = 'tr', excludeIndex = -1): { text: string; index: number } {
  const list = tables[lang] ?? tables.tr
  if (!list || list.length === 0) return { text: '', index: -1 }
  let index = Math.floor(Math.random() * list.length)
  if (list.length > 1) {
    let guard = 0
    while (index === excludeIndex && guard < 10) {
      index = Math.floor(Math.random() * list.length)
      guard++
    }
  }
  return { text: list[index], index }
}
