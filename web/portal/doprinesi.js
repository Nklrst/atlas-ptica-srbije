'use strict'
{
  const el = id => document.getElementById(id)
  const make = (name, text, attrs = {}) => {
    const n = document.createElement(name)
    if (text !== undefined) n.textContent = text
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    return n
  }
  const svg = (name, attrs, parent) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', name)
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    parent.append(n)
    return n
  }
  const fmt = n => n.toLocaleString('sr-Latn')
  const plural = (n, one, few, many) =>
    n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many
  const MONTHS = 'januar februar mart april maj jun jul avgust septembar oktobar novembar decembar'.split(' ')
  const LIMITS = [1, 10, 100, 1000]
  const LABELS = ['bez prijava', 'manje od 10', '10–99', '100–999', '1.000 i više']
  const level = n => LIMITS.filter(x => n >= x).length
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  const K = Math.cos(44.2 * Math.PI / 180) * 100
  const at = (lon, lat) => [(lon - 18.6) * K, (46.3 - lat) * 100]
  const map = el('mapa')
  map.setAttribute('viewBox', '0 0 325 455')
  const cells = NEZNANJE.polja.map(([id, lon, lat, share, name, side, n, species, hints]) => {
    const [x, y] = at(lon, lat + 0.25)
    const rect = svg('rect', { x: x + 0.6, y: y + 0.6, width: K / 3 - 1.2, height: 23.8, rx: 3 }, map)
    if (share < NEZNANJE.prag) rect.classList.add('edge')
    const cell = { id, lon, lat, share, name, side, n, species, hints, rect, xy: id.split('-').map(Number) }
    rect.addEventListener('click', () => pick(cell))
    return cell
  })
  const byId = new Map(cells.map(c => [c.id, c]))
  svg('path', { d: 'M' + NEZNANJE.okvir.map(p => at(...p).map(v => v.toFixed(1)).join(' ')).join('L') + 'Z', class: 'frame' }, map)
  for (const [name, lon, lat] of [['Novi Sad', 19.84, 45.26], ['Beograd', 20.46, 44.81], ['Kraljevo', 20.69, 43.72], ['Niš', 21.9, 43.32], ['Priština', 21.16, 42.66]]) {
    const [x, y] = at(lon, lat)
    svg('circle', { cx: x, cy: y, r: 2.6, class: 'town' }, map)
    svg('text', { x: x + 5, y: y + 4 }, map).textContent = name
  }
  LABELS.forEach((label, i) => {
    const li = make('li')
    li.append(make('i', undefined, { class: 'k' + i }), label)
    el('skala').append(li)
  })
  const rim = make('li')
  rim.append(make('i', undefined, { class: 'rim' }), 'manje od pola polja je u obuhvatu, ne računamo ga')
  el('skala').append(rim)

  const bars = MONTHS.map((name, i) => {
    const b = make('button', undefined, { type: 'button', value: i })
    b.append(make('i'), make('span', name.slice(0, 3)))
    b.addEventListener('click', () => show(i))
    el('meseci').append(b)
    return b
  })

  let month = new Date().getMonth()
  let chosen
  function item([index, seen, near, months]) {
    const [pid, name, habitat, photo] = NEZNANJE.vrste[index]
    const li = make('li')
    const a = make('a', undefined, { href: pid + '.html' })
    const words = make('span')
    words.append(make('b', name), make('small', seen === near ? 'Ima je u svih ' + near + ' polja unaokolo' : 'Ima je u ' + seen + ' od ' + near + ' polja unaokolo'))
    if (months > 0) {
      const when = make('small', 'Ovde upisana:')
      MONTHS.filter((_, i) => months >> i & 1).forEach((m, i) => when.append(i ? ', ' : ' ', make('span', m.slice(0, 3))))
      words.append(when)
    } else if (months) words.append(make('small', 'Ovde upisana samo na iNaturalistu'))
    if (habitat) words.append(make('small', habitat, { class: 'habitat' }))
    a.append(make('img', undefined, { src: photo, alt: '', width: 56, height: 56, loading: 'lazy' }), words)
    li.append(a)
    return li
  }
  function group(title, text, list) {
    if (!list.length) return []
    const ol = make('ol')
    ol.append(...list.map(item))
    return [make('h5', title), make('p', text, { class: 'note' }), ol]
  }
  function species(cell) {
    const list = cell.hints[month]
    el('vrste').replaceChildren(
      ...group('Nema ih u podacima cele godine', 'Odavde nemamo nijednu njihovu prijavu, ni u jednom mesecu. Ovo je najveća nepoznanica.', (list ?? []).filter(x => !x[3])),
      ...group('Ima ih ovde, ali ne u ovom mesecu', 'Ovde su već upisane u drugo doba godine. Možda su tu i sada, samo ih niko nije upisao.', (list ?? []).filter(x => x[3])))
    el('objasnjenje').textContent = !list
      ? 'Ni u okolnim poljima nema dovoljno prijava za poređenje. Ovde je svaka lista dragocena.'
      : !list.length
        ? 'Sve vrste česte u okolini već su prijavljene ovde u ovom mesecu.'
        : (cell.n[month] ? 'Prijave iznad pripadaju drugim vrstama. ' : '') + 'Vrste ispod nemaju nijednu prijavu odavde u ovom mesecu, a u bar polovini polja unaokolo ih ima.' +
          (cell.n[month] >= 1000 ? ' Ovo polje je dobro istraženo, pa su ovde možda zaista retke.' : '') +
          (cell.share < NEZNANJE.prag ? ' Samo manji deo ovog polja je u obuhvatu mape, pa je manja i šansa da ih ovde neko sretne.' : '')
  }
  function describe() {
    const c = chosen
    const place = el('mesto')
    const n = c.n[month]
    const kinds = c.species[month]
    el('naslov').replaceChildren(make('span', place.value === c.id ? place.selectedOptions[0].text : c.name, { translate: 'no' }), ' ', make('em', c.side), make('small', MONTHS[month]))
    el('stanje').textContent = (n
      ? fmt(n) + ' ' + plural(n, 'prijava', 'prijave', 'prijava') + ' i ' + kinds + ' ' + plural(kinds, 'vrsta', 'vrste', 'vrsta') + ' u ovom mesecu, od 2000. do 2025.'
      : 'Nijedna prijava u ovom mesecu, od 2000. do 2025.')
    // Godišnji prosek bi zavarao: većina prijava je iz poslednjih godina.
    const trips = Math.round(n / 20)
    el('prosek').textContent = n >= 1000 || !n ? '' : (n < 20 ? 'To je manje od jednog izleta sa 20 vrsta.'
      : trips === 1 ? 'To je otprilike jedan izlet sa 20 vrsta.'
        : 'To je otprilike ' + trips + ' izleta sa po 20 vrsta, za svih 26 godina.') + ' Jedan izlet sa 20 vrsta daje 20 prijava.'
    const top = Math.log10(Math.max(...c.n, 10) + 1)
    bars.forEach((b, i) => {
      b.style.setProperty('--h', (Math.log10(c.n[i] + 1) / top).toFixed(3))
      b.firstChild.className = 'k' + level(c.n[i])
      b.setAttribute('aria-pressed', String(i === month))
      b.setAttribute('aria-label', MONTHS[i] + ' · ' + fmt(c.n[i]) + ' ' + plural(c.n[i], 'prijava', 'prijave', 'prijava'))
      b.title = b.getAttribute('aria-label')
    })
    species(c)
    const near = cells
      .filter(x => x !== c && x.share >= NEZNANJE.prag && Math.max(Math.abs(x.xy[0] - c.xy[0]), Math.abs(x.xy[1] - c.xy[1])) <= 2)
      .sort((a, b) => a.n[month] - b.n[month] || b.share - a.share)
      .slice(0, 3)
    el('blizu').replaceChildren(...near.map(x => {
      const b = make('button', undefined, { type: 'button', value: x.id })
      b.append(make('span', x.name, { translate: 'no' }), ' ', make('span', x.side), ' ', make('small', fmt(x.n[month]) + ' ' + plural(x.n[month], 'prijava', 'prijave', 'prijava')))
      b.addEventListener('click', () => pick(x))
      return b
    }))
    const lat = (c.lat + 0.125).toFixed(4)
    const lon = (c.lon + 1 / 6).toFixed(4)
    el('osm').href = 'https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lon + '#map=11/' + lat + '/' + lon
  }
  function remember() {
    history.replaceState(null, '', '#polje-' + chosen.id + '-' + (month + 1))
  }
  function pick(cell, keep) {
    chosen?.rect.classList.remove('on')
    chosen = cell
    cell.rect.classList.add('on')
    map.append(cell.rect, ...map.querySelectorAll('.frame, .town, text'))
    const place = el('mesto')
    // Dva mesta mogu deliti polje: izbor posetioca ostaje, a sa mape se bira mesto po kome polje nosi ime.
    if (place.value !== cell.id) place.selectedIndex = Math.max(0, [...place.options].findIndex(o => o.value === cell.id && o.text === cell.name))
    describe()
    if (!keep) remember()
  }
  function show(value, keep) {
    month = value
    for (const c of cells) c.rect.dataset.k = level(c.n[month])
    if (chosen) describe()
    if (chosen && !keep) remember()
  }
  el('mesto').addEventListener('change', e => {
    const cell = byId.get(e.target.value)
    if (cell) pick(cell)
  })
  function open() {
    const m = /^#polje-(\d+-\d+)-(\d+)$/.exec(location.hash)
    const cell = m && byId.get(m[1])
    if (!cell || m[2] < 1 || m[2] > 12) return false
    show(m[2] - 1, true)
    pick(cell, true)
    el('izlet').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
    return true
  }
  if (!open()) {
    show(month, true)
    // Početno polje: najmanje prijava ovog meseca, a okolina daje spisak.
    const start = cells.filter(c => c.share > 0.9 && c.hints[month]?.length).sort((a, b) => a.n[month] - b.n[month])[0]
    pick(start ?? cells[0], true)
  }
  addEventListener('hashchange', open)
}
