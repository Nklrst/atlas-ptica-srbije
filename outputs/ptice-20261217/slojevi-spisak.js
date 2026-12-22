// Spisak slojeva za Globus i 2D mapu: uključivanje, vidljivost i redosled, kao u GIS alatu.
// sections: [naslov, objašnjenje, može li da se menja redosled, [{ id, input, name, swatch, extra }]]
// on: { toggle(id, value), alpha(id, percent), order(ids), zoom(id) }
function createLayerList(root, sections, on) {
  const rows = {}
  const node = (tag, props = {}, ...children) => {
    const el = Object.assign(document.createElement(tag), props)
    el.append(...children)
    return el
  }
  for (const [title, note, sortable, items] of sections) {
    const list = node('ul', { className: 'ls-list' })
    list.setAttribute('aria-label', title)
    const order = () => on.order([...list.children].map((el) => el.dataset.layer))
    for (const { id, input, name, swatch, extra } of items) {
      const check = node('input', { type: 'checkbox', id: input })
      const mark = node('i', { className: 'ls-swatch ' + (swatch || '') })
      const text = node('span', { className: 'ls-name', textContent: name })
      const none = node('small', { className: 'ls-none', textContent: 'nema za ovu pticu', hidden: true })
      const range = node('input', { type: 'range', min: 5, max: 100, step: 5 })
      range.setAttribute('aria-label', 'Vidljivost · ' + name)
      const percent = node('output')
      const zoom = node('button', { type: 'button', className: 'ls-zoom', textContent: '⌖', title: 'Prikaži ceo sloj' })
      zoom.setAttribute('aria-label', 'Prikaži ceo sloj · ' + name)
      const tune = node('div', { className: 'ls-tune', hidden: true }, range, percent, zoom)
      const head = node('div', { className: 'ls-head' }, node('label', {}, check, mark, node('span', {}, text, none)))
      const row = node('li', {}, head, tune)
      row.dataset.layer = id
      if (extra) row.append(extra)
      list.append(row)
      rows[id] = { row, check, text, none, range, percent, tune, list }
      check.onchange = () => on.toggle(id, check.checked)
      range.oninput = () => {
        percent.textContent = range.value + '%'
        on.alpha(id, +range.value)
      }
      zoom.onclick = () => on.zoom(id)
      if (!sortable) continue
      const grip = node('button', { type: 'button', className: 'ls-grip', textContent: '⠿', title: 'Prevuci gore ili dole. Na tastaturi koristi strelice.' })
      grip.setAttribute('aria-label', 'Promeni redosled · ' + name)
      head.prepend(grip)
      // Pomera se susedni red, a ne uhvaćeni. Tako ručica zadržava pokazivač i fokus.
      const move = (step) => {
        const next = step < 0 ? row.previousElementSibling : row.nextElementSibling
        if (!next) return false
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
    root.append(node('h5', { textContent: title }), node('p', { className: 'ls-note', textContent: note }), list)
  }
  // state: { id: { on, alpha, available, hidden, name } }
  return function update(state, order = []) {
    for (const [id, s] of Object.entries(state)) {
      const r = rows[id]
      if (!r) continue
      const available = s.available !== false
      r.row.hidden = !!s.hidden
      r.row.classList.toggle('ls-off', !available)
      r.check.checked = available && s.on
      r.check.disabled = !available
      r.none.hidden = available
      r.tune.hidden = !available || !s.on
      if (s.name && r.text.textContent !== s.name) r.text.textContent = s.name
      r.range.value = s.alpha
      r.percent.textContent = s.alpha + '%'
    }
    const current = order.map((id) => rows[id]).filter(Boolean)
    const list = current[0]?.list
    if (list && current.some((r, i) => list.children[i] !== r.row)) list.append(...current.map((r) => r.row))
  }
}
