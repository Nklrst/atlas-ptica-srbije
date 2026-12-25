'use strict'
// Vrh strane „Ptice u brojkama“: svako polje je jedna vrsta. Ista polja čine vodomara, a na pitanje se presele u grupe.
// Raspored vodomara je u data-znak (alati/znak.py). Brojevi su isti kao u trakama ispod.
{
  const box = document.getElementById('sva-polja')
  const line = document.getElementById('polje-vrste')
  const buttons = [...document.querySelectorAll('#pitanja button')]
  const plan = box.dataset.znak.split(' ').flatMap((row, y) => [...row].map((kind, x) => ({ x, y, kind })).filter(s => s.kind !== '.'))
  const solid = plan.filter(s => s.kind !== '?')
  const gold = plan.find(s => s.kind === '?')
  const side = Math.ceil(Math.sqrt(PTICE.length / solid.length))
  const mass = b => Number(String(b.traits[0] || '').replace(',', '.'))
  const gram = n => (n < 1000 ? n.toLocaleString('sr-Latn', { maximumFractionDigits: 1 }) + ' g' : (n / 1000).toLocaleString('sr-Latn', { maximumFractionDigits: 1 }) + ' kg')
  const RISK = { RE: 'Regionalno iščezla', CR: 'Kritično ugrožena', EN: 'Ugrožena', VU: 'Ranjiva', NT: 'Skoro ugrožena', LC: 'Najmanja briga', DD: 'Nedovoljno podataka' }
  const risk = b => RISK[b.risk] || 'Ostale oznake'
  const named = (list, of) => list.map(([name, color]) => [name, color, b => of(b) === name])
  const MASS = [['Do 20 g', '#93d6cd', 20], ['20 do 100 g', '#3f9f97', 100], ['100 g do 1 kg', '#f4d895', 1000], ['1 do 5 kg', '#e2954f', 5000], ['Preko 5 kg', '#e8765a', Infinity]]
  const questions = [
    { note: 'Pređite preko polja ili ga dodirnite.', about: b => b.kind },
    { note: 'Crvena knjiga 2018 i noviji nalazi.', about: b => b.kind,
      groups: named([['Gnezdarica', '#93d6cd'], ['Nova ili nedavno potvrđena gnezdarica', '#e2954f'], ['Moguća gnezdarica', '#f4d895'], ['Nekadašnja gnezdarica', '#e8765a'],
        ['Negnezdarica', '#5fa9a0'], ['Neredovna gošća', '#5fa9a0'], ['Pojedinačni nalazi i ostalo', '#5fa9a0'],
        // Samo u izradi iz javnog repozitorijuma, gde statusa iz knjiga nema.
        ...(PTICE.some(b => b.kind === 'Status nije u ovoj kopiji') ? [['Status nije u ovoj kopiji', '#7f9e95']] : [])], b => b.kind) },
    { note: 'Ocene gnezdećih populacija u Crvenoj knjizi 2018, stanje do 2016.', about: risk,
      groups: named([['Regionalno iščezla', '#f7f1e0'], ['Kritično ugrožena', '#e8765a'], ['Ugrožena', '#e2954f'], ['Ranjiva', '#f4d895'], ['Skoro ugrožena', '#93d6cd'],
        ['Najmanja briga', '#3f9f97'], ['Nedovoljno podataka', '#7f9e95'], ['Ostale oznake', '#7f9e95']], risk) },
    { note: 'U svakoj grupi polja idu od lakših ka težim. Prosečna masa u celom arealu, BIRDBASE i AVONET.', about: b => (mass(b) ? gram(mass(b)) : 'Nema podatka'),
      order: mass,
      groups: [...MASS.map(([name, color, top], i) => [name, color, b => mass(b) > 0 && mass(b) < top && mass(b) >= (i ? MASS[i - 1][2] : 0)]), ['Nema podatka', '#7f9e95', b => !(mass(b) > 0)]] },
  ]
  const edge = document.getElementById('krajnje')
  // Bez ovoga bi posetilac prvo i poslednje polje čitao kao najlakšu i najtežu pticu, a nigde ne bi pisalo koje su.
  function extremes() {
    edge.hidden = !questions[mode].order
    if (edge.hidden) return
    const known = PTICE.filter(b => mass(b) > 0).sort((a, b) => mass(a) - mass(b))
    const row = (label, b) => {
      const p = document.createElement('span')
      const a = document.createElement('a')
      const name = document.createElement('span')
      const value = document.createElement('span')
      name.textContent = label
      a.href = b.id + '.html'
      a.textContent = b.name
      value.textContent = gram(mass(b))
      p.append(name, ' ', a, ' · ', value)
      return p
    }
    edge.replaceChildren(row('Najlakša:', known[0]), row('Najteža:', known.at(-1)))
  }
  let mode = 0
  const cells = PTICE.map((b, i) => {
    const a = document.createElement('a')
    a.href = b.id + '.html'
    a.tabIndex = -1
    a.dataset.i = i
    a.style.setProperty('--d', (i % solid.length) * 9 + 'ms')
    return a
  })
  const hole = document.createElement('i')
  box.append(...cells, hole)
  const put = (n, x, y, size, color) => {
    for (const [k, v] of [['--x', x + 'px'], ['--y', y + 'px'], ['--s', size + 'px'], ['--c', color]]) n.style.setProperty(k, v)
  }

  function draw() {
    const width = box.clientWidth
    box.querySelectorAll('b').forEach(b => b.remove())
    box.classList.toggle('ptica', !mode)
    if (!mode) {
      const big = Math.min(width, 540) / 9, step = big / side, left = (width - big * 9) / 2
      const colors = { k: '#3f9f97', o: '#e2954f', c: '#f7f1e0' }
      cells.forEach((n, i) => {
        const p = solid[i % solid.length], k = Math.floor(i / solid.length)
        put(n, left + p.x * big + (k % side) * step, p.y * big + Math.floor(k / side) * step, step - 2, colors[p.kind])
      })
      put(hole, left + gold.x * big, gold.y * big, big - 2, 'transparent')
      box.style.height = big * 9 + 'px'
      return
    }
    const size = width < 500 ? 12 : 15, step = size + 3, columns = Math.floor((width + 3) / step)
    let y = 0
    for (const [name, color, test] of questions[mode].groups) {
      const mine = cells.filter((_, i) => test(PTICE[i]))
      const { order } = questions[mode]
      if (order) mine.sort((a, b) => order(PTICE[a.dataset.i]) - order(PTICE[b.dataset.i]))
      if (!mine.length) continue
      const label = document.createElement('b')
      const title = document.createElement('span')
      const count = document.createElement('em')
      title.textContent = name
      count.textContent = mine.length
      label.append(title, ' ', count)
      label.style.top = y + 'px'
      box.append(label)
      y += 26
      mine.forEach((n, i) => put(n, (i % columns) * step, y + Math.floor(i / columns) * step, size, color))
      y += Math.ceil(mine.length / columns) * step + 11
    }
    box.style.height = y + 'px'
  }

  buttons.forEach((button, i) => button.addEventListener('click', () => {
    mode = i
    buttons.forEach(x => x.setAttribute('aria-pressed', String(x === button)))
    line.textContent = questions[i].note
    extremes()
    draw()
  }))
  function tell(e) {
    const b = PTICE[e.target.dataset?.i]
    if (!b) return
    const link = document.createElement('a')
    link.href = b.id + '.html'
    link.textContent = b.name
    const about = document.createElement('span')
    about.textContent = questions[mode].about(b)
    line.replaceChildren(link, ' · ', about)
  }
  box.addEventListener('pointerover', tell)
  // Prst nema prelaz preko polja: prvi dodir kaže koja je vrsta, a ime je veza ka profilu.
  box.addEventListener('click', e => {
    if (e.pointerType !== 'touch' || !e.target.dataset.i) return
    e.preventDefault()
    tell(e)
  })
  let last = 0
  const resized = new ResizeObserver(() => {
    if (box.clientWidth === last) return
    last = box.clientWidth
    draw()
  })
  resized.observe(box)
}
