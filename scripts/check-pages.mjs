import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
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
  await page.click('#card summary')
  assert.match(await page.innerText('#card'), /14 corridors/)
  assert.match(await page.innerText('#card'), /Roman travertine/)
  await page.click('#card summary')
  await page.click('[data-view="Outer arcades"]')
  await page.waitForFunction(() => !roma.map.active)
  await page.screenshot({ path: 'renders/Arcades.jpg', quality: 94 })
  const { places, features } = JSON.parse(readFileSync('src/heritage.json', 'utf8'))
  // Check every directory entry and its OSM-to-Wikidata join without navigating away.
  const records = await page.evaluate(() => {
    const items = []
    const guide = document.querySelector('#guide')
    guide.click()
    const count = document.querySelectorAll('.places button').length
    for (let i = 0; i < count; i++) {
      document.querySelectorAll('.places button')[i].click()
      const card = document.querySelector('#card')
      items.push({
        osm: card.querySelector('.focus a').href.split('openstreetmap.org/')[1],
        entity: card.querySelector('.sources a').href.split('/').pop(),
        sources: [...card.querySelectorAll('.sources a')].map((a) => a.href),
      })
      if (i < count - 1) guide.click()
    }
    return items
  })
  assert.deepEqual(new Set(records.map((r) => r.entity)), new Set(Object.keys(places)))
  for (const record of records) {
    assert.equal(features[record.osm], record.entity)
    assert.ok(record.sources.every((href) => href.startsWith('https://') && !href.includes('undefined')))
  }
  console.log('Verified guide records', records.length)
  await page.click('#guide')
  await page.fill('#lookup', 'no-such-place')
  assert.match(await page.innerText('#results'), /no matches/i)
  await page.fill('#lookup', 'Colosseo')
  await page.press('#lookup', 'Enter')
  await page.click('[data-view="Hypogeum"]')
  await page.waitForFunction(() => !roma.map.active)
  await page.screenshot({ path: 'renders/Hypogeum.jpg', quality: 94 })
  await page.click('#reset')
  await page.waitForFunction(() => !roma.map.active)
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
