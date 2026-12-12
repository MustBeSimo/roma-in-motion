import { getNotices } from '../src/notices.js'
import protobuf from 'protobufjs'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
const Message = protobuf
  .loadSync(fileURLToPath(new URL('./gtfs-realtime.proto', import.meta.url)))
  .lookupType('transit_realtime.FeedMessage')
const roads = new Set(
  JSON.parse(readFileSync(new URL('../public/roma.json', import.meta.url)))
    .roads.map((r) => r.name)
    .filter(Boolean),
)
async function positions() {
  const r = await fetch(
    'https://romamobilita.it/wp-content/uploads/shared/rome_rtgtfs_vehicle_positions_feed.pb',
    { signal: AbortSignal.timeout(12000) },
  )
  if (!r.ok) throw Error('RSM HTTP ' + r.status)
  const feed = Message.decode(new Uint8Array(await r.arrayBuffer()))
  const at = Number(feed.header.timestamp),
    vehicles = []
  for (const { vehicle: v } of feed.entity) {
    if (!v?.position || !v.trip?.routeId) continue
    const x = (v.position.longitude - 12.49232) * 82988,
      z = (41.89021 - v.position.latitude) * 111071
    const seen = Number(v.timestamp) || at
    if (Math.abs(x) <= 500 && Math.abs(z) <= 500 && Math.abs(Date.now() / 1000 - seen) < 240)
      vehicles.push({
        id: v.vehicle?.id || v.trip.tripId,
        route: v.trip.routeId,
        x,
        z,
        seen,
        odometer: v.position.odometer || null,
      })
  }
  return { at, vehicles }
}
function cached(fn, life) {
  let value,
    expires = 0,
    pending
  return async () => {
    if (Date.now() < expires) return value
    if (!pending)
      pending = fn()
        .then((payload) => {
          value = payload
          expires = Date.now() + life
          return value
        })
        .finally(() => (pending = null))
    return pending
  }
}
export const endpoints = {
  '/api/traffic': cached(positions, 45000),
  '/api/notices': cached(() => getNotices(roads), 300000),
}
export async function trafficAPI(req, res, next) {
  const path = req.url.split('?')[0]
  if (!Object.hasOwn(endpoints, path)) return next()
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  try {
    res.end(JSON.stringify(await endpoints[path]()))
  } catch (err) {
    console.error(err.message)
    res.statusCode = 503
    res.end('{"unavailable":true}')
  }
}
