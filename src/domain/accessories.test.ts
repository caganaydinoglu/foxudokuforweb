import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ACCESSORIES,
  ACCESSORY_IDS,
  ACCESSORY_SLOTS,
  accessoryById,
  accessoriesBySlot,
  emptyEquipped,
  sanitizeEquipped,
} from './accessories'

const LANGS = ['tr', 'en', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'pl', 'ru', 'ar', 'zh', 'ja', 'ko']
const pathFor = (c: string) => (c === 'tr' || c === 'en' ? `src/i18n/${c}.json` : `src/i18n/languages/${c}.json`)

describe('aksesuar kataloğu', () => {
  it('id\'ler benzersiz ve ACCESSORY_IDS katalogla eşleşir', () => {
    const ids = ACCESSORIES.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ACCESSORY_IDS).toEqual(ids)
  })

  it('slotlar sabittir ve her slotta en az bir aksesuar var', () => {
    expect(ACCESSORY_SLOTS).toEqual(['hat', 'glasses', 'scarf'])
    for (const slot of ACCESSORY_SLOTS) {
      expect(accessoriesBySlot(slot).length).toBeGreaterThan(0)
    }
  })

  it('fiyatlar pozitif tam sayı, slotlar geçerli', () => {
    for (const a of ACCESSORIES) {
      expect(Number.isInteger(a.price), a.id).toBe(true)
      expect(a.price, a.id).toBeGreaterThan(0)
      expect(ACCESSORY_SLOTS, a.id).toContain(a.slot)
    }
  })

  it('accessoryById doğru kaydı döner, bilinmeyende undefined', () => {
    expect(accessoryById('hatCrown')?.slot).toBe('hat')
    expect(accessoryById('boyle-bir-sey-yok')).toBeUndefined()
  })
})

describe('sanitizeEquipped', () => {
  const owned = { hatParty: true as const, glassesSun: true as const }

  it('elde olmayan / bilinmeyen / yanlış slottaki id\'leri temizler', () => {
    expect(sanitizeEquipped({ hat: 'hatParty', glasses: 'glassesRound', scarf: 'scarfRed' }, owned)).toEqual({
      hat: 'hatParty',
      glasses: null,
      scarf: null,
    })
  })

  it('slot uyuşmazlığını reddeder', () => {
    expect(sanitizeEquipped({ hat: 'glassesSun' }, owned).hat).toBe(null)
  })

  it('boş girdide hepsi null', () => {
    expect(sanitizeEquipped(undefined, {})).toEqual(emptyEquipped())
  })
})

describe('aksesuar çevirileri (14 dil)', () => {
  it('her dilde her aksesuarın adı ve açıklaması dolu', () => {
    for (const lang of LANGS) {
      const j = JSON.parse(readFileSync(pathFor(lang), 'utf8'))
      for (const id of ACCESSORY_IDS) {
        const name = j.accessories?.[id]?.name
        const desc = j.accessories?.[id]?.desc
        expect(typeof name, `${lang}.accessories.${id}.name`).toBe('string')
        expect(String(name).trim().length, `${lang}.accessories.${id}.name`).toBeGreaterThan(0)
        expect(typeof desc, `${lang}.accessories.${id}.desc`).toBe('string')
        expect(String(desc).trim().length, `${lang}.accessories.${id}.desc`).toBeGreaterThan(0)
      }
      for (const k of ['accessoryTitle', 'accessorySub', 'equip', 'unequip', 'equippedTag']) {
        const v = j.shop?.[k]
        expect(typeof v, `${lang}.shop.${k}`).toBe('string')
        expect(String(v).trim().length, `${lang}.shop.${k}`).toBeGreaterThan(0)
      }
      for (const slot of ACCESSORY_SLOTS) {
        const v = j.shop?.slot?.[slot]
        expect(typeof v, `${lang}.shop.slot.${slot}`).toBe('string')
        expect(String(v).trim().length, `${lang}.shop.slot.${slot}`).toBeGreaterThan(0)
      }
    }
  })
})
