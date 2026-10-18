// ─────────────────────────────────────────────────────────────────────────────
// ODA KURULUŞ SEÇENEKLERİ — tahta boyutu + zorluk ("RASTGELE" dahil)
//
// Hem düello hem ortak çözüm lobisi aynı seçenekleri sunar; "rastgele" seçimi
// oda kurulurken gerçek değere çevrilir ki iki cihaz da aynı değeri okusun.
// ─────────────────────────────────────────────────────────────────────────────
import type { Difficulty } from './sudoku'

export const SIZES = [6, 9] as const
export const DIFFS: Difficulty[] = ['KOLAY', 'ORTA', 'ZOR']

/** "Rastgele" seçimi (oda kurulurken gerçek değere çevrilir). */
export const RANDOM = 'R'
export type SizeChoice = (typeof SIZES)[number] | typeof RANDOM
export type DiffChoice = Difficulty | typeof RANDOM

export function pickSize(c: SizeChoice): number {
  return c === RANDOM ? SIZES[Math.floor(Math.random() * SIZES.length)] : c
}

export function pickDiff(c: DiffChoice): Difficulty {
  return c === RANDOM ? DIFFS[Math.floor(Math.random() * DIFFS.length)] : c
}
