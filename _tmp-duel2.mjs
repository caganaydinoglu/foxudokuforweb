import puppeteer from 'puppeteer'
const browser = await puppeteer.launch({ headless: 'new' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function newCtx() {
  const ctx = await browser.createBrowserContext()
  const page = await ctx.newPage()
  await page.setViewport({ width: 430, height: 932, deviceScaleFactor: 2 })
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('foxudoku-onboarded-v1', '1')
    localStorage.setItem('foxudoku-lang-v1', 'tr')
    localStorage.setItem('foxudoku-settings-v1', JSON.stringify({ themeColor: 'ORANGE', themeMode: 'DARK' }))
  })
  return { ctx, page }
}
async function signIn(page, creds) {
  await page.goto('https://foxudoku.web.app/', { waitUntil: 'networkidle0' })
  await sleep(800)
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /ayar/i.test(x.getAttribute('title') || '')); b && b.click() })
  await sleep(1200)
  const handle = await page.evaluateHandle(() => [...document.querySelectorAll('div')].find((d) => (d.textContent || '').trim() === '© 2026 FOXUDOKU • Tüm hakları saklıdır'))
  for (let i = 0; i < 5; i++) { await handle.evaluate((el) => el.click()); await sleep(150) }
  await sleep(800)
  await page.type('input[type="email"]', creds.email, { delay: 10 })
  await page.type('input[type="password"]', creds.password, { delay: 10 })
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('Giriş yap')); b && b.click() })
  await page.waitForFunction((em) => !document.querySelector('input[type="email"]') && (document.body.innerText || '').includes(em), { timeout: 20000 }, creds.email)
  await sleep(1200)
}

const HOST = { email: 'host@foxudoku.test', password: 'FoxuTest#2026!host' }
const GUEST = { email: 'guest@foxudoku.test', password: 'FoxuTest#2026!guest' }

const h = await newCtx(); const hostPage = h.page
const g = await newCtx(); const guestPage = g.page

await signIn(hostPage, HOST)
await signIn(guestPage, GUEST)

// host creates duel room
await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /geri/i.test(x.getAttribute('title') || '')); b && b.click() })
await sleep(800)
await hostPage.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => (b.textContent || '').includes('DÜELLO')), { timeout: 15000 })
await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('DÜELLO')); b && b.click() })
await sleep(1200)
await hostPage.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => (b.textContent || '').includes('ODA KUR')), { timeout: 15000 })
await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('ODA KUR')); b && b.click() })
await sleep(3000)
const code = await hostPage.evaluate(() => document.querySelector('.duel-code-mini')?.textContent?.replace(/[^A-Z0-9]/g, ''))
console.log('code', code)

// guest joins
await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /geri/i.test(x.getAttribute('title') || '')); b && b.click() })
await sleep(800)
await guestPage.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => (b.textContent || '').includes('DÜELLO')), { timeout: 15000 })
await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('DÜELLO')); b && b.click() })
await sleep(1200)
await guestPage.waitForSelector('input.duel-input', { timeout: 15000 })
await guestPage.evaluate((c) => {
  const inp = document.querySelector('input.duel-input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(inp, c)
  inp.dispatchEvent(new Event('input', { bubbles: true }))
}, code)
await sleep(300)
await guestPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').toUpperCase().includes('KATIL')); b && b.click() })
await sleep(4000)

await hostPage.waitForSelector('.duel-play, .page.duel', { timeout: 25000 })
await guestPage.waitForSelector('.duel-play, .page.duel', { timeout: 25000 })
console.log('both playing')

// host makes 3 wrong moves, one per attempt, with delays
for (let i = 0; i < 3; i++) {
  await sleep(1500)
  const sel = await hostPage.evaluate(() => {
    const cells = [...document.querySelectorAll('.cell')]
    for (const c of cells) { if (!c.querySelector('.v-fixed') && !c.querySelector('.v-user')) { c.click(); return c.getAttribute('aria-label') } }
    return null
  })
  console.log(`host move ${i+1}: selected ${sel}`)
  await sleep(400)
  await hostPage.keyboard.press('9')
  await sleep(2500)
  const overlay = await hostPage.evaluate(() => !!document.querySelector('.overlay'))
  console.log(`  after move ${i+1}: overlay=${overlay}`)
  if (overlay) break
}

await sleep(3000)
const finalOverlay = await hostPage.evaluate(() => !!document.querySelector('.overlay'))
console.log('final overlay on host:', finalOverlay)
const hostText = await hostPage.evaluate(() => document.body.innerText.slice(-300))
console.log('host tail text:', hostText.replace(/\n/g,' | '))
await hostPage.screenshot({ path: '/private/var/folders/lz/7fbsxknj0rqcjc2kt633vy500000gn/T/opencode/duel-result-test.png' })

await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('Çık') || (x.textContent || '').includes('Ayrıl')); b && b.click() })
await sleep(500)
await h.ctx.close(); await g.ctx.close()
await browser.close()
