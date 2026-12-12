import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const url = process.argv[2] || new URL('../docs/index.html', import.meta.url).href
mkdirSync('renders', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1500, height: 960 } })
const issues = []
page.on('pageerror', (e) => {
  console.error(e)
  issues.push(String(e))
})
page.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 200))
})
page.on('request', (req) => {
  if (!req.url().startsWith('data:')) console.log(req.url().slice(0, 160))
})
try {
  const loaded = await page.goto(url)
  if (loaded) assert.ok(loaded.ok())
  await page.waitForFunction(() => window.roma?.frames > 18, undefined, { timeout: 12000 })
  await page.waitForTimeout(600)
  assert.equal(await page.locator('[name="author"]').getAttribute('content'), 'Simone Leonelli')
  assert.equal(await page.locator('.credit').isVisible(), true)
  assert.equal(await page.evaluate(() => roma.data.extent), 1000)
  await page.click('.hero')
  assert.match(await page.locator('#card').innerText(), /48.5 m/)
  await page.click('#card .close')
  await page
    .waitForFunction(() => document.querySelector('#feed').classList.contains('live'), undefined, {
      timeout: 16000,
    })
    .catch(() => {})
  console.log(await page.locator('#status').innerText())
  await page.screenshot({ path: 'renders/Web.jpg', quality: 94 })
  await page.click('#feed')
  console.log(await page.locator('#panel').innerText())
  await page.click('#panel .close')
  await page.click('#layers')
  await page.getByText('Underground metro').click()
  await page.waitForFunction(() => roma.state.metro && !roma.map.moving)
  await page.screenshot({ path: 'renders/Web-Metro.jpg', quality: 90 })
  await page.click('#surface')
  await page.click('#storm')
  await page.waitForFunction(() => roma.weather.strikes > 0)
  await page.click('#storm')
  await page.click('[data-h="23"]')
  await page.waitForFunction(() => roma.state.hour === 23)
  await page.click('#views')
  await page.getByText('Play flythrough').click()
  await page.waitForFunction(() => roma.state.hour < 8)
  await page.click('#stop')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('#reset')
  await page.waitForFunction(() => !roma.map.moving)
  await page.screenshot({ path: 'renders/Web-Mobile.jpg', quality: 93 })
  assert.equal(issues.length, 0)
  console.log('Pages checks passed', await page.title())
} finally {
  await browser.close()
}
