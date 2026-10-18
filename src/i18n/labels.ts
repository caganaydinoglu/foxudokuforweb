import type { TFunction } from 'i18next'

// Oyun içi "rozet/puanlama" etiketleri veri olarak Türkçe saklanır (localStorage + düello
// kayıtlarıyla geriye dönük uyumluluk için). Görüntülerken çeviri anahtarına eşlenir.
const RATING_KEYS: Record<string, string> = {
  'Hızlı Zekâ': 'rating.fast',
  'Kusursuz Seçim': 'rating.perfect',
  'Sudoku Ustası': 'rating.master',
  'Tamamlandı': 'rating.completed',
  'Başarısız': 'rating.failed',
  '3 Günlük Seri İradeli': 'rating.streak3',
  '7 Günlük Seri Azimli': 'rating.streak7',
  '30 Günlük Seri Sudoku Efsanesi': 'rating.streak30',
}

/** Türkçe saklanan rozet değerini seçili dile çevirir; bilinmeyen değeri olduğu gibi bırakır. */
export function ratingLabel(badge: string | null | undefined, t: TFunction): string {
  if (!badge) return ''
  const key = RATING_KEYS[badge]
  return key ? t(key) : badge
}

/** Bir rozet "başarısız" anlamına mı geliyor? (veri değeri sabittir, değiştirilmez) */
export function isFailedRating(badge: string | null | undefined): boolean {
  return badge === 'Başarısız'
}

/** Zorluk dahili değerini (KOLAY/ORTA/ZOR) seçili dile çevirir. */
export function difficultyLabel(difficulty: string, t: TFunction): string {
  const key = `difficulty.${difficulty}`
  const translated = t(key)
  return translated === key ? difficulty : translated
}
