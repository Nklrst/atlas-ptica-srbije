'use strict'
const byId = id => document.getElementById(id)
const months = 'Januar Februar Mart April Maj Jun Jul Avgust Septembar Oktobar Novembar Decembar'.split(' ')
const fmt = n => n.toLocaleString('sr-Latn')
const base = months.map((_, i) => PTICE.reduce((n, b) => n + b.m[i], 0))
const secondBase = months.map((_, i) => PTICE.reduce((n, b) => n + b.i[i], 0))
// Izbor u padajućim listama stoji u adresi, pa ga čuvaju dugme „nazad“, podeljena veza i drugi jezik.
const chosen = new URLSearchParams(location.search)
function restore(id) {
  const value = chosen.get(id)
  if ([...byId(id).options].some(o => o.value === value)) byId(id).value = value
}
function remember(id, usual) {
  const query = new URLSearchParams(location.search)
  if (byId(id).value === usual) query.delete(id)
  else query.set(id, byId(id).value)
  // Stranica otvorena iz fascikle ne sme da menja upit u adresi.
  if (location.protocol !== 'file:') history.replaceState(null, '', location.pathname + (query.size ? '?' + query : '') + location.hash)
}
function render() {
  const share = byId('mera').value === 'share'
  const source = byId('izvor').value
  // Prvi red u ćeliji je eBird, drugi iNaturalist. Svaki se deli svojim zbirom.
  const layers = source === 'inat' ? [['iNaturalist', 'i', secondBase]]
    : [['eBird', 'm', base], ...(source === 'oba' ? [['iNaturalist', 'i', secondBase]] : [])]
  const [, field, total] = layers[0]
  const wide = (tr, text) => {
    const cell = tr.insertCell()
    cell.colSpan = 12
    cell.className = 'protected'
    cell.textContent = text
  }
  const selected = PTICE.filter(b => b.g === Number(byId('grupa').value))
  const value = (n, i, sum = total) => share ? (sum[i] ? n * 100 / sum[i] : 0) : n
  const peak = Math.max(0.0001,...PTICE.flatMap(b => b[field].map((n, i) => value(n, i))))
  const table = byId('grid')
  table.replaceChildren()
  for (const b of selected) {
    let tr = table.insertRow()
    const heading = document.createElement('th')
    heading.scope = 'row'
    const link = document.createElement('a')
    link.href = b.id + '.html'
    link.textContent = b.name
    heading.append(link)
    tr.append(heading)
    if (b.z) {
      wide(tr, 'Skriveno radi zaštite · eBird ne deli prijave ove osetljive vrste za Srbiju')
      continue
    }
    // Spojene su samo eBird prijave. iNaturalist razlikuje ove dve vrste, pa njegov red ostaje.
    const merged = b.sp && source !== 'inat'
    if (merged) {
      wide(tr, 'Spojeno sa srodnom vrstom · GBIF ne razdvaja eBird prijave ove dve beloguze')
      if (source === 'ebird') continue
      heading.rowSpan = 2
      tr = table.insertRow()
    }
    const shown = merged ? layers.slice(1) : layers
    months.forEach((month, i) => {
      const cell = tr.insertCell()
      const n = b[field][i]
      cell.className = 'shade' + (n && !merged ? Math.ceil(5 * Math.sqrt(value(n, i)/peak)) : 0)
      const title = []
      shown.forEach(([name, key, sum], k) => {
        const count = b[key][i], x = value(count, i, sum)
        const text = !count ? '–' : !share ? fmt(count) : x < 0.01 ? '<0,01' : x.toFixed(2).replace('.', ',')
        const line = document.createElement(k ? 'small' : 'span')
        if (key === 'i') line.className = 'inat'
        line.textContent = text
        cell.append(line)
        title.push(name + ' ' + fmt(count) + ' od ' + fmt(sum[i]) + ' prijava' + (share && count ? ', ' + text + '%' : ''))
      })
      cell.title = month + ' · ' + title.join(' · ')
      cell.setAttribute('aria-label', cell.title)
    })
  }
  const tr = table.insertRow()
  const heading = document.createElement('th')
  heading.scope = 'row'
  heading.textContent = 'Sve grupe · ' + layers[0][0]
  tr.append(heading)
  total.forEach(n => tr.insertCell().textContent = fmt(n))
}
byId('grupa').value = String(PTICE.find(b => b.id === 'PS-0215').g)
for (const id of ['grupa','mera','izvor']) {
  const usual = byId(id).value
  restore(id)
  byId(id).addEventListener('change', () => { remember(id, usual); render() })
}
render()
const statusButtons = [...document.querySelectorAll('[data-status]')]
for (const btn of statusButtons) btn.addEventListener('click', () => {
  for (const x of statusButtons) x.setAttribute('aria-pressed', String(x === btn))
  for (const part of document.querySelectorAll('#gnezdarice [data-source]'))
    part.hidden = btn.dataset.status !== 'oba' && part.dataset.source !== btn.dataset.status
})
document.querySelector('#gnezdarice .metrics').hidden = false
const selector = byId('vrsta')
for (const row of PTICE) {
  if (GODINE.birds[row.id]) selector.add(new Option(row.name, row.id))
}
selector.value = 'PS-0282'
restore('vrsta')
function annual() {
  const table = byId('years')
  table.replaceChildren()
  const values = GODINE.birds[selector.value]
  const peak = Math.max(1, ...values)
  for (let y = 25; y >= 0; y--) {
    const line = table.insertRow()
    const label = document.createElement('th')
    label.scope = 'row'
    label.textContent = 2000 + y
    line.append(label)
    let total = 0
    let all = 0
    let lists = 0
    for (let m = 0; m < 12; m++) {
      const i = y * 12 + m
      const cell = line.insertCell()
      const n = values[i]
      cell.textContent = GODINE.total[i] ? fmt(n) : '–'
      cell.className = 'shade' + (n ? Math.ceil(5 * Math.sqrt(n / peak)) : 0)
      cell.title = months[m] + ' ' + (2000+y) + ' · ' + fmt(n) + ' od ' + fmt(GODINE.total[i]) + ' prijava'
      cell.setAttribute('aria-label', cell.title)
      total += n
      all += GODINE.total[i]
      lists += GODINE.liste[i]
    }
    line.insertCell().textContent = all ? fmt(total) : '–'
    line.insertCell().textContent = fmt(all)
    line.insertCell().textContent = fmt(lists)
  }
  byId('period').textContent = 'Jača boja označava više prijava unutar izabrane vrste. Nula znači da ove vrste nema među prijavama, iako je neko tada prijavio druge ptice. Crtica znači da tada nema prijava nijedne ptice. Preuzeto ' + GODINE.end.slice(0,10) + '.'
}
selector.addEventListener('change', () => { remember('vrsta', 'PS-0282'); annual() })
annual()

const groupMeasures = byId('grupa-mera')
const metric = x => Number(String(x || '').replace(',','.'))
function chart() {
  const table = byId('mere'), plot = byId('grafik'), label = byId('tacka')
  const rows = PTICE.filter(b => b.g===Number(groupMeasures.value) && metric(b.traits[0])>0 && metric(b.traits[1])>0)
    .sort((a,b) => metric(a.traits[0])-metric(b.traits[0]))
  table.replaceChildren()
  plot.replaceChildren()
  label.textContent = rows.length ? '' : 'Nema uporedivih mera.'
  if (!rows.length) return
  function axis(k, title) {
    const series = rows.map(b=>metric(b.traits[k]))
    const low = Math.min(...series), high = Math.max(...series)
    const scale = x => (low===high?50:6+88*Math.log(x/low)/Math.log(high/low))+'%'
    const heading = document.createElement('span')
    heading.className = k?'ylabel':'xlabel'
    heading.textContent = title
    plot.append(heading)
    for (const n of new Set([low,Math.round(Math.sqrt(low*high)),high])) {
      if (n<low || n>high) continue
      const tick = document.createElement('span')
      tick.className = k?'y':'x'
      tick.textContent = fmt(n)
      tick.style[k?'bottom':'left']=scale(n)
      plot.append(tick)
    }
    return scale
  }
  const x = axis(0,'Masa (g)'), y = axis(1,'Krilo (mm)')
  const buttons = []
  rows.forEach(b=>{
    const tr = table.insertRow()
    const th = document.createElement('th')
    th.scope='row'
    const a = document.createElement('a')
    a.href=b.id+'.html'
    a.textContent=b.name
    th.append(a)
    tr.append(th)
    b.traits.forEach(n=>tr.insertCell().textContent=n || '—')
    const btn = document.createElement('button')
    btn.style.left=x(metric(b.traits[0]))
    btn.style.bottom=y(metric(b.traits[1]))
    btn.title=b.name+' · '+b.traits[0]+' g · '+b.traits[1]+' mm'
    btn.setAttribute('aria-label',btn.title)
    const activate=()=>{
      buttons.forEach(([dot,row])=>{
        dot.setAttribute('aria-pressed',String(dot===btn))
        row.setAttribute('aria-current',String(row===tr))
      })
      label.textContent=btn.title
    }
    btn.addEventListener('click',activate)
    btn.addEventListener('focus',activate)
    tr.addEventListener('mouseenter',activate)
    a.addEventListener('focus',activate)
    buttons.push([btn,tr])
    plot.append(btn)
  })
  buttons[0][0].click()
}
const usualGroup = groupMeasures.value
restore('grupa-mera')
groupMeasures.addEventListener('change', () => { remember('grupa-mera', usualGroup); chart() })
chart()
