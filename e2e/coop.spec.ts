import { test, expect, type Browser, type Page } from './helpers'
import { HOST, GUEST, signIn } from './helpers'

async function twoContexts(browser: Browser) {
  const init = (p: any) => p.addInitScript(() => {
    localStorage.setItem('foxudoku-onboarded-v1', '1')
    localStorage.setItem('foxudoku-lang-v1', 'tr')
    localStorage.setItem('foxudoku-settings-v1', JSON.stringify({ themeColor: 'ORANGE', themeMode: 'DARK' }))
  })
  const hostCtx = await browser.newContext()
  const guestCtx = await browser.newContext()
  const hostPage = await hostCtx.newPage()
  const guestPage = await guestCtx.newPage()
  init(hostPage); init(guestPage)
  return { hostCtx, guestCtx, hostPage, guestPage }
}

test('co-op: oda kur, katıl, oynamaya başla', async ({ browser }) => {
  const { hostCtx, guestCtx, hostPage, guestPage } = await twoContexts(browser)
  try {
    await signIn(hostPage, HOST)
    await signIn(guestPage, GUEST)

    // host creates room
    await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('ORTAK ÇÖZÜM')); b && b.click() })
    await hostPage.waitForTimeout(800)
    await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('ODA KUR')); b && b.click() })
    await hostPage.waitForTimeout(2500)
    const code = (await hostPage.locator('.duel-code-mini').textContent())?.replace(/[^A-Z0-9]/g, '') ?? ''
    expect(code.length).toBeGreaterThanOrEqual(3)

    // guest joins
    await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('ORTAK ÇÖZÜM')); b && b.click() })
    await guestPage.waitForTimeout(800)
    await guestPage.fill('input.duel-input', code)
    await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('KATIL')); b && b.click() })
    await guestPage.waitForTimeout(4000)

    // both reach playing
    await expect(hostPage.locator('.coop-hud')).toBeVisible({ timeout: 25000 })
    await expect(guestPage.locator('.coop-hud')).toBeVisible({ timeout: 25000 })
  } finally {
    await hostCtx.close()
    await guestCtx.close()
  }
})

test('co-op: yanlış hamle ortak hata sayacını artırır', async ({ browser }) => {
  const { hostCtx, guestCtx, hostPage, guestPage } = await twoContexts(browser)
  try {
    await signIn(hostPage, HOST)
    await signIn(guestPage, GUEST)
    await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('ORTAK ÇÖZÜM')); b && b.click() })
    await hostPage.waitForTimeout(800)
    await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('ODA KUR')); b && b.click() })
    await hostPage.waitForTimeout(2500)
    const code = (await hostPage.locator('.duel-code-mini').textContent())?.replace(/[^A-Z0-9]/g, '') ?? ''
    await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('ORTAK ÇÖZÜM')); b && b.click() })
    await guestPage.waitForTimeout(800)
    await guestPage.fill('input.duel-input', code)
    await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('KATIL')); b && b.click() })
    await guestPage.waitForTimeout(4000)
    await expect(hostPage.locator('.coop-hud')).toBeVisible({ timeout: 25000 })
    await expect(guestPage.locator('.coop-hud')).toBeVisible({ timeout: 25000 })

    // host makes a wrong move
    const cell = hostPage.locator('.cell').filter({ hasNot: hostPage.locator('.v-fixed, .v-user') }).first()
    await cell.click()
    await hostPage.keyboard.press('9')
    await hostPage.waitForTimeout(3000)

    // guest sees shared mistake counter >= 1
    await expect(guestPage.locator('text=/ORTAK HATA.*[1-9]\\//')).toBeVisible({ timeout: 10000 })
  } finally {
    await hostCtx.close()
    await guestCtx.close()
  }
})
