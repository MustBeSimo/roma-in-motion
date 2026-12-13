import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium, webkit } from 'playwright'

const url = process.argv[2] || new URL('../docs/index.html', import.meta.url).href
const useWebKit = process.env.WEBKIT === '1'
const browser = useWebKit
  ? await webkit.launch({ executablePath: process.env.WEBKIT_PATH })
  : await chromium.launch({
      channel: 'chrome',
      args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
    })
mkdirSync('renders', { recursive: true })
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
})
page.setDefaultTimeout(12000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 200))
})
const wait = (fn) => page.waitForFunction(fn)
const stable = () => wait(() => !roma.map.active)
const tap = (selector) => page.locator(selector).tap()
const state = () => page.evaluate(() => roma.map.state)
const shot = (name) =>
  page.screenshot({
    path: 'renders/' + (useWebKit ? 'WebKit' : 'Chrome') + '-' + name + '.jpg',
    quality: 93,
  })
// Send native touch events through Chromium's input pipeline, including two contacts.
const session = useWebKit ? null : await page.context().newCDPSession(page)
async function swipe(from, to) {
  const input = (type, points) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    })
  await input('touchStart', from)
  for (let i = 1; i <= 8; i++) {
    const points = from.map((p, j) => p.map((x, k) => x + ((to[j][k] - x) * i) / 8))
    await input('touchMove', points)
  }
  if (to.length === 2) {
    // Release one finger first. The trailing contact must not start an orbit or select a building.
    await input('touchEnd', [to[0]])
    await input('touchMove', [[to[0][0] + 15, to[0][1] + 10]])
  }
  await input('touchEnd', [])
  await stable()
}
async function checkSize(width, height) {
  await page.setViewportSize({ width, height })
  await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height])
  await stable()
  const issues = await page.evaluate(() => {
    const controls = document.querySelectorAll(
      '#tools button,#about,#gesture button,#clock button,#hours,#controls button,#feed',
    )
    const issues = []
    for (const el of controls) {
      const r = el.getBoundingClientRect()
      const id = el.id || el.title
      if (
        r.left < 0 ||
        r.top < 0 ||
        r.right > innerWidth + 0.5 ||
        r.bottom > innerHeight + 0.5 ||
        r.width < 44 ||
        r.height < 44
      )
        issues.push([id, r.toJSON()])
      if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
        issues.push(id + ' blocked')
    }
    if (
      document.querySelector('#now').getBoundingClientRect().left <
      document.querySelector('#play').getBoundingClientRect().right
    )
      issues.push('clock overlaps play')
    return issues
  })
  assert.deepEqual(issues, [], width + 'x' + height + ' ' + JSON.stringify(issues))
}
try {
  await page.goto(url)
  await wait(() => window.roma?.frames > 12 && !document.querySelector('#loading'))
  const info = await page.evaluate(() => {
    const m = roma.r.world.children.filter((x) => x.geometry)
    const tris = m.reduce(
      (s, x) =>
        s + ((x.geometry.index?.count ?? x.geometry.attributes.position.count) * (x.count ?? 1)) / 3,
      0,
    )
    const { width, height } = roma.r.gl.domElement
    return { tris, width, height, buildings: roma.data.buildings.length, trees: roma.data.trees.length }
  })
  console.log(useWebKit ? 'WebKit' : 'Chrome', info)
  assert.ok(info.tris < 850000 && info.width * info.height <= 900000)
  assert.equal(info.buildings, 1259)
  assert.equal(info.trees, 1917)
  await checkSize(390, 844)
  await shot('mobile')
  await tap('.hero')
  assert.match(await page.innerText('#card'), /48.5 m/)
  await tap('#card summary')
  assert.match(await page.innerText('#card'), /travertine/)
  assert.ok(await page.isVisible('#card .sources'))
  await tap('#card .close')
  await tap('#guide')
  await page.fill('#lookup', 'Arco di Tito')
  await tap('.places .row:not([hidden])')
  await stable()
  assert.match(await page.innerText('#card'), /Arch of Titus/)
  await tap('#focus')
  await tap('#reset')
  await stable()
  await page.touchscreen.tap(192, 380)
  assert.match(await page.innerText('#card'), /Colosseum/)
  await page.touchscreen.tap(50, 210)
  assert.ok(await page.isHidden('#card'))
  const track = await page.locator('#hours').boundingBox()
  await page.touchscreen.tap(track.x + track.width * 0.24, track.y + track.height / 2)
  await wait(() => roma.state.hour < 12)
  if (!useWebKit) {
    const initial = await state()
    await swipe([[96, 400]], [[189, 426]])
    const rotated = await state()
    assert.ok(Math.abs(initial.a - rotated.a) > 0.35)
    await tap('#pan')
    await swipe([[105, 412]], [[211, 408]])
    const moved = await state()
    assert.ok(Math.hypot(moved.x - rotated.x, moved.z - rotated.z) > 40 && moved.a === rotated.a)
    await tap('#rotate')
    await swipe(
      [
        [135, 388],
        [245, 388],
      ],
      [
        [72, 388],
        [308, 388],
      ],
    )
    const zoomed = await state()
    assert.ok(zoomed.r < moved.r * 0.65 && zoomed.a === moved.a)
    await swipe(
      [
        [100, 376],
        [240, 376],
      ],
      [
        [155, 392],
        [295, 392],
      ],
    )
    const panned = await state()
    assert.ok(Math.hypot(panned.x - zoomed.x, panned.z - zoomed.z) > 10)
    await tap('#reset')
    await stable()
    const box = await page.locator('#hours').boundingBox()
    const y = box.y + box.height / 2
    await tap('#play')
    await swipe([[box.x + box.width * 0.7, y]], [[box.x + box.width * 0.17, y]])
    assert.ok(await page.evaluate(() => !roma.state.playing && roma.state.hour < 9))
  }
  for (const h of [5.5, 12, 19.5, 23]) {
    await tap('[data-h="' + h + '"]')
    await page.waitForFunction((h) => roma.state.hour === h, h)
  }
  await tap('#storm')
  await wait(() => roma.weather.strikes > 0)
  await tap('#storm')
  await tap('#layers')
  await page.getByText('Underground metro').tap()
  await stable()
  assert.ok(await page.evaluate(() => roma.state.metro))
  await tap('#surface')
  await stable()
  await tap('#views')
  await page.getByText('Inside the arena').tap()
  await stable()
  assert.equal((await state()).r, 64)
  await tap('#reset')
  await stable()
  await tap('[data-h="12"]')
  for (const [w, h] of [
    [320, 568],
    [375, 667],
    [430, 932],
    [768, 1024],
    [568, 320],
    [844, 390],
  ])
    await checkSize(w, h)
  await shot('landscape')
  await tap('#views')
  await page.getByText('Play flythrough').tap()
  await wait(() => roma.state.hour < 8)
  await tap('#stop')
  await stable()
  assert.equal(await page.isVisible('#stop'), false)
  assert.deepEqual(errors, [])
  console.log('Touch controls, camera, layers, time, storm, tour and layout passed')
} finally {
  await browser.close()
}
