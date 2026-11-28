import { chromium } from 'playwright-core'
import fs from 'node:fs/promises'

const url = process.argv[2] || 'http://localhost:5180/#/home'
const outDir = process.argv[3] || '.shots'
const width = Number(process.argv[4] || 1600)
const height = Number(process.argv[5] || 1000)

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--hide-scrollbars', '--mute-audio'],
})
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
const page = await context.newPage()
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))

await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)

const name = process.argv[6] || `home-${width}`
await fs.mkdir(outDir, { recursive: true })
await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true })
console.log('saved', `${outDir}/${name}.png`)
console.log('console errors:', errors.length)
if (errors.length) console.log(errors.slice(0, 10).join('\n'))
await browser.close()