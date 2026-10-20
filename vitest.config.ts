import { defineConfig } from 'vitest/config'

// Birim testleri. Üretimdeki PWA eklentisi testlerde gereksiz olduğu için
// burada sade bir yapılandırma kullanılır. `wallet`/`stats` localStorage
// kullandığından jsdom ortamı gerekir.
export default defineConfig({
  test: {
    environment: 'jsdom',
    // .tsx de dahil: ekranların gerçek render'ı da test edilir (bkz. coop/CoopScreen.test.tsx).
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'scheduler/**/*.test.mjs'],
    globals: true,
  },
})
