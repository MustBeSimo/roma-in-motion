import * as T from 'three'

// Choose the scene budget once so rotating a phone never rebuilds the map.
export const touchLayout = matchMedia('(max-width: 720px), (pointer: coarse), (max-height: 560px)')
export const mobile = touchLayout.matches

let seed = 47
export const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
// Jump ahead in the seeded sequence when a detail pass uses fewer samples.
// This keeps building estimates, tree placement and traffic consistent across devices.
export function skipRandom(n) {
  let a = 1664525,
    b = 1013904223
  while (n > 0) {
    if (n & 1) seed = (Math.imul(a, seed) + b) >>> 0
    b = (Math.imul(a, b) + b) >>> 0
    a = Math.imul(a, a)
    n >>>= 1
  }
}
export const pick = (a) => a[Math.floor(rnd() * a.length)]
export const tau = Math.PI * 2,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  mix = (x, y, t) => x + (y - x) * t
export function smooth(a, b, x) {
  let t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const color = (c, k = 1) => new T.Color(c).multiplyScalar(k)
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const dist = ([a, b], [x, z]) => Math.hypot(x - a, z - b)
export function ridge(x, z) {
  // Stylised relief. The arena floor and Piazza del Colosseo lie in a saddle.
  const hill = (u, v, w, h) => Math.exp(-(((x - u) / w) ** 2 + ((z - v) / h) ** 2))
  return (
    smooth(108, 203, Math.hypot(x, z)) *
    (22 * hill(-393, 226, 153, 230) +
      17 * hill(44, -340, 253, 225) +
      20 * hill(314, -233, 202, 170) +
      13 * hill(289, 357, 314, 302) +
      7 * hill(-230, -73, 105, 74))
  )
}
export function walk(p, cb, step = 1, offset = 0) {
  let n = offset
  for (let j = 1; j < p.length; j++) {
    const [x, z] = p[j - 1],
      [u, v] = p[j],
      a = Math.atan2(v - z, u - x),
      l = Math.hypot(u - x, v - z)
    while (n < l) {
      cb(mix(x, u, n / l), mix(z, v, n / l), a)
      n += step
    }
    n -= l
  }
}
export function local(x, z, angle) {
  const a = Math.cos(angle),
    b = Math.sin(angle)
  return (u, h, v = 0) => [x + u * a - v * b, h, z + u * b + v * a]
}

// One indexed mesh per finish, with contiguous triangle intervals for picking.
export class Batch {
  pos = []
  col = []
  uv = []
  idx = []
  refs = []
  end(f) {
    this.refs.push([this.idx.length / 3, f])
  }
  face(p, c, uv, indices, darken = 1) {
    let k = this.pos.length / 3
    if (!c.isColor) c = new T.Color(c)
    const [x, y, z] = p[0],
      dx = p[1][0] - x,
      dz = p[1][2] - z,
      dy = p[1][1] - y,
      ux = p[2][0] - x,
      uy = p[2][1] - y,
      uz = p[2][2] - z
    const flat =
      Math.abs(dz * ux - dx * uz) > Math.max(Math.abs(dy * uz - dz * uy), Math.abs(dx * uy - dy * ux))
    for (let j = 0; j < p.length; j++) {
      const q = p[j],
        k1 = j < 2 ? darken : 1
      this.pos.push(...q)
      this.col.push(c.r * k1, c.g * k1, c.b * k1)
      if (uv) this.uv.push(...uv[j])
      else
        this.uv.push(
          (flat ? q[0] : Math.abs(dz * uy - dy * uz) > Math.abs(dx * uy - dy * ux) ? q[2] : q[0]) *
            0.125,
          (flat ? q[2] : q[1]) * 0.125,
        )
    }
    if (!indices) {
      this.idx.push(k, k + 1, k + 2)
      if (p.length === 4) this.idx.push(k, k + 2, k + 3)
    } else for (let j of indices) this.idx.push(k + j)
  }
  box(x, y, z, w, h, d, c, angle = 0) {
    const f = local(x, z, angle),
      a = w * 0.5,
      b = h * 0.5,
      l = d * 0.5
    const p = [
      f(-a, y - b, -l),
      f(a, y - b, -l),
      f(a, y - b, l),
      f(-a, y - b, l),
      f(-a, y + b, -l),
      f(a, y + b, -l),
      f(a, y + b, l),
      f(-a, y + b, l),
    ]
    for (let i = 0; i < 4; i++) {
      let j = (i + 1) % 4
      this.face([p[i], p[j], p[j + 4], p[i + 4]], c)
    }
    this.face(p.slice(4), c)
    this.face(p.slice(0, 4), c)
  }
  cylinder(x, y, z, r, h, c, N = 10, rt = r) {
    let top = [x, y + h, z],
      p = (i, f) => [
        x + (f ? rt : r) * Math.cos((tau * i) / N),
        y + h * f,
        z + (f ? rt : r) * Math.sin((tau * i) / N),
      ]
    for (let i = 0; i < N; i++) {
      this.face([p(i, 0), p(i + 1, 0), p(i + 1, 1), p(i, 1)], c, null, null, 0.75)
      this.face([top, p(i, 1), p(i + 1, 1)], c)
    }
  }
  poly(rings, height, c, uv) {
    const v = rings.map((r) => r.map(([x, z]) => new T.Vector2(x, z)))
    const tris = T.ShapeUtils.triangulateShape(v[0], v.slice(1)).flat()
    this.face(
      rings.flat().map(([x, z, h]) => [x, typeof height === 'function' ? height(x, z, h) : height, z]),
      c,
      uv,
      tris,
    )
  }
  mesh(mat, parent, cast = true) {
    let g = new T.BufferGeometry()
    for (let [name, a, n] of [
      ['position', this.pos, 3],
      ['color', this.col, 3],
      ['uv', this.uv, 2],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(a, n))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    let m = new T.Mesh(g, mat)
    m.castShadow = cast
    m.receiveShadow = true
    parent.add(m)
    m.userData.refs = this.refs
    this.pos = this.col = this.uv = this.idx = null
    return m
  }
}

export function canvas(n) {
  let el = document.createElement('canvas')
  el.width = el.height = n
  return el.getContext('2d', { alpha: true })
}
export function texture(ctx, repeat = true) {
  const t = new T.CanvasTexture(ctx.canvas)
  t.colorSpace = T.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = mobile ? 2 : 8
  return t
}
export function noise(ctx, amount) {
  const n = ctx.canvas.width,
    img = ctx.getImageData(0, 0, n, n)
  for (let i = 0; i < img.data.length; i += 4) {
    const r = (rnd() - 0.5) * amount
    for (let j = 0; j < 3; j++) img.data[i + j] += r
  }
  ctx.putImageData(img, 0, 0)
}
function masonry() {
  let c = canvas(512)
  c.fillStyle = '#aea79d'
  c.fillRect(0, 0, 512, 512)
  for (let j = 0; j < 12; j++) {
    for (let i = -1; i < 6; i++) {
      let x = ((i + 0.5 * (j % 2)) * 512) / 6,
        y = (j * 512) / 12
      let k = 210 + rnd() * 45
      c.fillStyle = 'rgb(' + [k, k, k] + ')'
      c.fillRect(x + 0.6, y + 0.65, 84, 41)
      c.fillStyle = '#ffffff9c'
      c.fillRect(x + 1, y + 1, 83, 1.3)
      for (let f = 0; f < 17; f++) {
        c.fillStyle = 'rgba(76,54,34,' + rnd() * 0.56 + ')'
        c.fillRect(x + rnd() * 83, y + rnd() * 42, 0.7 + rnd() * 3, rnd() * 2.1)
      }
    }
  }
  for (let i = 0; i < 340; i++) {
    let x = rnd() * 512,
      y = rnd() * 512,
      r = rnd() * 32
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, '#49362d21')
    g.addColorStop(1, '#49362d00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  noise(c, 28)
  return texture(c)
}
function tiles() {
  let c = canvas(512)
  for (let i = 0; i < 40; i++)
    for (let j = 0; j < 26; j++) {
      let x = i * 12.8,
        y = (j * 512) / 26,
        g = c.createLinearGradient(x, y, x + 13, y)
      g.addColorStop(0, '#956e5a')
      g.addColorStop(0.3, '#ffefcf')
      g.addColorStop(0.9, '#cfaa92')
      c.fillStyle = g
      c.fillRect(x, y, 13.4, 20)
      c.fillStyle = '#68341b47'
      c.fillRect(x, y + 17, 13, 2)
      c.fillStyle = '#381914' + pick(['00', '08', '13', '27'])
      c.fillRect(x, y, 13, 20)
    }
  noise(c, 35)
  return texture(c)
}
export const night = { value: 0 },
  wet = { value: 0 }
export function finish(map, kind = '') {
  let mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map: map || null })
  if (kind) {
    mat.customProgramCacheKey = () => kind
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.night = night
      shader.uniforms.wet = wet
      shader.vertexShader =
        'varying vec3 site;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsite=position;')
      shader.fragmentShader =
        'uniform float night,wet; varying vec3 site;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        ${
          kind === 'monument'
            ? `
         float lamp = 0.33+0.38*pow(max(0.,cos(atan(site.z,site.x)*40.)),2.)*smoothstep(53.,83.,length(site.xz))+0.14*sin(0.51*site.y+0.6);
         outgoingLight+=night*diffuseColor.rgb*vec3(1.96,.91,.27)*lamp*smoothstep(.015,.4,diffuseColor.r);
        `
            : kind === 'window'
              ? `
         if(diffuseColor.a<.95)outgoingLight+=night*vec3(1.,.52,.16)*(1.-diffuseColor.a)*1.88;
        `
              : kind === 'road'
                ? `
          float glint=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          outgoingLight+=wet*glint*vec3(.18,.26,.38);
        `
                : ''
        }
        #include <opaque_fragment>`,
        )
    }
  }
  return mat
}
export const stone = masonry(),
  roofTexture = tiles()
