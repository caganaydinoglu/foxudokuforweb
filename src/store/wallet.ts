// Tilki Parası cüzdanı + mağaza + seri dondurma.
// Skorlar aynen durur; harcama ayrı cüzdandan yapılır.
import type { GameStat } from './stats'
import { dayIndex, todayIndex } from './stats'
import {
  ACCESSORY_IDS,
  accessoryById,
  emptyEquipped,
  sanitizeEquipped,
  type AccessorySlot,
  type Equipped,
} from '../domain/accessories'

export interface Wallet {
  coins: number
  freezes: number
  shields: number
  hints: number
  mults: number
  freeHints: number
  openers: number
  useShieldNext: boolean
  useHintNext: boolean
  useMultNext: boolean
  useFreeHintNext: boolean
  useOpenerNext: boolean
  goldUnlocked: boolean
  roseUnlocked: boolean
  ambientRain: boolean
  ambientFire: boolean
  ambientCafe: boolean
  ambientStorm: boolean
  ambientOcean: boolean
  ambientForest: boolean
  ambientLibrary: boolean
  ambientSnow: boolean
  freezeLog: Record<string, true>
  /** Satın alınmış tilki aksesuarları (id -> true). */
  ownedAccessories: Record<string, true>
  /** Takılı aksesuarlar (slot -> id | null). */
  equipped: Equipped
  /** Giysinin son değiştiği an; bulut birleştirmesinde "son değiştiren kazanır". */
  equippedUpdatedAt: number
}

export const FREEZE_PRICE = 150
export const SHIELD_PRICE = 60
export const HINT_PRICE = 40
export const MULT_PRICE = 100
export const FREEHINT_PRICE = 80
export const OPENER_PRICE = 50
export const GOLD_PRICE = 300
export const ROSE_PRICE = 300
export const AMBIENT_RAIN_PRICE = 150
export const AMBIENT_FIRE_PRICE = 150
export const AMBIENT_CAFE_PRICE = 200
export const AMBIENT_STORM_PRICE = 150
export const AMBIENT_OCEAN_PRICE = 150
export const AMBIENT_FOREST_PRICE = 150
export const AMBIENT_LIBRARY_PRICE = 100
export const AMBIENT_SNOW_PRICE = 150
export const MAX_FREEZES = 2
export const MAX_BUFFS = 3

const KEY = 'foxudoku-wallet-v1'
const UPDATED_KEY = 'foxudoku-wallet-updated-v1'

const DEFAULTS: Wallet = {
  coins: 0,
  freezes: 0,
  shields: 0,
  hints: 0,
  mults: 0,
  freeHints: 0,
  openers: 0,
  useShieldNext: false,
  useHintNext: false,
  useMultNext: false,
  useFreeHintNext: false,
  useOpenerNext: false,
  goldUnlocked: false,
  roseUnlocked: false,
  ambientRain: false,
  ambientFire: false,
  ambientCafe: false,
  ambientStorm: false,
  ambientOcean: false,
  ambientForest: false,
  ambientLibrary: false,
  ambientSnow: false,
  freezeLog: {},
  ownedAccessories: {},
  equipped: emptyEquipped(),
  equippedUpdatedAt: 0,
}

export function loadWallet(): Wallet {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULTS, equipped: emptyEquipped() }
    // parseWallet ile normalize edilir: eski sürümlerden kalan artık alanlar
    // ve bozuk değerler temizlenir (ayarlardaki yaklaşımın aynısı).
    return parseWallet(JSON.parse(raw))
  } catch {
    return { ...DEFAULTS, equipped: emptyEquipped() }
  }
}

export function saveWallet(w: Wallet) {
  try {
    localStorage.setItem(KEY, JSON.stringify(w))
    // Birleştirme kuralları alan bazlı olduğu için damga yalnızca teşhis amaçlı tutulur.
    localStorage.setItem(UPDATED_KEY, String(Date.now()))
  } catch {
    /* yoksay */
  }
}

// Elde olan aksesuarları güvenli biçimde okur (yalnızca katalogdaki id'ler, yalnızca true).
export function parseOwnedAccessories(raw: unknown): Record<string, true> {
  const out: Record<string, true> = {}
  if (raw && typeof raw === 'object') {
    for (const id of ACCESSORY_IDS) {
      if ((raw as Record<string, unknown>)[id] === true) out[id] = true
    }
  }
  return out
}

// Buluttan gelen ham veriyi güvenli bir Wallet'a çevirir (eksik/bozuk alanlara dayanıklı).
export function parseWallet(raw: unknown): Wallet {
  const v = (raw ?? {}) as Partial<Wallet>
  const s = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0)
  const b = (x: unknown) => x === true
  const owned = parseOwnedAccessories(v.ownedAccessories)
  return {
    coins: s(v.coins),
    freezes: s(v.freezes),
    shields: s(v.shields),
    hints: s(v.hints),
    mults: s(v.mults),
    freeHints: s(v.freeHints),
    openers: s(v.openers),
    useShieldNext: b(v.useShieldNext),
    useHintNext: b(v.useHintNext),
    useMultNext: b(v.useMultNext),
    useFreeHintNext: b(v.useFreeHintNext),
    useOpenerNext: b(v.useOpenerNext),
    goldUnlocked: b(v.goldUnlocked),
    roseUnlocked: b(v.roseUnlocked),
    ambientRain: b(v.ambientRain),
    ambientFire: b(v.ambientFire),
    ambientCafe: b(v.ambientCafe),
    ambientStorm: b(v.ambientStorm),
    ambientOcean: b(v.ambientOcean),
    ambientForest: b(v.ambientForest),
    ambientLibrary: b(v.ambientLibrary),
    ambientSnow: b(v.ambientSnow),
    freezeLog: typeof v.freezeLog === 'object' && v.freezeLog ? { ...(v.freezeLog as Record<string, true>) } : {},
    ownedAccessories: owned,
    equipped: sanitizeEquipped(v.equipped as Partial<Record<AccessorySlot, string | null>> | undefined, owned),
    equippedUpdatedAt: s(v.equippedUpdatedAt),
  }
}

// İki cihazın cüzdanını birleştirir. Kural: hiçbir kazanım kaybolmaz.
//   - para ve stoklar: en yüksek değer kazanır (max)
//   - kilitler: biri açtıysa açık kalır (OR)
//   - dondurma kaydı: iki günlüğün birleşimi
//   - aksesuarlar: iki cihazın sahip oldukları birleşimi (OR) — hiçbiri kaybolmaz
//   - giysi: "son değiştiren kazanır" (equippedUpdatedAt damgası; ayarlardaki gibi)
// Not: iki cihaz aynı parayı ayrı ayrı harcadıysa max bir miktar "fazla" gösterebilir;
// kaybetmekten iyidir, oyun içi bir para birimi olduğu için kabul edilir.
export function mergeWallets(a: Wallet, b: Wallet): Wallet {
  const max = (x: number, y: number) => Math.max(x, y)
  const ownedAccessories = { ...a.ownedAccessories, ...b.ownedAccessories }
  const newerEquipped = b.equippedUpdatedAt > a.equippedUpdatedAt ? b : a
  const merged: Wallet = {
    coins: max(a.coins, b.coins),
    freezes: Math.min(max(a.freezes, b.freezes), MAX_FREEZES),
    shields: Math.min(max(a.shields, b.shields), MAX_BUFFS),
    hints: Math.min(max(a.hints, b.hints), MAX_BUFFS),
    mults: Math.min(max(a.mults, b.mults), MAX_BUFFS),
    freeHints: Math.min(max(a.freeHints, b.freeHints), MAX_BUFFS),
    openers: Math.min(max(a.openers, b.openers), MAX_BUFFS),
    useShieldNext: a.useShieldNext || b.useShieldNext,
    useHintNext: a.useHintNext || b.useHintNext,
    useMultNext: a.useMultNext || b.useMultNext,
    useFreeHintNext: a.useFreeHintNext || b.useFreeHintNext,
    useOpenerNext: a.useOpenerNext || b.useOpenerNext,
    goldUnlocked: a.goldUnlocked || b.goldUnlocked,
    roseUnlocked: a.roseUnlocked || b.roseUnlocked,
    ambientRain: a.ambientRain || b.ambientRain,
    ambientFire: a.ambientFire || b.ambientFire,
    ambientCafe: a.ambientCafe || b.ambientCafe,
    ambientStorm: a.ambientStorm || b.ambientStorm,
    ambientOcean: a.ambientOcean || b.ambientOcean,
    ambientForest: a.ambientForest || b.ambientForest,
    ambientLibrary: a.ambientLibrary || b.ambientLibrary,
    ambientSnow: a.ambientSnow || b.ambientSnow,
    freezeLog: { ...a.freezeLog, ...b.freezeLog },
    ownedAccessories,
    equipped: sanitizeEquipped(newerEquipped.equipped, ownedAccessories),
    equippedUpdatedAt: newerEquipped.equippedUpdatedAt,
  }
  // Stoğu kalmayan "sonraki oyunda kullan" bayrağını temizle
  if (merged.shields === 0) merged.useShieldNext = false
  if (merged.hints === 0) merged.useHintNext = false
  if (merged.mults === 0) merged.useMultNext = false
  if (merged.freeHints === 0) merged.useFreeHintNext = false
  if (merged.openers === 0) merged.useOpenerNext = false
  return merged
}

// Oyun bitiminde para kazandır (skora dokunmaz)
export function earnForGame(won: boolean, score: number): Wallet {
  const w = loadWallet()
  w.coins += won ? 10 + Math.floor(score / 100) : 2
  saveWallet(w)
  return w
}

export type ShopItem = 'freeze' | 'shield' | 'hint' | 'mult' | 'freehint' | 'opener' | 'gold' | 'rose' | 'ambientRain' | 'ambientFire' | 'ambientCafe' | 'ambientStorm' | 'ambientOcean' | 'ambientForest' | 'ambientLibrary' | 'ambientSnow'

export function buyItem(item: ShopItem): Wallet {
  const w = loadWallet()
  if (item === 'freeze' && w.coins >= FREEZE_PRICE && w.freezes < MAX_FREEZES) {
    w.coins -= FREEZE_PRICE
    w.freezes += 1
  } else if (item === 'shield' && w.coins >= SHIELD_PRICE && w.shields < MAX_BUFFS) {
    w.coins -= SHIELD_PRICE
    w.shields += 1
  } else if (item === 'hint' && w.coins >= HINT_PRICE && w.hints < MAX_BUFFS) {
    w.coins -= HINT_PRICE
    w.hints += 1
  } else if (item === 'mult' && w.coins >= MULT_PRICE && w.mults < MAX_BUFFS) {
    w.coins -= MULT_PRICE
    w.mults += 1
  } else if (item === 'freehint' && w.coins >= FREEHINT_PRICE && w.freeHints < MAX_BUFFS) {
    w.coins -= FREEHINT_PRICE
    w.freeHints += 1
  } else if (item === 'opener' && w.coins >= OPENER_PRICE && w.openers < MAX_BUFFS) {
    w.coins -= OPENER_PRICE
    w.openers += 1
  } else if (item === 'gold' && w.coins >= GOLD_PRICE && !w.goldUnlocked) {
    w.coins -= GOLD_PRICE
    w.goldUnlocked = true
  } else if (item === 'rose' && w.coins >= ROSE_PRICE && !w.roseUnlocked) {
    w.coins -= ROSE_PRICE
    w.roseUnlocked = true
  } else if (item === 'ambientRain' && w.coins >= AMBIENT_RAIN_PRICE && !w.ambientRain) {
    w.coins -= AMBIENT_RAIN_PRICE
    w.ambientRain = true
  } else if (item === 'ambientFire' && w.coins >= AMBIENT_FIRE_PRICE && !w.ambientFire) {
    w.coins -= AMBIENT_FIRE_PRICE
    w.ambientFire = true
  } else if (item === 'ambientCafe' && w.coins >= AMBIENT_CAFE_PRICE && !w.ambientCafe) {
    w.coins -= AMBIENT_CAFE_PRICE
    w.ambientCafe = true
  } else if (item === 'ambientStorm' && w.coins >= AMBIENT_STORM_PRICE && !w.ambientStorm) {
    w.coins -= AMBIENT_STORM_PRICE
    w.ambientStorm = true
  } else if (item === 'ambientOcean' && w.coins >= AMBIENT_OCEAN_PRICE && !w.ambientOcean) {
    w.coins -= AMBIENT_OCEAN_PRICE
    w.ambientOcean = true
  } else if (item === 'ambientForest' && w.coins >= AMBIENT_FOREST_PRICE && !w.ambientForest) {
    w.coins -= AMBIENT_FOREST_PRICE
    w.ambientForest = true
  } else if (item === 'ambientLibrary' && w.coins >= AMBIENT_LIBRARY_PRICE && !w.ambientLibrary) {
    w.coins -= AMBIENT_LIBRARY_PRICE
    w.ambientLibrary = true
  } else if (item === 'ambientSnow' && w.coins >= AMBIENT_SNOW_PRICE && !w.ambientSnow) {
    w.coins -= AMBIENT_SNOW_PRICE
    w.ambientSnow = true
  }
  saveWallet(w)
  return w
}

// ── Tilki aksesuarları (giydirme) ──────────────────────────────────────────

export function ownsAccessory(w: Wallet, id: string): boolean {
  return w.ownedAccessories[id] === true
}

/** Aksesuar satın alır. Yeterli para yoksa / zaten alınmışsa hiçbir şey değişmez.
 *  Satın alınca aksesuar hemen giydirilir (kullanıcı niyeti bu yönde). */
export function buyAccessory(id: string): Wallet {
  const w = loadWallet()
  const acc = accessoryById(id)
  if (!acc || w.ownedAccessories[id] || w.coins < acc.price) return w
  w.coins -= acc.price
  w.ownedAccessories = { ...w.ownedAccessories, [id]: true }
  w.equipped = { ...w.equipped, [acc.slot]: id }
  w.equippedUpdatedAt = Date.now()
  saveWallet(w)
  return w
}

/** Bir slota aksesuar takar (id = null ise çıkarır). Elde olmayan/geçersiz id yok sayılır. */
export function setEquipped(slot: AccessorySlot, id: string | null): Wallet {
  const w = loadWallet()
  if (id !== null) {
    const acc = accessoryById(id)
    if (!acc || acc.slot !== slot || !w.ownedAccessories[id]) return w
  }
  if (w.equipped[slot] === id) return w
  w.equipped = { ...w.equipped, [slot]: id }
  w.equippedUpdatedAt = Date.now()
  saveWallet(w)
  return w
}

export type BuffKind = 'shield' | 'hint' | 'mult' | 'freehint' | 'opener'

const NEXT_KEY: Record<BuffKind, 'useShieldNext' | 'useHintNext' | 'useMultNext' | 'useFreeHintNext' | 'useOpenerNext'> = {
  shield: 'useShieldNext',
  hint: 'useHintNext',
  mult: 'useMultNext',
  freehint: 'useFreeHintNext',
  opener: 'useOpenerNext',
}

const STOCK_KEY: Record<BuffKind, 'shields' | 'hints' | 'mults' | 'freeHints' | 'openers'> = {
  shield: 'shields',
  hint: 'hints',
  mult: 'mults',
  freehint: 'freeHints',
  opener: 'openers',
}

export function setNextUse(kind: BuffKind, value: boolean): Wallet {
  const w = loadWallet()
  w[NEXT_KEY[kind]] = value && w[STOCK_KEY[kind]] > 0
  saveWallet(w)
  return w
}

// Sonraki oyun için kuşanmış güçlendirmeleri harca
export function consumeBuffs(): {
  mistakeLimit: number
  hintsStart: number
  scoreMult: number
  freeHints: number
  opener: boolean
} {
  const w = loadWallet()
  let mistakeLimit = 3
  let hintsStart = 3
  let scoreMult = 1
  let freeHints = 0
  let opener = false
  let changed = false
  const take = (kind: BuffKind) => {
    if (w[NEXT_KEY[kind]] && w[STOCK_KEY[kind]] > 0) {
      w[STOCK_KEY[kind]] -= 1
      w[NEXT_KEY[kind]] = false
      changed = true
      return true
    }
    return false
  }
  if (take('shield')) mistakeLimit = 4
  if (take('hint')) hintsStart = 4
  if (take('mult')) scoreMult = 1.5
  if (take('freehint')) freeHints = 1
  if (take('opener')) opener = true
  if (changed) saveWallet(w)
  return { mistakeLimit, hintsStart, scoreMult, freeHints, opener }
}

function successfulDays(stats: GameStat[]): Set<number> {
  return new Set(
    stats
      .filter((s) => s.badge !== 'Başarısız' && s.score > 0)
      .map((s) => dayIndex(s.timestamp)),
  )
}

// Dondurma kullanan seri hesabı. Gerektikçe dondurma harcar (idempotent: aynı güne iki kez harcamaz).
export function resolveStreak(stats: GameStat[]): { streak: number; freezes: number } {
  const w = loadWallet()
  const days = successfulDays(stats)
  if (days.size === 0) return { streak: 0, freezes: w.freezes }
  const today = todayIndex()
  const minDay = Math.min(...days)
  let d = days.has(today) ? today : today - 1
  let streak = 0
  let freezes = w.freezes
  const log = { ...w.freezeLog }
  let changed = false
  let guard = 0
  while (d >= minDay && guard < 400) {
    guard++
    if (days.has(d)) {
      streak++
      d--
      continue
    }
    if (log[d]) {
      streak++
      d--
      continue
    }
    if (freezes > 0) {
      freezes--
      log[d] = true
      changed = true
      streak++
      d--
      continue
    }
    break
  }
  if (changed) saveWallet({ ...w, freezes, freezeLog: log })
  return { streak, freezes }
}
