'use strict'
{
  const el = id => document.getElementById(id)
  const fmt = n => n.toLocaleString('sr-Latn')
  const press = (group, value) => {
    for (const b of el(group).children) b.setAttribute('aria-pressed', String(b.value === value))
  }

  const tests = { malo: r => r.malo, procena: r => !r.procena, oblasti: r => !r.oblasti.length && !r.cela, zasticeno: r => r.zasticeno }
  // Mali broj prijava ima tri različita značenja, pa ih ne mešamo u jedan spisak.
  const reasons = [
    ['slabo', 'Prijava zaista nedostaje', 'Procena je veća od ' + ZNANJE.retka + ' parova, a prijava je malo. Ptica ima više nego što prijave pokazuju.'],
    ['nepoznato', 'Ne znamo da li je retka ili neprimećena', 'U bazi nemamo procenu brojnosti za poređenje.'],
    ['malobrojna', 'Malobrojne vrste', 'Procena je najviše ' + ZNANJE.retka + ' parova, pa je malo prijava i očekivano. Crvenokljuna galica i planinski vrabac nemaju nijednu. To nije greška: gnezde se samo visoko na Šar-planini i Prokletijama, gde na eBird stiže malo prijava.'],
  ]
  function heading([, title, text], n) {
    const tr = document.createElement('tr')
    tr.className = 'group'
    const th = document.createElement('th')
    th.colSpan = 4
    th.scope = 'rowgroup'
    const b = document.createElement('b')
    b.textContent = title
    const count = document.createElement('span')
    count.textContent = ' ' + n
    const small = document.createElement('small')
    small.textContent = text
    th.append(b, count, small)
    tr.append(th)
    return tr
  }
  function list(kind) {
    press('filter', kind)
    const rows = ZNANJE.praznine.filter(tests[kind])
    if (kind === 'malo') rows.sort((a, b) => a.prijave - b.prijave)
    else rows.sort((a, b) => a.ime.localeCompare(b.ime, 'sr-Latn'))
    const row = r => {
      const tr = document.createElement('tr')
      const th = document.createElement('th')
      th.scope = 'row'
      const a = document.createElement('a')
      a.href = r.id + '.html'
      a.textContent = r.ime
      th.append(a)
      tr.append(th)
      const values = [[r.zasticeno ? 'zaštićeno' : r.prijave === null ? 'spojeno' : fmt(r.prijave), r.malo], [r.broj || 'nema podatka', !r.broj, r.procena],
        [r.cela ? 'cela Srbija' : r.oblasti.map(([name, n]) => name + ' ' + n).join(', ') || 'nema mape', !r.cela && !r.oblasti.length]]
      for (const [text, gap, period] of values) {
        const td = tr.insertCell()
        td.textContent = text
        if (gap) td.className = 'gap'
        if (!period) continue
        const small = document.createElement('small')
        small.textContent = period
        td.append(small)
      }
      return tr
    }
    el('vrste').replaceChildren(...(kind === 'malo'
      ? reasons.flatMap(reason => {
        const part = rows.filter(r => r.zasto === reason[0])
        return part.length ? [heading(reason, part.length), ...part.map(row)] : []
      })
      : rows.map(row)))
    el('vrste').closest('.scroll').scrollTop = 0
  }
  for (const b of el('filter').children) b.addEventListener('click', () => {
    list(b.value)
    if (location.protocol !== 'file:') history.replaceState(null, '', '?spisak=' + b.value + location.hash)
  })
  // Veza sa brojem „bez mape gnežđenja“ otvara baš taj spisak: ?spisak=oblasti
  const asked = new URLSearchParams(location.search).get('spisak')
  list(Object.hasOwn(tests, asked) ? asked : 'malo')
}
