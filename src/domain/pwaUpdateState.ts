// Yeni sürüm hazır olduğunda gösterilecek "Yenile" şeridinin durumu.
//
// Saf (React'siz, tarayıcısız) tutulur ki test edilebilsin: gerçek service worker
// kaydı src/store/pwaUpdate.ts tarafından buraya enjekte edilir.
//
// Neden 'prompt' akışı: service worker yeni sürümü arka planda indirir ama
// BEKLETİR. Kullanıcı "Yenile"ye basana kadar sayfa kendiliğinden yenilenmez —
// böylece çözülmekte olan bulmaca kaybolmaz.

/** registerSW benzeri kaydedici: yeni sürüm beklediğinde onNeedRefresh çağrılır. */
export type UpdateRegistrar = (options: {
  onNeedRefresh: () => void
  onNeedReload: () => void
}) => (reloadPage?: boolean) => Promise<void>

export interface UpdateController {
  /** Yeni sürüm bekliyor mu? */
  isReady: () => boolean
  /** Durum değiştiğinde haber verilir; abonelikten çıkma fonksiyonu döner. */
  subscribe: (listener: () => void) => () => void
  /** Yeni sürümü devreye alır (yeni SW sayfayı devralınca onNeedReload çalışır). */
  apply: () => void
  /** Uygulama açılışında bir kez çağrılır (ikinci çağrı yok sayılır). */
  init: () => void
}

export function createUpdateController(register: UpdateRegistrar): UpdateController {
  let ready = false
  let update: ((reloadPage?: boolean) => Promise<void>) | null = null
  const listeners = new Set<() => void>()

  function notify() {
    for (const listener of [...listeners]) listener()
  }

  return {
    isReady: () => ready,

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    apply() {
      // reloadPage: true → yeni SW devraldığında yenilenir.
      void update?.(true)
    },

    init() {
      if (update) return
      update = register({
        onNeedRefresh() {
          if (ready) return // aynı sürüm için tekrar haber verme
          ready = true
          notify()
        },
        // Yenileme kararı store katmanında verilir (bkz. applyUpdate).
        onNeedReload: () => {},
      })
    },
  }
}

/**
 * Güncelleme denetimini seyreltir: sayfa her öne geldiğinde değil, en fazla
 * `minIntervalMs` aralıklarla denetim yapar.
 */
export function createUpdateChecker(
  check: () => void,
  options: { now?: () => number; minIntervalMs?: number } = {},
): () => void {
  const now = options.now ?? (() => Date.now())
  const minIntervalMs = options.minIntervalMs ?? 5 * 60_000
  let last = 0

  return () => {
    const time = now()
    if (time - last < minIntervalMs) return
    last = time
    check()
  }
}
