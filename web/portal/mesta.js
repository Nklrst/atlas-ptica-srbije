'use strict'
{
  const el = (id) => document.getElementById(id)
  const make = (name, text, attrs = {}) => {
    const n = document.createElement(name)
    if (text !== undefined) n.textContent = text
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    return n
  }
  const english = document.documentElement.lang === 'en'
  const less = matchMedia('(prefers-reduced-motion: reduce)')
  // Iste boje su u legendi: mesta.css za svetlu, tema.css za tamnu temu.
  const LIGHT = { np: '#1c6b3c', rez: '#c0452b', pp: '#7ba428', pio: '#d99a1c', zs: '#8a5bb5', sp: '#7c7f86' }
  const DARK = { np: '#45b374', rez: '#e8755a', pp: '#a9d04f', pio: '#efb944', zs: '#b892e2', sp: '#a9adb5' }
  const dark = () => document.documentElement.dataset.tema === 'tamna'
  const state = el('mapa-stanje')
  const info = el('podrucje')
  const boxes = [...document.querySelectorAll('[data-sloj]')]
  const cards = [...document.querySelectorAll('.place')]
  const visible = (name) => boxes.find((b) => b.dataset.sloj === name).checked
  const pins = new Map()
  const diamonds = []
  let map

  const row = (dl, name, value, own) => value && dl.append(make('dt', name), make('dd', value, own ? { translate: 'no' } : {}))
  const hectares = (n) => (n < 1 ? n.toLocaleString('sr-Latn', { maximumFractionDigits: 2 }) : Math.round(n).toLocaleString('sr-Latn')) + ' ha'

  function show(items) {
    const close = make('button', '✕', { type: 'button', class: 'close', 'aria-label': 'Zatvori' })
    close.addEventListener('click', () => (info.hidden = true))
    info.replaceChildren(close, ...items)
    info.hidden = false
    if (matchMedia('(max-width: 900px)').matches) info.scrollIntoView({ block: 'nearest', behavior: less.matches ? 'auto' : 'smooth' })
    else info.parentElement.scrollTo({ top: 0, behavior: less.matches ? 'auto' : 'smooth' })
  }
  function area(p) {
    const box = make('article')
    const [type, meaning] = MESTA.tipovi[p.t]
    const dl = make('dl')
    row(dl, 'Površina', p.ha ? hectares(p.ha) : hectares(p.m))
    if (!p.ha) row(dl, 'Napomena', 'Površina je izmerena sa mape, jer se zapis u registru ne slaže sa granicom.')
    row(dl, 'Prvi put zaštićeno', p.y, true)
    row(dl, 'Opštine', p.o, true)
    row(dl, 'Upravljač', p.u, true)
    if (p.mine) row(dl, 'Oprez', 'Moguće su mine. Raspitajte se lokalno pre izlaska i ne skrećite sa puta.')
    box.append(make('small', type), make('h3', p.n, { translate: 'no' }), make('p', meaning), dl)
    return box
  }
  function wetland([number, name, year, size]) {
    const box = make('article')
    const dl = make('dl')
    row(dl, 'Na spisku od', year, true)
    row(dl, 'Površina', hectares(size))
    const source = make('p')
    source.append(make('a', 'Ramsarska baza ↗', { href: 'https://rsis.ramsar.org/ris/' + number, target: '_blank', rel: 'noopener' }))
    box.append(make('small', 'Ramsarsko područje'), make('h3', name, { translate: 'no' }), make('p', 'Tačka je središte područja. Granica se ne poklapa uvek sa granicom rezervata.'), dl, source)
    return box
  }
  function important(name) {
    const box = make('article')
    box.append(make('small', 'IBA područje'), make('h3', name, { translate: 'no' }), make('p', 'Važno za ptice prema ornitolozima. Sama oznaka nije zaštita po zakonu. Tačka može da odstupa više kilometara.'))
    return box
  }

  function choose(id, fly) {
    for (const [key, pin] of pins) pin.classList.toggle('on', key === id)
    const place = MESTA.mesta.find((m) => m[0] === id)
    if (map && place && fly) map.flyTo({ center: [place[2], place[3]], zoom: Math.max(map.getZoom(), 10.5), duration: less.matches ? 0 : 1400 })
  }
  // Jedna kartica se širi dok se druga skuplja. Oba pokreta i položaj spiska vodi isti sat, pa izabrana kartica ne skače.
  const MOVE = 600
  const side = info.parentElement
  const more = (card) => card.querySelector('.more')
  let current = null
  let frame = 0
  function rest(card) {
    more(card).style.height = more(card).style.opacity = ''
    card.classList.remove('zatvara')
    if (card !== current) card.open = false
  }
  function select(card, top = card.getBoundingClientRect().top) {
    cancelAnimationFrame(frame)
    const opening = card !== current
    current = opening ? card : null
    choose(opening ? card.dataset.id : null)
    if (opening) history.replaceState(null, '', '#' + card.id)
    const moving = cards.filter((c) => c.open || c === card).map((c) => {
      const box = more(c)
      const from = c.open ? box.getBoundingClientRect().height : 0
      c.classList.toggle('zatvara', c !== current)
      c.open = true
      box.style.height = ''
      const full = box.getBoundingClientRect().height
      return { c, box, from, to: c === current ? full : 0, full }
    })
    const finish = () => {
      moving.forEach((m) => rest(m.c))
      if (opening) choose(card.dataset.id, true)
    }
    if (less.matches) {
      finish()
      if (opening) card.scrollIntoView({ block: 'nearest' })
      return
    }
    const wide = getComputedStyle(side).overflowY !== 'visible'
    const box = wide ? side.getBoundingClientRect() : { top: 0, bottom: innerHeight }
    const view = { top: Math.max(box.top, 0), bottom: Math.min(box.bottom, innerHeight) }
    const own = moving.find((m) => m.c === card)
    const height = card.getBoundingClientRect().height - own.full + own.to
    const goal = Math.max(view.top + 6, Math.min(top, view.bottom - 6 - height))
    let start
    let steer = true
    const letGo = () => (steer = false)
    for (const type of ['wheel', 'touchmove']) addEventListener(type, letGo, { passive: true, once: true })
    const step = (now) => {
      start ??= now
      // Vreme kadra može biti malo pre početka, zato ne ispod nule.
      const t = Math.min(1, Math.max(0, (now - start) / MOVE))
      const e = (1 - Math.cos(Math.PI * t)) / 2
      for (const m of moving) {
        const h = m.from + (m.to - m.from) * e
        m.box.style.height = h + 'px'
        m.box.style.opacity = m.full ? h / m.full : 1
      }
      if (steer) (wide ? side : window).scrollBy({ top: card.getBoundingClientRect().top - (top + (goal - top) * e), behavior: 'instant' })
      if (t < 1) frame = requestAnimationFrame(step)
      else {
        for (const type of ['wheel', 'touchmove']) removeEventListener(type, letGo)
        finish()
      }
    }
    // Prvi korak odmah, da se puna visina ne vidi ni jedan kadar.
    step(performance.now())
  }
  for (const card of cards) {
    card.querySelector('summary').addEventListener('click', (e) => {
      e.preventDefault()
      select(card)
    })
    // Pretraga u pregledaču i adresa mogu same da otvore karticu.
    card.addEventListener('toggle', () => {
      if (!card.open || card === current || card.classList.contains('zatvara')) return
      cancelAnimationFrame(frame)
      current = card
      cards.forEach(rest)
      choose(card.dataset.id, true)
    })
  }
  function open(id, now) {
    const card = cards.find((c) => c.dataset.id === id)
    if (!card) return
    const top = card.getBoundingClientRect().top
    info.hidden = true
    if (now) {
      card.open = true
      requestAnimationFrame(() => card.scrollIntoView({ block: 'nearest' }))
    } else if (card !== current) select(card, top)
  }

  function layers() {
    const kinds = Object.keys(LIGHT).filter(visible)
    for (const id of ['povrsina', 'ivica', 'tacke']) if (map.getLayer(id)) map.setFilter(id, ['all', [id === 'tacke' ? '==' : '!=', ['geometry-type'], 'Point'], ['in', ['get', 'g'], ['literal', kinds]]])
    if (map.getLayer('iba')) map.setLayoutProperty('iba', 'visibility', visible('iba') ? 'visible' : 'none')
    for (const pin of pins.values()) pin.hidden = !visible('mesta')
    for (const d of diamonds) d.hidden = !visible('ramsar')
  }

  const load = (name, src) =>
    new Promise((ok, fail) => {
      const n = name === 'script' ? make('script', undefined, { src }) : make('link', undefined, { rel: 'stylesheet', href: src })
      n.addEventListener('load', ok)
      n.addEventListener('error', () => fail(new Error(src)))
      document.head.append(n)
    })
  // Mala mesta u OpenStreetMap-u često imaju samo ćirilični naziv. Mapa ga ispisuje latinicom.
  const LETTERS = Object.entries({ а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'đ', е: 'e', ж: 'ž', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'ć', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'č', џ: 'dž', ш: 'š' })
    .flatMap(([from, to]) => [[from, to], [from.toUpperCase(), to[0].toUpperCase() + to.slice(1)]])
  const inLatin = (name) => LETTERS.reduce((text, [from, to]) => ['join', ['split', text, from], to], ['to-string', name])
  // Podloga može da izostane. Granice i mesta su naši fajlovi i tada ostaju vidljivi.
  async function base() {
    try {
      const reply = await fetch('https://tiles.openfreemap.org/styles/' + (dark() ? 'dark' : 'positron'), { signal: AbortSignal.timeout(8000) })
      if (!reply.ok) throw new Error(reply.status)
      const style = await reply.json()
      // Tamna podloga je skoro crna i bez boje. Ovde dobija tonove sajta i čitljive nazive.
      if (dark()) for (const l of style.layers) {
        l.paint ??= {}
        if (l.type === 'background') l.paint['background-color'] = '#16221e'
        else if (l.type === 'fill' && l.id.startsWith('water')) l.paint['fill-color'] = '#23404b'
        else if (l.type === 'line' && l.id.startsWith('waterway')) l.paint['line-color'] = '#2f5563'
        else if (l.type === 'line' && l.id.startsWith('boundary')) l.paint['line-color'] = '#7f978b'
        else if (l.type === 'symbol' && l.paint['text-color']) Object.assign(l.paint, { 'text-color': '#c3d1c8', 'text-halo-color': '#101a17' })
      }
      const latin = ['coalesce', ['get', 'name:sr-Latn'], ['get', 'name:latin'], ['get', 'name']]
      // Kad nema engleskog naziva, name_en je domaći naziv, često ćirilicom.
      const label = english ? ['case', ['all', ['has', 'name_en'], ['!=', ['get', 'name_en'], ['get', 'name']]], ['get', 'name_en'], latin] : latin
      for (const l of style.layers) if (l.type === 'symbol' && JSON.stringify(l.layout?.['text-field'] ?? '').includes('name')) l.layout['text-field'] = inLatin(label)
      return [style, '']
    } catch {
      return [{ version: 8, sources: {}, layers: [{ id: 'pozadina', type: 'background', paint: { 'background-color': dark() ? '#121e1a' : '#e9eee7' } }] }, 'Podloga nije dostupna. Mesta i granice se i dalje vide.']
    }
  }
  // Polje sa strane „Učestvujte“: #polje-59-177. Ista mreža kao u alati/polja_ebird.py.
  function field() {
    const m = /^#polje-(\d+)-(\d+)$/.exec(location.hash)
    if (!m) return
    const [x, y] = [+m[1], +m[2]]
    if (x < 56 || x > 69 || y < 167 || y > 185) return
    return [[x / 3, y / 4], [(x + 1) / 3, (y + 1) / 4]]
  }
  async function start() {
    const [[style, problem], borders] = await Promise.all([
      base(),
      fetch('mesta-granice.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))),
      load('script', 'maplibre-gl.js'),
      load('link', 'maplibre-gl.css'),
    ])
    map = new maplibregl.Map({
      container: 'mapa-mesta', style, bounds: [[18.8, 42.2], [23.0, 46.2]], fitBoundsOptions: { padding: 12 }, minZoom: 5, maxZoom: 16,
      maxBounds: [[14, 39], [28, 49]], cooperativeGestures: matchMedia('(pointer: coarse), (max-width: 900px)').matches, dragRotate: false, pitchWithRotate: false, attributionControl: false,
      locale: english ? { 'CooperativeGesturesHandler.MobileHelpText': 'Use two fingers to move the map' } : {
        'NavigationControl.ZoomIn': 'Približi', 'NavigationControl.ZoomOut': 'Udalji', 'Map.Title': 'Mapa', 'AttributionControl.ToggleAttribution': 'Izvori mape',
        'CooperativeGesturesHandler.MobileHelpText': 'Pomerajte mapu sa dva prsta',
        'CooperativeGesturesHandler.WindowsHelpText': 'Za zum držite Ctrl i okrećite točkić', 'CooperativeGesturesHandler.MacHelpText': 'Za zum držite ⌘ i okrećite točkić',
      },
    })
    map.touchZoomRotate.disableRotation()
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }))
    map.addControl(new maplibregl.AttributionControl({ compact: matchMedia('(max-width: 900px)').matches, customAttribution: '<a href="https://doi.org/10.2909/028003e7-7585-4d69-92fc-7f81e0cc2340" target="_blank" rel="noopener">© EEA, NatDA v24</a>, CC BY 4.0' }))
    await new Promise((ok) => map.once('style.load', ok))
    // Promena teme menja podlogu, a sa njom nestaje i sve što je na nju dodato. Zato se slojevi crtaju iz ove funkcije.
    const draw = () => {
      const color = ['match', ['get', 'g'], ...Object.entries(dark() ? DARK : LIGHT).flat(), '#777777']
      map.addSource('zastita', { type: 'geojson', data: borders })
      map.addSource('iba', { type: 'geojson', data: { type: 'FeatureCollection', features: MESTA.iba.map(([name, lon, lat]) => ({ type: 'Feature', properties: { name }, geometry: { type: 'Point', coordinates: [lon, lat] } })) } })
      const under = map.getStyle().layers.find((l) => l.type === 'symbol')?.id
      map.addLayer({ id: 'povrsina', type: 'fill', source: 'zastita', paint: { 'fill-color': color, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.5, 12, 0.28] } }, under)
      map.addLayer({ id: 'ivica', type: 'line', source: 'zastita', paint: { 'line-color': color, 'line-width': ['interpolate', ['linear'], ['zoom'], 7, 1, 12, 2.5] } }, under)
      map.addLayer({ id: 'tacke', type: 'circle', source: 'zastita', paint: { 'circle-color': color, 'circle-radius': 5, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } })
      map.addLayer({ id: 'iba', type: 'circle', source: 'iba', paint: { 'circle-color': dark() ? '#121e1a' : '#fff', 'circle-opacity': 0.75, 'circle-radius': 7, 'circle-stroke-color': dark() ? '#fff' : '#123c33', 'circle-stroke-width': 2 } })
    }
    draw()
    MESTA.mesta.forEach(([id, name, lon, lat], i) => {
      const pin = make('button', String(i + 1), { type: 'button', class: 'pin', 'aria-label': i + 1 + '. ' + name, title: name })
      pin.addEventListener('click', (e) => {
        e.stopPropagation()
        open(id)
      })
      new maplibregl.Marker({ element: pin }).setLngLat([lon, lat]).addTo(map)
      pins.set(id, pin)
    })
    for (const r of MESTA.ramsar) {
      const d = make('button', undefined, { type: 'button', class: 'diamond', 'aria-label': 'Ramsar · ' + r[1], title: r[1] })
      d.addEventListener('click', (e) => {
        e.stopPropagation()
        show([wetland(r)])
      })
      // Gde postoji i mesto za posmatranje, broj bi prekrio oznaku, pa ona stoji uz njega.
      new maplibregl.Marker({ element: d, offset: r[6] ? [19, -19] : [0, 0] }).setLngLat([r[4], r[5]]).addTo(map)
      diamonds.push(d)
    }
    const hit = (point) => {
      if (!map.getLayer('povrsina')) return []
      const near = [[point.x - 5, point.y - 5], [point.x + 5, point.y + 5]]
      return [...map.queryRenderedFeatures(near, { layers: ['iba', 'tacke'] }), ...map.queryRenderedFeatures(point, { layers: ['povrsina'] })]
    }
    map.on('click', (e) => {
      const seen = new Set()
      const found = hit(e.point).filter((f) => {
        const key = f.properties.n ?? 'iba ' + f.properties.name
        return !seen.has(key) && seen.add(key)
      })
      if (found.length) show(found.map((f) => (f.layer.id === 'iba' ? important(f.properties.name) : area(f.properties))))
      else info.hidden = true
    })
    map.on('mousemove', (e) => (map.getCanvas().style.cursor = hit(e.point).length ? 'pointer' : ''))
    for (const b of boxes) b.addEventListener('change', layers)
    layers()
    state.textContent = problem
    const frame = () => {
      const cell = field()
      if (!cell) return
      const [[west, south], [east, north]] = cell
      const shape = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[west, south], [east, south], [east, north], [west, north], [west, south]]] } }
      if (map.getSource('polje')) map.getSource('polje').setData(shape)
      else {
        map.addSource('polje', { type: 'geojson', data: shape })
        map.addLayer({ id: 'polje', type: 'line', source: 'polje', paint: { 'line-color': dark() ? '#ff9a4d' : '#b4571a', 'line-width': 4 } })
      }
      map.fitBounds(cell, { padding: 34, duration: 0 })
      state.textContent = 'Okvir je polje koje ste izabrali, oko 27 × 28 km. Računa se svako mesto unutar njega.'
    }
    frame()
    addEventListener('hashchange', frame)
    document.addEventListener('tema', async () => {
      const wanted = dark()
      const [next, note] = await base()
      if (wanted !== dark()) return
      map.once('style.load', () => {
        draw()
        layers()
        state.textContent = note
        const view = [map.getCenter(), map.getZoom()]
        frame()
        map.jumpTo({ center: view[0], zoom: view[1] })
      })
      map.setStyle(next, { diff: false })
    })
    const chosen = cards.find((c) => c.open)
    if (chosen) choose(chosen.dataset.id, true)
    // Spremno je kada su iscrtane naše granice, ma šta se dešavalo sa podlogom.
    const drawn = () => {
      if (!map.isSourceLoaded('zastita')) return
      map.off('render', drawn)
      el('mapa-mesta').dataset.spremno = '1'
    }
    map.on('render', drawn)
  }
  const watcher = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return
    watcher.disconnect()
    start().catch((e) => {
      console.warn(e)
      state.textContent = 'Mapa nije učitana. Spisak mesta radi i bez nje.'
    })
  }, { rootMargin: '600px' })
  watcher.observe(el('mapa-mesta'))

  const follow = () => {
    const id = /^#mesto-(.+)$/.exec(location.hash)?.[1]
    if (id) open(id, true)
    if (field()) el('mapa-mesta').scrollIntoView({ block: 'center' })
  }
  addEventListener('hashchange', follow)
  follow()
}
