'use strict'
// Najnovije prijave ptica sa iNaturalista, pravo iz pregledača. Bez ključa i bez čuvanja kod nas.
// <div data-uzivo></div> su sve vrste, a UZIVO (uzivo-vrste.js) je spisak onih koje smeju da se prikažu.
// <div data-nedavno="891696"></div> je jedna vrsta po broju sa iNaturalista (alati/inat_taksoni.py). Osetljive vrste
// ga nemaju. Pretraga po nazivu tamo meša vrste, pa se ne koristi.
{
  const API = 'https://api.inaturalist.org/v2/observations'
  const OPEN = 'cc0,cc-by,cc-by-nc'
  // Srbija (7147) i Kosovo (10298) su na iNaturalistu dva odvojena mesta. Zajedno su obuhvat sajta.
  const COMMON = { taxon_id: 3, place_id: '7147,10298', quality_grade: 'research' }
  const PROJECT = 321019 // Atlas ptica Srbije: sve prijave ptica iz Srbije i sa Kosova koje imaju snimak, datum i mesto
  const SHOWN = 7 // prva je velika, pa mreža ostaje puna
  const PER_PERSON = 2
  const MAX_PAGES = 12
  const MAX_M = 14000 // isto pravilo kao u alati/prijave_inat.py
  const en = document.documentElement.lang === 'en'
  const make = (name, text, attrs = {}) => {
    const n = document.createElement(name)
    if (text !== undefined) n.textContent = text
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    return n
  }
  const day = text => {
    const [y, m, d] = text.split('-').map(Number)
    return en ? new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : d + '. ' + m + '. ' + y + '.'
  }
  const fieldOf = o => {
    if (o.obscured || !o.location || o.positional_accuracy > MAX_M) return
    const [lat, lon] = o.location.split(',').map(Number)
    return Math.floor(lon * 3) + '-' + Math.floor(lat * 4)
  }
  const binomial = o => (o.taxon?.name ?? '').toLowerCase().split(' ').slice(0, 2).join(' ')

  const plural = (n, one, few, many) =>
    n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many
  // Prikaz stiže posle skoka na odeljak ispod njega, pa bi ga gurnuo sa ekrana.
  // Dok posetilac sam ne pomeri stranu, vraćamo ga na odeljak koji je izabrao.
  let aim
  const jump = hash => (aim = document.getElementById(hash.startsWith('#polje-') ? 'izlet' : hash.slice(1)))
  for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(type, () => (aim = null), { passive: true })
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#"]')
    if (a) jump(a.hash)
  })
  addEventListener('hashchange', () => jump(location.hash))
  jump(location.hash)
  const steady = () => aim?.scrollIntoView({ behavior: 'instant' })
  // Oznake sa iNaturalista: uginula ptica, ili samo pero, izmet, trag, kost, linjanje i jaje.
  const NOT_LIVE = [19, 23, 25, 26, 27, 28, 30]
  const live = o => !o.annotations?.some(x => NOT_LIVE.includes(x.controlled_value_id))
  const openPhoto = o => o.photos.find(p => p.license_code && p.url.startsWith('https://inaturalist-open-data.s3.amazonaws.com/'))

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  // Broj odbroji do prave vrednosti. Čitaču ekrana i skrivenoj kartici odmah stoji konačan.
  function number(node, value) {
    const fmt = v => v.toLocaleString(en ? 'en' : 'sr-Latn')
    node.textContent = fmt(value)
    if (calm || document.hidden) return
    const start = performance.now()
    const tick = t => {
      const p = Math.min(1, Math.max(0, (t - start) / 1100))
      node.textContent = fmt(Math.round(value * (1 - (1 - p) ** 3)))
      if (p < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  async function ask(params, fields, path = '') {
    const url = API + path + '?' + new URLSearchParams({ ...params, fields })
    const key = 'uzivo ' + url
    try {
      const kept = JSON.parse(sessionStorage.getItem(key))
      if (kept && Date.now() - kept.at < 600000) return kept.data
    } catch {}
    const answer = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000) })
    if (!answer.ok) throw new Error('iNaturalist ' + answer.status)
    const data = await answer.json()
    if (!Array.isArray(data.results)) throw new Error('iNaturalist: neočekivan odgovor')
    try {
      sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data }))
    } catch {}
    return data
  }

  // Sve strane jednog upita. Red po broju prijave je stalan, pa se na prelazu strana ništa ne gubi.
  // Nepotpun zbir ne prikazujemo, pa tada nema odgovora.
  async function every(params, fields) {
    const all = []
    for (let page = 1, total = 1; all.length < total; page++) {
      if (page > MAX_PAGES) return
      const data = await ask({ ...COMMON, ...params, order_by: 'id', order: 'asc', per_page: 200, page }, fields)
      total = data.total_results
      if (!data.results.length && all.length < total) return
      all.push(...data.results)
    }
    return all
  }

  function item(o, size) {
    const [pid, name] = UZIVO[binomial(o)]
    const photo = openPhoto(o)
    if (!photo) return
    const li = make('li')
    const page = 'https://www.inaturalist.org/observations/' + Number(o.id)
    const a = make('a', undefined, { href: page, target: '_blank', rel: 'noopener', tabindex: -1, 'aria-hidden': 'true' })
    a.append(make('img', undefined, { src: photo.url.replace('/square.', '/' + size + '.'), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }))
    const words = make('div')
    const seenOn = make('small')
    seenOn.append(make('span', 'Viđena'), ' ', make('span', day(o.observed_on), { translate: 'no' }))
    words.append(make('a', name, { href: pid + '.html' }), seenOn)
    const place = typeof NEZNANJE === 'undefined' ? undefined : NEZNANJE.polja.find(f => f[0] === fieldOf(o))
    if (place) {
      const where = make('small')
      where.append(make('span', place[4], { translate: 'no' }), ' ', make('span', place[5]))
      words.append(where)
    }
    const by = make('small')
    by.append(make('span', o.user.name || o.user.login, { translate: 'no' }), ' · ', make('span', photo.license_code === 'cc0' ? 'CC0' : photo.license_code.toUpperCase().replace('CC-', 'CC '), { translate: 'no' }), ' · ')
    by.append(make('a', 'Prijava ↗', { href: page, class: 'out', target: '_blank', rel: 'noopener' }))
    words.append(by)
    li.append(a, words)
    return li
  }

  async function latest(box) {
    box.replaceChildren(make('p', 'Učitavamo sa iNaturalista…', { class: 'note' }))
    try {
      const data = await ask(
        { ...COMMON, license: OPEN, photo_license: OPEN, order_by: 'created_at', order: 'desc', per_page: 80 },
        '(id:!t,observed_on:!t,obscured:!t,location:!t,positional_accuracy:!t,taxon:(name:!t),user:(login:!t,name:!t),photos:(url:!t,license_code:!t),annotations:(controlled_value_id:!t))')
      const seen = new Set()
      const people = new Map()
      const list = make('ol', undefined, { class: 'live' })
      for (const o of data.results) {
        const name = binomial(o)
        // Sakriveno mesto znači da posmatrač ili iNaturalist štite pticu, pa je ne ističemo.
        if (list.children.length >= SHOWN || !UZIVO[name] || o.obscured || !o.observed_on || !live(o) || seen.has(name) || people.get(o.user.login) >= PER_PERSON) continue
        const li = item(o, list.children.length ? 'small' : 'medium')
        if (!li) continue
        seen.add(name)
        people.set(o.user.login, (people.get(o.user.login) ?? 0) + 1)
        list.append(li)
      }
      box.replaceChildren(list.children.length ? list : make('p', 'Trenutno nema prijava koje možemo da prikažemo.', { class: 'note' }))
      steady()
      const sum = document.getElementById('uzivo-mesec')
      if (sum) month(sum)
    } catch {
      const p = make('p', undefined, { class: 'protected' })
      const again = make('button', 'Pokušaj ponovo', { type: 'button' })
      again.addEventListener('click', () => latest(box))
      p.append(make('span', 'iNaturalist trenutno ne odgovara. Ostatak strane radi bez njega.'), ' ', again)
      box.replaceChildren(p)
      steady()
    }
  }

  // Jedna vrsta u poslednjih 12 meseci. Oba jezika su ovde, jer strane vrsta nemaju rečnik (docs/PREVOD.md).
  const T = en
    ? { load: 'Loading from iNaturalist…', none: 'No confirmed records in the past 12 months. This alone does not mean the bird is absent: few records from Serbia reach iNaturalist.',
        fresh: n => `${n} new ${n === 1 ? 'record' : 'records'} on iNaturalist`, since: y => ` after ${y}. They are not yet in the annual data. A blue circle is a cell with at least one. We do not add them to the green cells.`,
        lost: n => ` ${n} ${n === 1 ? 'has' : 'have'} no precise enough location, so ${n === 1 ? 'it is' : 'they are'} not on the map.`,
        other: 'None of the records from the past 12 months is of the kind we count here.', latest: 'Latest: ', photos: 'None of them has a photo we may show here.', all: 'All records on iNaturalist ↗', one: 'Record ↗', no: 'iNaturalist is not responding right now. The rest of the page works without it.', again: 'Try again',
        sides: { severno: 'north', severoistočno: 'northeast', istočno: 'east', jugoistočno: 'southeast', južno: 'south', jugozapadno: 'southwest', zapadno: 'west', severozapadno: 'northwest' } }
    : { load: 'Učitavamo sa iNaturalista…', none: 'Nema potvrđenih prijava u poslednjih 12 meseci. To samo po sebi ne znači da ptice nema: na iNaturalist iz Srbije stiže malo prijava.',
        fresh: n => `${n} ${plural(n, 'nov nalaz', 'nova nalaza', 'novih nalaza')} sa iNaturalista`, since: y => ` posle ${y}. Još ih nema u godišnjim podacima. Plavi krug je polje sa bar jednim. Ne sabiramo ih sa zelenim poljima.`,
        lost: n => ` Bez dovoljno tačnog mesta, pa zato nije na mapi: ${n}.`,
        other: 'U poslednjih 12 meseci nema prijava koje ovde brojimo.', latest: 'Najnovija: ', photos: 'Nijedna nema fotografiju koju smemo da prikažemo.', all: 'Sve prijave na iNaturalistu ↗', one: 'Prijava ↗', no: 'iNaturalist trenutno ne odgovara. Ostatak strane radi bez njega.', again: 'Pokušaj ponovo' }
  const date = text => day(text).replaceAll(' ', '\u00a0')
  const counted = n => en ? n.toLocaleString('en') + (n === 1 ? ' confirmed record' : ' confirmed records')
    : n.toLocaleString('sr-Latn') + ' ' + plural(n, 'potvrđena prijava', 'potvrđene prijave', 'potvrđenih prijava')
  const placeOf = o => {
    const near = typeof UZIVO_POLJA === 'undefined' ? undefined : UZIVO_POLJA[fieldOf(o)]
    return near && near[0] + (near[1] ? ', ' + (T.sides?.[near[1]] ?? near[1]) : '')
  }

  // Isti nalazi na maloj mapi (alati/mala_mapa.py): samo posle poslednje godine u godišnjim podacima, i samo kao polje.
  function onMap(open) {
    const note = document.querySelector('.sveze')
    const map = document.querySelector('.mala-mapa svg')
    if (!note || !map) return
    map.querySelector('.krugovi')?.remove()
    const fresh = open.filter(o => o.observed_on.slice(0, 4) > note.dataset.posle)
    if (!fresh.length) return note.replaceChildren()
    const cells = new Set(fresh.map(fieldOf).filter(id => typeof UZIVO_POLJA !== 'undefined' && UZIVO_POLJA[id]))
    const lost = fresh.filter(o => !cells.has(fieldOf(o))).length
    const svg = name => document.createElementNS('http://www.w3.org/2000/svg', name)
    const land = map.querySelector('.zemlja')
    const group = svg('g')
    group.setAttribute('class', 'krugovi')
    // Isti račun kao u alati/mala_mapa.py. Uz granicu krug stoji na delu polja koji je u Srbiji.
    const K = Math.cos(44.2 * Math.PI / 180) * 100
    for (const id of cells) {
      const [x, y] = id.split('-').map(Number)
      const inside = []
      for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) {
        const p = map.createSVGPoint()
        p.x = ((x + i / 10) / 3 - 18.6) * K
        p.y = (46.3 - (y + j / 10) / 4) * 100
        if (land.isPointInFill(p)) inside.push(p)
      }
      const from = (list, x, y) => list.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
      const middle = k => inside.reduce((sum, p) => sum + p[k], 0) / inside.length
      // Od polja kome je u Srbiji samo uzan rub ostaje najbliža tačka granice.
      const spot = inside.length ? from(inside, middle('x'), middle('y'))
        : from(Array.from({ length: 400 }, (_, i) => land.getPointAtLength(land.getTotalLength() * i / 400)), ((x + .5) / 3 - 18.6) * K, (46.3 - (y + .5) / 4) * 100)
      const c = svg('circle')
      c.setAttribute('cx', spot.x)
      c.setAttribute('cy', spot.y)
      c.setAttribute('r', 6)
      group.append(c)
    }
    map.append(group)
    note.replaceChildren(make('i'), make('b', T.fresh(fresh.length)), T.since(note.dataset.posle) + (lost ? T.lost(lost) : ''))
  }

  async function recent(box) {
    box.replaceChildren(make('p', T.load))
    const from = new Date()
    from.setFullYear(from.getFullYear() - 1)
    const since = [from.getFullYear(), from.getMonth() + 1, from.getDate()].map(x => String(x).padStart(2, '0')).join('-')
    // Plavi krugovi ostaju na mapi dok nalaz ne uđe u godišnje podatke, a to ume da traje duže od 12 meseci.
    const last = document.querySelector('.sveze')?.dataset.posle
    const start = last ? [since, Number(last) + 1 + '-01-01'].sort()[0] : since
    const taxon = Number(box.dataset.nedavno)
    try {
      const all = await every({ taxon_id: taxon, d1: start },
        '(id:!t,observed_on:!t,obscured:!t,license_code:!t,location:!t,positional_accuracy:!t,user:(login:!t,name:!t),photos:(url:!t,license_code:!t),annotations:(controlled_value_id:!t))')
      if (!all) throw new Error('iNaturalist: nepotpun odgovor')
      // Sakriveno mesto znači da posmatrač ili iNaturalist štite pticu, pa je ne ističemo. Broj i spisak su iz istog
      // skupa: zbir koji daje iNaturalist ima i uginule ptice, pera i skrivena mesta.
      const found = all.filter(o => !o.obscured && o.observed_on && live(o))
        .sort((a, b) => b.observed_on.localeCompare(a.observed_on) || b.id - a.id)
      onMap(found)
      if (!all.some(o => o.observed_on >= since)) {
        box.replaceChildren(make('p', T.none))
        return steady()
      }
      const open = found.filter(o => o.observed_on >= since)
      const people = new Map()
      const list = make('ol')
      for (const o of open) {
        const photo = openPhoto(o)
        if (list.children.length === 4) break
        if (!photo || !OPEN.split(',').includes(o.license_code) || !OPEN.split(',').includes(photo.license_code) || people.get(o.user.login) >= PER_PERSON) continue
        people.set(o.user.login, (people.get(o.user.login) ?? 0) + 1)
        const page = 'https://www.inaturalist.org/observations/' + Number(o.id)
        const li = make('li')
        const a = make('a', undefined, { href: page, target: '_blank', rel: 'noopener', tabindex: -1, 'aria-hidden': 'true' })
        a.append(make('img', undefined, { src: photo.url.replace('/square.', '/medium.'), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }))
        li.append(a, make('b', date(o.observed_on)))
        const place = placeOf(o)
        if (place) li.append(make('small', place))
        const by = make('small', (o.user.name || o.user.login) + ' · ' + (photo.license_code === 'cc0' ? 'CC0' : photo.license_code.toUpperCase().replace('CC-', 'CC ')) + ' · ')
        by.append(make('a', T.one, { href: page, target: '_blank', rel: 'noopener' }))
        li.append(by)
        list.append(li)
      }
      const sum = make('p')
      if (open.length) sum.append(make('b', counted(open.length)), '. ' + T.latest + date(open[0].observed_on).replace(/\.$/, '') + '. ' + (list.children.length ? '' : T.photos))
      else sum.append(T.other)
      const more = make('p')
      more.append(make('a', T.all, { href: 'https://www.inaturalist.org/observations?' + new URLSearchParams({ place_id: COMMON.place_id, quality_grade: 'research', taxon_id: taxon }), target: '_blank', rel: 'noopener' }))
      box.replaceChildren(sum, ...(list.children.length ? [list] : []), more)
    } catch {
      const again = make('button', T.again, { type: 'button' })
      again.addEventListener('click', () => recent(box))
      const p = make('p', T.no + ' ')
      p.append(again)
      box.replaceChildren(p)
    }
    steady()
  }

  // Koliko je mreža pokrila ovog meseca. Bez imena i bez rangiranja.
  async function month(box) {
    const now = new Date()
    const m = now.getMonth()
    const first = now.getFullYear() + '-' + String(m + 1).padStart(2, '0') + '-01'
    try {
      const all = await every({ d1: first }, '(location:!t,obscured:!t,positional_accuracy:!t,taxon:(name:!t),user:(id:!t))')
      if (!all) return
      const known = new Map(NEZNANJE.polja.map(f => [f[0], f]))
      const fields = [...new Set(all.map(fieldOf))].map(id => known.get(id)).filter(Boolean)
      const names = new Set(all.map(binomial).filter(n => n.includes(' ')))
      const dl = make('dl')
      for (const [label, value] of [['prijave', all.length], ['zabeležene vrste', names.size], ['posmatrači', new Set(all.map(o => o.user.id)).size], ['polja na mapi', fields.length]]) {
        const div = make('div')
        const dd = make('dd', undefined, { translate: 'no' })
        number(dd, value)
        div.append(make('dt', label), dd)
        dl.append(div)
      }
      const rare = fields.filter(f => f[6][m] < 10).sort((a, b) => a[6][m] - b[6][m])
      const parts = [make('h3', 'Ovog meseca na iNaturalistu'), dl]
      if (rare.length) {
        parts.push(make('p', 'Ova polja za isti mesec imaju manje od 10 eBird prijava od 2000. do 2025, a sada su dobila bar jednu novu na iNaturalistu:'))
        const row = make('div', undefined, { class: 'seg' })
        for (const f of rare) {
          const a = make('a', undefined, { href: '#polje-' + f[0] + '-' + (m + 1) })
          a.append(make('span', f[4], { translate: 'no' }), ' ', make('span', f[5]), ' ', make('small', 'eBird: ' + f[6][m]))
          row.append(a)
        }
        parts.push(row)
      } else parts.push(make('p', 'Nijedno polje sa manje od 10 eBird prijava za ovaj mesec još nije dobilo novu. Vaša može biti prva.'))
      box.replaceChildren(...parts)
      box.hidden = false
      steady()
    } catch {}
  }

  // Vrh strane: koliko je do sada upisano. Bez odgovora red ostaje prazan.
  async function soFar(box) {
    try {
      const [records, people] = await Promise.all(['', '/observers'].map(path => ask({ project_id: PROJECT, per_page: 1 }, path ? '(user:(id:!t))' : '(id:!t)', path)))
      if (!(records.total_results > 0 && people.total_results > 0)) return
      const rows = [
        [records.total_results, plural(records.total_results, 'prijava ptica iz Srbije', 'prijave ptica iz Srbije', 'prijava ptica iz Srbije')],
        [people.total_results, plural(people.total_results, 'posmatrač na iNaturalistu', 'posmatrača na iNaturalistu', 'posmatrača na iNaturalistu')]
      ]
      box.replaceChildren(...rows.map(([value, label]) => {
        const span = make('span')
        const b = make('b', undefined, { translate: 'no' })
        number(b, value)
        span.append(b, ' ', make('span', label))
        return span
      }))
      steady()
    } catch {}
  }
  const total = document.getElementById('do-sada')
  if (total) soFar(total)

  // Učitava se tek kada posetilac dođe do odeljka.
  const started = new WeakSet()
  const watch = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      watch.unobserve(e.target)
      // Mala mapa je iznad odeljka „Nedavno viđeno“ i čita isti odgovor, pa ga pokreće ranije, ali samo jednom.
      const box = e.target.matches('.mala-mapa') ? document.querySelector('[data-nedavno]') : e.target
      if (started.has(box)) continue
      started.add(box)
      'nedavno' in box.dataset ? recent(box) : latest(box)
    }
  }, { rootMargin: '300px' })
  // Profil u bazi nastaje kasnije, pa sam prijavljuje svoj prikaz (web/src/Recent.tsx).
  window.nedavnoVidjeno = box => watch.observe(box)
  if (document.querySelector('.sveze')) watch.observe(document.querySelector('.mala-mapa'))
  document.querySelectorAll('[data-uzivo],[data-nedavno]').forEach(box => watch.observe(box))
}
