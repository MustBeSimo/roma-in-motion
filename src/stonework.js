// Local texture generation keeps the scene portable and leaves the city's random sequence alone.
import { canvas, texture, finish, Batch, mobile, color, tau } from './model.js'

export function travertine() {
  const size = mobile ? 512 : 1024,
    ctx = canvas(size)
  let seed = 417
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  ctx.scale(size / 1024, size / 1024)
  ctx.fillStyle = '#8c8070'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let j = 0; j < 12; j++) {
    let y = (j * 1024) / 12,
      h = 1024 / 12
    for (let x = -rand() * 155; x < 1024;) {
      const w = 100 + rand() * 121,
        s = 213 + rand() * 33
      ctx.fillStyle = 'rgb(' + [s, s - 2, s - 7] + ')'
      ctx.fillRect(x + 0.7, y + 0.6, w - 0.9, h - 1.2)
      ctx.fillStyle = '#fff7de9e'
      ctx.fillRect(x + 1, y + 1, w - 1, 1.6)
      ctx.fillStyle = '#60452e32'
      ctx.fillRect(x + 1, y + h - 2.6, w - 1, 2.6)
      // Chipped edges, small depressions and traces of the removed metal clamps.
      for (let k = 0; k < 32; k++) {
        const px = x + w * rand(),
          py = y + (k < 12 ? 0 : h * rand())
        ctx.fillStyle = 'rgba(71,47,32,' + (0.05 + rand() * 0.38) + ')'
        ctx.fillRect(px, py, rand() * 7, rand() * 3)
      }
      if (rand() < 0.28) {
        let px = x + w * (0.24 + 0.54 * rand()),
          py = y + rand() * h,
          r = 2.4 + rand() * 6.1
        ctx.fillStyle = '#fff8e6bd'
        ctx.fillRect(px - r, py + r * 0.65, 2 * r, r * 0.45)
        const shade = ctx.createRadialGradient(px, py, 0, px, py, r * 1.7)
        shade.addColorStop(0, '#332416')
        shade.addColorStop(0.5, '#695949d9')
        shade.addColorStop(1, '#61544300')
        ctx.fillStyle = shade
        ctx.fillRect(px - 2 * r, py - 2 * r, 4 * r, 4 * r)
      }
      x += w
    }
  }
  for (let k = 0; k < 440; k++) {
    const x = rand() * 1024,
      y = rand() * 1024,
      r = rand() * 52 + 5
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, k % 4 === 0 ? '#4b382b40' : '#6757471f')
    g.addColorStop(1, '#67574700')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const img = ctx.getImageData(0, 0, size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    let d = (rand() - 0.5) * 40
    for (let k = i; k < i + 3; k++) img.data[k] += d
  }
  ctx.putImageData(img, 0, 0)
  return texture(ctx)
}

// A local facade frame takes horizontal distance, height and relief depth.
export function roundel(b, face, cx, cy, depth, r, stone) {
  const n = mobile ? 12 : 22
  const at = (i, k, d) =>
    face(cx + Math.cos((i * tau) / n) * r * k, cy + Math.sin((i * tau) / n) * r * k, depth + d * r)
  for (let j = 0; j < n; j++) {
    b.face([at(j, 1, 0), at(j + 1, 1, 0), at(j + 1, 0.9, 0.13), at(j, 0.9, 0.13)], stone)
    b.face(
      [at(j, 0.9, 0.13), at(j + 1, 0.9, 0.13), at(j + 1, 0.78, 0.05), at(j, 0.78, 0.05)],
      color(stone, 0.69),
    )
    b.face([at(j, 0.78, 0.05), at(j + 1, 0.78, 0.05), at(0, 0, 0.09)], color(stone, 0.86))
  }
}
export function capital(b, p, y, tier) {
  const chalk = 0xffeacc
  const quad = (l, r, h, d) =>
    b.face(
      [p(l, y + h, d), p(r, y + h, d), p(r, y + h + 0.12, d + 0.08), p(l, y + h + 0.12, d + 0.08)],
      chalk,
    )
  quad(-0.88, 0.88, 9.99, 0.77)
  if (!tier) return
  if (tier === 1) {
    for (const sign of [-1, 1]) roundel(b, p, sign * 0.64, y + 9.74, 0.78, 0.265, chalk)
  } else {
    // Fan-shaped leaves under the lip of the Corinthian capital.
    for (let k = -3; k <= 3; k++) {
      let x = k * 0.225
      const tip = p(x, y + 9.96, 0.88 - Math.abs(x) * 0.24)
      const root = p(x * 0.56, y + 9.13, 0.53)
      const centre = p(x * 0.89, y + 9.65, 0.92 - Math.abs(x) * 0.26)
      for (const sign of [-1, 1])
        b.face([root, p(x + sign * 0.14, y + 9.66, 0.68), tip, centre], sign === 1 ? chalk : 0xe8cb9f)
    }
  }
}

// The Constantinian dedication follows the inscription tag on OSM way 23590989.
// The eastern face of Titus carries CIL VI 945. Text is drawn into one small atlas.
export function inscriptions() {
  const c = canvas(1024),
    b = new Batch()
  c.fillStyle = '#e6d6b9'
  c.fillRect(0, 0, 1024, 1024)
  const texts = [
    [
      'IMP · CAES · FL · CONSTANTINO · MAXIMO',
      'P · F · AVGVSTO · S · P · Q · R',
      'QVOD · INSTINCTV · DIVINITATIS · MENTIS',
      'MAGNITVDINE · CVM · EXERCITV · SVO',
      'TAM · DE · TYRANNO · QVAM · DE · OMNI · EIVS',
      'FACTIONE · VNO · TEMPORE · IVSTIS',
      'REM · PVBLICAM · VLTVS · EST · ARMIS',
      'ARCVM · TRIVMPHIS · INSIGNEM · DICAVIT',
    ],
    ['SENATVS', 'POPVLVSQVE · ROMANVS', 'DIVO · TITO · DIVI · VESPASIANI · F', 'VESPASIANO · AVGVSTO'],
  ]
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  texts.forEach((lines, j) => {
    c.font = (j ? 84 : 47) + 'px Georgia, serif'
    lines.forEach((line, i) => {
      let y = 512 * j + 26 + ((i + 0.5) * 460) / lines.length
      c.fillStyle = '#fff9ed'
      c.fillText(line, 512, y + 3, 945)
      c.fillStyle = '#615345'
      c.fillText(line, 512, y, 945)
    })
  })
  return {
    add(p, w, h, triple) {
      let t = triple ? 0.5 : 0
      b.face([p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2)], 0xffffff, [
        [0, t + 0.002],
        [1, t + 0.002],
        [1, t + 0.498],
        [0, t + 0.498],
      ])
    },
    mount(parent) {
      b.mesh(finish(texture(c, false)), parent, false)
    },
  }
}
