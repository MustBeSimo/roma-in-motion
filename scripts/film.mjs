import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
const preview = process.argv.includes('--test')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 })
page.on('pageerror', (e) => {
  console.log(e)
  process.exitCode = 1
})
await page.goto((process.env.URL || 'http://127.0.0.1:41783') + '/?capture')
await page.waitForFunction(() => window.renderAt !== undefined)
await page.evaluate(() => document.fonts.ready)
await page.waitForFunction(() => window.roma.motion.data !== undefined, null, { timeout: 18000 })
mkdirSync('renders', { recursive: true })
const fps = 30
const enc = preview
  ? null
  : spawn(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        '-framerate',
        String(fps),
        '-i',
        'pipe:0',
        '-vf',
        'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
        '-c:v',
        'libx264',
        '-threads',
        '6',
        '-preset',
        'fast',
        '-crf',
        '16',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-movflags',
        '+faststart',
        '-metadata',
        'title=Roma in Motion · A day at the Colosseum',
        '-metadata',
        'artist=Simone Leonelli',
        '-metadata',
        'comment=Map data © OpenStreetMap contributors, ODbL. Transit by Roma Servizi per la Mobilità.',
        'renders/Rome.mp4',
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    )
let frame = 0
for (let t = 0; t < 28 * fps; t += preview ? 2 * fps : 1) {
  const s = t / fps
  await page.evaluate(([t, dt]) => window.renderAt(t, dt), [s, preview ? 2 : 1 / fps])
  let jpg = await page.screenshot({
    type: 'jpeg',
    quality: 97,
    ...(preview ? { path: 'renders/story' + frame++ + '.jpg' } : {}),
  })
  if (enc && !enc.stdin.write(jpg)) await once(enc.stdin, 'drain')
  if (t % (fps * 2) === 0)
    console.log(s, new Date().toISOString(), await page.evaluate(() => roma.weather))
}
if (enc) {
  enc.stdin.end()
  const [code] = await once(enc, 'close')
  if (code) throw Error('ffmpeg failed')
}
await browser.close()
