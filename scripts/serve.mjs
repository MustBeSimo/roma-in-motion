import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { trafficAPI } from './traffic.mjs'

const dir = new URL('../dist/', import.meta.url)
const paths = new Map()
for (const file of readdirSync(dir, { recursive: true })) {
  const type = {
    html: 'text/html; charset=utf-8',
    css: 'text/css',
    js: 'text/javascript',
    json: 'application/json',
    svg: 'image/svg+xml',
    woff2: 'font/woff2',
    woff: 'font/woff',
  }[file.split('.').at(-1)]
  if (type) paths.set('/' + file, { type, content: readFileSync(new URL(file, dir)) })
}
const port = Number(process.env.ROMA_PORT || 41783),
  host = '127.0.0.1'
const url = 'http://' + host + ':' + port + '/'
const server = createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  if (req.headers.host !== host + ':' + port && req.headers.host !== 'localhost:' + port) {
    res.writeHead(403)
    res.end()
    return
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405)
    res.end()
    return
  }
  trafficAPI(req, res, () => {
    const path = req.url.split('?')[0]
    if (path === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.end('roma-1km')
      return
    }
    const file = paths.get(path === '/' ? '/index.html' : path)
    if (!file) {
      res.writeHead(404)
      res.end()
      return
    }
    res.writeHead(200, {
      'Content-Type': file.type,
      'Content-Length': file.content.length,
      'Cache-Control': 'no-cache',
    })
    res.end(file.content)
  })
})
function openMap() {
  console.log('Rome is ready at ' + url)
  if (process.argv.includes('--open')) execFile('/usr/bin/open', [url])
}
server.on('error', async (err) => {
  if (err.code === 'EADDRINUSE') {
    let running = await fetch(url + 'api/health', { signal: AbortSignal.timeout(1500) })
      .then((r) => r.text())
      .catch(() => '')
    if (running === 'roma-1km') {
      openMap()
      return
    }
  }
  console.error(err)
  process.exitCode = 1
})
server.listen(port, host, () => {
  openMap()
  console.log('Press Control-C in this window to stop the map.')
})
