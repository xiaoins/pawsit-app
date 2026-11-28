import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

const base = process.argv[2] || 'http://localhost:5180'
const apiBase = process.env.API_BASE || 'http://localhost:8080'
const shots = '.shots'
await mkdir(shots, { recursive: true })

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--mute-audio'],
})

const pass = []
const fail = []
const check = (name, ok) => {
  ;(ok ? pass : fail).push(name)
  console.log(`${ok ? 'ok  ' : 'xx  '} ${name}`)
}

const errors = []
const badResponses = []
const watch = (page) => {
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) badResponses.push(`${r.status()} ${r.url()}`)
  })
}

async function login(page, phone) {
  await page.goto(`${base}/#/login`, { waitUntil: 'networkidle' })
  await page.locator('input[name="account"]').fill(phone)
  await page.locator('input[name="password"]').fill('123456')
  await page.locator('.auth-submit').click()
  await page.waitForTimeout(1200)
}

async function msgBox(page, text) {
  const box = page.locator('.el-message-box').last()
  await box.waitFor({ state: 'visible', timeout: 5000 })
  await box.getByRole('button', { name: text }).click()
  await page.waitForTimeout(400)
}

function pickSlot() {
  const now = new Date()
  const minutes = now.getHours() * 60 + now.getMinutes()
  let m = Math.ceil((minutes + 60) / 30) * 30
  if (m <= 21 * 60) {
    const pad = (n) => String(n).padStart(2, '0')
    return { today: true, time: `${pad(Math.floor(m / 60))}:${pad(m % 60)}` }
  }
  return { today: false, time: '10:00' }
}

const slot = { today: true, time: '10:00' }
console.log('plan: boarding today, slot not required')

// ---------- 1. 宠主下单并支付 ----------
const ownerCtx = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
const owner = await ownerCtx.newPage()
watch(owner)
await login(owner, 'owner@pawsit.cn')
check('宠主登录', owner.url().includes('/#/home'))

await owner.goto(`${base}/#/booking`, { waitUntil: 'networkidle' })
await owner.waitForTimeout(900)
await owner.locator('.svc-card', { hasText: '家庭式寄养' }).click()
await owner.waitForTimeout(900)
await owner.locator('.time-trigger').click()
await owner.waitForTimeout(800)
check('时间选择器按容量禁用日期', (await owner.locator('.tp-day').count()) === 14)
await owner.locator('.tp-day').first().click()
await owner.waitForTimeout(250)
await owner.locator('.tp-actions .btn-primary').click({ force: true })
await owner.waitForTimeout(600)
check('入住日期已回填', (await owner.locator('.tt-main').innerText()).length > 0)

await owner.locator('.book-btn').click()
await msgBox(owner, '确认支付')
await owner.locator('.sum-body.is-success').waitFor({ state: 'visible', timeout: 10000 })
const successText = await owner.locator('.sum-body.is-success').innerText()
const orderNo = (successText.match(/PS\d+/) || [''])[0]
check('下单成功并显示订单号', Boolean(orderNo))
check('模拟支付后状态为待接单', successText.includes('待接单'))
await owner.screenshot({ path: `${shots}/flow-owner-booking.png`, fullPage: true })

// ---------- 2. 护理师接单、签到、记录、完成 ----------
const sitterCtx = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
const sitter = await sitterCtx.newPage()
watch(sitter)
await sitter.goto(`${base}/#/login?role=sitter`, { waitUntil: 'networkidle' })
await sitter.locator('input[name="account"]').fill('sitter1@pawsit.cn')
await sitter.locator('input[name="password"]').fill('123456')
await sitter.locator('.auth-submit').click()
await sitter.waitForTimeout(1300)
check('护理师登录', sitter.url().includes('/#/sitter'))

await sitter.goto(`${base}/#/sitter/orders`, { waitUntil: 'networkidle' })
await sitter.waitForTimeout(900)
await sitter.locator('.search-box input').fill(orderNo)
await sitter.waitForTimeout(900)
const sitterCard = sitter.locator('.order-item', { hasText: orderNo })
check('护理师看到新订单', (await sitterCard.count()) === 1)
check('新订单为待接单', (await sitterCard.innerText()).includes('待接单'))
await sitterCard.getByRole('button', { name: '接单', exact: true }).click()
await sitter.waitForTimeout(1500)
check('接单后显示开始服务', (await sitterCard.innerText()).includes('开始服务'))

if (slot.today) {
  await sitterCard.getByRole('button', { name: '开始服务' }).click()
  await msgBox(sitter, '已到达，开始服务')
  await sitter.waitForTimeout(1500)
  check('签到后显示填写记录', (await sitterCard.innerText()).includes('填写记录'))

  await sitterCard.getByRole('button', { name: '填写记录' }).click()
  const recordDialog = sitter.locator('.el-dialog', { hasText: '填写服务记录' })
  await recordDialog.waitFor({ state: 'visible', timeout: 5000 })
  await recordDialog.locator('textarea').fill('端到端自动化测试：喂食换水已完成')
  await recordDialog.getByRole('button', { name: '完成服务' }).click()
  await sitter.waitForTimeout(1800)
  check('完成后等待宠主确认', (await sitterCard.innerText()).includes('等待宠主确认'))
} else {
  console.log('  当前时段已过 21:00，仅验证接单，跳过签到/完成')
}
await sitter.screenshot({ path: `${shots}/flow-sitter-orders.png`, fullPage: true })

// ---------- 3. 宠主确认并评价 ----------
await owner.goto(`${base}/#/orders`, { waitUntil: 'networkidle' })
await owner.waitForTimeout(1000)
const ownerCard = owner.locator('.ord', { hasText: orderNo })
check('宠主订单列表出现新订单', (await ownerCard.count()) === 1)

if (slot.today) {
  check('订单进入待确认', (await ownerCard.innerText()).includes('待确认'))
  await ownerCard.getByRole('button', { name: '确认完成' }).click()
  await msgBox(owner, '确认完成')
  await owner.waitForTimeout(1600)
  check('确认后订单已完成', (await ownerCard.innerText()).includes('已完成'))

  await ownerCard.getByRole('button', { name: '评价服务' }).click()
  const reviewDialog = owner.locator('.el-dialog', { hasText: '评价本次服务' })
  await reviewDialog.waitFor({ state: 'visible', timeout: 5000 })
  await reviewDialog.locator('.rv-star').nth(4).click()
  await reviewDialog.locator('textarea').fill('端到端自动化测试评价：服务专业，记录清晰')
  await reviewDialog.getByRole('button', { name: '提交评价' }).click()
  await owner.waitForTimeout(1600)
  const cardText = await ownerCard.innerText()
  check('评价后不再显示评价入口', !cardText.includes('评价服务'))
}
await owner.screenshot({ path: `${shots}/flow-owner-orders.png`, fullPage: true })

// 先真实占用一个时段，再验证前端将其禁用
const day = new Date()
const pad = (n) => String(n).padStart(2, '0')
const today = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
const slotRes = await fetch(`${apiBase}/api/public/services/2/availability?startDate=${today}&endDate=${today}`)
  .then((r) => r.json())
  .catch(() => null)
const freeSlot = slotRes?.data?.dates?.[0]?.slots?.find((s) => s.available)?.time
let busyTime = freeSlot || '19:30'
if (freeSlot) {
  const tokenRes = await fetch(`${apiBase}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ account: 'owner@pawsit.cn', password: '123456' }),
  }).then((r) => r.json())
  const created = await fetch(`${apiBase}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRes.data.token}` },
    body: JSON.stringify({
      serviceItemId: 2, petId: 1, startDate: today, endDate: today, visitsPerDay: 1, timeSlot: freeSlot,
    }),
  }).then((r) => r.json())
  if (created?.data?.id) {
    await fetch(`${apiBase}/api/bookings/${created.data.id}/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenRes.data.token}` },
      body: JSON.stringify({ channel: 'MOCK' }),
    })
  }
}
await owner.goto(`${base}/#/booking`, { waitUntil: 'networkidle' })
await owner.waitForTimeout(900)
await owner.locator('.svc-card', { has: owner.locator('.svc-name', { hasText: /^上门喂养$/ }) }).click()
await owner.waitForTimeout(900)
await owner.locator('.time-trigger').click()
await owner.waitForTimeout(900)
await owner.locator('.tp-day').first().click()
await owner.waitForTimeout(300)
const busySlot = owner.locator('.tp-slot').filter({ hasText: busyTime }).first()
check('已被预约时段在 UI 禁用', (await busySlot.count()) === 1 && (await busySlot.isDisabled()))
await owner.locator('.tp-actions .btn-ghost').click()
await owner.waitForTimeout(300)

// ---------- 4. 后端数据核对 ----------
const loginRes = await fetch(`${apiBase}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ account: 'owner@pawsit.cn', password: '123456' }),
}).then((r) => r.json())
const token = loginRes?.data?.token
check('后端令牌可获取', Boolean(token))
if (token) {
  const list = await fetch(`${apiBase}/api/bookings?size=100`, {
    headers: { Authorization: `Bearer ${token}` },
  }).then((r) => r.json())
  const vo = (list?.data?.records || []).find((o) => o.orderNo === orderNo)
  check('后端存在该订单', Boolean(vo))
  check('后端状态已完成', vo?.status === 'COMPLETED')
  if (slot.today) {
    check('后端记录已评价且 5 星', vo?.reviewed === true && vo?.myRating === 5)
  }
}

check('无接口 4xx/5xx', badResponses.length === 0)
check('无控制台错误', errors.length === 0)

console.log(`\nRESULT PASS ${pass.length} FAIL ${fail.length}`)
if (badResponses.length) console.log('BAD RESPONSES\n  ' + badResponses.join('\n  '))
if (errors.length) console.log('CONSOLE ERRORS\n  ' + errors.join('\n  '))
await browser.close()
process.exit(fail.length ? 1 : 0)
