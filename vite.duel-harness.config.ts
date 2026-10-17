// Test amaçlı Vite yapılandırması: düello ekranını sahte Firestore ile çalıştırır.
// Üretim derlemesi bunu kullanmaz (vite.config.ts ayrıdır).
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// Proje kökünden çalıştırılmalı (npm run dev gibi).
const root = process.cwd()

export default defineConfig({
  root: 'duel-harness',
  plugins: [react()],
  resolve: {
    alias: [
      // DuelScreen'in './room' importunu sahte odaya çevir (sadece testte).
      { find: /^\.\/room$/, replacement: resolve(root, 'duel-harness/mockRoom.ts') },
      { find: '@realroom', replacement: resolve(root, 'src/duel/room.ts') },
    ],
  },
  server: { port: 5199, strictPort: true },
})
