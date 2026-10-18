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
const KEY = 'AIzaSyBoc5iV0o84N2XKqah3abbc1JK_63Sxogc'
async function getIdToken(creds) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: creds.email, password: creds.password, returnSecureToken: true }),
  })
  return (await r.json()).idToken
}
async function getRoomDoc(code, idToken) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/foxudoku/databases/(default)/documents/rooms/${code}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  return { status: r.status, doc: await r.json() }
}
function field(doc, name) {
  const f = doc?.fields?.[name]
  if (!f) return undefined
  if (f.integerValue !== undefined) return Number(f.integerValue)
  if (f.stringValue !== undefined) return f.stringValue
  if (f.mapValue) return f.mapValue.fields
  if (f.nullValue !== undefined) return null
  return f
}

const h = await newCtx(); const hostPage = h.page
const g = await newCtx(); const guestPage = g.page

await signIn(hostPage, HOST)
await signIn(guestPage, GUEST)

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

// host makes 3 wrong moves
for (let i = 0; i < 3; i++) {
  await sleep(1500)
  await hostPage.evaluate(() => {
    const cells = [...document.querySelectorAll('.cell')]
    for (const c of cells) { if (!c.querySelector('.v-fixed') && !c.querySelector('.v-user')) { c.click(); return } }
  })
  await sleep(400)
  await hostPage.keyboard.press('9')
  await sleep(2000)
  const info = await hostPage.evaluate(() => ({ mistakes: document.body.innerText.match(/HATA:\s*(\d+\/\d+)/)?.[0], outcome: (document.body.innerText.includes('KAZANDIN')||document.body.innerText.includes('KAYBETTİN')||document.body.innerText.includes('BERABERE')) }))
  const overlay = await hostPage.evaluate(() => !!document.querySelector('.overlay'))
  console.log(`after move ${i+1}: overlay=${overlay} mistakes=${info.mistakes}`)
  if (overlay) break
}

await sleep(4000)
const hostToken = await getIdToken(HOST)
const doc = await getRoomDoc(code, hostToken)
console.log('room status:', field(doc.doc, 'status'))
console.log('hostFinish:', JSON.stringify(field(doc.doc, 'hostFinish')))
console.log('guestFinish:', JSON.stringify(field(doc.doc, 'guestFinish')))
console.log('result recorded:', field(doc.doc, 'results'))

const finalOverlay = await hostPage.evaluate(() => !!document.querySelector('.overlay'))
console.log('final overlay on host:', finalOverlay)
await hostPage.screenshot({ path: '/private/var/folders/lz/7fbsxknj0rqcjc2kt633vy500000gn/T/opencode/duel3.png' })

await hostPage.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('Çık') || (x.textContent || '').includes('Ayrıl')); b && b.click() })
await sleep(500)
await h.ctx.close(); await g.ctx.close()
await browser.close()
