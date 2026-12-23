'use strict'
// Javni paket mora već biti filtriran pri izgradnji. Zbirni odgovor ne
// omogućava naknadno oduzimanje pojedinačnih skupova sa spornim pravima.
const localFile = location.protocol === 'file:'
const privateEdition = !GEO.javno && localFile && !new URLSearchParams(location.search).has('public') && !!GEO.sources?.CK
// U javnom paketu generator ostavlja ocene po oblastima i samo uopštena odmorišta.
const regional = privateEdition || GEO.javno === true
const openDataset = ([, , , license]) =>
  /^https?:\/\/creativecommons\.org\/(licenses\/by\/4\.0|publicdomain\/zero\/1\.0)(\/legalcode)?\/?$/.test(
    license,
  )
const datasets = GEO.ds || []
const eBird = GEO.izvorPrijava === 'eBird'
// Drugi izvor prijava postoji samo u javnom paketu (prijave-inat.js, alati/prijave_inat.py).
// Izvori se crtaju jedan preko drugog ili odvojeno. Brojevi se ne sabiraju i ne uprosečavaju.
const INAT_DATA = typeof INAT === 'undefined' ? null : INAT
const SOURCES = [
  ['oba', 'Zajedno'],
  ['ebird', 'eBird'],
  ['inat', 'iNaturalist'],
]
let source = INAT_DATA ? 'oba' : 'ebird'
// Boja polja: broj prijava ili udeo vrste među prijavama svih ptica.
let metric = 'count'
const both = () => source === 'oba'
const gridSource = () =>
  source === 'inat' ? 'iNaturalist preko GBIF-a'
    : both() ? 'eBird i iNaturalist preko GBIF-a'
      : eBird ? 'eBird preko GBIF-a' : 'GBIF'
const gridAvailable = privateEdition || (datasets.length > 0 && datasets.every(openDataset))
const gpsAvailable = privateEdition && !!GEO.trips?.Sani?.length && !!GEO.sources.CIC
const documented = (k) => ['Crvena knjiga', 'Dodatni nalaz'].includes(GEO.birds[k].n[2])
const birds = {}
const coverage = { s: [{}, {}, {}, {}], i: [{}, {}, {}, {}] }
for (const [key, bird] of Object.entries(GEO.birds)) {
  const raw = gridAvailable ? bird.s : [{}, {}, {}, {}]
  const s = raw.map((obs, t) => {
    const counts = {}
    for (const [cell, taxa] of Object.entries(obs)) {
      const n = taxa.reduce((sum, v) => sum + v[1], 0)
      if (!n) continue
      counts[cell] = n
      if (documented(key)) coverage.s[t][cell] = (coverage.s[t][cell] || 0) + n
    }
    return counts
  })
  const i = INAT_DATA?.polja[key] || [{}, {}, {}, {}]
  if (documented(key))
    i.forEach((obs, t) => {
      for (const [cell, n] of Object.entries(obs)) coverage.i[t][cell] = (coverage.i[t][cell] || 0) + n
    })
  birds[key] = { n: bird.n, raw, s, i, g: regional ? bird.g : [], p: regional ? bird.p : [] }
}
// Javni paket nema privatnu arhivu upita. Izaberi isti skup, vrstu, sezonu i granice polja.
function publicCellLink(key, cell, t, inat = false) {
  if (!eBird || datasets.length !== 1 || !datasets[0][0]) return ''
  const [x, y] = cell.split('-').map(Number)
  const w = (x / 3).toFixed(7), s = (y / 4).toFixed(7)
  const e = ((x + 1) / 3 - 1e-7).toFixed(7), n = ((y + 1) / 4 - 1e-7).toFixed(7)
  const q = new URLSearchParams({
    dataset_key: inat ? INAT_DATA.kljuc : datasets[0][0], basis_of_record: 'HUMAN_OBSERVATION', year: '2000,2025',
    has_coordinate: 'true', has_geospatial_issue: 'false', occurrence_status: 'PRESENT',
    geometry: 'POLYGON((' + [w+' '+s, e+' '+s, e+' '+n, w+' '+n, w+' '+s].join(',') + '))',
  })
  const taxon = typeof SPISAK !== 'undefined' && SPISAK.keys?.[key]
  if (GEO.verbatim?.[key]) q.set('verbatim_scientific_name', GEO.verbatim[key])
  else if (taxon) q.set('taxon_key', taxon)
  else q.set('scientific_name', birds[key].n[1])
  for (const country of ['RS', 'XK']) q.append('country', country)
  if (!inat) for (const license of ['CC0_1_0', 'CC_BY_4_0']) q.append('license', license)
  for (const m of [[3, 4, 5], [6, 7], [8, 9, 10, 11], [12, 1, 2]][t]) q.append('month', m)
  return link('https://www.gbif.org/occurrence/search?' + q, (inat ? 'iNaturalist' : 'eBird') + ' preko GBIF-a za period i polje')
}
function provenance(key, k, t) {
  const seen = source !== 'ebird' && birds[key].i[t][k]
  return (source === 'inat' ? '' : gridProvenance(key, k, t)) + (seen
    ? '<p><b>' + tag[t] + '</b><br>iNaturalist · ' + records(seen) + '</p>' + publicCellLink(key, k, t, true)
    : '')
}
function gridProvenance(key, k, t) {
  const all = birds[key].raw[t][k]
  if (!all) return ''
  const query = GEO.urls?.[k + '-' + periods[t]]
  return (
    '<p><b>' +
    tag[t] +
    '</b><br>' +
    all.map(([index, n]) => esc(GEO.taxa[index]) + ' · ' + fmt(n)).join('<br>') +
    '</p>' +
    (eBird ? publicCellLink(key, k, t) : query && privateEdition ? link(query, 'GBIF upit za polje (sve ptice)') : '')
  )
}
const $ = (id) => document.getElementById(id),
  pop = $('popup'),
  tip = $('tooltip')
document.querySelector('.skip').onclick = (e) => {
  e.preventDefault()
  $('canvas').focus()
}
const esc = (t) =>
  String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const link = (url, label) =>
  '<a target="_blank" rel="noopener" href="' + esc(url) + '">' + esc(label) + ' ↗</a>'
const ref = (k, page) =>
  link(GEO.sources[k][1] + (page ? '#page=' + page : ''), GEO.sources[k][0] + (page ? ', PDF ' + page : ''))
const tag = ['Proleće', 'Leto', 'Jesen', 'Zima', 'Gnežđenje', 'Mesta na seobi', 'GPS letovi']
const months = ['mart – maj', 'jun – jul', 'avgust – novembar', 'decembar – februar']
const periods = ['prolece', 'leto', 'jesen', 'zima']
const grades = {
  r: ['Redovno', '#187455'],
  nr: ['Neredovno', '#d27b22'],
  m: ['Moguće', '#9563a0'],
  'r i nr': ['Različita učestalost', '#447987'],
  h: ['Nekadašnje', '#785a45'],
}
const fmt = (n) => n.toLocaleString('sr-Latn-RS')
const cyrillic = Object.fromEntries([...'абвгдђежзијклљмнњопрстћуфхцчџш'].map((c,i) => [c, 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')[i]]))
const plain = (s) =>
  s
    .toLowerCase()
    .replace(/[а-яђјљњћџ]/g,c => cyrillic[c] || c)
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
let id = 'PS-0157',
  b,
  layer = 0,
  trip = 'Sani',
  upto = 6,
  timer,
  clicks = {}
const YEAR = 7
const observations = () => layer < 4 || layer === YEAR
// Period prijava ostaje zapamćen dok je otvoren drugi sloj, a prijave stoje ispod njega.
let term = YEAR
const seasonTitle = () => (term === YEAR ? 'Cela godina' : tag[term])
// Slojevi izabrane ptice mogu da stoje jedan preko drugog. `layer` je otvoreni sloj: njega objašnjavaju tekst i legenda.
const kindOf = (n) => (n < 4 || n === YEAR ? 'obs' : { 4: 'gn', 5: 'odm' }[n])
let shown = new Set(['obs'])
const available = (kind) => kind === 'obs' || (regional && has[kind === 'gn' ? 'gnezdjenje' : 'seobe'](id))
const on = (kind) => layer !== 6 && shown.has(kind) && (kind === kindOf(layer) || available(kind))
const visible = () => ['obs', 'gn', 'odm'].filter((k) => shown.has(k) && available(k))
// Zaštićena i IBA područja ne zavise od izabrane ptice. Površine su poređane od gornje ka donjoj.
const nature = { zastita: false, iba: false }
const ORDER = ['zastita', 'gn', 'obs']
const ALPHA = { odm: 100, iba: 100, zastita: 100, gn: 100, obs: 100 }
let order = [...ORDER],
  alpha = { ...ALPHA }
const embedded = document.body.classList.contains('embedded')
const namesByCell = (k) => (GEO.overlaps?.[k] || []).map((code) => GEO.regions[code])
const fieldTitle = (k) => namesByCell(k).slice(0, 2).join(' / ') || 'Polje ' + k
const records = (n) =>
  fmt(n) + ' ' + (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? 'prijave' : 'prijava')
const seasonsOf = (bird, src = source) => (src === 'inat' ? bird.i : bird.s)
function totals(bird, src = source) {
  const result = {}
  for (const values of seasonsOf(bird, src)) for (const [k, n] of Object.entries(values)) result[k] = (result[k] || 0) + n
  return result
}
const swatch = (color, title) =>
  '<span class="key"><i style="background:' + color + '"></i>' + esc(title) + '</span>'
const pinKey = (title, color) =>
  '<span class="key"><i class="pin-key" style="background:' + color + '"></i>' + title + '</span>'
const hint = (text) => '<span class="explanation">' + esc(text) + '</span>'
const localLayer = () => ({ 3: 'z', 4: 'g', 5: 'm' })[layer]
const localColors = { z: '#244c92', g: '#163e35', m: '#ce591b' }
const localOn = (kind) =>
  kind === 'z' ? on('obs') && term === 3 && !comparing() && !showingCoverage() : on(kind === 'g' ? 'gn' : 'odm')
const sites = () => b.p.filter(([key]) => key === localLayer())
// Zašto je sloj prazan: ne važi za vrstu, podatak nedostaje ili je vrsta raširena svuda.
const missing = (kind) => GEO.prazno?.[id]?.[kind]
const wholeCountry = (k) => regional && GEO.prazno?.[k]?.g?.[0] === 'cela'
const hatch =
  '<pattern id="srafura" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
  '<rect width="9" height="9" fill="#dcebd9"/><path d="M0 0V9" stroke="#4f8a5b" stroke-width="5"/></pattern>'
// Preko prijava gnežđenje je obris sa retkom šrafurom. Dve pune boje dale bi treću, koje nema u legendi.
const sparse = (name, color) =>
  '<pattern id="' + name + '" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
  '<path d="M0 0V9" stroke="#fff" stroke-opacity=".85" stroke-width="3.4"/><path d="M0 0V9" stroke="' + color + '" stroke-width="1.7"/></pattern>'
const sparseAll = '<defs>' + Object.entries(grades).map(([k, [, c]]) => sparse('sr-' + k.replaceAll(' ', ''), c)).join('') + sparse('sr-cela', '#1f6b3a') + '</defs>'
const hatchKey = '<span class="key"><i class="hatch-key"></i>Cela Srbija, bez podele na oblasti</span>'
function emptyMessage() {
  if (term === 3 && sites().length && !showingCoverage() && !comparing())
    return sites().some((r) => r[2] != null)
      ? 'Zimski nalaz je opisan u literaturi. Mreža ' + gridSource() + ' nema zimskih prijava.'
      : 'Postoji zimski nalaz za širu oblast, bez koordinata. Mreža ' + gridSource() + ' nema zimskih prijava.'
  return (
    ['Nema prolećnih prijava', 'Nema letnjih prijava', 'Nema jesenjih prijava', 'Nema zimskih prijava'][
      term
    ] + ' u izboru za 2000–2025. To ne dokazuje odsustvo vrste.'
  )
}
function noRecords() {
  if (!showingCoverage() && protectedBird(id)) return protectedText
  if (!showingCoverage() && mergedBird(id)) return mergedText
  if (showingCoverage() || term === YEAR)
    return 'Nema prijava sa položajem u izboru za 2000–2025. To ne dokazuje odsustvo vrste.'
  return emptyMessage()
}
function selectable(k, title, body, at) {
  clicks[k] = { title, body, at }
}
function fieldCount(n) {
  return ' u ' + fmt(n) + (n % 10 === 1 && n % 100 !== 11 ? ' polju' : ' polja')
}

// Jedna projekcija i isti vidljivi pravougaonik za obe mape.
// Na geografskoj širini 44° jedan stepen dužine iznosi oko 80 km.
const project = ([x, y]) => [(x - 18.55) * 80, (46.35 - y) * 111]
const point = (p) =>
  project(p)
    .map((x) => x.toFixed(2))
    .join(',')
function path({ type, coordinates }) {
  if (type === 'LineString') return 'M' + coordinates.map(point).join('L')
  if (type === 'Polygon') return coordinates.map((ring) => 'M' + ring.map(point).join('L') + 'Z').join('')
  const part = type.replace('Multi', '')
  return coordinates.map((coords) => path({ type: part, coordinates: coords })).join('')
}
const areas = (type) => GEO.areas.filter((a) => a.properties.tip === type)
const outline = path(areas('okvir')[0].geometry)
const rivers = areas('reka')
  .map((a) => path(a.geometry))
  .join('')
const paths = (type) => Object.fromEntries(areas(type).map((a) => [a.properties.id, path(a.geometry)]))
const cellAreas = paths('polje')
const regionAreas = paths('oblast')
const centers = {}
for (const a of areas('oblast')) {
  const points = a.geometry.coordinates.flat(Infinity)
  const middle = (i) => {
    const vals = points.filter((_, j) => j % 2 === i)
    return (Math.min(...vals) + Math.max(...vals)) / 2
  }
  centers[a.properties.id] = [middle(0), middle(1)]
}
const labels = Object.entries(centers)
  .map(
    ([code, pos]) => '<text transform="translate(' + point(pos) + ')">' + esc(GEO.regions[code]) + '</text>',
  )
  .join('')
const canvas = $('canvas')
let scale = 1,
  cx = 190,
  cy = 260
function updateView() {
  const w = 380 / scale,
    h = 520 / scale
  cx = Math.min(380 - w / 2, Math.max(w / 2, cx))
  cy = Math.min(520 - h / 2, Math.max(h / 2, cy))
  for (const svg of canvas.querySelectorAll('svg')) {
    svg.setAttribute('viewBox', [cx - w / 2, cy - h / 2, w, h].join(' '))
    const px = Math.min(svg.clientWidth / w, svg.clientHeight / h)
    const km = [100, 50, 20, 10, 5, 2].find((n) => n * px <= 85) || 1
    $('scale').style.width = km * px + 'px'
    $('scale').textContent = '≈ ' + km + ' km'
    svg.classList.toggle('labels', px >= 1.6 && $('names').ariaPressed === 'true')
  }
  canvas.classList.toggle('zoomed', scale > 1)
  $('minus').disabled = scale === 1
  $('plus').disabled = scale === 10
}
function frameLayer() {
  scale = 1
  if (layer === 6) {
    const coords = GEO.trips[trip].map((r) => project(r.slice(2, 4)))
    const xs = coords.map(([x]) => x),
      ys = coords.map(([, y]) => y)
    cx = (Math.min(...xs) + Math.max(...xs)) / 2
    cy = (Math.min(...ys) + Math.max(...ys)) / 2
    scale = Math.min(5, 310 / (Math.max(...xs) - Math.min(...xs)), 420 / (Math.max(...ys) - Math.min(...ys)))
  }
  updateView()
}
function frameSelection(key) {
  if (!clicks[key].at) return
  const [x, y] = project(clicks[key].at)
  scale = Math.max(2, scale)
  cx = x - (canvas.clientWidth > 630 && !comparing() ? 55 / scale : 0)
  cy = y - (canvas.clientWidth <= 630 ? 100 / scale : 0)
  updateView()
}
function setChosen(key) {
  for (const el of canvas.querySelectorAll('[data-key]'))
    el.classList.toggle('chosen', el.dataset.key === key)
}
function returnHome() {
  close()
  frameLayer()
}
// Klik na polje bez prijava objašnjava zašto je prazno, umesto da ćuti.
function blank(e) {
  const svg = e.target.closest('svg')
  if (!svg || !on('obs') || !gridAvailable) return false
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
  const cell = Math.floor((p.x / 80 + 18.55) * 3) + '-' + Math.floor((46.35 - p.y / 111) * 4)
  if (!cellAreas[cell] || clicks[cell]) return false
  const n = slice(coverage)[cell] || (both() && slice(coverage, 'inat')[cell]) || 0
  const why = protectedBird(id) ? protectedText : mergedBird(id) ? mergedText
    : n ? 'Ove vrste nema među prijavama, ali ima ' + records(n) + ' drugih ptica. To ne dokazuje da je ovde nema.'
      : 'Odavde nema prijava nijedne ptice. To ne znači da ptica nema, već da niko nije poslao podatke.'
  selectable('prazno', fieldTitle(cell) + ' · bez prijava', '<p>' + esc(seasonTitle() + ' · ' + gridNote()) + '</p><p>' + esc(why) + '</p>', null)
  detail('prazno')
  return true
}
function startMap() {
  $('home').onclick = returnHome
  const zoom = (factor) => {
    scale = Math.max(1, Math.min(10, scale * factor))
    updateView()
  }
  $('plus').onclick = () => zoom(1.5)
  $('minus').onclick = () => zoom(1 / 1.5)
  $('names').onclick = () => {
    const enabled = !canvas.querySelector('svg.labels')
    $('names').ariaPressed = String(enabled)
    if (enabled && scale < 10) {
      const svg = canvas.querySelector('svg')
      scale = Math.min(10, Math.max(scale, 1.61 / Math.min(svg.clientWidth / 380, svg.clientHeight / 520)))
    }
    updateView()
  }
  canvas.onkeydown = (e) => {
    const d = 45 / scale
    const dir = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key]
    if (Array.isArray(dir)) {
      cx += dir[0]
      cy += dir[1]
      updateView()
    } else if (['+', '='].includes(e.key)) zoom(1.5)
    else if (e.key === '-') zoom(1 / 1.5)
    else if (e.key === 'Home') returnHome()
    else return
    e.preventDefault()
  }
  let drag, moved
  canvas.onpointerdown = (e) => {
    moved = false
    const svg = e.target.closest('svg')
    if (!svg || scale <= 1) return
    drag = { x: e.clientX, y: e.clientY, cx, cy, svg }
  }
  canvas.onpointermove = (e) => {
    tip.hidden = true
    if (drag) {
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (!moved && Math.hypot(dx, dy) < 5) return
      moved = true
      drag.svg.setPointerCapture(e.pointerId)
      const px = drag.svg.getScreenCTM().a
      cx = drag.cx - dx / px
      cy = drag.cy - dy / px
      updateView()
      return
    }
    const key = e.target.dataset.key
    if (!key || e.pointerType !== 'mouse' || !pop.hidden) return
    const rect = canvas.getBoundingClientRect()
    tip.textContent = clicks[key].title
    tip.hidden = false
    tip.style.left = Math.max(0, Math.min(rect.width - tip.offsetWidth, e.clientX - rect.left + 12)) + 'px'
    tip.style.top = Math.max(0, e.clientY - rect.top - tip.offsetHeight - 9) + 'px'
  }
  canvas.onpointerleave = () => {
    tip.hidden = true
    drag = null
  }
  canvas.onpointerup = canvas.onpointercancel = () => {
    drag = null
  }
  canvas.onclick = (e) => {
    if (moved) return
    const key = e.target.dataset.key
    if (!key && pop.hidden && blank(e)) return
    // Kartica čita sve uključene slojeve na mestu klika, od gornjeg ka donjem.
    // Dodirnuta tačka ide prva. Kod površina je prvi otvoreni sloj.
    const mine = (k) => ({ obs: /^\d/, gn: /^(g|srbija)/ })[kindOf(layer)]?.test(k)
    const all = [...new Set(document.elementsFromPoint(e.clientX, e.clientY).map((el) => canvas.contains(el) && el.dataset.key))].filter((k) => k && clicks[k])
    if (!key) return close()
    const first = (e.target.tagName !== 'circle' && all.find(mine)) || key
    detail(first, all.filter((k) => k !== first).slice(0, 6))
  }
  new ResizeObserver(updateView).observe(canvas)
}
function panel(label, shapes, pins, index) {
  const clip = 'land' + index
  return (
    '<div class="panel">' +
    (label ? '<strong>' + esc(label) + '</strong>' : '') +
    '<svg role="img" aria-label="' +
    esc(label || b.n[0] + ' · ' + seasonTitle()) +
    '">' +
    '<defs><clipPath id="' +
    clip +
    '"><path d="' +
    outline +
    '"/></clipPath></defs>' +
    '<path d="' +
    outline +
    '" fill="#fffdf2"/><g clip-path="url(#' +
    clip +
    ')">' +
    '<path class="borders" d="' +
    Object.values(regionAreas).join('') +
    '"/>' +
    shapes +
    '<path class="rivers" d="' +
    rivers +
    '"/></g>' +
    '<path class="border" d="' +
    outline +
    '"/><g class="names">' +
    labels +
    '</g>' +
    pins +
    '</svg></div>'
  )
}
function marker(key, pos, color, r = 5) {
  return (
    '<circle transform="translate(' +
    point(pos) +
    ')" data-key="' +
    key +
    '" r="' +
    r +
    '" fill="' +
    color +
    '"/>'
  )
}
const classes = [
  [1, '1', '#ffe4a0'],
  [2, '2–4', '#ffb85c'],
  [5, '5–19', '#ea752f'],
  [20, '20–99', '#b53c27'],
  [100, '100+', '#681934'],
]
// Pokrivenost ima raspon od desetina do stotina hiljada prijava po polju: posebna, logaritamska skala.
const coverageClasses = [
  [1, '1–99', '#e3eef0'],
  [100, '100–999', '#a9cdd5'],
  [1000, '1.000–9.999', '#5f9fb0'],
  [10000, '10.000–99.999', '#2b6577'],
  [100000, '100.000+', '#10323d'],
]
// Isti razredi i boje kao na Globusu.
const shareClasses = [
  [0, '0%', '#cbd2d5'],
  [Number.MIN_VALUE, '<1%', '#99dcc8'],
  [1, '1–<5%', '#34947d'],
  [5, '5–<10%', '#126958'],
  [10, '10%+', '#05382e'],
]
const byShare = () => metric === 'share' && documented(id) && !showingCoverage()
const activeClasses = () =>
  showingCoverage() ? coverageClasses : byShare() ? shareClasses : classes
const color = (n) => activeClasses().findLast(([min]) => n >= min)?.[2]
// iNaturalist su uvek plavi krugovi, da se izvor vidi i bez čitanja legende. Razred određuje veličinu.
const circles = () => source === 'inat'
const DOTS = [2.4, 3.6, 5, 6.6, 8.4]
// Uz premalo podataka udeo lako ispadne ogroman (1 od 3 prijave), pa je takav krug uvek mali.
const dot = (k, n, kind = '') => {
  const r = DOTS[kind.includes('few') ? Number(n > 0) : activeClasses().findLastIndex(([min]) => n >= min)]
  return '<circle class="inat' + kind + '" transform="translate(' + point(GEO.centers[k]) + ')" r="' + r + '" style="--r:' + r + 'px"/>'
}
const dotKey = (title, r, kind = '') =>
  '<span class="key"><i class="inat-key' + kind + '" style="width:' + 2 * r + 'px;height:' + 2 * r + 'px"></i>' + esc(title) + '</span>'
const scaleKeys = () =>
  activeClasses().map(([min, title, c], i) => circles() ? dotKey(title, DOTS[i], min ? '' : ' zero') : swatch(c, title)).join('')
const protectedBird = (k) => !!GEO.zasticeno?.includes(k)
const mergedBird = (k) => source !== 'inat' && !!GEO.spojeno?.includes(k)
// Sakriveno ili spojeno nije nula, pa se ne boji kao poznatih 0%.
const withheld = (k) => protectedBird(k) || mergedBird(k)
const mergedText =
  'Spojeno sa srodnom vrstom · GBIF ne razdvaja eBird prijave istočne i zapadne sredozemne beloguze. ' +
  'To ne znači da vrsta nije viđena.'
const protectedText =
  'Zaštićeno u izvoru · eBird za Srbiju ne deli prijave ove osetljive vrste. ' +
  (INAT_DATA ? 'Zato ni iNaturalist prijave ovde ne prikazujemo. ' : '') +
  'To ne znači da vrsta nije viđena.'
const gridNote = () => gridSource() + ' · 2000–2025 · ≈ 27 × 28 km'
const unavailable = 'Mreža nije dostupna bez provere licenci izvornih skupova.'
let other = '',
  showCoverage = false
const comparing = () => observations() && !!other
const showingCoverage = () => observations() && showCoverage
const oneSource = () => (metric === 'share' && documented(id)) || showingCoverage()
// Udeo i pokrivenost važe samo za jedan izvor, pa „Zajedno“ tada prelazi na eBird. Izbor se vraća kad prestane razlog.
let bothLater = false
function settleSource() {
  if (!INAT_DATA) return
  if (oneSource()) {
    if (both()) [source, bothLater] = ['ebird', true]
  } else if (bothLater) [source, bothLater] = ['oba', false]
}
const slice = (bird, src = source) => (term === YEAR ? totals(bird, src) : seasonsOf(bird, src)[term])
const sum = (counts) => Object.values(counts).reduce((a, n) => a + n, 0)
const FEW = 20
const sample = (n) => (n < FEW ? ' · mali uzorak' : '')
function share(key, n, total, of) {
  if (!documented(key) || !total) return ''
  const pct = (n / total) * 100
  return (
    ' · ' +
    (pct > 0 && pct < 0.01 ? '<0,01' : pct.toLocaleString('sr-Latn', { maximumFractionDigits: 2 })) +
    '% ' + of
  )
}
function updateChoices() {
  $('compare').innerHTML =
    '<option value="">Bez poređenja</option>' +
    names
      .filter((k) => k !== id && documented(k))
      .sort((a, z) => birds[a].n[0].localeCompare(birds[z].n[0], 'sr-Latn'))
      .map((k) => '<option value="' + k + '">' + esc(birds[k].n[0]) + '</option>')
      .join('')
  $('compare').value = other
}
$('compare').onchange = () => {
  other = $('compare').value
  showCoverage = false
  stop()
  render()
}
$('coverage').onclick = () => {
  showCoverage = !showCoverage
  other = $('compare').value = ''
  stop()
  render()
}
// Jedna rečenica uz legendu: šta znače boja i krug.
function meaning() {
  const mark = circles() ? 'Veći krug' : both() && !byShare() ? 'Tamnije polje ili veći krug' : 'Tamnije polje'
  return mark + (byShare() ? ' znači veći udeo: 5% je 5 od svakih 100 prijava ptica.' : ' znači više prijava, a ne više ptica.')
}
function reports() {
  const base = slice(coverage)
  const ids = comparing() ? [id, other] : [id]
  const counts = ids.map((k) => slice(birds[k]))
  const displayed = showingCoverage() ? [base] : counts
  const extra = both() && !showingCoverage() && !byShare() ? ids.map((k) => slice(birds[k], 'inat')) : null
  const dots = displayed.map(() => [])
  const keys = [...new Set([...displayed, ...(extra || [])].flatMap((values) => Object.keys(values)))]
  keys.sort(
    (a, z) =>
      Math.max(...displayed.map((v) => v[z] || 0)) - Math.max(...displayed.map((v) => v[a] || 0)) ||
      a.localeCompare(z),
  )
  const shapes = displayed.map(() => [])
  const rows = []
  for (const k of keys) {
    const total = base[k] || 0
    const coverageText = 'Dokumentovane vrste · ' + records(total) + sample(total)
    const values = ids.map((key, i) => {
      const n = counts[i][k] || 0
      return (comparing() || showingCoverage() ? birds[key].n[0] + ' · ' : '') + (extra ? 'eBird ' : '') + records(n) + share(key, n, total, 'svih prijava u polju') +
        (extra ? ' · iNaturalist ' + fmt(extra[i][k] || 0) : '')
    })
    const label = showingCoverage() ? coverageText : values.join(' / ')
    rows.push({
      key: k,
      name: fieldTitle(k),
      value: label,
      description: 'Polje ' + k + (showingCoverage() ? '' : ' · ' + coverageText),
    })
    selectable(
      k,
      fieldTitle(k) + ' · ' + label,
      '<p>' +
        seasonTitle() +
        ' · ' +
        gridNote() +
        ' · Polje ' +
        k +
        '</p><p>' +
        esc(showingCoverage() ? values[0] : coverageText) +
        '</p><p>Udeo u prijavama dokumentovanih vrsta u istom polju i periodu. Polje ne otkriva tačan položaj.</p>' +
        ids
          .map((key, i) =>
            counts[i][k] || extra?.[i][k]
              ? '<b>' +
                esc(birds[key].n[0]) +
                '</b>' +
                (term === YEAR ? [0, 1, 2, 3] : [term]).map((t) => provenance(key, k, t)).join('')
              : '',
          )
          .join(''),
      GEO.centers[k],
    )
    displayed.forEach((v, i) => {
      const few = byShare() && total < FEW
      const shown = byShare() ? (100 * (v[k] || 0)) / (total || 1) : v[k]
      if (circles() && v[k]) dots[i].push(dot(k, shown, few ? ' few' : ''))
      shapes[i].push(
        '<path data-key="' +
          k +
          '" data-count="' +
          (v[k] || 0) +
          (few && !circles() ? '" class="few' : '') +
          '" fill="' +
          (circles() ? 'transparent' : color(shown) || 'transparent') +
          '" d="' +
          cellAreas[k] +
          '"/>',
      )
    })
    extra?.forEach((v, i) => {
      if (v[k]) dots[i].push(dot(k, v[k]))
    })
  }
  // Kod udela je sivo polje, odnosno sivi krug, gde ima prijava drugih ptica, a ove vrste nema.
  if (byShare())
    for (const k of Object.keys(base))
      displayed.forEach((v, i) => {
        if (v[k] || withheld(ids[i])) return
        if (circles()) dots[i].push(dot(k, 0, base[k] < FEW ? ' zero few' : ' zero'))
        else shapes[i].unshift('<path' + (base[k] < FEW ? ' class="few"' : '') + ' fill="' + color(0) + '" d="' + cellAreas[k] + '"/>')
      })
  const total = sum(displayed[0])
  const seen = extra ? sum(extra[0]) : 0
  const seenNote = seen ? 'iNaturalist · ' + records(seen) + fieldCount(Object.keys(extra[0]).length) : ''
  const note = !gridAvailable
    ? unavailable
    : comparing()
      ? 'Prijave po polju'
      : total
        ? (showingCoverage() ? 'Pokrivenost · ' : extra ? 'eBird · ' : '') + records(total) +
          fieldCount(Object.keys(displayed[0]).length) +
          (showingCoverage() ? '' : share(id, total, sum(base), 'svih prijava ptica')) + (seenNote && ' / ' + seenNote)
        : seenNote ? (mergedBird(id) ? 'eBird · spojeno sa srodnom vrstom / ' : 'eBird · bez prijava / ') + seenNote
          : noRecords()
  const legend =
    (keys.length ? '<b>' + (showingCoverage() ? 'Prijave svih ptica' : byShare() ? 'Udeo među prijavama svih ptica' : (extra ? 'eBird · b' : 'B') + 'roj prijava') + ' po polju</b>' +
      scaleKeys() +
      (extra ? dotKey('iNaturalist · veći krug, više prijava', 6) : '') +
      '<span class="key"><i class="blank-key"></i>' + (byShare() ? 'nema prijava nijedne ptice' : 'nema prijava, a ptice možda ima') + '</span>' +
      (byShare() && circles() ? '<span class="key"><i class="few-key round zero"></i>nije prijavljena, premalo podataka</span>' : '') +
      (byShare() ? '<span class="key"><i class="few-key' + (circles() ? ' round"></i>prijavljena, ' : '"></i>') + 'premalo podataka, manje od ' + FEW + ' prijava svih ptica</span>' : '') +
      (showingCoverage() ? '' : hint(meaning())) : '') +
    hint(note + ' · ' + (term === YEAR ? '' : months[term] + ' · ') + gridNote())
  const panels = displayed.map((v, i) => ({
    label: comparing() ? birds[ids[i]].n[0] + ' · ' + records(sum(v)) + (extra ? ' / iNaturalist ' + fmt(sum(extra[i])) : '') : '',
    shapes: shapes[i].join('') + dots[i].join(''),
  }))
  const header = seasonTitle() + ' · ' + (term === YEAR ? '' : months[term] + ' · ') + gridNote()
  const text = comparing()
    ? panels.map((p) => p.label).join(' / ')
    : !gridAvailable
      ? unavailable
      : total || seen
        ? note
        : term === 3 && sites().length
          ? 'Zimski nalazi iz literature'
          : protectedBird(id)
            ? 'Zaštićeno u izvoru'
            : mergedBird(id) ? 'Spojeno sa srodnom vrstom' : 'Bez prijava u mreži'
  const sub = !gridAvailable
    ? 'Nedostupni podaci nisu dokaz odsustva vrste.'
    : (!keys.length ? noRecords() + ' ' : '') +
      (extra ? 'Izvore ne sabiramo, jer ista osoba može da prijavi istu pticu u oba. Udeo se odnosi na eBird. ' : '') +
      (byShare() && both() ? 'Udeo računamo samo iz eBird prijava. ' : '') +
      'Pokrivenost je zbir prijava dokumentovanih vrsta. Udeo se računa za isti prostor i period. ' +
      (keys.some((k) => (base[k] || 0) < 20) ? 'Mali uzorak ima manje od 20 prijava ukupno. ' : '') +
      'Prijave ne mere broj ptica, posmatrača ili dana. Sezone nisu jednake dužine. Poređenje ne dokazuje seobu.'
  return { panels, legend, rows, header, text, sub }
}
function breedingStatus() {
  const status = b.n[3]
  if (!status) return 'Nacionalni status nepoznat'
  const source = b.n[2] === 'Crvena knjiga' && !/\b20(1[7-9]|[2-9]\d)\b/.test(status) ? ' (CK do 2016.)' : ''
  return 'Srbija · ' + status.replace('¹', '') + source + (status.includes('¹') ? ' · šira kategorija' : '')
}
// Kratka legenda za ostale uključene slojeve i upozorenja koja važe za njihovo preklapanje.
function alsoOnMap(used) {
  if (layer === 6) return ''
  const others = visible().filter((k) => k !== kindOf(layer))
  const open = (kind, title) => '<button class="open-layer" data-layer="' + kind + '" title="Otvori ovaj sloj">' + title + ' ›</button>'
  const body = {
    obs: () =>
      open('obs', 'Posmatranja') + hint('2000–2025 · ' + seasonTitle()) +
      scaleKeys() +
      (both() && !byShare() ? dotKey('iNaturalist · veći krug, više prijava', 6) : '') +
      (used.has('z') ? pinKey('Nalaz iz literature', localColors.z) : ''),
    gn: () =>
      open('gn', 'Gnežđenje') +
      (b.g.length
        ? Object.entries(grades).filter(([k]) => b.g.some((g) => g[1] === k)).map(([, [title, c]]) => swatch(c, title)).join('')
        : wholeCountry(id) ? hatchKey : '') +
      (used.has('g') ? pinKey('Nalaz iz literature', localColors.g) : ''),
    odm: () => open('odm', 'Mesta na seobi') + pinKey('Nalaz iz literature', localColors.m),
  }
  const row = (html) => '<div class="also">' + html + '</div>'
  // Uključen sloj koji ova ptica nema ne nestaje ćutke.
  const absent = ['gn', 'odm'].filter((k) => k !== kindOf(layer) && shown.has(k) && !available(k))
  const areaLayers = nature.zastita || nature.iba
  return (
    (absent.length ? row(hint('Uključeno, ali nema podataka za ovu pticu · ' + absent.map((k) => k === 'gn' ? 'Gnežđenje' : 'Mesta na seobi').join(' · '))) : '') +
    (others.length ? row(others.map((k) => body[k]()).join('')) : '') +
    (areaLayers
      ? row(
          (nature.zastita ? swatch('#49aa1f', areasReady ? 'Zaštićena područja' : areasFailed ? 'Zaštićena područja nisu učitana' : 'Učitavanje zaštićenih područja…') : '') +
            (nature.iba ? '<span class="key"><i class="iba-key"></i>Područja važna za ptice (IBA)</span>' : '') +
            (on('obs') ? hint('Polje je široko oko 27 km. Ako dodiruje takvo područje, ptica nije nužno viđena u njemu.') : hint('Ne pokazuju gde je ptica viđena.')),
        )
      : '') +
    (others.length
      ? row(hint('Slojevi potiču iz različitih izvora i godina. Ako se poklapaju, to ne dokazuje da su povezani.') +
          '<button class="open-layer" data-single="1">Ostavi samo otvoreni sloj</button>')
      : '')
  )
}
// Granice zaštićenih područja (EEA, CC BY 4.0) postoje samo u javnom paketu i učitavaju se tek kad zatrebaju.
const hasAreas = GEO.javno === true && !localFile
let areasReady = null,
  areasLoading = null,
  areasFailed = false
const areaTypes = {
  NP: 'Nacionalni park', PP: 'Park prirode', PIO: 'Predeo izuzetnih odlika', SRP: 'Specijalni rezervat prirode',
  STRP: 'Strogi rezervat prirode', ORP: 'Opšti rezervat prirode', REZ: 'Rezervat po starom zakonu', ZS: 'Zaštićeno stanište', SP: 'Spomenik prirode',
}
function loadAreas() {
  areasFailed = false
  return (areasLoading ||= fetch('mesta-granice.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(Error(r.status))))
    .then(({ features }) => {
      const out = { shapes: '', points: '', clicks: {} }
      const near = (p) => project(p).map((x) => x.toFixed(1)).join(',')
      features.forEach(({ geometry, properties: a }, i) => {
        const key = 'z' + i
        out.clicks[key] = {
          title: a.n,
          body: '<p><b>' + (areaTypes[a.t] || 'Zaštićeno područje') + '</b></p><p>Prvi put zaštićeno ' + esc(a.y) + '.</p>' +
            '<p>Granice su pojednostavljene.</p><a href="mesta.html#granice">Izvori i šta fali</a>',
          at: null,
        }
        if (geometry.type === 'Point') out.points += marker(key, geometry.coordinates, '#3d8f1a', 2.5)
        else
          out.shapes += '<path data-key="' + key + '" d="' +
            geometry.coordinates.map((poly) => poly.map((ring) => 'M' + ring.map(near).join('L') + 'Z').join('')).join('') + '"/>'
      })
      areasReady = out
    })
    .catch(() => {
      areasLoading = null
      areasFailed = true
    })
    .then(render))
}
function draw() {
  clicks = {}
  $('sources').hidden = !observations() || !(INAT_DATA || (documented(id) && gridAvailable))
  $('sources').innerHTML = $('sources').hidden ? '' : (INAT_DATA ? '<div><span>Izvor prijava</span>' +
    SOURCES.map(([v, t]) => '<button value="' + v + '" aria-pressed="' + (source === v) + '"' +
      (v === 'oba' && oneSource() ? ' aria-disabled="true" aria-describedby="one-source"' : '') + '>' + t + '</button>').join('') +
    (oneSource() ? '<p id="one-source" role="tooltip">Ovde važi samo jedan izvor, jer izvore ne sabiramo.</p>' : '') + '</div>' : '') +
    (documented(id) && gridAvailable ? '<div><span>Prikaži</span>' +
      [['count', 'Broj prijava'], ['share', 'Udeo']]
        .map(([v, t]) => '<button value="' + v + '" aria-pressed="' + (metric === v) + '">' + t + '</button>').join('') + '</div>' : '')
  $('research').hidden = embedded || !observations() || !gridAvailable
  $('coverage').ariaPressed = String(showCoverage)
  if (observations()) term = layer
  address()
  const report = observations() || on('obs') ? reports() : null
  const panels = report?.panels || [{ label: '', shapes: '' }]
  let legend = (observations() && report?.legend) || '',
    pins = ''
  const surfaces = { gn: '', zastita: '' }
  if (on('gn')) {
    const over = on('obs')
    const whole = wholeCountry(id)
    if (whole) {
      const [, title, body] = GEO.prazno[id].g
      selectable('srbija', title, '<p>' + esc(body) + '</p><p>Šrafura ne pokazuje mesta gnezda.</p>', null)
      surfaces.gn +=
        (over ? '' : '<defs>' + hatch + '</defs>') + '<path class="whole" data-key="srbija" fill="url(#' + (over ? 'sr-cela' : 'srafura') + ')" d="' + outline + '"/>'
    }
    const counts = {}
    for (const [code, grade, page, name] of b.g) {
      counts[grade] = (counts[grade] || 0) + 1
      const [title, fill] = grades[grade]
      selectable(
        'g' + code,
        GEO.regions[code],
        '<p>Ocena gnežđenja · ' +
          title +
          ' (CK do 2016.). Navod se odnosi na oblast, bez položaja gnezda.</p><p><i>' +
          esc(name) +
          '</i></p>' +
          ref('CK', page),
        centers[code],
      )
      if (regionAreas[code])
        surfaces.gn +=
          (over ? '<path class="casing" d="' + regionAreas[code] + '"/>' : '') +
          '<path data-key="g' + code + '"' + (over ? ' class="over" style="stroke:' + fill + '"' : '') +
          ' fill="' + (over ? 'url(#sr-' + grade.replaceAll(' ', '') + ')' : fill) + '" d="' + regionAreas[code] + '"/>'
    }
    if (over && surfaces.gn) surfaces.gn = sparseAll + surfaces.gn
    if (layer === 4)
      legend =
        hint(breedingStatus()) +
        (b.g.length
          ? '<b>Oblasti u CK</b>' +
            Object.entries(grades)
              .filter(([key]) => counts[key])
              .map(([key, [title, c]]) => swatch(c, title + ' · ' + counts[key]))
              .join('')
          : whole
            ? hatchKey
            : '')
  }
  if (layer === 5)
    legend = sites().length ? hint('Nalazi tokom seobe iz literature. Putanje nisu poznate.') : ''
  if (layer !== 6 && !shown.has(kindOf(layer)))
    legend = '<b>Ovaj sloj je isključen.</b><button class="open-layer" data-layer="' + kindOf(layer) + '">Uključi ga</button>'
  if (nature.zastita && areasReady) {
    surfaces.zastita = '<g class="zastita' + (on('obs') || on('gn') ? ' over' : '') + '">' + areasReady.shapes + '</g>'
    Object.assign(clicks, areasReady.clicks)
    pins += '<g opacity="' + alpha.zastita / 100 + '" data-sloj="zastita">' + areasReady.points + '</g>'
  }
  if (nature.iba) {
    pins += '<g opacity="' + alpha.iba / 100 + '" data-sloj="iba">'
    IBA_RS.forEach(([name, lon, lat], i) => {
      selectable('iba' + i, name, '<p><b>Područje važno za ptice (IBA)</b></p><p>Tačka ne znači da je izabrana ptica ovde viđena. Položaj je približan.</p>' +
        link('https://pticesrbije.rs/wp-content/uploads/Detlic-18.pdf#page=13', 'DZPPS · Detlić 18'), [lon, lat])
      pins += marker('iba' + i, [lon, lat], '#6933a8', 4)
    })
    pins += '</g>'
  }
  const used = new Set()
  const local = { g: '', m: '', z: '' }
  b.p.forEach(([l, title, lon, lat], i) => {
    if (!(l in local) || !localOn(l)) return
    const body = b.p
      .filter((v) => v[1] === title && v[0] === l)
      .map(
        (v) =>
          '<p>' +
          esc(v[5]) +
          '<br>' +
          esc(v[4]) +
          (v[2] == null ? ' Podatak je regionalni, bez tačke na mapi.' : '') +
          '</p>' +
          ref(v[6], v[7]),
      )
      .join('')
    selectable('p' + i, title, body, lon == null ? null : [lon, lat])
    if (lon != null && b.p.findIndex((v) => v[1] === title && v[0] === l) === i) {
      local[l] += marker('p' + i, [lon, lat], localColors[l])
      used.add(l)
    }
  })
  for (const [l, html] of Object.entries(local))
    if (html) {
      const kind = { g: 'gn', m: 'odm', z: 'obs' }[l]
      pins += '<g opacity="' + alpha[kind] / 100 + '" data-sloj="' + kind + '">' + html + '</g>'
    }
  if (used.has(localLayer())) legend += pinKey('Nalaz iz literature', localColors[localLayer()])
  legend += alsoOnMap(used)
  if (layer === 6) {
    const rows = GEO.trips[trip]
    const [date, place] = rows[upto - 1]
    pins =
      '<polyline class="trip" points="' +
      rows
        .slice(0, upto)
        .map((r) => point(r.slice(2, 4)))
        .join(' ') +
      '"/>'
    legend = hint(trip + ' · ' + date + ' · ' + place) + '<span class="stages">'
    rows.forEach(([date, name, lon, lat, page], i) => {
      selectable(
        't' + i,
        name,
        '<p>' +
          date +
          ' · ' +
          trip +
          ' · Položaj je uopšten. Linije pokazuju redosled stanica.</p>' +
          ref('CIC', page),
        [lon, lat],
      )
      pins += marker(
        't' + i,
        [lon, lat],
        i === upto - 1 ? '#ba411d' : i < upto ? '#193f36' : '#b6b2a1',
        i === upto - 1 ? 3 : 2,
      )
      legend +=
        '<button data-stop="' +
        i +
        '" aria-label="' +
        esc(name) +
        '" aria-current="' +
        (i === upto - 1) +
        '">' +
        (i + 1) +
        '</button>'
    })
    legend += '</span>'
  }
  if (!documented(id)) legend = '<b>Vrsta za proveru</b>' + legend
  $('credit').textContent = 'Natural Earth' + (on('obs') && gridAvailable ? ' · ' + gridSource() : '') + (nature.zastita && areasReady ? ' · © EEA, NatDA v24, CC BY 4.0' : '')
  $('legend').innerHTML = legend
  canvas.dataset.polja = (observations() && report?.rows.length) || 0
  canvas.innerHTML = panels
    .map((p, i) => {
      const all = { ...surfaces, obs: on('obs') ? p.shapes : '' }
      const stack = [...order].reverse().filter((k) => all[k])
      return panel(p.label, stack.map((k) => '<g data-sloj="' + k + '" opacity="' + alpha[k] / 100 + '">' + all[k] + '</g>').join(''), pins, i)
    })
    .join('')
  const why = layer === 4 ? missing('g')?.slice(1) : layer === 5 ? missing('m') : null
  $('why').hidden = !why
  $('why').innerHTML = why ? '<b>' + esc(why[0]) + '</b><p>' + esc(why[1]) + '</p>' : ''
  updateView()
  layerPanel()
  return observations() ? report : null
}

function stop() {
  clearInterval(timer)
  timer = null
}
function highlight(key) {
  document
    .querySelectorAll('#places button')
    .forEach((el) => el.classList.toggle('highlighted', el.dataset.open === key))
}
function close() {
  const open = !pop.hidden
  if (pop.contains(document.activeElement)) popupOrigin?.focus({ preventScroll: true })
  pop.hidden = true
  tip.hidden = true
  if (open) publish()
  setChosen(null)
  highlight(null)
}
let popupOrigin
function detail(key, under = []) {
  const rec = clicks[key]
  if (!rec) return
  close()
  popupOrigin = document.activeElement
  frameSelection(key)
  stop()
  controls()
  publish(key)
  highlight(key)
  setChosen(key)
  pop.innerHTML =
    '<button class="close" aria-label="Zatvori">×</button><h3>' + esc(rec.title) + '</h3>' + rec.body +
    under.map((k) => '<section class="also-here"><h4>' + esc(clicks[k].title) + '</h4>' + clicks[k].body + '</section>').join('')
  pop.hidden = false
  pop.scrollTop = 0
  pop.querySelector('button').onclick = returnHome
  if (popupOrigin?.closest('#places')) pop.querySelector('button').focus({ preventScroll: true })
}
function controls() {
  const btn = (name, i, active, title) =>
    '<button value="' +
    i +
    '" aria-pressed="' +
    active +
    '"' +
    (title ? ' title="' + title + '"' : '') +
    '>' +
    name +
    '</button>'
  const focus = document.activeElement
  const focusId = ['tabs', 'timeline'].includes(focus?.parentNode?.id) ? focus.parentNode.id : null
  // Dugmad se ponovo iscrtavaju samo kad se promene, da klik tokom prikaza ne promaši.
  const put = (el, html) => {
    if (el._html !== html) el.innerHTML = el._html = html
  }
  put(
    $('tabs'),
    btn('Posmatranja', YEAR, observations()) +
      (regional ? btn('Gnežđenje', 4, layer === 4) : '') +
      (regional
        ? btn(
            'Mesta na seobi',
            5,
            layer === 5,
            'Mesta iz stručnih istraživanja na kojima je vrsta zabeležena u vreme seobe. Spisak nije potpun.',
          )
        : '') +
      (gpsAvailable && id === 'PS-0175' ? btn('Letovi', 6, layer === 6) : ''),
  )
  put(
    $('timeline'),
    observations() || layer === 6
      ? (layer === 6
          ? Object.keys(GEO.trips)
              .map((n) => btn(n, n, n === trip))
              .join('')
          : btn('Cela godina', YEAR, layer === YEAR) +
            tag
              .slice(0, 4)
              .map((n, i) => btn(n, i, i === layer))
              .join('')) +
          '<button class="play" value="go" aria-label="' +
          (timer ? 'Pauziraj' : 'Pokreni prikaz') +
          '">' +
          (timer ? 'Ⅱ' : '▶') +
          '</button>'
      : '',
  )
  if (focusId)
    $(focusId)
      .querySelector('button[value="' + focus.value + '"]')
      ?.focus({ preventScroll: true })
}
let summary
function publish(selected = '') {
  if (embedded && summary && window.parent !== window)
    window.parent.postMessage(
      { type: 'ptice:nalazi', id, selected, ...summary },
      localFile ? '*' : location.origin,
    )
}
function photoFor(k) {
  const cover = typeof SPISAK !== 'undefined' && SPISAK.naslovne?.[k]
  if (cover?.putanja) return cover
  const [autor, izvor, licenca, uslovi] = GEO.credits?.[k] || []
  return { putanja: 'fotografije/' + k + '.jpg', autor, izvor, licenca, uslovi, legacy: true }
}
function photoTitle(photo) {
  return ['Foto', photo.autor, photo.licenca].filter(Boolean).join(' · ')
}
function photoCredits(photo) {
  const source = photo.izvor || photo.nalaz
  return [
    esc(photo.autor || ''),
    photo.uslovi ? link(photo.uslovi, photo.licenca) : esc(photo.licenca || ''),
    source && link(source, 'izvor'),
    photo.nalaz && photo.nalaz !== source && link(photo.nalaz, 'nalaz'),
  ].filter(Boolean).join(' · ')
}
// Za profil bez minijature sačekaj da red stigne do vidljivog dela spiska.
const listPhotos = new IntersectionObserver((entries, observer) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting || !target.isConnected) continue
    target.src = target.dataset.src
    observer.unobserve(target)
  }
}, { root: $('list'), rootMargin: '90px' })
function listPhoto(k) {
  const photo = photoFor(k)
  const path = photo.minijatura ? 'src="' + esc(photo.minijatura) : 'data-src="' + esc(photo.putanja)
  return '<img loading="lazy" data-bird="' + k + '" ' + path + '" title="' + esc(photoTitle(photo)) + '" alt="">'
}
function watchListPhotos() {
  listPhotos.disconnect()
  for (const img of $('list').querySelectorAll('img[data-src]')) listPhotos.observe(img)
}
document.addEventListener('error', (e) => {
  const img = e.target
  if (!(img instanceof HTMLImageElement) || !img.dataset.bird) return
  const photo = photoFor(img.dataset.bird)
  if (img.getAttribute('src') !== photo.putanja) img.src = photo.putanja
}, true)
// Sezona, sloj, izvor i boja stoje u adresi iza oznake vrste. Iste reči čita i Globus (globus.js, query).
const LAYER_WORDS = { 4: 'gnezdjenje', 5: 'mesta' }
function query() {
  const q = new URLSearchParams()
  if (LAYER_WORDS[layer]) q.set('sloj', LAYER_WORDS[layer])
  if (term !== YEAR) q.set('sezona', periods[term])
  if (INAT_DATA && !both() && !bothLater) q.set('izvor', source)
  if (metric === 'share') q.set('boja', 'udeo')
  return q.size ? '?' + q : ''
}
// Vraća sloj za choose(). Bez sloja i sezone odlučuje sama vrsta.
function readQuery(text) {
  const q = new URLSearchParams(text)
  const season = periods.indexOf(q.get('sezona'))
  term = season < 0 ? YEAR : season
  if (INAT_DATA) source = SOURCES.some(([v]) => v === q.get('izvor')) ? q.get('izvor') : 'oba'
  bothLater = false
  metric = q.get('boja') === 'udeo' ? 'share' : 'count'
  const opened = Object.keys(LAYER_WORDS).find((n) => LAYER_WORDS[n] === q.get('sloj'))
  return regional && opened ? +opened : season < 0 ? undefined : season
}
function address() {
  const hash = '#' + id + (embedded ? '' : query())
  if (location.hash !== hash) history.replaceState(null, '', hash)
  $('globe').href = 'Globus.html#' + id + query()
}
function render() {
  settleSource()
  close()
  controls()
  const report = draw()
  const list = $('places')
  if (!embedded) {
    const cover = photoFor(id)
    const credits = cover.legacy && cover.izvor
      ? link(cover.izvor, cover.autor) + ' · ' + link(cover.uslovi, cover.licenca)
      : photoCredits(cover)
    const photo = credits
      ? '<figure><button id="pic" aria-label="Uvećaj fotografiju"><img data-bird="' + id + '" src="' +
        esc(cover.minijatura || cover.putanja) +
        '" alt="' +
        esc(b.n[0]) +
        '"></button><figcaption>' +
        credits +
        '</figcaption></figure>'
      : ''
    $('profile').innerHTML =
      photo +
      '<div><div class="eyebrow">' +
      id +
      ' · ' +
      esc(documented(id) ? b.n[2] : 'Za proveru · ' + b.n[2]) +
      '</div><h1>' +
      esc(b.n[0]) +
      '</h1><em>' +
      esc(b.n[1]) +
      '</em></div>'
    if ($('pic'))
      $('pic').onclick = () =>
        modal('<h2>' + esc(b.n[0]) + '</h2><img src="' + esc(cover.putanja) + '" alt=""><p>' + credits + '</p>')
    $('bird').href = 'Ptice-Srbije.html#' + id
  }
  let header = '',
    text = '',
    sub = ''
  const rows = []
  b.p.forEach(([k, n, x, y, note, date], i) => {
    if (k === localLayer() && !comparing() && !showingCoverage())
      rows.push({
        key: 'p' + i,
        name: n,
        value: date,
        description: note + (x == null ? ' Podatak je regionalni, bez tačke na mapi.' : ''),
      })
  })
  if (report) {
    header = report.header
    text = report.text
    sub = report.sub
    rows.push(...report.rows)
  } else if (layer === 4) {
    header = 'Gnežđenje · nacionalni status prema izvoru'
    text = breedingStatus()
    sub =
      (b.n[3]?.includes('¹') ? 'Kategorija obuhvata potvrđeno, verovatno i moguće gnežđenje. ' : '') +
      (b.g.length
        ? 'Ocene po oblastima (CK do 2016.) · ' +
          Object.entries(grades)
            .map(([key, [name]]) => name + ' ' + b.g.filter((g) => g[1] === key).length)
            .join(' · ') +
          '. Istorijski i mogući navodi ne potvrđuju aktuelno gnežđenje.'
        : (GEO.prazno?.[id]?.g || []).slice(1).join('. ')) +
      (sites().length ? ' Lokalni nalazi imaju sopstvene datume.' : '')
    for (const [k, st] of b.g)
      rows.push({ key: 'g' + k, name: GEO.regions[k], value: grades[st][0] + ' · CK do 2016.' })
  } else if (layer === 5) {
    header = 'Mesta na seobi u Srbiji · stručni izvori'
    const none = missing('m')
    text = sites().length ? 'Mesta iz istraživanja seobe' : none ? none[0] : 'Bez zabeleženih mesta'
    sub =
      (sites().length
        ? 'Mesta na kojima je vrsta zabeležena u istraživanjima seobe. Spisak nije potpun, jer sadrži samo mesta opisana u literaturi. '
        : (none?.[1] || '') + ' ') +
      (none?.[0] === 'Ne važi za ovu vrstu'
        ? ''
        : 'Sama prolećna ili jesenja prijava ne potvrđuje seobu. Putanja pojedinačne ptice ovde nije poznata.')
  } else {
    header = 'Satelitsko praćenje · ' + (trip === 'Sani' ? '1–2. jul 2016.' : '13–16. jul 2014.')
    text = trip + ' · ' + upto + ' / ' + GEO.trips[trip].length + ' stanica'
    sub = 'Linije povezuju objavljene stanice letnjeg kretanja. Tačan tok leta između njih nije poznat.'
    GEO.trips[trip].forEach(([date, place], i) =>
      rows.push({ key: 't' + i, name: i + 1 + '. ' + place, value: date }),
    )
  }
  if (!documented(id)) sub = 'Vrsta za proveru, izvan zbira dokumentovanih vrsta. ' + sub
  summary = {
    header,
    text,
    sub,
    layer,
    rows,
    totals: gridAvailable ? seasonsOf(b).map(sum) : [],
    second: both() ? b.i.map(sum) : null,
    source: gridSource(),
  }
  if (embedded) return publish()
  $('info').innerHTML =
    '<div class="eyebrow">' +
    esc(header) +
    '</div><h2>' +
    esc(text) +
    '</h2><p>' +
    esc(sub) +
    '</p>' +
    (layer === 4 && regional && b.n[4]
      ? link(b.n[4], b.n[2] === 'Crvena knjiga' ? 'Crvena knjiga · do 2016.' : 'Izvor statusa')
      : layer === 6
        ? ref('CIC', trip === 'Sani' ? 42 : 41)
        : '')
  list.innerHTML = rows
    .map(
      (r) =>
        '<button data-open="' +
        r.key +
        '">' +
        esc(r.name) +
        '<small>' +
        esc(r.value) +
        (r.description ? ' · ' + esc(r.description) : '') +
        '</small></button>',
    )
    .join('')
  publish()
}
function layerTo(n) {
  stop()
  const reframe = n === 6 || layer === 6
  if (n === 6) upto = GEO.trips[trip].length
  if (!pop.hidden) close()
  const kind = kindOf(n)
  // Kad je na mapi više slojeva, izbor otvara još jedan i ostavlja ostale. Inače zamenjuje jedini.
  if (kind) shown = visible().length > 1 && layer !== 6 ? shown.add(kind) : new Set([kind])
  layer = n
  render()
  if (reframe) frameLayer()
}
function choose(k, n) {
  if (!documented(k)) $('working').checked = true
  b = birds[k]
  id = k
  if (other === id) other = ''
  if (!embedded) updateChoices()
  stop()
  const before = layer
  layer =
    n ??
    ([...b.s, ...b.i].some((m) => Object.keys(m).length)
      ? YEAR
      : b.g.length || b.p.some((p) => p[0] === 'g')
        ? 4
        : b.p.some((p) => p[0] === 'm')
          ? 5
          : b.p.some((p) => p[0] === 'z')
            ? 3
            : YEAR)
  const kind = kindOf(layer)
  if (kind && !shown.has(kind)) shown = visible().length > 1 ? shown.add(kind) : new Set([kind])
  document.querySelector('aside').scrollTop = 0
  stepper()

  render()
  if (before === 6 || layer === 6) frameLayer()
}
function openFinding(key) {
  if (!summary.rows.some((r) => r.key === key)) return
  stop()
  if (key[0] === 't') {
    upto = Number(key.slice(1)) + 1
    render()
  }
  detail(key)
}
if (embedded)
  window.addEventListener('message', (e) => {
    if ((!localFile && e.origin !== location.origin) || e.source !== window.parent || e.data?.id !== id)
      return
    if (e.data.type === 'ptice:ready') publish()
    if (e.data.type === 'ptice:select') openFinding(e.data.key)
    if (
      e.data.type === 'ptice:layer' &&
      (regional || ![4, 5].includes(e.data.layer)) &&
      [0, 1, 2, 3, 4, 5, 7].includes(e.data.layer)
    )
      layerTo(e.data.layer)
  })
$('places').onclick = (e) => {
  const key = e.target.closest('button')?.dataset.open
  if (!key) return
  openFinding(key)
  if (innerWidth <= 780) $('map').scrollIntoView()
}
$('legend').onclick = (e) => {
  const open = e.target.closest('[data-layer]')?.dataset.layer
  if (open) return layerTo(layerOf(open))
  if (e.target.closest('[data-single]')) {
    shown = new Set([kindOf(layer)])
    return render()
  }
  const stopIndex = e.target.dataset.stop
  if (layer !== 6 || stopIndex == null) return
  stop()
  upto = Number(stopIndex) + 1
  render()
}
// Spisak slojeva (slojevi-spisak.js). U profilu, gde je mapa mala, ostaju samo dugmad iznad nje.
const layerOf = (kind) => ({ obs: term, gn: 4, odm: 5 })[kind]
const paint = (kind) => {
  for (const g of canvas.querySelectorAll('[data-sloj="' + kind + '"]')) g.setAttribute('opacity', alpha[kind] / 100)
}
const updateLayers = createLayerList($('layer-list'), [
  { title: 'Za izabranu pticu', note: 'Menja se kad izabereš drugu pticu.', bird: true, items: [
    ...(regional ? [{ id: 'odm', input: 'sloj-odm', name: 'Mesta na seobi', swatch: 'odm' }] : []),
    ...(regional ? [{ id: 'gn', input: 'sloj-gn', name: 'Gnežđenje', swatch: 'gn', surface: true }] : []),
    { id: 'obs', input: 'sloj-obs', name: 'Posmatranja', swatch: 'obs', surface: true },
  ] },
  { title: 'Područja u Srbiji', note: 'Ista su za svaku pticu i crtaju se preko njenih podataka.', items: [
    { id: 'iba', input: 'iba', name: 'Područja važna za ptice (IBA)', swatch: 'iba' },
    ...(hasAreas ? [{ id: 'zastita', input: 'zastita', name: 'Zaštićena područja', swatch: 'zastita', surface: true }] : []),
  ] },
], {
  toggle(kind, value) {
    if (kind in nature) {
      nature[kind] = value
      if (kind === 'zastita' && value && !areasReady) loadAreas()
      return render()
    }
    if (layer === 6) return layerTo(layerOf(kind))
    if (value) {
      shown.add(kind)
      if (!on(kindOf(layer)) || !available(kindOf(layer))) layer = layerOf(kind)
    } else {
      shown.delete(kind)
      if (kind === kindOf(layer)) {
        stop()
        const next = visible()[0]
        if (next) layer = layerOf(next)
      }
    }
    render()
  },
  alpha(kind, value) {
    alpha[kind] = value
    paint(kind)
  },
  order(ids) {
    order = [...ids, ...ORDER.filter((k) => !ids.includes(k))]
    render()
  },
  zoom: returnHome,
})
function layerPanel() {
  updateLayers(Object.fromEntries(Object.keys(ALPHA).map((k) => [k, {
    on: k in nature ? nature[k] : layer !== 6 && shown.has(k), alpha: alpha[k], available: k in nature || available(k),
    why: k === 'gn' ? 'nema karte gnežđenja' : 'nema mesta na seobi iz literature',
  }])), order, ['Za izabranu pticu', b.n[0]])
}
function openLayers(open) {
  $('panel').hidden = !open
  $('layers').setAttribute('aria-expanded', String(open))
  if (open) {
    close()
    $('close-layers').focus({ preventScroll: true })
  } else $('layers').focus({ preventScroll: true })
}
$('layers').onclick = () => openLayers($('panel').hidden)
$('close-layers').onclick = () => openLayers(false)
$('layers-reset').onclick = () => {
  nature.zastita = nature.iba = false
  order = [...ORDER]
  alpha = { ...ALPHA }
  if (kindOf(layer)) shown = new Set([kindOf(layer)])
  render()
}
$('gps').hidden = !gpsAvailable
if (gpsAvailable)
  $('gps').onclick = () => {
    trip = 'Sani'
    upto = GEO.trips[trip].length
    choose('PS-0175', 6)
  }
$('tabs').onclick = (e) => {
  if (e.target.tagName === 'BUTTON') layerTo(+e.target.value)
}
$('sources').onclick = (e) => {
  const button = e.target.closest('button')
  const v = button?.value
  if (!v) return
  // Isključeno dugme samo pokaže zašto. Na telefonu dodir sam ne daje fokus.
  if (button.ariaDisabled === 'true') return button.focus({ preventScroll: true })
  if (['count', 'share'].includes(v)) metric = v
  else [source, bothLater] = [v, false]
  render()
  $('sources').querySelector('[value="' + v + '"]').focus({ preventScroll: true })
}
$('timeline').onclick = (e) => {
  const val = e.target.value
  if (!val) return
  if (val !== 'go') {
    stop()
    if (layer === 6) {
      trip = val
      layerTo(6)
    } else layerTo(+val)
    return
  }
  if (timer) {
    stop()
    controls()
    return
  }
  if (layer === 6) {
    if (upto === GEO.trips[trip].length) upto = 1
    render()
  }
  if (layer === YEAR) {
    layer = 0
    render()
  }
  timer = setInterval(
    () => {
      if (layer === 6) {
        upto++
        if (upto === GEO.trips[trip].length) stop()
      } else {
        layer = layer === YEAR ? 0 : (layer + 1) % 4
      }
      render()
    },
    layer === 6 ? 1850 : 2900,
  )
  controls()
}
// Spisak vrsta: grupe iz galerije (atlas-spisak.js), filter po vrsti podataka i pretraga.
const search = $('search'),
  list = $('list')
const GROUPS = typeof SPISAK === 'undefined' ? [['sve', 'Sve ptice', '']] : SPISAK.groups
const groupIndex = (k) => (typeof SPISAK === 'undefined' ? 0 : (SPISAK.birds[k] ?? GROUPS.length - 1))
const has = {
  posmatranja: (k) => [...birds[k].s, ...birds[k].i].some((m) => Object.keys(m).length),
  gnezdjenje: (k) => birds[k].g.length > 0 || wholeCountry(k) || birds[k].p.some((p) => p[0] === 'g'),
  seobe: (k) => birds[k].p.some((p) => p[0] === 'm'),
}
const KINDS = [
  ['sve', 'Sve'],
  ['posmatranja', 'Posmatranja', 'k-obs'],
  ['gnezdjenje', 'Gnežđenje', 'k-gn'],
  ['seobe', 'Mesta na seobi', 'k-fly'],
]
const names = Object.keys(GEO.birds).sort(
  (a, z) => groupIndex(a) - groupIndex(z) || GEO.birds[a].n[0].localeCompare(GEO.birds[z].n[0], 'sr-Latn'),
)
const filt = { group: -1, kind: 'sve' }
let listing = false
const eligible = (k) => $('working').checked || documented(k)
const inKind = (k) => eligible(k) && (filt.kind === 'sve' || has[filt.kind](k))
$('working').onchange = () => {
  if (!eligible(id) && names.some(eligible)) choose(names.find(eligible), keptLayer())
  openList(false)
  stepper()
}
// Redosled za ‹ › : izabrana grupa i vrsta podataka, a ako trenutna ptica nije u njemu, njena grupa.
function sequence() {
  const seq = names.filter((k) => inKind(k) && (filt.group < 0 || groupIndex(k) === filt.group))
  if (seq.includes(id)) {
    const kind = filt.kind === 'sve' ? '' : ' · ' + KINDS.find((x) => x[0] === filt.kind)[1]
    return { seq, scope: (filt.group < 0 ? 'Sve vrste' : GROUPS[filt.group][1]) + kind }
  }
  return {
    seq: names.filter((k) => eligible(k) && groupIndex(k) === groupIndex(id)),
    scope: GROUPS[groupIndex(id)][1],
  }
}
function stepper() {
  const { seq, scope } = sequence()
  $('where').innerHTML =
    '<small>' + esc(scope) + '</small><b>' + (seq.indexOf(id) + 1) + ' od ' + seq.length + '</b>'
  $('where').title = 'Otvori spisak: ' + GROUPS[groupIndex(id)][1]
}
// Pri promeni vrste ostaje izabrani sloj (npr. Mesta na seobi). GPS letovi postoje samo za belu kanju.
const keptLayer = () => (layer === 6 ? undefined : layer)
function step(d) {
  const { seq } = sequence()
  if (seq.length < 2) return
  choose(seq[(seq.indexOf(id) + d + seq.length) % seq.length], keptLayer())
}
$('prev').onclick = () => step(-1)
$('next').onclick = () => step(1)
function chips(found) {
  const count = (g) => found.filter((k) => g < 0 || groupIndex(k) === g).length
  $('kinds').innerHTML =
    '<span>Ima na mapi:</span>' +
    KINDS.slice(1, regional ? undefined : 2)
      .map(
        ([k, t, c]) =>
          '<button value="' +
          k +
          '" aria-pressed="' +
          (filt.kind === k) +
          '"><i class="' +
          c +
          '"></i>' +
          t +
          '</button>',
      )
      .join('')
  $('chips').innerHTML = [-1, ...GROUPS.keys()]
    .filter((g) => g < 0 || names.some((k) => groupIndex(k) === g))
    .map(
      (g) =>
        '<option value="' +
        g +
        '"' +
        (filt.group === g ? ' selected' : '') +
        '>' +
        esc(g < 0 ? 'Sve grupe' : GROUPS[g][1]) +
        ' (' +
        count(g) +
        ')</option>',
    )
    .join('')
}
function badges(k) {
  return (
    '<span class="kinds">' +
    (has.posmatranja(k) ? '<i class="k-obs" title="Posmatranja na mapi"></i>' : '') +
    (has.gnezdjenje(k) ? '<i class="k-gn" title="Gnežđenje"></i>' : '') +
    (has.seobe(k) ? '<i class="k-fly" title="Mesta na seobi"></i>' : '') +
    '</span>'
  )
}
function fill() {
  const q = plain(search.value.trim())
  const found = names.filter(
    (k) => inKind(k) && (!q || plain(k + ' ' + GEO.birds[k].n.slice(0, 2).join(' ')).includes(q)),
  )
  chips(found)
  const shown = found.filter((k) => filt.group < 0 || groupIndex(k) === filt.group)
  let last = -1,
    html = ''
  for (const k of shown) {
    const g = groupIndex(k),
      r = GEO.birds[k]
    if (g !== last) {
      if (last >= 0) html += '</div>'
      html +=
        '<div class="grp"><h4>' +
        esc(GROUPS[g][1]) +
        ' <span>' +
        shown.filter((x) => groupIndex(x) === g).length +
        '</span></h4>'
      last = g
    }
    html +=
      '<button role="option" value="' +
      k +
      '" aria-selected="' +
      (k === id) +
      '">' +
      listPhoto(k) +
      '<span class="nm">' +
      esc(r.n[0]) +
      (documented(k) ? '' : ' · za proveru') +
      '<i>' +
      esc(r.n[1]) +
      '</i></span>' +
      badges(k) +
      '</button>'
  }
  list.innerHTML =
    (html ? html + '</div>' : '') ||
    '<p class="none">Nema vrste za „' +
      esc(search.value.trim()) +
      '“' +
      (filt.group >= 0 || filt.kind !== 'sve'
        ? ' u ovom izboru. <button class="reset">Prikaži sve</button>'
        : '.') +
      '</p>'
  watchListPhotos()
}
function openList(focusCurrent) {
  if (!listing) {
    listing = true
    document.body.classList.add('listing')
    $('browser').hidden = false
    $('browse').setAttribute('aria-expanded', 'true')
  }
  fill()
  if (focusCurrent) {
    const cur = list.querySelector('[aria-selected="true"]')
    list.scrollTop = cur ? cur.offsetTop - list.offsetTop - 80 : 0
  } else list.scrollTop = 0
}
function closeList() {
  if (!listing) return
  listing = false
  document.body.classList.remove('listing')
  $('browser').hidden = true
  $('browse').setAttribute('aria-expanded', 'false')
  search.value = ''
}
$('browse').onclick = () => (listing ? closeList() : openList(true))
$('where').onclick = () => {
  filt.group = groupIndex(id)
  openList(true)
}
search.onfocus = () => openList(!search.value)
search.oninput = () => openList(false)
search.onkeydown = (e) => {
  if (e.key === 'Enter') list.querySelector('button[role=option]')?.click()
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    list.querySelector('button[role=option]')?.focus()
  }
}
list.onkeydown = (e) => {
  if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
  e.preventDefault()
  const all = [...list.querySelectorAll('button[role=option]')],
    i = all.indexOf(document.activeElement)
  if (e.key === 'ArrowUp' && i <= 0) return search.focus()
  all[Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))]?.focus()
}
list.onclick = (e) => {
  if (e.target.closest('.reset')) {
    filt.group = -1
    filt.kind = 'sve'
    return openList(false)
  }
  const k = e.target.closest('button[role=option]')?.value
  if (!k) return
  closeList()
  choose(k, keptLayer())
}
$('chips').onchange = (e) => {
  filt.group = +e.target.value
  openList(false)
  stepper()
}
$('kinds').onclick = (e) => {
  const v = e.target.closest('button')?.value
  if (!v) return
  filt.kind = filt.kind === v ? 'sve' : v
  openList(false)
  stepper()
}
document.addEventListener('keydown', (e) => {
  if (!pop.hidden || listing || e.altKey || e.ctrlKey || e.metaKey || $('modal').open) return
  const el = document.activeElement
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName) || el?.closest('#canvas')) return
  if (e.key === 'ArrowLeft') step(-1)
  if (e.key === 'ArrowRight') step(1)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('modal').open) {
    if (!$('panel').hidden) return openLayers(false)
    if (listing) {
      closeList()
      $('browse').focus()
      return
    }
    close()
    stop()
    controls()
  }
})
function modal(html) {
  stop()
  controls()
  $('content').innerHTML = html
  $('modal').showModal()
  $('modal').scrollTop = 0
}
$('modal').querySelector('button').onclick = () => $('modal').close()
$('about').onclick = () => {
  const n = names.filter(documented).length
  modal(
    '<h2>Kako čitati mapu</h2><p>Podrazumevani izbor obuhvata ' +
      n +
      ' dokumentovanih profila, uključujući istorijske i unete vrste. Vrste za proveru (' +
      (names.length - n) +
      ') dostupne su preko spiska. Njihove prijave su izvan zbira za pokrivenost.</p>' +
      '<h3>Sezonske prijave</h3><p>' + gridSource() + ' · RS i XK · 2000–2025. Polja starije mreže su široka ⅓° i visoka ¼° (oko 27 × 28 km). Fina mreža i kalendar mogu se razlikovati po obuhvatu i uparivanju naziva. Boja označava broj prijava u polju, bez interpolacije. Belo označava polja bez prijava u izboru. Prazno polje ne dokazuje odsustvo ptica.</p>' +
      '<p>Proleće traje od marta do maja, leto od juna do jula, jesen od avgusta do novembra, a zima od decembra do februara. Sezone nisu jednake dužine. Ista ptica može biti prijavljena više puta. Iz prijava se ne može utvrditi broj dana posmatranja, trend populacije ili putanja ptica.</p>' +
      '<p>Udeo je broj prijava izabrane dokumentovane vrste podeljen zbirom prijava svih dokumentovanih vrsta u istom polju ili celoj mreži za isti period. Prag za mali uzorak (ispod 20 prijava) je upozorenje, bez procene statističke pouzdanosti.</p>' +
      '<p>Izaberi polje za detalje ili koristi spisak nalaza. Uvećaj mapu za nazive oblasti. Tasteri + i − menjaju razmeru, strelice pomeraju uvećanu mapu, Home vraća početni prikaz.</p>' +
      (GEO.javno ? '<h3>Gnežđenje i mesta na seobi</h3><p>Ocene iz Crvene knjige odnose se na celu oblast do 2016. godine. Približni položaji mesta na seobi potiču iz literature i ne opisuju tačan put pojedinačnih ptica.</p>' : '') +
      (privateEdition
        ? '<h3>Lokalno istraživačko izdanje</h3><p>GBIF upiti biraju zapise CC BY ili CC0. Neki izvorni skupovi imaju drugačije uslove. Zbirne rezultate ne distribuirati bez provere skupova. Živi upiti obuhvataju sve ptice u polju i mogu dati različite rezultate.</p>' +
          '<p>Ocene gnežđenja iz Crvene knjige odnose se na presek do 2016. i na čitave oblasti. Lokalni izvori imaju zasebne datume. Satelitski praćene jedinke bele kanje imaju uopštene stanice, bez poznatog toka leta između njih.</p>' +
          Object.values(GEO.sources)
            .map(([name, url]) => '<p>' + link(url, name) + '</p>')
            .join('')
        : '') +
      (INAT_DATA ? '<h3>Dva izvora prijava</h3><p>eBird čine spiskovi posmatrača i ima mnogo više prijava. iNaturalist čine pojedinačni nalazi sa fotografijom ili zvukom čije su određenje potvrdili drugi korisnici. Prikaži ih zajedno ili odvojeno. Brojeve ne sabiramo, jer ista osoba može da prijavi istu pticu u oba.</p>' : '') +
      '<h3>Izvori</h3><p>Granice i reke · ' +
      link('https://www.naturalearthdata.com/', 'Natural Earth') +
      '. Granice su orijentacione. Prijave · ' +
      link('https://www.gbif.org/', gridSource()) +
      '.</p>' +
      (gridAvailable
        ? '<ul>' +
          datasets
            .map(
              ([key, name, doi, license]) =>
                '<li>' +
                link('https://www.gbif.org/dataset/' + key, name) +
                ' · ' +
                esc(doi || key) +
                ' · ' +
                link(license, 'Licenca skupa') +
                '</li>',
            )
            .join('') +
          (INAT_DATA ? '<li>' + link('https://doi.org/' + INAT_DATA.doi, 'iNaturalist Research-grade Observations') + ' · ' +
            esc(INAT_DATA.doi) + ' · ' + link('https://creativecommons.org/licenses/by-nc/4.0/', 'CC BY-NC 4.0') + '</li>' : '') +
          '</ul>'
        : '<p>' + unavailable + '</p>'),
  )
}
$('expand').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else if (document.fullscreenEnabled) await $('map').requestFullscreen()
  else window.open('Atlas.html#' + id + query(), '_blank', 'noopener')
}
document.addEventListener('fullscreenchange', () => {
  const caption = document.fullscreenElement ? 'Izađi iz celog ekrana' : 'Ceo ekran'
  $('expand').title = caption
  $('expand').setAttribute('aria-label', caption)
  updateView()
})
window.addEventListener('hashchange', () => {
  const [key, text] = location.hash.slice(1).split('?')
  if (Object.hasOwn(birds, key) && (key !== id || (text || '') !== query().slice(1))) choose(key, text ? readQuery(text) : undefined)
})
const [init, initQuery] = location.hash.slice(1).split('?')
if (Object.hasOwn(GEO.birds, init)) choose(init, readQuery(initQuery))
else choose(birds['PS-0157'] ? 'PS-0157' : names.find(documented) || names[0])
startMap()
