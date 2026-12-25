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
// Nazivi, boje i pragovi su isti kao na 2D mapi (kartica.js).
const {
  $, CLASS_TONES, CLASSES, classOf, COVER_CLASSES, documented, esc, EXTRA_WORDS, EXTRAS, few, FEW_TONES, FLY,
  flyColors, flyNames, fmt, gbifKey, grades, hasFly, hasNest, hasStop, INAT_BLUE, INAT_ZERO, included, LAYER_NAMES,
  LAYER_WORDS, link, MAP_LAYERS, months, NEST, NO_DATA, OBS, phone, ramps, records, ref, RICH, RICH_CLASSES, RL,
  SEASON_WORDS, seasons, SHARE_CLASSES, SHARE_COLORS, small, STAT, statusOf, STOP, TRACK, WAYS, wholeCountry, WORLD,
} = KARTICA
// Tekst na canvas-u ne prolazi kroz prevod strane.
const localized = (s) => (window.prevedi ? window.prevedi(s) : s)
const SERBIA_RECT = [18.8, 41.83, 23.05, 46.2]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const motion = () => !reduced.matches
// Prave GPS putanje praćenih ptica (gps-rode.js, alati/gps_rode.py), po vrsti.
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
const monthNames = ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Jun', 'Jul', 'Avgust', 'Septembar', 'Oktobar', 'Novembar', 'Decembar']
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
const hasMigration = k => hasFly(k) || hasStop(k) || hasTracks(k)
let flyPeriod = 'sve'
// `mode` je glavni prikaz: bira ga pitanje u levoj kartici i on uvek zamenjuje prethodni.
// `shown` sadrži njega i slojeve koje je posetilac dodao preko njega.
const LAYERS = [TRACK, FLY, STOP, NEST, OBS]
const layerHas = { [TRACK]: hasTracks, [FLY]: hasFly, [STOP]: hasStop, [NEST]: hasNest, [OBS]: () => true }
let shown = new Set([OBS])
// Status i Bogatstvo vrsta boje celu zemlju ili iste kvadrate, pa stoje sami.
const solo = () => mode === STAT || mode === RICH
// Putanje se učitavaju tek kad zatrebaju, pa sloj može da bude uključen a da još nije spreman.
const ready = (l) => shown.has(l) && layerHas[l](id) && (l !== TRACK || !!TRACKS[id])
const on = (l) => !solo() && ready(l)
const visible = () => LAYERS.filter(ready)
// Uključeni slojevi koje ova ptica nema. Ostaju izabrani i vraćaju se kod ptice koja ih ima.
const waiting = () => solo() ? [] : LAYERS.filter((l) => shown.has(l) && !layerHas[l](id))
const others = () => solo() ? [] : LAYERS.filter((l) => l !== mode && on(l))
const question = () => WAYS.includes(mode) ? FLY : mode
const gridOpen = () => mode === OBS || mode === RICH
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
const maps = createMapLayers(viewer, IBA_RS, locateIBA, () => {
  legend()
  address()
}, {
  state() {
    $('status-note').hidden = mode !== STAT
    const rows = {}
    for (const l of LAYERS) rows[l] = { on: !solo() && shown.has(l), available: layerHas[l](id), why: NO_DATA[l], hidden: mode === RICH && l !== OBS, locked: l === mode || solo() }
    rows[OBS].name = mode === RICH ? 'Broj vrsta po polju' : LAYER_NAMES[OBS]
    if (mode === RICH) rows[OBS].on = true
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
    shown = new Set([mode])
    tabs()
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
function fillFew(ctx, left, top, width, height, [ground, line]) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(left, top, width, height)
  ctx.clip()
  ctx.fillStyle = ground
  ctx.fillRect(left, top, width, height)
  ctx.strokeStyle = line
  ctx.lineWidth = width / 22
  for (let x = -height; x < width; x += width / 5) {
    ctx.beginPath()
    ctx.moveTo(left + x, top)
    ctx.lineTo(left + x + height, top + height)
    ctx.stroke()
  }
  ctx.restore()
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
      if (warn && aggregate().reports[cell] < small) {
        fillFew(ctx, left + 1, top + 1, dx - 2, dy - 2, FEW_TONES[classes === COVER_CLASSES ? 'cover' : n ? 'seen' : 'zero'])
        continue
      }
      ctx.fillStyle = colors[CLASS_TONES[classOf(n, classes)]]
      ctx.fillRect(left + 1, top + 1, dx - 2, dy - 2)
    }
  }, 1536)
  layer.splitDirection = side
  return layer
}
const circles = () => source === 'inat'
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
    : gridLayer(entries, classes, rich ? ramps.rich : share ? SHARE_COLORS : ramps.warm, side, !rich && share))
  setOwn('second', overlay() ? circleLayer(Object.entries(countsOf(id, 'inat')), CLASSES, dir.NONE) : null)
  const all = Object.entries(aggregate().reports)
  setOwn('coverage', !comparing() ? null : circles() ? circleLayer(all, COVER_CLASSES, dir.RIGHT, true)
    : gridLayer(all, COVER_CLASSES, ramps.all, dir.RIGHT, true))
}
// Status: cela Srbija obojena bojom nacionalne kategorije ugroženosti (Crvena knjiga). Nije mapa gustine.
function drawStatus() {
  const st = statusOf(id),
    c = birdCard.nationalCode(st)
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
// Natpis regiona stoji desno od tačke. Gde bi legao preko susednog regiona, ide levo, iznad ili ispod.
const FLY_LABELS = { ZE: 'left', IB: 'left', SK: 'left', SA: 'left', CA: 'left', RU: 'above', SE: 'below', IT: 'below' }
function pin(layer, lon, lat, color, key, label) {
  const side = layer === FLY && FLY_LABELS[key.slice(2)]
  const { LEFT, CENTER, RIGHT } = Cesium.HorizontalOrigin
  const [x, y, origin] = { left: [-12, 0, RIGHT], above: [0, -20, CENTER], below: [0, 20, CENTER] }[side] || [12, 0, LEFT]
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
            pixelOffset: new Cesium.Cartesian2(x, y),
            horizontalOrigin: origin,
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
  return '<p class="src"><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.izvor) + ' ↗</a> (' + esc(s.licenca) + ')</p>'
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
        fate(p) +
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
// Kraj praćenja je često smrt ptice. Podatak ostaje, ali ga posetilac sam otvara.
const fate = (p) => p.sudbina ? '<details class="how"><summary>Šta se desilo sa ovom pticom?</summary><p>' + esc(p.sudbina) + '</p></details>' : ''
// Objašnjenje sa izvorima postoji samo za belu rodu, na strani vrste.
const whyMigrate = () => GEO.javno && id === 'PS-0157' ? '<p><a href="PS-0157.html#seoba">Zašto rode odlaze i kako nalaze put?</a></p>' : ''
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
  // Izbor jedinke menja visinu vremenske trake, a na telefonu i mape.
  placeLegend()
  viewer.resize()
  fly(viewOf(trackSel === -1 ? t.air.flat() : t.air[trackSel], D(-90), middleArea(), 300000))
}

// ---------------------------------------------------------------- kamera
// Novi let napušta kadar Srbije, pa promena veličine mape usred leta više ne sme da ga vrati (frameSerbia).
const fly = (opts) => {
  framed = null
  camera.flyTo({ duration: motion() ? 2.2 : 0, ...opts })
}
// Uglovi svih polja mreže, dakle cela Srbija sa Kosovom, u stepenima.
const serbiaCorners = Object.values(GEO.centers).flatMap(([lon, lat]) =>
  [-1, 1].flatMap((i) => [-1, 1].map((j) => [lon + i / 6, lat + j / 8])))
const boundsOf = (points) => {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  return { left: Math.min(...xs), right: Math.max(...xs), low: Math.min(...ys), high: Math.max(...ys) }
}
// Deo mape koji ne pokrivaju kartica, dugmad i natpisi, u pikselima platna.
function freeArea() {
  const map = scene.canvas.getBoundingClientRect()
  const over = (el) => {
    const r = el?.getBoundingClientRect()
    return r?.width && r.right > map.left && r.left < map.right && r.bottom > map.top && r.top < map.bottom ? r : null
  }
  const card = over($('bird')),
    // Kompas je dole desno, gde Srbije na širokom ekranu nema. Na užem bi legao preko istoka.
    tools = (innerWidth <= 1100 && over($('nav'))) || over($('tools')),
    strip = over($('on-map')),
    rows = [strip, over($('seasons')), over($('back')), over($('hint')), over($('timeline')), over(document.querySelector('.cesium-viewer-bottom'))].filter(Boolean),
    upper = (r) => r.top + r.bottom < map.top + map.bottom,
    // Red sa dobima godine nemaju svi prikazi, ali mu mesto ostaje, da se pogled ne pomera.
    top = Math.max(map.top, strip ? strip.bottom + 48 : 0, ...rows.filter(upper).map((r) => r.bottom)),
    bottom = Math.min(map.bottom, ...rows.filter((r) => !upper(r)).map((r) => r.top)),
    gap = 14
  return {
    left: (card ? card.right : map.left) - map.left + gap,
    right: (tools ? tools.left : map.right) - map.left - gap,
    top: top - map.top + gap,
    bottom: bottom - map.top - gap,
  }
}
// Isto to, ali jednako udaljeno od sredine platna. Izdaleka kamera mora da stoji tačno iznad podataka, inače odu na ivicu globusa.
function middleArea() {
  const { left, right, top, bottom } = freeArea(),
    { clientWidth: width, clientHeight: height } = scene.canvas,
    x = Math.max(90, Math.min(width / 2 - left, right - width / 2)),
    y = Math.max(24, Math.min(height / 2 - top, bottom - height / 2))
  return { left: width / 2 - x, right: width / 2 + x, top: height / 2 - y, bottom: height / 2 + y }
}
// Kamera gleda na sever pod datim uglom. Mesto i visina se popravljaju dok tačke ne ispune sredinu slobodnog dela.
function viewOf(points, pitch, free = freeArea(), lowest = 0) {
  const { clientWidth: width, clientHeight: height } = scene.canvas,
    focal = Math.max(width, height) / 2 / Math.tan(camera.frustum.fov / 2),
    middle = Cesium.Cartographic.fromCartesian(Cesium.BoundingSphere.fromPoints(points).center),
    [sin, cos] = [Math.sin(-pitch), Math.cos(pitch)],
    degree = 111320
  let up = Math.max(560000, lowest),
    lon = Cesium.Math.toDegrees(middle.longitude),
    lat = Cesium.Math.toDegrees(middle.latitude) - (up * cos) / sin / degree
  for (let i = 0; i < 40; i++) {
    const toCamera = Cesium.Matrix4.inverseTransformation(
      Cesium.Transforms.eastNorthUpToFixedFrame(Cesium.Cartesian3.fromDegrees(lon, lat, up)), new Cesium.Matrix4())
    const seen = boundsOf(points.map((p) => {
      const { x, y, z } = Cesium.Matrix4.multiplyByPoint(toCamera, p, new Cesium.Cartesian3()),
        depth = y * cos - z * sin
      return [width / 2 + (focal * x) / depth, height / 2 - (focal * (y * sin + z * cos)) / depth]
    }))
    const perPixel = up / sin / focal / degree,
      // Iz najveće visine se vidi cela polulopta, pa se dalje ne isplati.
      next = Math.min(26000000, Math.max(lowest, up * Math.max((seen.right - seen.left) / (free.right - free.left), (seen.high - seen.low) / (free.bottom - free.top))))
    lon += ((seen.left + seen.right - free.left - free.right) / 2) * perPixel / Math.cos(D(lat))
    lat -= ((seen.low + seen.high - free.top - free.bottom) / 2) * perPixel / sin + ((next - up) * cos) / sin / degree
    up = next
  }
  return { destination: Cesium.Cartesian3.fromDegrees(lon, lat, up), orientation: { heading: 0, pitch, roll: 0 } }
}
const viewOfSerbia = (pitch) => viewOf(serbiaCorners.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat)), pitch)
// Dok čovek ne pomeri mapu, Srbija ostaje na sredini i kad se promeni veličina prozora.
let framed = null,
  framing = false
function frameSerbia(instant = false) {
  viewer.resize()
  const done = () => {
    framing = false
    framed = camera.positionWC.clone()
  }
  camera.cancelFlight()
  framing = true
  fly({
    ...viewOfSerbia(D(phone.matches ? -90 : -52)),
    ...(instant && { duration: 0 }),
    complete: done,
    cancel: () => (framing = false),
  })
}
new ResizeObserver(() => {
  if (framing || (framed && Cesium.Cartesian3.equalsEpsilon(framed, camera.positionWC, 0, 1))) frameSerbia(true)
}).observe($('globe'))
// Regioni ove vrste i Srbija, sa prostorom za natpise. Bez regiona, Evropa i Afrika.
function frameWorld() {
  const spots = flyRows().map((r) => SEOBE.regions[r.region].slice(1, 3))
  const box = boundsOf(spots.length ? [...spots, [20.9, 44]] : [[-15, -34], [55, 60]])
  const [west, east, south, north] = [box.left - 8, box.right + 12, Math.max(-80, box.low - 8), Math.min(80, box.high + 8)]
  viewer.resize()
  fly(viewOf([[west, south], [west, north], [east, south], [east, north], [(west + east) / 2, south], [(west + east) / 2, north]]
    .map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat)), D(-90), middleArea(), 3000000))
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
  maps.sync(gbifKey(id),mode === RICH,!!GEO.zasticeno?.includes(id))
  clicks = {}
  clearDrawn()
  closeCard()
  const grid = mode === RICH || on(OBS)
  // Prazna mapa bez objašnjenja izgleda kao da ptice nema.
  $('skriveno').hidden = !(mode === OBS && GEO.zasticeno?.includes(id))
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
      clicks[r.key] = { title: name, body: '<p>Prijave vrste na 10.000 prijava ptica · GBIF 2000–2025</p>' + flyBody(r) + (quiet() ? '<p>' + QUIET_NOTE + '</p>' : '') }
      pin(FLY, lon, lat, flyColors[r.season], r.key, phone.matches ? '' : name)
    }
  }
  if (on(TRACK)) drawTracks()
  legend()
  openSpot()
}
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
  // GBIF sajt podrazumeva Catalogue of Life. Bez ove oznake naši ključevi vrsta daju nula rezultata.
  else if (gbifKey(id)) q.set('taxon_key', gbifKey(id)), q.set('checklistKey', 'd7dddbf4-2cf0-4f39-9b2a-bb099caae36c')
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
// Pretraga na GBIF-u pokazuje tačne tačke, pa za osetljive vrste vodimo samo na opis celog skupa.
const quiet = () => !!GEO.tiho?.includes(id)
const QUIET_NOTE = 'Pojedinačne prijave postoje, ali vezu ka njima skrivamo mi, radi zaštite ptica. Tačne tačke mogu da otkriju gnezdo.'
function flyBody(r) {
  const ms = r.season === 'zima' ? [11, 0, 1] : [4, 5, 6]
  const other = r.season === 'zima' ? 'gnezdjenje' : 'zima'
  const rate = (n,base) => (n*10000/base).toLocaleString('sr-Latn',{maximumSignificantDigits:3})
  const countries = SEOBE.regions[r.region][3].split(' ')
  const line = (s, months, n, base) => '<div class="fly-rate">' +
    (quiet() ? esc(flyNames[s]) : link(gbifUrl(months,countries),flyNames[s])) + '<b>' + rate(n,base) + '</b>' +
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
    (quiet()
      ? (countsOf(id)[k] || seen ? '<p>' + QUIET_NOTE + '</p>' : '') + [source !== 'inat' && ['eBird', GEO.ds[0][2]], (source === 'inat' || seen > 0) && ['iNaturalist', INAT_DATA.doi]]
        .filter(Boolean).map(([name, doi]) => link('https://doi.org/' + doi, name + ' · opis celog skupa')).join('<br>')
      : link(gbifUrl(ms, ['RS', 'XK'], k), (both() ? 'eBird preko GBIF-a' : gridSource()) + ' za izabrani period i polje') +
        (seen ? '<br>' + link(gbifUrl(ms, ['RS', 'XK'], k, true), 'iNaturalist preko GBIF-a za isti period i polje') : '') +
        '<p>Na GBIF-u broj može malo da odstupa, jer se podaci tamo stalno dopunjuju.</p>')
}
// ---------------------------------------------------------------- legenda
// Izbor ptice, pitanja, odgovor i traka „Na mapi“ su zajednički za obe mape (kartica.js).
const birdCard = createCard({
  get id() { return id }, get b() { return b }, get mode() { return mode }, get source() { return source },
  get share() { return share }, get shown() { return shown }, get flyPeriod() { return flyPeriod },
  CELL_KM, FINE, INAT_DATA, LAYERS, TRACKS, aggregate, both, choose, circles, countsOf, draw, fields, firstWay, gridOpen,
  gridSource, hasMigration, hasObs, hasTracks, layerHas, legend, maps, on, oneSource, openObs, others, overlay, periodLabel,
  question, ready, setMode, solo, toggleLayer, waiting,
  title: ' · 3D atlas ptica Srbije',
  byMonth: (rich, relative) => monthStrip(rich ? richMonths() : monthTotals(id), rich ? (n) => fmt(n) + ' vrsta' : records, relative ? monthlyReports() : null),
  // Poređenje deli globus na dve polovine.
  comparison: () => '<label class="comparison"><input id="compare" type="checkbox"' + (compare ? ' checked' : '') + '> Uporedi sa prijavama svih ptica</label>' +
    (compare ? '<p>Levo · izabrani prikaz. Desno · prijave svih ptica po polju, za isti period.</p>' +
      reportClasses(COVER_CLASSES, ramps.all) +
      '<div class="keys">' + birdCard.fewKey('cover', 'premalo podataka, manje od ' + small + ' prijava svih ptica') + '</div><label class="split">Pomeri granicu između karata <input id="split" type="range" min="5" max="95" value="' + split + '"></label>' +
      '<p class="soft">Gde ljudi malo prijavljuju ptice, i prisutna vrsta može da izostane sa mape.</p>' : ''),
  closeOthers: () => compass(false),
  pause() {
    if (!timer && !trackPlaying) return
    stop()
    tabs()
    timeline()
  },
  setSource(value) {
    ;[source, bothLater] = [value, false]
    tabs()
    draw()
  },
  setShare(value) {
    share = value
    address()
    draw()
  },
  // Spisak ograničen na praćene ptice ili seobe otvara taj prikaz.
  picked(kind) {
    if (kind === 'prac' && mode !== TRACK) setMode(TRACK)
    if (kind === 'seobe' && mode !== FLY) setMode(FLY)
  },
})
const {
  elFocus, extraOn, how, key, noMigration, noTracks, openAdd, openBrowser, placeLegend, ratio, reportClasses, sample,
  richBody, showBird, step, title,
} = birdCard
// Seobe po regionima i praćene ptice postoje samo na Globusu, pa njihov odgovor pišemo ovde. Ostale piše kartica.js.
function legend() {
  let h = ''
  if (mode === FLY) {
    const rows = flyRows()
    const names = (season) => rows.filter((r) => r.season === season).map((r) => SEOBE.regions[r.region][0])
    h = title(hasFly(id) ? 'gde je češća leti, a gde zimi' : 'nema regiona za prikaz') +
      '<div class="eyebrow">Prijave preko GBIF-a · 2000–2025</div>' +
      (hasFly(id) ?
        ['gnezdjenje', 'zima'].filter((season) => flyPeriod === 'sve' || flyPeriod === season).map((season) =>
          '<div class="fly-season"><div class="keys">' + key(flyColors[season], season === 'zima' ? 'Češća u decembru – februaru' : 'Češća u maju – julu', 'round') + '</div>' +
          '<p>' + (names(season).map((name) => '<span>' + esc(name) + '</span>').join(' · ') || 'Nijedan region nema dovoljno izraženu razliku.') + '</p></div>').join('') +
        '<p class="caution">To su sve populacije vrste. Razlika ne dokazuje kuda idu ptice iz Srbije.</p>' +
        (SEOBE.meta.uglavnomStanarice?.includes(id) ? '<p class="caution">U Srbiji je ova vrsta uglavnom stanarica. Razlike potiču od drugih populacija.</p>' : '') +
        (id === 'PS-0282' ? '<p class="caution">Da li naše laste zimuju u Indiji? Prijave u Južnoj Aziji mogu poticati od tamošnjih populacija. Vezu sa Srbijom možemo potvrditi praćenjem iste jedinke.</p>' : '') +
        whyMigrate() +
        (rows.length ? '<details class="how"><summary>Brojevi po regionima</summary><p>Prijave vrste na 10.000 prijava svih ptica u regionu</p>' +
          (quiet() ? '<p>' + QUIET_NOTE + '</p>' : '') +
          rows.map(r => '<section class="fly-region"><b>' + key(flyColors[r.season], SEOBE.regions[r.region][0], 'round') + '</b>' + flyBody(r) + '</section>').join('') + '</details>' : '') +
        how('<p>Upoređujemo prijave svih populacija vrste u istom regionu tokom dva perioda. Razlike u prijavama ne dokazuju kretanje istih ptica iz Srbije ili ka Srbiji.</p>' +
          '<p>Izdvojeni su regioni van Balkana sa najmanje tri puta većim udelom u jednom periodu. Svaki period ima najmanje 50.000 prijava ptica, a jači najmanje 10 prijava vrste i više prijava nego slabiji. Bez tog uslova stanarice bi zimi izgledale češće samo zato što su selice otišle. Vrste koje su u Srbiji stanarice ne poredimo. Prikazujemo do pet regiona po periodu. Maj–jul se razlikuje od domaćeg leta, jun–jul.</p>' +
          (GEO.javno ? '<p><a href="podaci.html#seobe">Izvori i računanje udela →</a></p>' : '')) :
        !hasMigration(id) ? noMigration() :
        '<p>Za ovu vrstu nema izdvojenih regiona. Pogledaj podatke o pojedinačnim kretanjima ili mestima zabeleženim u literaturi.</p>')
  } else if (mode === TRACK && !trackData()) {
    h = noTracks()
  } else if (mode === TRACK) {
    const t = trackData()
    const d = t.d
    const list = d.ptice.map((p, i) => [p, i])
    h =
      title(d.ptice.length + ' ' + (d.ptice.length === 1 ? 'praćena ptica' : few(d.ptice.length) ? 'praćene ptice' : 'praćenih ptica') + (d.ptice.some(p => p.uprosceno) ? ' · približno' : '')) +
      '<div class="eyebrow">Svaka linija je jedna ptica · ' + [...new Set(d.skupovi.map(trackArchive))].join(' · ') + '</div>' + trackingGuide(trackSel < 0 ? d.ptice : [d.ptice[trackSel]]) +
      (trackSel !== -1 ? trackSummary(d.ptice[trackSel], d) : '<p class="origins">' + trackOrigins(d) + '</p>') +
      (trackSel === -1 ? trackingScope(d) : '') + whyMigrate() +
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
      (trackSel !== -1 ? fate(d.ptice[trackSel]) : '') +
      '<details class="src"><summary>Izvori · ' + d.skupovi.length + (few(d.skupovi.length) ? ' studije' : ' studija') + ', ' + (d.skupovi.every(s => trackArchive(s) === 'GBIF') ? 'GBIF' : 'Movebank Data Repository') + '</summary>' +
      d.skupovi.map((s) => '<p><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.izvor) + ' ↗</a> (' + esc(s.licenca) + ')</p>').join('') +
      '</details>'
  }
  birdCard.legend(h)
}
$('legend').oninput = (e) => {
  if (e.target.id === 'compare') {
    compare = e.target.checked
    address()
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
const CELL = /^\d+-\d+$/
let spot = null
function query() {
  const q = new URLSearchParams()
  const s = month >= 0 ? SEASON_MONTHS.findIndex((ms) => ms.includes(month)) : season
  if (LAYER_WORDS[mode]) q.set('sloj', LAYER_WORDS[mode])
  if (s >= 0) q.set('sezona', SEASON_WORDS[s])
  if (INAT_DATA && !both() && !bothLater) q.set('izvor', source)
  if (share) q.set('boja', 'udeo')
  if (compare) q.set('poredi', '1')
  const extras = EXTRAS.filter(extraOn)
  if (extras.length) q.set('slojevi', extras.map((l) => EXTRA_WORDS[l]).join(' '))
  return q.size ? '?' + q : ''
}
// Vraća glavni prikaz i slojeve preko njega. Bez reči „slojevi“ ostaje ono što je posetilac ranije uključio,
// osim pri povratku kroz istoriju (exact), gde adresa opisuje ceo prikaz.
function readQuery(text, exact = false) {
  const q = new URLSearchParams(text)
  season = SEASON_WORDS.indexOf(q.get('sezona'))
  month = -1
  if (INAT_DATA) source = ['ebird', 'inat'].includes(q.get('izvor')) ? q.get('izvor') : 'oba'
  bothLater = false
  share = q.get('boja') === 'udeo' && documented(id)
  spot = CELL.test(q.get('polje')) ? q.get('polje') : null
  compare = q.get('poredi') === '1'
  const asked = q.has('slojevi') || exact ? Object.keys(EXTRA_WORDS).filter((l) => (q.get('slojevi') || '').split(' ').includes(EXTRA_WORDS[l])) : null
  if (asked) maps.set(Object.fromEntries(Object.keys(MAP_LAYERS).map((l) => [l, asked.includes(l)])), false)
  return [Object.keys(LAYER_WORDS).find((l) => LAYER_WORDS[l] === q.get('sloj')) || OBS, asked?.filter((l) => LAYERS.includes(l))]
}
// Polje otvoreno u bogatstvu vrsta stoji u adresi, da strana sa mestima može da vodi pravo na njega.
const hashNow = () => {
  const q = query()
  return '#' + (mode === RICH ? RICH : id) + q + (mode === RICH && spot ? (q ? '&' : '?') + 'polje=' + spot : '')
}
// Novo pitanje je nov korak u istoriji, pa ga dugme Nazad u pregledaču vraća. Ostale izmene dopunjuju isti korak.
let placed = null
let restoring = false
function address() {
  settleSource()
  const hash = hashNow()
  const step = placed !== null && placed !== mode && !restoring
  placed = mode
  if (location.hash !== hash || !history.state?.atlas) history[step ? 'pushState' : 'replaceState']({ atlas: 1 }, '', hash)
  for (const a of [$('map-link'), $('brza')]) if (a) a.href = 'Atlas.html' + hash
}
// ---------------------------------------------------------------- kontrole
function tabs() {
  const focus = document.activeElement
  const container = focus.closest('#tabs,#ways,#seasons')?.id
  address()
  birdCard.questions()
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
  $('seasons').hidden = !$('seasons').innerHTML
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
// Seobe i praćene ptice odvode na svet. Povratak na Srbiju vraća prikaz koji je bio pre njih.
let previous = OBS
const leaveWorld = () => setMode(previous)
// Pitanje uvek zamenjuje ono što je na mapi. Dodati slojevi ptice (extras) važe samo ako su izričito traženi.
async function setMode(m, extras) {
  const ticket = ++selection
  if ([m, ...(extras || [])].includes(TRACK) && hasTracks(id) && !TRACKS[id]) {
    stop()
    if (m === TRACK && $('ways').children.length) $('ways').querySelector('[value="prac"]').textContent = 'Učitavanje…'
    await loadTracks()
    if (ticket !== selection) {
      tabs()
      return
    }
  }
  const before = mode
  stop()
  birdCard.openAdd(false)
  // Seobe i praćene ptice traže ceo svet, a na telefonu otvorena legenda pokriva Afriku.
  if (WORLD.includes(m) && m !== before && phone.matches) birdCard.fold(true)
  if (WORLD.includes(m) && !WORLD.includes(before)) previous = [RICH, STOP].includes(before) ? OBS : before
  mode = m
  if (m !== before || extras) shown = new Set([m, ...(extras || [])])
  if (m !== before && !extras && maps.state.svet) maps.set({ svet: false }, false)
  if (m === FLY && m !== before) flyPeriod = 'sve'
  resetTracks()
  tabs()
  draw()
  timeline()
  if (WORLD.includes(m) || WORLD.includes(before)) frame()
  else if (m === STAT) frameSerbia()
}
// „Kuda se seli“ otvara prvu vrstu podataka koju ptica ima.
function firstWay() {
  return [[FLY, hasFly], [TRACK, hasTracks], [STOP, hasStop]].find(([, has]) => has(id))?.[0] || FLY
}
function resetTracks() {
  trackSel = -1
  trackDay = Infinity
  trackShown = 30
}
// Dodatni sloj preko glavnog prikaza, iz trake „Na mapi“ ili iz spiska slojeva.
async function toggleLayer(l, value) {
  const ticket = ++selection
  if (value && l === TRACK && hasTracks(id) && !TRACKS[id]) await loadTracks()
  if (ticket !== selection || solo() || l === mode) return
  if (value) shown.add(l)
  else shown.delete(l)
  if (l === TRACK) resetTracks()
  tabs()
  draw()
  timeline()
  if (value && on(l)) {
    if (l === FLY) frameWorld()
    if (l === TRACK) frameTracks()
  } else if (!value && WORLD.includes(l) && !WORLD.some(on)) frameSerbia()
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
  const m = e.target.closest('[data-month]')?.dataset.month
  if (m == null) return
  stop()
  month = month === +m ? -1 : +m
  tabs()
  draw()
  elFocus('legend', '[data-month="' + m + '"]')
})
$('legend').onclick = (e) => {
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

// Povratak sa Bogatstva vrsta na prijave jedne ptice.
function openObs() {
  mode = OBS
  shown = new Set([OBS])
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
  openAdd(false)
  const open = $('panel').hidden
  $('panel').hidden = !open
  $('layers').setAttribute('aria-expanded', String(open))
  if(open) $('close-layers').focus({preventScroll:true})
  compass(false)
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('#nav,#compass')) compass(false)
  if (e.target.isConnected && !e.target.closest('#on-map,#add-menu')) openAdd(false)
  // Panel ostaje otvoren dok se menja ptica ili tab. Zatvara ga klik na mapu, × ili Escape.
  if (!$('panel').hidden && e.target.closest('#globe')) {
    $('panel').hidden = true
    $('layers').setAttribute('aria-expanded', 'false')
  }
  // Dugmad filtera se ponovo iscrtaju pri kliku, pa njihov stari element više nije u stranici: to nije klik van spiska.
  if (!$('browser').hidden && e.target.isConnected && !e.target.closest('#browser,#pick')) openBrowser(false)
})
if (matchMedia('(hover: none) and (pointer: coarse)').matches)
  $('hint').textContent = 'Jedan prst pomera · dva prsta zumiraju · nagib je na kompasu'
// Kućica uvek vraća celu Srbiju, i kada je otvoren prikaz koji ide van nje.
$('homebtn').onclick = $('back').onclick = () => WORLD.includes(mode) ? leaveWorld() : frameSerbia()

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
  hold(b, (k) => orbitTo(viewCenter(), camera.heading + D(1.2) * k * +b.dataset.spin, camera.pitch, Cesium.Cartesian3.distance(camera.position, viewCenter()))),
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
    if (!drag) return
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
    // Kad nema šta drugo da se zatvori, Escape vraća sa seoba na Srbiju.
    const busy = birdCard.adding || !$('browser').hidden || !$('card').hidden || !$('panel').hidden || $('nav').classList.contains('open')
    if (birdCard.adding) $('add-layer').focus({ preventScroll: true })
    openAdd(false)
    openBrowser(false)
    dismissCard()
    if (!busy && WORLD.includes(mode)) leaveWorld()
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
  if (layer === RICH || (layer === OBS && on(OBS))) {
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
      return { key: cell, center, title: place + ' · skriveno radi zaštite', body: '<p>eBird za Srbiju ne deli prijave ove osetljive vrste. Vrsta je zabeležena u Srbiji, ali ne pokazujemo gde.</p>' }
    if (layer === OBS && !seen && source !== 'inat' && GEO.spojeno?.includes(id))
      return { key: cell, center, title: place + ' · spojeno sa srodnom vrstom', body: '<p>GBIF ne razdvaja eBird prijave istočne i zapadne sredozemne beloguze. To ne znači da vrsta nije viđena.</p>' }
    if (layer === RICH) return { key: cell, center, title: place + ' · ' + richness()[cell] + (few(richness()[cell]) ? ' vrste' : ' vrsta'), body: richBody(cell) }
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
// Kad posetilac sam zatvori karticu, polje izlazi i iz adrese, pa ga druga sezona ne vraća.
function dismissCard() {
  closeCard()
  if (!spot) return
  spot = null
  address()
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
    dismissCard()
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
  $('card').classList.toggle('anchored', !!pos && !phone.matches)
  placeCard()
  $('card').querySelector('.x').onclick = dismissCard
  spot = mode === RICH && CELL.test(hit.key) ? hit.key : null
  address()
}
// Otvoreno polje ostaje otvoreno kad se promeni doba godine, sa spiskom za taj period.
function openSpot() {
  if (mode !== RICH || !spot) return
  const center = cellCenter(spot)
  const hit = surfaceHit(RICH, center)
  const free = cardFree
  if (hit) openHit(hit, Cesium.Cartesian3.fromDegrees(...center))
  cardFree = free
  placeCard()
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
  // Kartica ne sme da prekrije dugmad za godišnja doba.
  const bar = ($('seasons').hidden ? $('on-map') : $('seasons')).getBoundingClientRect()
  const under = bar.height && x < bar.right && x + cw > bar.left ? bar.bottom + 10 : top + 14
  const y = Math.min(innerHeight - ch - 14, Math.max(under, w.y - ch / 2))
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

// Prikaz iz adrese. Pri povratku kroz istoriju (exact) adresa opisuje sve, a ručno upisana ptica zadržava otvoreno pitanje.
async function goTo(exact) {
  const [k, text] = location.hash.slice(1).split('?')
  if (location.hash === hashNow()) return
  if (k === RICH) {
    if (text || exact) readQuery(text || '', exact)
    return setMode(RICH)
  }
  if (!Object.hasOwn(GEO.birds, k)) return
  if (k !== id || mode === RICH) choose(k)
  if (!text && !exact) return
  const [asked, extras] = readQuery(text || '', exact)
  if (asked !== mode || extras) return setMode(asked, extras)
  tabs()
  draw()
}
window.addEventListener('hashchange', () => goTo(false))
window.addEventListener('popstate', async (e) => {
  if (!e.state?.atlas) return
  restoring = true
  try {
    await goTo(true)
  } finally {
    restoring = false
  }
})
// ---------------------------------------------------------------- početak
document.body.classList.remove('loading')
const [askedLayer, askedExtras] = readQuery(askedQuery)
showBird()
tabs()
draw()
if (mode !== RICH && (askedLayer !== mode || askedExtras)) setMode(askedLayer, askedExtras)
// Uvodni let: iz svemira do Srbije.
camera.setView({ destination: Cesium.Cartesian3.fromDegrees(20.9, 30, 16000000) })
const initialFlight = setTimeout(frame, motion() ? 400 : 0)
window.atlas = { viewer, choose, setMode }
// Provere i alati pregledača koriste ova imena spolja. Spisak obnavlja `python -B alati/globus_imena.py`.
// Stanje se čita kroz getere, da provera vidi tekuću vrednost. Postojeća imena prozora ne diramo.
for (const [name, get] of Object.entries({ $: () => $, ALT_X: () => ALT_X, C: () => C, CELL: () => CELL, CELL_KM: () => CELL_KM, CLASSES: () => CLASSES, CLASS_TONES: () => CLASS_TONES, COVER_CLASSES: () => COVER_CLASSES, D: () => D, EXTRAS: () => EXTRAS, EXTRA_WORDS: () => EXTRA_WORDS, FEW_TONES: () => FEW_TONES, FINE: () => FINE, FLY: () => FLY, GX: () => GX, GY: () => GY, INAT_BLUE: () => INAT_BLUE, INAT_DATA: () => INAT_DATA, INAT_ZERO: () => INAT_ZERO, LAYERS: () => LAYERS, LAYER_NAMES: () => LAYER_NAMES, LAYER_WORDS: () => LAYER_WORDS, MAP_LAYERS: () => MAP_LAYERS, NEST: () => NEST, NO_DATA: () => NO_DATA, OBS: () => OBS, QUIET_NOTE: () => QUIET_NOTE, RICH: () => RICH, RICH_CLASSES: () => RICH_CLASSES, RL: () => RL, SEASON_MONTHS: () => SEASON_MONTHS, SEASON_WORDS: () => SEASON_WORDS, SERBIA_RECT: () => SERBIA_RECT, SHARE_CLASSES: () => SHARE_CLASSES, SHARE_COLORS: () => SHARE_COLORS, SPEEDS: () => SPEEDS, STAT: () => STAT, STOP: () => STOP, TRACK: () => TRACK, TRACKS: () => TRACKS, TRACK_DAYS_PER_S: () => TRACK_DAYS_PER_S, WAYS: () => WAYS, WORLD: () => WORLD, aggregateCache: () => aggregateCache, approximate: () => approximate, b: () => b, birdCard: () => birdCard, both: () => both, bothLater: () => bothLater, boundsOf: () => boundsOf, byCount: () => byCount, camera: () => camera, cardFree: () => cardFree, cellCenter: () => cellCenter, circles: () => circles, classOf: () => classOf, clicks: () => clicks, coarseNote: () => coarseNote, comparing: () => comparing, ctl: () => ctl, date: () => date, documented: () => documented, drawn: () => drawn, eBird: () => eBird, elFocus: () => elFocus, ents: () => ents, esc: () => esc, extraOn: () => extraOn, fate: () => fate, few: () => few, fields: () => fields, fineCache: () => fineCache, fly: () => fly, flyColors: () => flyColors, flyNames: () => flyNames, flyPeriod: () => flyPeriod, fmt: () => fmt, framed: () => framed, framing: () => framing, gbifKey: () => gbifKey, globe: () => globe, grades: () => grades, gridBox: () => gridBox, gridOpen: () => gridOpen, gridSource: () => gridSource, handler: () => handler, hasFly: () => hasFly, hasMigration: () => hasMigration, hasNest: () => hasNest, hasObs: () => hasObs, hasStop: () => hasStop, hashNow: () => hashNow, hoverWait: () => hoverWait, how: () => how, id: () => id, imagery: () => imagery, included: () => included, initialFlight: () => initialFlight, key: () => key, layerHas: () => layerHas, leaveWorld: () => leaveWorld, link: () => link, localized: () => localized, maps: () => maps, method: () => method, methods: () => methods, mode: () => mode, month: () => month, monthCache: () => monthCache, monthNames: () => monthNames, months: () => months, motion: () => motion, namesByCell: () => namesByCell, navAnim: () => navAnim, noMigration: () => noMigration, noTracks: () => noTracks, on: () => on, oneSource: () => oneSource, openAdd: () => openAdd, openBrowser: () => openBrowser, originOf: () => originOf, origins: () => origins, others: () => others, outline: () => outline, overlay: () => overlay, own: () => own, parkAsk: () => parkAsk, parkBody: () => parkBody, periodLabel: () => periodLabel, phone: () => phone, pickedMonths: () => pickedMonths, placeLegend: () => placeLegend, placed: () => placed, polysOf: () => polysOf, previous: () => previous, question: () => question, quiet: () => quiet, ramps: () => ramps, ratio: () => ratio, ready: () => ready, records: () => records, reduced: () => reduced, ref: () => ref, regionAreas: () => regionAreas, regionsKey: () => regionsKey, reportClasses: () => reportClasses, restoring: () => restoring, richBody: () => richBody, richMonthCache: () => richMonthCache, richness: () => richness, sample: () => sample, scene: () => scene, scratch: () => scratch, season: () => season, seasons: () => seasons, seasonsOf: () => seasonsOf, selection: () => selection, serbiaCorners: () => serbiaCorners, share: () => share, shortMonths: () => shortMonths, showBird: () => showBird, shown: () => shown, small: () => small, solo: () => solo, source: () => source, sourceLink: () => sourceLink, spot: () => spot, statusOf: () => statusOf, step: () => step, timer: () => timer, tip: () => tip, title: () => title, trackArchive: () => trackArchive, trackCache: () => trackCache, trackColor: () => trackColor, trackColors: () => trackColors, trackDay: () => trackDay, trackLast: () => trackLast, trackMax: () => trackMax, trackPlaying: () => trackPlaying, trackSel: () => trackSel, trackShown: () => trackShown, trackSpeed: () => trackSpeed, viewOfSerbia: () => viewOfSerbia, viewer: () => viewer, visible: () => visible, waiting: () => waiting, wholeCountry: () => wholeCountry, whyMigrate: () => whyMigrate, zoomBy: () => zoomBy }))
  if (!(name in window)) Object.defineProperty(window, name, { get, configurable: true })
for (const [name, fn] of Object.entries({ addDrawn, address, aggregate, cellAt, cellBody, choose, circleLayer, clearDrawn, clearSel, closeCard, closeLayers, compass, countsOf, dayDate, dismissCard, draw, drawGrid, drawRegions, drawStatus, drawTracks, fadeIn, fadeOut, fillFew, fineOf, firstWay, flyBody, flyRows, frame, frameSerbia, frameTracks, frameWorld, freeArea, gbifUrl, goTo, gridLayer, groundImage, hasTracks, hatch, heights, highlight, hitAt, hold, ibaHit, inPoly, legend, loadTracks, locateIBA, lonLatAt, middleArea, monthStrip, monthTotals, monthlyReports, openHit, openObs, openSpot, orbitTo, outlineOf, panBy, pathOf, pin, placeCard, query, readQuery, regionAt, resetTracks, richMonths, setMode, setOwn, settleSource, stop, surfaceHit, tabs, timeline, tlDay, toggleLayer, totals, trackData, trackOrigins, trackPart, trackSource, trackSummary, trackTip, trackUpto, trackingGuide, trackingScope, turnTo, viewCenter, viewOf }))
  if (!(name in window)) window[name] = fn
}
