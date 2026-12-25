// Spisak slojeva za Globus i 2D mapu: uključivanje, vidljivost i redosled, kao u GIS alatu.
// sections: [{ title, note, bird, items: [{ id, input, name, swatch, extra, surface }] }]
// Prva grupa (bird) pripada izabranoj ptici i nosi njeno ime. Ostale su iste za svaku pticu.
// Površine (surface) menjaju redosled unutar svoje grupe. Kasnija grupa se crta preko ranije.
// on: { toggle(id, value), alpha(id, percent), order(ids), zoom(id) }
function createLayerList(root, sections, on) {
  const rows = {}
  const node = (tag, props = {}, ...children) => {
    const el = Object.assign(document.createElement(tag), props)
    el.append(...children)
    return el
  }
  const lists = []
  const surfaces = (list) => [...list.children].filter((el) => el.dataset.surface)
  const order = () => on.order([...lists].reverse().flatMap((list) => surfaces(list).map((el) => el.dataset.layer)))
  let owner, whose
  for (const { title, note, bird, items } of sections) {
    const list = node('ul', { className: 'ls-list' })
    list.setAttribute('aria-label', title)
    lists.push(list)
    const many = items.filter((x) => x.surface).length > 1
    for (const { id, input, name, swatch, extra, surface } of items) {
      const check = node('input', { type: 'checkbox', id: input })
      const mark = node('i', { className: 'ls-swatch ' + (swatch || '') })
      const text = node('span', { className: 'ls-name', textContent: name })
      const none = node('small', { className: 'ls-none', hidden: true })
      const range = node('input', { type: 'range', min: 5, max: 100, step: 5 })
      range.setAttribute('aria-label', 'Vidljivost · ' + name)
      const percent = node('output')
      const zoom = node('button', { type: 'button', className: 'ls-zoom', textContent: '⌖', title: 'Prikaži ceo sloj' })
      zoom.setAttribute('aria-label', 'Prikaži ceo sloj · ' + name)
      const tune = node('div', { className: 'ls-tune', hidden: true }, range, percent, zoom)
      const head = node('div', { className: 'ls-head' }, node('label', {}, check, mark, node('span', {}, text, none)))
      const row = node('li', {}, head, tune)
      row.dataset.layer = id
      if (surface) row.dataset.surface = 1
      if (extra) row.append(extra)
      list.append(row)
      rows[id] = { row, check, text, none, range, percent, tune, list }
      check.onchange = () => on.toggle(id, check.checked)
      range.oninput = () => {
        percent.textContent = range.value + '%'
        on.alpha(id, +range.value)
      }
      zoom.onclick = () => on.zoom(id)
      if (!surface || !many) {
        if (many) head.prepend(node('span', { className: 'ls-gap' }))
        continue
      }
      const grip = node('button', { type: 'button', className: 'ls-grip', textContent: '⠿', title: 'Prevuci gore ili dole. Na tastaturi koristi strelice.' })
      grip.setAttribute('aria-label', 'Promeni redosled · ' + name)
      head.prepend(grip)
      // Pomera se susedni red, a ne uhvaćeni. Tako ručica zadržava pokazivač i fokus.
      const move = (step) => {
        const next = step < 0 ? row.previousElementSibling : row.nextElementSibling
        if (!next?.dataset.surface) return false
        step < 0 ? row.after(next) : row.before(next)
        return true
      }
      grip.onkeydown = (e) => {
        const step = { ArrowUp: -1, ArrowDown: 1 }[e.key]
        if (!step) return
        e.preventDefault()
        if (move(step)) order()
      }
      grip.onpointerdown = (e) => {
        e.preventDefault()
        grip.focus({ preventScroll: true })
        grip.setPointerCapture(e.pointerId)
        row.classList.add('ls-drag')
      }
      grip.onpointermove = (e) => {
        if (!row.classList.contains('ls-drag')) return
        const middle = (el) => el.getBoundingClientRect().top + el.offsetHeight / 2
        const before = row.previousElementSibling, after = row.nextElementSibling
        if (before && e.clientY < middle(before)) move(-1)
        else if (after && e.clientY > middle(after)) move(1)
      }
      grip.onlostpointercapture = () => {
        if (!row.classList.contains('ls-drag')) return
        row.classList.remove('ls-drag')
        order()
      }
    }
    const heading = node('span', { textContent: title }), of = node('b')
    if (bird) [owner, whose] = [heading, of]
    root.append(node('h5', {}, heading, of), node('p', { className: 'ls-note', textContent: note }), list)
  }
  // state: { id: { on, alpha, available, why, hidden, name } }, bird: [naslov prve grupe, ime ptice]
  // Uključen sloj koji ova ptica nema ostaje štikliran: vraća se kod sledeće ptice koja ga ima.
  return function update(state, order = [], [title, name] = []) {
    if (title) owner.textContent = title
    whose.textContent = name || ''
    for (const [id, s] of Object.entries(state)) {
      const r = rows[id]
      if (!r) continue
      const available = s.available !== false
      r.row.hidden = !!s.hidden
      r.row.classList.toggle('ls-off', !available)
      r.row.classList.toggle('ls-wait', !available && !!s.on)
      r.check.checked = !!s.on
      r.check.disabled = !!s.locked || (!available && !s.on)
      r.none.hidden = available && !(s.locked && s.on)
      r.none.textContent = available ? 'Glavni prikaz. Menja se pitanjem u kartici ptice.' : 'Ova ptica · ' + s.why + (s.on ? '. Sloj ostaje uključen i vraća se kod ptice koja ima podatke.' : '')
      r.tune.hidden = !available || !s.on
      if (s.name && r.text.textContent !== s.name) r.text.textContent = s.name
      r.range.value = s.alpha
      r.percent.textContent = s.alpha + '%'
    }
    for (const list of lists) {
      const wanted = order.map((id) => rows[id]).filter((r) => r?.list === list).map((r) => r.row)
      if (surfaces(list).some((el, i) => el !== wanted[i])) list.append(...wanted)
    }
  }
}
