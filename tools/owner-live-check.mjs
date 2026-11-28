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

await page.goto(`${base}/#/login`, { waitUntil: 'networkidle' })
await page.locator('input[name="account"]').fill('owner@pawsit.cn')
await page.locator('input[name="password"]').fill('123456')
await page.locator('.auth-submit').click()
await page.waitForTimeout(1200)

await page.goto(`${base}/#/home`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
let text = await bodyText()
check('首页显示真实宠物豆豆', text.includes('豆豆'))
const homeOrders = await page.locator('.order-list').innerText()
check('首页显示真实订单', homeOrders.includes('家庭式寄养') && /¥\s*\d/.test(homeOrders))
check('首页无 mock 订单提示', !text.includes('最近还没有订单'))
check('首页推荐真实护理师林慧', text.includes('林慧'))
await page.screenshot({ path: `${shots}/owner-home.png`, fullPage: true })

await page.goto(`${base}/#/pets`, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
text = await bodyText()
check('档案页有两只真实宠物', text.includes('豆豆') && text.includes('奶油'))
await page.locator('.pet-switch-chip', { hasText: '豆豆' }).click()
await page.waitForTimeout(350)
text = await bodyText()
check('档案页显示疫苗信息', text.includes('狂犬疫苗'))
check('档案页显示护理备注', text.includes('怕生'))
await page.locator('.pet-switch-chip', { hasText: '奶油' }).click()
await page.waitForTimeout(350)
text = await bodyText()
check('切换宠物展示奶油档案', text.includes('英国短毛猫') && text.includes('4.2kg'))
await page.screenshot({ path: `${shots}/owner-pets.png`, fullPage: true })

await page.goto(`${base}/#/booking`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
const svcCount = await page.locator('.svc-card').count()
check('预约页加载真实服务', svcCount >= 3)
await page.locator('.svc-card', { hasText: '家庭式寄养' }).click()
await page.waitForTimeout(1200)
text = await bodyText()
check('选择服务后展示费用试算', /合计/.test(text) && !text.includes('请选择服务'))
check('费用明细显示服务护理师', text.includes('林慧'))
const totalText = (await page.locator('.sum-total b').innerText()).replace(/[^\d.]/g, '')
check('试算金额大于 0', Number(totalText) > 0)
await page.screenshot({ path: `${shots}/owner-booking.png`, fullPage: true })

await page.goto(`${base}/#/orders`, { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
text = await bodyText()
check('订单页显示真实护理师', text.includes('林阿姨'))
check('订单页显示真实订单号', text.includes('PS2026'))
check('订单页无 mock 取消单', !text.includes('MOCK'))
const orderCount = await page.locator('.ord').count()
check('订单页渲染订单卡片', orderCount >= 1)
await page.locator('.ord', { hasText: '已完成' }).first().locator('.ord-foot button', { hasText: '订单详情' }).click()
await page.waitForTimeout(800)
const dialog = page.locator('.el-dialog')
check('订单详情弹窗打开', (await dialog.count()) === 1)
text = await dialog.innerText()
check('详情含服务记录', text.includes('服务记录'))
check('详情显示费用', text.includes('¥'))
await page.screenshot({ path: `${shots}/owner-order-detail.png`, fullPage: true })
await page.locator('.dt-close').click()
await page.waitForTimeout(300)

await page.goto(`${base}/#/settings`, { waitUntil: 'networkidle' })
await page.waitForTimeout(700)
text = await bodyText()
check('设置页显示真实昵称', text.includes('豆豆妈'))
check('设置页显示登录邮箱', text.includes('owner@pawsit.cn'))
check('设置页有密码修改', text.includes('修改登录密码'))
check('设置页账号角色正确', text.includes('宠主'))
await page.screenshot({ path: `${shots}/owner-settings.png`, fullPage: true })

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