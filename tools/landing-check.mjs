import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--mute-audio'],
})
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))

const results = []
const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`)

async function clickEnd(role) {
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.locator('.end .btn', { hasText: role }).evaluate((el) => el.click())
  await page.waitForURL('**5180/**', { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(700)
}

async function loginDemo(phone = 'owner@pawsit.cn') {
  await page.locator('input[name="account"]').fill(phone)
  await page.locator('input[name="password"]').fill('123456')
  await page.locator('.auth-submit').click()
}

await clickEnd('宠物主人')
check('宠主入口进入登录页', page.url().startsWith('http://localhost:5180/#/login'))
check('登录页渲染', (await page.locator('.auth-card').count()) === 1)
check('默认宠物主人身份', (await page.locator('.role-line').innerText()).includes('护理师账号'))
await loginDemo()
await page.waitForURL('**/#/home', { timeout: 5000 }).catch(() => {})
check('登录后进入宠主端', page.url().startsWith('http://localhost:5180/#/home'))
check('宠主端渲染', (await page.locator('.greet h1').count()) === 1)

await page.goto('http://localhost:5180/#/login', { waitUntil: 'domcontentloaded' })
await page.evaluate(() => {
  localStorage.removeItem('pawsit.token.v1')
  localStorage.removeItem('pawsit.user.v1')
})
await clickEnd('服务人员')
check('护理师入口进入登录页', page.url().startsWith('http://localhost:5180/#/login'))
check('预选护理师身份', (await page.locator('.auth-head h2').innerText()).includes('护理师'))
await loginDemo('sitter1@pawsit.cn')
await page.waitForURL('**/#/sitter', { timeout: 5000 }).catch(() => {})
check('登录后进入护理师端', page.url().startsWith('http://localhost:5180/#/sitter'))
check('护理师端渲染', (await page.locator('.sitter-sidebar').count()) === 1)

check('无控制台错误', errors.length === 0)
console.log(results.join('\n'))
if (errors.length) console.log(errors.slice(0, 8).join('\n'))
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)