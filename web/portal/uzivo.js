'use strict'
// Najnovije prijave ptica sa iNaturalista, pravo iz pregledača. Bez ključa i bez čuvanja kod nas.
// Upotreba: <div data-uzivo></div>, ili <div data-uzivo="Pica pica"></div> za jednu vrstu.
// UZIVO (uzivo-vrste.js) je spisak vrsta koje smeju da se prikažu. Sve van njega se preskače.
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

  function item(o, size) {
    const [pid, name] = UZIVO[binomial(o)]
    const photo = o.photos.find(p => p.license_code && p.url.startsWith('https://inaturalist-open-data.s3.amazonaws.com/'))
    if (!photo) return
    const li = make('li')
    const page = 'https://www.inaturalist.org/observations/' + Number(o.id)
    const a = make('a', undefined, { href: page, target: '_blank', rel: 'noopener', tabindex: -1, 'aria-hidden': 'true' })
    a.append(make('img', undefined, { src: photo.url.replace('/square.', '/' + size + '.'), alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' }))
    const words = make('div')
    words.append(make('a', name, { href: pid + '.html' }), make('small', day(o.observed_on), { translate: 'no' }))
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
    const species = box.dataset.uzivo
    if (species && !UZIVO[species.toLowerCase()]) return box.remove()
    box.replaceChildren(make('p', 'Učitavamo sa iNaturalista…', { class: 'note' }))
    try {
      const data = await ask(
        { ...COMMON, license: OPEN, photo_license: OPEN, order_by: 'created_at', order: 'desc', per_page: 80, ...(species ? { taxon_name: species } : {}) },
        '(id:!t,observed_on:!t,obscured:!t,location:!t,positional_accuracy:!t,taxon:(name:!t),user:(login:!t,name:!t),photos:(url:!t,license_code:!t))')
      const seen = new Set()
      const people = new Map()
      const list = make('ol', undefined, { class: 'live' })
      for (const o of data.results) {
        const name = binomial(o)
        // Sakriveno mesto znači da posmatrač ili iNaturalist štite pticu, pa je ne ističemo.
        if (list.children.length >= SHOWN || !UZIVO[name] || o.obscured || !o.observed_on || (!species && (seen.has(name) || people.get(o.user.login) >= PER_PERSON))) continue
        const li = item(o, list.children.length ? 'small' : 'medium')
        if (!li) continue
        seen.add(name)
        people.set(o.user.login, (people.get(o.user.login) ?? 0) + 1)
        list.append(li)
      }
      box.replaceChildren(list.children.length ? list : make('p', 'Trenutno nema prijava koje možemo da prikažemo.', { class: 'note' }))
      const sum = document.getElementById('uzivo-mesec')
      if (sum && !species) month(sum)
    } catch {
      const p = make('p', undefined, { class: 'protected' })
      const again = make('button', 'Pokušaj ponovo', { type: 'button' })
      again.addEventListener('click', () => latest(box))
      p.append(make('span', 'iNaturalist trenutno ne odgovara. Ostatak strane radi bez njega.'), ' ', again)
      box.replaceChildren(p)
    }
  }

  // Koliko je mreža pokrila ovog meseca. Bez imena i bez rangiranja.
  async function month(box) {
    const now = new Date()
    const m = now.getMonth()
    const first = now.getFullYear() + '-' + String(m + 1).padStart(2, '0') + '-01'
    try {
      const all = []
      for (let page = 1, total = 1; all.length < total; page++) {
        // Nepotpun zbir ne prikazujemo.
        if (page > MAX_PAGES) return
        const data = await ask({ ...COMMON, d1: first, order_by: 'id', order: 'asc', per_page: 200, page }, '(location:!t,obscured:!t,positional_accuracy:!t,taxon:(name:!t),user:(id:!t))')
        total = data.total_results
        if (!data.results.length && all.length < total) return
        all.push(...data.results)
      }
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
    } catch {}
  }
  const total = document.getElementById('do-sada')
  if (total) soFar(total)

  // Učitava se tek kada posetilac dođe do odeljka.
  const watch = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      watch.unobserve(e.target)
      latest(e.target)
    }
  }, { rootMargin: '300px' })
  document.querySelectorAll('[data-uzivo]').forEach(box => watch.observe(box))
}
