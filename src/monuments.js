import { travertine, capital, roundel, inscriptions } from './stonework.js'
import {
  mobile,
  skipRandom,
  Batch,
  tau,
  pick,
  local,
  rnd,
  color,
  stone,
  finish,
  ridge,
  mix,
} from './model.js'
const limestone = 0xe8d4b4,
  edge = 0xffebca,
  mortar = 0xad876a

// Semicircular openings with dimensional arch stones. f(u,y,d) can follow an ellipse.
function arch(b, f, y, height, r, d, c, spring, ornate) {
  const n = mobile ? (ornate ? 8 : 5) : ornate ? 16 : 10
  if (mobile && ornate) skipRandom(16 - n)
  for (let i = 0; i < n; i++) {
    const t = (i * Math.PI) / n,
      t1 = ((i + 1) * Math.PI) / n
    const arc = (a, off = 0, k = 0) => f((r + k) * Math.cos(a), y + spring + (r + k) * Math.sin(a), off)
    const cap = (a, l) => f(r * Math.cos(a), y + height, l)
    b.face([arc(t), arc(t1), cap(t1, 0), cap(t, 0)], c)
    b.face([arc(t, -d), arc(t1, -d), cap(t1, -d), cap(t, -d)], color(c, 0.76))
    b.face([arc(t), arc(t1), arc(t1, -d), arc(t, -d)], color(c, 0.34))
    if (ornate) {
      let tone = color(limestone, 0.7 + rnd() * 0.62)
      b.face([arc(t, 0.135), arc(t1, 0.135), arc(t1, 0.135, 0.57), arc(t, 0.135, 0.57)], tone)
      b.face([arc(t, 0.135), arc(t1, 0.135), arc(t1), arc(t)], mortar)
      // Recessed joints between voussoirs, and a slightly projecting keystone.
      b.face(
        [arc(t, 0.16), arc(t + 0.009, 0.16), arc(t + 0.009, 0.16, 0.56), arc(t, 0.16, 0.56)],
        0x80654f,
      )
      if (i === n / 2) {
        const m = Math.PI / 2
        b.face(
          [
            arc(m - 0.063, 0.225),
            arc(m + 0.063, 0.225),
            arc(m + 0.089, 0.24, 0.74),
            arc(m - 0.089, 0.24, 0.74),
          ],
          edge,
        )
      }
    }
  }
}
function arena(b) {
  const origin = local(0, 0, 0.362),
    step = tau / 80
  function ellipse(i, h, r) {
    return origin(r * Math.cos(i * step), h, (r - 16.4) * Math.sin(i * step))
  }
  function band(i, r, inner, y, top, c, span = 1) {
    const v = (u, t, d) => ellipse(i + u * span, t, d)
    for (let at of [r, inner])
      b.face([v(0, y, at), v(1, y, at), v(1, top, at), v(0, top, at)], c, null, null, 0.76)
    for (let at of [0, 1])
      b.face([v(at, y, r), v(at, y, inner), v(at, top, inner), v(at, top, r)], color(c, 0.87))
    for (let at of [top, y])
      b.face([v(0, at, inner), v(1, at, inner), v(1, at, r), v(0, at, r)], at === y ? color(c, 0.34) : c)
  }
  // 80 radial bays. The north arc survives. Its ends line up with OSM part 1834827.
  for (let i = 0; i < 80; i++) {
    let outer = i >= 42 && i <= 78
    band(i, 100.2, 42.8, 0.06, 0.41, 0xcfc1ac)
    band(i, 97.3, 94.6, 0.41, 0.62, limestone)
    if (!outer) {
      band(i, 94.6, 92.6, 0.42, 0.58, edge, 0.38)
      band(i, 89.1, 87.1, 0.42, 0.58, edge, 0.38)
      band(i + 0.1, 97.1, 95, 0.62, 0.64, 0xb7a793, 0.035)
      if (i % 2) b.cylinder(...ellipse(i, 0.4, 99), 0.4, 1.4, limestone, 8, 0.36)
    }
    const walls = outer ? [94.5, 88, 81, 74.5] : [81, 74.5]
    for (let R of walls) {
      let front = R === 94.5,
        core = R === 81,
        exposed = core && !outer
      const c = front ? 0xffedcd : exposed ? 0xd4a581 : core ? 0x906749 : 0x927059
      let depth = front ? 2.7 : core ? 3.9 : 2.5
      let count = front || R === 88 || core ? 3 : i % 7 === 0 ? 2 : 3
      let e = Math.min(i - 42, 78 - i)

      const scale = (R - 5) * step
      const pos = (u, y, d = 0) => ellipse(i + 0.5 + u / scale, y, R + d)
      for (let j = 0; j < count; j++) {
        let y = [0.42, 12.5, 24][j],
          h = [12.08, 11.5, 11.5][j],
          r = scale * (front ? 0.325 : core ? 0.314 : 0.305)
        let t = color(c, 0.84 + 0.24 * rnd())
        const f = front || exposed
        const pier = (x0, x1) => {
          const p = (u, h, d = 0) => pos(u, y + h, d)
          b.face([p(x0, 0), p(x1, 0), p(x1, h), p(x0, h)], t, null, null, j === 0 ? 0.62 : 0.88)
          b.face(
            [p(x0, 0, -depth), p(x1, 0, -depth), p(x1, h, -depth), p(x0, h, -depth)],
            color(t, 0.39),
          )
          for (let x of [x0, x1])
            b.face([p(x, 0), p(x, 0, -depth), p(x, h, -depth), p(x, h)], color(t, 0.47))
          b.face([p(x0, h), p(x1, h), p(x1, h, -depth), p(x0, h, -depth)], t)
        }
        pier(-scale / 2, -r)
        pier(r, scale / 2)
        arch(b, pos, y, h, r, depth, t, j === 0 ? 6.45 : 5.82, front || exposed)
        if (front) {
          b.cylinder(...ellipse(i, y + 0.8, R + 0.08), 0.59, 8.95, 0xefdbb7, mobile ? 7 : 12, 0.5)
          for (let [k, a, h] of [
            [0, 0.91, 0.56],
            [0.55, 0.75, 0.28],
            [9.25, 0.68, 0.36],
            [9.62, 0.84, 0.38],
            [10, 0.94, 0.2],
          ])
            b.cylinder(...ellipse(i, y + k, R + 0.08), a, h, edge, mobile ? 6 : 10)
          band(i, R + 0.63, R - 0.1, y + h - 1.43, y + h - 1.17, edge)
          band(i, R + 0.23, R - 0.1, y + h - 0.88, y + h - 0.71, 0xdfcaaa)
          band(i, R + 0.91, R - 0.1, y + h - 0.46, y + h, edge)
          const pillar = (u, height, d) => ellipse(i + u / scale, height, R + d)
          capital(b, pillar, y, j)
          const spring = j === 0 ? 6.45 : 5.82
          band(i - 0.19, R + 0.3, R - 0.4, y + spring - 0.22, y + spring + 0.03, limestone, 0.38)
          band(i, R + 0.43, R - 0.1, y + h - 0.62, y + h - 0.49, 0x906f56)
          if (j) {
            // Low guard rails seen across the open galleries.
            for (let k of [0, 1])
              band(
                i + 0.16,
                R - 0.48,
                R - 0.56,
                y + 0.48 + k * 0.54,
                y + 0.55 + k * 0.54,
                0x534537,
                0.68,
              )
            for (let t of [-0.6, 0, 0.6])
              b.box(...pos(t * r, y + 0.54, -0.51), 0.07, 1.08, 0.07, 0x493b31)
          }
          if (i === 42 || i === 78) band(i, R - 0.53, R - 1.1, y, y + h, 0xb58869)
          if (!mobile) {
            for (let n = 0; n < 11; n++)
              band(i + (n + 0.12) / 11, R + 0.75, R + 0.29, y + h - 0.81, y + h - 0.6, edge, 0.052)
          }
        } else if (exposed) {
          band(i, R + 0.32, R - 0.3, y + h - 0.46, y + h, 0xd5b698)
          if (rnd() < 0.28) band(i - 0.085, R + 0.18, R - 1, y, y + 4 + rnd() * 3, limestone, 0.2)
        }
        // Vault floors and radial corridor walls between successive arcades.
        if (R > 74.5) {
          const floor = R === 94.5 ? 88 : R === 88 ? 81 : 74.5
          band(i, R - 0.18, floor, y + h - 0.9, y + h, color(c, 0.47))
          band(i - 0.065, R - depth, floor, y, y + h, 0x724f3b, 0.13)
        }
        if (j === 0 && f) {
          for (let m = -5; m <= 5; m += mobile ? 2 : 1)
            b.box(...pos((m * r) / 5, 2, -0.42), 0.055, 3.36, 0.055, 0x4a423a)
          band(i, R - 0.39, R - 0.48, 3.5, 3.66, 0x574b40)
        }
      }
      if ((front || R === 88) && count === 3 && e >= 0) {
        const top = 48.5
        let tint = color(limestone, 0.78 + rnd() * 0.24)
        if (i % 2 === 0) {
          band(i, R, R - depth, 35.5, 39, tint)
          band(i, R, R - depth, 42.7, top, tint)
          for (let k of [0, 0.665]) band(i + k, R, R - depth, 39, 42.7, tint, 0.335)
        } else band(i, R, R - depth, 35.5, top, tint)
        if (front) {
          band(i - 0.092, R + 0.42, R, 35.5, 47, edge, 0.184)
          band(i, R + 0.69, R - 0.48, 36, 36.47, edge)
          band(i - 0.12, R + 0.67, R - 0.1, 46.38, 47.08, edge, 0.24)
          if (i % 2 === 0) {
            for (const q of [0.307, 0.647]) band(i + q, R + 0.19, R - 0.02, 38.86, 42.99, edge, 0.042)
            for (const q of [38.8, 42.71]) band(i + 0.29, R + 0.34, R - 0.1, q, q + 0.25, edge, 0.42)
          }
          band(i, R + 0.7, R, 47, 47.25, 0x9e8062)
          band(i, R + 0.53, R - 0.2, 45.6, 46.2, edge)
          band(i, R + 0.87, R - 2.8, 47.3, 48.5, edge)
          for (let k of [0.18, 0.49, 0.8])
            band(i + k - 0.05, R + 1.04, R - 0.1, 43.8, 44.7, limestone, 0.1)
          band(i, R - 2.6, 86, 35.5, 36.6, mortar)
          band(i - 0.08, R - 2, 86, 36, 47.4, 0xb29376, 0.16)
        }
      } else if (core || front) {
        let y = [0, 12.5, 24, 35.5][count]
        for (let k = 0; k < 5; k++)
          band(i + k * 0.2, R - 0.3, R - depth, y, y + rnd() * (core ? 1.25 : 3.4) + 0.1, 0xb08b69, 0.2)
      }
    }
    // Eroded ribs, exposed radial passageways, stair runs and restored seating.
    const restored = i >= 71 || i < 6
    band(i, 73.9, 43.1, 0.28, 5.5, 0x9e7458)
    band(i, 44.2, 42.6, 4.6, 6.9, limestone)
    if (restored) {
      for (let j = 0; j < 30; j++) {
        const h = 7 + j * 0.49
        const r = 44 + j * 0.93
        band(i, r + 1, r, h - 0.7, h, (i + j) % 4 ? edge : limestone)
        if (i % 5 === 0) {
          band(i, r + 0.52, r, h - 0.4, h + 0.21, 0xc4a080, 0.37)
          band(i, r + 0.95, r + 0.52, h - 0.17, h + 0.42, 0xd8b896, 0.37)
        }
      }
    } else {
      for (let j = 0; j < 8; j++) {
        let r = 44 + j * 3.67,
          h = 7 + j * 1.93 + 0.8 * Math.sin(i * 0.92) + rnd() * 1.8
        if (j % 3 !== 1) band(i, r + 1.24, r, 5.42, h - 1.3, 0x936b53)
        band(i - 0.16, r + 3.74, r, 5.41, h, color(0xcdac88, 0.66 + rnd() * 0.5), 0.32)
        if (i % 6 === 0 || i % 13 === 0) band(i + 0.17, r + 3.74, r, 5.42, h - 0.72, 0xac8871, 0.66)
        // Staggered caps break up the eroded masonry ribs.
        const chip = 0.18 + 0.18 * Math.sin(i * 9 + j)
        band(i - 0.14, r + 1.54, r + 0.1, h - 0.03, h + chip, 0xcfac83, 0.22)
        if (j % 2 === 0) band(i - 0.07, r + 3.72, r + 2.21, h - 0.08, h + 0.59, 0x98705b, 0.2)
        if (j === 7 && i % 4 !== 2) band(i, 73, 70.55, 5.41, 24 + rnd() * 4, mortar, 0.4 + rnd() * 0.6)
      }
    }
  }
  // Substructure of the partially uncovered arena.
  for (let i = 0; i < 128; i++) {
    let k = (i * 80) / 128
    b.face([[0, 0.21, 0], ellipse(k, 0.21, 43), ellipse(k + 0.625, 0.21, 43)], 0x483422)
    if (Math.cos(k * step) > 0.55)
      b.face(
        [
          ellipse(k, 6.5, 42.8),
          ellipse(k + 0.625, 6.5, 42.8),
          origin(23.36, 6.5, Math.sin((k + 0.625) * step) * 26.4),
          origin(23.36, 6.5, Math.sin(k * step) * 26.4),
        ],
        0xdab384,
      )
    if (i % 2) b.box(...ellipse(k, 7.4, 43), 0.055, 1.18, 0.055, 0x413c36)
    for (const level of [7.42, 7.98])
      b.face(
        [
          ellipse(k, level, 43),
          ellipse(k + 0.625, level, 43),
          ellipse(k + 0.625, level + 0.07, 43),
          ellipse(k, level + 0.07, 43),
        ],
        0x544332,
      )
  }
  // Seven service passages to each side of the central route. Wall breaks
  // and individual lift pits are illustrative, not an archaeological survey.
  const slab = (x, y, z, w, h, d, c) => b.box(...origin(x, y, z), w, h, d, c, 0.362)
  const iron = 0x55463a
  for (const side of [-1, 1]) {
    for (let j = 0; j <= 7; j++) {
      const z = side * (2.25 + j * 3.12)
      const end = 41.8 * Math.sqrt(1 - (z / 26) ** 2)
      for (let x = -end; x < Math.min(23, end); x += 3.24) {
        const span = Math.min(3.25, Math.min(23, end) - x)
        const h = (j === 0 ? 4.3 : 2.15) + 1.42 * rnd()
        const tint = pick([0x96624b, 0xbd8865, 0xc2997d, 0xa67354])
        slab(x + span / 2, h * 0.5, z, span, h, 0.82, tint)
        slab(x + span / 2, h + 0.06, z, span, 0.21, 0.93, 0xd5b690)
        if (j < 7 && x + span > -end + 3 && rnd() > 0.55) {
          slab(x, h * 0.38, z + 1.56 * side, 0.65, h * 0.76, 2.4, tint)
          slab(x, h * 0.8, z + 1.56 * side, 0.72, 0.22, 2.4, limestone)
        }
        if (j === 0) {
          slab(x, 2.65, z - side * 0.53, 0.83, 5.3, 0.52, 0xb08768)
          slab(x, 5.26, z - side * 0.53, 1.02, 0.26, 0.85, limestone)
        }
      }
    }
    // Raised walkway across the hypogeum with slender metal railings.
    slab(-8, 5.73, side * 1.15, 63, 0.094, 0.1, iron)
    slab(-8, 5.22, side * 1.15, 63, 0.065, 0.065, iron)
    for (let x = -39; x < 24; x += 1.8) slab(x, 5.18, side * 1.15, 0.09, 1.14, 0.09, iron)
    for (let x = -37; x < 24; x += 4.2) slab(x, 2.35, side * 0.95, 0.22, 4.4, 0.22, iron)
  }
  slab(-8, 4.47, 0, 63, 0.31, 2.6, 0xb38a61)
  for (let j = 0; j < 102; j++)
    slab(-39 + j * 0.612, 4.645, 0, 0.597, 0.06, 2.58, j % 3 ? 0xdabe93 : 0xc9a679)
  slab(23.4, 3.3, 0, 0.4, 6.4, 44, 0xad845c)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 11; j++) slab(23.52, 7, side * (0.75 + j * 2), 0.08, 1.06, 0.08, iron)
    slab(23.52, 7.5, side * 10.9, 0.085, 0.085, 21.3, iron)
  }
  for (let end of [41.92, 79.02])
    for (let j = 0; j < 12; j++) {
      const u = end + (end < 50 ? -1 : 1) * j * 0.153
      band(u, 94 - j * 0.55, 80, 0.45, 46 - j * 3.8, 0xb99070, 0.17)
    }
}
function triumph(b, l, text) {
  const [x, z] = l.xyz,
    h = l.height,
    triple = h > 19,
    a = triple ? 0.226 : -1.177,
    fn = local(x, z, a),
    y = ridge(x, z),
    w = triple ? 25.6 : 14.4,
    d = triple ? 6.96 : 6.72
  const p = (u, v, t) => fn(u, v + y, t)
  const slab = (u, v, t, width, height, depth, c) =>
    b.box(...p(u, v + height / 2, t), width, height, depth, c, a)
  const openings = triple
    ? [
        [-8.2, 1.74, 5.8],
        [0, 3.2, 8.5],
        [8.2, 1.74, 5.8],
      ]
    : [[0, 2.68, 5.8]]
  let at = -w / 2
  for (let [u, r, e] of openings) {
    slab((at + u - r) / 2, -0.5, 0, u - r - at, h * 0.68 + 0.5, d, limestone)
    arch(b, (i, j, k) => p(u + i, j, k + d * 0.5), 0, h * 0.68, r, d, limestone, e, true)
    at = u + r
  }
  slab((at + w / 2) * 0.5, -0.5, 0, w / 2 - at, h * 0.68 + 0.5, d, limestone)
  slab(0, h * 0.68, 0, w, h * 0.32, d, limestone)
  for (let k of [0.65, 0.686, 0.95, 0.985]) slab(0, h * k, 0, w + 0.7, 0.35, d + 0.74, edge)
  for (let s of [-1, 1]) {
    for (let u of triple ? [-11.46, -4.84, 4.84, 11.46] : [-6.1, -3.55, 3.55, 6.1]) {
      let t = s * (d / 2 + 0.56)
      slab(u, 0, t, 1.6, h * 0.175, 1.5, limestone)
      b.cylinder(...p(u, h * 0.175, t), 0.57, h * 0.44, 0xeacf9e, 14, 0.46)
      // Plinth, mouldings and projecting leafy capitals.
      slab(u, h * 0.61, t, 1.4, h * 0.08, 1.44, limestone)
      for (const [level, width] of [
        [0, 1.8],
        [0.16, 1.86],
        [0.19, 1.34],
        [0.593, 1.24],
        [0.674, 1.66],
      ])
        slab(u, level * h, t, width, 0.19, width, edge)
      const cap = (x, v, z) => p(u + x, h * 0.61 + (v - 9.21) * h * 0.073, t + s * (z + 0.18))
      capital(b, cap, 0, 2)
      for (let k = -3; k <= 3; k++) {
        const angle = k * 0.405
        const shaft = (radius, height, theta) =>
          p(u + radius * Math.sin(theta), h * height, t + s * radius * Math.cos(theta))
        b.face(
          [
            shaft(0.58, 0.21, angle - 0.07),
            shaft(0.58, 0.21, angle + 0.07),
            shaft(0.48, 0.589, angle + 0.07),
            shaft(0.48, 0.589, angle - 0.07),
          ],
          0xc7a67b,
        )
      }
      if (triple) {
        slab(u, h * 0.7, t - 0.34 * s, 1.34, 0.84, 1.52, edge)
        b.cylinder(...p(u, h * 0.7 + 0.84, t), 0.6, 2.3, mortar, 7, 0.46)
        b.cylinder(...p(u, h * 0.7 + 3.14, t), 0.32, 0.64, limestone, 7, 0.26)
      }
    }
    const face = (u, v, relief) => p(u * s, v, s * (d / 2 + relief))
    const width = triple ? 8.32 : 8.1,
      height = triple ? 3.85 : 3.03,
      mid = h * 0.822
    for (const end of [-1, 1]) {
      slab(0, mid + (end * height) / 2, s * (d / 2 + 0.12), width + 0.33, 0.16, 0.28, edge)
      slab((end * width) / 2, mid - height / 2, s * (d / 2 + 0.12), 0.16, height, 0.28, edge)
    }
    if (triple || s === 1)
      text.add((u, v) => face(u, mid + v, 0.04), width - 0.14, height - 0.21, triple)
    if (triple) {
      for (let u of [-9.3, -7.14, 7.14, 9.3]) roundel(b, face, u, 10.47, 0.035, 1.045, edge)
      for (let u of [-8.48, -6.85, 6.85, 8.48]) {
        slab(u, 15.3, s * (d / 2 + 0.09), 1.43, 3.94, 0.17, 0xab8b69)
        slab(u, 15.45, s * (d / 2 + 0.2), 1.24, 3.64, 0.14, 0xe9d6b6)
        for (let q = 0; q < 4; q++)
          slab(
            u - 0.42 + q * 0.28,
            15.72,
            s * (d / 2 + 0.31),
            0.19,
            1.8 + Math.sin(q * 4 + u) * 0.7,
            0.16,
            0xd3bc99,
          )
      }
    }
    for (let i = 0; i < 49; i++)
      slab(((i - 24) * w) / 50, h * 0.679, s * (d / 2 + 0.25), w / 80, 0.19, 0.28, edge)
  }
  // Deeply recessed panels on the underside of the main barrel vault.
  const [, radius, spring] = openings[triple ? 1 : 0]
  for (let i = 0; i < 13; i++)
    for (let k = 0; k < 6; k++) {
      const panel = (t, v, r) =>
        p(
          Math.cos(((i + t) * Math.PI) / 13) * r,
          spring + Math.sin(((i + t) * Math.PI) / 13) * r,
          ((k + v) / 6 - 0.5) * d,
        )
      const loop = (gap, r) =>
        [
          [gap, gap],
          [1 - gap, gap],
          [1 - gap, 1 - gap],
          [gap, 1 - gap],
        ].map(([t, v]) => panel(t, v, r))
      const outer = loop(0.04, radius - 0.12),
        inner = loop(0.18, radius - 0.046)
      for (let j = 0; j < 4; j++)
        b.face([outer[j], outer[(j + 1) % 4], inner[(j + 1) % 4], inner[j]], edge)
    }
}
export function monuments(d, scene) {
  const b = new Batch(),
    text = inscriptions()
  for (let l of d.landmarks) {
    if (l.id === 'relation/1834818') arena(b)
    else triumph(b, l, text)
    b.end(l)
  }
  text.mount(scene)
  return b.mesh(finish(travertine(), 'monument'), scene)
}

// Extant north aisle, aligned to OSM relation 1841123.
export function forum(parent, sights) {
  let b = new Batch()
  const brick = 0xbc805a
  let a = 0.426,
    fn = local(-322.53, -198.86, a),
    y = ridge(-322.53, -198.86)
  for (let u of [-28, 0, 28]) {
    const f = (i, h, k) => fn(i + u, h, 10 + k)
    arch(b, f, y, 27, 11.72, 21, brick, 13, true)
    for (let sign of [-1, 1]) {
      let t = u + sign * 12.91
      b.box(...fn(t, y + 12.4, -0.5), 2.48, 29.1, 21, brick, a)
      b.box(...fn(t, y + 12.4, 10.33), 2.62, 29.8, 1.72, mortar, a)
      b.box(...fn(t, y + 13.2, 10.33), 3.14, 0.78, 2.33, edge, a)
    }
    b.box(...fn(u, y + 5.4, -10.26), 24, 15, 1.8, brick, a)
    // Deep niches and corbels across the remaining north aisle.
    for (const offset of [-8, -4, 0, 4, 8]) {
      const centre = u + offset
      b.box(...fn(centre, y + 7.1, -9.28), 2.56, 6.4, 0.26, 0x653823, a)
      for (const side of [-1, 1]) {
        b.box(...fn(centre + side * 1.35, y + 3.8, -8.98), 0.84, 0.5, 1.2, limestone, a)
        b.cylinder(...fn(centre + side * 1.35, y + 4, -8.84), 0.31, 6.49, 0xc19470, 8, 0.24)
      }
      b.box(...fn(centre, y + 10.49, -8.99), 3.6, 0.43, 0.96, mortar, a)
    }
    for (let k = -1; k <= 1; k++) {
      b.box(...fn(u + k * 7.8, y + 17, -10.26), 1.76, 8.8, 1.8, brick, a)
      b.box(...fn(u + k * 7.8, y + 23.5, -10.26), 8, 6.9, 1.8, brick, a)
    }
    for (let k = 0; k < 14; k++)
      b.box(
        ...fn(u + k * 2 - 13, y + 26.5, -0.24),
        2.06,
        1 + rnd() * 2,
        21,
        color(brick, 0.67 + rnd() * 0.45),
        a,
      )
    // Recessed coffering below the vault barrels.
    for (let j = 0; j < 14; j++)
      for (let k = 0; k < 8; k++) {
        let v = (t, z, r) =>
          f(Math.cos((t * Math.PI) / 14) * r, y + 13 + Math.sin((t * Math.PI) / 14) * r, -z * 2.51)
        const octagon = (size, r) =>
          Array.from({ length: 8 }, (_, i) => {
            const a = ((i + 0.5) * tau) / 8
            return v(j + 0.5 + size * Math.cos(a), k + 0.5 + size * Math.sin(a), r)
          })
        const L = octagon(0.51, 11.16),
          R = octagon(0.37, 11.49)
        for (let q = 0; q < 8; q++)
          b.face([L[q], L[(q + 1) % 8], R[(q + 1) % 8], R[q]], color(mortar, q % 2 ? 0.99 : 0.83))
        b.face(R, 0x79432e, null, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7])
      }
  }
  b.end(sights.get('relation/1841078'))
  // Temple of Venus and Roma. The remaining apse faces the amphitheatre.
  fn = local(-210, -70, 0.366)
  y = ridge(-210, -70)
  const v = (angle, phi, r) =>
    fn(
      -Math.sin(angle) * Math.cos(phi) * r,
      y + 12 + Math.sin(phi) * r,
      Math.cos(angle) * Math.cos(phi) * r,
    )
  for (let j = 0; j < 30; j++) {
    const u = (Math.PI * j) / 30,
      w = u + Math.PI / 30
    for (let radius of [10, 12.45]) {
      let p = v(u, 0, radius),
        q = v(w, 0, radius)
      b.face([[p[0], y - 1, p[2]], [q[0], y - 1, q[2]], q, p], brick)
      for (let k = 0; k < 12; k++) {
        const t = (k * Math.PI) / 24,
          m = t + Math.PI / 24
        b.face(
          [v(u, t, radius), v(w, t, radius), v(w, m, radius), v(u, m, radius)],
          color(brick, 0.8 + rnd() * 0.35),
        )
      }
    }
    if (j % 3 === 1) {
      const pedestal = fn(-9 * Math.sin(u), y, 9 * Math.cos(u))
      b.cylinder(...pedestal, 0.38, 10.64, 0x874539, 10, 0.33)
      b.cylinder(pedestal[0], y + 10.52, pedestal[2], 0.5, 0.56, limestone, 9, 0.68)
    }
    // Nested coffers step back into the curved soffit of the eastern apse.
    if (j % 2 === 0)
      for (let k = 0; k < 7; k++) {
        const diamond = (scale, r) =>
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ].map(([dx, dy]) =>
            v(((j + 1 + scale * dx) * Math.PI) / 30, ((k + 0.5 + scale * dy * 0.5) * Math.PI) / 16, r),
          )
        const outer = diamond(0.98, 9.56),
          inner = diamond(0.61, 9.83)
        for (let m = 0; m < 4; m++)
          b.face([outer[m], outer[(m + 1) % 4], inner[(m + 1) % 4], inner[m]], m < 2 ? mortar : 0x9a5940)
        b.face(inner, 0x713826)
      }
  }
  for (let s of [-1, 1]) {
    b.box(...fn(-5, y + 9.5, s * 11.4), 9, 21, 2.7, brick, 0.366)
    b.box(...fn(-1, y + 7, s * 12.8), 4.4, 15, 2.8, brick, 0.366)
    for (let j = -7; j < 9; j++) {
      let x = 4.22 * j,
        h = j % 3 === 2 ? 6 : 1
      if (s === 1 && j < 4) continue
      b.cylinder(...fn(x, y - 1, s * 22), 1.18, 1.76, limestone)
      b.cylinder(...fn(x, y + 0.76, s * 22), 0.73, h, 0xb3a394)
      b.cylinder(...fn(x, y + 0.75, s * 22), 0.98, 0.29, edge)
      b.cylinder(...fn(x, y + 1.04, s * 22), 0.82, 0.18, mortar)
    }
  }
  b.end(sights.get('relation/1841091'))
  return b.mesh(finish(stone), parent)
}
