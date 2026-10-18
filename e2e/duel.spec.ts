import { test, expect, type Browser } from './helpers'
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

test('düello: oda kur, katıl, oynamaya başla', async ({ browser }) => {
  const { hostCtx, guestCtx, hostPage, guestPage } = await twoContexts(browser)
  try {
    await signIn(hostPage, HOST)
    await signIn(guestPage, GUEST)

    await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('DÜELLO')); b && b.click() })
    await hostPage.waitForTimeout(800)
    await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('ODA KUR')); b && b.click() })
    await hostPage.waitForTimeout(3000)
    const code = (await hostPage.locator('.duel-code-mini').textContent())?.replace(/[^A-Z0-9]/g, '') ?? ''
    expect(code.length).toBeGreaterThanOrEqual(3)

    await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('DÜELLO')); b && b.click() })
    await guestPage.waitForTimeout(800)
    await guestPage.fill('input.duel-input', code)
    await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('KATIL')); b && b.click() })
    await guestPage.waitForTimeout(4000)

    await expect(hostPage.locator('.duel-play, .page.duel')).toBeVisible({ timeout: 25000 })
    await expect(guestPage.locator('.duel-play, .page.duel')).toBeVisible({ timeout: 25000 })
  } finally {
    await hostCtx.close()
    await guestCtx.close()
  }
})
