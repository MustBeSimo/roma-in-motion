import * as T from 'three'
import {
  Batch,
  mobile,
  skipRandom,
  local,
  tau,
  color,
  clamp,
  mix,
  ridge,
  rnd,
  pick,
  dist,
  walk,
  texture,
  canvas,
  noise,
  stone,
  roofTexture,
  finish,
} from './model.js'

function ground(d, parent) {
  const s = mobile ? 2048 : 4096,
    c = canvas(s)
  c.scale(s / 1000, s / 1000)
  c.translate(500, 500)
  c.fillStyle = '#c4b9a8'
  c.fillRect(-500, -500, 1000, 1000)
  c.lineJoin = c.lineCap = 'round'
  function path(p, close) {
    c.moveTo(...p[0])
    for (let v of p.slice(1)) c.lineTo(...v)
    if (close) c.closePath()
  }
  function stroke(p, w, col, dash = []) {
    c.beginPath()
    path(p)
    c.strokeStyle = col
    c.lineWidth = w
    c.setLineDash(dash)
    c.stroke()
    c.setLineDash([])
  }
  function polygon(p, col) {
    c.beginPath()
    p.forEach((a) => path(a, true))
    c.fillStyle = col
    c.fill('evenodd')
  }
  for (let [k, p] of d.parks.sort((a, b) => b[2] - a[2])) {
    polygon(
      p,
      {
        grass: pick(['#98a665', '#a0a466', '#acaf77', '#a4af72']),
        forest: '#777f49',
        park: '#909950',
        meadow: '#939b5e',
        scrub: '#858c53',
        pitch: '#849a6a',
        water: '#6197a1',
        garden: '#929c59',
        plaza: '#d4c6b2',
      }[k],
    )
    for (const r of p) stroke(r, 0.32, '#73675377')
  }
  // Fine multiscale surface variation without external tile imagery.
  for (let n of [64, 256, 768]) {
    const m = canvas(n),
      im = m.createImageData(n, n)
    for (let i = 0; i < im.data.length; i += 4) {
      const v = rnd() * 255
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v
      im.data[i + 3] = 255
    }
    m.putImageData(im, 0, 0)
    c.globalCompositeOperation = 'overlay'
    c.globalAlpha = 0.14
    c.drawImage(m.canvas, -500, -500, 1000, 1000)
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
  }
  for (let [h, p, w] of d.paths) {
    stroke(p, w + 0.36, '#93836c')
    stroke(p, w, h === 'pedestrian' ? '#b3a698' : '#d6c7ae')
    if (h === 'steps') stroke(p, w, '#978776', [0.21, 0.37])
  }
  for (let { p, w } of d.roads) {
    stroke(p, w + 3, '#b1aaa0')
    stroke(p, w + 1.32, '#d4caba')
  }
  for (let { p, w } of d.roads) stroke(p, w + 0.6, '#453f3e')
  for (let { p, w } of d.roads) stroke(p, w, '#666463')
  function offset(p, off) {
    return p.map(([x, z], i) => {
      const [a, b] = p[Math.max(0, i - 1)],
        [u, v] = p[Math.min(p.length - 1, i + 1)],
        t = Math.atan2(v - b, u - a)
      return [x - Math.sin(t) * off, z + Math.cos(t) * off]
    })
  }
  const crossingSet = []
  for (let { p, w, lanes, drive } of d.roads) {
    for (let i = 1; i < lanes; i++) stroke(offset(p, w * (i / lanes - 0.5)), 0.24, '#f0e4ccca', [3, 4])
    if (!drive) continue
    for (let a of [-1, 1]) stroke(offset(p, a * (w / 2 - 0.41)), 0.18, '#f6ebd296')
    for (let j = 1; j < p.length; j++) {
      const v = p[j - 1],
        u = p[j],
        t = Math.atan2(u[1] - v[1], u[0] - v[0])
      for (let q of d.crossings)
        if (dist(q, v) + dist(q, u) < dist(v, u) + 0.3 && !crossingSet.some((r) => dist(r, q) < 4)) {
          c.save()
          c.translate(...q)
          c.rotate(t)
          c.fillStyle = '#efe5cf'
          for (let k = -w / 2 + 0.54; k < w / 2 - 0.32; k += 1.14) c.fillRect(-1.66, k, 3.32, 0.56)
          c.restore()
          crossingSet.push(q)
        }
    }
  }
  for (let p of d.tracks) {
    stroke(p, 2.52, '#827e74')
    stroke(p, 2, '#685341', [0.2, 0.56])
    for (const s of [-0.72, 0.72]) {
      stroke(offset(p, s), 0.31, '#484038')
      stroke(offset(p, s), 0.13, '#f0dbbe')
    }
  }
  // Contact shadows, with progressively darker colour close to each footprint.
  for (let [k, p] of d.walls) stroke(p, k === 'hedge' ? 2 : 1.66, '#4b352b40')
  for (let { p, ruin } of [...d.buildings, ...d.landmarks.map((l) => ({ p: l.outline }))]) {
    for (let r of p)
      for (let w of [10, 6, 3, 1.5, 0.6]) stroke([...r, r[0]], w * (ruin ? 0.28 : 1), '#28191223')
    polygon(p, '#63574b')
  }
  for (let [x, z, , r] of d.trees) {
    const g = c.createRadialGradient(x, z, 0, x, z, r * 1.25)
    g.addColorStop(0, '#191c0acc')
    g.addColorStop(0.46, '#1a1d1257')
    g.addColorStop(1, '#252d0c00')
    c.fillStyle = g
    c.fillRect(x - 2 * r, z - 2 * r, 4 * r, 4 * r)
  }
  noise(c, 21)
  skipRandom(4096 ** 2 - s ** 2)
  const segments = mobile ? 144 : 400
  const geo = new T.PlaneGeometry(1000, 1000, segments, segments)
  geo.rotateX(-Math.PI / 2)
  let a = geo.attributes.position
  for (let i = 0; i < a.count; i++) a.setY(i, ridge(a.getX(i), a.getZ(i)))
  geo.computeVertexNormals()
  const mat = finish(texture(c, false), 'road')
  mat.vertexColors = false
  const mesh = new T.Mesh(geo, mat)
  mesh.receiveShadow = true
  parent.add(mesh)
  let b = new Batch()
  for (let j = 0; j < 4; j++) {
    const f = local(0, 0, (j * Math.PI) / 2)
    const step = 1000 / segments
    for (let i = 0; i < segments; i++) {
      const x = -500 + i * step,
        p = f(x, 0, 500),
        q = f(x + step, 0, 500)
      p[1] = ridge(p[0], p[2])
      q[1] = ridge(q[0], q[2])
      b.face([f(x, -47, 500), f(x + step, -47, 500), q, p], 0x786755, null, null, 0.24)
      for (let h of [-3, -34, -38, -46])
        b.face(
          [f(x, h, 500.1), f(x + step, h, 500.1), f(x + step, h + 0.54, 500.1), f(x, h + 0.54, 500.1)],
          0xc0a485,
        )
    }
  }
  b.mesh(finish(), parent, false)
}

function facade() {
  let c = canvas(1024)
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      c.save()
      c.translate(i * 256, j * 256)
      function rect(x, y, w, h, a) {
        c.fillStyle = a
        c.fillRect(x, y, w, h)
      }
      rect(0, 0, 256, 256, '#fffdfa')
      rect(0, 0, 256, 9, '#b8ab9b')
      rect(0, 9, 256, 5, '#ddd9d0')
      rect(73, 45, 117, 174, '#bfb6ab')
      rect(72, 40, 112, 165, '#fffdf8')
      rect(80, 48, 96, 150, '#594f49')
      rect(85, 53, 86, 145, '#282728')
      c.clearRect(88, 56, 80, 137)
      rect(88, 56, 80, 137, pick(['#343338fa', '#191f23ff', '#5c6573ff', '#271d1a66', '#36291a98']))
      rect(125, 52, 6, 143, '#b9a48b')
      rect(85, 98, 86, 4, '#ab9782')
      for (let k of [0, 1]) {
        const x = k ? 174 : 34
        rect(x + 4, 55, 49, 149, '#81766d')
        rect(x, 47, 48, 149, j % 2 ? '#62634a' : '#505744')
        for (let n = 0; n < 26; n++) rect(x + 4, 51 + n * 5.3, 39, 1.6, '#324032')
      }
      rect(67, 198, 124, 10, '#fffbee')
      rect(69, 208, 124, 10, '#838076')
      if (j === 2) {
        rect(54, 213, 154, 19, '#85827a')
        rect(45, 206, 166, 12, '#fff7e9')
        for (let l = 50; l < 211; l += 9) rect(l, 151, 3, 55, '#312e2b')
        rect(47, 149, 165, 5, '#312e2b')
      }
      c.restore()
    }
  noise(c, 13)
  return texture(c)
}
function blocks(d, parent, targets) {
  let walls = new Batch(),
    tiles = new Batch(),
    trim = new Batch(),
    plain = new Batch()
  for (let b of d.buildings) {
    if (b.id === 'relation/1841123') continue
    let {
      p,
      c: [x, z],
      kind,
      area,
      ruin,
    } = b
    let y = ridge(x, z),
      church = ['church', 'basilica', 'chapel'].includes(kind)
    const col = kind === 'column',
      bell = kind.includes('bell'),
      tower = kind === 'tower'
    const h =
      b.height ||
      (col
        ? 11
        : ruin
          ? 0.6 + Math.sqrt(Math.min(area, 225)) * (0.14 + rnd() * 0.34)
          : bell
            ? 29
            : church
              ? 18
              : kind === 'roof'
                ? 5
                : kind === 'terrace'
                  ? 4
                  : (b.levels || (area < 55 ? 1 : area < 103 ? 2 : 3 + Math.floor(rnd() * 4))) * 3.55)
    const wall = !ruin && !tower && !church && !bell && h >= 6 && kind !== 'dome' && kind !== 'roof'
    b.modelHeight = Math.round(h * 10) / 10
    b.modelLevels = wall ? Math.round(h / 3.55) : null
    if (col) {
      trim.cylinder(x, y - 0.4, z, 0.71, h + 0.4, 0xe6d7bb, 12, 0.57)
      trim.box(x, y + h, z, 1.6, 0.56, 1.6, 0xe6d7bb)
      trim.end(b)
      continue
    }
    const tone = ruin
      ? pick([0xc29372, 0xab7558, 0xcfb195, 0xb78461, 0xb08864])
      : pick([
          0xf4dfb5, 0xe2b07c, 0xf0c894, 0xe3aa80, 0xdfa880, 0xf8e6cb, 0xeecba5, 0xdda477, 0xdf9274,
          0xd5bc9b,
        ])
    const roofCol = color(pick([0xce744c, 0xb76241, 0xd67b59, 0xc4653d, 0xdb8658, 0xab553c]), 1.24)
    let ytop = y + h
    const levels = b.levels || b.modelLevels
    for (let r of p) {
      for (let j = 0; j < r.length; j++) {
        let a = r[j],
          q = r[(j + 1) % r.length],
          l = dist(a, q),
          angle = Math.atan2(q[1] - a[1], q[0] - a[0])
        if (l < 0.03) continue
        const fn = local(a[0], a[1], angle)
        const flat = wall && l > 2.45
        let lower = Math.min(y, ridge(...a), ridge(...q)) - 0.68
        let u = Math.max(1, Math.round(l / 3.45)) / 4,
          t = Math.floor(rnd() * 4) / 4
        ;(flat ? walls : plain).face(
          [fn(0, lower), fn(l, lower), fn(l, ytop), fn(0, ytop)],
          color(tone, 0.88 + rnd() * 0.16),
          flat
            ? [
                [t, (lower - y) / 14.2],
                [u + t, (lower - y) / 14.2],
                [u + t, levels / 4],
                [t, levels / 4],
              ]
            : null,
          null,
          ruin ? 0.68 : 0.72,
        )
        if (!ruin && l > 1) {
          trim.box(...fn(l * 0.5, ytop - 0.25), l + 0.36, 0.49, 0.69, 0xf6dbb5, angle)
          if (wall && l > 4) {
            if (!mobile)
              trim.box(...fn(l * 0.5, ytop - 0.73, -0.12), l + 0.28, 0.18, 0.49, 0xe7d4aa, angle)
            if (l > 9 && h > 11) {
              const w = Math.round(l / 3.45),
                k = 1 + Math.floor(rnd() * (w - 1))
              const x = ((k - 0.5) * l) / w
              for (let n = 1; n < levels - 1; n += 2) {
                let base = y + (n * h) / levels + 0.44
                trim.box(...fn(x, base, -0.47), 2.69, 0.22, 1.07, 0xf3dec2, angle)
                trim.box(...fn(x, base + 0.9, -0.97), 2.65, 0.12, 0.12, 0x383834, angle)
                if (!mobile)
                  for (let u = -1.24; u < 1.3; u += 0.25)
                    trim.box(...fn(x + u, base + 0.45, -0.97), 0.056, 0.9, 0.056, 0x353333, angle)
              }
            }
            if (!mobile) trim.box(...fn(l * 0.5, y + 3.8), l + 0.26, 0.26, 0.48, 0xf6debe, angle)
            if (l > 8 && rnd() < 0.7) {
              const m = Math.floor(l / 3.45),
                at = (l * (Math.floor(rnd() * m) + 0.5)) / m
              trim.box(...fn(at, y + 1.4, -0.09), 1.94, 3.25, 0.25, 0x48322c, angle)
              trim.box(...fn(at, y + 3.2, -0.26), 2.45, 0.29, 0.82, 0xf6debe, angle)
            }
          }
        } else if (ruin && l > 2.5 && h > 1) {
          for (let v = 0.42; v < l; v += 1.9) {
            const width = 1 + rnd(),
              height = 0.16 + rnd() * 0.65
            if (!mobile || v < 1) trim.box(...fn(v, ytop), width, height, 0.52, color(tone, 0.94), angle)
          }
        }
      }
    }
    if (b.roof.length) {
      for (let f of b.roof) {
        const [v, w] = f,
          angle = Math.atan2(w[1] - v[1], w[0] - v[0]),
          uv = f.map(([x, z, m]) => [(x * Math.cos(angle) + z * Math.sin(angle)) / 8, m / 8])
        tiles.poly([f], (x, z, r) => ytop + r * 0.39, roofCol, uv)
        if (dist(v, w) > 6 && rnd() < 0.53) {
          const xx = mix(v[0], w[0], 0.52),
            zz = mix(v[1], w[1], 0.52)
          trim.box(xx, ytop + 0.84, zz, 0.86, 1.92, 0.86, 0xe7c6a4, angle)
          trim.box(xx, ytop + 1.82, zz, 1.08, 0.23, 1.08, 0xa15639, angle)
        }
      }
    } else plain.poly(p, ytop, ruin ? color(tone, 1.05) : 0xc1ac96)
    if (bell) {
      trim.box(x, ytop, z, 8.72, 1, 8.72, 0xffe4b1)
      trim.cylinder(x, ytop, z, 5.7, 6, 0xbd6744, 4, 0.36)
      for (let j = 0; j < 4; j++) {
        const fn = local(x, z, (j * Math.PI) / 2)
        for (let v = -2; v <= 2; v += 2)
          for (let k = 0; k < 3; k++)
            trim.box(...fn(v, ytop - 3 - k * 4, 4.3), 1.25, 2.62, 0.48, 0x352f2c, (j * Math.PI) / 2)
      }
    }
    for (let m of [plain, walls, tiles, trim]) m.end(b)
  }
  for (const [b, mat] of [
    [walls, finish(facade(), 'window')],
    [tiles, finish(roofTexture)],
    [trim, finish()],
    [plain, finish(stone)],
  ])
    targets.push(b.mesh(mat, parent))
}

function forest(d, parent) {
  const trunks = new Batch(),
    canopy = [],
    branches = []
  for (const t of d.trees) {
    const [x, z, id] = t,
      y = ridge(x, z),
      v = rnd(),
      pine = v < (id ? 0.61 : 0.33),
      cy = v > 0.88
    const r = pine ? 3.9 + rnd() * 3.7 : cy ? 1.1 + rnd() * 0.73 : 2.4 + rnd() * 3.52
    const h = pine ? 10 + rnd() * 8 : cy ? 6 + rnd() * 10 : r * 1.66
    t.push(r)
    trunks.cylinder(x, y - 0.2, z, pine ? 0.43 : 0.23, h + 0.3, 0x745135, 6, 0.15)
    const shade = color(
      pick(
        cy
          ? [0x24432b, 0x36532f]
          : pine
            ? [0x3c6137, 0x476232, 0x3a572d]
            : [0x749547, 0x798d42, 0x526f2b, 0x537e40, 0x819952],
      ),
      1.18 + rnd() * 0.74,
    )
    canopy.push({ x, y: y + h, z, r, sy: cy ? h * 0.81 : pine ? r * 0.42 : r * 0.95, shade })
    if (pine)
      for (let n = 0; n < 4; n++) {
        const a = n * 1.57 + rnd(),
          u = Math.cos(a) * r * 0.56,
          w = Math.sin(a) * r * 0.56
        if (!mobile || n % 2 === 0) branches.push([x, y + h * 0.58, z, x + u, y + h, z + w])
      }
  }
  trunks.mesh(finish(), parent)
  let dummy = new T.Object3D()
  const limb = new T.InstancedMesh(
    new T.CylinderGeometry(0.1, 0.22, 1, 5),
    new T.MeshLambertMaterial({ color: 0x654630 }),
    branches.length,
  )
  branches.forEach(([x, y, z, u, v, w], j) => {
    const delta = new T.Vector3(u - x, v - y, w - z)
    dummy.position.set((x + u) / 2, (y + v) / 2, (z + w) / 2)
    dummy.scale.set(1, delta.length(), 1)
    dummy.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
    dummy.updateMatrix()
    limb.setMatrixAt(j, dummy.matrix)
  })
  parent.add(limb)
  // A lobed crown of irregular overlapping leaf masses with shaded undersides.
  const b = new Batch()
  for (let k = 0; k < 9; k++) {
    let g = new T.IcosahedronGeometry(1, mobile ? 0 : k === 0 ? 2 : 1),
      p = g.attributes.position
    let a = k * 0.7854,
      rad = k === 0 ? 0.84 : 0.4 + rnd() * 0.22,
      ox = k === 0 ? 0 : Math.cos(a) * 0.57,
      oz = k === 0 ? 0 : Math.sin(a) * 0.57,
      dy = k === 0 ? 0.16 : (rnd() - 0.56) * 0.51
    // Five overlapping low-poly lobes per crown on touch devices.
    if (mobile && k % 2) {
      skipRandom(80)
      continue
    }
    if (mobile) {
      rad *= 1.18
      skipRandom((k === 0 ? 180 : 80) - p.count / 3)
    }
    for (let j = 0; j < p.count; j += 3) {
      let tri = [j, j + 1, j + 2].map((i) => {
        let x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          s = rad * (1 + Math.sin(x * 50 + z * 37 + y * 24 + k) * 0.135)
        return [ox + x * s, dy + y * s * 1.15, oz + z * s]
      })
      const avg = tri.reduce((s, t) => s + t[1], 0) / 3
      b.face(tri, color(0xffffff, clamp(0.84 + 0.66 * avg + rnd() * 0.36, 0.24, 1.69)))
    }
  }
  // Leaf clusters with small flecks of light, repeated over crown geometry.
  const c = canvas(512)
  c.fillStyle = '#c4c4a5'
  c.fillRect(0, 0, 512, 512)
  for (let j = 0; j < 16500; j++) {
    c.fillStyle = pick(['#ffffdf', '#909276', '#fffdce', '#525837', '#e7eea8', '#faface'])
    c.beginPath()
    c.ellipse(rnd() * 512, rnd() * 512, 3 + rnd() * 6, 1 + rnd() * 4, rnd() * tau, 0, tau)
    c.fill()
  }
  for (let i = 0; i < b.uv.length; i++) b.uv[i] *= 5
  const m = b.mesh(finish(texture(c)), parent)
  parent.remove(m)
  const leaves = new T.InstancedMesh(m.geometry, m.material, canopy.length)
  canopy.forEach(({ x, y, z, r, sy, shade }, j) => {
    dummy.position.set(x, y, z)
    dummy.rotation.set(0, rnd() * tau, 0)
    dummy.scale.set(r, sy, r)
    dummy.updateMatrix()
    leaves.setMatrixAt(j, dummy.matrix)
    leaves.setColorAt(j, shade)
  })
  leaves.castShadow = leaves.receiveShadow = true
  parent.add(leaves)
}
export function city(d, scene) {
  const targets = [],
    lamps = [],
    b = new Batch()
  forest(d, scene)
  ground(d, scene)
  blocks(d, scene, targets)
  for (let [k, p, h] of d.walls) {
    let hedge = k === 'hedge',
      fence = k === 'fence' || k === 'chain',
      w = hedge ? 1 : fence ? 0.1 : 0.57
    let height = h || (fence ? 1.32 : hedge ? 1.66 : k === 'retaining_wall' ? 0.91 : 1.94)
    for (let j = 1; j < p.length; j++) {
      const a = p[j - 1],
        q = p[j],
        u = ridge(...a),
        v = ridge(...q),
        angle = Math.atan2(q[1] - a[1], q[0] - a[0])
      let f = local(...a, angle),
        l = dist(a, q),
        tone = hedge ? 0x5d7538 : fence ? 0x443c34 : 0xab856b
      for (let s of [-w / 2, w / 2])
        b.face(
          [
            f(0, u + (fence ? height - 0.12 : -0.24), s),
            f(l, v + (fence ? height - 0.12 : -0.24), s),
            f(l, v + height, s),
            f(0, u + height, s),
          ],
          tone,
        )
      b.face(
        [
          f(0, u + height, -w / 2),
          f(l, v + height, -w / 2),
          f(l, v + height, w / 2),
          f(0, u + height, w / 2),
        ],
        color(tone, 1.26),
      )
    }
    if (fence && !mobile)
      walk(p, (x, z) => b.box(x, ridge(x, z) + height * 0.5, z, 0.09, height, 0.09, 0x4c4642), 1.7)
  }
  for (let { p, w, drive } of d.roads)
    if (drive)
      walk(
        p,
        (x, z, a) => {
          const f = local(x, z, a),
            k = w / 2 + 1.14,
            [xx, , zz] = f(0, 0, k),
            y = ridge(xx, zz)
          b.cylinder(xx, y, zz, 0.153, 6.45, 0x3e433e, 6, 0.08)
          b.box(...f(0, y + 6.44, k - 0.62), 0.12, 0.12, 1.56, 0x49443f, a)
          b.box(...f(0, y + 6.39, k - 1.4), 0.61, 0.26, 0.87, 0x584f42, a)
          lamps.push(f(0, y + 6.18, k - 1.4))
        },
        28,
        8,
      )
  // Visitors are scaled in metres, scattered around the pedestrian precinct.
  for (let [h, p, w] of d.paths) {
    if (h !== 'pedestrian' && rnd() > 0.1) continue
    walk(
      p,
      (x, z, a) => {
        if (Math.hypot(x, z) < 99) return
        const [xx, , zz] = local(x, z, a)(0, 0, (rnd() - 0.5) * w * 0.7),
          y = ridge(xx, zz)
        if (!mobile) b.box(xx, y + 0.4, zz, 0.31, 0.8, 0.23, 0x38373d, a)
        b.box(
          xx,
          mobile ? y + 0.7 : y + 1.06,
          zz,
          0.46,
          mobile ? 1.42 : 0.73,
          0.31,
          pick([0xf7eada, 0x843128, 0x424545, 0x969c9d, 0xd2ad6a, 0x374e66]),
          a,
        )
        b.box(xx, y + 1.58, zz, 0.31, 0.33, 0.3, 0x98664a, a)
      },
      h === 'pedestrian' ? 4 : 14,
      rnd() * 5,
    )
  }
  b.mesh(finish(stone), scene)
  return { targets, lamps }
}
