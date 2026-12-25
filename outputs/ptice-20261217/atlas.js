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
  ['oba', 'Oba izvora'],
  ['ebird', 'eBird'],
  ['inat', 'iNaturalist'],
]
let source = INAT_DATA ? 'oba' : 'ebird'
const both = () => source === 'oba'
const gridSource = () =>
  source === 'inat' ? 'iNaturalist preko GBIF-a'
    : both() ? 'eBird i iNaturalist preko GBIF-a'
      : eBird ? 'eBird preko GBIF-a' : 'GBIF'
const gridAvailable = privateEdition || (datasets.length > 0 && datasets.every(openDataset))
const gpsAvailable = privateEdition && !!GEO.trips?.Sani?.length && !!GEO.sources.CIC
// Kartica čita iste podatke, pa ono što ovo izdanje ne sme da pokaže nestaje na izvoru.
if (!regional) {
  for (const bird of Object.values(GEO.birds)) [bird.g, bird.p] = [[], []]
  delete GEO.prazno
}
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
      if (KARTICA.documented(key)) coverage.s[t][cell] = (coverage.s[t][cell] || 0) + n
    }
    return counts
  })
  const i = INAT_DATA?.polja[key] || [{}, {}, {}, {}]
  if (KARTICA.documented(key))
    i.forEach((obs, t) => {
      for (const [cell, n] of Object.entries(obs)) coverage.i[t][cell] = (coverage.i[t][cell] || 0) + n
    })
  birds[key] = { n: bird.n, raw, s, i, g: bird.g, p: bird.p }
}
// Javni paket nema privatnu arhivu upita. Izaberi isti skup, vrstu, sezonu i granice polja.
function publicCellLink(key, cell, t, inat = false) {
  if (!eBird || datasets.length !== 1 || !datasets[0][0]) return ''
  // Pretraga na GBIF-u pokazuje tačne tačke, pa za osetljive vrste vodimo samo na opis celog skupa.
  if (GEO.tiho?.includes(key))
    return '<p>Pojedinačne prijave postoje, ali vezu ka njima skrivamo mi, radi zaštite ptica. Tačne tačke mogu da otkriju gnezdo.</p>' +
      link('https://doi.org/' + (inat ? INAT_DATA.doi : datasets[0][2]), (inat ? 'iNaturalist' : 'eBird') + ' · opis celog skupa')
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
  // GBIF sajt podrazumeva Catalogue of Life. Bez ove oznake naši ključevi vrsta daju nula rezultata.
  else if (taxon) q.set('taxon_key', taxon), q.set('checklistKey', 'd7dddbf4-2cf0-4f39-9b2a-bb099caae36c')
  else q.set('scientific_name', birds[key].n[1])
  for (const country of ['RS', 'XK']) q.append('country', country)
  if (!inat) for (const license of ['CC0_1_0', 'CC_BY_4_0']) q.append('license', license)
  for (const m of [[3, 4, 5], [6, 7], [8, 9, 10, 11], [12, 1, 2]][t]) q.append('month', m)
  return link('https://www.gbif.org/occurrence/search?' + q, (inat ? 'iNaturalist' : 'eBird') + ' preko GBIF-a za period i polje')
}
function provenance(key, k, t) {
  const seen = source !== 'ebird' && birds[key].i[t][k]
  return (source === 'inat' ? '' : gridProvenance(key, k, t)) + (seen
    ? '<p><b>' + seasons[t] + '</b><br>iNaturalist · ' + records(seen) + '</p>' + publicCellLink(key, k, t, true)
    : '')
}
function gridProvenance(key, k, t) {
  const all = birds[key].raw[t][k]
  if (!all) return ''
  const query = GEO.urls?.[k + '-' + periods[t]]
  return (
    '<p><b>' +
    seasons[t] +
    '</b><br>' +
    all.map(([index, n]) => esc(GEO.taxa[index]) + ' · ' + fmt(n)).join('<br>') +
    '</p>' +
    (eBird ? publicCellLink(key, k, t) : query && privateEdition ? link(query, 'GBIF upit za polje (sve ptice)') : '')
  )
}
const $ = KARTICA.$
const {
  CLASSES, CLASS_TONES, COVER_CLASSES, EXTRA_WORDS, FEW_TONES, FLY, INAT_BLUE, INAT_ZERO, LAYER_NAMES, LAYER_WORDS, MAP_LAYERS,
  NEST, NO_DATA, OBS, RICH, RICH_CLASSES, RL, SEASON_WORDS: periods, SHARE_CLASSES, SHARE_COLORS, STAT, STOP, TRACK, WAYS,
  classOf, documented, esc, fmt, grades, hasFly, hasNest, hasStop, included, link, months, phone, ramps, records, ref, seasons,
  small, statusOf, wholeCountry,
} = KARTICA
const TRIPS = 'letovi'
const pop = $('card'),
  tip = $('tooltip')
document.querySelector('.skip').onclick = (e) => {
  e.preventDefault()
  $('canvas').focus()
}
const YEAR = 7
// `mode` je glavni prikaz: bira ga pitanje u levoj kartici i on uvek zamenjuje prethodni.
// `shown` sadrži njega i slojeve koje je posetilac dodao preko njega. `term` je sezona ili cela godina (YEAR).
let id = 'PS-0157',
  b,
  mode = OBS,
  shown = new Set([OBS]),
  term = YEAR,
  share = false,
  // Poređenje: '' ništa, 'sve' prijave svih ptica, ili oznaka druge ptice.
  compare = '',
  trip = 'Sani',
  upto = 6,
  timer,
  clicks = {}
const embedded = document.documentElement.classList.contains('embedded')
// Profil i mapa u njemu razmenjuju redni broj sloja: 0–3 sezona, 4 gnežđenje, 5 mesta na seobi, 7 cela godina.
const layerNo = () => ({ [NEST]: 4, [STOP]: 5, [TRIPS]: 6 })[mode] ?? term
const observations = () => mode === OBS
const gridOpen = () => mode === OBS || mode === RICH
const LAYERS = [STOP, NEST, OBS]
const layerHas = { [STOP]: hasStop, [NEST]: hasNest, [OBS]: () => true }
const solo = () => [STAT, RICH, TRIPS].includes(mode)
const ready = (l) => shown.has(l) && !!layerHas[l]?.(id)
const on = (l) => !solo() && ready(l)
const waiting = () => solo() ? [] : LAYERS.filter((l) => shown.has(l) && !layerHas[l](id))
const others = () => solo() ? [] : LAYERS.filter((l) => l !== mode && on(l))
const question = () => WAYS.includes(mode) || mode === TRIPS ? FLY : mode
const hasObs = (k) => [...birds[k].s, ...birds[k].i].some((m) => Object.keys(m).length)
const hasTracks = (k) => !!SPISAK.gps?.includes(k)
const hasMigration = (k) => hasFly(k) || hasStop(k) || hasTracks(k)
// Zaštićena i IBA područja ne zavise od izabrane ptice. Površine su poređane od gornje ka donjoj.
const nature = { zastita: false, iba: false }
const ORDER = ['zastita', NEST, OBS]
const ALPHA = { [STOP]: 100, iba: 100, zastita: 100, [NEST]: 100, [OBS]: 100 }
let order = [...ORDER],
  alpha = { ...ALPHA }
const namesByCell = (k) => (GEO.overlaps?.[k] || []).map((code) => GEO.regions[code])
const fieldTitle = (k) => namesByCell(k).slice(0, 2).join(' / ') || 'Polje ' + k
const seasonTitle = () => (term === YEAR ? 'Cela godina' : seasons[term])
const periodLabel = () => (term === YEAR ? 'cela godina' : seasons[term].toLowerCase() + ', ' + months[term])
const seasonsOf = (bird, src = source) => (src === 'inat' ? bird.i : bird.s)
function totals(bird, src = source) {
  const result = {}
  for (const values of seasonsOf(bird, src)) for (const [k, n] of Object.entries(values)) result[k] = (result[k] || 0) + n
  return result
}
const slice = (bird, src = source) => (term === YEAR ? totals(bird, src) : seasonsOf(bird, src)[term])
const countsOf = (k, src = source) => slice(birds[k], src)
const fields = () => Object.entries(countsOf(id)).sort(([a, n], [z, m]) => m - n || a.localeCompare(z))
// Prijave svih ptica i broj vrsta po polju, za isti period i izvor.
const aggregates = {}
const aggregate = () => (aggregates[source + term] ||= (() => {
  const species = {}
  for (const k of included)
    for (const cell of new Set([...Object.keys(countsOf(k)), ...(both() ? Object.keys(countsOf(k, 'inat')) : [])]))
      species[cell] = (species[cell] || 0) + 1
  return { species, reports: slice(coverage) }
})())
const sum = (counts) => Object.values(counts).reduce((a, n) => a + n, 0)
const localColors = { z: '#244c92', g: '#ffffff', m: '#ffd166' }
const localOn = (kind) => kind === 'z' ? on(OBS) && term === 3 && !compare : on(kind === 'g' ? NEST : STOP)
const localKind = { g: NEST, m: STOP, z: OBS }
const sites = () => b.p.filter(([kind]) => localKind[kind] === mode && localOn(kind))
// Zašto je sloj prazan: ne važi za vrstu, podatak nedostaje ili je vrsta raširena svuda.
const missing = (kind) => GEO.prazno?.[id]?.[kind]
const stripes = (name, size, angle, ground, line, width) =>
  '<pattern id="' + name + '" width="' + size + '" height="' + size + '" patternUnits="userSpaceOnUse" patternTransform="rotate(' + angle + ')">' +
  ground + '<path d="M0 0V' + size + '" stroke="' + line + '" stroke-width="' + width + '"/></pattern>'
const ground = (size, color) => '<rect width="' + size + '" height="' + size + '" fill="' + color + '"/>'
const hatch = stripes('srafura', 9, 45, ground(9, '#dcebd9'), '#4f8a5b', 5)
// Preko prijava gnežđenje je obris sa retkom šrafurom. Dve pune boje dale bi treću, koje nema u legendi.
const sparse = (name, color) => stripes(name, 9, 45, '<path d="M0 0V9" stroke="#fff" stroke-opacity=".85" stroke-width="3.4"/>', color, 1.7)
const sparseAll = '<defs>' + Object.entries(grades).map(([k, [, c]]) => sparse('sr-' + k.replaceAll(' ', ''), c)).join('') + sparse('sr-cela', '#1f6b3a') + '</defs>'
// Uz premalo podataka polje nema boju razreda. Linije idu suprotno od šrafure gnežđenja.
const fewFills = '<defs>' + Object.entries(FEW_TONES).map(([k, [paper, line]]) => stripes('malo-' + k, 5, -45, ground(5, paper), line, 2.2)).join('') + '</defs>'
function selectable(k, title, body, at) {
  clicks[k] = { title, body, at }
}
const fieldCount = (n) => ' u ' + fmt(n) + (n % 10 === 1 && n % 100 !== 11 ? ' polju' : ' polja')
const protectedBird = (k) => !!GEO.zasticeno?.includes(k)
const mergedBird = (k) => source !== 'inat' && !!GEO.spojeno?.includes(k)
// Sakriveno ili spojeno nije nula, pa se ne boji kao poznatih 0%.
const withheld = (k) => protectedBird(k) || mergedBird(k)
const mergedText =
  'Spojeno sa srodnom vrstom · GBIF ne razdvaja eBird prijave istočne i zapadne sredozemne beloguze. ' +
  'To ne znači da vrsta nije viđena.'
const protectedText =
  'Skriveno radi zaštite · eBird za Srbiju ne deli prijave ove osetljive vrste. ' +
  (INAT_DATA ? 'Zato ni iNaturalist prijave ovde ne prikazujemo. ' : '') +
  'Vrsta je zabeležena u Srbiji, ali ne pokazujemo gde.'
const CELL_KM = '27 × 28 km'
const gridNote = () => gridSource() + ' · 2000–2025 · ≈ ' + CELL_KM
const unavailable = 'Mreža nije dostupna bez provere licenci izvornih skupova.'
function emptyMessage() {
  if (term === 3 && sites().length)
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
  if (protectedBird(id)) return protectedText
  if (mergedBird(id)) return mergedText
  if (term === YEAR) return 'Nema prijava sa položajem u izboru za 2000–2025. To ne dokazuje odsustvo vrste.'
  return emptyMessage()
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
// Deo prozora koji ne prekrivaju kartica, traka „Na mapi“ i dugmad. U njega staje cela Srbija.
function freeArea(svg) {
  const box = svg.getBoundingClientRect()
  const whole = { left: 0, top: 0, right: box.width, bottom: box.height }
  if (embedded) return whole
  const rect = (el) => {
    const r = $(el).getBoundingClientRect()
    return r.width && r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom ? r : null
  }
  const bird = rect('bird'), tools = rect('tools'), strip = rect('on-map'), row = rect('seasons'), credit = rect('credit')
  // Red sa dobima godine nemaju svi prikazi, ali mu mesto ostaje, da se mapa ne pomera.
  const top = Math.max(0, (strip ? strip.bottom + 48 : row?.bottom || 0) - box.top) + 8
  // Natpisi dve mape u poređenju stoje odmah ispod trake.
  canvas.style.setProperty('--ispod-trake', top + 'px')
  return {
    left: bird && !phone.matches ? bird.right - box.left + 14 : 8,
    top: phone.matches ? (compare ? 40 : 6) : top + (compare ? 34 : 0),
    right: (tools ? tools.left - box.left : box.width) - 10,
    bottom: (credit ? credit.top - box.top : box.height) - 8,
  }
}
function updateView() {
  const drawn = [...canvas.querySelectorAll('svg')]
  // Dve mape u poređenju dele isti slobodan prostor, da razmera i položaj budu jednaki.
  const spaces = drawn.map(freeArea)
  const free = {
    left: Math.max(...spaces.map((f) => f.left)), top: Math.max(...spaces.map((f) => f.top)),
    right: Math.min(...spaces.map((f) => f.right)), bottom: Math.min(...spaces.map((f) => f.bottom)),
  }
  for (const svg of drawn) {
    const { clientWidth: W, clientHeight: H } = svg
    if (!W || !H) continue
    // px je broj ekranskih tačaka u jednom kilometru.
    const px = scale * Math.max(0.2, Math.min((free.right - free.left) / 380, (free.bottom - free.top) / 520))
    const w = (free.right - free.left) / px, h = (free.bottom - free.top) / px
    cx = w >= 380 ? 190 : Math.min(380 - w / 2, Math.max(w / 2, cx))
    cy = h >= 520 ? 260 : Math.min(520 - h / 2, Math.max(h / 2, cy))
    svg.setAttribute('viewBox', [cx - (free.left + free.right) / 2 / px, cy - (free.top + free.bottom) / 2 / px, W / px, H / px].map((v) => v.toFixed(3)).join(' '))
    const km = [200, 100, 50, 20, 10, 5, 2].find((n) => n * px <= 125) || 1
    $('scale').style.width = km * px + 'px'
    $('scale').textContent = '≈ ' + km + ' km'
    svg.classList.toggle('labels', px >= 1.6 && $('names').ariaPressed === 'true')
  }
  canvas.classList.toggle('zoomed', scale > 1)
  $('zout').disabled = scale === 1
  $('zin').disabled = scale === 10
  placeCard()
}
function frameLayer() {
  scale = 1
  if (mode === TRIPS) {
    const coords = GEO.trips[trip].map((r) => project(r.slice(2, 4)))
    const xs = coords.map(([x]) => x),
      ys = coords.map(([, y]) => y)
    cx = (Math.min(...xs) + Math.max(...xs)) / 2
    cy = (Math.min(...ys) + Math.max(...ys)) / 2
    scale = Math.min(5, 310 / (Math.max(...xs) - Math.min(...xs)), 420 / (Math.max(...ys) - Math.min(...ys)))
  }
  updateView()
}
// Izbor iz spiska nalaza približava mapu. Klik na samu mapu je ne pomera.
function frameSelection(key) {
  if (!clicks[key].at) return
  const [x, y] = project(clicks[key].at)
  scale = Math.max(2, scale)
  const narrow = canvas.clientWidth <= 630
  cx = x - (embedded && !narrow ? 55 / scale : 0)
  cy = y - (embedded && narrow ? 100 / scale : 0)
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
const mapPoint = (svg, e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
// Klik na polje bez prijava objašnjava zašto je prazno, umesto da ćuti.
function blank(e) {
  const svg = e.target.closest('svg')
  if (!svg || !on(OBS) || !gridAvailable) return false
  const p = mapPoint(svg, e)
  const cell = Math.floor((p.x / 80 + 18.55) * 3) + '-' + Math.floor((46.35 - p.y / 111) * 4)
  if (!cellAreas[cell] || clicks[cell]) return false
  const n = slice(coverage)[cell] || (both() && slice(coverage, 'inat')[cell]) || 0
  const why = protectedBird(id) ? protectedText : mergedBird(id) ? mergedText
    : n ? 'Ove vrste nema među prijavama, ali ima ' + records(n) + ' drugih ptica. To ne dokazuje da je ovde nema.'
      : 'Odavde nema prijava nijedne ptice. To ne znači da ptica nema, već da niko nije poslao podatke.'
  selectable('prazno', fieldTitle(cell) + ' · bez prijava', '<p>' + esc(seasonTitle() + ' · ' + gridNote()) + '</p><p>' + esc(why) + '</p>', null)
  detail('prazno', [], [p.x, p.y])
  return true
}
function startMap() {
  $('homebtn').onclick = returnHome
  const zoom = (factor) => {
    scale = Math.max(1, Math.min(10, scale * factor))
    updateView()
  }
  $('zin').onclick = () => zoom(1.5)
  $('zout').onclick = () => zoom(1 / 1.5)
  $('names').onclick = () => {
    const enabled = !canvas.querySelector('svg.labels')
    $('names').ariaPressed = String(enabled)
    if (enabled && scale < 10) {
      const svg = canvas.querySelector('svg')
      const now = svg.getScreenCTM().a
      if (now < 1.61) scale = Math.min(10, scale * 1.61 / now)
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
    e.stopPropagation()
  }
  // Točkić zumira samo veliku mapu. U profilu bi zaustavio listanje strane.
  if (!embedded)
    canvas.addEventListener('wheel', (e) => {
      const svg = e.target.closest('svg')
      if (!svg) return
      e.preventDefault()
      const before = mapPoint(svg, e)
      scale = Math.max(1, Math.min(10, scale * Math.exp(-e.deltaY * (e.deltaMode ? 0.04 : 0.0015))))
      updateView()
      const after = mapPoint(svg, e)
      cx += before.x - after.x
      cy += before.y - after.y
      updateView()
    }, { passive: false })
  let drag, moved
  // Dva prsta na telefonu: razmak između njih menja razmeru.
  const fingers = new Map()
  let pinch = null
  const spread = () => {
    const [a, z] = [...fingers.values()]
    return Math.hypot(a.x - z.x, a.y - z.y)
  }
  canvas.onpointerdown = (e) => {
    const svg = e.target.closest('svg')
    if (!svg) return
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size === 2 && !embedded) {
      pinch = { spread: spread(), scale }
      moved = true
      drag = null
      return
    }
    moved = false
    if (scale > 1) drag = { x: e.clientX, y: e.clientY, cx, cy, svg }
  }
  canvas.onpointermove = (e) => {
    tip.hidden = true
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch && fingers.size === 2) {
      scale = Math.max(1, Math.min(10, pinch.scale * spread() / pinch.spread))
      return updateView()
    }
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
  const release = (e) => {
    fingers.delete(e.pointerId)
    pinch = null
    drag = null
  }
  canvas.onpointerleave = (e) => {
    tip.hidden = true
    release(e)
  }
  canvas.onpointerup = canvas.onpointercancel = release
  canvas.onclick = (e) => {
    if (moved) return
    if (!embedded && !$('panel').hidden) return openLayers(false)
    const key = e.target.dataset.key
    if (!key && pop.hidden && blank(e)) return
    if (!key) return close()
    // Kartica čita sve uključene slojeve na mestu klika, od gornjeg ka donjem.
    // Dodirnuta tačka ide prva. Kod površina je prvi glavni prikaz.
    const mine = (k) => ({ [OBS]: /^\d/, [RICH]: /^\d/, [NEST]: /^(g|srbija)/ })[mode]?.test(k)
    const all = [...new Set(document.elementsFromPoint(e.clientX, e.clientY).map((el) => canvas.contains(el) && el.dataset.key))].filter((k) => k && clicks[k])
    const first = (e.target.tagName !== 'circle' && all.find(mine)) || key
    const p = mapPoint(e.target.closest('svg'), e)
    detail(first, all.filter((k) => k !== first).slice(0, 6), e.target.tagName === 'circle' && clicks[first].at ? project(clicks[first].at) : [p.x, p.y])
  }
  new ResizeObserver(updateView).observe(canvas)
  // Mapa se pomera kad se promeni prostor pored nje, npr. kad se traka „Na mapi“ prelomi u dva reda.
  if (!embedded) for (const el of ['bird', 'top', 'tools']) new ResizeObserver(updateView).observe($(el))
}
function panel(label, shapes, pins, index) {
  const clip = 'land' + index
  return (
    '<div class="panel">' +
    (label ? '<strong>' + esc(label) + '</strong>' : '') +
    '<svg role="img" aria-label="' +
    esc(label || (mode === RICH ? 'Sve vrste zajedno' : b.n[0]) + ' · ' + seasonTitle()) +
    '">' +
    '<defs><clipPath id="' + clip + '"><path d="' + outline + '"/></clipPath></defs>' +
    '<path class="land" d="' + outline + '"/><g clip-path="url(#' + clip + ')">' +
    '<path class="borders" d="' + Object.values(regionAreas).join('') + '"/>' +
    shapes +
    '<path class="rivers" d="' + rivers + '"/></g>' +
    '<path class="border" d="' + outline + '"/><g class="names">' + labels + '</g>' +
    pins +
    '</svg></div>'
  )
}
const marker = (key, pos, color, r = 5) =>
  '<circle transform="translate(' + point(pos) + ')" data-key="' + key + '" r="' + r + '" fill="' + color + '"' + (['#ffffff', '#ffd166'].includes(color) ? ' class="pale"' : '') + '/>'
// iNaturalist su uvek plavi krugovi, da se izvor vidi i bez čitanja legende. Razred određuje veličinu.
const circles = () => source === 'inat' && mode !== RICH
const overlay = () => both() && !share && mode === OBS && compare !== 'sve'
const DOTS = [2.4, 3.6, 5, 6.6, 8.4]
const oneSource = () => mode !== RICH && (share || compare === 'sve')
// Udeo i poređenje sa svim pticama važe samo za jedan izvor, pa „Oba izvora“ tada prelazi na eBird. Izbor se vraća kad prestane razlog.
let bothLater = false
function settleSource() {
  if (!INAT_DATA) return
  if (oneSource()) {
    if (both()) [source, bothLater] = ['ebird', true]
  } else if (bothLater) [source, bothLater] = ['oba', false]
}
const sample = (n) => (n < small ? ' · mali uzorak' : '')
function shareText(key, n, total, of) {
  if (!documented(key) || !total) return ''
  const pct = (n / total) * 100
  return (
    ' · ' +
    (pct > 0 && pct < 0.01 ? '<0,01' : pct.toLocaleString('sr-Latn', { maximumFractionDigits: 2 })) +
    '% ' + of
  )
}
// Jedna karta u okviru: brojevi po polju, razredi i boje. `few` šara polja sa premalo prijava svih ptica.
const classKey = (n, { classes }) => classOf(n, classes)
const fillOf = (n, look) => look.colors[CLASS_TONES[classKey(n, look)]]
const LOOKS = {
  count: { classes: CLASSES, colors: ramps.warm },
  share: { classes: SHARE_CLASSES, colors: SHARE_COLORS, few: ['zero', 'seen'] },
  all: { classes: COVER_CLASSES, colors: ramps.all, few: ['cover', 'cover'] },
  rich: { classes: RICH_CLASSES, colors: ramps.rich },
}
// Uz premalo podataka udeo lako ispadne ogroman (1 od 3 prijave), pa je takav krug uvek mali.
const dot = (k, n, look, few) => {
  const r = DOTS[few ? Number(n > 0) : classKey(n, look)]
  return '<circle class="inat' + (n ? '' : ' zero') + (few ? ' few' : '') + '" transform="translate(' + point(GEO.centers[k]) + ')" r="' + r + '" style="--r:' + r + 'px"/>'
}
function gridShapes(values, look, base, extra) {
  const shapes = [], dots = []
  for (const [k, n] of Object.entries(values)) {
    if (!cellAreas[k]) continue
    const few = look.few && (base[k] || 0) < small
    // Polje bez ijedne prijave ove vrste, a sa prijavama drugih ptica, samo objašnjava boju. Klik odgovara kao na prazno polje.
    const zero = look === LOOKS.share && !n
    if (circles()) dots.push(dot(k, n, look, few))
    const fill = circles() ? 'transparent' : few ? 'url(#malo-' + look.few[Number(n > 0)] + ')' : fillOf(n, look)
    shapes.push('<path' + (zero ? '' : ' data-key="' + k + '" data-count="' + n + '"') + ' fill="' + fill + '" d="' + cellAreas[k] + '"/>')
  }
  for (const [k, n] of Object.entries(extra || {})) {
    dots.push(dot(k, n, LOOKS.count))
    if (!values[k] && cellAreas[k]) shapes.push('<path data-key="' + k + '" data-count="0" fill="transparent" d="' + cellAreas[k] + '"/>')
  }
  return (look.few ? fewFills : '') + shapes.join('') + dots.join('')
}
// Prijave za kartu ptice `k`. Kod udela je sivo gde ima prijava drugih ptica, a ove vrste nema.
function birdMap(k, base) {
  const counts = countsOf(k)
  if (!share || !documented(k)) return gridShapes(counts, LOOKS.count, base, overlay() ? countsOf(k, 'inat') : null)
  if (withheld(k)) return ''
  return gridShapes(Object.fromEntries(Object.entries(base).map(([cell, n]) => [cell, 100 * (counts[cell] || 0) / n])), LOOKS.share, base)
}
function reports() {
  const base = slice(coverage)
  const ids = birds[compare] ? [id, compare] : [id]
  const counts = ids.map((k) => countsOf(k))
  const extra = overlay() ? ids.map((k) => countsOf(k, 'inat')) : null
  const keys = [...new Set([...counts, ...(extra || [])].flatMap((values) => Object.keys(values)))]
  keys.sort((a, z) => Math.max(...counts.map((v) => v[z] || 0)) - Math.max(...counts.map((v) => v[a] || 0)) || a.localeCompare(z))
  const rows = []
  for (const k of keys) {
    const total = base[k] || 0
    const all = 'Dokumentovane vrste · ' + records(total) + sample(total)
    const label = ids.map((key, i) =>
      (ids[1] ? birds[key].n[0] + ' · ' : '') + (extra ? 'eBird ' : '') + records(counts[i][k] || 0) + shareText(key, counts[i][k] || 0, total, 'svih prijava u polju') +
        (extra ? ' · iNaturalist ' + fmt(extra[i][k] || 0) : '')).join(' / ')
    rows.push({ key: k, name: fieldTitle(k), value: label, description: 'Polje ' + k + ' · ' + all })
    selectable(
      k,
      fieldTitle(k) + ' · ' + label,
      '<p>' + seasonTitle() + ' · ' + gridNote() + ' · Polje ' + k + '</p><p>' + esc(all) +
        '</p><p>Udeo u prijavama dokumentovanih vrsta u istom polju i periodu. Polje ne otkriva tačan položaj.</p>' +
        ids.map((key, i) => counts[i][k] || extra?.[i][k]
          ? '<b>' + esc(birds[key].n[0]) + '</b>' + (term === YEAR ? [0, 1, 2, 3] : [term]).map((t) => provenance(key, k, t)).join('')
          : '').join(''),
      GEO.centers[k],
    )
  }
  const panels = ids.map((k, i) => ({
    label: compare ? birds[k].n[0] + ' · ' + records(sum(counts[i])) + (extra ? ' / iNaturalist ' + fmt(sum(extra[i])) : '') : '',
    shapes: birdMap(k, base),
  }))
  if (compare === 'sve') {
    panels.push({ label: 'Sve ptice · ' + records(sum(base)), shapes: gridShapes(base, LOOKS.all, base) })
    // Polja bez izabrane ptice takođe odgovaraju na klik, na desnoj polovini.
    for (const [k, n] of Object.entries(base))
      if (!clicks[k]) selectable(k, fieldTitle(k) + ' · ' + records(n) + ' svih ptica', '<p>' + seasonTitle() + ' · ' + gridNote() + ' · Polje ' + k + '</p><p>Izabrane ptice nema među prijavama iz ovog polja. To ne dokazuje da je ovde nema.</p>', GEO.centers[k])
  }
  return { panels, rows, keys, base, counts, extra }
}
// Sve vrste zajedno: broj vrsta po polju, a klik otvara njihov spisak.
function richReport() {
  const { species, reports: base } = aggregate()
  const list = Object.entries(species).sort(([a, n], [z, m]) => m - n || a.localeCompare(z))
  const rows = list.map(([k, n]) => {
    const text = fmt(n) + (KARTICA.few(n) ? ' vrste' : ' vrsta')
    selectable(k, fieldTitle(k) + ' · ' + text, () => birdCard.richBody(k), GEO.centers[k])
    return { key: k, name: fieldTitle(k), value: text, description: records(base[k] || 0) + ' svih ptica' }
  })
  const panels = [{ label: compare === 'sve' ? 'Broj vrsta po polju' : '', shapes: gridShapes(species, LOOKS.rich, base) }]
  if (compare === 'sve') panels.push({ label: 'Sve ptice · ' + records(sum(base)), shapes: gridShapes(base, LOOKS.all, base) })
  return { panels, rows }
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
// Gnežđenje: ocene po oblastima, a kod vrste raširene u celoj zemlji šrafura bez podele.
function nestShapes() {
  const over = on(OBS)
  let shapes = ''
  if (!b.g.length && wholeCountry(id)) {
    const [, title, body] = GEO.prazno[id].g
    selectable('srbija', title, '<p>' + esc(body) + '</p><p>Šrafura ne pokazuje mesta gnezda.</p>', null)
    shapes = (over ? '' : '<defs>' + hatch + '</defs>') + '<path class="whole" data-key="srbija" fill="url(#' + (over ? 'sr-cela' : 'srafura') + ')" d="' + outline + '"/>'
  }
  for (const [code, grade, page, name] of b.g) {
    const [title, fill] = grades[grade]
    selectable(
      'g' + code,
      GEO.regions[code],
      '<p>Ocena gnežđenja · ' + title + ' (Crvena knjiga, do 2016.). Navod se odnosi na oblast, bez položaja gnezda.</p><p><i>' + esc(name) + '</i></p>' + ref('CK', page),
      centers[code],
    )
    if (regionAreas[code])
      shapes +=
        (over ? '<path class="casing" d="' + regionAreas[code] + '"/>' : '') +
        '<path data-key="g' + code + '"' + (over ? ' class="over" style="stroke:' + fill + '"' : '') +
        ' fill="' + (over ? 'url(#sr-' + grade.replaceAll(' ', '') + ')' : fill) + '" d="' + regionAreas[code] + '"/>'
  }
  return over && shapes ? sparseAll + shapes : shapes
}
// Koliko je ugrožena: cela Srbija u boji nacionalne ocene, bez podele po poljima.
function statusShapes() {
  const code = birdCard.nationalCode(statusOf(id))
  if (!code) return ''
  const [name, color] = RL[code]
  selectable('srbija', name + ' (' + code + ')', '<p>Boja je ocena za celu Srbiju, a ne mesto gde ptica živi.</p>', null)
  return '<path class="whole status" data-key="srbija" style="fill:' + color + ';stroke:' + color + '" d="' + outline + '"/>'
}
const pinLayer = (layer, html) => html && '<g opacity="' + alpha[layer] / 100 + '" data-sloj="' + layer + '">' + html + '</g>'
function sitePins() {
  const local = { g: '', z: '', m: '' }
  b.p.forEach(([kind, title, lon, lat], i) => {
    if (!(kind in local) || !localOn(kind)) return
    const same = (v) => v[1] === title && v[0] === kind
    const body = b.p.filter(same).map((v) =>
      '<p>' + esc(v[5]) + '<br>' + esc(v[4]) + (v[2] == null ? ' Podatak je regionalni, bez tačke na mapi.' : '') + '</p>' + ref(v[6], v[7])).join('')
    selectable('p' + i, title, body, lon == null ? null : [lon, lat])
    if (lon != null && b.p.findIndex(same) === i) local[kind] += marker('p' + i, [lon, lat], localColors[kind], 6)
  })
  return Object.entries(local).map(([kind, html]) => pinLayer(localKind[kind], html)).join('')
}
function ibaPins() {
  return IBA_RS.map(([name, lon, lat], i) => {
    selectable('iba' + i, name, '<p><b>Područje važno za ptice (IBA)</b></p><p>Tačka ne znači da je izabrana ptica ovde viđena. Položaj je približan.</p>' +
      link('https://pticesrbije.rs/wp-content/uploads/Detlic-18.pdf#page=13', 'DZPPS · Detlić 18'), [lon, lat])
    return marker('iba' + i, [lon, lat], '#6933a8', 4)
  }).join('')
}
// Stanice letova bele kanje postoje samo u privatnom izdanju.
function tripPins() {
  const rows = GEO.trips[trip]
  return '<polyline class="trip" points="' + rows.slice(0, upto).map((r) => point(r.slice(2, 4))).join(' ') + '"/>' +
    rows.map(([date, name, lon, lat, page], i) => {
      selectable('t' + i, name, '<p>' + date + ' · ' + trip + ' · Položaj je uopšten. Linije pokazuju redosled stanica.</p>' + ref('CIC', page), [lon, lat])
      return marker('t' + i, [lon, lat], i === upto - 1 ? '#ba411d' : i < upto ? '#193f36' : '#b6b2a1', i === upto - 1 ? 3 : 2)
    }).join('')
}
// Prikaz koji postoji samo na Globusu, a ova ptica ga ima.
const away = () => (mode === FLY && hasFly(id)) || (mode === TRACK && hasTracks(id))
function draw() {
  clicks = {}
  const report = mode === RICH ? richReport() : on(OBS) ? reports() : null
  const surfaces = { [NEST]: on(NEST) ? nestShapes() : '', zastita: '' }
  let pins = ''
  if (nature.zastita && areasReady) {
    surfaces.zastita = '<g class="zastita' + (on(OBS) || on(NEST) || mode === RICH ? ' over' : '') + '">' + areasReady.shapes + '</g>'
    Object.assign(clicks, areasReady.clicks)
    pins += pinLayer('zastita', areasReady.points)
  }
  if (nature.iba) pins += pinLayer('iba', ibaPins())
  pins += mode === TRIPS ? tripPins() : solo() ? '' : sitePins()
  const status = mode === STAT ? statusShapes() : ''
  // Na telefonu se kraj reda skraćuje, pa je izvor koji traži navođenje prvi. Pun spisak je u „O podacima“.
  $('credit').firstElementChild.textContent = [nature.zastita && areasReady && '© EEA, NatDA v24, CC BY 4.0', report && gridAvailable && gridSource(), 'Natural Earth'].filter(Boolean).join(' · ')
  canvas.dataset.polja = report?.rows.length || 0
  canvas.innerHTML = (report?.panels || [{ label: '', shapes: '' }])
    .map((p, i) => {
      const all = { ...surfaces, [OBS]: p.shapes }
      const stack = [...order].reverse().filter((k) => all[k])
      return panel(p.label, status + stack.map((k) => '<g data-sloj="' + k + '" opacity="' + alpha[k] / 100 + '">' + all[k] + '</g>').join(''), pins, i)
    })
    .join('')
  $('skriveno').hidden = !(mode === OBS && protectedBird(id) && !compare)
  $('na-globusu').hidden = !away() || others().length > 0
  updateView()
  return report
}
function stop() {
  clearInterval(timer)
  timer = null
}
function close() {
  const open = !pop.hidden
  const inside = pop.contains(document.activeElement)
  // Na telefonu kartica polja skriva legendu, pa se prvo sklanja, a tek onda vraća fokus.
  pop.hidden = true
  if (inside) popupOrigin?.focus({ preventScroll: true })
  anchor = null
  tip.hidden = true
  if (open) publish()
  setChosen(null)
}
let popupOrigin
// Tačka na mapi uz koju stoji kartica polja. Prati je pri pomeranju i zumiranju.
let anchor = null
function placeCard() {
  if (embedded || pop.hidden) return
  const free = anchor && !phone.matches
  pop.classList.toggle('anchored', !!free)
  if (!free) return pop.removeAttribute('style')
  const svg = canvas.querySelector('svg')
  const { x, y } = new DOMPoint(...anchor).matrixTransform(svg.getScreenCTM())
  const w = pop.offsetWidth, h = pop.offsetHeight
  const right = x + 22 + w < $('tools').getBoundingClientRect().left - 8
  const left = right ? x + 22 : x - 22 - w
  const strip = ($('seasons').hidden ? $('on-map') : $('seasons')).getBoundingClientRect()
  const under = left < strip.right && left + w > strip.left ? strip.bottom + 10 : canvas.getBoundingClientRect().top + 14
  const top = Math.min(innerHeight - h - 14, Math.max(under, y - h / 2))
  pop.style.left = Math.max(14, left) + 'px'
  pop.style.top = top + 'px'
  pop.style.setProperty('--ay', Math.min(h - 16, Math.max(16, y - top)) + 'px')
  pop.dataset.side = right ? 'right' : 'left'
}
// `at` je tačka klika. Bez nje je izbor stigao iz spiska, pa se mapa prvo približi.
function detail(key, under = [], at = null) {
  const rec = clicks[key]
  if (!rec) return
  close()
  popupOrigin = document.activeElement
  if (embedded || !at) frameSelection(key)
  stop()
  controls()
  publish(key)
  setChosen(key)
  const text = (x) => (typeof x.body === 'function' ? x.body() : x.body)
  // Naslov je mesto, a brojevi idu u svoj red ispod njega.
  const [name, ...numbers] = rec.title.split(' · ')
  pop.innerHTML =
    '<button class="x" aria-label="Zatvori">×</button><h3>' + esc(name) + '</h3>' + (numbers.length ? '<p class="numbers">' + esc(numbers.join(' · ')) + '</p>' : '') + text(rec) +
    under.map((k) => '<section class="also-here"><h4>' + esc(clicks[k].title) + '</h4>' + text(clicks[k]) + '</section>').join('')
  pop.hidden = false
  pop.scrollTop = 0
  anchor = at || (rec.at ? project(rec.at) : null)
  placeCard()
  pop.querySelector('.x').onclick = embedded ? returnHome : close
  if (popupOrigin?.closest('#legend')) pop.querySelector('.x').focus({ preventScroll: true })
}
pop.addEventListener('click', (e) => {
  const k = e.target.closest('[data-pick]')?.dataset.pick
  if (!k) return
  openObs()
  choose(k)
})
// ---------------------------------------------------------------- mapa u profilu ptice
// U profilu mapa nema levu karticu: ime i opis su već na strani. Zato ima svoje kratke izbore i legendu.
const swatch = (color, title) => '<span class="key"><i style="background:' + color + '"></i>' + esc(title) + '</span>'
const pinKey = (title, color) => '<span class="key"><i class="pin-key" style="background:' + color + '"></i>' + title + '</span>'
const hint = (text) => '<span class="explanation">' + esc(text) + '</span>'
const dotKey = (title, r, kind = '') =>
  '<span class="key"><i class="inat-key' + kind + '" style="width:' + 2 * r + 'px;height:' + 2 * r + 'px"></i>' + esc(title) + '</span>'
function profileLegend(report) {
  let html = ''
  if (report) {
    const look = share ? LOOKS.share : LOOKS.count
    const round = circles() ? ' round' : ''
    const mark = circles() ? 'Veći krug' : overlay() ? 'Tamnije polje ili veći krug' : 'Tamnije polje'
    html = (report.keys.length
      ? '<b>' + (share ? 'Udeo među prijavama svih ptica' : (overlay() ? 'eBird · b' : 'B') + 'roj prijava') + ' po polju</b>' +
        look.classes.map(([min, title], i) => circles() ? dotKey(title, DOTS[i], min ? '' : ' zero') : swatch(look.colors[CLASS_TONES[i]], title)).join('') +
        (overlay() ? dotKey('iNaturalist · veći krug, više prijava', 6) : '') +
        '<span class="key"><i class="blank-key"></i>' + (share ? 'nema prijava nijedne ptice' : 'nema prijava, a ptice možda ima') + '</span>' +
        (share ? '<span class="key"><i class="few-key zero' + round + '"></i>nije prijavljena, premalo podataka</span>' +
          '<span class="key"><i class="few-key' + round + '"></i>prijavljena, premalo podataka, manje od ' + small + ' prijava svih ptica</span>' : '') +
        hint(mark + (share ? ' znači veći udeo: 5% je 5 od svakih 100 prijava ptica.' : ' znači više prijava, a ne više ptica.'))
      : '') + hint(report.note + ' · ' + (term === YEAR ? '' : months[term] + ' · ') + gridNote())
  } else if (mode === NEST) {
    const count = (code) => b.g.filter((g) => g[1] === code).length
    html = hint(breedingStatus()) +
      (b.g.length ? '<b>Oblasti u Crvenoj knjizi</b>' + Object.entries(grades).filter(([code]) => count(code)).map(([code, [title, c]]) => swatch(c, title + ' · ' + count(code))).join('')
        : wholeCountry(id) ? '<span class="key"><i class="hatch-key"></i>Cela Srbija, bez podele na oblasti</span>' : '')
  } else html = sites().length ? hint('Nalazi tokom seobe iz literature. Putanje nisu poznate.') : ''
  const kind = Object.keys(localKind).find((k) => sites().some((p) => p[0] === k && p[2] != null))
  if (kind) html += pinKey('Nalaz iz literature', localColors[kind])
  $('legend').innerHTML = (documented(id) ? '' : '<b>Vrsta za proveru</b>') + html
  const why = mode === NEST ? missing('g')?.slice(1) : mode === STOP ? missing('m') : null
  $('why').hidden = !why
  $('why').innerHTML = why ? '<b>' + esc(why[0]) + '</b><p>' + esc(why[1]) + '</p>' : ''
}
function profileControls() {
  const btn = (name, value, active) => '<button value="' + value + '" aria-pressed="' + active + '">' + name + '</button>'
  // Dugmad se ponovo iscrtavaju samo kad se promene, da klik tokom prikaza ne promaši.
  const put = (el, html) => {
    if (el._html === html) return
    const value = el.contains(document.activeElement) && document.activeElement.value
    el.innerHTML = el._html = html
    if (value) el.querySelector('button[value="' + value + '"]')?.focus({ preventScroll: true })
  }
  put($('tabs'), btn('Gde je viđena', term, observations()) + (regional ? btn('Gde se gnezdi', 4, mode === NEST) + btn('Mesta na seobi', 5, mode === STOP) : ''))
  put($('seasons'), observations() ? seasonButtons() : '')
  $('seasons').hidden = !observations()
  const choice = (title, options) =>
    '<div class="choice" role="group" aria-label="' + title + '"><span aria-hidden="true">' + title + '</span><div class="segments">' +
    options.map(([v, t, on, off]) => '<button value="' + v + '" aria-pressed="' + on + '"' + (off ? ' aria-disabled="true" aria-describedby="one-source"' : '') + '>' + t + '</button>').join('') +
    '</div>' + (options.some((o) => o[3]) ? '<p id="one-source" role="tooltip">Ovde važi samo jedan izvor, jer izvore ne sabiramo.</p>' : '') + '</div>'
  put($('sources'), !observations() ? '' :
    (INAT_DATA ? choice('Izvor prijava', SOURCES.map(([v, t]) => [v, t, source === v, v === 'oba' && oneSource()])) : '') +
    (documented(id) && gridAvailable ? choice('Mapa pokazuje', [['count', 'Broj prijava', !share], ['share', 'Udeo među pticama', share]]) : ''))
  $('sources').hidden = !observations()
}
function breedingStatus() {
  const status = b.n[3]
  if (!status) return 'Nacionalni status nepoznat'
  const source = b.n[2] === 'Crvena knjiga' && !/\b20(1[7-9]|[2-9]\d)\b/.test(status) ? ' (Crvena knjiga, do 2016.)' : ''
  return 'Srbija · ' + status.replace('¹', '').replace(/ CK$/, ' Crvenoj knjizi') + source + (status.includes('¹') ? ' · šira kategorija' : '')
}
// Tekst i spisak nalaza uz mapu. U profilu ih prikazuje strana, a na velikoj mapi spisak stoji u kartici.
let summary
function summarize(report) {
  let header = '',
    text = '',
    sub = ''
  const rows = []
  b.p.forEach(([kind, name, x, , note, date], i) => {
    if (localKind[kind] === mode && localOn(kind))
      rows.push({ key: 'p' + i, name, value: date, description: note + (x == null ? ' Podatak je regionalni, bez tačke na mapi.' : '') })
  })
  if (mode === RICH) rows.push(...report.rows)
  else if (mode === OBS) {
    const { base, counts, extra, keys } = report
    const total = sum(counts[0]), seen = extra ? sum(extra[0]) : 0
    const seenNote = seen ? 'iNaturalist · ' + records(seen) + fieldCount(Object.keys(extra[0]).length) : ''
    report.note = !gridAvailable
      ? unavailable
      : total
        ? (extra ? 'eBird · ' : '') + records(total) + fieldCount(Object.keys(counts[0]).length) + shareText(id, total, sum(base), 'svih prijava ptica') + (seenNote && ' / ' + seenNote)
        : seenNote ? (mergedBird(id) ? 'eBird · spojeno sa srodnom vrstom / ' : 'eBird · bez prijava / ') + seenNote
          : noRecords()
    header = seasonTitle() + ' · ' + (term === YEAR ? '' : months[term] + ' · ') + gridNote()
    text = !gridAvailable ? unavailable
      : total || seen ? report.note
        : term === 3 && sites().length ? 'Zimski nalazi iz literature'
          : protectedBird(id) ? 'Skriveno radi zaštite'
            : mergedBird(id) ? 'Spojeno sa srodnom vrstom' : 'Bez prijava u mreži'
    sub = !gridAvailable
      ? 'Nedostupni podaci nisu dokaz odsustva vrste.'
      : (!keys.length ? noRecords() + ' ' : '') +
        (extra ? 'Izvore ne sabiramo, jer ista osoba može da prijavi istu pticu u oba. Udeo se odnosi na eBird. ' : '') +
        'Udeo se računa prema prijavama svih dokumentovanih vrsta, za isti prostor i period. ' +
        (keys.some((k) => (base[k] || 0) < small) ? 'Mali uzorak ima manje od 20 prijava ukupno. ' : '') +
        'Prijave ne mere broj ptica, posmatrača ili dana. Sezone nisu jednake dužine. Poređenje ne dokazuje seobu.'
    rows.push(...report.rows)
  } else if (mode === NEST) {
    header = 'Gnežđenje · nacionalni status prema izvoru'
    text = breedingStatus()
    sub =
      (b.n[3]?.includes('¹') ? 'Kategorija obuhvata potvrđeno, verovatno i moguće gnežđenje. ' : '') +
      (b.g.length
        ? 'Ocene po oblastima (Crvena knjiga, do 2016.) · ' +
          Object.entries(grades).map(([code, [name]]) => name + ' ' + b.g.filter((g) => g[1] === code).length).join(' · ') +
          '. Istorijski i mogući navodi ne potvrđuju aktuelno gnežđenje.'
        : (missing('g') || []).slice(1).join('. ')) +
      (sites().length ? ' Lokalni nalazi imaju sopstvene datume.' : '')
    for (const [code, grade] of b.g)
      rows.push({ key: 'g' + code, name: GEO.regions[code], value: grades[grade][0] + ' · Crvena knjiga, do 2016.' })
  } else if (mode === STOP) {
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
  } else if (mode === TRIPS)
    GEO.trips[trip].forEach(([date, place], i) => rows.push({ key: 't' + i, name: i + 1 + '. ' + place, value: date }))
  if (!documented(id)) sub = 'Vrsta za proveru, izvan zbira dokumentovanih vrsta. ' + sub
  summary = {
    header,
    text,
    sub,
    layer: layerNo(),
    rows,
    totals: gridAvailable ? seasonsOf(b).map(sum) : [],
    second: both() ? b.i.map(sum) : null,
    // Prvi red nije najbolje mesto, već ono sa najviše prijava.
    order: mode === OBS && rows.length > 1
      ? 'Polja su poređana po broju prijava. Za poređenje gledaj udeo i broj prijava svih vrsta u polju.' : '',
    source: gridSource(),
  }
}
function publish(selected = '') {
  if (embedded && summary && window.parent !== window)
    window.parent.postMessage(
      { type: 'ptice:nalazi', id, selected, ...summary },
      localFile ? '*' : location.origin,
    )
}
// ---------------------------------------------------------------- leva kartica (kartica.js)
// Spisak nalaza u kartici: prvih nekoliko, pa svi na zahtev.
let allRows = false
function breakdown() {
  const { rows, order: note } = summary
  const button = (r) => '<button data-open="' + r.key + '"><b>' + esc(r.name) + '</b><small>' + esc(r.value) + '</small></button>'
  const group = (title, inside) => '<div class="group finds"><p class="scale-title">' + title + '</p>' + inside + '</div>'
  // Zimski nalaz iz literature nije prijava u polju, pa stoji zasebno.
  const found = mode === OBS ? rows.filter((r) => r.key[0] === 'p') : []
  const main = rows.filter((r) => !found.includes(r))
  const title = { [OBS]: 'Prijave po poljima', [RICH]: 'Broj vrsta po poljima', [NEST]: 'Oblasti', [STOP]: 'Mesta', [TRIPS]: 'Stanice' }[mode]
  return (found.length ? group('Zimski nalazi iz literature · ' + found.length, found.map(button).join('')) : '') +
    (main.length ? group(title + ' · ' + main.length, (note ? '<p class="soft">' + note + '</p>' : '') +
      main.slice(0, allRows ? undefined : 5).map(button).join('') +
      (main.length > 5 ? '<button class="open-layer" data-rows="1">' + (allRows ? 'Prikaži samo prvih 5' : 'Prikaži sve') + '</button>' : '')) : '')
}
function comparison() {
  const birdsToCompare = mode === RICH ? [] : birdCard.names.filter((k) => k !== id && documented(k))
    .sort((a, z) => GEO.birds[a].n[0].localeCompare(GEO.birds[z].n[0], 'sr-Latn'))
  const option = (value, text) => '<option value="' + value + '"' + (compare === value ? ' selected' : '') + '>' + text + '</option>'
  return '<label class="choice versus"><span>Uporedi sa</span><select id="compare">' + option('', 'Bez poređenja') + option('sve', 'Sve ptice') +
    birdsToCompare.map((k) => option(k, esc(GEO.birds[k].n[0]))).join('') + '</select></label>' +
    (compare === 'sve'
      ? '<p>Levo · izabrani prikaz. Desno · prijave svih ptica po polju, za isti period.</p>' + birdCard.reportClasses(COVER_CLASSES, ramps.all) +
        '<div class="keys">' + birdCard.fewKey('cover', 'premalo podataka, manje od ' + small + ' prijava svih ptica') + '</div>' +
        '<p class="soft">Gde ljudi malo prijavljuju ptice, i prisutna vrsta može da izostane sa mape.</p>'
      : compare ? '<p>Levo · izabrana ptica. Desno · ptica za poređenje. Boje, izvor i period su isti.</p>' : '')
}
const globeLink = (text) => '<a class="na-globus" href="' + globeUrl() + '">' + text + '</a>'
// Seobe izlaze van Srbije, pa odgovor kaže gde se vide i šta o seobi ima na ovoj mapi.
function awayAnswer() {
  const { noMigration, noTracks, title } = birdCard
  const here = hasStop(id) ? '<p>Na ovoj mapi možeš da vidiš mesta u Srbiji na kojima je ptica zabeležena tokom seobe.</p><button class="open-layer" data-way="odm">Mesta u Srbiji ›</button>' : ''
  const flights = gpsAvailable && id === 'PS-0175' ? '<button class="open-layer" data-way="letovi">Letovi u Srbiji ›</button>' : ''
  if (!away()) return (mode === TRACK ? noTracks() : title('nema regiona za prikaz') + (hasMigration(id)
    ? '<p>Za ovu vrstu nema izdvojenih regiona. Pogledaj podatke o pojedinačnim kretanjima ili mestima zabeleženim u literaturi.</p>' : noMigration())) + here + flights
  return title(mode === TRACK ? 'praćene ptice su na globusu' : 'seobe su na globusu') +
    '<p>Seobe izlaze van Srbije, a ova mapa pokazuje samo Srbiju. Na globusu se otvara ista ptica i isti prikaz.</p>' +
    globeLink('Prikaži na globusu →') + here + flights
}
function tripAnswer() {
  const rows = GEO.trips[trip]
  const [date, place] = rows[upto - 1]
  return birdCard.title('letovi u Srbiji') + '<div class="eyebrow">Satelitsko praćenje · ' + (trip === 'Sani' ? '1–2. jul 2016.' : '13–16. jul 2014.') + '</div>' +
    '<p>' + trip + ' · ' + date + ' · ' + esc(place) + '</p><div class="stages">' + rows.map(([, name], i) =>
      '<button data-stop="' + i + '" aria-label="' + esc(name) + '" aria-current="' + (i === upto - 1) + '">' + (i + 1) + '</button>').join('') + '</div>' +
    '<p>Linije povezuju objavljene stanice letnjeg kretanja. Tačan tok leta između njih nije poznat.</p><p>' + ref('CIC', trip === 'Sani' ? 42 : 41) + '</p>'
}
function legend() {
  birdCard.legend(mode === TRIPS ? tripAnswer() : mode === FLY || mode === TRACK ? awayAnswer() : '')
}
const maps = {
  state: nature,
  active: {},
  set(values, redraw = true) {
    for (const l of Object.keys(nature)) if (l in values) nature[l] = values[l] && (l !== 'zastita' || hasAreas)
    if (nature.zastita && !areasReady) loadAreas()
    if (redraw) render()
  },
}
const birdCard = embedded ? null : createCard({
  get id() { return id }, get b() { return GEO.birds[id] }, get mode() { return mode }, get source() { return source },
  get share() { return share }, get shown() { return shown },
  unavailable: gridAvailable ? '' : unavailable,
  flat: true, addable: [OBS, NEST, STOP, 'iba', ...(hasAreas ? ['zastita'] : [])], flyPeriod: 'sve', title: ' · 2D mapa',
  CELL_KM, FINE: false, INAT_DATA, LAYERS, TRACKS: {}, aggregate, both, breakdown, choose, circles, comparison, countsOf, draw: render, fields, firstWay,
  gridOpen, gridSource, hasMigration, hasObs, hasTracks, layerHas, legend, maps, on, oneSource, openObs, others, overlay, periodLabel,
  question, ready, setMode, solo, toggleLayer, waiting,
  get names() {
    return away() ? { [FLY]: 'seobe su na globusu', [TRACK]: 'praćene ptice su na globusu' } : { [TRIPS]: 'letovi u Srbiji' }
  },
  more: () => nature.zastita && !areasReady ? '<p class="caution">' + (areasFailed ? 'Zaštićena područja nisu učitana' : 'Učitavanje zaštićenih područja…') + '</p>' : '',
  closeOthers() {},
  pause() {
    stop()
    controls()
  },
  setSource(value) {
    ;[source, bothLater] = [value, false]
    render()
  },
  setShare(value) {
    share = value
    render()
  },
})
// ---------------------------------------------------------------- adresa
// Dodati slojevi koje ima samo Globus ostaju u vezi ka njemu, da se ne izgube pri povratku.
let carried = []
function query(globe = false) {
  const q = new URLSearchParams()
  if (LAYER_WORDS[mode]) q.set('sloj', LAYER_WORDS[mode])
  if (term !== YEAR) q.set('sezona', periods[term])
  if (INAT_DATA && !both() && !bothLater) q.set('izvor', source)
  if (share) q.set('boja', 'udeo')
  if (compare === 'sve') q.set('poredi', '1')
  else if (compare && !globe) q.set('poredi', compare)
  const extras = [...LAYERS.filter((l) => !solo() && l !== mode && shown.has(l)), ...Object.keys(nature).filter((l) => nature[l])].map((l) => EXTRA_WORDS[l])
  const words = Object.values(EXTRA_WORDS).filter((w) => extras.includes(w) || (globe && carried.includes(w)))
  if (words.length) q.set('slojevi', words.join(' '))
  return q.size ? '?' + q : ''
}
// Vraća glavni prikaz i slojeve preko njega. Bez reči „slojevi“ ostaje ono što je posetilac ranije uključio,
// osim pri povratku kroz istoriju (exact), gde adresa opisuje ceo prikaz.
function readQuery(text, exact = false) {
  const q = new URLSearchParams(text)
  const season = periods.indexOf(q.get('sezona'))
  term = season < 0 ? YEAR : season
  if (INAT_DATA) source = ['ebird', 'inat'].includes(q.get('izvor')) ? q.get('izvor') : 'oba'
  bothLater = false
  share = q.get('boja') === 'udeo' && documented(id)
  const other = q.get('poredi')
  compare = other === '1' ? 'sve' : other !== id && Object.hasOwn(birds, other) && documented(other) ? other : ''
  const words = (q.get('slojevi') || '').split(' ')
  const asked = q.has('slojevi') || exact ? Object.keys(EXTRA_WORDS).filter((l) => words.includes(EXTRA_WORDS[l])) : null
  if (asked) {
    maps.set({ iba: asked.includes('iba'), zastita: asked.includes('zastita') }, false)
    carried = asked.filter((l) => !LAYERS.includes(l) && !(l in nature)).map((l) => EXTRA_WORDS[l])
  }
  return [Object.keys(LAYER_WORDS).find((l) => LAYER_WORDS[l] === q.get('sloj')) || OBS, asked?.filter((l) => LAYERS.includes(l))]
}
const hashNow = (globe) => '#' + (mode === RICH ? RICH : id) + (embedded ? '' : query(globe))
const globeUrl = () => 'Globus.html' + hashNow(true)
// Novo pitanje je nov korak u istoriji, pa ga dugme Nazad u pregledaču vraća. Ostale izmene dopunjuju isti korak.
let placed = null
let restoring = false
function address() {
  const hash = hashNow()
  const step = !embedded && placed !== null && placed !== mode && !restoring
  placed = mode
  if (location.hash !== hash || (!embedded && !history.state?.atlas)) history[step ? 'pushState' : 'replaceState']({ atlas: 1 }, '', hash)
  for (const a of document.querySelectorAll('#globe, .na-globus')) a.href = globeUrl()
}
// ---------------------------------------------------------------- kontrole
function seasonButtons() {
  const btn = (name, value, active) => '<button value="' + value + '" aria-pressed="' + active + '">' + name + '</button>'
  return (mode === TRIPS ? Object.keys(GEO.trips).map((n) => btn(n, n, n === trip)).join('')
    : btn('Cela godina', YEAR, term === YEAR) + seasons.map((n, i) => btn(n, i, i === term)).join('')) +
    '<button class="play" value="go" aria-label="' + (timer ? 'Pauziraj' : 'Pokreni prikaz') + '">' + (timer ? 'Ⅱ' : '▶') + '</button>'
}
function controls() {
  if (embedded) return profileControls()
  const focus = document.activeElement
  const container = focus.closest('#tabs,#ways,#seasons')?.id
  birdCard.questions()
  $('seasons').innerHTML = gridOpen() || mode === TRIPS ? seasonButtons() : ''
  $('seasons').hidden = !$('seasons').innerHTML
  if (container) ($(container).querySelector('[value="' + focus.value + '"]') || $(container).querySelector('[aria-pressed=true]'))?.focus({ preventScroll: true })
}
function render() {
  settleSource()
  close()
  address()
  controls()
  const report = draw()
  summarize(report)
  if (embedded) {
    profileLegend(report)
    return publish()
  }
  legend()
  layerPanel()
}
// Pitanje uvek zamenjuje ono što je na mapi. Dodati slojevi ptice (extras) važe samo ako su izričito traženi.
function setMode(m, extras) {
  const before = mode
  stop()
  birdCard?.openAdd(false)
  mode = m
  if (m !== before || extras) shown = new Set([m, ...(extras || [])])
  if (m === TRIPS) upto = GEO.trips[trip].length
  allRows = false
  render()
  if ([m, before].includes(TRIPS)) frameLayer()
}
// „Kuda se seli“ ovde prvo otvara mesta u Srbiji, jer ona staju na ovu mapu.
function firstWay() {
  return [[STOP, hasStop], [FLY, hasFly], [TRACK, hasTracks]].find(([, has]) => has(id))?.[0] || FLY
}
// Dodatni sloj preko glavnog prikaza, iz trake „Na mapi“ ili iz spiska slojeva.
function toggleLayer(l, value) {
  if (solo() || l === mode) return
  if (value) shown.add(l)
  else shown.delete(l)
  render()
}
// Povratak sa zbirne mape na prijave jedne ptice.
function openObs() {
  mode = OBS
  shown = new Set([OBS])
}
function choose(k) {
  stop()
  if (mode === RICH || mode === TRIPS) openObs()
  id = k
  b = birds[k]
  if (compare === id) compare = ''
  allRows = false
  if (!documented(k)) share = false
  if (birdCard) {
    if (!documented(k)) $('working').checked = true
    birdCard.showBird()
  }
  render()
}
// Redni broj sloja iz profila, i dugmad mape u profilu.
function layerTo(n) {
  stop()
  if (n < 4 || n === YEAR) term = n
  setMode({ 4: NEST, 5: STOP, 6: TRIPS }[n] || OBS)
}
function openFinding(key) {
  if (!summary.rows.some((r) => r.key === key)) return
  stop()
  if (mode === TRIPS) {
    upto = Number(key.slice(1)) + 1
    render()
  }
  // Na telefonu otvoren odgovor pokriva mapu, pa se skupi kad se iz njega izabere polje.
  if (phone.matches && birdCard) {
    birdCard.fold(true)
    legend()
    document.querySelector('#legend .fold')?.focus({ preventScroll: true })
  }
  detail(key)
}
$('tabs').addEventListener('click', (e) => {
  if (embedded && e.target.value) layerTo(+e.target.value)
})
$('seasons').onclick = (e) => {
  const val = e.target.closest('button')?.value
  if (!val) return
  if (val !== 'go') {
    stop()
    if (mode === TRIPS) {
      trip = val
      setMode(TRIPS)
    } else {
      term = +val
      render()
    }
    return
  }
  if (timer) {
    stop()
    return controls()
  }
  if (mode === TRIPS && upto === GEO.trips[trip].length) upto = 0
  const next = () => {
    if (mode === TRIPS) {
      upto++
      if (upto === GEO.trips[trip].length) stop()
    } else term = term === YEAR ? 0 : (term + 1) % 4
    render()
  }
  timer = setInterval(next, mode === TRIPS ? 1850 : 2900)
  next()
}
if (embedded) {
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
  $('sources').onclick = (e) => {
    const button = e.target.closest('button')
    const v = button?.value
    if (!v) return
    // Isključeno dugme samo pokaže zašto. Na telefonu dodir sam ne daje fokus.
    if (button.ariaDisabled === 'true') return button.focus({ preventScroll: true })
    if (['count', 'share'].includes(v)) share = v === 'share'
    else [source, bothLater] = [v, false]
    render()
  }
}
$('legend').addEventListener('click', (e) => {
  const { open, rows, way, stop: station } = e.target.closest('button')?.dataset || {}
  if (open) return openFinding(open)
  if (way) return setMode(way)
  if (rows) {
    allRows = !allRows
    legend()
    return $('legend').querySelector('[data-rows]').focus({ preventScroll: true })
  }
  if (station != null) {
    stop()
    upto = Number(station) + 1
    render()
  }
})
$('legend').addEventListener('change', (e) => {
  if (e.target.id !== 'compare') return
  compare = e.target.value
  stop()
  render()
  $('compare').focus({ preventScroll: true })
})
// ---------------------------------------------------------------- spisak slojeva (slojevi-spisak.js)
const updateLayers = createLayerList($('layer-list'), [
  { title: 'Za izabranu pticu', note: 'Menja se kad izabereš drugu pticu.', bird: true, items: [
    { id: STOP, input: 'sloj-odm', name: LAYER_NAMES[STOP], swatch: 'odm' },
    { id: NEST, input: 'sloj-gn', name: LAYER_NAMES[NEST], swatch: 'gn', surface: true },
    { id: OBS, input: 'sloj-obs', name: LAYER_NAMES[OBS], swatch: 'obs', surface: true },
  ] },
  { title: 'Područja u Srbiji', note: 'Ista su za svaku pticu i crtaju se preko njenih podataka.', items: [
    { id: 'iba', input: 'iba', name: MAP_LAYERS.iba, swatch: 'iba' },
    ...(hasAreas ? [{ id: 'zastita', input: 'zastita', name: MAP_LAYERS.zastita, swatch: 'zastita', surface: true }] : []),
  ] },
], {
  toggle: (l, value) => (l in nature ? maps.set({ [l]: value }) : toggleLayer(l, value)),
  alpha(l, value) {
    alpha[l] = value
    for (const g of canvas.querySelectorAll('[data-sloj="' + l + '"]')) g.setAttribute('opacity', value / 100)
  },
  order(ids) {
    order = [...ids, ...ORDER.filter((l) => !ids.includes(l))]
    render()
  },
  zoom: returnHome,
})
function layerPanel() {
  const rich = mode === RICH
  $('status-note').hidden = mode !== STAT
  updateLayers(Object.fromEntries(Object.keys(ALPHA).map((l) => [l, l in nature ? { on: nature[l], alpha: alpha[l], available: true } : {
    on: rich ? l === OBS : !solo() && shown.has(l), alpha: alpha[l], available: layerHas[l](id), why: NO_DATA[l],
    hidden: rich && l !== OBS, locked: l === mode || solo(), name: rich && l === OBS ? 'Broj vrsta po polju' : LAYER_NAMES[l],
  }])), order, rich ? ['Sve vrste zajedno', ''] : ['Za izabranu pticu', b.n[0]])
}
function openLayers(open) {
  close()
  $('panel').hidden = !open
  $('layers').setAttribute('aria-expanded', String(open))
  $(open ? 'close-layers' : 'layers').focus({ preventScroll: true })
}
$('layers').onclick = () => openLayers($('panel').hidden)
$('close-layers').onclick = () => openLayers(false)
$('layers-reset').onclick = () => {
  nature.zastita = nature.iba = false
  order = [...ORDER]
  alpha = { ...ALPHA }
  shown = new Set([mode])
  render()
}
if (!embedded) {
  document.addEventListener('click', (e) => {
    if (!e.target.isConnected) return
    if (!e.target.closest('#on-map,#add-menu')) birdCard.openAdd(false)
    if (!$('browser').hidden && !e.target.closest('#browser,#pick')) birdCard.openBrowser(false)
  })
  document.addEventListener('keydown', (e) => {
    if ($('modal').open) return
    if (e.key === 'Escape') {
      if (birdCard.adding) $('add-layer').focus({ preventScroll: true })
      birdCard.openAdd(false)
      birdCard.openBrowser(false)
      close()
      stop()
      controls()
      if (!$('panel').hidden) openLayers(false)
      return
    }
    const el = document.activeElement
    if (!$('browser').hidden || !pop.hidden || mode === RICH || e.altKey || e.ctrlKey || e.metaKey) return
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName) || el?.closest('#canvas,#panel')) return
    if (e.key === 'ArrowLeft') birdCard.step(-1)
    if (e.key === 'ArrowRight') birdCard.step(1)
  })
} else document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  close()
  stop()
  controls()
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
  const n = included.length
  modal(
    '<h2>Kako čitati mapu</h2><p>Podrazumevani izbor obuhvata ' +
      n +
      ' dokumentovanih profila, uključujući istorijske i unete vrste. Vrste za proveru (' +
      (Object.keys(birds).length - n) +
      ') dostupne su preko spiska. Njihove prijave su izvan zbira za pokrivenost.</p>' +
      '<h3>Sezonske prijave</h3><p>' + gridSource() + ' · RS i XK · 2000–2025. Polja starije mreže su široka ⅓° i visoka ¼° (oko 27 × 28 km). Fina mreža i kalendar mogu se razlikovati po obuhvatu i uparivanju naziva. Boja označava broj prijava u polju, bez interpolacije. Belo označava polja bez prijava u izboru. Prazno polje ne dokazuje odsustvo ptica.' + (GEO.godina ? ' ' + GEO.godina + ' <a href="o-podacima.html#godina">Zašto?</a>' : '') + '</p>' +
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
  else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
  else window.open('Atlas.html#' + id + query(), '_blank', 'noopener')
}
document.addEventListener('fullscreenchange', () => {
  const caption = document.fullscreenElement ? 'Izađi iz celog ekrana' : 'Ceo ekran'
  $('expand').title = caption
  $('expand').setAttribute('aria-label', caption)
  updateView()
})
// ---------------------------------------------------------------- početak
// U profilu mapa sama bira prikaz: prijave, a ako ih nema, ono što o vrsti postoji.
function profileLayer(k) {
  if (hasObs(k)) return YEAR
  const kinds = birds[k].p.map(([kind]) => kind)
  return birds[k].g.length || kinds.includes('g') ? 4 : kinds.includes('m') ? 5 : kinds.includes('z') ? 3 : YEAR
}
function goTo(exact) {
  const [k, text] = location.hash.slice(1).split('?')
  if (location.hash === hashNow()) return
  if (k === RICH && !embedded) {
    if (text || exact) readQuery(text || '', exact)
    return setMode(RICH)
  }
  if (!Object.hasOwn(birds, k)) return
  if (k !== id || mode === RICH) choose(k)
  if (embedded) return layerTo(profileLayer(k))
  if (!text && !exact) return
  setMode(...readQuery(text || '', exact))
}
window.addEventListener('hashchange', () => goTo(false))
window.addEventListener('popstate', (e) => {
  if (embedded || !e.state?.atlas) return
  restoring = true
  goTo(true)
  restoring = false
})
const [asked, askedQuery] = location.hash.slice(1).split('?')
if (Object.hasOwn(birds, asked)) id = asked
b = birds[id]
if (embedded) layerTo(profileLayer(id))
else {
  const [main, extras] = readQuery(askedQuery)
  birdCard.showBird()
  setMode(asked === RICH ? RICH : main, extras)
}
startMap()
