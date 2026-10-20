/*
 * FOXUDOKU — Web Push alıcısı.
 *
 * Bu dosya `public/` içindedir ve Vite tarafından olduğu gibi kopyalanır.
 * vite.config.ts içindeki `workbox.importScripts` ile üretilen service
 * worker'a (`sw.js`) dahil edilir. Böylece uygulama kapalıyken bile push
 * geldiğinde service worker uyanır ve bildirimi gösterir.
 */

/* global self */

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }

  const title = data.title || 'FOXUDOKU'
  const options = {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: data.tag || 'foxudoku-streak',
    renotify: true,
    data: { url: data.url || '/' },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'

  event.waitUntil(
    (async () => {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of list) {
        if ('focus' in client) {
          await client.focus()
          return
        }
      }
      if (self.clients.openWindow) await self.clients.openWindow(url)
    })(),
  )
})
