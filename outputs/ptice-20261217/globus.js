'use strict'
// Ceo program je u bloku. Njegova imena tako ne mogu da se sudare sa drugim skriptama
// na strani ni sa dodacima pregledača (npr. „Identifier 'compass' has already been declared“).
{
// ---------------------------------------------------------------- podaci
for (const bird of Object.values(GEO.birds)) {
  bird.p ||= []
  bird.g ||= []
  bird.raw = bird.s || [{}, {}, {}, {}]
  bird.s = bird.raw.map((obs) =>
    Object.fromEntries(Object.entries(obs).map(([k, ar]) => [k, ar.reduce((sum, v) => sum + v[1], 0)])),
  )
  bird.i = [{}, {}, {}, {}]
}
// Drugi izvor prijava (prijave-inat.js) postoji samo u javnom paketu, sa istom mrežom i sezonama.
const INAT_DATA = typeof INAT === 'undefined' || typeof FINO !== 'undefined' ? null : INAT
if (INAT_DATA) for (const [k, obs] of Object.entries(INAT_DATA.polja)) GEO.birds[k].i = obs
let source = INAT_DATA ? 'oba' : 'ebird'
const both = () => source === 'oba'
const $ = (id) => document.getElementById(id)
const esc = (t) =>
  String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const link = (url, label) => '<a target="_blank" rel="noopener" href="' + esc(url) + '">' + esc(label) + ' ↗</a>'
const ref = (k, page) =>
  GEO.sources?.[k]?.[1] ? link(GEO.sources[k][1] + (page ? '#page=' + page : ''), GEO.sources[k][0] + (page ? ', PDF ' + page : '')) : esc(k)
const fmt = (n) => n.toLocaleString('sr-Latn-RS')
// Tekst na canvas-u ne prolazi kroz prevod strane.
const localized = (s) => (window.prevedi ? window.prevedi(s) : s)
const cyrillic = Object.fromEntries([...'абвгдђежзијклљмнњопрстћуфхцчџш'].map((c,i) => [c, 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')[i]]))
const plain = (s) =>
  s.toLowerCase().replace(/[а-яђјљњћџ]/g,c => cyrillic[c] || c).replaceAll('đ', 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const few = (n) => n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)
const records = (n) => fmt(n) + ' ' + (few(n) ? 'prijave' : 'prijava')
const seasons = ['Proleće', 'Leto', 'Jesen', 'Zima']
const months = ['mart – maj', 'jun – jul', 'avgust – novembar', 'decembar – februar']

const grades = {
  r: ['Redovno', '#2fae7c'],
  nr: ['Neredovno', '#e3923a'],
  m: ['Moguće', '#b07cc0'],
  'r i nr': ['Različita učestalost', '#5aa6bb'],
  h: ['Nekadašnje', '#a88466'],
}
const flyColors = { zima: '#ff7a45', gnezdjenje: '#5cc3ff' }
const flyNames = { zima: 'Decembar – februar', gnezdjenje: 'Maj – jul' }
const SERBIA_RECT = [18.8, 41.83, 23.05, 46.2]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const motion = () => !reduced.matches

const OBS = 'obs',
  NEST = 'gn',
  STOP = 'odm',
  FLY = 'seobe',
  TRACK = 'prac',
  STAT = 'status',
  RICH = 'bogatstvo'
// Prave GPS putanje praćenih ptica (gps-rode.js, alati/gps_rode.py), po vrsti.
const profiles = SPISAK.profiles || {}
const documented = (k) => profiles[k]?.documented === true
const included = Object.keys(GEO.birds).filter(documented)
const TRACKS = {}
let loadingTracks
function hasTracks(k) {
  return SPISAK.gps?.includes(k) && (!loadingTracks || !loadingTracks.done || !!TRACKS[k])
}
function loadTracks() {
  if (loadingTracks) return loadingTracks
  loadingTracks = new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = 'gps-rode.js'
    script.onload = () => {
      if (typeof PRACENJE !== 'undefined') {
        for (const [k, d] of Object.entries(PRACENJE)) {
          if (hasTracks(k) && d.ptice?.length && d.skupovi?.length &&
              d.skupovi.every((s) => ['CC0', 'CC0 1.0', 'CC BY 4.0'].includes(s.licenca) ||
                (k==='PS-0176' && s.licenca==='CC BY-NC 4.0' && s.url==='https://doi.org/10.5441/001/1.335')) &&
              d.ptice.every((p) => d.skupovi[p.skup] && p.t?.length)) TRACKS[k] = d
        }
      }
      loadingTracks.done = true
      resolve()
    }
    script.onerror = () => {
      loadingTracks = null
      resolve()
    }
    document.head.append(script)
  })
  return loadingTracks
}
const trackColors = ['#ff7a45', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#b5e48c', '#c77dff', '#f4a261']
let trackSel = -1, // -1 = sve ptice
  trackDay = Infinity, // dan od obeležavanja do kog se crta putanja
  trackShown = 30 // koliko ptica je prikazano u legendi pre „prikaži sve“
const [asked, askedQuery] = location.hash.slice(1).split('?')
let id = Object.hasOwn(GEO.birds, asked) ? asked : 'PS-0157',
  b = GEO.birds[id],
  mode = asked === RICH ? RICH : OBS,
  season = -1, // -1 = cela godina
  timer = null

const outline = GEO.areas.find((a) => a.properties.tip === 'okvir')
const regionAreas = Object.fromEntries(
  GEO.areas.filter((a) => a.properties.tip === 'oblast').map((a) => [a.properties.id, a.geometry]),
)
const namesByCell = (k) => (GEO.overlaps?.[k] || []).map((code) => GEO.regions[code])
const seasonsOf = (bird, src = source) => (src === 'inat' ? bird.i : bird.s)
function totals(bird, src = source) {
  const r = {}
  for (const v of seasonsOf(bird, src)) for (const [k, n] of Object.entries(v)) r[k] = (r[k] || 0) + n
  return r
}
// Finija mreža (geo-fino.js, alati/geo_fino.py): kvadrati od 45/512° (~7 × 10 km) sa prijavama po mesecima.
// Bez tog fajla atlas radi sa starom mrežom od ~27 × 28 km i četiri sezone (geo-podaci.js).
const FINE = typeof FINO !== 'undefined'
const GX = FINE ? 1 / FINO.cell : 3,
  GY = FINE ? 1 / FINO.cell : 4,
  CELL_KM = FINE ? '7 × 10 km' : '27 × 28 km'
const SEASON_MONTHS = [[2, 3, 4], [5, 6], [7, 8, 9, 10], [11, 0, 1]]
const monthNames = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar']
let month = -1 // -1 = cela godina ili sezona; 0–11 = jedan mesec (klizač po mesecima)
const fineCache = {}
function fineOf(k) {
  if (!FINE) return null
  if (fineCache[k]) return fineCache[k]
  const out = {}
  for (const row of (FINO.v[k] || '').split(';')) {
    if (!row) continue
    const p = row.split(',')
    out[p[0] + '-' + p[1]] = p.slice(2).map((v) => +v || 0)
  }
  return (fineCache[k] = out)
}
const pickedMonths = () => (month >= 0 ? [month] : season < 0 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : SEASON_MONTHS[season])
function countsOf(k, src = source) {
  const f = fineOf(k)
  if (!f) return season < 0 ? totals(GEO.birds[k], src) : seasonsOf(GEO.birds[k], src)[season]
  const ms = pickedMonths(),
    r = {}
  for (const [c, v] of Object.entries(f)) {
    let n = 0
    for (const m of ms) n += v[m]
    if (n) r[c] = n
  }
  return r
}
const winter = () => (month >= 0 ? [11, 0, 1].includes(month) : season === 3)
const periodLabel = () =>
  month >= 0 ? monthNames[month] : season < 0 ? 'cela godina' : seasons[season].toLowerCase() + ', ' + months[season]
const byCount = ([a, n], [c, m]) => m - n || a.localeCompare(c)
const fields = () => Object.entries(countsOf(id)).sort(byCount)
// Isti period, ćelije i lista profila za imenilac i bogatstvo.
const aggregateCache = new Map()
function aggregate() {
  const key = source + (month >= 0 ? 'm' + month : 's' + season)
  if (!aggregateCache.has(key)) {
    const species = {}, reports = {}
    for (const k of included) {
      for (const [cell, n] of Object.entries(countsOf(k))) {
        if (!n) continue
        species[cell] = (species[cell] || 0) + 1
        reports[cell] = (reports[cell] || 0) + n
      }
      // Bogatstvo iz oba izvora je unija spiskova. Imenilac za udeo ostaje eBird.
      if (both()) {
        const known = countsOf(k)
        for (const cell of Object.keys(countsOf(k, 'inat'))) if (!known[cell]) species[cell] = (species[cell] || 0) + 1
      }
    }
    aggregateCache.set(key, { species, reports })
  }
  return aggregateCache.get(key)
}
const richness = () => aggregate().species
let share = false, compare = false, split = 50
const small = 20
const pct = (n) => n > 0 && n < 0.01 ? '&lt;0,01%' : fmt(+n.toFixed(2)) + '%'
function ratio(n, total) {
  return total ? pct(100 * n / total) + ' (' + fmt(n) + ' od ' + fmt(total) + ')' : 'nema prijava nijedne ptice'
}
function sample(n) {
  return n && n < small ? '<strong class="caution">Mali uzorak · manje od ' + small + ' prijava svih ptica.</strong>' : ''
}
// Prijave po mesecima u celoj Srbiji (za traku meseci u legendi).
const monthCache = {}
function monthTotals(k) {
  const f = fineOf(k)
  if (!f) return null
  if (monthCache[k]) return monthCache[k]
  const t = new Array(12).fill(0)
  for (const v of Object.values(f)) for (let m = 0; m < 12; m++) t[m] += v[m]
  return (monthCache[k] = t)
}
// Bogatstvo vrsta po mesecima: koliko vrsta ima bar jednu prijavu u Srbiji tog meseca.
let richMonthCache = null
function richMonths() {
  if (!FINE) return null
  if (richMonthCache) return richMonthCache
  const t = new Array(12).fill(0)
  for (const k of included) {
    const m = monthTotals(k)
    if (m) m.forEach((n, i) => n && t[i]++)
  }
  return (richMonthCache = t)
}
const shortMonths = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
function monthlyReports() {
  const totals = Array(12).fill(0)
  for (const k of included) monthTotals(k).forEach((n, i) => totals[i] += n)
  return totals
}
function monthStrip(values, unit, totals = null) {
  if (!values) return ''
  const bars = values.map((n, i) => totals ? (totals[i] ? n / totals[i] : 0) : n)
  const top = Math.max(...bars) || 1
  const picked = pickedMonths()
  const label = (i) => monthNames[i] + ' · ' + (totals ? ratio(values[i], totals[i]) +
    (totals[i] > 0 && totals[i] < small ? ' · mali uzorak' : '') : unit(values[i]))
  return '<div class="mstrip" role="group" aria-label="Po mesecima">' +
    bars.map((v, i) =>
      '<button data-month="' + i + '" class="' + (picked.length < 12 && picked.includes(i) ? 'sel' : '') +
      '" style="--h:' + (v ? Math.max(6, v / top * 100) : 0) + '%;--d:' + i * 35 +
      'ms" title="' + label(i) + '" aria-label="' + label(i) + '" aria-pressed="' + (month === i) +
      '"><i></i><b>' + shortMonths[i] + '</b></button>').join('') +
    '</div><output class="month-read">' + (month < 0 ? 'Izaberi mesec za detalje' : label(month)) + '</output>' +
    '<details class="how"><summary>Svih 12 meseci · cela mreža</summary>' +
    values.map((_, i) => '<div>' + label(i) + '</div>').join('') + '</details>'
}
const hasObs = (k) => FINE ? !!FINO.v[k] : [...GEO.birds[k].s, ...GEO.birds[k].i].some((m) => Object.keys(m).length)
// Vrsta raširena u celoj Srbiji (Kritički spisak), bez podele na oblasti.
const wholeCountry = (k) => GEO.prazno?.[k]?.g?.[0] === 'cela'
const hasNest = (k) => GEO.birds[k].g.length > 0 || wholeCountry(k) || GEO.birds[k].p.some((p) => p[0] === 'g')
const hasStop = (k) => GEO.birds[k].p.some((p) => p[0] === 'm')
const hasFly = (k) => typeof SEOBE !== 'undefined' && !!SEOBE.birds[k]
const hasMigration = k => hasFly(k) || hasStop(k) || hasTracks(k)
let flyPeriod = 'sve'
let flyAll = false // „Zajedno“ u Seobama: prijave, praćene ptice i mesta iz literature na istoj mapi
let flyAdded = [] // slojevi koje je uključilo „Zajedno“, da se isključe pri izlasku
// Slojevi izabrane ptice mogu da stoje jedan preko drugog. `mode` je otvoreni sloj: njega objašnjava legenda.
const LAYERS = [TRACK, FLY, STOP, NEST, OBS]
const layerHas = { [TRACK]: hasTracks, [FLY]: hasFly, [STOP]: hasStop, [NEST]: hasNest, [OBS]: () => true }
let shown = new Set([OBS])
let richOff = false // Bogatstvo vrsta je zaseban prikaz sa svojim prekidačem
// Status i Bogatstvo vrsta boje celu zemlju ili iste kvadrate, pa stoje sami.
const solo = () => mode === STAT || mode === RICH
// Putanje se učitavaju tek kad zatrebaju, pa sloj može da bude uključen a da još nije spreman.
const ready = (l) => shown.has(l) && layerHas[l](id) && (l !== TRACK || !!TRACKS[id])
const on = (l) => !solo() && ready(l)
const visible = () => LAYERS.filter(ready)
// Uključeni slojevi koje ova ptica nema. Ostaju izabrani i vraćaju se kod ptice koja ih ima.
const waiting = () => solo() ? [] : LAYERS.filter((l) => shown.has(l) && !layerHas[l](id))
const NO_DATA = { [TRACK]: 'nema GPS podataka', [FLY]: 'nema seobe po regionima', [STOP]: 'nema mesta na seobi iz literature', [NEST]: 'nema karte gnežđenja' }
const others = () => solo() ? [] : LAYERS.filter((l) => l !== mode && on(l) && !(flyAll && flyAdded.includes(l)))
const gridOpen = () => mode === OBS || mode === RICH
const gbifKey = (k) => (typeof SPISAK === 'undefined' ? null : (SPISAK.keys?.[k] ?? null))

const SHARE_CLASSES = [[0, '0%'], [Number.MIN_VALUE, '<1%'], [1, '1–<5%'], [5, '5–<10%'], [10, '10%+']]
const CLASSES = [
    [1, '1'],
    [2, '2–4'],
    [5, '5–19'],
    [20, '20–99'],
    [100, '100+'],
  ],
  RICH_CLASSES = [
    [1, '1–4'],
    [5, '5–19'],
    [20, '20–49'],
    [50, '50–99'],
    [100, '100+'],
  ],
  // Pokrivenost: od desetina do stotina hiljada prijava po polju, logaritamska skala.
  COVER_CLASSES = [
    [1, '1–99'],
    [100, '100–999'],
    [1000, '1.000–9.999'],
    [10000, '10.000–99.999'],
    [100000, '100.000+'],
  ],
  CLASS_TONES = [0, 1, 3, 4, 5],
  SHARE_COLORS = ['#cbd2d5', '#99dcc8', '#62b699', '#34947d', '#126958', '#05382e']
const classOf = (n, classes = CLASSES) => classes.reduce((c, [min], i) => (n >= min ? i : c), 0)
const ramps = {
  warm: ['#f6dfae', '#efb874', '#e58a4c', '#d0602d', '#a8401c', '#7c2a12'],
  cold: ['#dcebf6', '#b1d1ea', '#82afd8', '#5487c0', '#2f63a0', '#1d457a'],
  rich: ['#ece6fa', '#cbbdf0', '#a68fe0', '#8064c9', '#5e44aa', '#3e2b7d'],
}
// iNaturalist su uvek plavi krugovi, na obe mape. Veličina je razred, a sivo je 0% kod udela.
const INAT_BLUE = '#2b69a3', INAT_ZERO = '#7d898e'
const gridBox = (() => {
  if (FINE) {
    const [w, s, e, n] = SERBIA_RECT
    return { x0: Math.floor(w * GX) - 3, x1: Math.ceil(e * GX) + 3, y0: Math.floor(s * GY) - 3, y1: Math.ceil(n * GY) + 3 }
  }
  const keys = Object.keys(GEO.centers).map((k) => k.split('-').map(Number))
  const xs = keys.map((k) => k[0]),
    ys = keys.map((k) => k[1])
  return { x0: Math.min(...xs) - 2, x1: Math.max(...xs) + 3, y0: Math.min(...ys) - 2, y1: Math.max(...ys) + 3 }
})()
const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
function inPoly(g, x, y) {
  let hit = false
  for (const poly of polysOf(g))
    for (const ring of poly)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i],
          [xj, yj] = ring[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
      }
  return hit
}

// Natural Earth II ispod detaljnih pločica ostaje vidljiv dok se one učitavaju.
const imagery = new Cesium.UrlTemplateImageryProvider({
  url: Cesium.buildModuleUrl('Assets/Textures/NaturalEarthII/') + '{z}/{x}/{reverseY}.jpg',
  tilingScheme: new Cesium.GeographicTilingScheme(), maximumLevel: 2,
  credit: new Cesium.Credit('<a href="https://www.naturalearthdata.com/">Natural Earth</a>', true),
})
// Koristimo sopstvene izvore podloga i elipsoid, bez Cesium ion naloga.
Cesium.Ion.defaultAccessToken = null
Cesium.CreditDisplay.cesiumCredit = new Cesium.Credit(
  '<a href="https://cesium.com/cesiumjs/" target="_blank" rel="noopener">CesiumJS</a>', true,
)
const viewer = new Cesium.Viewer('globe', {
  baseLayer: new Cesium.ImageryLayer(imagery, { saturation: 0.46, brightness: 1.12 }),
  baseLayerPicker: false,
  geocoder: false,
  homeButton: false,
  sceneModePicker: false,
  navigationHelpButton: false,
  animation: false,
  timeline: false,
  fullscreenButton: false,
  infoBox: false,
  selectionIndicator: false,
  shadows: false,
  msaaSamples: 4,
})
const scene = viewer.scene,
  globe = scene.globe,
  camera = viewer.camera
globe.enableLighting = false
globe.showGroundAtmosphere = true
globe.depthTestAgainstTerrain = false
globe.baseColor = Cesium.Color.fromCssColorString('#e5ede6')
scene.skyAtmosphere.show = true
scene.fog.enabled = true
scene.highDynamicRange = false
scene.postProcessStages.fxaa.enabled = false
viewer.useBrowserRecommendedResolution = false
viewer.resolutionScale = Math.min(1, 2 / devicePixelRatio)
globe.maximumScreenSpaceError = 1.35
globe.tileCacheSize = 240
scene.renderError.addEventListener(showFallback)
const ctl = scene.screenSpaceCameraController
ctl.tiltEventTypes = [Cesium.CameraEventType.MIDDLE_DRAG, { eventType: Cesium.CameraEventType.LEFT_DRAG, modifier: Cesium.KeyboardEventModifier.CTRL }]
ctl.zoomEventTypes = [Cesium.CameraEventType.WHEEL, Cesium.CameraEventType.RIGHT_DRAG, Cesium.CameraEventType.PINCH]
ctl.inertiaSpin = 0.85
ctl.inertiaTranslate = 0.85
ctl.inertiaZoom = 0.6
ctl.minimumZoomDistance = 600
const maps = createMapLayers(viewer, IBA_RS, locateIBA, () => legend(), {
  state() {
    $('status-note').hidden = mode !== STAT
    const rows = {}
    for (const l of LAYERS) rows[l] = { on: !solo() && shown.has(l), available: layerHas[l](id), why: NO_DATA[l], hidden: mode === RICH && l !== OBS }
    rows[OBS].name = mode === RICH ? 'Bogatstvo vrsta' : 'Gde je viđena'
    if (mode === RICH) rows[OBS].on = !richOff
    return rows
  },
  heading: () => mode === RICH ? ['Sve vrste zajedno', ''] : ['Za izabranu pticu', b.n[0]],
  toggle: (l, value) => toggleLayer(l, value),
  alpha(l) {
    for (const e of drawn) if (e.layer === l) e.shade(maps.alpha(l))
  },
  layers: (l) => (l === OBS ? [own.range, own.second, own.coverage] : l === NEST ? [own.regions] : []).filter(Boolean),
  border: () => own.border,
  zoom(l) {
    if (l === FLY || l === 'svet') frameWorld()
    else if (l === TRACK) frameTracks()
    else frameSerbia()
  },
  reset() {
    endTogether()
    if (!solo()) shown = new Set([mode])
    richOff = false
    draw()
    timeline()
  },
})

// ------------------------------------------------------ slike na tlu (površina, oblasti)
// Slika pokriva pravougaonik u stepenima, pa se tačno poklapa sa globusom i reljefom.
function groundImage(rect, draw, scale = 2600) {
  const [w, s, e, n] = rect
  const W = scale,
    H = Math.round((scale * (n - s)) / (e - w))
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  const px = (lon, lat) => [((lon - w) / (e - w)) * W, ((n - lat) / (n - s)) * H]
  draw(ctx, px, W)
  // Platno se predaje Cesiumu direktno: pretvaranje u PNG (toDataURL) je trajalo i po sekundu pri svakoj promeni.
  const provider = new Cesium.SingleTileImageryProvider({ url: 'data:,', rectangle: Cesium.Rectangle.fromDegrees(w, s, e, n), tileWidth: W, tileHeight: H })
  provider.requestImage = () => Promise.resolve(c)
  return new Cesium.ImageryLayer(provider)
}
function pathOf(ctx, px, geometry) {
  ctx.beginPath()
  for (const poly of polysOf(geometry))
    for (const ring of poly)
      ring.forEach(([lon, lat], i) => {
        const [x, y] = px(lon, lat)
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
      })
}
const own = {}
function setOwn(key, layer, alpha = 0.9) {
  if (own[key]) fadeOut(own[key])
  own[key] = layer
  if (!layer) return
  viewer.imageryLayers.add(layer)
  maps.raise()
  fadeIn(layer, alpha)
}
// Stari sloj se polako gasi dok novi raste, pa smena meseci i sezona teče kao pretapanje.
function fadeOut(layer, ms = 650) {
  if (!motion()) return viewer.imageryLayers.remove(layer, true)
  const from = layer.alpha,
    t0 = performance.now()
  const tick = () => {
    const f = Math.min(1, (performance.now() - t0) / ms)
    layer.alpha = from * (1 - f) ** 2
    if (f < 1) requestAnimationFrame(tick)
    else viewer.imageryLayers.remove(layer, true)
  }
  requestAnimationFrame(tick)
}
function fadeIn(layer, alpha, ms = 700) {
  layer.baseAlpha = alpha
  layer.grow = motion() ? 0 : 1
  layer.alpha = alpha * layer.grow
  if (!motion()) return
  const t0 = performance.now()
  const tick = () => {
    const f = Math.min(1, (performance.now() - t0) / ms)
    layer.grow = 1 - (1 - f) ** 3
    if (f < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
scene.preRender.addEventListener(() => {
  for (const [k, l] of Object.entries(own)) if (l && l.baseAlpha != null)
    l.alpha = l.baseAlpha * l.grow * (k === 'border' ? 1 : maps.alpha(k === 'regions' ? NEST : OBS))
})

// Crtaj ćelije bez interpolacije. Desna strana poređenja koristi istu kameru, mrežu i period.
// Krug stoji u sredini polja, ne na mestu nalaza. Svetliji krug ima premalo prijava svih ptica.
function circleLayer(entries, classes, side, warn = false) {
  if (!entries.length) return null
  const { x0, x1, y0, y1 } = gridBox
  const layer = groundImage([x0 / GX, y0 / GY, x1 / GX, y1 / GY], (ctx, px, w) => {
    const dx = w / (x1 - x0), dy = ctx.canvas.height / (y1 - y0)
    for (const [cell, n] of entries) {
      const [x, y] = cell.split('-').map(Number)
      const ink = n ? INAT_BLUE : INAT_ZERO
      // Uz premalo podataka udeo lako ispadne ogroman (1 od 3 prijave), pa je takav krug uvek mali.
      const few = warn && aggregate().reports[cell] < small
      const f = 0.1 + 0.06 * (few ? Number(n > 0) : classOf(n, classes))
      ctx.beginPath()
      ctx.ellipse((x - x0 + 0.5) * dx, (y1 - y - 0.5) * dy, dx * f, dy * f, 0, 0, 2 * Math.PI)
      ctx.lineWidth = 5
      ctx.strokeStyle = few ? ink : '#ffffff'
      ctx.stroke()
      ctx.fillStyle = few ? (n ? '#dcebf6' : '#ffffff') : ink
      ctx.fill()
    }
  }, 1536)
  layer.splitDirection = side
  return layer
}
const comparing = () => compare && gridOpen()
const oneSource = () => mode !== RICH && (share || compare)
// Udeo i poređenje sa svim pticama važe samo za jedan izvor, pa „Zajedno“ tada prelazi na eBird. Izbor se vraća kad prestane razlog.
let bothLater = false
function settleSource() {
  if (!INAT_DATA) return
  if (oneSource()) {
    if (both()) [source, bothLater] = ['ebird', true]
  } else if (bothLater) [source, bothLater] = ['oba', false]
}
const overlay = () => on(OBS) && both() && !share && !comparing()
function gridLayer(entries, classes, colors, side, warn = false) {
  if (!entries.length) return null
  const { x0, x1, y0, y1 } = gridBox
  const layer = groundImage([x0 / GX, y0 / GY, x1 / GX, y1 / GY], (ctx, px, w) => {
    const dx = w / (x1 - x0), dy = ctx.canvas.height / (y1 - y0)
    for (const [cell, n] of entries) {
      const [x, y] = cell.split('-').map(Number)
      const left = (x - x0) * dx, top = (y1 - y - 1) * dy
      ctx.fillStyle = colors[CLASS_TONES[classOf(n, classes)]]
      ctx.fillRect(left + 1, top + 1, dx - 2, dy - 2)
      if (warn && aggregate().reports[cell] < small) {
        ctx.fillStyle = '#40253c'
        ctx.fillRect(left + 2, top + 2, dx / 3, dy / 3)
      }
    }
  }, 1536)
  layer.splitDirection = side
  return layer
}
const circles = () => source === 'inat'
// U zajedničkom prikazu plava pripada iNaturalistu, pa zima tada zadržava tople boje.
const countRamp = () => winter() && !both() ? ramps.cold : ramps.warm
function drawGrid() {
  const rich = mode === RICH
  const list = rich ? richness() : countsOf(id)
  // Sakrivene i spojene prijave nisu nula, pa se kod udela ne boje sivo.
  const withheld = GEO.zasticeno?.includes(id) || (source !== 'inat' && GEO.spojeno?.includes(id))
  const entries = !rich && share
    ? withheld ? [] : Object.entries(aggregate().reports).map(([cell, n]) => [cell, 100 * (list[cell] || 0) / n])
    : Object.entries(list)
  const dir = Cesium.SplitDirection
  const classes = rich ? RICH_CLASSES : share ? SHARE_CLASSES : CLASSES
  const side = comparing() ? dir.LEFT : dir.NONE
  setOwn('range', circles() && !rich ? circleLayer(entries, classes, side, share)
    : gridLayer(entries, classes, rich ? ramps.rich : share ? SHARE_COLORS : countRamp(), side, !rich && share))
  setOwn('second', overlay() ? circleLayer(Object.entries(countsOf(id, 'inat')), CLASSES, dir.NONE) : null)
  const all = Object.entries(aggregate().reports)
  setOwn('coverage', !comparing() ? null : circles() ? circleLayer(all, COVER_CLASSES, dir.RIGHT, true)
    : gridLayer(all, COVER_CLASSES, ramps.cold, dir.RIGHT, true))
}
// Status: cela Srbija obojena bojom nacionalne kategorije ugroženosti (Crvena knjiga). Nije mapa gustine.
const STATUS_DATA = typeof STATUS === 'undefined' ? null : STATUS
const RL = {
  RE: ['Regionalno iščezla', '#6b3d8f'],
  CR: ['Kritično ugrožena', '#d81e05'],
  EN: ['Ugrožena', '#fc7f3f'],
  VU: ['Ranjiva', '#f9e814'],
  NT: ['Skoro ugrožena', '#cce226'],
  LC: ['Najmanja briga', '#60c659'],
  EX: ['Izumrla', '#1c1c1c'],
  DD: ['Nedovoljno podataka', '#b9b9ad'],
  NA: ['Nije procenjivana', '#8d9a96'],
}
const rlCode = (v) => (v || '').replace(/[°\d a-z]/g, '').replace(/^\/$/, '') || ''
// Gnezdeća i negnezdeća populacija imaju zasebne ocene. Boja prikazuje jednu izabranu, bez mešanja.
let population = 'ck_g'
const populationCode = (st, field) => (RL[rlCode(st?.[field])] ? rlCode(st[field]) : '')
const shownPopulation = (st) =>
  populationCode(st, population) ? population : ['ck_g', 'ck_ng'].find((f) => populationCode(st, f)) || population
const nationalCode = (st) => populationCode(st, shownPopulation(st))
function drawStatus() {
  const st = documented(id) && STATUS_DATA?.v?.[id],
    c = nationalCode(st)
  if (!c) return setOwn('range', null)
  setOwn(
    'range',
    groundImage(SERBIA_RECT, (ctx, px, W) => {
      pathOf(ctx, px, outline.geometry)
      ctx.fillStyle = RL[c][1]
      ctx.globalAlpha = 0.42
      ctx.fill('evenodd')
      ctx.globalAlpha = 1
      ctx.strokeStyle = RL[c][1]
      ctx.lineWidth = W / 300
      ctx.stroke()
    }),
    0.9,
  )
}
// Preko prijava gnežđenje postaje obris sa retkom šrafurom. Dve pune boje dale bi treću, koje nema u legendi.
function hatch(ctx, W, color, gap, width) {
  const H = ctx.canvas.height
  ctx.strokeStyle = color
  ctx.lineWidth = width
  for (let x = -H; x < W + H; x += gap) {
    ctx.beginPath()
    ctx.moveTo(x, H)
    ctx.lineTo(x + H, 0)
    ctx.stroke()
  }
}
let regionsKey = ''
function drawRegions() {
  const over = on(OBS)
  const key = id + over
  if (own.regions && regionsKey === key) return
  regionsKey = key
  const list = b.g.filter(([code]) => regionAreas[code])
  if (!list.length && !wholeCountry(id)) return setOwn('regions', null)
  const inside = (ctx, px, geometry, paint) => {
    ctx.save()
    pathOf(ctx, px, geometry)
    ctx.clip('evenodd')
    paint()
    ctx.restore()
  }
  if (!list.length)
    return setOwn(
      'regions',
      groundImage(SERBIA_RECT, (ctx, px, W) => inside(ctx, px, outline.geometry, () => {
        if (!over) {
          ctx.fillStyle = 'rgba(220,235,217,.35)'
          ctx.fillRect(0, 0, W, ctx.canvas.height)
        }
        if (over) hatch(ctx, W, 'rgba(255,255,255,.8)', W / 32, W / 230)
        hatch(ctx, W, over ? '#1f6b3a' : 'rgba(79,170,100,.85)', over ? W / 32 : W / 60, over ? W / 420 : W / 130)
      })),
      0.9,
    )
  setOwn(
    'regions',
    groundImage(SERBIA_RECT, (ctx, px, W) => {
      if (over)
        for (const [code, gr] of list)
          inside(ctx, px, regionAreas[code], () => {
            hatch(ctx, W, 'rgba(255,255,255,.75)', W / 45, W / 330)
            hatch(ctx, W, grades[gr][1], W / 45, W / 520)
            // Obris stoji sa unutrašnje strane granice, pa se susedne oblasti ne prekrivaju.
            pathOf(ctx, px, regionAreas[code])
            ctx.strokeStyle = '#fffdf0'
            ctx.lineWidth = W / 95
            ctx.stroke()
            ctx.strokeStyle = grades[gr][1]
            ctx.lineWidth = W / 130
            ctx.stroke()
          })
      else
        for (const [code, gr] of list) {
          pathOf(ctx, px, regionAreas[code])
          ctx.fillStyle = grades[gr][1]
          ctx.globalAlpha = 0.62
          ctx.fill('evenodd')
          ctx.globalAlpha = 1
          ctx.strokeStyle = '#fffdf0'
          ctx.lineWidth = W / 900
          ctx.stroke()
        }
    }),
    0.95,
  )
}
// Granica Srbije: uvek vidljiva tanka linija.
setOwn(
  'border',
  groundImage(SERBIA_RECT, (ctx, px, W) => {
    pathOf(ctx, px, outline.geometry)
    ctx.strokeStyle = 'rgba(10,20,18,.98)'
    ctx.lineWidth = W / 240
    ctx.stroke()
    ctx.strokeStyle = '#fff6d8'
    ctx.lineWidth = W / 850
    ctx.stroke()
  }),
  1,
)

const ents = viewer.entities
let drawn = [] // entiteti ove ptice
function clearDrawn() {
  clearSel()
  for (const e of drawn) ents.remove(e)
  drawn = []
}
// Vidljivost sloja tačaka i linija menja se bez ponovnog crtanja.
function addDrawn(layer, options, shade) {
  const e = ents.add(options)
  e.layer = layer
  e.shade = (a) => shade(e, a)
  e.shade(maps.alpha(layer))
  drawn.push(e)
}
const C = (css, a = 1) => Cesium.Color.fromCssColorString(css).withAlpha(a)
function pin(layer, lon, lat, color, key, label) {
  const left = layer === FLY && ['ZE', 'IB', 'SK', 'SA', 'IT'].includes(key.slice(2))
  addDrawn(
    layer,
    {
      position: Cesium.Cartesian3.fromDegrees(lon, lat),
      point: {
        pixelSize: 13,
        color: C(color),
        outlineColor: C('#ffffff'),
        outlineWidth: 2.5,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      label: label
        ? {
            text: localized(label),
            font: '600 13px Segoe UI, sans-serif',
            fillColor: C('#ffffff'),
            outlineColor: C('#0a1614'),
            outlineWidth: 3,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            pixelOffset: new Cesium.Cartesian2(left ? -12 : 12, 0),
            horizontalOrigin: left ? Cesium.HorizontalOrigin.RIGHT : Cesium.HorizontalOrigin.LEFT,
            showBackground: layer === FLY,
            backgroundColor: C('#102d26', 0.88),
            backgroundPadding: new Cesium.Cartesian2(4, 3),
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          }
        : undefined,
      properties: { key },
    },
    (e, a) => {
      e.point.color = C(color, a)
      e.point.outlineColor = C('#ffffff', a)
      if (e.label) e.label.fillColor = C('#ffffff', a)
    },
  )
}
// Zbog čitljivosti položaji su podignuti iznad podloge. Bez dopisivanja visina.
const ALT_X = 20
let trackCache = null
function heights(t) {
  return t.map((x) => Math.max(0, x[3] ?? 0))
}
function trackData() {
  const d = TRACKS[id]
  if (!d) return null
  if (trackCache?.d !== d)
    trackCache = {
      d,
      air: d.ptice.map((p) => {
        const h = heights(p.t)
        return p.t.map(([, lon, lat], k) => Cesium.Cartesian3.fromDegrees(lon, lat, 3000 + h[k] * ALT_X))
      }),
      gaps: d.ptice.map((p) => new Set(p.prekidi || [])),
      days: d.ptice.map((p) => p.t.map((x) => x[0])),
      hasAlt: d.ptice.some((p) => p.t.some((x) => x[3] != null)),
    }
  return trackCache
}
const trackMax = () => {
  // Jedna izabrana ptica: traka traje koliko je ona praćena, ne koliko najduže praćena ptica vrste.
  const days = trackData()?.days ?? []
  if (trackSel >= 0 && days[trackSel]) return days[trackSel].at(-1)
  return Math.max(0, ...days.map((d) => d.at(-1)))
}
function trackUpto(i) {
  const days = trackCache.days[i]
  if (trackDay >= days.at(-1)) return days.length
  let lo = 0,
    hi = days.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (days[m] <= trackDay) lo = m + 1
    else hi = m
  }
  return lo
}
// Glava putanje klizi između dve GPS tačke (po vremenu), pa ptica leti glatko i na sporoj brzini.
function trackTip(list, i) {
  const days = trackCache.days[i],
    n = trackUpto(i)
  if (n >= days.length || n === 0 || !isFinite(trackDay) || trackCache.gaps[i].has(n) ||
      approximate(trackCache.d.ptice[i])) return null
  const a = days[n - 1],
    b = days[n]
  const f = b > a ? Math.min(1, Math.max(0, (trackDay - a) / (b - a))) : 0
  return Cesium.Cartesian3.lerp(list[n - 1], list[n], f, new Cesium.Cartesian3())
}
function trackPart(list, i, first, end) {
  const n = trackUpto(i)
  if (n <= first) return []
  const out = list.slice(first, Math.min(end, n))
  const tip = n < end && trackTip(list, i)
  if (tip) out.push(tip)
  return out
}
const methods = {
  gps: ['GPS', 'Prijemnik određuje položaj pomoću signala sa više satelita. Neki uređaji šalju zapis mobilnom mrežom kada ptica ponovo dođe u domet.'],
  argos: ['Satelitsko praćenje · Argos', 'Dok satelit prelazi iznad ptice, frekvencija primljenog signala se menja. Iz te promene procenjuje se položaj predajnika. Preciznost zavisi od prijema.'],
  svetlost: ['Svetlosni geolokator', 'Mali uređaj beleži svetlost. Vreme svitanja i sumraka pomaže da se proceni položaj. Oko ravnodnevice dan traje približno isto na različitim širinama, pa je položaj posebno nesiguran.'],
  nepoznat: ['Metoda nije određena', 'Preciznost položaja zavisi od uređaja korišćenog u studiji.'],
}
const method = p => methods[p.senzor] || methods.nepoznat
// Nedeljna procena ili polje od 0,25°: nije izmeren položaj, pa se crta isprekidano i bez klizanja između tačaka.
const approximate = p => p.senzor === 'svetlost' || !!p.uprosceno
// Poreklo je upisano po studiji u podaci/prava/senzori.json. „Srbija“ za sada nema nijedan javni skup.
const origins = [
  ['srbija', 'Obeležene u Srbiji'],
  ['kim', 'Obeležene na Kosovu i Metohiji'],
  ['nepoznato', 'Mesto obeležavanja nije objavljeno'],
  ['drugde', 'Obeležene u drugim zemljama'],
]
const originOf = p => origins.find(o => o[0] === p.poreklo) || origins[2]
const trackArchive = s => s.url.includes('/10.5441/') ? 'Movebank' : 'GBIF'
function trackingScope(d) {
  const home = d.ptice.some(p => p.poreklo === 'srbija' || p.poreklo === 'kim')
  const known = d.ptice.filter(p => 'rs' in p.o)
  const through = known.filter(p => p.o.rs).length
  return (home || d.ptice.some(p => p.uprosceno) ? '' : '<p class="caution">Nijedna od ovih ptica nije potvrđeno obeležena u Srbiji. Takve putanje ove vrste nismo našli u javnim arhivama.</p>') +
    (known.length ? '<p>Položaj u Srbiji ili na Kosovu i Metohiji ima ' + through + ' od ' + known.length + ' ptica praćenih GPS-om ili Argosom.</p>' : '') +
    '<p>Nekoliko praćenih ptica ne predstavlja celu populaciju.</p>'
}
const coarseNote = '<p class="caution">Ovo nisu tačna mesta. Svaka tačka je sredina polja od oko 20 × 28 km.</p>' +
  '<p>Za svaku nedelju prikazujemo samo polje najudaljenije od glavnog područja ptice. Tako se vidi dokle je letela, a ne gde se gnezdi, noći ili hrani.</p>' +
  '<p>Objavljeni skup sadrži samo položaje sa ove teritorije. Kad linija stane, ptica je možda bila u drugoj zemlji ili uređaj nije slao podatke.</p>' +
  '<p>Svih sedam supova prvi put se javlja blizu granice sa Bugarskom ili Severnom Makedonijom. Verovatno su obeleženi van Srbije, ali mogu poticati iz naših kolonija.</p>'
function trackingGuide(birds) {
  const sensors = [...new Set(birds.map(method))]
  const coarse = birds.some(p => p.uprosceno)
  return '<p class="origins">' + sensors.map(s=>s[0]).join(' · ') + '</p>' +
    (coarse ? coarseNote : '') +
    (sensors.includes(methods.svetlost) ? '<p>Isprekidana linija spaja približne položaje iz sedmodnevnih intervala. Za ove procene ne računamo pređeni put.</p>' : '') +
    '<details class="how"><summary>Kako znamo gde je ptica?</summary>' +
    sensors.map(([name,description]) => '<p><b>'+name+'</b> · '+description+'</p>').join('') +
    '<p>Svaka tačka pripada praćenoj jedinki. Između merenja put je nepoznat. Veće praznine ostavljamo otvorene. Dan se računa od početka prikaza svake ptice.</p>' +
    (birds.some(p => p.visina) ? '<p>Linija je podignuta radi vidljivosti. Pozitivne visine uvećane su ' + ALT_X + ' puta. Kad visina nedostaje, tačka je na osnovnom nivou prikaza.</p>' : '') +
    '</details>'
}
const trackColor = (i) => trackColors[i % trackColors.length]
function trackSource(d, p) {
  const s = d.skupovi[p.skup]
  return '<p class="src"><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.izvor) + '</a> (' + esc(s.licenca) + ')</p>'
}
function drawTracks() {
  const t = trackData()
  if (!t) return
  const many = t.d.ptice.length > 12
  t.d.ptice.forEach((p, i) => {
    if (trackSel !== -1 && trackSel !== i) return
    const color = trackColor(i)
    const k = 'r' + i
    clicks[k] = {
      title: p.ime + ' · ' + b.n[0].toLowerCase(),
      body:
        trackSummary(p, t.d) +
        (p.sudbina ? '<p>' + esc(p.sudbina) + '</p>' : '') +
        trackSource(t.d, p),
    }
    const edges = [0, ...t.gaps[i], p.t.length]
    const strong = many && trackSel === -1 ? 0.8 : 0.95
    const material = approximate(p)
      ? new Cesium.PolylineDashMaterialProperty({color:C(color),dashLength:16})
      : new Cesium.PolylineGlowMaterialProperty({ glowPower: 0.2, taperPower: 1, color: C(color, strong) })
    const shade = (_, a) => (material.color = C(color, a * (approximate(p) ? 1 : strong)))
    // Isto polje do polja crta se jednom. Preklopljene linije bi otkrile kuda ptica najčešće leti.
    if (p.uprosceno) {
      const seen = new Set()
      for (let k1 = 1; k1 < p.t.length; k1++) {
        const pair = [p.t[k1 - 1], p.t[k1]].map(x => x[1] + ',' + x[2]).sort()
        if (t.gaps[i].has(k1) || pair[0] === pair[1] || seen.has(pair.join())) continue
        seen.add(pair.join())
        const segment = t.air[i].slice(k1 - 1, k1 + 1)
        addDrawn(TRACK, {
          polyline: {
            positions: new Cesium.CallbackProperty(() => trackUpto(i) > k1 ? segment : [], false),
            width: trackSel === -1 ? 2 : 3, arcType: Cesium.ArcType.GEODESIC, material,
          }, properties: {key:k},
        }, shade)
      }
    }
    for (let j = 1; !p.uprosceno && j < edges.length; j++) {
      const start = edges[j-1], end = edges[j]
      if (end-start < 2) continue
      const full = t.air[i].slice(start,end)
      addDrawn(TRACK, {
        polyline: {
          positions: new Cesium.CallbackProperty(() => trackDay >= t.days[i][end-1] ? full : trackPart(t.air[i],i,start,end),false),
          width: trackSel === -1 ? (many ? 2 : 3) : 4.5,
          arcType: Cesium.ArcType.GEODESIC, material,
        }, properties:{key:k},
      }, shade)
    }
    addDrawn(
      TRACK,
      {
        position: new Cesium.CallbackProperty(() => {
          const n = trackUpto(i)
          if (!n || (t.gaps[i].has(n) && trackDay > t.days[i][n-1])) return undefined
          return trackTip(t.air[i], i) || t.air[i][n-1]
        }, false),
        point: { pixelSize: many ? 8 : 11, color: C(color), outlineColor: C('#ffffff'), outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY },
        label:
          many && trackSel === -1
            ? undefined
            : {
                text: p.ime,
                font: '600 13px Segoe UI, sans-serif',
                fillColor: C('#ffffff'),
                outlineColor: C('#0a1614'),
                outlineWidth: 3,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(10, -2),
                horizontalOrigin: Cesium.HorizontalOrigin.LEFT,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
              },
        properties: { key: k },
      },
      (e, a) => {
        e.point.color = C(color, a)
        e.point.outlineColor = C('#ffffff', a)
        if (e.label) e.label.fillColor = C('#ffffff', a)
      },
    )
  })
}
// Sažetak kretanja jedne praćene ptice (polja iz alati/gps_opis.py). „Ptica“ je ženskog roda, pa su glagoli u ženskom.
function dayDate(p, n) {
  const dt = new Date(p.od + 'T00:00:00')
  dt.setDate(dt.getDate() + n)
  return dt.getDate() + '. ' + (dt.getMonth() + 1) + '. ' + dt.getFullYear() + '.'
}
function trackSummary(p, d) {
  const o = p.o
  if (!o) return ''
  const days = Math.round(p.t.at(-1)[0])
  const route = o.r.length > 9 ? o.r.slice(0, 8).join(' → ') + ' → … (još ' + (o.r.length - 8) + ')' : o.r.join(' → ')
  const row = (k, v) => '<dt>' + k + '</dt><dd>' + v + '</dd>'
  const origin = row('Poreklo', originOf(p)[1])
  if (p.uprosceno)
    return '<dl class="trip">' + origin + row('Praćenje', method(p)[0]) +
      row('Prikazane nedelje', fmt(p.t.length)) +
      row('Period', p.od.slice(0, 4) + '–' + p.do.slice(0, 4)) + '</dl>' +
      '<p class="why">Tačke su sredine polja od oko 20 × 28 km, a ne mesta na kojima je ptica bila.</p>'
  return (
    '<dl class="trip">' + origin +
    row('Praćenje', method(p)[0]) +
    (p.visina ? row('Visina', p.visina === 'elipsoid' ? 'u odnosu na elipsoid' : 'u odnosu na nivo mora') : '') +
    row('Prva tačka', (o.s ? esc(o.s) + ', ' : '') + date(p.od)) +
    row('Praćena', fmt(days) + ' dana, do ' + date(p.do) + (o.e && o.e !== o.s ? ' (' + esc(o.e) + ')' : '')) +
    (o.dep != null ? row('Preko 300 km od početka', dayDate(p, o.dep)) : '') +
    (o.z ? row('Najviše položaja zimi preko 500 km od početka', esc(o.z)) : '') +
    (o.far != null ? row('Najdalje', fmt(o.far) + ' km od prve tačke' + (o.fc ? ' (' + esc(o.fc) + ')' : '')) : '') +
    // Kod ptica sa dugim prekidima u signalu zbir je manji i od vazdušnog rastojanja, pa bi zavarao.
    (o.km != null && o.km >= (o.far ?? 0) ? row('Zbir nedeljnih deonica', fmt(o.km) + ' km') : '') +
    (o.pov ? row('Vratila se', o.pov + (o.pov === 1 ? ' put' : few(o.pov) ? ' puta' : ' puta') + ' u kraj odakle je krenula') : '') +
    (route ? row('Zemlje sa bar tri uzastopna položaja', esc(route)) : '') +
    '</dl>' +
    '<p class="why">Prvi zadržani položaj može se razlikovati od mesta postavljanja uređaja. Studija „' +
    esc(d.skupovi[p.skup].naslov) +
    '“. Druge ptice iste vrste, uključujući one iz Srbije, mogu da idu drugim putem.</p>'
  )
}
// Odakle su praćene ptice ove vrste (države obeležavanja).
function trackOrigins(d) {
  const c = {}
  for (const p of d.ptice) if (p.o?.s) c[p.o.s] = (c[p.o.s] || 0) + 1
  const list = Object.entries(c).sort((a, b) => b[1] - a[1])
  return list.length ? 'Prvi zabeleženi položaj · ' + list.map(([k, n]) => esc(k) + (d.ptice.length > 1 ? ' (' + n + ')' : '')).join(', ') : ''
}
const how = (text) => '<details class="how"><summary>Kako čitati ovaj prikaz</summary>' + text + '</details>'
const date = (iso) => iso.split('-').reverse().map(Number).join('. ') + '.'

// Vremenska traka: pusti/pauziraj, klizač i brzina. 1× = 2 dana putanje u sekundi
// (0,25× = pola dana u sekundi, za dnevne pokrete; 10× = 20 dana u sekundi, za višegodišnje putanje).
const TRACK_DAYS_PER_S = 2
let trackPlaying = false,
  trackSpeed = 1,
  trackLast = 0
const SPEEDS = [0.25, 0.5, 1, 2, 4, 10]
function timeline() {
  const el = $('timeline')
  const on = mode === TRACK && !!trackData()
  el.hidden = !on
  $('hint').hidden = on
  if (!on) return
  const max = Math.ceil(trackMax())
  el.innerHTML =
    '<button class="tl-play" aria-label="' + (trackPlaying ? 'Pauziraj' : 'Pusti') + '">' + (trackPlaying ? 'Ⅱ' : '▶') + '</button>' +
    '<input class="tl-range" type="range" min="0" max="' + max + '" step="1" value="' + Math.min(max, trackDay) + '" aria-label="Dan od početka praćenja" />' +
    '<span class="tl-day"></span>' +
    '<span class="tl-speed" role="group" aria-label="Brzina" title="1× = 2 dana putanje u sekundi">' +
    SPEEDS.map((v) => '<button value="' + v + '" aria-pressed="' + (trackSpeed === v) + '">' + String(v).replace('0.', ',').replace(/^,/, '0,') + '×</button>').join('') +
    '</span>'
  tlDay()
}
function tlDay() {
  const el = $('timeline')
  if (el.hidden) return
  const max = trackMax()
  const d = Math.min(max, trackDay)
  el.querySelector('.tl-range').value = d
  let txt = Math.floor(d) + '. dan od obeležavanja'
  if (trackSel !== -1) {
    const p = trackData().d.ptice[trackSel]
    const dt = new Date(p.od + 'T00:00:00')
    dt.setDate(dt.getDate() + Math.floor(d))
    txt += ' · ' + dt.getDate() + '. ' + (dt.getMonth() + 1) + '. ' + dt.getFullYear() + '.'
  }
  el.querySelector('.tl-day').textContent = txt
}
$('timeline').addEventListener('click', (e) => {
  const bt = e.target.closest('button')
  if (!bt) return
  if (bt.classList.contains('tl-play')) {
    trackPlaying = !trackPlaying
    if (trackPlaying && trackDay >= trackMax()) trackDay = 0
    trackLast = performance.now()
  } else if (bt.value) trackSpeed = +bt.value
  timeline()
  elFocus('timeline', bt.value ? 'button[value="' + bt.value + '"]' : '.tl-play')
})
$('timeline').addEventListener('input', (e) => {
  if (!e.target.classList.contains('tl-range')) return
  trackDay = +e.target.value
  if (trackDay >= trackMax()) trackDay = Infinity
  tlDay()
})
scene.preRender.addEventListener(() => {
  if (!trackPlaying || mode !== TRACK) return
  const now = performance.now()
  trackDay = Math.min(trackDay, trackMax()) + ((now - trackLast) / 1000) * TRACK_DAYS_PER_S * trackSpeed
  trackLast = now
  if (trackDay >= trackMax()) {
    trackPlaying = false
    trackDay = Infinity
    timeline()
  } else tlDay()
})
function frameTracks() {
  const t = trackData()
  if (!t) return
  const pts = trackSel === -1 ? t.air.flat() : t.air[trackSel]
  // Nakon izbora jedinke tajmer menja visinu mape. Na uskom ili niskom
  // ekranu Cesium izračunava kadar iz pravougaonika i nove proporcije platna.
  if (innerWidth <= 760 || compact.matches || scene.mode === Cesium.SceneMode.SCENE2D) {
    placeLegend()
    viewer.resize()
    const area = Cesium.Rectangle.fromCartesianArray(pts)
    const pad = Cesium.Math.toRadians(2)
    area.south = Math.max(-Math.PI / 2, area.south - pad)
    area.north = Math.min(Math.PI / 2, area.north + pad)
    area.east += pad
    area.west -= pad
    return fly({ destination:area })
  }
  const sphere = Cesium.BoundingSphere.fromPoints(pts)
  // Skoro odozgo i sa više prostora: pod kosim uglom južni kraj (južna Afrika) ispada iz kadra.
  camera.flyToBoundingSphere(new Cesium.BoundingSphere(sphere.center, 10), {
    offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-78), Math.min(17000000, Math.max(900000, sphere.radius * 4.3))),
    duration: motion() ? 2.4 : 0,
  })
}

// ---------------------------------------------------------------- kamera
const fly = (opts) => camera.flyTo({ duration: motion() ? 2.2 : 0, ...opts })
function frameSerbia() {
  // Na uskom ekranu kadar prilagodi raspoloživoj površini.
  if (scene.mode === Cesium.SceneMode.SCENE2D || innerWidth <= 760) {
    viewer.resize()
    const destination = Cesium.Rectangle.fromDegrees(18.2, 41.25, 23.6, 46.85)
    if (scene.mode === Cesium.SceneMode.SCENE2D) return camera.setView({destination})
    return fly({ destination })
  }
  fly({
    destination: Cesium.Cartesian3.fromDegrees(20.85, 39.2, 560000),
    orientation: { heading: 0, pitch: Cesium.Math.toRadians(-52), roll: 0 },
  })
}
function frameWorld() {
  if (scene.mode === Cesium.SceneMode.SCENE2D) {
    return fly({destination: Cesium.Rectangle.fromDegrees(-28,-42,94,82)})
  }
  const rect = scene.canvas.getBoundingClientRect()
  const height = 9850000 * Math.max(1,rect.width / Math.max(1,rect.height))
  fly({destination: Cesium.Cartesian3.fromDegrees(25,21,height)})
}
function frame() {
  if (mode === FLY && hasFly(id)) frameWorld()
  else if (mode === TRACK && TRACKS[id]) frameTracks()
  else frameSerbia()
}

// ---------------------------------------------------------------- crtanje
let clicks = {}
function draw() {
  settleSource()
  maps.sync(gbifKey(id),mode === RICH)
  clicks = {}
  clearDrawn()
  closeCard()
  const grid = mode === RICH ? !richOff : on(OBS)
  if (grid && comparing()) scene.splitPosition = split / 100
  document.body.classList.toggle('compare', grid && comparing())
  if (grid) drawGrid()
  else {
    setOwn('coverage', null)
    setOwn('second', null)
    if (mode === STAT) drawStatus()
    else setOwn('range', null)
  }
  if (on(NEST)) drawRegions()
  else setOwn('regions', null)
  b.p.forEach(([l, title, lon, lat, period, text, src, page], i) => {
    const layer = { g: NEST, m: STOP }[l]
    if (!layer || !on(layer) || lon == null) return
    if (b.p.findIndex((v) => v[1] === title && v[0] === l) !== i) return
    const body = b.p
      .filter((v) => v[1] === title && v[0] === l)
      .map((v) => '<p>' + esc(v[4]) + '</p>' + ref(v[6], v[7]))
      .join('')
    clicks['p' + i] = { title, body }
    pin(layer, lon, lat, layer === NEST ? '#ffffff' : '#ffd166', 'p' + i, title)
  })
  if (on(FLY)) {
    for (const r of flyRows()) {
      const [name, lon, lat] = SEOBE.regions[r.region]
      clicks[r.key] = { title: name, body: '<p>Prijave vrste na 10.000 prijava ptica · GBIF 2000–2025</p>' + flyBody(r) }
      pin(FLY, lon, lat, flyColors[r.season], r.key, innerWidth>760 ? name : '')
    }
  }
  if (on(TRACK)) drawTracks()
  legend()
}
// Broj mesta iz literature na mapi, nezavisno od ostalih uključenih slojeva.
const siteCount = (kind) => new Set(b.p.filter((p) => p[0] === kind && p[2] != null).map((p) => p[1])).size
function flyRows() {
  const data = typeof SEOBE === 'undefined' ? null : SEOBE.birds[id]
  if (!data) return []
  const rows = []
  for (const s of ['gnezdjenje', 'zima']) {
    if (flyPeriod !== 'sve' && flyPeriod !== s) continue
    for (const [region, score, n, total, otherN, otherTotal] of data[s] || [])
      rows.push({ season: s, region, score, n, total, otherN, otherTotal, key: 'f' + s[0] + region })
  }
  return rows
}
const eBird = GEO.izvorPrijava === 'eBird'
const gridSource = () => source === 'inat' ? 'iNaturalist preko GBIF-a'
  : both() ? 'eBird i iNaturalist preko GBIF-a' : eBird ? 'eBird preko GBIF-a' : 'GBIF'
const sourceLink = $('panel').querySelector('a[href="https://www.gbif.org/"]')
if (sourceLink) sourceLink.textContent = gridSource()
// Isti filteri kao u geo_fino.py, geo_gbif.py i geo_seobe.py.
function gbifUrl(ms, countries, cell, inat = source === 'inat') {
  const q = new URLSearchParams({
    basis_of_record: 'HUMAN_OBSERVATION', year: '2000,2025', has_coordinate: 'true',
    has_geospatial_issue: 'false', occurrence_status: 'PRESENT',
  })
  if (cell && GEO.verbatim?.[id]) q.set('verbatim_scientific_name', GEO.verbatim[id])
  else if (gbifKey(id)) q.set('taxon_key', gbifKey(id))
  else q.set('scientific_name', b.n[1])
  if (cell && inat) q.set('dataset_key', INAT_DATA.kljuc)
  else if (cell && (eBird || !FINE) && GEO.ds?.length === 1 && GEO.ds[0][0]) q.set('dataset_key', GEO.ds[0][0])
  if (!cell || !inat) for (const v of ['CC0_1_0', 'CC_BY_4_0']) q.append('license', v)
  for (const m of ms) q.append('month', m + 1)
  for (const c of countries) q.append('country', c)
  if (cell) {
    const [x, y] = cell.split('-').map(Number)
    const w = (x / GX).toFixed(7), s = (y / GY).toFixed(7)
    const e = ((x + 1) / GX - 1e-7).toFixed(7), n = ((y + 1) / GY - 1e-7).toFixed(7)
    q.set('geometry', 'POLYGON((' + [w+' '+s, e+' '+s, e+' '+n, w+' '+n, w+' '+s].join(',') + '))')
  }
  return 'https://www.gbif.org/occurrence/search?' + q
}
function flyBody(r) {
  const ms = r.season === 'zima' ? [11, 0, 1] : [4, 5, 6]
  const other = r.season === 'zima' ? 'gnezdjenje' : 'zima'
  const rate = (n,base) => (n*10000/base).toLocaleString('sr-Latn',{maximumSignificantDigits:3})
  const countries = SEOBE.regions[r.region][3].split(' ')
  const line = (s, months, n, base) => '<div class="fly-rate">' +
    link(gbifUrl(months,countries),flyNames[s]) + '<b>' + rate(n,base) + '</b>' +
    '<small>' + fmt(n) + ' od ' + fmt(base) + ' prijava</small></div>'
  return '<div class="fly-box">' + line(r.season,ms,r.n,r.total) +
    line(other,other==='zima' ? [11,0,1] : [4,5,6],r.otherN,r.otherTotal) + '</div>'
}
function cellAt(lon, lat) {
  const x = Math.floor(lon * GX),
    y = Math.floor(lat * GY)
  return x + '-' + y
}
const cellCenter = (k) => {
  const [x, y] = k.split('-').map(Number)
  return [(x + 0.5) / GX, (y + 0.5) / GY]
}
function regionAt(lon, lat) {
  for (const [code, g] of Object.entries(regionAreas)) if (inPoly(g, lon, lat)) return GEO.regions[code]
  return 'Granično područje'
}
function cellBody(k) {
  const v = fineOf(id)?.[k] || Array(12).fill(0)
  const total = aggregate().reports[k] || 0
  const headline = documented(id) ? '<p>Udeo među prijavama svih ptica · ' + ratio(countsOf(id)[k] || 0, total) + '</p>' + sample(total) :
    '<p>Prijave svih ptica u polju · ' + fmt(total) + '</p>'
  const ms = pickedMonths()
  const seen = both() ? countsOf(id, 'inat')[k] || 0 : 0
  return '<p>' + periodLabel() + ' · ' + CELL_KM + ' · ' + gridSource() + ' 2000–2025</p>' + headline +
    (FINE ? '<details><summary>Prijave po mesecima u polju</summary>' +
      v.map((n, i) => '<div>' + monthNames[i] + ' · ' + records(n) + '</div>').join('') + '</details>' :
      '<p>Preklapanje sa oblastima · ' + esc(namesByCell(k).join(', ')) + '</p>') +
    (both() ? '<p><b>eBird</b> · ' + records(countsOf(id)[k] || 0) + '<br><b>iNaturalist</b> · ' + records(seen) + '</p>' : '') +
    link(gbifUrl(ms, ['RS', 'XK'], k), (both() ? 'eBird preko GBIF-a' : gridSource()) + ' za izabrani period i polje') +
    (seen ? '<br>' + link(gbifUrl(ms, ['RS', 'XK'], k, true), 'iNaturalist preko GBIF-a za isti period i polje') : '') +
    '<p>Živi indeks i razvrstavanje taksona mogu odstupati od preseka. Polje ne otkriva tačno mesto nalaza.</p>'
}
function richBody(k) {
  const list = included
    .map((x) => [x, countsOf(x)[k] || 0, both() ? countsOf(x, 'inat')[k] || 0 : 0])
    .filter(([, n, m]) => n || m)
    .sort((a, z) => z[1] - a[1] || z[2] - a[2])
  return (
    '<p>Prijave svih ptica u polju · ' + fmt(aggregate().reports[k] || 0) + '</p>' + sample(aggregate().reports[k]) +
    '<p>Kvadrat od oko ' + CELL_KM + ', ' + periodLabel() + '. Dokumentovani profili (klikni za mapu vrste):</p><div class="picks">' +
    list
      .map(([x, n, m]) => '<button data-pick="' + x + '">' + esc(GEO.birds[x].n[0]) + ' <small>' + fmt(n) + (m ? ' · iNat ' + fmt(m) : '') + '</small></button>')
      .join('') +
    '</div>'
  )
}
// ---------------------------------------------------------------- legenda
const key = (color, text, cls = '') => '<span><i class="' + cls + '" style="background:' + color + '"></i>' + esc(text) + '</span>'

function classesHtml(classes, colors) {
  return '<div class="classes">' + classes.map(([, label], i) =>
    key(colors[CLASS_TONES[i]], label)).join('') + '</div>'
}
function reportClasses(classes, colors) {
  if (!circles()) return classesHtml(classes, colors)
  return '<div class="classes">' + classes.map(([min, label], i) =>
    '<span><i class="dot" style="--d:' + (6 + 3.5 * i) + 'px;background:' + (min ? INAT_BLUE : INAT_ZERO) + '"></i>' + esc(label) + '</span>').join('') + '</div>'
}
const fewKeys = () => '<div class="keys">' + key('#ffffff', 'nije prijavljena, premalo podataka', 'round few zero') +
  key('#dcebf6', 'prijavljena, premalo podataka, manje od ' + small + ' prijava svih ptica', 'round few') + '</div>'
const inatKey = () => '<div class="keys">' + key(INAT_BLUE, 'Plavi krug · iNaturalist, veći znači više prijava', 'round') + '</div>'
// Uključeni dodatni slojevi: boja i značenje, da se ne pomešaju sa prijavama izabrane vrste.
function otherLayers() {
  const list = others()
  const names = { [OBS]: 'Gde je viđena', [NEST]: 'Gnežđenje', [STOP]: 'Mesta na seobi', [FLY]: 'Seobe po regionima', [TRACK]: 'Praćene ptice' }
  const absent = waiting().filter((l) => l !== mode)
  const missing = absent.length ? '<p class="caution no-data">Uključeno, ali nema podataka za ovu pticu · ' + absent.map((l) => names[l]).join(' · ') + '</p>' : ''
  if (!list.length) return missing
  const body = {
    [OBS]: () => '<p>' + (share ? 'Udeo po polju' : 'Broj prijava po polju') + ' · 2000–2025 · ' + periodLabel() + '</p>' +
      reportClasses(share ? SHARE_CLASSES : CLASSES, share ? SHARE_COLORS : countRamp()) + (overlay() ? inatKey() : ''),
    [NEST]: () => b.g.length ? '<p>Crvena knjiga, stanje do 2016.</p><div class="keys">' + Object.entries(grades)
        .filter(([code]) => b.g.some(([, grade]) => grade === code)).map(([, [label, color]]) => key(color, label)).join('') + '</div>'
      : wholeCountry(id) ? '<div class="keys">' + key('repeating-linear-gradient(-45deg,#dcebd9 0 3px,#4f8a5b 3px 6px)', 'Cela Srbija, bez podele na oblasti') + '</div>'
        : '<div class="keys">' + key('#ffffff', 'Zasebni lokalni izvori', 'round') + '</div>',
    [STOP]: () => '<div class="keys">' + key('#ffd166', 'Mesto iz literature', 'round') + '</div>',
    [FLY]: () => '<div class="keys">' + ['gnezdjenje', 'zima'].filter((s) => flyPeriod === 'sve' || flyPeriod === s)
      .map((s) => key(flyColors[s], flyNames[s], 'round')).join('') + '</div>',
    [TRACK]: () => '<p>Svaka linija je jedna praćena ptica.</p>',
  }
  const grid = on(OBS) && on(NEST)
  return missing + '<div class="group other-layers"><p class="scale-title">Još na mapi</p>' +
    list.map((l) => '<section><button class="open-layer" data-view="' + l + '" title="Otvori legendu ovog sloja">' + names[l] + ' ›</button>' + body[l]() + '</section>').join('') +
    (grid ? '<p class="soft">Dok su uključene prijave, gnežđenje je obris sa šrafurom, da se boje ne mešaju.</p>' : '') +
    '<p class="caution">Slojevi potiču iz različitih izvora i godina. Ako se poklapaju, to ne dokazuje da su povezani.</p>' +
    '<button class="open-layer" data-single="1">Ostavi samo otvoreni sloj</button></div>'
}
function extraLayers() {
  const { iba, zastita, vode } = maps.state
  const rows = [
    iba && key('#6933a8', 'Ljubičaste tačke · područja važna za ptice (IBA)', 'round'),
    zastita && key('#49aa1f', 'Zelene površine · zaštićena područja prirode'),
    vode && key('linear-gradient(90deg,#d22,#939,#23d)', 'Crvene do plave površine · od retko plavljenih do skoro stalno pod vodom'),
    maps.active.svet && key('linear-gradient(90deg,#fe0,#f80,#d60a00)', 'Žuta do crvena polja · prijave ove vrste u svetu (GBIF)'),
  ].filter(Boolean)
  return rows.length ? '<div class="group extra-layers"><p class="scale-title">Dodatni slojevi na mapi</p><div class="keys">' + rows.join('') + '</div>' +
    (iba || zastita || vode ? '<p class="soft">' + [iba && 'Tačke', (zastita || vode) && 'površine'].filter(Boolean).join(' i ').replace(/^p/, 'P') +
      ' ne pokazuju gde je ptica viđena.</p>' +
      (on(OBS) && (iba || zastita) ? '<p class="soft">Kvadrat je širok oko ' + (FINE ? 7 : 27) + ' km. Ako dodiruje takvo područje, ptica nije nužno viđena u njemu.</p>' : '') : '') + '</div>' : ''
}
function gridLegend() {
  const rich = mode === RICH
  const total = fields().reduce((sum, [, n]) => sum + n, 0)
  const count = Object.values(aggregate().reports).reduce((sum, n) => sum + n, 0)
  const top = Math.max(0, ...Object.values(richness()))
  const relative = !rich && share
  const seen = both() && !rich ? Object.values(countsOf(id, 'inat')).reduce((sum, n) => sum + n, 0) : 0
  const merged = !rich && source !== 'inat' && GEO.spojeno?.includes(id)
  // Svaki izvor u svojoj koloni: naziv iznad, broj ispod.
  const stat = (name, n) => '<span><small>' + name + '</small> ' + records(n) + '</span>'
  const title = rich ? 'Do ' + fmt(top) + (few(top) ? ' vrste' : ' vrsta') + ' u jednom kvadratu'
    : relative ? 'Udeo u celoj Srbiji · ' + ratio(total, count) : total ? (both() ? stat('eBird', total) + (seen ? stat('iNaturalist', seen) : '') : records(total))
      : seen ? stat('iNaturalist', seen) : GEO.zasticeno?.includes(id) ? 'Zaštićeno u izvoru' : merged ? 'Spojeno sa srodnom vrstom' : 'Nema prijava u preseku'
  const metric = (value, label) => '<button data-metric="' + value + '" aria-pressed="' +
    ((value === 'share') === share) + '">' + label + '</button>'
  return '<div class="eyebrow">' + (rich ? 'Bogatstvo vrsta · ' : '<div>' + gridSource() + '</div><div>2000–2025 · ') + periodLabel() + (rich ? '' : '</div>') +
    '</div><h3 class="stats">' + title + '</h3>' +
    '<div class="group controls">' +
    (INAT_DATA ? '<div class="metrics sources" role="group" aria-label="Izvor prijava">' +
      [['oba', 'Zajedno'], ['ebird', 'eBird'], ['inat', 'iNaturalist']].map(([v, t]) =>
        '<button data-source="' + v + '" aria-pressed="' + (source === v) + '"' + (v === 'oba' && oneSource() ? ' disabled' : '') + '>' + t + '</button>').join('') + '</div>' : '') +
    (!rich && documented(id) ? '<div class="metrics">' + metric('count', 'Broj prijava') + metric('share', 'Udeo po polju') + '</div>' : '') +
    (INAT_DATA && oneSource() ? '<p class="soft">„Zajedno“ ovde ne važi, jer izvore ne sabiramo.</p>' : '') +
    '</div><div class="group scale">' +
    (rich ? '<p>Broj dokumentovanih profila sa prijavom po polju. Klikni polje za spisak.</p>' :
      (!total && !seen ? (GEO.zasticeno?.includes(id)
        ? '<p class="caution">Zaštićeno u izvoru · eBird za Srbiju ne deli prijave ove osetljive vrste.' + (INAT_DATA ? ' Zato ni iNaturalist prijave ovde ne prikazujemo.' : '') + ' To ne znači da vrsta nije viđena.</p>'
        : merged ? '' : '<p>Ovaj izbor nema prijava sa položajem. To ne dokazuje odsustvo vrste.</p>') : '') +
      (merged ? '<p class="caution">Spojeno sa srodnom vrstom · GBIF ne razdvaja eBird prijave istočne i zapadne sredozemne beloguze. To ne znači da vrsta nije viđena.</p>' : '') +
      '<p>' + (relative ? 'Koliki deo svih prijava ptica u polju čini izabrana vrsta. Na primer, 5% znači 5 od svakih 100 prijava. Zato se lakše porede polja sa mnogo i sa malo posmatrača.' +
        (GEO.zasticeno?.includes(id) || merged ? '' : (circles() ? ' Sivi krug' : ' Sivo polje') + ': ima prijava drugih ptica, a izabrane vrste nema.') : 'Koliko puta je izabrana vrsta prijavljena u polju. Gde ima više posmatrača, stiže i više prijava.') + '</p>' +
      (relative ? sample(count) : '')) +
    (rich ? classesHtml(RICH_CLASSES, ramps.rich) : reportClasses(relative ? SHARE_CLASSES : CLASSES, relative ? SHARE_COLORS : countRamp())) +
    (relative && circles() ? fewKeys() : '') +
    '<p>Jedno polje je kvadrat od oko ' + CELL_KM + '.</p>' +
    (overlay() && seen ? inatKey() : '') +
    (!rich && !relative ? '<p class="soft">Prazno polje ne dokazuje odsustvo.</p>' : '') +
    '<details class="how"><summary>Zašto su kvadrati toliki?</summary>' +
    '<p>Mreža je ista za sve ptice. Veličina kvadrata zato ne govori koliko ptica ima, niti koliki prostor koriste.</p>' +
    '<p>U manjim kvadratima često ima premalo prijava za poređenje. Ovako krupni ne otkrivaju ni tačno mesto nalaza, što je važno za osetljive vrste.</p>' +
    '<p>Zato se ne vidi gde je u kvadratu ptica viđena.' + (rich || !circles() ? ' Jedna prijava boji ceo kvadrat.' : '') +
    (!rich && (circles() || overlay()) ? ' Krug stoji u sredini kvadrata, a ne na mestu nalaza.' : '') + '</p></details>' +
    '</div>' +
    otherLayers() + extraLayers() +
    (FINE ? '<div class="group">' + monthStrip(rich ? richMonths() : monthTotals(id), rich ? n => fmt(n) + ' vrsta' : records, relative ? monthlyReports() : null) + '</div>' : '') +
    '<div class="group">' +
    '<label class="comparison"><input id="compare" type="checkbox"' + (compare ? ' checked' : '') + '> Uporedi sa prijavama svih ptica</label>' +
    (compare ? '<p>Levo · izabrani prikaz. Desno · prijave svih ptica po polju, za isti period.</p>' +
      reportClasses(COVER_CLASSES, ramps.cold) + '<label class="split">Pomeri granicu između karata <input id="split" type="range" min="5" max="95" value="' + split + '"></label>' : '') +
    '<p class="soft">Gde ljudi malo prijavljuju ptice, i prisutna vrsta može da izostane sa mape.</p>' +
    ((relative && !circles()) || compare ? '<p class="caution">' + (circles() ? 'Svetliji krug' : 'Tamna oznaka u uglu') + ' · premalo podataka (manje od ' + small + ' prijava svih ptica).</p>' : '') +
    '</div><div class="group notes">' +
    (both() ? '<p>' + (rich ? 'Vrsta se računa ako je beleži bar jedan izvor. Prijave svih ptica brojimo samo iz eBird-a.' :
      'Izvore ne sabiramo, jer ista osoba može da prijavi istu pticu u oba.') + '</p>' : '') +
    '<p>' + gridSource() + ' · RS i XK · 2000–2025 · oko ' + CELL_KM + '. Prijave ne mere broj ptica ni posmatrača i nisu procena populacije.</p>' +
    '</div>' +
    how('<p>Zbirni prikazi obuhvataju ' + included.length + ' dokumentovanih profila, uključujući istorijske i unete vrste. Vrste za proveru su izostavljene. Na poređenja utiču razlike u pokrivenosti i ponovljene prijave.</p>' +
      '<p>Proleće · mart – maj, leto · jun – jul, jesen · avgust – novembar, zima · decembar – februar. Sezone različito traju. Meseci sabiraju godine i ne pokazuju trend.</p>' +
      '<p>Stariji kalendar, grublja mreža i ovaj presek mogu se razlikovati zbog filtera, datuma upita i rubnih polja. CC0 i CC BY važe za zapise. Proveri zasebno licence skupova.</p>')
}
function national(st) {
  const status = st?.status || b.n[3]
  return documented(id) && status ? esc(status.replaceAll('¹', '')) : 'Status nije utvrđen u ovom prikazu'
}
function statusBody(st) {
  const ckMeaning = {
    NA2: 'Podivljala populacija', NA3: 'Mešovito poreklo', NA4: 'Nova gnezdarica',
    NA5: 'Povratak gnežđenja', NA6: 'Moguće gnežđenje', NA1a: 'Uneta vrsta',
    NA3a: 'Nerazdvojeno poreklo', NA4a: 'Nerazdvojene populacije',
    NA5a: 'Prvi nalaz u periodu procene', NA6a: 'Neredovna na seobi ili zimovanju',
  }
  const chip = (raw) => {
    const c = rlCode(raw)
    return RL[c] ? '<span class="rl" style="--rl:' + RL[c][1] + '"><b>' + esc(raw) + '</b> ' + (ckMeaning[raw] || RL[c][0]) + '</span>'
      : raw === '/' ? 'Nije razmatrano' : esc(raw || 'Nema podatka')
  }
  const explainCodes = (codes, meanings) => (codes || '').split(',').map(code => {
    const text = meanings?.[code.replace('?', '')]
    return text ? '<div>' + esc(code) + ' · ' + esc(text) + '</div>' : ''
  }).join('')
  const row = (title, value) => '<dt>' + title + '</dt><dd>' + value + '</dd>'
  const trend = (label, value, period) => value && period
    ? '<p>' + label + ' (' + esc(period) + ') · ' + esc(value) + '</p>' : ''
  const sk = profiles[id]?.skPage
  const different = st.sk_g?.split(',').includes('N') && st.ck_g === 'NA4'
  const skBreed = st.sk_g || '—'
  const pairs = st.parovi
  return '<div class="eyebrow">Status u Srbiji</div><h3>' + national(st) + '</h3>' +
    '<p>Sve ocene ovde važe za Srbiju' + (st.evropa ? ', osim redova Evropa i Svet' : st.svet ? ', osim reda Svet' : ', ne za ceo svet') + '. Ptica može kod nas da bude ugrožena, a u svetu brojna, i obrnuto. ' +
      link(st.svet_url || 'https://www.iucnredlist.org/search?query=' + encodeURIComponent(b.n[1]), 'Svetska ocena na Crvenoj listi IUCN') + '</p>' +
    (st.novost ? '<p>'+esc(st.novost.tekst)+' <a href="'+esc(st.novost.url)+'" target="_blank" rel="noopener">'+esc(st.novost.izvor)+'</a></p>' : '') +
    (different ? '<p class="caution">Razlika izvora · SK 2015 (' + esc(skBreed) + ') ne potvrđuje gnežđenje. CK 2018 ima oznaku NA4, koja obuhvata i moguće gnežđenje.</p>' : '') +
    (st.napomena_takson ? '<p class="caution">' + esc(st.napomena_takson) + '</p>' : '') +
    (['ck_g', 'ck_ng'].every((f) => populationCode(st, f)) ? '<div class="metrics" role="group" aria-label="Populacija na mapi">' +
      [['ck_g', 'Gnezdeća'], ['ck_ng', 'Van gnežđenja']].map(([v, t]) =>
        '<button data-population="' + v + '" aria-pressed="' + (shownPopulation(st) === v) + '">' + t + '</button>').join('') + '</div>' : '') +
    '<dl class="status">' +
    row('Ugroženost, ptice na gnežđenju', chip(st.ck_g)) + row('Ugroženost, van gnežđenja', chip(st.ck_ng)) +
    row('Kritički spisak 2015' + (sk ? ', str. ' + sk : ''), 'Prisutnost · ' + esc(st.sk || '—') +
      '<br>Gnežđenje · ' + esc(skBreed)) +
    (st.evropa ? row('Evropa, BirdLife 2015', chip(st.evropa)) : '') +
    (st.svet ? row('Svet, IUCN ' + esc(st.svet_god), chip(st.svet) + (st.svet_sira ? '<br>Zajedno sa srodnicima, kao ' + esc(st.svet_sira) : '')) : '') +
    '</dl>' +
    (st.sk || st.sk_g ? '<details class="how"><summary>Kodovi Kritičkog spiska (2015)</summary>' +
      explainCodes(st.sk, SPISAK.skOcc) + explainCodes(skBreed.split(' ')[0], SPISAK.skBreed) +
      '<p>Upitnik označava nesigurnost u izvoru.</p></details>' : '') +
    '<div class="pop">' +
    (pairs?.length === 2 && pairs.every(Number.isFinite)
      ? '<b>' + [...new Set(pairs)].map(fmt).join('–') + ' gnezdećih parova</b><p>Procena za Srbiju · ' +
        esc(st.period || 'period nepoznat') + (st.izvor_pop ? ' · ' + esc(st.izvor_pop) : '') + '</p>' +
        (st.novost ? '' : '<p>Noviju procenu za celu Srbiju nismo uneli. Današnja brojnost može biti drugačija.</p>')
      : '<p>Procena broja parova nije dostupna u ovom preseku. To ne znači nula parova.</p>') +
    (st.pop ? '<p>' + esc(st.pop) + '</p>' : '') +
    trend('Kratkoročni trend', st.trend, st.period_trenda) +
    trend('Dugoročni trend', st.trend_dugi, st.period_dugi) + '</div>' +
    (nationalCode(st) ? '<p>Boja na mapi je ocena ugroženosti za celu Srbiju. Ne pokazuje gde ptica živi.</p>' : '') +
    '<p>Ugroženost · ' +
    (STATUS_DATA?.ck ? link(STATUS_DATA.ck + (st.ck_strana ? '#page=' + st.ck_strana : ''), 'Crvena knjiga (2018)') : 'Crvena knjiga (2018)') +
    '. Prisutnost i gnežđenje · Kritički spisak, Šćiban i sar. (2015). Crtica znači da kod nije dostupan.</p>'
}
// Zašto vrsta nema prikaz seobe. Stanarice su iz Kritičkog spiska (opis-sk.csv).
function noMigration() {
  if (!documented(id)) return '<p>Vrste za proveru ne poredimo.</p>'
  if (GEO.prazno?.[id]?.m?.[0] === 'Ne važi za ovu vrstu')
    return '<p>Ova ptica je u Srbiji uglavnom stanarica, pa seobu ne prikazujemo.</p>'
  return '<p>Ovde prikazujemo regione u kojima se vrsta bar tri puta češće prijavljuje leti nego zimi, ili obrnuto. Za ovu vrstu nijedan region nema dovoljno prijava i toliku razliku.</p>' +
    '<p>To ne znači da se ptica ne seli.</p>'
}
// Jedan red koji ostaje i kad je legenda skupljena: šta znače boje na mapi.
// Tab stoji i kod ptice bez putanja: kartica tada kaže da podataka nema.
function noTracks() {
  if (hasTracks(id)) return '<h3>' + (loadingTracks ? 'Učitavanje…' : 'Praćenje trenutno nije dostupno') + '</h3>'
  return '<h3>Nema GPS podataka</h3><p>U javnim arhivama nismo našli praćenje ove vrste koje smemo da prikažemo. To ne znači da se ptica ne seli.</p>' +
    '<p>Sloj ostaje uključen. Linije se pojavljuju čim izabereš pticu koja ima podatke.</p>' +
    '<button class="open-layer" data-kind="prac">Pokaži ptice sa GPS podacima ›</button>'
}
function glance() {
  if (mode === RICH) return 'Tamnije polje: više vrsta.'
  if (mode === OBS && GEO.zasticeno?.includes(id)) return ''
  if (mode === OBS) return (circles() ? 'Veći krug: ' : 'Tamnije polje: ') + (share ? 'veći udeo ove vrste.' : 'više prijava, ne više ptica.')
  if (mode === FLY && hasFly(id))
    return '<div class="keys">' + key(flyColors.gnezdjenje, 'Maj – jul', 'round') + key(flyColors.zima, 'Decembar – februar', 'round') + '</div>'
  if (mode === TRACK && TRACKS[id]) return 'Svaka linija je jedna ptica.'
  if (mode === STOP && hasStop(id)) return 'Žuta tačka: mesto iz literature.'
  return ''
}
function legend() {
  let h = ''
  const st = (documented(id) && STATUS_DATA?.v?.[id]) || {}
  if (mode === OBS || mode === RICH) h = gridLegend()
  else if (mode === STAT) h = statusBody(st)
  else if (mode === NEST) {
    h = '<div class="eyebrow">Status u Srbiji</div><h3>' + national(st) +
      '</h3>' + (b.g.length ? '<p>Regionalni navodi · CK 2018, stanje do 2016.</p>' : '') +
      (b.g.length ? '<div class="keys">' + Object.entries(grades).map(([code, [label, color]]) =>
        key(color, label + ' · ' + b.g.filter(([, grade]) => grade === code).length)).join('') +
        '</div><p>Brojevi označavaju oblasti po oceni. Istorijski i mogući navodi ne potvrđuju sadašnje gnežđenje.</p>' :
        '<p><b>' + esc(GEO.prazno?.[id]?.g?.[1] || 'Podatak nedostaje') + '</b><br>' + esc(GEO.prazno?.[id]?.g?.[2] || '') + '</p>' +
        (wholeCountry(id) ? '<div class="keys">' + key('repeating-linear-gradient(-45deg,#dcebd9 0 3px,#4f8a5b 3px 6px)', 'Cela Srbija, bez podele na oblasti') + '</div><p>Šrafura ne pokazuje mesta gnezda.</p>' : '')) +
      (siteCount('g') ? '<p>Bele oznake · zasebni lokalni izvori.</p>' : '')
  } else if (mode === STOP && !hasStop(id)) {
    const [title, why] = GEO.prazno?.[id]?.m || ['Podatak nedostaje', '']
    h = '<div class="eyebrow">Mesta na seobi</div><h3>' + esc(title) + '</h3><p>' + esc(why) + '</p>'
  } else if (mode === STOP) {
    const n = siteCount('m')
    h =
      '<div class="eyebrow">Seobe · terenski nalazi u Srbiji</div><h3>' +
      (n ? n + (n === 1 ? ' mesto' : few(n) ? ' mesta' : ' mesta') : 'Nema lokaliteta u ovom preseku') +
      '</h3><p>Približni položaji mesta na kojima je vrsta prijavljena u istraživanjima seobe. Pojedinačni nalaz ne potvrđuje da se ptica tu odmarala.</p><p>Spisak nije potpun. Prikazana su samo mesta opisana u literaturi, a ne sva na kojima se vrsta zadržava.</p>' +
      how('<p>Svako mesto potiče iz objavljenog rada ili izveštaja (izvor je u kartici kad klikneš tačku).</p>') +
      '<div class="keys">' +
      key('#ffd166', 'Mesto iz literature', 'round') +
      '</div>'
  } else if (mode === FLY) {
    const rows = flyRows()
    h = '<div class="eyebrow">Seobe · GBIF 2000–2025</div><h3>' + (hasMigration(id) ? 'Gde se vrsta češće prijavljuje?' : 'Nema podataka za prikaz') + '</h3>' +
      (hasTracks(id) || hasStop(id) ? '<div class="metrics" role="group" aria-label="Izvor podataka o seobi">' +
        '<button data-flyall="1" aria-pressed="' + flyAll + '">Zajedno</button>' +
        (hasFly(id) ? '<button data-flyall="0" aria-pressed="' + !flyAll + '">Prijave GBIF</button>' : '') +
        (hasTracks(id) ? '<button data-view="prac">Praćene ptice</button>' : '') +
        (hasStop(id) ? '<button data-view="odm">Mesta u Srbiji</button>' : '') + '</div>' : '') +
      (flyAll ? '<p>' + ['Krugovi u boji su regioni iz prijava'].filter(() => hasFly(id))
        .concat(hasTracks(id) ? 'linije su praćene jedinke' : [], hasStop(id) ? 'žute tačke su mesta u Srbiji iz literature' : []).join(', ') +
        '. To su različiti dokazi. Nijedan ne potvrđuje drugi.</p>' : '') +
      (hasFly(id) ?
        '<p>Upoređujemo prijave svih populacija vrste u istom regionu tokom dva perioda. Razlike u prijavama ne dokazuju kretanje istih ptica iz Srbije ili ka Srbiji.</p>' +
        (SEOBE.meta.uglavnomStanarice?.includes(id) ? '<p class="caution">U Srbiji je ova vrsta uglavnom stanarica. Razlike ispod potiču od drugih populacija.</p>' : '') +
        (id === 'PS-0282' ? '<p class="caution">Da li naše laste zimuju u Indiji? Prijave u Južnoj Aziji mogu poticati od tamošnjih populacija. Vezu sa Srbijom možemo potvrditi praćenjem iste jedinke.</p>' : '') +
        (GEO.javno ? '<p><a href="podaci.html#seobe">Izvori i računanje udela ↗</a></p>' : '') +
        '<div class="keys">' + key(flyColors.gnezdjenje, 'Maj – jul', 'round') +
        key(flyColors.zima, 'Decembar – februar', 'round') + '</div>' +
        '<p>Prijave vrste na 10.000 prijava svih ptica u regionu</p>' +
        (rows.length ? rows.map(r => '<section class="fly-region"><b>' + key(flyColors[r.season], SEOBE.regions[r.region][0], 'round') + '</b>' + flyBody(r) + '</section>').join('') :
          '<p>Za ovaj period nema regiona sa dovoljno izraženom razlikom. Izaberi oba perioda.</p>') +
        how('<p>Izdvojeni su regioni van Balkana sa najmanje tri puta većim udelom u jednom periodu. Svaki period ima najmanje 50.000 prijava ptica, a jači najmanje 10 prijava vrste i više prijava nego slabiji. Bez tog uslova stanarice bi zimi izgledale češće samo zato što su selice otišle. Vrste koje su u Srbiji stanarice ne poredimo. Prikazujemo do pet regiona po periodu. Maj–jul se razlikuje od domaćeg leta, jun–jul.</p>') :
        !hasMigration(id) ? noMigration() :
        '<p>Za ovu vrstu nema izdvojenih regiona. Pogledaj podatke o pojedinačnim kretanjima ili mestima zabeleženim u literaturi.</p>')
  } else if (mode === TRACK && !trackData()) {
    h = '<div class="eyebrow">Praćene ptice</div>' + noTracks()
  } else if (mode === TRACK) {
    const t = trackData()
    const d = t.d
    const list = d.ptice.map((p, i) => [p, i])
    h =
      '<div class="eyebrow">Praćene ptice · ' + [...new Set(d.skupovi.map(trackArchive))].join(' · ') + '</div><h3>' +
      d.ptice.length + ' ' + (d.ptice.length === 1 ? 'praćena ptica' : few(d.ptice.length) ? 'praćene ptice' : 'praćenih ptica') + ' · ' + esc(b.n[0].toLowerCase()) + (d.ptice.some(p => p.uprosceno) ? ' · približno' : '') +
      '</h3>' + trackingGuide(trackSel < 0 ? d.ptice : [d.ptice[trackSel]]) +
      (trackSel !== -1 ? trackSummary(d.ptice[trackSel], d) : '<p class="origins">' + trackOrigins(d) + '</p>') +
      (trackSel === -1 ? trackingScope(d) : '') +
      '<p>Linije samo povezuju zabeležene položaje.</p>' +
      origins.map(([group, title]) => {
        const all = list.filter(([p]) => originOf(p)[0] === group)
        const shown = all.filter(([, i]) => i < trackShown)
        return shown.length ? '<div class="track-group"><b>' + title + ' · ' + all.length + '</b><div class="keys tracks">' + shown
        .map(([p, i]) => '<button data-track="' + i + '" aria-pressed="' + (trackSel === i) + '"><i class="arc" style="background:' + trackColor(i) + '"></i><span translate="no">' + esc(p.ime) + '</span></button>')
        .join('') + '</div></div>' : ''
      }).join('') +
      '<div class="keys tracks">' +
      (d.ptice.length > trackShown ? '<button data-more="1">još ' + (d.ptice.length - trackShown) + '…</button>' : '') +
      '</div>' +
      (trackSel !== -1 && d.ptice[trackSel].sudbina ? '<p class="fate">' + esc(d.ptice[trackSel].sudbina) + '</p>' : '') +
      '<details class="src"><summary>Izvori · ' + d.skupovi.length + (few(d.skupovi.length) ? ' studije' : ' studija') + ', ' + (d.skupovi.every(s => trackArchive(s) === 'GBIF') ? 'GBIF' : 'Movebank Data Repository') + '</summary>' +
      d.skupovi.map((s) => '<p><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.izvor) + '</a> (' + esc(s.licenca) + ')</p>').join('') +
      '</details>'
  }
  if (!gridOpen()) h += otherLayers() + extraLayers()
  if (mode === RICH ? richOff : mode !== STAT && !shown.has(mode))
    h = '<p class="caution layer-off">Ovaj sloj je isključen. <button class="open-layer" data-view="' + mode + '">Uključi ga</button></p>' + h
  const el = $('legend')
  const lkey = mode + '/' + id
  if (!documented(id) && mode !== RICH)
    h = '<strong class="caution">Vrsta za proveru · van zbirnih prikaza. ' + esc(profiles[id]?.decision || 'Potrebna provera.') + '</strong>' + h
  if (legend.key !== lkey) el.scrollTop = 0
  el.innerHTML = '<button class="fold" aria-expanded="' + !legendFolded + '" aria-label="' +
    (legendFolded ? 'Otvori legendu' : 'Skupi legendu') + '">' + (legendFolded ? '▾' : '▴') + '</button>' + h.replace('</h3>', '</h3><div class="glance">' + glance() + '</div>')
  el.classList.toggle('folded', legendFolded)
  if (lkey !== legend.key) {
    el.classList.remove('enter')
    void el.offsetWidth
    el.classList.add('enter')
    el.classList.add('grow')
  } else el.classList.remove('grow')
  legend.key = lkey
  placeLegend()
}
// Legenda je nastavak panela izabrane ptice (gore levo), jer objašnjava prikaz te ptice; može da se skupi.
const compact = matchMedia('(max-height: 550px)')
let legendFolded = innerWidth <= 760 || compact.matches
try {
  const pref = localStorage.getItem('globus-legenda-skupljena')
  // Na telefonu otvorena legenda pokriva mapu, pa zapamćeni izbor važi samo na širem ekranu.
  if (pref !== null && !compact.matches && innerWidth > 760) legendFolded = pref === '1'
} catch {}
// U pejzažu telefon može preći prag širine dok je visina već ispod 550 px.
function foldOnEntry(e) {
  if (e.matches && !legendFolded) {
    legendFolded = true
    legend()
  }
}
compact.addEventListener('change', foldOnEntry)
matchMedia('(max-width: 760px) and (max-height: 550px)').addEventListener('change', foldOnEntry)
document.querySelector('.skip').onclick = (e) => {
  e.preventDefault()
  if (legendFolded) $('legend').querySelector('.fold').click()
  $('legend').focus()
}
function placeLegend() {
  document.body.classList.toggle('collapsed', legendFolded)
  const r = $('bird').getBoundingClientRect()
  document.body.style.setProperty('--bird-bottom', r.bottom + 'px')
  $('legend').style.top = innerWidth <= 760 ? '' : r.bottom + 'px'
  const timeline = $('timeline').getBoundingClientRect()
  const bottom = timeline.width && timeline.left < r.right + 12 ? timeline.top - 8 : innerHeight - 44
  $('legend').style.maxHeight = innerWidth <= 760 ? '' : Math.max(48, bottom - r.bottom) + 'px'
  document.body.style.setProperty('--timeline-space', timeline.width ? innerHeight - timeline.top + 8 + 'px' : innerWidth <= 760 ? '146px' : '44px')
}
addEventListener('resize', placeLegend)
const layoutObserver = new ResizeObserver(placeLegend)
layoutObserver.observe($('bird'))
layoutObserver.observe($('timeline'))
$('legend').addEventListener('click', (e) => {
  if (!e.target.closest('.fold')) return
  legendFolded = !legendFolded
  try {
    localStorage.setItem('globus-legenda-skupljena', legendFolded ? '1' : '0')
  } catch {}
  legend()
  elFocus('legend', '.fold')
})
function elFocus(container, selector) {
  $(container).querySelector(selector)?.focus()
}
$('legend').oninput = (e) => {
  if (e.target.id === 'compare') {
    compare = e.target.checked
    draw()
    elFocus('legend', '#compare')
  } else if (e.target.id === 'split') {
    split = +e.target.value
    scene.splitPosition = split / 100
    document.body.style.setProperty('--split', split + '%')
  }
}
$('legend').onfocusin = (e) => {
  if (e.target.matches('[data-month]')) $('legend').querySelector('output').textContent = e.target.title
}
// ---------------------------------------------------------------- adresa
// Sezona, sloj, izvor i boja stoje u adresi iza oznake vrste. Iste reči čita i 2D mapa (atlas.js, query).
const SEASON_WORDS = ['prolece', 'leto', 'jesen', 'zima']
const LAYER_WORDS = { [NEST]: 'gnezdjenje', [STOP]: 'mesta', [FLY]: 'seobe', [TRACK]: 'pracene', [STAT]: 'status' }
function query() {
  const q = new URLSearchParams()
  const s = month >= 0 ? SEASON_MONTHS.findIndex((ms) => ms.includes(month)) : season
  if (LAYER_WORDS[mode]) q.set('sloj', LAYER_WORDS[mode])
  if (s >= 0) q.set('sezona', SEASON_WORDS[s])
  if (INAT_DATA && !both() && !bothLater) q.set('izvor', source)
  if (share) q.set('boja', 'udeo')
  return q.size ? '?' + q : ''
}
// Vraća sloj koji treba otvoriti.
function readQuery(text) {
  const q = new URLSearchParams(text)
  season = SEASON_WORDS.indexOf(q.get('sezona'))
  month = -1
  if (INAT_DATA) source = ['ebird', 'inat'].includes(q.get('izvor')) ? q.get('izvor') : 'oba'
  bothLater = false
  share = q.get('boja') === 'udeo' && documented(id)
  return Object.keys(LAYER_WORDS).find((l) => LAYER_WORDS[l] === q.get('sloj')) || OBS
}
function address() {
  settleSource()
  const hash = '#' + (mode === RICH ? RICH : id) + query()
  if (location.hash !== hash) history.replaceState(null, '', hash)
  for (const a of [$('map-link'), $('brza')]) if (a) a.href = 'Atlas.html#' + id + query()
}
// ---------------------------------------------------------------- kontrole
function tabs() {
  const focus = document.activeElement
  const container = focus.closest('#tabs,#seasons')?.id
  // Tabovi su isti za svaku pticu, da se ne pomeraju. Bez podataka kartica kaže zašto ih nema.
  const none = 'Nema podataka za ovu pticu. Klikni za razlog'
  const list = [
    [OBS, 'Gde je viđena', 'Prijave posmatrača u Srbiji (' + gridSource() + ' 2000–2025)'],
    [NEST, 'Gnežđenje', 'Oblasti gnežđenja (Crvena knjiga) ili cela Srbija (Kritički spisak)'],
    [STOP, 'Mesta na seobi', hasStop(id) ? 'Mesta u Srbiji opisana u literaturi. Spisak nije potpun' : none, !hasStop(id)],
    [FLY, 'Seobe', hasMigration(id) ? 'Sezonske razlike u prijavama i dostupni podaci o kretanju' : none, !hasMigration(id)],
    [TRACK, 'Praćene ptice', hasTracks(id) ? 'Pojedinačne ptice · Movebank' : none, !hasTracks(id)],
    [STAT, 'Status', 'Izvori, brojnost i periodi trendova'],
  ]
  const rich = mode === RICH
  document.body.classList.toggle('rich-mode',rich)
  address()
  $('rich-view').setAttribute('aria-pressed',String(rich))
  $('rich-view').textContent=rich ? '← Prikaz vrste' : 'Bogatstvo vrsta ↗'
  $('all-heading').hidden=!rich
  $('bird').setAttribute('aria-label',rich ? 'Pregled svih vrsta' : 'Izabrana ptica')
  $('tabs').hidden=rich
  document.title=(rich ? 'Bogatstvo vrsta' : b.n[0])+' · 3D atlas ptica Srbije'
  document.body.classList.toggle('tracking', mode === TRACK && !!TRACKS[id])
  $('tabs').innerHTML = list
    .map(([v, t, tip, empty]) => '<button' + (empty ? ' class="empty"' : '') + ' value="' + v + '" title="' + tip + (others().includes(v) ? ' · uključeno na mapi' : '') + '" aria-pressed="' + (mode === v) + '">' + t + '</button>')
    .join('')
  const playBtn = (label) =>
    '<button class="play" value="go" aria-label="' + (timer ? 'Pauziraj' : label) + '">' + (timer ? 'Ⅱ' : '▶') + '</button>'
  $('seasons').innerHTML =
    (mode === OBS || mode === RICH) && month >= 0
      ? '<button value="m-1">← Sezone</button><input class="month-range" type="range" min="0" max="11" step="1" value="' +
        month +
        '" aria-label="Mesec" aria-valuetext="' + monthNames[month] + '" /><span class="month-name">' +
        monthNames[month] +
        '</span>' +
        playBtn('Pusti smenu meseci')
      : mode === OBS || mode === RICH
      ? [[-1, 'Cela godina'], ...seasons.map((s, i) => [i, s])]
          .map(([v, t]) => '<button value="' + v + '" aria-pressed="' + (season === v) + '">' + t + '</button>')
          .join('') +
        (FINE ? '<button value="m0" title="Klizač po mesecima">Po mesecima</button>' : '') +
        playBtn('Pusti smenu godišnjih doba')
      : mode === FLY && hasFly(id)
        ? [['sve','Oba perioda'],['gnezdjenje','Maj – jul'],['zima','Dec – feb']].map(([v,label]) =>
          '<button value="'+v+'" aria-pressed="'+(flyPeriod===v)+'">'+label+'</button>').join('')
      : mode === TRACK
        ? trackSel === -1
          ? ''
          : '<button value="t-1">← Sve ptice</button>'
        : ''
  if (container !== 'tabs')
    $('tabs').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  if (container) {
    const target = $(container).querySelector('[value="' + focus.value + '"]') ||
      $(container).querySelector('input, [aria-pressed=true]')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}
function stop() {
  clearInterval(timer)
  timer = null
  trackPlaying = false
}
let selection = 0
$('rich-view').onclick=()=>{
  openBrowser(false)
  setMode(mode===RICH ? OBS : RICH)
}
async function setMode(m) {
  const ticket = ++selection
  if (m === TRACK && hasTracks(id) && !TRACKS[id]) {
    stop()
    $('tabs').querySelector('[value="prac"]').textContent = 'Učitavanje…'
    await loadTracks()
    if (ticket !== selection) {
      tabs()
      return
    }
    if (!TRACKS[id]) {
      tabs()
      $('legend').insertAdjacentHTML('afterbegin', '<p class="caution">Praćenje nije dostupno za ovaj profil.</p>')
      return
    }
  }
  const before = mode
  stop()
  endTogether()
  richOff = false
  // Seobe i praćene ptice traže ceo svet, a na telefonu otvorena legenda pokriva Afriku.
  if ((m === FLY || m === TRACK) && m !== before && innerWidth <= 760) legendFolded = true
  // Kad je na mapi više slojeva, izbor otvara još jedan i ostavlja ostale. Inače zamenjuje jedini.
  if (m !== STAT && m !== RICH) shown = shown.size > 1 ? shown.add(m) : new Set([m])
  mode = m
  if (m === FLY && m !== before) flyPeriod = 'sve'
  resetTracks()
  tabs()
  draw()
  timeline()
  if ([FLY, TRACK].includes(m) || [FLY, TRACK].includes(before)) frame()
  else if (m === STAT) frameSerbia()
}
async function showTogether(together) {
  const ticket = ++selection
  if (together && hasTracks(id) && !TRACKS[id]) await loadTracks()
  if (ticket !== selection) return
  endTogether()
  if (together) {
    flyAll = true
    flyAdded = [TRACK, STOP].filter((l) => !shown.has(l) && layerHas[l](id))
    for (const l of flyAdded) shown.add(l)
  }
  resetTracks()
  tabs()
  draw()
  elFocus('legend', '[data-flyall="' + (together ? 1 : 0) + '"]')
}
function endTogether() {
  for (const l of flyAdded) shown.delete(l)
  flyAdded = []
  flyAll = false
}
function resetTracks() {
  trackSel = -1
  trackDay = Infinity
  trackShown = 30
}
// Prekidač u spisku slojeva.
async function toggleLayer(l, value) {
  const ticket = ++selection
  if (value && l === TRACK && !TRACKS[id]) await loadTracks()
  if (ticket !== selection) return
  // „Zajedno“ postaje običan izbor slojeva čim ga posetilac menja ručno.
  flyAll = false
  flyAdded = []
  if (mode === RICH) richOff = !value
  else if (!value) {
    shown.delete(l)
    if (l === mode) {
      stop()
      mode = visible()[0] || mode
    }
  } else if (l !== TRACK || TRACKS[id]) {
    if (mode === STAT) shown = new Set()
    if (!visible().length || !on(mode)) mode = l
    shown.add(l)
  }
  if (l === TRACK) resetTracks()
  tabs()
  draw()
  timeline()
  if (value && mode !== RICH && on(l)) {
    if (l === FLY) frameWorld()
    if (l === TRACK) frameTracks()
  }
}
$('tabs').onclick = (e) => {
  const v = e.target.closest('button')?.value
  if (v) setMode(v)
}
$('seasons').onclick = (e) => {
  const v = e.target.closest('button')?.value
  if (!v) return
  if (mode === FLY) {
    flyPeriod = v
    tabs()
    return draw()
  }
  if (mode === TRACK) {
    stop()
    trackSel = +v.slice(1)
    trackDay = Infinity
    tabs()
    draw()
    timeline()
    return frameTracks()
  }
  if (v === 'go') {
    if (timer) {
      stop()
      return tabs()
    }
    timer = setInterval(
      () => {
        if (month >= 0) month = (month + 1) % 12
        else season = season >= 3 ? 0 : season + 1
        tabs()
        draw()
      },
      month >= 0 ? 1700 : 2600,
    )
    return tabs()
  }
  stop()
  if (v[0] === 'm') month = v === 'm0' ? new Date().getMonth() : -1
  else season = +v
  tabs()
  draw()
}
$('seasons').oninput = (e) => {
  if (!e.target.classList.contains('month-range')) return
  stop()
  month = +e.target.value
  e.target.setAttribute('aria-valuetext', monthNames[month])
  e.target.parentNode.querySelector('.play').setAttribute('aria-label', 'Pusti smenu meseci')
  e.target.parentNode.querySelector('.month-name').textContent = monthNames[month]
  e.target.parentNode.querySelector('.play').textContent = '▶'
  draw()
}
// Iz kartice „Bogatstvo vrsta“: klik na vrstu otvara njenu mapu prijava za isti period.
$('card').addEventListener('click', (e) => {
  const k = e.target.closest('[data-pick]')?.dataset.pick
  if (!k) return
  openObs()
  choose(k)
})
$('legend').addEventListener('click', (e) => {
  const picked = e.target.closest('[data-source]')?.dataset.source
  if (picked) {
    ;[source, bothLater] = [picked, false]
    tabs()
    draw()
    return elFocus('legend', '[data-source="' + picked + '"]')
  }
  const metric = e.target.closest('[data-metric]')?.dataset.metric
  if (metric) {
    share = metric === 'share'
    address()
    draw()
    return elFocus('legend', '[data-metric="' + metric + '"]')
  }
  const m = e.target.closest('[data-month]')?.dataset.month
  if (m == null) return
  stop()
  month = month === +m ? -1 : +m
  tabs()
  draw()
  elFocus('legend', '[data-month="' + m + '"]')
})
$('legend').onclick = (e) => {
  const together = e.target.closest('[data-flyall]')?.dataset.flyall
  if (together) return showTogether(together === '1')
  const pop = e.target.closest('[data-population]')?.dataset.population
  if (pop) {
    population = pop
    draw()
    return elFocus('legend', '[data-population="' + pop + '"]')
  }
  if (e.target.closest('[data-single]')) {
    shown = new Set([mode])
    tabs()
    draw()
    timeline()
    $('legend').focus({ preventScroll: true })
    return
  }
  const view = e.target.closest('[data-view]')?.dataset.view
  if (view) return setMode(view)
  const kind = e.target.closest('[data-kind]')?.dataset.kind
  if (kind) {
    filt.kind = kind
    e.stopPropagation()
    return openBrowser(true)
  }
  if (e.target.closest('[data-more]')) {
    trackShown = Infinity
    return legend()
  }
  const tr = e.target.closest('[data-track]')?.dataset.track
  if (tr != null) {
    trackSel = trackSel === +tr ? -1 : +tr
    trackDay = Infinity
    tabs()
    draw()
    timeline()
    elFocus('legend', '[data-track="' + tr + '"]')
    return frameTracks()
  }
}

// ------------------------------------------------------------- izbor ptice
const GROUPS = typeof SPISAK === 'undefined' ? [['sve', 'Sve ptice', '']] : SPISAK.groups
const groupIndex = (k) => (typeof SPISAK === 'undefined' ? 0 : (SPISAK.birds[k] ?? GROUPS.length - 1))
const names = Object.keys(GEO.birds).sort(
  (a, z) => groupIndex(a) - groupIndex(z) || GEO.birds[a].n[0].localeCompare(GEO.birds[z].n[0], 'sr-Latn'),
)
const KINDS = [
  ['obs', 'Prijave', 'k-obs', hasObs],
  ['gn', 'Gnežđenje', 'k-gn', hasNest],
  ['seobe', 'Seobe', 'k-fly', hasMigration],
  ['prac', 'Praćene ptice', 'k-gps', hasTracks],
]
const filt = { group: -1, kind: null }
$('working').checked = !documented(id)
const eligible = (k) => $('working').checked || documented(k)
const matchesKind = (k) => eligible(k) && (!filt.kind || KINDS.find((x) => x[0] === filt.kind)[3](k))
const inFilter = (k) => matchesKind(k) && (filt.group < 0 || groupIndex(k) === filt.group)
function sequence() {
  const seq = names.filter(inFilter)
  return seq.includes(id) ? seq : names.filter((k) => eligible(k) && groupIndex(k) === groupIndex(id))
}
let thumbnails = true
function photoFor(k) {
  const cover = SPISAK.naslovne?.[k]
  if (cover?.putanja) return cover
  const [autor, licenca, izvor, uslovi] = SPISAK.foto?.[k] || []
  return {
    putanja: 'fotografije/' + k + '.jpg',
    minijatura: thumbnails ? 'minijature/' + k + '.webp' : '',
    autor, licenca, izvor, uslovi,
  }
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
  const k = img.dataset.bird
  const photo = photoFor(k)
  if (img.getAttribute('src') === photo.putanja) return
  if (img === $('pic') && !SPISAK.naslovne?.[k]?.putanja) thumbnails = false
  img.src = photo.putanja
}, true)
function showBird() {
  $('open-profile').href = 'Ptice-Srbije.html#' + id
  $('pic').dataset.bird = id
  const photo = photoFor(id)
  $('pic').src = photo.minijatura || photo.putanja
  $('photo').title = 'Uvećaj fotografiju · ' + photoTitle(photo)
  $('name').textContent = b.n[0]
  $('latin').textContent = (documented(id) ? '' : 'Za proveru · ') + b.n[1]
  const seq = sequence()
  $('where').innerHTML = '<span>' + esc(GROUPS[groupIndex(id)][1]) + '</span> <b>' + (seq.indexOf(id) + 1) + '/' + seq.length + '</b>'
  document.title = b.n[0] + ' · 3D atlas ptica Srbije'
}
// Povratak sa Bogatstva vrsta na prijave jedne ptice.
function openObs() {
  mode = OBS
  shown.add(OBS)
}
function choose(k) {
  selection++
  if (mode === RICH) openObs()
  if (!documented(k)) {
    share = false
    $('working').checked = true
  }
  id = k
  b = GEO.birds[k]
  if (mode === FLY) flyPeriod = 'sve'
  endTogether()
  resetTracks()
  // Uključeni slojevi i otvoreni tab ostaju za sledeću pticu. Ako ona nema podatke, kartica to kaže.
  if (shown.has(TRACK) && hasTracks(k) && !TRACKS[k])
    loadTracks().then(() => {
      if (id !== k) return
      tabs()
      draw()
      timeline()
      if (mode === TRACK) frame()
    })
  stop()
  showBird()
  tabs()
  draw()
  timeline()
  if (mode === FLY || mode === TRACK) frame()
  for (const el of [$('pick')]) {
    el.classList.remove('enter')
    void el.offsetWidth
    el.classList.add('enter')
  }
}
function step(d) {
  const seq = sequence()
  choose(seq[(seq.indexOf(id) + d + seq.length) % seq.length])
}
$('prev').onclick = () => step(-1)
$('next').onclick = () => step(1)
function fillList() {
  const q = plain($('search').value.trim())
  const found = names.filter(
    (k) => matchesKind(k) && (!q || plain(k + ' ' + GEO.birds[k].n.slice(0, 2).join(' ')).includes(q)),
  )
  $('group').innerHTML = [-1, ...GROUPS.keys()]
    .filter((g) => g < 0 || names.some((k) => groupIndex(k) === g))
    .map(
      (g) =>
        '<option value="' + g + '"' + (filt.group === g ? ' selected' : '') + '>' + esc(g < 0 ? 'Sve grupe' : GROUPS[g][1]) + ' (' + found.filter((k) => g < 0 || groupIndex(k) === g).length + ')</option>',
    )
    .join('')
  $('kinds').innerHTML =
    '<span>Ima na mapi:</span>' +
    KINDS.map(([v, t, c]) => '<button value="' + v + '" aria-pressed="' + (filt.kind === v) + '"><i class="' + c + '"></i>' + t + '</button>').join('')
  const shown = found.filter((k) => filt.group < 0 || groupIndex(k) === filt.group)
  let last = -1,
    h = ''
  for (const k of shown) {
    const g = groupIndex(k),
      r = GEO.birds[k]
    if (g !== last) h += '<h5>' + esc(GROUPS[g][1]) + '</h5>'
    last = g
    h +=
      '<button role="option" value="' + k + '" aria-selected="' + (k === id) + '">' + listPhoto(k) + '<span class="nm">' +
      esc(r.n[0]) + (documented(k) ? '' : ' · za proveru') + '<i>' + esc(r.n[1]) + '</i></span><span class="dots">' +
      (hasObs(k) ? '<i class="k-obs" title="Prijave"></i>' : '') +
      (hasNest(k) ? '<i class="k-gn" title="Gnežđenje"></i>' : '') +
      (hasMigration(k) ? '<i class="k-fly" title="Seobe"></i>' : '') +
      (hasTracks(k) ? '<i class="k-gps" title="Praćene ptice"></i>' : '') +
      '</span></button>'
  }
  $('list').innerHTML = h || '<p>Nema ptice za ovu pretragu.</p>'
  watchListPhotos()
}
function openBrowser(open) {
  placeLegend()
  document.body.classList.toggle('choosing',open)
  $('browser').hidden = !open
  $('pick').setAttribute('aria-expanded', String(open))
  if (open) {
    compass(false)
    fillList()
    const cur = $('list').querySelector('[aria-selected="true"]')
    $('list').scrollTop = cur ? cur.offsetTop - $('list').offsetTop - 60 : 0
    if (matchMedia('(min-width: 761px)').matches) $('search').focus()
  } else {
    $('search').value = ''
    if ($('browser').contains(document.activeElement)) $('pick').focus()
  }
}
$('pick').onclick = () => openBrowser($('browser').hidden)
$('close-list').onclick = () => openBrowser(false)
// Uvećana fotografija sa autorom i licencom.
function openPhoto(open) {
  $('lightbox').hidden = !open
  for (const node of document.body.children) {
    if (node !== $('lightbox') && node.tagName !== 'SCRIPT') node.inert = open
  }
  if (!open) return $('photo').focus()
  if (timer || trackPlaying) {
    stop()
    tabs()
    timeline()
  }
  const photo = photoFor(id)
  $('bigpic').src = photo.putanja
  $('bigpic').alt = b.n[0]
  $('bigname').textContent = b.n[0]
  $('biglatin').textContent = b.n[1]
  const credits = photoCredits(photo)
  $('bigcredit').innerHTML = credits ? 'Foto · ' + credits + ' · Prikaz prilagođen veličini ekrana.' : ''
  $('lbclose').focus()
}
$('photo').onclick = () => openPhoto(true)
$('lightbox').onclick = (e) => {
  if (e.target.closest('a')) return
  openPhoto(false)
}
document.addEventListener('keydown', (e) => {
  if ($('lightbox').hidden) return
  e.stopImmediatePropagation()
  if (e.key === 'Escape') openPhoto(false)
  if (e.key === 'Tab') {
    e.preventDefault()
    const items = [...$('lightbox').querySelectorAll('a[href],button')]
    const index = items.indexOf(document.activeElement)
    items[(index + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus()
  }
}, true)
$('search').oninput = () => fillList()
$('working').onchange = () => {
  if (!eligible(id)) {
    if (!names.some(inFilter)) Object.assign(filt, { group: -1, kind: null })
    choose(names.find(inFilter))
  }
  showBird()
  fillList()
}
$('search').onkeydown = (e) => {
  if (e.key === 'Enter') $('list').querySelector('[role=option]')?.click()
}
$('group').onchange = (e) => {
  filt.group = +e.target.value
  fillList()
  showBird()
}
$('kinds').onclick = (e) => {
  const v = e.target.closest('button')?.value
  if (!v) return
  filt.kind = filt.kind === v ? null : v
  fillList()
  showBird()
}
$('list').onclick = (e) => {
  const k = e.target.closest('[role=option]')?.value
  if (!k) return
  openBrowser(false)
  if (mode === RICH) openObs()
  choose(k)
  if (filt.kind === 'prac' && mode !== TRACK) setMode(TRACK)
  if (filt.kind === 'seobe' && mode !== FLY) setMode(FLY)
}
function compass(open) {
  $('compass').setAttribute('aria-expanded', String(open))
  $('nav').classList.toggle('open', open)
}
$('compass').onclick = () => compass(!$('nav').classList.contains('open'))
$('close-layers').onclick=closeLayers
function closeLayers(){
  $('panel').hidden=true
  $('layers').setAttribute('aria-expanded','false')
  $('layers').focus({preventScroll:true})
}
$('layers').onclick = (e) => {
  e.stopPropagation()
  if (!$('browser').hidden) openBrowser(false)
  const open = $('panel').hidden
  $('panel').hidden = !open
  $('layers').setAttribute('aria-expanded', String(open))
  if(open) $('close-layers').focus({preventScroll:true})
  compass(false)
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('#nav,#compass')) compass(false)
  // Panel ostaje otvoren dok se menja ptica ili tab. Zatvara ga klik na mapu, × ili Escape.
  if (!$('panel').hidden && e.target.closest('#globe')) {
    $('panel').hidden = true
    $('layers').setAttribute('aria-expanded', 'false')
  }
  // Dugmad filtera se ponovo iscrtaju pri kliku, pa njihov stari element više nije u stranici: to nije klik van spiska.
  if (!$('browser').hidden && e.target.isConnected && !e.target.closest('#browser,#pick')) openBrowser(false)
})
scene.morphComplete.addEventListener(() => {
  const flat = scene.mode === Cesium.SceneMode.SCENE2D
  $('dim').textContent = flat ? '3D' : '2D'
  $('dim').setAttribute('aria-label', 'Prebaci u ' + $('dim').textContent)
  $('nav').classList.toggle('flat', flat)
  $('hint').textContent = flat ? 'Levi taster pomera · točkić zumira' : 'Levi taster pomera · točkić zumira · Ctrl + levi taster ili srednji taster naginje'
  requestAnimationFrame(() => {
    frame()
    $('dim').disabled = false
  })
})
$('dim').onclick = () => {
  const to2d = scene.mode !== Cesium.SceneMode.SCENE2D
  clearTimeout(initialFlight)
  camera.cancelFlight()
  navAnim++
  $('dim').disabled = true
  if (to2d) scene.morphTo2D(motion() ? 1.2 : 0)
  else scene.morphTo3D(motion() ? 1.2 : 0)
}
$('homebtn').onclick = frame

// ------------------------------------------- kompas, pomeranje i nagib (i bez srednjeg tastera)
// Sve se okreće oko tačke na sredini ekrana, pa ono što gledaš ostaje u centru.
const D = Cesium.Math.toRadians
function viewCenter() {
  const c = new Cesium.Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2)
  const p = camera.pickEllipsoid(c)
  if (p) return p
  const g = camera.positionCartographic
  return Cesium.Cartesian3.fromRadians(g.longitude, g.latitude, 0)
}
function orbitTo(center, heading, pitch, range) {
  camera.lookAt(center, new Cesium.HeadingPitchRange(heading, pitch, range))
  camera.lookAtTransform(Cesium.Matrix4.IDENTITY)
}
let navAnim = 0
function turnTo(heading, pitch, ms = 700) {
  if (scene.mode === Cesium.SceneMode.SCENE2D) return
  const center = viewCenter(),
    range = Cesium.Cartesian3.distance(camera.position, center)
  const h0 = camera.heading,
    p0 = camera.pitch
  let dh = (heading ?? h0) - h0
  dh = Math.atan2(Math.sin(dh), Math.cos(dh)) // kraći put
  const p1 = Math.max(D(-90), Math.min(D(-15), pitch ?? p0))
  const id = ++navAnim,
    t0 = performance.now(),
    dur = motion() ? ms : 0
  const tick = () => {
    if (id !== navAnim) return
    const f = dur ? Math.min(1, (performance.now() - t0) / dur) : 1,
      e = f < 0.5 ? 4 * f ** 3 : 1 - (-2 * f + 2) ** 3 / 2
    orbitTo(center, h0 + dh * e, p0 + (p1 - p0) * e, range)
    if (f < 1) requestAnimationFrame(tick)
  }
  tick()
}
// Pomeranje: centar se pomera po zemlji u pravcu strelice (u odnosu na ekran), visina ostaje ista.
function panBy(screenAngle, frac = 0.25) {
  if (scene.mode === Cesium.SceneMode.SCENE2D) {
    const a = D(screenAngle),
      d = camera.positionCartographic.height * frac
    camera.moveUp(Math.cos(a) * d)
    camera.moveRight(Math.sin(a) * d)
    return
  }
  const center = viewCenter(),
    range = Cesium.Cartesian3.distance(camera.position, center)
  const c = Cesium.Cartographic.fromCartesian(center),
    b = camera.heading + D(screenAngle),
    dist = (camera.positionCartographic.height * frac) / 6371000
  const lat = Math.asin(Math.sin(c.latitude) * Math.cos(dist) + Math.cos(c.latitude) * Math.sin(dist) * Math.cos(b))
  const lon = c.longitude + Math.atan2(Math.sin(b) * Math.sin(dist) * Math.cos(c.latitude), Math.cos(dist) - Math.sin(c.latitude) * Math.sin(lat))
  orbitTo(Cesium.Cartesian3.fromRadians(lon, lat, 0), camera.heading, camera.pitch, range)
}
// Držanje strelice ili dugmeta za okretanje ponavlja pokret glatko, dok se ne pusti.
function hold(btn, step) {
  let raf = 0
  const go = (e) => {
    e.preventDefault()
    navAnim++
    btn.setPointerCapture?.(e.pointerId)
    const t0 = performance.now()
    let last = t0
    const loop = (now) => {
      step(Math.min(50, now - last) / 16.7, now - t0)
      last = now
      raf = requestAnimationFrame(loop)
    }
    step(1, 0)
    raf = requestAnimationFrame(loop)
  }
  const end = () => cancelAnimationFrame(raf)
  btn.addEventListener('click', (e) => { if (!e.detail) step(10, 0) })
  btn.addEventListener('pointerdown', go)
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, end)
}
document.querySelectorAll('#nav [data-pan]').forEach((b) => hold(b, (k) => panBy(+b.dataset.pan, 0.012 * k)))
document.querySelectorAll('#nav [data-spin]').forEach((b) =>
  hold(b, (k) => scene.mode !== Cesium.SceneMode.SCENE2D && orbitTo(viewCenter(), camera.heading + D(1.2) * k * +b.dataset.spin, camera.pitch, Cesium.Cartesian3.distance(camera.position, viewCenter()))),
)
// Kompas: klik vraća sever gore, prevlačenje u krug okreće mapu.
{
  const n = $('north')
  let drag = null
  n.addEventListener('pointerdown', (e) => {
    const r = n.getBoundingClientRect()
    drag = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, a: null, moved: false }
    n.setPointerCapture(e.pointerId)
  })
  n.addEventListener('pointermove', (e) => {
    if (!drag || scene.mode === Cesium.SceneMode.SCENE2D) return
    const a = Math.atan2(e.clientX - drag.cx, drag.cy - e.clientY)
    if (drag.a != null) {
      let d = a - drag.a
      d = Math.atan2(Math.sin(d), Math.cos(d))
      if (Math.abs(d) > 0.002) {
        drag.moved = true
        navAnim++
        const center = viewCenter()
        orbitTo(center, camera.heading - d, camera.pitch, Cesium.Cartesian3.distance(camera.position, center))
      }
    }
    drag.a = a
  })
  n.addEventListener('click', (e) => { if (!e.detail) turnTo(0, null) })
  n.addEventListener('pointerup', () => {
    if (drag && !drag.moved) turnTo(0, null)
    drag = null
  })
}
// Nagib: klizač (0° = gledanje odozgo, 75° = skoro ka horizontu) i dugme 3D koje naginje ili vraća ravno.
$('tilt').addEventListener('input', (e) => {
  navAnim++
  if (scene.mode === Cesium.SceneMode.SCENE2D) return
  const center = viewCenter()
  orbitTo(center, camera.heading, D(-90 + +e.target.value), Cesium.Cartesian3.distance(camera.position, center))
})
$('tilt3d').onclick = () => turnTo(null, camera.pitch < D(-80) ? D(-38) : D(-90), 1100)
scene.postRender.addEventListener(() => {
  const h = Cesium.Math.toDegrees(camera.heading),
    t = Math.round(90 + Cesium.Math.toDegrees(camera.pitch))
  $('north').style.setProperty('--h', -h + 'deg')
  $('north').classList.toggle('off', Math.abs(Math.sin(camera.heading)) > 0.01 || Math.cos(camera.heading) < 0)
  if (document.activeElement !== $('tilt')) $('tilt').value = Math.max(0, Math.min(75, t))
  $('tilt3d').setAttribute('aria-pressed', String(t > 10))
})
const zoomBy = (f) => {
  const h = camera.positionCartographic.height
  camera.zoomIn(h * f)
}
$('zin').onclick = () => zoomBy(0.45)
$('zout').onclick = () => camera.zoomOut(camera.positionCartographic.height * 0.8)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    openBrowser(false)
    closeCard()
    if (!$('panel').hidden) closeLayers()
    if ($('nav').classList.contains('open')) $('compass').focus()
    compass(false)
  }
  if (!$('browser').hidden || $('panel').contains(document.activeElement) || mode===RICH) return
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName) || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'ArrowLeft') step(-1)
  if (e.key === 'ArrowRight') step(1)
})

// ------------------------------------------------------------- klik na mapu
const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas)
const tip = document.createElement('div')
tip.className = 'tooltip'
tip.hidden = true
document.body.append(tip)
function lonLatAt(pos) {
  const ray = camera.getPickRay(pos)
  const p = (ray && globe.pick(ray, scene)) || camera.pickEllipsoid(pos)
  if (!p) return null
  const c = Cesium.Cartographic.fromCartesian(p)
  return [Cesium.Math.toDegrees(c.longitude), Cesium.Math.toDegrees(c.latitude)]
}
function hitAt(pos) {
  const picked = scene.pick(pos)
  const site=picked?.id?.properties?.iba?.getValue?.()
  const k = picked?.id?.properties?.key?.getValue?.()
  const ll = lonLatAt(pos)
  const hits = site != null ? [ibaHit(site)] : k && clicks[k] ? [{ key: k, ...clicks[k] }] : []
  // Kartica čita sve uključene slojeve na mestu klika. Prvi je otvoreni sloj.
  if (ll && (!hits.length || others().length))
    for (const l of [mode, ...others()]) hits.push(...[surfaceHit(l, ll)].filter(Boolean))
  if (!hits.length) return null
  const [first, ...rest] = hits
  return { ...first, body: first.body + rest.map((h) => '<section class="also-here"><h4>' + esc(h.title) + '</h4>' + h.body + '</section>').join('') }
}
function surfaceHit(layer, ll) {
  if (layer === RICH ? !richOff : layer === OBS && on(OBS)) {
    const cell = cellAt(...ll)
    const seen = both() ? countsOf(id, 'inat')[cell] || 0 : 0
    const center = cellCenter(cell)
    const place = FINE ? regionAt(...center) : namesByCell(cell).slice(0, 2).join(' / ')
    if (layer === RICH ? !richness()[cell] : !richness()[cell] && !countsOf(id)[cell] && !seen) {
      if (!inPoly(outline.geometry, ...ll)) return null
      // Prazno polje se objašnjava, da ne bi izgledalo kao dokaz da ptica nema.
      return { key: cell, center, title: (place || 'Srbija') + ' · bez prijava', body: '<p>' + periodLabel() + ' · ' + CELL_KM + ' · ' + gridSource() + ' 2000–2025</p><p>Odavde nema prijava nijedne ptice. To ne znači da ptica nema, već da niko nije poslao podatke.</p>' }
    }
    // Zaštićene i spojene prijave nisu nula.
    if (layer === OBS && GEO.zasticeno?.includes(id))
      return { key: cell, center, title: place + ' · zaštićeno u izvoru', body: '<p>eBird za Srbiju ne deli prijave ove osetljive vrste. To ne znači da vrsta nije viđena.</p>' }
    if (layer === OBS && !seen && source !== 'inat' && GEO.spojeno?.includes(id))
      return { key: cell, center, title: place + ' · spojeno sa srodnom vrstom', body: '<p>GBIF ne razdvaja eBird prijave istočne i zapadne sredozemne beloguze. To ne znači da vrsta nije viđena.</p>' }
    if (layer === RICH) return { key: cell, center, title: place + ' · ' + richness()[cell] + ' vrsta', body: richBody(cell) }
    return { key: cell, center, title: place + ' · ' + (both() ? 'eBird ' : '') + records(countsOf(id)[cell] || 0) + (both() ? ' · iNaturalist ' + fmt(seen) : ''), body: cellBody(cell) }
  }
  if (layer === NEST && on(NEST))
    for (const [code, gr, page, name] of b.g)
      if (regionAreas[code] && inPoly(regionAreas[code], ...ll))
        return {
          key: 'g' + code,
          title: GEO.regions[code],
          body: '<p>' + grades[gr][0] + ' gnežđenje prema Crvenoj knjizi (stanje do 2016). Navod se odnosi na celu oblast.</p><p><i>' + esc(name) + '</i></p>' + ref('CK', page),
        }
  return null
}
// Izabrano mesto: istaknuto polje/oblast na globusu, tačka koja pulsira i oblačić prikačen uz nju.
var sel = null
function clearSel() {
  if (sel) for (const e of sel.ents) ents.remove(e)
  sel = null
}
function closeCard() {
  $('card').hidden = true
  $('card').classList.remove('anchored')
  clearSel()
}
function outlineOf(key) {
  if (/^\d+-\d+$/.test(key)) {
    const [x, y] = key.split('-').map(Number)
    const [w, s, e, n] = [x / GX, y / GY, (x + 1) / GX, (y + 1) / GY]
    return [[[[w, s], [e, s], [e, n], [w, n], [w, s]]]]
  }
  if (key[0] === 'g' && regionAreas[key.slice(1)]) return polysOf(regionAreas[key.slice(1)])
  return []
}
function highlight(key, pos) {
  clearSel()
  sel = { pos, ents: [] }
  const t0 = performance.now()
  for (const poly of outlineOf(key))
    for (const ring of poly.slice(0, 1))
      sel.ents.push(
        ents.add({
          polyline: {
            positions: ring.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat)),
            width: 5,
            clampToGround: true,
            material: new Cesium.PolylineGlowMaterialProperty({ glowPower: 0.35, color: C('#ffffff', 0.95) }),
          },
        }),
      )
  sel.ents.push(
    ents.add({
      position: pos,
      point: {
        pixelSize: new Cesium.CallbackProperty(() => 10 + 6 * Math.abs(Math.sin((performance.now() - t0) / 350)), false),
        color: C('#ffffff'),
        outlineColor: C('#f5cd87'),
        outlineWidth: 3,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    }),
  )
}
function ibaHit(i) {
  const [name,lon,lat]=IBA_RS[i]
  return {key:'iba-'+i,center:[lon,lat],title:name,body:
    '<p><b>Područje važno za ptice (IBA)</b></p>'+
    '<p>Ornitolozi su izdvojili ovo mesto po međunarodnim merilima, na primer zbog ugroženih vrsta ili velikih jata. Tačka ne znači da je izabrana ptica ovde viđena.</p>'+
    '<p class="src">Položaj je približan. Broj '+(i+1)+' na mapi izvora · '+link('https://pticesrbije.rs/wp-content/uploads/Detlic-18.pdf#page=13','DZPPS · Detlić 18, str. 25')+'</p>'}
}
function locateIBA(i) {
  closeLayers()
  const hit=ibaHit(i)
  const [lon,lat]=hit.center
  camera.cancelFlight()
  camera.setView({destination:Cesium.Cartesian3.fromDegrees(lon,lat,85000)})
  openHit(hit,Cesium.Cartesian3.fromDegrees(lon,lat))
}
const parkBody = (items) => items.map(item=>'<p><b>'+esc(item.name)+'</b><br><span translate="no">'+esc(item.type)+
  '</span> · '+link('https://www.protectedplanet.net/'+encodeURIComponent(item.site),'Protected Planet')+'</p>').join('')
let parkAsk = 0
handler.setInputAction((ev) => {
  const ll=lonLatAt(ev.position)
  const hit = hitAt(ev.position)
  const ask = ++parkAsk
  if (!hit) {
    closeCard()
    // Prazno mesto: oblačić se otvara samo ako tu ima zaštićenog područja.
    if (!maps.state.zastita || !ll) return
    const canvas = scene.canvas
    const open = (body) => {
      canvas.style.cursor = ''
      if (ask !== parkAsk || !maps.state.zastita || !body) return
      openHit({key:'park',center:ll,title:'Zaštićeno područje',body},Cesium.Cartesian3.fromDegrees(...ll))
    }
    canvas.style.cursor = 'progress'
    maps.identify(...ll).then(items=>open(parkBody(items))).catch(()=>open('<p>Provera zaštite trenutno nije dostupna.</p>'))
    return
  }
  const ray = camera.getPickRay(ev.position)
  const picked = scene.pick(ev.position)
  const pos = hit.center
    ? Cesium.Cartesian3.fromDegrees(...hit.center, globe.getHeight(Cesium.Cartographic.fromDegrees(...hit.center)) || 0)
    : picked?.id?.position?.getValue?.(viewer.clock.currentTime) || (ray && globe.pick(ray, scene)) || camera.pickEllipsoid(ev.position)
  openHit(hit,pos)
  if (maps.state.zastita && ll) {
    // Uz kliknuto mesto zaštita se dodaje na kraj, samo kad postoji.
    const note=document.createElement('div')
    $('card').append(note)
    maps.identify(...ll).then(items=>{
      if(!note.isConnected || !items.length) return
      note.innerHTML='<p>Zaštićeno područje na mestu klika</p>'+parkBody(items)
      placeCard()
    }).catch(()=>{})
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK)
function openHit(hit,pos){
  cardFree = null // novi klik: kartica se opet otvara pored mesta klika
  if (pos) highlight(hit.key, pos)
  $('card').innerHTML =
    '<button class="x" aria-label="Zatvori">×</button><span class="grip" title="Prevuci karticu bilo gde" aria-hidden="true">⠿</span><h3>' +
    esc(hit.title) +
    '</h3>' +
    hit.body
  $('card').removeAttribute('style')
  $('card').scrollTop = 0
  $('card').hidden = false
  tip.hidden = true // naziv uz pokazivač ne sme da prekrije oblačić
  $('card').classList.toggle('anchored', !!pos && innerWidth > 760)
  placeCard()
  $('card').querySelector('.x').onclick = closeCard
}
// Oblačić prati izabranu tačku dok se globus okreće; sa strane je gde ima više mesta.
const scratch = new Cesium.Cartesian2()
// Kartica može da se prevuče bilo gde; posle toga ostaje tamo (i za sledeće klikove) i ne prati tačku.
let cardFree = null
function placeCard() {
  const el = $('card')
  if (el.hidden || !el.classList.contains('anchored')) return
  if (cardFree) {
    el.style.visibility = ''
    el.style.left = Math.min(innerWidth - el.offsetWidth - 8, Math.max(8, cardFree.x)) + 'px'
    el.style.top = Math.min(innerHeight - 40, Math.max(8, cardFree.y)) + 'px'
    el.dataset.side = 'free'
    return
  }
  if (!sel) return
  const w = Cesium.SceneTransforms.worldToWindowCoordinates(scene, sel.pos, scratch)
  if (!w) return (el.style.visibility = 'hidden')
  // Platno počinje ispod menija, a kartica se postavlja u odnosu na prozor.
  const top = scene.canvas.getBoundingClientRect().top
  w.y += top
  el.style.visibility = ''
  const cw = el.offsetWidth,
    ch = el.offsetHeight
  const right = w.x + 22 + cw < innerWidth - 70
  const x = right ? w.x + 22 : w.x - 22 - cw
  const y = Math.min(innerHeight - ch - 14, Math.max(top + 14, w.y - ch / 2))
  el.style.left = Math.max(14, x) + 'px'
  el.style.top = y + 'px'
  el.dataset.side = right ? 'right' : 'left'
  el.style.setProperty('--ay', Math.min(ch - 16, Math.max(16, w.y - y)) + 'px')
}
scene.postRender.addEventListener(placeCard)
$('card').addEventListener('pointerdown', (e) => {
  const el = $('card')
  if (!el.classList.contains('anchored') || e.target.closest('a, button, input, summary')) return
  const r = el.getBoundingClientRect(),
    dx = e.clientX - r.left,
    dy = e.clientY - r.top
  el.setPointerCapture(e.pointerId)
  el.classList.add('dragging')
  const move = (ev) => {
    cardFree = { x: ev.clientX - dx, y: ev.clientY - dy }
    placeCard()
  }
  const up = () => {
    el.classList.remove('dragging')
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
  }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
})
let hoverWait = 0
handler.setInputAction((ev) => {
  const now = performance.now()
  if (now - hoverWait < 60) return
  hoverWait = now
  const picked = scene.pick(ev.endPosition)
  const k = picked?.id?.properties?.key?.getValue?.()
  const site=picked?.id?.properties?.iba?.getValue?.()
  scene.canvas.style.cursor = k || site!=null ? 'pointer' : ''
  if (site!=null || (k && clicks[k])) {
    tip.textContent = site!=null ? IBA_RS[site][0] : clicks[k].title
    tip.style.left = ev.endPosition.x + 14 + 'px'
    tip.style.top = scene.canvas.getBoundingClientRect().top + ev.endPosition.y + 10 + 'px'
    tip.hidden = false
  } else tip.hidden = true
}, Cesium.ScreenSpaceEventType.MOUSE_MOVE)
// Natpis o upravljanju nestaje posle prvog pomeranja.
handler.setInputAction(() => ($('hint').style.opacity = 0), Cesium.ScreenSpaceEventType.MIDDLE_DOWN)

window.addEventListener('hashchange', () => {
  const [k, text] = location.hash.slice(1).split('?')
  if (location.hash === '#' + (mode === RICH ? RICH : id) + query()) return
  if (k === RICH) {
    if (text) readQuery(text)
    return setMode(RICH)
  }
  if (!Object.hasOwn(GEO.birds, k)) return
  if (k !== id || mode === RICH) choose(k)
  if (!text) return
  const opened = readQuery(text)
  if (opened !== mode) return setMode(opened)
  tabs()
  draw()
})
// ---------------------------------------------------------------- početak
document.body.classList.remove('loading')
const askedLayer = readQuery(askedQuery)
showBird()
tabs()
draw()
if (mode !== RICH && askedLayer !== mode) setMode(askedLayer)
// Uvodni let: iz svemira do Srbije.
camera.setView({ destination: Cesium.Cartesian3.fromDegrees(20.9, 30, 16000000) })
const initialFlight = setTimeout(frame, motion() ? 400 : 0)
window.atlas = { viewer, choose, setMode }
// Provere i alati pregledača koriste ova imena spolja. Spisak obnavlja `python -B alati/globus_imena.py`.
// Stanje se čita kroz getere, da provera vidi tekuću vrednost. Postojeća imena prozora ne diramo.
for (const [name, get] of Object.entries({ $: () => $, ALT_X: () => ALT_X, C: () => C, CELL_KM: () => CELL_KM, CLASSES: () => CLASSES, CLASS_TONES: () => CLASS_TONES, D: () => D, FINE: () => FINE, FLY: () => FLY, GROUPS: () => GROUPS, GX: () => GX, GY: () => GY, INAT_BLUE: () => INAT_BLUE, INAT_DATA: () => INAT_DATA, KINDS: () => KINDS, LAYERS: () => LAYERS, LAYER_WORDS: () => LAYER_WORDS, NEST: () => NEST, NO_DATA: () => NO_DATA, OBS: () => OBS, RICH: () => RICH, RICH_CLASSES: () => RICH_CLASSES, RL: () => RL, SEASON_MONTHS: () => SEASON_MONTHS, SEASON_WORDS: () => SEASON_WORDS, SERBIA_RECT: () => SERBIA_RECT, SHARE_CLASSES: () => SHARE_CLASSES, SHARE_COLORS: () => SHARE_COLORS, SPEEDS: () => SPEEDS, STAT: () => STAT, STATUS_DATA: () => STATUS_DATA, STOP: () => STOP, TRACK: () => TRACK, TRACKS: () => TRACKS, TRACK_DAYS_PER_S: () => TRACK_DAYS_PER_S, aggregateCache: () => aggregateCache, approximate: () => approximate, askedLayer: () => askedLayer, b: () => b, both: () => both, bothLater: () => bothLater, byCount: () => byCount, camera: () => camera, cardFree: () => cardFree, cellCenter: () => cellCenter, circles: () => circles, classOf: () => classOf, clicks: () => clicks, coarseNote: () => coarseNote, compact: () => compact, comparing: () => comparing, countRamp: () => countRamp, ctl: () => ctl, cyrillic: () => cyrillic, date: () => date, documented: () => documented, drawn: () => drawn, eBird: () => eBird, eligible: () => eligible, ents: () => ents, esc: () => esc, few: () => few, fewKeys: () => fewKeys, fields: () => fields, filt: () => filt, fineCache: () => fineCache, fly: () => fly, flyAdded: () => flyAdded, flyAll: () => flyAll, flyColors: () => flyColors, flyNames: () => flyNames, flyPeriod: () => flyPeriod, fmt: () => fmt, gbifKey: () => gbifKey, globe: () => globe, grades: () => grades, gridBox: () => gridBox, gridOpen: () => gridOpen, gridSource: () => gridSource, groupIndex: () => groupIndex, handler: () => handler, hasFly: () => hasFly, hasMigration: () => hasMigration, hasNest: () => hasNest, hasObs: () => hasObs, hasStop: () => hasStop, hoverWait: () => hoverWait, how: () => how, id: () => id, imagery: () => imagery, inFilter: () => inFilter, inatKey: () => inatKey, included: () => included, initialFlight: () => initialFlight, key: () => key, layerHas: () => layerHas, layoutObserver: () => layoutObserver, legendFolded: () => legendFolded, link: () => link, listPhotos: () => listPhotos, localized: () => localized, maps: () => maps, matchesKind: () => matchesKind, method: () => method, methods: () => methods, mode: () => mode, month: () => month, monthCache: () => monthCache, monthNames: () => monthNames, months: () => months, motion: () => motion, names: () => names, namesByCell: () => namesByCell, nationalCode: () => nationalCode, navAnim: () => navAnim, on: () => on, oneSource: () => oneSource, originOf: () => originOf, origins: () => origins, others: () => others, outline: () => outline, overlay: () => overlay, own: () => own, parkAsk: () => parkAsk, parkBody: () => parkBody, pct: () => pct, periodLabel: () => periodLabel, pickedMonths: () => pickedMonths, plain: () => plain, polysOf: () => polysOf, population: () => population, populationCode: () => populationCode, profiles: () => profiles, ramps: () => ramps, ready: () => ready, records: () => records, reduced: () => reduced, ref: () => ref, regionAreas: () => regionAreas, regionsKey: () => regionsKey, richMonthCache: () => richMonthCache, richOff: () => richOff, richness: () => richness, rlCode: () => rlCode, scene: () => scene, scratch: () => scratch, season: () => season, seasons: () => seasons, seasonsOf: () => seasonsOf, selection: () => selection, share: () => share, shortMonths: () => shortMonths, shown: () => shown, shownPopulation: () => shownPopulation, siteCount: () => siteCount, small: () => small, solo: () => solo, source: () => source, sourceLink: () => sourceLink, thumbnails: () => thumbnails, timer: () => timer, tip: () => tip, trackArchive: () => trackArchive, trackCache: () => trackCache, trackColor: () => trackColor, trackColors: () => trackColors, trackDay: () => trackDay, trackLast: () => trackLast, trackMax: () => trackMax, trackPlaying: () => trackPlaying, trackSel: () => trackSel, trackShown: () => trackShown, trackSpeed: () => trackSpeed, viewer: () => viewer, visible: () => visible, waiting: () => waiting, wholeCountry: () => wholeCountry, winter: () => winter, zoomBy: () => zoomBy }))
  if (!(name in window)) Object.defineProperty(window, name, { get, configurable: true })
for (const [name, fn] of Object.entries({ addDrawn, address, aggregate, cellAt, cellBody, choose, circleLayer, classesHtml, clearDrawn, clearSel, closeCard, closeLayers, compass, countsOf, dayDate, draw, drawGrid, drawRegions, drawStatus, drawTracks, elFocus, endTogether, extraLayers, fadeIn, fadeOut, fillList, fineOf, flyBody, flyRows, foldOnEntry, frame, frameSerbia, frameTracks, frameWorld, gbifUrl, glance, gridLayer, gridLegend, groundImage, hasTracks, hatch, heights, highlight, hitAt, hold, ibaHit, inPoly, legend, listPhoto, loadTracks, locateIBA, lonLatAt, monthStrip, monthTotals, monthlyReports, national, noMigration, noTracks, openBrowser, openHit, openObs, openPhoto, orbitTo, otherLayers, outlineOf, panBy, pathOf, photoCredits, photoFor, photoTitle, pin, placeCard, placeLegend, query, ratio, readQuery, regionAt, reportClasses, resetTracks, richBody, richMonths, sample, sequence, setMode, setOwn, settleSource, showBird, showTogether, statusBody, step, stop, surfaceHit, tabs, timeline, tlDay, toggleLayer, totals, trackData, trackOrigins, trackPart, trackSource, trackSummary, trackTip, trackUpto, trackingGuide, trackingScope, turnTo, viewCenter, watchListPhotos }))
  if (!(name in window)) window[name] = fn
}
