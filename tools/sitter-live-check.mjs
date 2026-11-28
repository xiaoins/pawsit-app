import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

const base = process.argv[2] || 'http://localhost:5180'
const shots = '.shots'
await mkdir(shots, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--mute-audio'],
})
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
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
}
const bodyText = () => page.locator('body').innerText()

await page.goto(`${base}/#/login?role=sitter`, { waitUntil: 'networkidle' })
await page.locator('input[name="account"]').fill('sitter1@pawsit.cn')
await page.locator('input[name="password"]').fill('123456')
await page.locator('.auth-submit').click()
await page.waitForTimeout(1300)
check('护理师登录进入工作台', page.url().includes('/#/sitter'))
check('侧栏显示真实姓名', (await page.locator('.sitter-sidebar .identity-main strong').innerText()).includes('林慧'))

await page.goto(`${base}/#/sitter`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1100)
let text = await bodyText()
check('工作台问候使用真名', text.includes('林慧'))
const incomeCard = await page.locator('.stat-card', { hasText: '累计收入' }).innerText()
const incomeMatch = incomeCard.match(/¥\s*([\d,]+\.\d{2})/)
check('工作台显示累计收入', incomeMatch && Number(incomeMatch[1].replace(/,/g, '')) > 0)
check('工作台显示真实评分', text.includes('5'))
check('工作台显示已完成单数', /已完成 \d+ 单/.test(text))
check('工作台空日程提示', text.includes('今天没有安排'))
check('工作台接单池为真实数据', text.includes('暂时没有新的待接单') || (await page.locator('.pool-row').count()) > 0)
await page.screenshot({ path: `${shots}/sitter-dashboard.png`, fullPage: true })

await page.goto(`${base}/#/sitter/orders`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
text = await bodyText()
check('订单页显示真实订单号', /PS\d{10,}/.test(text))
check('订单页显示宠主豆豆妈', text.includes('豆豆妈'))
check('订单页显示服务名', text.includes('家庭式寄养'))
check('订单页无 mock 距离', !text.includes('距你'))
await page.locator('.order-item', { hasText: '已完成' }).first().locator('.detail-link', { hasText: '订单详情' }).click()
await page.waitForTimeout(900)
const dialog = page.locator('.el-dialog')
check('订单详情弹窗打开', (await dialog.count()) === 1)
text = await dialog.innerText()
check('详情显示服务记录', text.includes('服务记录'))
check('详情显示真实记录内容', /喂|遛|照护|fed/.test(text))
check('详情包含履约信息', text.includes('服务时间轴') || text.includes('服务记录'))
await page.screenshot({ path: `${shots}/sitter-order-detail.png`, fullPage: true })
await page.locator('.dt-close').click()
await page.waitForTimeout(300)

await page.goto(`${base}/#/sitter/records`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1100)
text = await bodyText()
check('服务记录显示宠物豆豆', text.includes('豆豆'))
check('服务记录显示宠主', text.includes('豆豆妈'))
check('服务记录显示照护内容', text.includes('傍晚遛弯'))
check('服务记录统计照片数', text.includes('张现场照片'))
const recCard = page.locator('.rec-card').first()
check('服务记录卡片数量', (await page.locator('.rec-card').count()) >= 1)
await recCard.click()
await page.waitForTimeout(700)
text = await page.locator('.el-dialog').innerText()
check('记录弹窗显示时间轴', text.includes('服务时间轴'))
check('记录弹窗显示服务地址', text.includes('浦东新区'))
await page.screenshot({ path: `${shots}/sitter-records.png`, fullPage: true })
await page.locator('.dt-close').click()
await page.waitForTimeout(300)

await page.goto(`${base}/#/sitter/earnings`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
text = await bodyText()
check('收益页显示实收 204', text.includes('204.00'))
check('收益页显示服务费 10.20', text.includes('10.20'))
check('收益页显示订单总额 214.20', text.includes('214.20'))
check('收益页不再写死 20%', !text.includes('服务金额的 20%'))
check('收益页有结算明细', text.includes('结算明细') && text.includes('豆豆妈'))
await page.screenshot({ path: `${shots}/sitter-earnings.png`, fullPage: true })

await page.goto(`${base}/#/sitter/profile`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
text = await bodyText()
check('资料页显示真名', text.includes('林慧'))
check('资料页显示从业年限', text.includes('5 年经验'))
check('资料页显示服务区域', text.includes('上海市浦东新区'))
check('资料页显示平台审核', text.includes('已认证'))
check('资料页有真实姓名输入框', text.includes('真实姓名'))
check('资料页有资质证书字段', text.includes('资质证书'))
check('资料页不再有可接单日', !text.includes('可接单日'))
await page.screenshot({ path: `${shots}/sitter-profile.png`, fullPage: true })

check('无接口 4xx/5xx', badResponses.length === 0)
check('无控制台错误', errors.length === 0)

console.log(`PASS ${pass.length}`)
pass.forEach((n) => console.log('  ok  ' + n))
if (fail.length) {
  console.log(`FAIL ${fail.length}`)
  fail.forEach((n) => console.log('  xx  ' + n))
}
if (badResponses.length) {
  console.log('BAD RESPONSES')
  badResponses.forEach((n) => console.log('  !!  ' + n))
}
if (errors.length) {
  console.log('CONSOLE ERRORS')
  errors.forEach((n) => console.log('  !!  ' + n))
}

await browser.close()
process.exit(fail.length ? 1 : 0)