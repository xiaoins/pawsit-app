import { chromium } from 'playwright-core'
const base = 'http://localhost:5180'
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const width = Number(process.argv[2]) || 1280
const ctx = await browser.newContext({ viewport: { width, height: 800 } })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const out = []
const check = (n, ok) => { out.push(`${ok ? 'ok' : 'xx'} ${n}`) }
async function confirm(label) {
  const box = page.locator('.el-message-box').last()
  await box.waitFor({ state: 'visible', timeout: 5000 })
  await box.getByRole('button', { name: label }).click()
  await page.waitForTimeout(800)
}
await page.goto(`${base}/#/login`, { waitUntil: 'networkidle' })
await page.locator('input[name="account"]').fill('admin@pawsit.cn')
await page.locator('input[name="password"]').fill('123456')
await page.locator('.auth-submit').click()
await page.waitForTimeout(1400)
check('admin login', page.url().includes('/admin/dashboard'))

await page.goto(`${base}/#/admin/providers`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
await page.screenshot({ path: '.shots/admin-small-providers.png', fullPage: true })
const btn = page.locator('.el-table__body tr').first().getByRole('button', { name: '审核' })
check('audit button visible', await btn.isVisible())
await btn.click()
const dlg = page.locator('.el-dialog', { hasText: '服务人员审核' })
await dlg.waitFor({ state: 'visible', timeout: 5000 })
await dlg.getByRole('button', { name: '通过审核' }).click()
await page.waitForTimeout(1500)
check('audit submit success', (await page.locator('.el-message--success').count()) > 0)
check('audit dialog closed', (await dlg.isVisible().catch(() => false)) === false)

await page.goto(`${base}/#/admin/users`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
await page.locator('.filter-card .el-input input').first().fill('13800000002')
await page.locator('.filter-card .btn-primary').click()
await page.waitForTimeout(900)
const row = page.locator('.el-table__body tr', { hasText: '13800000002' })
await row.getByRole('button', { name: '禁用' }).click()
await confirm('确认禁用')
check('disable works', (await row.innerText()).includes('禁用'))
await row.getByRole('button', { name: '启用' }).click()
await confirm('确认启用')
check('enable works', (await row.innerText()).includes('启用'))

await page.goto(`${base}/#/admin/venues`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
const vrow = page.locator('.el-table__body tr').first()
await vrow.getByRole('button', { name: '关闭' }).click()
await confirm('确认')
check('venue close works', (await vrow.innerText()).includes('已关闭'))
await vrow.getByRole('button', { name: '开放' }).click()
await confirm('确认')
check('venue open works', (await vrow.innerText()).includes('营业中'))

console.log(out.join('\n'))
console.log('errors', errors.slice(0, 5))
await browser.close()
