import { directory, reading } from './guide'
import { getNotices } from './notices'
import * as T from 'three'
import {
  createElement,
  Layers,
  Video,
  ChevronDown,
  ChevronUp,
  Maximize,
  Minimize,
  Plus,
  Minus,
  LocateFixed,
  Play,
  Pause,
  CloudLightning,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  MapPin,
  Landmark,
  Columns3,
  Castle,
  Map as MapIcon,
  X,
  TrainFront,
  Car,
  BusFront,
  Scan,
  BookOpen,
  Orbit,
  Move,
  Focus,
  ExternalLink,
  Building2,
  Info,
  Tags,
  Route,
} from 'lucide'
import { mobile, touchLayout, V, ridge, night, clamp, smooth, mix } from './model'
import { makeRenderer, glow } from './renderer'
import { city } from './city'
import { monuments, forum } from './monuments'
import { transit, subway } from './transit'
import { weather } from './weather'
import { navigator3d, presets } from './camera'
const icons = {
  Layers,
  Video,
  ChevronDown,
  ChevronUp,
  Maximize,
  Minimize,
  Plus,
  Minus,
  LocateFixed,
  Play,
  Pause,
  CloudLightning,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  MapPin,
  Landmark,
  Columns3,
  Castle,
  Map: MapIcon,
  X,
  TrainFront,
  Car,
  BusFront,
  Scan,
  BookOpen,
  Orbit,
  Move,
  Focus,
  ExternalLink,
  Building2,
  Info,
  Tags,
  Route,
}
const icon = (name) => createElement(icons[name], { 'aria-hidden': 'true' }).outerHTML
const $ = (id) => document.getElementById(id)
const click = (id, fn) => ($(id).onclick = fn)
const esc = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
document.querySelectorAll('[data-i]').forEach((t) => (t.outerHTML = icon(t.dataset.i)))
document.querySelectorAll('button[title]').forEach((t) => t.setAttribute('aria-label', t.title))
const link = (href, s) =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer">${s} ${icon('ExternalLink')}</a>`
const feedLink = link(
  'https://romamobilita.it/sistemi-e-tecnologie/open-data/',
  'Roma Servizi per la Mobilità',
)
const panel = $('panel'),
  card = $('card'),
  clock = $('hours'),
  canvas = $('scene')
const state = {
  labels: true,
  traffic: true,
  cars: true,
  metro: false,
  storm: false,
  hour: 18.25,
  playing: false,
}
let opened = '',
  selected = null,
  time = 0,
  tween,
  returnTo,
  notices
const embedded = $('snapshot')
const mapUrl = embedded
  ? URL.createObjectURL(new Blob([embedded.textContent], { type: 'application/json' }))
  : './roma.json'
const data = embedded ? JSON.parse(embedded.textContent) : await (await fetch(mapUrl)).json()
let r
try {
  r = makeRenderer(canvas)
} catch (err) {
  $('loading').innerHTML =
    '<span>WebGL 2 is unavailable</span><p>Enable graphics acceleration and reopen the map.</p>'
  throw err
}
const { scene, camera, world } = r
const { targets, lamps } = city(data, world)
const hero = monuments(data, world)
const map = navigator3d(canvas, camera, tap, () => {
  $('stop').hidden = true
})
const kind = {
  1834818: ['Colosseum', 'Flavian Amphitheatre', 'Landmark', 48.5, 4, 390],
  23590989: ['Arch of Constantine', 'Triumphal arch', 'Columns3', 21, null, 125],
  23913953: ['Arch of Titus', 'Triumphal arch', 'Columns3', 15.4, null, 113],
  1841091: ['Temple of Venus and Rome', 'Archaeological site', 'Landmark', null, null, 294],
  1841078: ['Basilica of Maxentius', 'Archaeological site', 'Columns3', null, null, 262],
  1899644: ['Torre dei Conti', 'Medieval tower', 'Castle', 29, null, 146],
  13119048948: ['Domus Aurea', 'Ancient palace', 'Landmark', null, null, 227],
  1894844: ['Ludus Magnus', 'Gladiator training school', 'Columns3', null, null, 192],
}
const sights = new Map()
for (let [id, name, x, z, year] of data.sights) {
  const n = id.split('/')[1],
    meta = kind[n]
  if (!meta) continue
  let [label, type, symbol, height, levels, range] = meta
  if (n === '1834818') x = z = 0
  sights.set(id, {
    id,
    name,
    c: [x, z],
    label,
    type,
    symbol,
    height,
    levels,
    range,
    year: n === '1894844' ? null : year,
  })
}
targets.push(forum(world, sights))
const places = directory(data, sights)
const pins = []
function pin(f, txt, symbol, pos, cls = '', action = () => select(f)) {
  let el = document.createElement('button')
  el.className = 'marker ' + cls
  el.innerHTML = icon(symbol) + esc(txt) + '<span class="anchor"></span>'
  el.onclick = action
  el.hidden = true
  $('labels').append(el)
  let item = { el, f, pos, cls, width: 0 }
  if (cls === 'located') pins.unshift(item)
  else pins.push(item)
  return item
}
const main = sights.get('relation/1834818')
pin(main, main.label, 'Landmark', V(0, 45, 0), 'hero')
for (let f of sights.values())
  if (f !== main) pin(f, f.label, f.symbol, V(f.c[0], ridge(...f.c) + (f.height || 7), f.c[1]))
const metro = subway(data)
for (let [name, p] of metro.stations)
  pin(null, 'Colosseo · ' + name, 'TrainFront', p, 'rail', () => map.focus(p.x, p.z, 0, 320))
const motion = transit(data, scene, updateTraffic)
const rain = weather(scene, camera)
const lights = glow(world, lamps, 0xffc26f, 17),
  pools = glow(
    world,
    lamps.map(([x, y, z]) => [x, y - 5.26, z]),
    0xffb256,
    34,
  )
const ray = new T.Raycaster()
function tap(p) {
  if (opened) {
    hidePanel()
    return
  }
  ray.setFromCamera(p, camera)
  const hit = ray.intersectObjects([hero, ...targets], false)[0]
  const b = hit?.object.userData.refs.find(([n]) => n > hit.faceIndex)?.[1]
  if (!b) {
    select(null)
    return
  }
  if (b.id === 'way/131359031') {
    select(sights.get('relation/1841091'))
    return
  }
  select(sights.get(b.id) || b)
}
const closeBtn = '<button class="close" title="Close" aria-label="Close">' + icon('X') + '</button>'
// Mark the selected feature even when it has no permanent landmark pin.
let guidePin
function clearGuidePin() {
  if (!guidePin) return
  guidePin.el.remove()
  pins.splice(pins.indexOf(guidePin), 1)
  guidePin = null
}
function focusPlace(f) {
  clearGuidePin()
  if (!sights.has(f.id)) {
    const [x, z] = f.c
    const name = places.find((entry) => entry.f === f)?.name || f.name
    if (name) {
      guidePin = pin(
        f,
        name,
        'MapPin',
        V(x, ridge(x, z) + (f.height ?? f.modelHeight ?? 5), z),
        'located',
      )
    }
  }
  if (state.metro) setLayer('metro', false, false)
  const index = presets.findIndex(([title]) => title === f.label)
  if (index >= 0) map.preset(index)
  else
    map.focus(
      ...f.c,
      ((f.height ?? f.modelHeight) || 8) * 0.45,
      f.range || Math.max(98, Math.sqrt(f.area || 1800) * 4.7),
    )
}
function select(f) {
  hidePanel()
  selected = f
  card.hidden = !f
  $('dismiss').hidden = !f
  card.scrollTop = 0
  if (!f) {
    card.replaceChildren()
    return
  }
  const height = f.height ?? f.modelHeight,
    levels = f.levels ?? f.modelLevels
  const y = f.year?.replace(/^0+/, '').replace('~', 'c. ')
  const guide = reading(f, esc, link)
  const label =
    f.label ||
    guide?.title ||
    f.name ||
    (f.ruin ? 'Roman ruins' : f.kind === 'yes' ? 'Building' : f.kind[0].toUpperCase() + f.kind.slice(1))
  let details =
    f === main
      ? 'Height from the outer wall. Four architectural tiers.'
      : f.type
        ? ''
        : (f.modelHeight && !f.height) || (f.modelLevels && !f.levels)
          ? '≈ Estimated from the footprint or building type.'
          : ''
  if (!y || !levels || !height) details += ' A dash means the value is unavailable or inapplicable.'
  card.classList.toggle('heritage', !!guide)
  const tours =
    f === main
      ? '<div class="details-views">' +
        ['Outer arcades', 'Inside the arena', 'Hypogeum']
          .map((n) => '<button data-view="' + n + '">' + n + '</button>')
          .join('') +
        '</div>'
      : ''
  card.innerHTML =
    closeBtn +
    `<small>${icon(f.symbol || 'Building2')}${esc(f.type || 'OpenStreetMap')}</small><h2>${esc(label)}</h2>
  <div class="metrics"><div><span>Height</span><b>${height ? (f.height ? '' : '≈ ') + height + ' m' : '—'}</b></div><div><span>Floors</span><b>${levels ? (f.levels ? '' : '≈ ') + levels : '—'}</b></div><div><span>${f === main ? 'Opened' : 'Year built'}</span><b>${y ? esc(y) + (/^([0-9]{1,3}|c\. \d{1,3})$/.test(y) ? ' AD' : '') : '—'}</b></div></div>
  ${guide ? '<p class="lead">' + guide.intro + '</p>' : ''}
  ${tours}
  <div class="focus">${link('https://www.openstreetmap.org/' + f.id, 'OpenStreetMap')}<button id="focus">${icon('Focus')} Focus</button></div>
  ${guide ? '<details class="read"><summary>' + icon('BookOpen') + ' History & sources ' + icon('ChevronDown') + '</summary>' + guide.more + '</details>' : ''}
  ${details ? '<p class="estimate">' + details + '</p>' : ''}`
  card.querySelector('.close').onclick = () => select(null)
  card.querySelectorAll('[data-view]').forEach(
    (el) =>
      (el.onclick = () => {
        if (state.metro) setLayer('metro', false, false)
        map.preset(presets.findIndex(([title]) => title === el.dataset.view))
        select(null)
      }),
  )
  card.querySelector('details')?.addEventListener('toggle', () => {
    card.scrollTop = 0
  })
  click('focus', () => {
    focusPlace(f)
    if (touchLayout.matches) select(null)
  })
}
function hidePanel() {
  if (opened) $(opened).setAttribute('aria-expanded', 'false')
  panel.hidden = true
  $('dismiss').hidden = card.hidden
  opened = ''
}
function hideAll() {
  select(null)
}
function open(which) {
  if (opened === which) {
    hidePanel()
    return
  }
  hideAll()
  opened = which
  $(which).setAttribute('aria-expanded', 'true')
  panel.className = 'glass ' + which
  panel.hidden = false
  $('dismiss').hidden = false
  menu()
  panel.scrollTop = 0
}
function menu() {
  let items = [],
    html = ''
  const row = (ico, title, sub, fn, toggle) => items.push({ ico, title, sub, fn, toggle })
  if (opened === 'guide') {
    html =
      '<h3>Landmark guide</h3><input id="lookup" type="search" autocomplete="off" placeholder="Search in English or Italian" aria-label="Find a landmark"><small id="results" aria-live="polite"></small>'
    for (const { f, name, sub } of places) {
      row(f.symbol || 'MapPin', name, sub !== name ? sub : '', () => {
        focusPlace(f)
        select(f)
      })
    }
  } else if (opened === 'about') {
    html = `<h3>Roma in Motion · 1 km²</h3><p>Created by Simone Leonelli</p><p>Drag to orbit, scroll to zoom and right-drag to pan. On a phone, choose Rotate or Pan for one-finger drags. Pinch to zoom or slide two fingers to pan. Select a landmark or building for its record.</p><hr>
    <p>${data.buildings.length.toLocaleString('en-US')} mapped building and ruin footprints. ${data.trees.filter((t) => t[2]).length} mapped trees, with extra planting in green areas. Architecture, terrain, tunnel depths, weather and sunlight are illustrative.</p>
    <p>Map snapshot · 12 Dec 2026<br>${link('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors')}<br>${link(mapUrl, 'Map data · ODbL 1.0')}</p>
    <p>The Guide joins map features to ${link('https://www.wikidata.org/wiki/Wikidata:Licensing', 'Wikidata · CC0')}. Select a place, then open History &amp; sources for further reading. Architectural details are illustrative.</p>
    <p>Mobility data · ${feedLink}<br>Cars and metro train movements are simulated.</p>`
  } else if (opened === 'views') {
    html = '<h3>Camera presets</h3>'
    presets.forEach(([txt, s], i) =>
      row(s, txt, '', () => {
        hidePanel()
        clearGuidePin()
        if (state.metro) setLayer('metro', false, false)
        map.preset(i)
      }),
    )
    row('Play', 'Play flythrough', '28 seconds · Includes lightning', startTour)
    row('Orbit', 'Cinematic orbit', '', () => {
      hidePanel()
      if (state.metro) setLayer('metro', false, false)
      map.spin()
      $('stop').hidden = false
    })
  } else if (opened === 'layers') {
    html = '<h3>Map layers</h3>'
    for (let [k, s, name, sub] of [
      ['labels', 'Tags', 'Landmarks', 'Names and information pins'],
      ...(!embedded ? [['traffic', 'BusFront', 'Live traffic', 'Reported transit positions']] : []),
      ['cars', 'Car', 'Street animation', 'Simulated cars on mapped roads'],
      ['metro', 'TrainFront', 'Underground metro', 'Lines B and C · X-ray view'],
    ]) {
      row(
        s,
        name,
        sub,
        () => {
          setLayer(k, !state[k])
          if (k === 'metro') hidePanel()
          else menu()
        },
        state[k],
      )
    }
  } else if (opened === 'feed') {
    const feed = motion.data
    html = embedded ? '<h3>Traffic in Rome</h3>' : '<h3>Live traffic</h3>'
    if (embedded)
      html +=
        '<p>Street cars and metro trains are simulated. Road notices come from ' +
        feedLink +
        '. The local edition also shows live transit GPS.</p>'
    else if (!state.traffic)
      row('BusFront', 'Show live traffic', '', () => {
        setLayer('traffic', true)
        menu()
      })
    else if (!feed) html += '<p>Waiting for current vehicle positions. The map checks every minute.</p>'
    else {
      const at = new Date(feed.at * 1000).toLocaleTimeString('en-GB', { timeZone: 'Europe/Rome' })
      html += `<p>${feed.vehicles.length} vehicles in 1 km² · ${at} Rome time.<br>Reported GPS positions refresh every minute.</p>`
      for (const v of feed.vehicles)
        row(
          'BusFront',
          'Route ' + v.route,
          (v.street || 'Rome') + (v.kmh != null ? ' · ' + v.kmh + ' km/h avg.' : ''),
          () => follow(v),
        )
    }
    if (!embedded)
      html +=
        '<p>' +
        feedLink +
        '</p><p>Cars are simulated. Available transit odometer changes inform speeds on matched road segments.</p>'
  }
  panel.innerHTML =
    closeBtn +
    html +
    items
      .map(
        ({ ico, title, sub, toggle }) =>
          `<button class="row" ${toggle === undefined ? '' : 'aria-pressed="' + toggle + '"'}>${icon(ico)}<span>${esc(title)}${sub ? '<small>' + esc(sub) + '</small>' : ''}</span>${toggle === undefined ? '' : '<span class="switch"></span>'}</button>`,
      )
      .join('')
  if (opened === 'feed') {
    panel.insertAdjacentHTML(
      'beforeend',
      '<hr><h3>Local road notices</h3><p>Published in the last 72 hours. Open a notice to check affected dates and hours.</p>' +
        (notices?.length
          ? notices
              .map(
                (n) =>
                  '<p>' +
                  link(esc(n.href), esc(n.title)) +
                  '<br>' +
                  new Date(n.date).toLocaleDateString('en-GB', {
                    timeZone: 'Europe/Rome',
                    day: 'numeric',
                    month: 'short',
                  }) +
                  ' · ' +
                  esc(n.roads.slice(0, 2).join(', ')) +
                  '</p>',
              )
              .join('')
          : '<p>' +
            (notices
              ? 'No recent matches.'
              : notices === null
                ? 'Notices unavailable.'
                : 'Loading notices…') +
            '</p>'),
    )
  }
  panel.querySelector('.close').onclick = hidePanel
  const rows = panel.querySelectorAll('.row')
  rows.forEach((v, i) => (v.onclick = items[i].fn))
  if (opened === 'guide') {
    const normalize = (s) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
    const lookup = $('lookup')
    const list = document.createElement('div')
    list.className = 'places'
    list.append(...rows)
    panel.append(list)
    lookup.oninput = () => {
      let n = 0
      const term = normalize(lookup.value.trim())
      rows.forEach((v, i) => {
        v.hidden = !normalize(places[i].keywords).includes(term)
        if (!v.hidden) n++
      })
      $('results').textContent = n
        ? n + (n === 1 ? ' place' : ' places') + ' · Wikidata'
        : 'No matches. Try another name.'
      list.scrollTop = 0
    }
    lookup.oninput()
    lookup.onkeydown = (e) => {
      if (e.key === 'Enter') panel.querySelector('.row:not([hidden])')?.click()
    }
  }
}
function setLayer(k, value, move = true) {
  state[k] = value
  if (k === 'metro') {
    $('metroKey').hidden = !value
    if (value) {
      returnTo = { ...map.state }
      if (move) map.metro()
    } else if (move && returnTo) map.fly(returnTo, 1.6)
  }
  motion.fleet.visible = state.cars && !state.metro
  motion.live.visible = state.traffic && !state.metro
  updateTraffic(motion.data)
}
async function roadNews() {
  try {
    if (embedded) notices = await getNotices(new Set(data.roads.map((r) => r.name).filter(Boolean)))
    else {
      const res = await fetch('/api/notices')
      if (!res.ok) throw Error()
      notices = await res.json()
    }
  } catch {
    notices = null
  }
  if (embedded) updateTraffic(null)
  if (opened === 'feed') menu()
}
if (embedded) updateTraffic(null)
void roadNews()
setInterval(() => {
  if (!document.hidden) void roadNews()
}, 300000)
function follow(v) {
  hidePanel()
  if (state.metro) setLayer('metro', false, false)
  map.focus(v.x, v.z, 2, 140)
}
function updateTraffic(data) {
  if (embedded) {
    $('feed').classList.toggle('live', Array.isArray(notices))
    $('status').textContent = Array.isArray(notices)
      ? 'Road notices · ' + notices.length
      : 'Road notices'
    return
  }
  $('feed').classList.toggle('live', !!data && state.traffic)
  $('status').textContent = !state.traffic
    ? 'Traffic off'
    : !data
      ? 'Transit offline'
      : 'Live traffic · ' + data.vehicles.length
  for (let i = pins.length - 1; i >= 0; i--)
    if (pins[i].cls === 'bus') {
      pins[i].el.remove()
      pins.splice(i, 1)
    }
  for (let v of data?.vehicles || [])
    pin(null, v.route, 'BusFront', V(v.x, ridge(v.x, v.z) + 3.6, v.z), 'bus', () => follow(v))
  if (opened === 'feed') menu()
}

click('dismiss', hideAll)
function setPan(pan) {
  map.setPan(pan)
  $('rotate').setAttribute('aria-pressed', !pan)
  $('pan').setAttribute('aria-pressed', pan)
}
click('rotate', () => setPan(false))
click('pan', () => setPan(true))
touchLayout.addEventListener('change', () => setPan(false))
for (let k of ['about', 'views', 'layers', 'feed', 'guide']) click(k, () => open(k))
click('surface', () => setLayer('metro', false))
click('reset', () => {
  clearGuidePin()
  hideAll()
  setPan(false)
  if (state.metro) setLayer('metro', false, false)
  map.preset(0)
})
click('north', map.north)
click('plus', () => map.zoom(0.74))
click('minus', () => map.zoom(1.35))
click('stop', map.cancel)
click('full', async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
  else {
    const expanded = document.body.classList.toggle('expanded')
    r.size()
    $('full').innerHTML = icon(expanded ? 'Minimize' : 'Maximize')
    $('full').setAttribute('aria-label', expanded ? 'Show controls' : 'Hide controls')
  }
})
document.addEventListener('fullscreenchange', () => {
  $('full').innerHTML = icon(document.fullscreenElement ? 'Minimize' : 'Maximize')
})
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    hideAll()
    map.cancel()
    if (state.metro) setLayer('metro', false)
  }
  if (e.key === ' ' && [document.body, canvas].includes(e.target)) {
    e.preventDefault()
    $('play').click()
  }
  if (e.target.tagName !== 'INPUT' && e.key.toLowerCase() === 'h') $('hud').hidden = !$('hud').hidden
})
function play(value) {
  tween = null
  if (state.playing === value) return
  state.playing = value
  $('play').innerHTML = icon(value ? 'Pause' : 'Play')
  $('play').classList.toggle('on', value)
  $('play').title = value ? 'Pause day cycle' : 'Play day cycle'
  $('play').setAttribute('aria-label', $('play').title)
}
click('play', () => play(!state.playing))
let scrubbing = false
clock.onpointerdown = () => {
  play(false)
  scrubbing = true
}
function releaseClock() {
  scrubbing = false
}
window.addEventListener('pointerup', releaseClock)
window.addEventListener('pointercancel', releaseClock)
clock.oninput = () => {
  play(false)
  state.hour = Number(clock.value) / 60
  displayTime()
}
const epochs = document.querySelectorAll('[data-h]')
epochs.forEach(
  (el) =>
    (el.onclick = () => {
      play(false)
      tween = { start: state.hour, end: +el.dataset.h, at: time }
    }),
)
click('storm', () => {
  state.storm = !state.storm
  $('storm').setAttribute('aria-pressed', state.storm)
})
let lastMinute = -1
function displayTime() {
  let h = state.hour,
    m = Math.round(h * 60)
  if (m === lastMinute) return
  lastMinute = m
  const text = String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
  if ($('time').textContent !== text) $('time').textContent = text
  if (Number(clock.value) !== m) clock.value = m
  clock.setAttribute('aria-valuetext', text)
  const phase =
    h < 5
      ? 'Night'
      : h < 7
        ? 'Dawn'
        : h < 11.5
          ? 'Morning'
          : h < 13.5
            ? 'Noon'
            : h < 17
              ? 'Afternoon'
              : h < 19.45
                ? 'Golden hour'
                : h < 20.75
                  ? 'Dusk'
                  : 'Night'
  if ($('phase').textContent !== phase) $('phase').textContent = phase
  for (const el of epochs) el.setAttribute('aria-pressed', phase === el.title)
}
const vec = V()
function updatePins() {
  const { a, r: range } = map.state,
    W = innerWidth,
    H = innerHeight
  $('compass').style.transform = 'rotate(' + a + 'rad)'
  const perPx = (0.591 * range) / H,
    metres = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].filter((x) => x / perPx <= 113).pop() || 1
  $('scale').style.width = metres / perPx + 'px'
  if ($('scale').firstElementChild.textContent !== metres + ' m')
    $('scale').firstElementChild.textContent = metres + ' m'
  const boxes = []
  for (let { el, pos, f, cls } of pins) {
    let show = state.metro
      ? cls === 'rail'
      : cls === 'bus'
        ? state.traffic && (range < 325 || opened === 'feed' || !state.labels)
        : cls !== 'rail' && state.labels
    if (
      show &&
      range < 210 &&
      cls !== 'rail' &&
      Math.hypot(map.aim.x - pos.x, map.aim.z - pos.z) > range * 0.76
    )
      show = false
    if (show) {
      vec.copy(pos)
      if (cls === 'hero') {
        vec.x = -Math.sin(a) * 60
        vec.z = -Math.cos(a) * 53
        vec.y = 35 + 13 * smooth(2, -18, vec.z)
        if (range < 190) show = false
      }
      vec.project(camera)
      let x = ((vec.x + 1) * W) / 2,
        y = ((1 - vec.y) * H) / 2
      const compact = mobile && H <= 560 && W >= 540,
        small = W < 650 || H < 560,
        stem = cls === 'hero' ? (small ? 28 : 46) : cls === 'bus' ? 16 : small ? 20 : 32
      const width =
        cls === 'located'
          ? Math.min(W * 0.32, el.textContent.length * 3.35 + 25)
          : el.textContent.length * (small ? 3.25 : 3.83) + 28
      if (
        f?.id === 'way/23590989' &&
        W > 800 &&
        x < W - 62 &&
        x > W - 170 &&
        Math.abs(y - H * 0.5 - 42) < 125
      ) {
        el.style.setProperty('--shift', x - (W - 180) + 'px')
        x = W - 180
      } else el.style.removeProperty('--shift')
      if (
        vec.z > 1 ||
        vec.z < 0 ||
        x < width + 8 ||
        x > W - width - 8 ||
        y < stem + (compact ? 46 : 55) ||
        y > H - (mobile ? (compact ? 108 : 187) : small ? 111 : 100) ||
        (cls !== 'located' && x > W - 66 - width && Math.abs(y - H * 0.5 - 42) < 125) ||
        (y < stem + 127 &&
          (compact
            ? x < (W > 700 ? 205 : 110) + width || x > W - 185 - width || state.metro
            : x < 300 + width || x > W - 340 - width)) ||
        boxes.some(([u, v, w]) => Math.abs(x - u) < w + width && Math.abs(y - v) < 62)
      )
        show = false
      if (show) {
        el.style.transform = 'translate3d(' + x + 'px,' + (y - stem) + 'px,0) translate(-50%,-100%)'
        boxes.push([x, y, width])
      }
    }
    const hidden = !show
    if (el.hidden !== hidden) el.hidden = hidden
  }
}

let weatherState,
  frameCount = 0,
  xray = 0
function frame(dt) {
  time += dt
  if (state.playing && !tour && !filming) {
    state.hour += dt * 0.37
    if (state.hour > 24) state.hour = 4.5
  }
  if (tween) {
    let k = (time - tween.at) / (mobile ? 0.42 : 1.12)
    state.hour = mix(tween.start, tween.end, smooth(0, 1, k))
    if (k >= 1) tween = null
  }
  displayTime()
  map.tick(dt)
  weatherState = rain(dt, time, state.storm, map.aim, map.state.r)
  const oldXray = xray
  xray = clamp(xray + dt * (state.metro ? 1.8 : -1.8))
  if (xray > 0 && xray < 1)
    metro.layer.traverse((m) => {
      if (m.material) {
        m.material.userData.opacity ??= m.material.opacity
        m.material.transparent = true
        m.material.opacity = m.material.userData.opacity * xray
      }
    })
  if (xray === 1 && oldXray !== 1)
    metro.layer.traverse((m) => {
      if (m.material) {
        m.material.opacity = m.material.userData.opacity
        m.material.transparent = m.material.opacity < 1
      }
    })
  r.environment(state.hour, weatherState.amount, weatherState.strength, map.aim, map.state.r, xray)
  lights.material.opacity = night.value * 1.6
  pools.material.opacity = night.value * 0.42
  lights.visible = pools.visible = night.value > 0
  motion.animate(dt)
  if (xray) metro.animate(time)
  r.draw(map.state.r, xray ? metro.layer : null)
  updatePins()
  frameCount++
}
let last = performance.now(),
  tour = null
function startTour() {
  clearGuidePin()
  hideAll()
  map.cancel()
  play(true)
  tour = { at: time }
  if (state.metro) setLayer('metro', false, false)
  $('stop').innerHTML = icon('X') + ' End tour'
  $('stop').hidden = false
}
function endTour() {
  if (!tour) return
  tour = null
  play(false)
  $('stop').innerHTML = icon('Pause') + ' Stop orbit'
  $('stop').hidden = true
  for (let el of [card, $('labels'), $('metroKey')]) el.style.opacity = ''
  if (state.metro) setLayer('metro', false, false)
  if (state.storm) $('storm').click()
  hideAll()
}
document.addEventListener(
  'pointerdown',
  (e) => {
    if (tour) {
      const stop = $('stop').contains(e.target)
      endTour()
      if (stop) map.preset(0)
    }
  },
  true,
)
document.addEventListener('wheel', endTour, { capture: true, passive: true })
document.addEventListener('keydown', endTour, true)

function animate(now) {
  // Keep touch input and camera motion at full speed. Cars can cruise at
  // a lower cadence when the map is stationary.
  const active =
    !mobile ||
    tour ||
    map.active ||
    tween ||
    scrubbing ||
    state.playing ||
    state.storm ||
    weatherState?.amount > 0 ||
    xray !== Number(state.metro)
  const elapsed = now - last
  if (frameCount > 0 && elapsed < (active ? 15 : 48)) {
    requestAnimationFrame(animate)
    return
  }
  if (mobile && active && frameCount > 8 && !document.hidden) r.trackFrame(elapsed)
  let dt = clamp(elapsed * 0.001, 0, 0.12)
  last = now
  if (tour && time - tour.at > 28) endTour()
  if (tour) renderAt(time - tour.at, dt)
  else frame(dt)
  requestAnimationFrame(animate)
}
const filming = new URLSearchParams(location.search).has('capture')
function renderAt(seconds, delta) {
  const t = seconds
  const widen = smooth(6.1, 10.9, t) - smooth(13.7, 18.4, t)
  const travel = smooth(0, 28, t)
  const h = 5.45 + 17.4 * (t / 28)
  state.hour = h
  const arch = {
    a: -0.39 - t * 0.089 - 0.12 * Math.sin(t * 0.34),
    h: 0.57 + 0.14 * Math.cos(t * 0.39) + 0.57 * widen,
    r: 436 + 405 * widen - 41 * Math.sin(t * 0.31) - 37 * travel,
    x: -19 * widen,
    y: 14 - 10 * widen,
    z: -6 * widen,
  }
  arch.r *= Math.max(1, (1.04 * innerHeight) / innerWidth)
  map.place(arch)
  const under = t >= 9.4 && t < 14.2
  if (under !== state.metro) setLayer('metro', under, false)
  const storm = t >= 15.45 && t < 19.6
  if (storm !== state.storm) $('storm').click()
  const info = t >= 3.2 && t < 7.6
  if (info !== !!selected) select(info ? main : null)
  card.style.opacity = String(smooth(3.2, 3.65, t) - smooth(7, 7.6, t))
  $('labels').style.opacity = String(
    1 - smooth(8.4, 9.4, t) + smooth(9.5, 10.2, t) - smooth(13.5, 14.2, t) + smooth(14.8, 15.5, t),
  )
  $('metroKey').style.opacity = String(smooth(9.4, 10.1, t) - smooth(13.5, 14.2, t))
  frame(delta)
}
if (filming) {
  frame(0)
  play(true)
  window.renderAt = renderAt
} else animate(last)
$('loading').style.opacity = '0'
$('loading').style.pointerEvents = 'none'
setTimeout(() => $('loading').remove(), 600)
window.roma = {
  state,
  map,
  motion,
  r,
  metro,
  data,
  get weather() {
    return weatherState
  },
  get frames() {
    return frameCount
  },
  setLayer,
}
