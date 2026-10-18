import { defineConfig } from 'vitest/config'

// Birim testleri. Üretimdeki PWA eklentisi testlerde gereksiz olduğu için
// burada sade bir yapılandırma kullanılır. `wallet`/`stats` localStorage
// kullandığından jsdom ortamı gerekir.
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    globals: true,
  },
})
