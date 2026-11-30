import { chromium } from 'playwright-core'
const app = 'https://pawsitapp.xiaoins.top'
const story = 'https://pawsitstory.xiaoins.top'
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--proxy-server=http://127.0.0.1:10808', '--proxy-bypass-list=<-loopback>'],
})
const out = []
const check = (n, ok) => out.push(`${ok ? 'ok' : 'xx'} ${n}`)
async function login(page, account, password) {
  await page.goto(`${app}/#/login`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  await page.locator('input[name="account"]').fill(account)
  await page.locator('input[name="password"]').fill(password)
  await page.locator('.auth-submit').click()
  await page.waitForTimeout(3200)
}
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
const errors = []
const bad = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) bad.push(`${r.status()} ${r.url()}`) })
await login(page, 'owner@pawsit.cn', '123456')
await page.getByText('奶油', { exact: false }).first().waitFor({ timeout: 12000 }).catch(() => {})
let text = await page.locator('body').innerText()
check('线上宠主登录成功', page.url().includes('/#/home'))
check('线上接口返回真实首页', text.includes('豆豆妈') && text.includes('奶油'))
await page.goto(`${app}/#/booking`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1800)
text = await page.locator('body').innerText()
check('线上预约页加载服务', text.includes('家庭式寄养') || text.includes('寄养'))
await page.screenshot({ path: 'D:/test/pages-owner.png' })
await page.goto(`${app}/#/orders`, { waitUntil: 'networkidle' })
await page.locator('.ord').first().waitFor({ timeout: 12000 }).catch(() => {})
check('线上订单查询可用', (await page.locator('.ord').count()) > 0)

const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const admin = await ctx2.newPage()
admin.on('pageerror', (e) => errors.push(e.message))
admin.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
await login(admin, 'admin@pawsit.cn', '123456')
check('线上管理员登录成功', admin.url().includes('/#/admin/dashboard'))
text = await admin.locator('body').innerText()
check('线上管理端加载统计', text.includes('运营概览') && text.includes('注册用户'))
await admin.screenshot({ path: 'D:/test/pages-admin.png' })

const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const storyPage = await ctx3.newPage()
await storyPage.goto(story, { waitUntil: 'domcontentloaded' })
await storyPage.waitForTimeout(3500)
await storyPage.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
await storyPage.waitForTimeout(2200)
await storyPage.getByRole('button', { name: '立即预约（宠物主人）' }).click()
await storyPage.waitForTimeout(2500)
check('官网 CTA 跳转到 app', storyPage.url().startsWith(app))

check('无前端接口 4xx/5xx', bad.length === 0)
check('无控制台错误', errors.length === 0)
console.log(out.join('\n'))
if (bad.length) console.log('BAD', bad.slice(0, 5))
if (errors.length) console.log('ERR', errors.slice(0, 5))
await browser.close()
process.exit(out.some((x) => x.startsWith('xx')) || bad.length || errors.length ? 1 : 0)
