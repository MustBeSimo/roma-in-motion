import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
mkdirSync('renders', { recursive: true })
const log = { start: new Date().toISOString(), samples: {}, issues: [] }
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1500, height: 960 } })
page.setDefaultTimeout(10000)
page.on('pageerror', (e) => log.issues.push(String(e)))
page.on('console', (m) => {
  if (m.type() === 'error') log.issues.push(m.text().slice(0, 300))
})
const wait = (ms) => page.waitForTimeout(ms)
const click = (sel) => page.click(sel)
const text = (s) => page.locator(s).innerText()
const ready = async () => {
  await page.waitForFunction(() => window.roma?.frames > 10)
  await page.waitForFunction(() => !document.getElementById('loading'))
}
const shot = async (n) => page.screenshot({ path: 'renders/' + n + '.jpg', quality: 94 })
const menu = async (name, item) => {
  await click('#' + name)
  await page.locator('#panel .row').filter({ hasText: item }).click()
}
const stable = () => page.waitForFunction(() => !roma.map.moving)
const info = () =>
  page.evaluate(() => ({
    at: roma.motion.data?.at,
    revision: roma.motion.revision,
    routes: roma.motion.data?.vehicles.map((b) => [
      b.route,
      b.seen,
      Math.round(b.x),
      Math.round(b.z),
      b.kmh,
    ]),
  }))
try {
  await page.goto(process.env.URL || 'http://127.0.0.1:41783/')
  await ready()
  await page.waitForFunction(() => roma.motion.data?.at, null, { timeout: 20000 })
  log.samples.first = await info()
  console.log('traffic', log.samples.first)
  assert.ok(Date.now() / 1000 - log.samples.first.at < 211)
  await shot('Rome')
  log.geometry = await page.evaluate(() => {
    const d = roma.data,
      v = roma.r.world.children
    return [
      d.extent,
      d.buildings.length,
      d.trees.length,
      d.metro.map((t) => t[0]),
      d.landmarks.map((f) => f.year),
      v.map((m) => m.geometry.attributes.position.count),
    ]
  })
  assert.equal(log.geometry[0], 1000)
  assert.deepEqual(new Set(log.geometry[3]), new Set(['B', 'C']))
  assert.ok(log.geometry[1] > 1200 && log.geometry[2] > 1800)
  await page.mouse.click(750, 485)
  let card = await text('#card')
  console.log(card)
  for (let v of ['48.5 m', 'Floors', '4', '80 AD']) assert.ok(card.includes(v))
  assert.ok((await page.getAttribute('#card a', 'href')).endsWith('relation/1834818'))
  await shot('Landmark')
  await click('#card .close')
  await page.locator('.marker').filter({ hasText: 'Arch of Constantine' }).click()
  assert.match(await text('#card'), /315 AD/)
  await click('#focus')
  await stable()
  await click('#card .close')
  await shot('Arch')
  await click('#reset')
  await stable()
  await page.mouse.click(90, 801)
  assert.match(await text('#card'), /Height/)
  await click('#card .close')
  await click('#play')
  await wait(375)
  assert.ok(await page.evaluate(() => roma.state.hour > 18.3))
  await click('#play')
  for (const [h, k] of [
    [5.5, 'Dawn'],
    [12, 'Noon'],
    [19.5, 'Dusk'],
    [23, 'Night'],
  ]) {
    await click('[data-h="' + h + '"]')
    await wait(1250)
    assert.equal((await text('#phase')).toLowerCase(), k.toLowerCase())
    await shot(k)
  }
  await click('#storm')
  await page.waitForFunction(() => roma.weather.strength > 0.5)
  await shot('Lightning')
  await wait(500)
  await shot('Storm')
  assert.ok(await page.evaluate(() => roma.weather.strikes > 0 && roma.weather.amount === 1))
  await click('#storm')
  await page.locator('#hours').fill('1075')
  await wait(900)
  assert.equal(await text('#time'), '17:55')
  await menu('layers', 'Underground metro')
  await stable()
  assert.ok(await page.evaluate(() => roma.state.metro && roma.metro.layer.children.length > 32))
  await shot('Metro')
  await click('#surface')
  await stable()
  for (let [key, item] of [
    ['labels', 'Landmarks'],
    ['traffic', 'Live traffic'],
    ['cars', 'Street animation'],
  ]) {
    await menu('layers', item)
    assert.equal(await page.evaluate((k) => roma.state[k], key), false)
    await page.locator('#panel .row').filter({ hasText: item }).click()
    await click('#panel .close')
  }
  for (let v of ['Inside the arena', 'Roman Forum', 'Overhead', 'Full district', 'Colosseum']) {
    const before = await page.evaluate(() => roma.map.state.r)
    await menu('views', v)
    await wait(390)
    const during = await page.evaluate(() => roma.map.state.r)
    await stable()
    const to = await page.evaluate(() => roma.map.state.r)
    assert.ok(during > Math.min(before, to) && during < Math.max(before, to))
    log.samples[v] = [before, during, to]
    await shot(v.replaceAll(' ', '-'))
  }
  await menu('views', 'Cinematic orbit')
  await stable()
  const angle = await page.evaluate(() => roma.map.state.a)
  await wait(380)
  assert.ok((await page.evaluate(() => roma.map.state.a)) > angle)
  await click('#stop')
  await click('#north')
  await stable()
  assert.ok(await page.evaluate(() => Math.abs(Math.sin(roma.map.state.a)) < 0.01))
  await click('#reset')
  await stable()
  await click('#plus')
  await wait(420)
  assert.ok(await page.evaluate(() => roma.map.state.r < 342))
  await click('#minus')
  await wait(420)
  await page.mouse.move(750, 525)
  await page.mouse.down()
  await page.mouse.move(832, 500, { steps: 5 })
  await page.mouse.up()
  await wait(300)
  assert.ok(await page.evaluate(() => Math.abs(roma.map.state.a + 2.61) > 0.2))
  await click('#feed')
  log.news = await text('#panel')
  assert.match(log.news, /Local road notices/)
  await shot('Traffic')
  if (log.samples.first.routes.length) {
    await page.locator('#panel .row').first().click()
    await stable()
    assert.ok(await page.evaluate(() => Math.abs(roma.map.state.r - 140) < 1))
  } else await click('#feed')
  await menu('views', 'Play flythrough')
  await wait(4800)
  assert.ok(await page.isVisible('#card'))
  await wait(6150)
  assert.ok(await page.evaluate(() => roma.state.metro))
  await wait(5800)
  assert.ok(await page.evaluate(() => roma.state.storm && roma.weather.strikes > 1))
  await wait(12000)
  assert.ok(
    await page.evaluate(
      () => !roma.state.storm && !roma.state.metro && !roma.state.playing && roma.state.hour > 22.7,
    ),
  )
  await page.waitForFunction((at) => roma.motion.data?.at > at, log.samples.first.at, {
    timeout: 135000,
  })
  log.samples.second = await info()
  console.log('traffic refresh', log.samples.second)
  assert.ok(log.samples.second.at > log.samples.first.at)
  await page.setViewportSize({ width: 390, height: 844 })
  await click('#reset')
  await stable()
  await page.locator('#hours').fill('1095')
  await wait(280)
  await shot('Mobile')
  for (const sel of ['#tools', '#clock', '.brand', '#feed', '#controls']) {
    const box = await page.locator(sel).boundingBox()
    assert.ok(box.x >= 0 && box.y >= 0 && box.width + box.x <= 391 && box.height + box.y <= 845)
  }
  await click('.marker.hero')
  assert.match(await text('#card'), /48.5 m/)
  await click('#card .close')
  await menu('layers', 'Underground metro')
  await stable()
  await shot('Mobile-Metro')
  assert.equal(log.issues.length, 0)
  log.passed = true
} finally {
  log.end = new Date().toISOString()
  console.log(log.passed, log.issues)
  writeFileSync('renders/verification.json', JSON.stringify(log, null, 2))
  await browser.close()
}
