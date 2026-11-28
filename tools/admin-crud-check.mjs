import { chromium } from 'playwright-core'

const base = 'http://localhost:5180'
const apiBase = 'http://127.0.0.1:8080'
const stamp = Date.now()
const email = `ui${stamp}@pawsit.test`
const venueName = `UI测试场所${stamp}`
const serviceName = `UI测试服务${stamp}`

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const out = []
const check = (n, ok) => out.push(`${ok ? 'ok' : 'xx'} ${n}`)
const visibleDialog = (title) => page.locator('.el-dialog', { hasText: title })
async function fillField(dialog, label, value) {
  const field = dialog.locator('.dlg-field', { hasText: label }).first()
  await field.locator('input').first().fill(value)
}
async function confirmBox(label) {
  const box = page.locator('.el-message-box').last()
  await box.waitFor({ state: 'visible', timeout: 5000 })
  await box.getByRole('button', { name: label }).click()
  await page.waitForTimeout(900)
}
async function pickSelect(dialog, label, optionText) {
  const field = dialog.locator('.dlg-field', { hasText: label }).first()
  await field.locator('.el-select').click()
  await page.waitForTimeout(300)
  const option = page.locator('.el-select-dropdown__item', { hasText: optionText }).last()
  await option.click()
  await page.waitForTimeout(300)
}

await page.goto(`${base}/#/login`, { waitUntil: 'networkidle' })
await page.locator('input[name="account"]').fill('admin@pawsit.cn')
await page.locator('input[name="password"]').fill('123456')
await page.locator('.auth-submit').click()
await page.waitForTimeout(1400)

// ---------- 用户 CRUD ----------
await page.goto(`${base}/#/admin/users`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
await page.getByRole('button', { name: /新增用户/ }).click()
let dlg = visibleDialog('新增用户')
await dlg.waitFor({ state: 'visible' })
await fillField(dlg, '手机号 / 邮箱', email)
await fillField(dlg, '昵称', 'UI测试用户')
await dlg.getByRole('button', { name: '创建' }).click()
await page.waitForTimeout(1300)
check('用户创建成功', (await page.locator('.el-message--success').count()) > 0)
await page.locator('.filter-card .el-input input').first().fill(email)
await page.locator('.filter-card .btn-primary').click()
await page.waitForTimeout(900)
let row = page.locator('.el-table__body tr', { hasText: email })
check('新用户可查询', (await row.count()) === 1)
await row.getByRole('button', { name: '编辑' }).click()
dlg = visibleDialog('编辑用户')
await dlg.waitFor({ state: 'visible' })
await fillField(dlg, '昵称', 'UI测试用户改')
await dlg.getByRole('button', { name: '保存' }).click()
await page.waitForTimeout(1200)
row = page.locator('.el-table__body tr', { hasText: email })
check('用户编辑成功', (await row.innerText()).includes('UI测试用户改'))
await row.getByRole('button', { name: '删除' }).click()
await confirmBox('确认删除')
check('用户删除成功', (await page.locator('.el-table__body tr', { hasText: email }).count()) === 0)

// ---------- 场所 CRUD ----------
await page.goto(`${base}/#/admin/venues`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
await page.getByRole('button', { name: /新增场所/ }).click()
dlg = visibleDialog('新增场所')
await dlg.waitFor({ state: 'visible' })
await fillField(dlg, '场所名称', venueName)
await fillField(dlg, '详细地址', '测试路 9 号')
await dlg.getByRole('button', { name: '保存' }).click()
await page.waitForTimeout(1300)
check('场所创建成功', (await page.locator('.el-message--success').count()) > 0)
await page.locator('.filter-card .el-input input').first().fill(venueName)
await page.locator('.filter-card .btn-primary').click()
await page.waitForTimeout(900)
row = page.locator('.el-table__body tr', { hasText: venueName })
check('新场所可查询', (await row.count()) === 1)
await row.getByRole('button', { name: '编辑' }).click()
dlg = visibleDialog('编辑场所')
await dlg.waitFor({ state: 'visible' })
await fillField(dlg, '场所名称', `${venueName}改`)
await dlg.getByRole('button', { name: '保存' }).click()
await page.waitForTimeout(1200)
row = page.locator('.el-table__body tr', { hasText: `${venueName}改` })
check('场所编辑成功', (await row.count()) === 1)
await row.getByRole('button', { name: '删除' }).click()
await confirmBox('确认删除')
check('场所删除成功', (await page.locator('.el-table__body tr', { hasText: `${venueName}改` }).count()) === 0)

// ---------- 服务 CRUD ----------
await page.goto(`${base}/#/admin/services`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
check('服务列表可加载', (await page.locator('.el-table__body tr').count()) > 0)
await page.getByRole('button', { name: /新增服务/ }).click()
dlg = visibleDialog('新增服务项目')
await dlg.waitFor({ state: 'visible' })
await fillField(dlg, '服务名称', serviceName)
await fillField(dlg, '价格（元）', '66')
const venueSelect = dlg.locator('.dlg-field', { hasText: '服务场所' }).locator('.el-select')
if (await venueSelect.count()) {
  await venueSelect.click()
  await page.waitForTimeout(300)
  const firstVenue = page.locator('.el-select-dropdown__item:visible').first()
  if (await firstVenue.count()) await firstVenue.click()
  await page.waitForTimeout(300)
}
await dlg.getByRole('button', { name: '保存' }).click()
await page.waitForTimeout(1400)
check('服务创建成功', (await page.locator('.el-message--success').count()) > 0)
row = page.locator('.el-table__body tr', { hasText: serviceName })
check('新服务出现在列表', (await row.count()) === 1)
await row.getByRole('button', { name: '编辑' }).click()
dlg = visibleDialog('编辑服务项目')
await dlg.waitFor({ state: 'visible' })
await fillField(dlg, '服务名称', `${serviceName}改`)
await dlg.getByRole('button', { name: '保存' }).click()
await page.waitForTimeout(1200)
row = page.locator('.el-table__body tr', { hasText: `${serviceName}改` })
check('服务编辑成功', (await row.count()) === 1)
await row.getByRole('button', { name: '删除' }).click()
await confirmBox('确认删除')
check('服务删除成功', (await page.locator('.el-table__body tr', { hasText: `${serviceName}改` }).count()) === 0)

// ---------- 订单取消 ----------
const login = await fetch(`${apiBase}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ account: 'owner@pawsit.cn', password: '123456' }),
}).then((r) => r.json())
const d = new Date()
const pad = (n) => String(n).padStart(2, '0')
const tomorrow = new Date(d.getTime() + 86400000)
const date = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`
const created = await fetch(`${apiBase}/api/bookings`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.token}` },
  body: JSON.stringify({ serviceItemId: 2, petId: 1, startDate: date, endDate: date, visitsPerDay: 1, timeSlot: '12:00' }),
}).then((r) => r.json())
const orderNo = created?.data?.orderNo
if (created?.data?.id) {
  await fetch(`${apiBase}/api/bookings/${created.data.id}/pay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${login.data.token}` },
    body: JSON.stringify({ channel: 'MOCK' }),
  })
}
await page.goto(`${base}/#/admin/orders`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
await page.locator('input[placeholder="订单号"]').fill(orderNo)
await page.locator('.filter-card .btn-primary').click()
await page.waitForTimeout(1000)
row = page.locator('.el-table__body tr', { hasText: orderNo })
check('待处理订单可查询', (await row.count()) === 1)
await row.getByRole('button', { name: '取消订单' }).click()
const prompt = page.locator('.el-message-box').last()
await prompt.waitFor({ state: 'visible' })
await prompt.locator('input').fill('UI 管理端取消')
await prompt.getByRole('button', { name: '确认取消' }).click()
await page.waitForTimeout(1500)
row = page.locator('.el-table__body tr', { hasText: orderNo })
check('订单取消后退款', (await row.innerText()).includes('已退款'))

check('无控制台错误', errors.length === 0)
console.log(out.join('\n'))
if (errors.length) console.log(errors.slice(0, 8))
await browser.close()
process.exit(out.some((x) => x.startsWith('xx')) || errors.length ? 1 : 0)
