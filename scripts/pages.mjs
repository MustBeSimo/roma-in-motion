/** Pack the compiled scene into a single HTML file, including the licensed map extract. */
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
const read = (path) => readFileSync(path, 'utf8')
const url = (path, mime) => 'data:' + mime + ';base64,' + readFileSync(path).toString('base64')
const embedded = read('dist/roma.json').replaceAll('<', '\\u003c')
const credits = readdirSync('licenses')
  .sort()
  .map((f) => f + '\n' + read('licenses/' + f))
  .join('\n\n')
const html = read('dist/index.html')
  .replace(/<script type="module"[^>]*src="\/?([^"]+)"><\/script>/, (_, file) => {
    let js = read('dist/' + file).replace(/<\/script/gi, '<\\/script')
    return (
      '<script type="application/json" id="snapshot">' +
      embedded +
      '</script>\n<script type="module">' +
      js +
      '</script>'
    )
  })
  .replace(/<link rel="stylesheet"[^>]*href="\/?([^"]+)"[^>]*>/, (_, file) => {
    const css = read('dist/' + file).replace(
      /url\(\/?assets\/([^)]+)\)/g,
      (_, asset) => 'url(' + url('dist/assets/' + asset, 'font/' + asset.split('.').at(-1)) + ')',
    )
    return '<style>' + css + '</style>'
  })
  .replaceAll('/roma.svg', url('public/roma.svg', 'image/svg+xml'))
  .replace(
    '</body>',
    () =>
      '<template id="third-party-licenses">' +
      credits.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</template></body>',
  )
if (!html.includes('id="snapshot"') || /(?:src|href)="\/assets/.test(html))
  throw Error('Incomplete bundle')
mkdirSync('docs', { recursive: true })
writeFileSync('docs/.nojekyll', '')
writeFileSync('docs/index.html', html)
console.log('Standalone viewer:', Buffer.byteLength(html), 'bytes')
