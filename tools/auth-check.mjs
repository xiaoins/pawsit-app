import { chromium } from 'playwright-core'

const base = process.argv[2] || 'http://localhost:5180'
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--mute-audio'],
})
const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } })
const page = await context.newPage()
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))

const pass = []
const fail = []
const check = (name, ok) => (ok ? pass : fail).push(name)
const session = () =>
  page.evaluate(() => ({
    token: localStorage.getItem('pawsit.token.v1'),
    user: JSON.parse(localStorage.getItem('pawsit.user.v1') || 'null'),
  }))

const DEMO = {
  owner: { account: '13800000002', password: '123456' },
  sitter: { account: 'sitter1@pawsit.cn', password: '123456' },
}

async function useRole(role) {
  const text = await page.locator('.role-line').innerText()
  const isSitter = text.includes('当前为护理师登录')
  if ((role === 'sitter') !== isSitter) {
    await page.locator('.role-line button').click()
    await page.waitForTimeout(200)
  }
}

async function submitLogin(role) {
  await useRole(role)
  await page.locator('input[name="account"]').fill(DEMO[role].account)
  await page.locator('input[name="password"]').fill(DEMO[role].password)
  await page.locator('.auth-submit').click()
  await page.waitForTimeout(1100)
}

await page.goto(`${base}/#/home`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
check('未登录跳转登录页', page.url().includes('/#/login'))
check('携带回跳地址', page.url().includes('redirect='))
check('登录卡片渲染', (await page.locator('.auth-card').count()) === 1)
check('登录/注册两个页签', (await page.locator('.auth-tabs button').count()) === 2)
check('手机号/邮箱密码登录', (await page.locator('.auth-form input[name="password"]').count()) === 1)
check('微信支付宝登录', (await page.locator('.social').count()) === 2)
check('演示账号自动填入', (await page.locator('input[name="account"]').inputValue()) === '13800000002')
check('演示提示可见', (await page.locator('.auth-demo').innerText()).includes('123456'))

await page.locator('input[name="account"]').fill('')
await page.locator('input[name="password"]').fill('')
await page.locator('.auth-submit').click()
await page.waitForTimeout(250)
check('空表单校验', (await page.locator('.field small').count()) >= 2)

await page.locator('input[name="account"]').fill(DEMO.owner.account)
await page.locator('input[name="password"]').fill('123456')
await page.locator('.eye').click()
check('密码可见切换', (await page.locator('input[name="password"]').getAttribute('type')) === 'text')
await page.locator('.eye').click()

await page.locator('.auth-submit').click()
await page.waitForTimeout(1200)
check('宠主登录进入首页', page.url().includes('/#/home'))
check('持有后端令牌', Boolean((await session()).token))
check('会话记录宠主', (await session()).user?.role === 'OWNER')
check('会话昵称来自后端', (await session()).user?.nickname === '豆豆妈')

await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(500)
check('刷新后保持登录', page.url().includes('/#/home'))

await page.goto(`${base}/#/sitter`, { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
check('宠主无法直接进护理师端', page.url().includes('/#/home'))

await page.locator('.sidebar .logout-link').click()
await page.waitForTimeout(500)
check('宠主退出登录', page.url().includes('/#/login'))
await page.locator('.role-line button').click()
await page.waitForTimeout(400)
check('进入护理师独立登录', (await page.locator('input[name="account"]').inputValue()) === 'sitter1@pawsit.cn')
await page.locator('.auth-submit').click()
await page.waitForTimeout(1200)
check('护理师登录进入工作台', page.url().includes('/#/sitter'))
check('会话记录护理师', (await session()).user?.role === 'PROVIDER')
check('侧栏显示护理师真名', (await page.locator('.sitter-sidebar .identity-main strong').innerText()).includes('林慧'))

await page.goto(`${base}/#/home`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
check('护理师无法进宠主首页', page.url().includes('/#/sitter'))

await page.locator('.sitter-sidebar .logout-link').click()
await page.waitForTimeout(500)
check('护理师退出回登录页', page.url().includes('/#/login'))
await page.locator('.auth-submit').click()
await page.waitForTimeout(1200)
check('切回宠主端', page.url().includes('/#/home'))

await page.locator('.sidebar .logout-link').click()
await page.waitForTimeout(500)
check('宠主退出回登录页', page.url().includes('/#/login'))
check('退出清除令牌', !(await session()).token)

await page.locator('.auth-tabs button', { hasText: '注册' }).click()
await page.waitForTimeout(250)
check('注册展示昵称字段', (await page.locator('input[name="name"]').count()) === 1)
check('注册展示验证码字段', (await page.locator('input[name="code"]').count()) === 1)
check('注册隐藏第三方登录', (await page.locator('.social-row').count()) === 0)
const phone = `137${String(Date.now()).slice(-8)}`
await page.locator('input[name="account"]').fill(phone)
await page.locator('.code-btn').click()
await page.waitForTimeout(700)
check('获取验证码提示', (await page.locator('.el-message').count()) >= 1)
check('验证码倒计时', (await page.locator('.code-btn').innerText()).includes('s 后重发'))
check('验证码自动填入', /^\d{6}$/.test(await page.locator('input[name="code"]').inputValue()))
await page.locator('input[name="name"]').fill('阿伟')
await page.locator('input[name="password"]').fill('654321')
await page.locator('.auth-submit').click()
await page.waitForTimeout(1400)
check('注册后进入首页', page.url().includes('/#/home'))
check('注册昵称写入会话', (await session()).user?.nickname === '阿伟')

await page.locator('.sidebar .logout-link').click()
await page.waitForTimeout(400)
await page.goto(`${base}/#/pets`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)
check(
  '深链接跳登录并记录目标',
  page.url().includes('/#/login') && page.url().includes('redirect=') && page.url().includes('pets'),
)
await page.locator('.auth-submit').click()
await page.waitForTimeout(1200)
check('登录后回到目标页', page.url().includes('/#/pets'))

await page.locator('.sidebar .logout-link').click()
await page.waitForTimeout(400)
await page.locator('.social', { hasText: '微信登录' }).click()
await page.waitForTimeout(1200)
check('微信登录进入首页', page.url().includes('/#/home'))
check('第三方登录写入会话', (await session()).user?.role === 'OWNER')

check('无控制台错误', errors.length === 0)

console.log('PASS', pass.length, pass.join(' | '))
if (fail.length) console.log('FAIL', fail.length, fail.join(' | '))
if (errors.length) console.log(errors.slice(0, 10).join('\n'))
await browser.close()
process.exit(fail.length ? 1 : 0)