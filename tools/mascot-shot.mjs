import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--mute-audio'],
})
const context = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 3,
})
const page = await context.newPage()
await page.goto('http://localhost:5180/#/home', { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)

const mascot = page.locator('.mascot')
await mascot.screenshot({ path: '.shots/mascot-el.png' })

await page.evaluate(() => {
  const img = document.querySelector('.mascot-cat')
  img.style.filter = 'none'
})
await page.waitForTimeout(300)
await mascot.screenshot({ path: '.shots/mascot-el-no-shadow.png' })
await browser.close()
console.log('done')