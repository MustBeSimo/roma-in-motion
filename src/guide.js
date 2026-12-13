import { features, places } from './heritage.json'

// Short original reading notes. The sources are linked from the corresponding cards.
const park = 'https://colosseo.it/en/'
const tourism = 'https://www.turismoroma.it/en/'
const notes = {
  Q10285: [
    'Read the outer wall from bottom to top. The plain Tuscan columns give way to Ionic scrolls, then Corinthian foliage. Look for rectangular windows at the top.',
    'Below the arena, 14 corridors flank a central passage. Winches and lifts once brought people and animals up through trapdoors in the floor.',
    park + 'marvels/the-underground-levels-of-the-colosseum/',
  ],
  Q5786: [
    'Look above the two side openings. The circular reliefs are older than the arch itself.',
    'Sculptors reused reliefs from the reigns of Trajan, Hadrian and Marcus Aurelius alongside scenes created for Constantine. The monument was dedicated in AD 315.',
    park + 'area/arch-of-constantine-and-meta-sudans/',
  ],
  Q723887: [
    'Domitian commemorated his brother Titus with a single marble arch on the rise towards the Palatine.',
    'The dedication faces the Colosseum. Inside the passage, reliefs show a procession carrying objects taken from the Temple in Jerusalem. Look up for the recessed panels of the vaulted ceiling.',
    park + 'marvels/arch-of-titus/',
  ],
  Q430792: [
    'Two sanctuaries shared this platform. One faced the Colosseum and the other looked out over the Roman Forum.',
    'Hadrian designed the temple for Venus Felix and Roma Aeterna. The two chambers stood back to back. Antoninus Pius completed the building in AD 141.',
    park + 'marvels/temple-of-venus-and-roma/',
  ],
  Q371921: [
    'The three great vaults visible today once ran along just one side of the basilica.',
    'Maxentius began construction in AD 308 on ground that had housed spice stores. Constantine completed the basilica. The recessed patterns overhead are called coffers.',
    park + 'marvels/basilica-of-maxentius/',
  ],
  Q622438: [
    'Under the park on the Oppian Hill lie rooms of Nero’s Golden House. The pin marks the entrance.',
    'Nero’s palace extended across several hills. Painted plaster, precious stones, gilding and coloured marble decorated its rooms. The underground rooms are outside the surface model.',
    park + 'area/domus-aurea/',
  ],
  Q1232473: [
    'The gladiators who trained here could reach the Colosseum through a covered passage.',
    'Built under Domitian in the late first century, this school had its own elliptical arena. Around 3,000 spectators could watch training sessions from the stands.',
    tourism + 'places/ludus-magnus',
  ],
  Q605721: [
    'This medieval tower served its owners as both a residence and a fortress on the edge of the Forum.',
    'Earthquakes repeatedly damaged the tower. A major restoration took place in the late 1600s under Pope Alexander VIII.',
    tourism + 'node/1096',
  ],
}

const title = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const placeName = (q, info) => (q === 'Q1570519' ? 'Base of the Colossus of Nero' : info.name)
const path = (s) => encodeURIComponent(s.replaceAll(' ', '_'))
export function directory(data, sights) {
  const all = new Map(data.buildings.map((f) => [f.id, f]))
  for (const [id, name, x, z, year] of data.sights) {
    if (!all.has(id)) all.set(id, { id, name, year, c: [x, z], type: 'Historic site' })
  }
  for (const [id, sight] of sights) all.set(id, sight)
  const records = new Map()
  for (const [id, q] of Object.entries(features)) {
    const f = all.get(id)
    if (!f || !f.c) continue
    const info = places[q]
    const name = f.label || placeName(q, info)
    const entry = {
      f,
      q,
      name,
      sub: info.local || f.type || f.name || 'Wikidata',
      keywords: [name, f.name, info.name, info.local, q].join(' '),
    }
    const existing = records.get(q)
    if (!existing || (!existing.f.name && f.name) || (f.area || 0) > (existing.f.area || 0))
      records.set(q, entry)
  }
  const order = Object.keys(notes)
  return [...records.values()].sort(
    (a, b) =>
      (notes[a.q] ? order.indexOf(a.q) : 99) - (notes[b.q] ? order.indexOf(b.q) : 99) ||
      a.name.localeCompare(b.name, 'en'),
  )
}

export function reading(f, esc, link) {
  const q = features[f.id]
  if (!q) return null
  const info = places[q]
  const [lead, history, url] = notes[q] || []
  const intro = lead || (info.intro && title(info.intro).replace(/\.?$/, '.')) || info.name
  const facts = [
    ['Italian name', info.local],
    ['Style', info.style],
    ['Materials', info.materials],
    ['Architect', info.architect],
  ]
    .filter(([, value]) => value && value !== f.label && value !== info.name)
    .map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + esc(title(value)) + '</dd></div>')
    .join('')
  const links = [
    link('https://www.wikidata.org/wiki/' + q, 'Wikidata'),
    info.en && link('https://en.wikipedia.org/wiki/' + path(info.en), 'Wikipedia'),
    info.it && link('https://it.wikipedia.org/wiki/' + path(info.it), 'Italiano'),
    info.commons && link('https://commons.wikimedia.org/wiki/Category:' + path(info.commons), 'Photos'),
    url && link(url, url.startsWith(park) ? 'Park guide' : 'Turismo Roma'),
    q === 'Q10285' && link('https://the-colosseum.net/wp/en/description/', 'Architecture'),
  ].filter(Boolean)
  return {
    title: placeName(q, info),
    intro: esc(intro),
    more:
      (history ? '<p>' + esc(history) + '</p>' : '') +
      (facts ? '<dl>' + facts + '</dl>' : '') +
      '<small>Open data · ' +
      esc(q) +
      '</small><div class="sources">' +
      links.join('') +
      '</div>',
  }
}
