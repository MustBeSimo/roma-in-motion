import * as T from 'three'
import { Batch, V, dist, clamp, ridge, pick, rnd, finish, local, night, mix, tau } from './model'
import { glow } from './renderer'
function route(p) {
  let length = 0,
    segments = []
  for (let i = 1; i < p.length; i++) {
    const [x, z] = p[i - 1],
      [u, v] = p[i],
      l = dist(p[i - 1], p[i])
    if (l < 0.01) continue
    const a = Math.atan2(v - z, u - x)
    segments.push({ start: length, l, a, x, z, dx: Math.cos(a), dz: Math.sin(a) })
    length += l
  }
  function at(k, lane = 0) {
    let s = segments.find((r) => k <= r.start + r.l) || segments.at(-1)
    const f = clamp(k - s.start, 0, s.l)
    return [s.x + s.dx * f - s.dz * lane, s.z + s.dz * f + s.dx * lane, s.a]
  }
  return { segments, length, at }
}

export function transit(d, scene, onUpdate) {
  const fleet = new T.Group(),
    live = new T.Group()
  scene.add(fleet, live)
  let lanes = [],
    streets = [],
    cars = []
  for (let road of d.roads) {
    let r = route(road.p)
    streets.push({ ...road, ...r })
    if (!r.length || !road.drive) continue
    for (let k = 0; k < road.lanes; k++) {
      const backwards = !road.one && k < Math.floor(road.lanes / 2),
        p = backwards ? [...road.p].reverse() : road.p
      lanes.push({
        ...route(p),
        lane: road.w * ((k + 0.5) / road.lanes - 0.5) * (backwards ? -1 : 1),
        from: p[0],
        to: p.at(-1),
        name: road.name,
        id: road.id,
      })
    }
  }
  // Pair lanes one-to-one through junctions so steady traffic cannot accumulate on loops.
  const joins = []
  for (let r of lanes)
    for (let q of lanes)
      if (dist(r.to, q.from) < 0.3 && q.id !== r.id) {
        const score =
          Math.cos(r.segments.at(-1).a - q.segments[0].a) +
          Number(!!r.name && r.name === q.name) -
          Math.abs(q.lane - r.lane) * 0.1
        if (score > -0.45) joins.push({ r, q, score })
      }
  for (let { r, q } of joins.sort((a, b) => b.score - a.score))
    if (!r.next && !q.prev) {
      r.next = q
      q.prev = r
    }
  const chains = []
  for (let root of [...lanes.filter((q) => !q.prev), ...lanes]) {
    if (root.chain) continue
    let r = root,
      total = 0
    const chain = { segments: [], phase: rnd(), speed: 4.5 + rnd() * 4.2, coefficient: 1 }
    while (r && !r.chain) {
      r.chain = chain
      r.start = total
      total += r.length
      chain.segments.push(r)
      r = r.next
    }
    chain.length = total
    if (total < 18) continue
    const count = Math.max(1, Math.round(total / (Math.abs(root.lane) > 1 ? 27 : 41)))
    for (let j = 0; j < count; j++)
      cars.push({
        chain,
        offset: j / count,
        c: pick([
          0x9b2422, 0xf7e9cd, 0x66635f, 0xc6beb0, 0x283849, 0x9babae, 0xe3be50, 0x515762, 0xe8e5de,
          0x2e3839,
        ]),
      })
    chains.push(chain)
  }
  // Use one set of instanced draws for the moving vehicle parts.
  const dummy = new T.Object3D()
  function part(w, h, l, c, x, y, z, lit = false) {
    const mat = lit ? new T.MeshBasicMaterial({ color: c }) : new T.MeshLambertMaterial({ color: c })
    let m = new T.InstancedMesh(new T.BoxGeometry(w, h, l), mat, cars.length)
    m.frustumCulled = false
    fleet.add(m)
    return { m, x, y, z }
  }
  const parts = [
    part(4.17, 0.77, 1.83, 0xffffff, 0, 0.66, 0),
    part(2.54, 0.6, 1.68, 0x2c3539, -0.19, 1.28, 0),
    part(2.3, 0.13, 1.7, 0xffffff, -0.2, 1.62, 0),
    part(3.87, 0.25, 1.63, 0x292327, 0, 0.2, 0),
  ]
  for (let s of [-1, 1]) {
    parts.push(
      part(0.14, 0.18, 0.39, 0xff3821, -2.09, 0.77, s * 0.6, true),
      part(0.14, 0.19, 0.44, 0xffedc0, 2.09, 0.79, s * 0.6, true),
    )
  }
  let head = glow(
    fleet,
    cars.map(() => [0, 0, 0]),
    0xffd083,
    9,
  )
  head.frustumCulled = false
  cars.forEach(({ c }, i) => {
    for (let k of [0, 2]) parts[k].m.setColorAt(i, new T.Color(c))
  })
  function animate(dt) {
    if (!fleet.visible) return
    for (const chain of chains) {
      const road = chain.segments.find((q) => q.traffic != null)
      chain.coefficient = mix(chain.coefficient, road?.traffic ?? 1, clamp(dt))
      chain.phase = (chain.phase + (dt * chain.speed * chain.coefficient) / chain.length) % 1
    }
    cars.forEach(({ chain, offset }, j) => {
      const k = ((chain.phase + offset) % 1) * chain.length
      let r = chain.segments.find((s) => k < s.start + s.length) || chain.segments.at(-1)
      let [x, z, a] = r.at(k - r.start, r.lane)
      const before = r.at(k - r.start - 1.6, r.lane),
        after = r.at(k - r.start + 1.6, r.lane)
      a = Math.atan2(after[1] - before[1], after[0] - before[0])
      const f = local(x, z, a),
        y = ridge(x, z)
      for (let { m, x: u, y: v, z: w } of parts) {
        dummy.position.set(...f(u, y + v, w))
        dummy.rotation.set(0, -a, 0)
        dummy.updateMatrix()
        m.setMatrixAt(j, dummy.matrix)
      }
      head.geometry.attributes.position.setXYZ(j, ...f(2.4, y + 0.81, 0))
    })
    head.geometry.attributes.position.needsUpdate = true
    head.material.opacity = night.value * 0.92
    for (let { m } of parts) m.instanceMatrix.needsUpdate = true
  }

  let last = new Map(),
    current,
    revision = 0
  function show(payload) {
    current = payload
    revision++
    for (let m of live.children) {
      m.geometry.dispose()
      m.material.dispose()
    }
    live.clear()
    lanes.forEach((q) => delete q.traffic)
    if (payload) {
      const mesh = new Batch()
      for (let bus of payload.vehicles) {
        const { x, z } = bus
        let min = Infinity,
          a = 0,
          road
        for (let r of streets)
          for (let s of r.segments) {
            const u = x - s.x,
              v = z - s.z,
              l = clamp(u * s.dx + v * s.dz, 0, s.l)
            const diff = Math.hypot(u - l * s.dx, v - l * s.dz)
            if (diff < min) {
              min = diff
              a = s.a
              road = r
            }
          }
        bus.street = min < 18 ? road.name : ''
        let old = last.get(bus.id)
        if (
          old &&
          bus.odometer != null &&
          old.odometer != null &&
          old.route === bus.route &&
          bus.seen > old.seen &&
          bus.seen - old.seen < 150 &&
          bus.odometer >= old.odometer &&
          min < 18
        ) {
          const speed = (bus.odometer - old.odometer) / (bus.seen - old.seen)
          if (speed <= 26) {
            bus.kmh = Math.round(speed * 3.6)
            for (let q of lanes) if (q.id === road.id) q.traffic = clamp(speed / 7, 0.19, 1.2)
          }
        } else if (old?.seen === bus.seen) bus.kmh = old.kmh
        const f = local(x, z, a),
          y = ridge(x, z)
        mesh.box(x, y + 1.56, z, 11.4, 2.75, 2.56, 0xec6241, a)
        mesh.box(x, y + 1.98, z, 11.51, 1.25, 2.6, 0x183341, a)
        mesh.box(x, y + 3.01, z, 11.46, 0.29, 2.61, 0xf8f1de, a)
        mesh.box(...f(1, y + 3.26), 4.8, 0.36, 1.68, 0x71878b, a)
        for (let u = -5; u <= 5; u += 2) mesh.box(...f(u, y + 2), 0.12, 1.33, 2.66, 0x222228, a)
      }
      if (payload.vehicles.length) mesh.mesh(finish(), live, false)
      last = new Map(payload.vehicles.map((t) => [t.id, t]))
    }
    onUpdate(payload)
  }
  async function refresh() {
    if (document.getElementById('snapshot')) return
    try {
      const data = await (await fetch('/api/traffic')).json()
      if (!data.at || Math.abs(Date.now() / 1000 - data.at) > 210) throw Error('stale')
      show(data)
    } catch {
      show(null)
    }
  }
  void refresh()
  setInterval(() => {
    if (!document.hidden) void refresh()
  }, 60000)
  setInterval(() => {
    if (!current) return
    const now = Date.now() / 1000
    if (now - current.at > 210) show(null)
    else if (current.vehicles.some((v) => now - v.seen > 240))
      show({ ...current, vehicles: current.vehicles.filter((v) => now - v.seen <= 240) })
  }, 5000)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh()
  })
  return {
    animate,
    fleet,
    live,
    count: cars.length,
    get data() {
      return current
    },
    get revision() {
      return revision
    },
  }
}

export function subway(d) {
  const layer = new T.Scene(),
    trains = []
  const depth = { B: -14, C: -32 },
    palette = { B: 0x46baff, C: 0x55f8a5 }
  const stations = [
    ['B', -54.5, -162.8],
    ['C', -172, -158],
  ]
  for (let [name, p, id, service] of d.metro) {
    const r = route(p),
      h = depth[name],
      c = palette[name]
    const curve = new T.CatmullRomCurve3(p.map(([x, z]) => V(x, h, z)))
    for (let [radius, opacity] of [
      [1.42, 1],
      [3.66, 0.19],
      [6, 0.07],
    ]) {
      const m = new T.Mesh(
        new T.TubeGeometry(curve, Math.max(6, Math.round(r.length / 5)), radius, 8),
        new T.MeshBasicMaterial({
          color: c,
          opacity: service === 'siding' ? opacity * 0.5 : opacity,
          transparent: true,
          depthWrite: opacity === 1,
        }),
      )
      layer.add(m)
    }
    if (r.length > 450) {
      let cars = []
      for (let i = 0; i < 5; i++) {
        let m = new T.Mesh(
          new T.BoxGeometry(11, 3.83, 3.78),
          new T.MeshBasicMaterial({ color: i === 0 ? 0xffbe5b : 0xffffff }),
        )
        layer.add(m)
        cars.push(m)
      }
      trains.push({ cars, r, h, dir: id === 1247826700 ? -1 : 1, offset: rnd() * r.length })
    }
  }
  for (let [key, x, z] of stations) {
    let h = depth[key]
    for (let [r, c] of [
      [11, palette[key]],
      [7.7, 0xffffff],
      [4.8, 0x233c53],
    ]) {
      let m = new T.Mesh(new T.CylinderGeometry(r, r, 2, 36), new T.MeshBasicMaterial({ color: c }))
      m.position.set(x, h + 7 - r * 0.44, z)
      layer.add(m)
    }
  }
  function animate(t) {
    for (const { cars, r, h, dir, offset } of trains)
      cars.forEach((m, j) => {
        let k = (offset + t * 14 - j * 12.8 + r.length) % (r.length + 72)
        if (dir === -1) k = r.length - k
        m.visible = k >= 0 && k <= r.length
        if (m.visible) {
          let [x, z, a] = r.at(k)
          m.position.set(x, h + 1.41, z)
          m.rotation.y = -a
        }
      })
  }
  layer.traverse((m) => {
    if (m.material) m.material.userData.opacity = m.material.opacity
  })
  return { layer, animate, stations: stations.map(([key, x, z]) => [key, V(x, depth[key] + 8, z)]) }
}
