import { V, clamp, tau, ridge, mix, dist } from './model'
import { Vector2 } from 'three'

export const presets = [
  ['Colosseum', 'Landmark', -2.61, 0.58, 425, 0, 0, 12],
  ['Inside the arena', 'Scan', 1.18, 0.18, 64, 0, 0, 21],
  ['Arch of Constantine', 'Columns3', 0.13, 0.36, 115, -137, 50, 9],
  ['Roman Forum', 'Castle', 0.79, 0.86, 452, -246, -85, 10],
  ['Overhead', 'Map', 0, 1.554, 1050, 0, 0, 0],
  ['Full district · 1 km²', 'Layers', -0.37, 1.14, 2540, -20, 54, 0],
]

export function navigator3d(el, camera, onTap, onMove) {
  const fit = () => Math.max(1, (1.04 * innerHeight) / innerWidth)
  const point = ([, , a, h, r, x, z, y]) => ({
    a,
    h,
    r: r === 64 ? r : r * fit(),
    x,
    z,
    y: y + ridge(x, z),
  })
  let now = point(presets[0]),
    target = { ...now },
    flight,
    orbit = false,
    dragged = false,
    autoFit = true
  const aim = V(0, 0, 0),
    pointers = new Map()
  const limit = (p) => ({
    ...p,
    r: clamp(p.r, 43, Math.max(2600, fit() * 2600)),
    x: clamp(p.x, -494, 494),
    z: clamp(p.z, -494, 494),
    h: clamp(p.h, 0.17, 1.565),
  })
  function cancel() {
    if (flight) target = { ...now }
    orbit = false
    flight = null
    autoFit = false
    onMove()
  }
  function fly(to, seconds = 1.4, spin = false) {
    cancel()
    const delta = to.a - now.a
    target = limit({ ...to, a: now.a + Math.atan2(Math.sin(delta), Math.cos(delta)) })
    flight = { start: now, elapsed: 0, seconds }
    orbit = spin
  }
  function preset(i) {
    fly(point(presets[i]), i === 0 ? 1.35 : 1.85)
    autoFit = i === 0
  }
  function focus(x, z, y, range = 137) {
    fly({ ...now, x, z, y: ridge(x, z) + y, h: 0.53, r: range * fit() })
  }
  function tick(dt) {
    if (orbit && !flight) target.a += dt * 0.104
    let f = 1 - Math.exp(-dt * 12),
      a = now
    if (flight) {
      flight.elapsed += dt
      const t = clamp(flight.elapsed / flight.seconds)
      f = t * t * t * (10 + t * (-15 + 6 * t))
      a = flight.start
      if (t === 1) flight = null
    }
    now = Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], target[k], f)]))
    // Lift transitions across the perimeter wall before descending into the arena.
    const overWall = flight
      ? 44 * Math.sin(f * Math.PI) * clamp((200 - Math.min(a.r, target.r)) / 105)
      : 0
    aim.set(now.x, now.y, now.z)
    camera.position.setFromSphericalCoords(now.r, Math.PI / 2 - now.h, now.a).add(aim)
    camera.position.y += overWall
    if (camera.position.y < ridge(camera.position.x, camera.position.z) + 5)
      camera.position.y = ridge(camera.position.x, camera.position.z) + 5
    camera.lookAt(aim)
    camera.updateMatrixWorld()
  }
  function zoom(v) {
    cancel()
    target = limit({ ...target, r: target.r * v })
  }
  function pan(dx, dy) {
    let k = (target.r * 0.59) / innerHeight,
      theta = target.a
    const a = dx * k,
      b = (dy * k) / Math.max(0.38, Math.sin(target.h))
    target = limit({
      ...target,
      x: target.x - a * Math.cos(theta) - b * Math.sin(theta),
      z: target.z + a * Math.sin(theta) - b * Math.cos(theta),
    })
    target.y = ridge(target.x, target.z) + clamp(target.r * 0.023, 1, 12)
  }
  el.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 0.031 : 0.0012), -0.45, 0.45)))
  }
  el.oncontextmenu = (e) => e.preventDefault()
  el.onpointerdown = (e) => {
    cancel()
    el.setPointerCapture(e.pointerId)
    const p = [e.clientX, e.clientY]
    pointers.set(e.pointerId, { p, start: p })
    dragged = pointers.size > 1
  }
  el.onpointermove = (e) => {
    const prev = pointers.get(e.pointerId)
    if (!prev) return
    const p = [e.clientX, e.clientY],
      dx = p[0] - prev.p[0],
      dy = p[1] - prev.p[1]
    if (dist(p, prev.start) > 4) dragged = true
    if (pointers.size === 2) {
      let q = [...pointers.values()].find((k) => k !== prev)
      if (q) {
        zoom(dist(prev.p, q.p) / Math.max(dist(p, q.p), 0.1))
        pan(dx * 0.5, dy * 0.5)
      }
    } else if (e.buttons === 2 || e.shiftKey || e.buttons === 4) pan(dx, dy)
    else if (dragged) target = limit({ ...target, a: target.a - dx * 0.0056, h: target.h + dy * 0.004 })
    prev.p = p
  }
  el.onpointercancel = (e) => pointers.delete(e.pointerId)
  el.onpointerup = (e) => {
    if (!dragged && e.button === 0)
      onTap(new Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2))
    pointers.delete(e.pointerId)
  }
  window.addEventListener('resize', () => {
    if (autoFit) preset(0)
  })
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return
    if (e.key === '+' || e.key === '=') zoom(0.8)
    if (e.key === '-') zoom(1.25)
    if (e.key === 'Home') preset(0)
    if (e.key.startsWith('Arrow')) {
      cancel()
      pan({ ArrowLeft: 66, ArrowRight: -66 }[e.key] || 0, { ArrowUp: 66, ArrowDown: -66 }[e.key] || 0)
    }
  })
  return {
    get state() {
      return now
    },
    get orbit() {
      return orbit
    },
    get moving() {
      return !!flight
    },
    aim,
    tick,
    focus,
    preset,
    zoom,
    fly,
    cancel,
    north: () => fly({ ...now, a: 0 }, 1.3),
    metro: () => fly({ a: -0.44, h: 1.05, r: 891 * fit(), x: -37, z: 0, y: 0 }, 1.8),
    spin: () => fly({ ...point(presets[0]), a: now.a }, 1.6, true),
    place(p) {
      now = target = p
      flight = null
      orbit = false
      tick(0)
    },
  }
}
