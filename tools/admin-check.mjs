import { chromium } from 'playwright-core'
import { mkdir, stat } from 'node:fs/promises'

const base = process.argv[2] || 'http://localhost:5180'
const shots = '.shots'
await mkdir(shots, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--mute-audio'],
})
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, acceptDownloads: true })
const page = await context.newPage()

const errors = []
const badResponses = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().includes('favicon')) badResponses.push(`${r.status()} ${r.url()}`)
})

const pass = []
const fail = []
const check = (name, ok) => {
  ;(ok ? pass : fail).push(name)
  console.log(`${ok ? 'ok  ' : 'xx  '} ${name}`)
}
const bodyText = () => page.locator('body').innerText()

async function confirmBox(label) {
  const box = page.locator('.el-message-box').last()
  await box.waitFor({ state: 'visible', timeout: 5000 })
  await box.getByRole('button', { name: label }).click()
  await page.waitForTimeout(700)
}

// 1. 管理员登录
await page.goto(`${base}/#/login`, { waitUntil: 'networkidle' })
await page.locator('input[name="account"]').fill('admin@pawsit.cn')
await page.locator('input[name="password"]').fill('123456')
await page.locator('.auth-submit').click()
await page.waitForTimeout(1500)
check('管理员登录进入后台', page.url().includes('/#/admin/dashboard'))

await page.goto(`${base}/#/admin/dashboard`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
let text = await bodyText()
check('概览显示注册用户', text.includes('注册用户'))
check('概览显示平台成交额', text.includes('平台成交额'))
check('概览显示状态分布', (await page.locator('.dist-row').count()) === 8)
await page.screenshot({ path: `${shots}/admin-dashboard.png`, fullPage: true })

// 2. 用户管理：禁用/启用
await page.goto(`${base}/#/admin/users`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
const userRows = page.locator('.el-table__body tr')
check('用户列表渲染', (await userRows.count()) > 0)
await page.locator('.filter-card .el-input input').first().fill('sitter2@pawsit.cn')
await page.locator('.filter-card .btn-primary').click()
await page.waitForTimeout(900)
const targetRow = page.locator('.el-table__body tr', { hasText: '13900000002' })
check('用户搜索命中', (await targetRow.count()) === 1)
await targetRow.getByRole('button', { name: '禁用' }).click()
await confirmBox('确认禁用')
text = await targetRow.innerText()
check('用户已禁用', text.includes('禁用'))
await targetRow.getByRole('button', { name: '启用' }).click()
await confirmBox('确认启用')
text = await targetRow.innerText()
check('用户已恢复启用', text.includes('启用'))
await page.screenshot({ path: `${shots}/admin-users.png`, fullPage: true })

// 3. 服务人员审核页
await page.goto(`${base}/#/admin/providers`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
check('审核列表渲染', (await page.locator('.el-table__body tr').count()) > 0)
await page.locator('.el-table__body tr').first().getByRole('button', { name: '审核' }).click()
const auditDialog = page.locator('.el-dialog', { hasText: '服务人员审核' })
await auditDialog.waitFor({ state: 'visible', timeout: 5000 })
check('审核弹窗打开', (await auditDialog.count()) === 1)
check('审核弹窗显示服务区域', (await auditDialog.innerText()).includes('服务区域'))
await auditDialog.locator('.dlg-close').click()
await page.waitForTimeout(300)
await page.screenshot({ path: `${shots}/admin-providers.png`, fullPage: true })

// 4. 场所关闭/开放
await page.goto(`${base}/#/admin/venues`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
const venueRow = page.locator('.el-table__body tr').first()
check('场所列表渲染', (await venueRow.count()) === 1)
await venueRow.getByRole('button', { name: '关闭' }).click()
await confirmBox('确认')
text = await venueRow.innerText()
check('场所可关闭', text.includes('已关闭'))
await venueRow.getByRole('button', { name: '开放' }).click()
await confirmBox('确认')
text = await venueRow.innerText()
check('场所可重新开放', text.includes('营业中'))
await page.screenshot({ path: `${shots}/admin-venues.png`, fullPage: true })

// 5. 订单筛选、详情与导出
await page.goto(`${base}/#/admin/orders`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
check('订单列表渲染', (await page.locator('.el-table__body tr').count()) > 0)
await page.locator('.filter-card .el-select').first().click()
await page.locator('.el-select-dropdown__item', { hasText: '已完成' }).last().click()
await page.waitForTimeout(1100)
const orderRows = page.locator('.el-table__body tr')
const orderCount = await orderRows.count()
check('按已完成筛选有结果', orderCount > 0)
const firstOrderText = await orderRows.first().innerText()
check('筛选结果为已完成', firstOrderText.includes('已完成'))
await orderRows.first().getByRole('button', { name: '详情' }).click()
const orderDialog = page.locator('.el-dialog', { hasText: '订单详情' })
await orderDialog.waitFor({ state: 'visible', timeout: 5000 })
text = await orderDialog.innerText()
check('订单详情显示费用', text.includes('平台服务费') && text.includes('合计'))
check('订单详情显示双方信息', text.includes('宠物主人') && text.includes('服务人员'))
await orderDialog.locator('.dlg-close').click()
await page.waitForTimeout(300)

const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 12000 }).catch(() => null),
  page.locator('.export-btn').click(),
])
await page.waitForTimeout(800)
let fileSize = 0
if (download) {
  const path = `${shots}/admin-orders.xlsx`
  await download.saveAs(path)
  fileSize = (await stat(path)).size
}
text = await bodyText()
check('导出 Excel 成功', (download && fileSize > 2000) || text.includes('已导出 Excel'))
check('导出文件为 xlsx', !download || download.suggestedFilename().endsWith('.xlsx'))
await page.screenshot({ path: `${shots}/admin-orders.png`, fullPage: true })

// 6. 权限隔离
const ownerCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } })
const owner = await ownerCtx.newPage()
await owner.goto(`${base}/#/login`, { waitUntil: 'networkidle' })
await owner.locator('input[name="account"]').fill('owner@pawsit.cn')
await owner.locator('input[name="password"]').fill('123456')
await owner.locator('.auth-submit').click()
await owner.waitForTimeout(1200)
await owner.goto(`${base}/#/admin/users`, { waitUntil: 'networkidle' })
await owner.waitForTimeout(800)
check('宠主被挡在管理端之外', owner.url().includes('/#/home'))

check('无接口 4xx/5xx', badResponses.length === 0)
check('无控制台错误', errors.length === 0)

console.log(`\nRESULT PASS ${pass.length} FAIL ${fail.length}`)
if (badResponses.length) console.log('BAD RESPONSES\n  ' + badResponses.join('\n  '))
if (errors.length) console.log('CONSOLE ERRORS\n  ' + errors.join('\n  '))
await browser.close()
process.exit(fail.length ? 1 : 0)
