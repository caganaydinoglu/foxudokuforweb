import { registerSW } from 'virtual:pwa-register'
import {
  createUpdateChecker,
  createUpdateController,
  type UpdateController,
} from '../domain/pwaUpdateState'

let registration: ServiceWorkerRegistration | undefined
let reloading = false

/** Sayfa bir kez yenilenir (birden çok tetikleyici olsa da). */
function reloadOnce(): void {
  if (reloading) return
  reloading = true
  window.location.reload()
}

// Uygulamada tek bir service worker kaydı olsun diye modül düzeyinde tutulur.
const controller: UpdateController = createUpdateController((options) =>
  registerSW({
    ...options,
    onRegisteredSW(_swUrl, reg) {
      registration = reg
    },
  }),
)

// Kurulu uygulama arka plandan öne geldiğinde de yeni sürüm var mı diye bak:
// yeni sayfa yüklemesi olmadan da "Yenile" şeridi çıkabilsin.
const checkForUpdate = createUpdateChecker(() => {
  void registration?.update()
})

/** Uygulama açılışında bir kez çağrılır (main.tsx). */
export function initPwaUpdate(): void {
  controller.init()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate()
  })
}

/** Yeni sürüm bekliyor mu? (bileşen ilk render'ı için) */
export function isUpdateReady(): boolean {
  return controller.isReady()
}

/** Durum değiştiğinde haber verilir; abonelikten çıkma fonksiyonu döner. */
export function subscribeUpdate(listener: () => void): () => void {
  return controller.subscribe(listener)
}

/**
 * Yeni sürümü devreye alır ve sayfayı yeniler.
 *
 * Yenilemeyi kütüphanenin kendi yoluna bırakmıyoruz: o yol yalnızca sayfa
 * yüklenirken zaten bir service worker varken çalışıyor. Burada "yeni SW sayfayı
 * devraldı" anını doğrudan dinliyoruz, böylece ilk ziyaret oturumunda da çalışır.
 */
export function applyUpdate(): void {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', reloadOnce, { once: true })
  }
  controller.apply()
}
