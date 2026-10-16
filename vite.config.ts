import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon.png',
        'og-cover.png',
        'robots.txt',
        'sitemap.xml',
      ],
      manifest: {
        name: 'FOXUDOKU — Web Sudoku',
        short_name: 'FOXUDOKU',
        description: 'Tilki temalı hızlı Sudoku. 6x6 ve 9x9, günlük seri, skor ve rozetler.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Uygulama kabuğu çevrimdışıyken de açılır; skorlar localStorage'da durur.
        globPatterns: ['**/*.{js,css,html,ico,png,webmanifest,xml,txt}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
  server: { port: 5174 },
})
