import { test, expect } from './helpers'

test('anasayfa yüklenir', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('FOXUDOKU')).toBeVisible()
  await expect(page.locator('.duel-entry').first()).toBeVisible()
})

test('ayarlar açılır', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /ayar/i }).click()
  await expect(page.getByText('Ayarlar')).toBeVisible()
})

test('yasal bilgiler sayfası açılır', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /ayar/i }).click()
  await page.waitForTimeout(500)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.getByRole('button', { name: /yasal bilgiler/i }).click()
  await expect(page.getByText('Yasal Bilgiler')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gizlilik' })).toBeVisible()
  // sekmeler arası geçiş
  await page.getByText('Kullanım Şartları', { exact: true }).click()
  await expect(page.getByRole('heading', { name: '1. Kabul' })).toBeVisible()
  // geri
  await page.getByRole('button', { name: /geri/i }).click()
  await expect(page.getByText('Ayarlar')).toBeVisible()
})

test('404 sayfası bilinmeyen URL için gösterilir', async ({ page }) => {
  test.skip(!process.env.E2E_BASE_URL, 'Sadece production (E2E_BASE_URL) ortamında çalışır; dev sunucu SPA fallback yapmaz')
  await page.goto('/bu-sayfa-kesinlikle-yok')
  await expect(page.getByText('404')).toBeVisible()
  await expect(page.getByText('Yolunu kaybetmiş')).toBeVisible()
  await page.getByRole('button', { name: /ana sayfaya dön/i }).click()
  await expect(page).toHaveURL('/')
})
