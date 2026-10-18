import { beforeEach, describe, expect, it } from 'vitest'
import {
  AMBIENT_RAIN_PRICE,
  FREEZE_PRICE,
  GOLD_PRICE,
  MAX_BUFFS,
  MAX_FREEZES,
  SHIELD_PRICE,
  buyAccessory,
  buyItem,
  consumeBuffs,
  earnForGame,
  loadWallet,
  mergeWallets,
  parseWallet,
  resolveStreak,
  saveWallet,
  setEquipped,
  setNextUse,
  type Wallet,
} from './wallet'
import type { GameStat } from './stats'

const fresh = (p: Partial<Wallet> = {}): Wallet => ({ ...parseWallet({}), ...p })

const stat = (p: Partial<GameStat> = {}): GameStat => ({
  id: 'test',
  gridSize: 9,
  difficulty: 'ORTA',
  timeTakenSeconds: 100,
  hintsUsed: 0,
  score: 500,
  badge: 'Tamamlandı',
  timestamp: Date.now(),
  ...p,
})

beforeEach(() => {
  localStorage.clear()
})

describe('parseWallet', () => {
  it('boş/bozuk girdide sıfır cüzdan üretir', () => {
    expect(parseWallet(undefined)).toEqual(fresh())
    expect(parseWallet(null)).toEqual(fresh())
    expect(parseWallet('nonsense')).toEqual(fresh())
    expect(parseWallet({})).toEqual(fresh())
  })

  it('geçersiz sayıları (eksi, ondalık, NaN, Infinity, metin) temizler', () => {
    const w = parseWallet({
      coins: -50,
      freezes: 2.9,
      hints: Number.NaN,
      mults: 'abc',
      shields: Number.POSITIVE_INFINITY,
    })
    expect(w.coins).toBe(0)
    expect(w.freezes).toBe(2)
    expect(w.hints).toBe(0)
    expect(w.mults).toBe(0)
    expect(w.shields).toBe(0)
  })

  it('boolean olmayan bayrakları false yapar, true olanları korur', () => {
    const w = parseWallet({ goldUnlocked: true, roseUnlocked: 'yes', ambientRain: 1, useShieldNext: true })
    expect(w.goldUnlocked).toBe(true)
    expect(w.useShieldNext).toBe(true)
    expect(w.roseUnlocked).toBe(false)
    expect(w.ambientRain).toBe(false)
  })

  it('freezeLog yalnızca nesne ise kopyalanır', () => {
    expect(parseWallet({ freezeLog: { 5: true } }).freezeLog).toEqual({ 5: true })
    expect(parseWallet({ freezeLog: 'x' }).freezeLog).toEqual({})
    expect(parseWallet({ freezeLog: null }).freezeLog).toEqual({})
  })
})

describe('mergeWallets (kural: hiçbir kazanım kaybolmaz)', () => {
  it('para ve stoklarda en yüksek değer kazanır', () => {
    const a = fresh({ coins: 100, freezes: 1, shields: 2, hints: 0 })
    const b = fresh({ coins: 40, freezes: 0, shields: 1, hints: 3 })
    const m = mergeWallets(a, b)
    expect(m.coins).toBe(100)
    expect(m.freezes).toBe(1)
    expect(m.shields).toBe(2)
    expect(m.hints).toBe(3)
  })

  it('stoklar üst sınıra kırpılır', () => {
    const m = mergeWallets(fresh({ shields: 10, hints: 10, freezes: 10 }), fresh())
    expect(m.shields).toBe(MAX_BUFFS)
    expect(m.hints).toBe(MAX_BUFFS)
    expect(m.freezes).toBe(MAX_FREEZES)
  })

  it('kilitler ve "sonraki oyunda kullan" bayrakları OR ile birleşir', () => {
    const a = fresh({ goldUnlocked: true, ambientOcean: true, useMultNext: true, mults: 2 })
    const b = fresh({ roseUnlocked: true, ambientSnow: true, useOpenerNext: true, openers: 1 })
    const m = mergeWallets(a, b)
    expect(m.goldUnlocked).toBe(true)
    expect(m.roseUnlocked).toBe(true)
    expect(m.ambientOcean).toBe(true)
    expect(m.ambientSnow).toBe(true)
    expect(m.useMultNext).toBe(true)
    expect(m.useOpenerNext).toBe(true)
  })

  it('dondurma günlüğü iki cihazın birleşimidir', () => {
    const m = mergeWallets(
      fresh({ freezeLog: { 10: true, 11: true } }),
      fresh({ freezeLog: { 11: true, 12: true } }),
    )
    expect(m.freezeLog).toEqual({ 10: true, 11: true, 12: true })
  })

  it('stoğu kalmayan bayrak temizlenir', () => {
    const m = mergeWallets(fresh({ useShieldNext: true, shields: 0 }), fresh({ useShieldNext: true, shields: 0 }))
    expect(m.useShieldNext).toBe(false)
  })

  it('boş cüzdanla birleşmek cüzdanı değiştirmez', () => {
    const a = fresh({ coins: 250, shields: 2, goldUnlocked: true, freezeLog: { 3: true } })
    expect(mergeWallets(a, fresh())).toEqual(a)
  })
})

describe('loadWallet / saveWallet', () => {
  it('kayıt yoksa varsayılan cüzdan döner', () => {
    expect(loadWallet()).toEqual(fresh())
  })

  it('kaydedilen cüzdan geri okunur', () => {
    const w = fresh({ coins: 123, hints: 2, roseUnlocked: true, freezeLog: { 9: true } })
    saveWallet(w)
    expect(loadWallet()).toEqual(w)
  })

  it('bozuk kayıtta varsayılana döner', () => {
    localStorage.setItem('foxudoku-wallet-v1', '{bozuk json')
    expect(loadWallet()).toEqual(fresh())
  })
})

describe('earnForGame', () => {
  it('kazanınca 10 + skor/100 para verir', () => {
    saveWallet(fresh())
    expect(earnForGame(true, 1250).coins).toBe(10 + 12)
  })

  it('kaybedince 2 para verir', () => {
    saveWallet(fresh({ coins: 5 }))
    expect(earnForGame(false, 0).coins).toBe(7)
  })
})

describe('buyItem', () => {
  it('yeterli para varsa satın alır', () => {
    saveWallet(fresh({ coins: 100 }))
    const w = buyItem('shield')
    expect(w.shields).toBe(1)
    expect(w.coins).toBe(100 - SHIELD_PRICE)
  })

  it('para yetmezse hiçbir şey değişmez', () => {
    saveWallet(fresh({ coins: SHIELD_PRICE - 1 }))
    const w = buyItem('shield')
    expect(w.shields).toBe(0)
    expect(w.coins).toBe(SHIELD_PRICE - 1)
  })

  it('stok üst sınırdaysa satın almaz', () => {
    saveWallet(fresh({ coins: 10_000, shields: MAX_BUFFS }))
    const w = buyItem('shield')
    expect(w.shields).toBe(MAX_BUFFS)
    expect(w.coins).toBe(10_000)
  })

  it('dondurma üst sınıra kadar alınır', () => {
    saveWallet(fresh({ coins: 10_000, freezes: MAX_FREEZES }))
    expect(buyItem('freeze').freezes).toBe(MAX_FREEZES)
    expect(buyItem('freeze').coins).toBe(10_000)
  })

  it('kalıcı kilitler bir kez açılır', () => {
    saveWallet(fresh({ coins: GOLD_PRICE }))
    const w = buyItem('gold')
    expect(w.goldUnlocked).toBe(true)
    expect(w.coins).toBe(0)
    expect(buyItem('gold').coins).toBe(0)
  })

  it('çevre sesi satın alınca kilit açılır', () => {
    saveWallet(fresh({ coins: AMBIENT_RAIN_PRICE }))
    const w = buyItem('ambientRain')
    expect(w.ambientRain).toBe(true)
    expect(w.coins).toBe(0)
  })
})

describe('setNextUse / consumeBuffs', () => {
  it('stok yoksa bayrak açılmaz', () => {
    saveWallet(fresh({ hints: 0 }))
    expect(setNextUse('hint', true).useHintNext).toBe(false)
  })

  it('stok varsa bayrak açılır ve oyun başında tüketilir', () => {
    saveWallet(fresh({ shields: 1, hints: 1, mults: 1, freeHints: 1, openers: 1 }))
    setNextUse('shield', true)
    setNextUse('hint', true)
    setNextUse('mult', true)
    setNextUse('freehint', true)
    setNextUse('opener', true)

    expect(consumeBuffs()).toEqual({
      mistakeLimit: 4,
      hintsStart: 4,
      scoreMult: 1.5,
      freeHints: 1,
      opener: true,
    })

    const w = loadWallet()
    expect(w.shields).toBe(0)
    expect(w.useShieldNext).toBe(false)
    expect(w.hints).toBe(0)
  })

  it('güçlendirme yoksa varsayılanlar döner', () => {
    saveWallet(fresh())
    expect(consumeBuffs()).toEqual({
      mistakeLimit: 3,
      hintsStart: 3,
      scoreMult: 1,
      freeHints: 0,
      opener: false,
    })
  })
})

describe('resolveStreak', () => {
  it('boş istatistikte seri 0', () => {
    expect(resolveStreak([]).streak).toBe(0)
  })

  it('bugün kazanılan oyun seriyi 1 yapar', () => {
    expect(resolveStreak([stat()]).streak).toBe(1)
  })

  it('kayıp (Başarısız / sıfır skor) seriyi başlatmaz', () => {
    expect(resolveStreak([stat({ badge: 'Başarısız', score: 0 })]).streak).toBe(0)
  })
})

describe('aksesuarlar: satın alma + giydirme', () => {
  it('yeterli parayla alır ve hemen giydirir', () => {
    saveWallet(fresh({ coins: 200 }))
    const w = buyAccessory('glassesRound') // 100
    expect(w.ownedAccessories.glassesRound).toBe(true)
    expect(w.equipped.glasses).toBe('glassesRound')
    expect(w.coins).toBe(100)
    expect(w.equippedUpdatedAt).toBeGreaterThan(0)
  })

  it('para yetmezse / zaten alınmışsa / bilinmeyen id ise hiçbir şey değişmez', () => {
    saveWallet(fresh({ coins: 50 }))
    expect(buyAccessory('hatCrown').ownedAccessories.hatCrown).toBeUndefined()

    saveWallet(fresh({ coins: 500, ownedAccessories: { hatCrown: true } }))
    expect(buyAccessory('hatCrown').coins).toBe(500)

    saveWallet(fresh({ coins: 500 }))
    expect(buyAccessory('boyle-bir-sey-yok').coins).toBe(500)
  })

  it('setEquipped takar, çıkarır ve geçersizi reddeder', () => {
    saveWallet(fresh({ coins: 200 }))
    buyAccessory('scarfRed')

    expect(setEquipped('scarf', null).equipped.scarf).toBe(null)
    expect(setEquipped('scarf', 'scarfRed').equipped.scarf).toBe('scarfRed')
    // Elde olunmayan ya da yanlış slottaki aksesuar takılmaz.
    expect(setEquipped('hat', 'hatCrown').equipped.hat).toBe(null)
    expect(setEquipped('hat', 'scarfRed').equipped.hat).toBe(null)
  })

  it('parseWallet bilinmeyen/elde olmayan aksesuarları temizler', () => {
    const w = parseWallet({
      coins: 10,
      ownedAccessories: { hatParty: true, 'boyle-bir-sey-yok': true },
      equipped: { hat: 'hatParty', glasses: 'glassesSun' },
    })
    expect(w.ownedAccessories).toEqual({ hatParty: true })
    expect(w.equipped).toEqual({ hat: 'hatParty', glasses: null, scarf: null })
  })
})

describe('mergeWallets — aksesuarlar', () => {
  it('sahip olunanlar birleşir: hiçbir kazanım kaybolmaz', () => {
    const m = mergeWallets(fresh({ ownedAccessories: { hatParty: true } }), fresh({ ownedAccessories: { scarfRed: true } }))
    expect(m.ownedAccessories).toEqual({ hatParty: true, scarfRed: true })
  })

  it('giyside son değiştiren kazanır (iki yönde de aynı sonuç)', () => {
    const older = fresh({
      ownedAccessories: { hatParty: true, hatCrown: true },
      equipped: { hat: 'hatParty', glasses: null, scarf: null },
      equippedUpdatedAt: 100,
    })
    const newer = fresh({
      ownedAccessories: { hatParty: true, hatCrown: true },
      equipped: { hat: 'hatCrown', glasses: null, scarf: null },
      equippedUpdatedAt: 200,
    })
    expect(mergeWallets(older, newer).equipped.hat).toBe('hatCrown')
    expect(mergeWallets(newer, older).equipped.hat).toBe('hatCrown')
  })

  it('elde olmayan aksesuar birleşme sonrası takılı kalmaz', () => {
    const a = fresh({ equipped: { hat: 'hatCrown', glasses: null, scarf: null }, equippedUpdatedAt: 500 })
    expect(mergeWallets(a, fresh()).equipped.hat).toBe(null)
  })

  it('boş cüzdanla birleşme aksesuarları değiştirmez', () => {
    const a = fresh({
      coins: 10,
      ownedAccessories: { scarfTeal: true },
      equipped: { hat: null, glasses: null, scarf: 'scarfTeal' },
      equippedUpdatedAt: 42,
    })
    expect(mergeWallets(a, fresh())).toEqual(a)
  })
})

describe('FREEZE_PRICE sabiti', () => {
  it('tanımlı ve pozitif', () => {
    expect(FREEZE_PRICE).toBeGreaterThan(0)
  })
})
