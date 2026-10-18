// Tilki aksesuarları kataloğu (mağazada "giydirme").
//
// Slotlar FoxLogo içindeki katmanlara karşılık gelir:
//   hat     -> kafanın üstü (iki kulağın arası)
//   glasses -> gözlerin üstü
//   scarf   -> boyun / çene altı
//
// Not: FoxLogo'nun orijinal tilki geometrisi değiştirilmez; aksesuarlar
// yalnızca onun üstüne eklenen katmanlardır (bkz. components/AccessoryArt.tsx).
export type AccessorySlot = 'hat' | 'glasses' | 'scarf'

export interface Accessory {
  id: string
  slot: AccessorySlot
  /** Tilki parası cinsinden fiyat. */
  price: number
}

export const ACCESSORY_SLOTS: AccessorySlot[] = ['hat', 'glasses', 'scarf']

export const ACCESSORIES: Accessory[] = [
  { id: 'hatParty', slot: 'hat', price: 120 },
  { id: 'hatCrown', slot: 'hat', price: 400 },
  { id: 'glassesRound', slot: 'glasses', price: 100 },
  { id: 'glassesSun', slot: 'glasses', price: 150 },
  { id: 'scarfRed', slot: 'scarf', price: 130 },
  { id: 'scarfTeal', slot: 'scarf', price: 130 },
]

export const ACCESSORY_IDS: string[] = ACCESSORIES.map((a) => a.id)

export function accessoryById(id: string): Accessory | undefined {
  return ACCESSORIES.find((a) => a.id === id)
}

export function accessoriesBySlot(slot: AccessorySlot): Accessory[] {
  return ACCESSORIES.filter((a) => a.slot === slot)
}

/** Takılı aksesuarlar: her slot için bir aksesuar id'si ya da null (boş). */
export type Equipped = Record<AccessorySlot, string | null>

export function emptyEquipped(): Equipped {
  return { hat: null, glasses: null, scarf: null }
}

/**
 * Geçersiz / elde olmayan aksesuarları giysiden temizler.
 * (Slotu uyuşmayan ya da satın alınmamış bir id asla takılı kalmaz.)
 */
export function sanitizeEquipped(
  eq: Partial<Record<AccessorySlot, string | null>> | undefined,
  owned: Record<string, true>,
): Equipped {
  const out = emptyEquipped()
  for (const slot of ACCESSORY_SLOTS) {
    const id = eq?.[slot]
    if (!id) continue
    const acc = accessoryById(id)
    if (acc && acc.slot === slot && owned[id]) out[slot] = id
  }
  return out
}
