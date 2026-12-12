import * as T from 'three'
import { mobile, V, rnd, mix, clamp } from './model'
export function weather(scene, camera) {
  // Volume of wind-driven drops around the lens. World gravity is independent of view.
  const n = mobile ? 4800 : 12500,
    pos = new Float32Array(6 * n),
    starts = Float32Array.from({ length: n * 4 }, rnd)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  const mat = new T.LineBasicMaterial({
    color: 0xbad8fa,
    transparent: true,
    depthWrite: false,
    opacity: 0,
  })
  const rain = new T.LineSegments(g, mat)
  rain.frustumCulled = false
  scene.add(rain)
  let flash = 0,
    next = 0,
    amount = 0,
    last = false,
    strikes = 0

  const bolt = new T.Group()
  scene.add(bolt)
  const bolts = [0, 1, 2].map((i) => {
    const m = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshBasicMaterial({
        color: i ? 0x9ec4ff : 0xffffff,
        transparent: true,
        fog: false,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    )
    bolt.add(m)
    return m
  })
  function strike(aim, range) {
    const a = camera.position.clone().sub(aim)
    a.y = 0
    a.normalize()
    let start = aim
      .clone()
      .addScaledVector(a, -range * 0.11)
      .addScaledVector(
        V(a.z, 0, -a.x),
        Math.min(range, range * camera.aspect) * (strikes % 2 ? 0.31 : -0.26),
      )
    const p = []
    start.y = 4
    function fork(base, h, n, mult) {
      for (let k = 0; k < n; k++) {
        const v = base.clone().add(V((rnd() - 0.48) * h * 0.16, h / n, (rnd() - 0.5) * h * 0.13))
        p.push([base, v, mult ? 1 : 0.42])
        if (mult && rnd() > 0.79) fork(v, h * 0.26, 7, 0)
        base = v
      }
    }
    fork(start, Math.min(300, range * 0.66), 32, 1)
    bolts.forEach((m, i) => {
      let triangles = []
      for (const [u, v, f] of p) {
        const delta = v.clone().sub(u)
        const side = V()
          .crossVectors(a, delta)
          .normalize()
          .multiplyScalar([0.00061, 0.0022, 0.008][i] * f * range)
        const aa = u.clone().add(side),
          bb = v.clone().add(side),
          cc = v.clone().sub(side),
          dd = u.clone().sub(side)
        triangles.push(aa, bb, cc, aa, cc, dd)
      }
      m.geometry.dispose()
      m.geometry = new T.BufferGeometry().setFromPoints(triangles)
    })
    strikes++
  }
  function tick(dt, t, storm, aim, range) {
    if (storm && !last) next = t + 0.92
    last = storm
    amount = clamp(amount + dt * (storm ? 1.45 : -1.4))
    rain.visible = amount > 0
    if (amount > 0) {
      const size = clamp(range * 0.64, 66, 500)
      const center = camera.position.clone().lerp(aim, 0.41)
      mat.opacity = amount * (mobile ? 0.46 : 0.32)
      for (let i = 0; i < n; i++) {
        const j = i * 6,
          k = i * 4,
          v = starts[k + 3],
          y = center.y + size * (0.5 - ((starts[k + 1] + t * (0.4 + v * 0.3)) % 1))
        const x = center.x + size * (((starts[k] + t * 0.068) % 1) - 0.5),
          z = center.z + size * (starts[k + 2] - 0.5),
          l = size * (0.003 + v * 0.006)
        pos[j] = x
        pos[j + 1] = y
        pos[j + 2] = z
        pos[j + 3] = x - l * 0.14
        pos[j + 4] = y + l
        pos[j + 5] = z + l * 0.055
      }
      g.attributes.position.needsUpdate = true
    }
    if (storm && t >= next) {
      strike(aim, range)
      flash = 1
      next = t + 5 + rnd() * 5
    } else flash = Math.max(0, flash - dt * 2.76)
    const strength = amount * (flash > 0.78 ? flash * 0.76 : flash < 0.59 ? flash : 0)
    bolt.visible = strength > 0.18
    bolts.forEach((m, i) => (m.material.opacity = strength * [2.7, 0.75, 0.17][i]))
    return { amount, strength, strikes }
  }
  return tick
}
