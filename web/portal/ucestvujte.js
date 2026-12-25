'use strict'
// Vrh strane: polja se iz vodomara razlete na mapu Srbije, a posetilac isprobava kako se prazno polje popuni.
// Mesec je tekući, a brojevi su isti kao na mapi ispod (NEZNANJE). Ništa se ne šalje i ne čuva, osim označenih koraka.
{
  const el = id => document.getElementById(id)
  const make = (name, text, attrs = {}) => {
    const n = document.createElement(name)
    if (text !== undefined) n.textContent = text
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    return n
  }
  const plural = (n, one, few, many) =>
    n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const wait = ms => new Promise(done => setTimeout(done, calm ? 0 : ms))
  const month = new Date().getMonth()
  const level = n => [1, 10, 100, 1000].filter(x => n >= x).length
  const art = el('polja')
  const one = el('polja-jedno')
  const all = el('polja-sva')
  const fields = new Map(NEZNANJE.polja.map(f => [f[0], f]))
  const cells = [...art.querySelectorAll('rect')].map(rect => {
    const [id, , , , name, side, n, , hints] = fields.get(rect.dataset.id)
    const cell = { id, name, side, rect, bird: rect.getAttribute('class'), n: n[month], hints: hints[month] ?? [], done: false }
    rect.addEventListener('click', () => state === 'mapa' && !cell.n && !cell.done && fill(cell))
    return cell
  })
  const empty = () => cells.filter(c => !c.n && !c.done)
  let state = 'ptica'

  function tell(title, ...content) {
    el('polja-naslov').replaceChildren(...title)
    el('polja-opis').replaceChildren(...content)
    const left = empty().length
    one.textContent = state === 'cela' ? 'Vratite mapu' : cells.some(c => c.done) ? 'Popunite sledeće' : 'Popunite jedno polje'
    all.hidden = state === 'cela' || left < 2
  }
  const MONTHS = 'januar februar mart april maj jun jul avgust septembar oktobar novembar decembar'.split(' ')
  const left = n => n + ' ' + plural(n, 'prazno polje', 'prazna polja', 'praznih polja') + ' za ' + MONTHS[month]

  function map() {
    state = 'mapa'
    for (const c of cells) {
      c.done = false
      c.rect.setAttribute('class', c.n ? 'm' + level(c.n) : 'prazno')
    }
    art.classList.remove('ptica')
    const n = empty().length
    if (n) tell([left(n)], make('p', 'Od 2000. do 2025. odatle za ovaj mesec nema nijedne eBird prijave. Dodirnite polje sa zlatnim okvirom.'))
    else whole()
  }

  function mark(cell) {
    cell.done = true
    cell.rect.setAttribute('class', 'novo')
    if (calm) return
    const box = cell.rect.getBBox()
    const place = getComputedStyle(cell.rect)
    const wave = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    for (const [k, v] of Object.entries({ x: parseFloat(place.getPropertyValue('--x')), y: parseFloat(place.getPropertyValue('--y')), width: box.width, height: box.height, rx: 3, class: 'talas' })) wave.setAttribute(k, v)
    wave.addEventListener('animationend', () => wave.remove())
    art.append(wave)
  }

  async function fill(cell) {
    mark(cell)
    const title = [make('span', cell.name, { translate: 'no' }), ' ', make('em', cell.side)]
    const content = [make('p', 'Jedna prijava, i polje više nije prazno.')]
    if (cell.hints.length) {
      const list = make('ul')
      for (const [index] of cell.hints.slice(0, 3)) {
        const [pid, name, , photo] = NEZNANJE.vrste[index]
        const li = make('li')
        const a = make('a', undefined, { href: pid + '.html' })
        a.append(make('img', undefined, { src: photo, alt: '', width: 48, height: 48 }), make('span', name))
        li.append(a)
        list.append(li)
      }
      content.push(make('p', 'Ovih ptica ima u poljima unaokolo, a odavde do 2025. nema nijedne prijave za ovaj mesec:'), list)
    } else content.push(make('p', 'Ni u okolnim poljima nema dovoljno prijava za poređenje. Ovde je svaka lista dragocena.'))
    const more = make('p')
    more.append(make('a', 'Pogledajte ovo polje na velikoj mapi', { href: '#polje-' + cell.id + '-' + (month + 1) }))
    content.push(more)
    tell(title, ...content)
    if (!empty().length) {
      await wait(1600)
      whole()
    }
  }

  // Kada nema praznih polja, slika je cela: i polje na stomaku vodomara je popunjeno.
  function whole() {
    state = 'cela'
    for (const c of cells) c.rect.setAttribute('class', c.bird === 'prazno' ? 'stomak' : c.bird)
    art.classList.add('ptica')
    tell(['Slika je cela'], make('p', 'Jedan čovek ne može da obiđe celu Srbiju svakog meseca. Ako svako upiše ptice iz svog kraja, praznih polja više nema.'))
  }

  one.addEventListener('click', () => {
    if (state === 'cela') return map()
    if (state === 'ptica') map()
    // Prvo polja za koja znamo šta da predložimo.
    const next = empty().sort((a, b) => b.hints.length - a.hints.length)[0]
    if (state === 'mapa' && next) fill(next)
  })
  all.addEventListener('click', async () => {
    if (state === 'ptica') map()
    if (state !== 'mapa') return
    state = 'puni'
    all.hidden = true
    for (const c of empty()) {
      mark(c)
      await wait(90)
    }
    await wait(900)
    whole()
  })

  // Polja kreću redom od severa ka jugu.
  cells.forEach(c => c.rect.style.setProperty('--d', (parseFloat(c.rect.style.getPropertyValue('--y')) / 455 * 0.5).toFixed(2) + 's'))
  tell([left(empty().length)])
  el('polja-tekst').hidden = false
  if (calm || location.hash) map()
  else {
    // Na telefonu je crtež ispod dugmadi, pa čeka da ga posetilac vidi.
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return
      seen.disconnect()
      wait(1100).then(() => state === 'ptica' && map())
    }, { threshold: 0.5 })
    seen.observe(art)
  }

  // Tekući mesec u godini popisa.
  document.querySelectorAll('.when').forEach(x => x.children[month].classList.add('now'))

  // Koraci: oznake ostaju samo u ovom pregledaču. Svako uputstvo broji svoje.
  const steps = [...document.querySelectorAll('.steps input')]
  const count = () => {
    for (const trail of document.querySelectorAll('.trail')) {
      const own = [...trail.querySelectorAll('.steps input')]
      const note = trail.querySelector('.done')
      const n = own.filter(x => x.checked).length
      note.hidden = !n
      note.textContent = n === own.length ? 'Svi koraci su gotovi. Hvala što gledate i beležite.' : 'Gotovo: ' + n + ' od ' + own.length + ' koraka'
    }
  }
  try {
    const kept = JSON.parse(localStorage.getItem('koraci')) ?? []
    steps.forEach(x => { x.checked = kept.includes(x.id) })
  } catch {}
  count()
  steps.forEach(x => x.addEventListener('change', () => {
    count()
    try {
      localStorage.setItem('koraci', JSON.stringify(steps.filter(s => s.checked).map(s => s.id)))
    } catch {}
  }))
}
