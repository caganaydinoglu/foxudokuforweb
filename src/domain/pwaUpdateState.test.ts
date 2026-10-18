import { describe, expect, it, vi } from 'vitest'
import { createUpdateChecker, createUpdateController, type UpdateRegistrar } from './pwaUpdateState'

// Sahte service worker kaydedici: onNeedRefresh'i elle tetikleyebileceğimiz bir kayıt üretir.
function fakeRegistrar() {
  let fire: (() => void) | null = null
  const update = vi.fn(async () => {})
  const register: UpdateRegistrar = vi.fn((options) => {
    fire = options.onNeedRefresh
    return update
  })
  return {
    register,
    update,
    needRefresh: () => fire?.(),
  }
}

describe('createUpdateController', () => {
  it('başlangıçta hazır değil ve "Yenile"ye basmak bir şey yapmaz', () => {
    const { register, update } = fakeRegistrar()
    const c = createUpdateController(register)

    expect(c.isReady()).toBe(false)
    expect(() => c.apply()).not.toThrow()
    expect(update).not.toHaveBeenCalled()
  })

  it('yeni sürüm beklediğinde hazır olur ve abonelere haber verir', () => {
    const f = fakeRegistrar()
    const c = createUpdateController(f.register)
    const listener = vi.fn()
    c.subscribe(listener)
    c.init()

    expect(c.isReady()).toBe(false)
    f.needRefresh()

    expect(c.isReady()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('"Yenile" yeni sürümü devreye alır (reloadPage = true)', () => {
    const f = fakeRegistrar()
    const c = createUpdateController(f.register)
    c.init()
    f.needRefresh()

    c.apply()

    expect(f.update).toHaveBeenCalledWith(true)
  })

  it('abonelikten çıkınca artık haber verilmez', () => {
    const f = fakeRegistrar()
    const c = createUpdateController(f.register)
    const listener = vi.fn()
    const unsubscribe = c.subscribe(listener)
    c.init()
    unsubscribe()

    f.needRefresh()

    expect(c.isReady()).toBe(true)
    expect(listener).not.toHaveBeenCalled()
  })

  it('aynı sürüm için tekrar haber vermez (abone iki kez çağrılmaz)', () => {
    const f = fakeRegistrar()
    const c = createUpdateController(f.register)
    const listener = vi.fn()
    c.subscribe(listener)
    c.init()

    f.needRefresh()
    f.needRefresh()

    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('init iki kez çağrılsa da service worker bir kez kaydedilir', () => {
    const f = fakeRegistrar()
    const c = createUpdateController(f.register)

    c.init()
    c.init()

    expect(f.register).toHaveBeenCalledTimes(1)
  })

  it('yeni sürüm hazır olduktan SONRA abone olan da mevcut durumu görebilir', () => {
    const f = fakeRegistrar()
    const c = createUpdateController(f.register)
    c.init()
    f.needRefresh()

    // isReady() her zaman güncel durumu döndürür (bileşen ilk render'ı için).
    expect(c.isReady()).toBe(true)
  })
})

describe('createUpdateChecker', () => {
  it('ilk denetimi hemen yapar', () => {
    const check = vi.fn()
    const throttled = createUpdateChecker(check, { now: () => 1_000_000 })

    throttled()

    expect(check).toHaveBeenCalledTimes(1)
  })

  it('aralık dolmadan tekrar denetlemez', () => {
    const check = vi.fn()
    let time = 1_000_000
    const throttled = createUpdateChecker(check, { now: () => time, minIntervalMs: 60_000 })

    throttled()
    time += 30_000
    throttled()

    expect(check).toHaveBeenCalledTimes(1)
  })

  it('aralık dolunca yeniden denetler', () => {
    const check = vi.fn()
    let time = 1_000_000
    const throttled = createUpdateChecker(check, { now: () => time, minIntervalMs: 60_000 })

    throttled()
    time += 60_000
    throttled()

    expect(check).toHaveBeenCalledTimes(2)
  })
})
