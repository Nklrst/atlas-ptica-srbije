'use strict'
// Račun iza strane upiti.html. Bez DOM-a, mreže i teksta, da isti kod može da koristi i server za agente (docs/IZDANJE.md, „Upiti“).
// Ulaz je UPITI iz upiti-podaci.js (alati/upiti.py). Vrste čija mesta krijemo ne ulaze ni u datoteku.
globalThis.Upiti = function (data, inat) {
  // Isti mesec pripada istoj sezoni kao na mapama: leto je jun–jul, jesen avgust–novembar.
  const SEASONS = { prolece: [2, 3, 4], leto: [5, 6], jesen: [7, 8, 9, 10], zima: [11, 0, 1] }
  const NAMES = Object.keys(SEASONS)
  const ALL = [...Array(12).keys()]
  const ENOUGH = 30 // obilazaka: vrsta sa svake desete liste bi tada bila propuštena u 4% slučajeva
  const GOOD = 60 // isto, za vrstu sa svake dvadesete liste
  const FEW = 3 // iz jedne ili dve prijave ne može da se proceni učestalost
  const NEAR = 3 // manje okolnih polja nije poređenje
  const INNER = 0.5 // rubna polja se ne izdvajaju
  const STEPS = [10, 3, 1, 0] // očekivane prijave: jak, srednji, slab trag, bez zaključka
  const sum = (months, values) => months.reduce((s, m) => s + values[m], 0)

  const cells = data.polja.map(([id, lon, lat, share, place, side, records, lists], index) => {
    const [x, y] = id.split('-').map(Number)
    return { id, index, x, y, lon, lat, share, place, side, records, lists }
  })
  const byId = new Map(cells.map((c) => [c.id, c]))
  const at = new Map(cells.map((c) => [c.x + '-' + c.y, c]))
  // Vrsta nosi niz: polje, mesec, broj prijava, pa opet.
  const birds = new Map(data.vrste.map(([id, name, latin, photo, habitat, flat]) => {
    const n = new Map()
    for (let i = 0; i < flat.length; i += 3) {
      if (!n.has(flat[i])) n.set(flat[i], Array(12).fill(0))
      n.get(flat[i])[flat[i + 1]] = flat[i + 2]
    }
    return [id, { id, name, latin, photo, habitat, n, inat: inat?.polja[id] }]
  }))
  const hidden = new Map(data.skrivene.map(([id, name, latin, reason]) => [id, { id, name, latin, reason }]))

  function time(value) {
    if (value === 'godina') return { value, months: ALL, seasons: [0, 1, 2, 3] }
    if (SEASONS[value]) return { value, months: SEASONS[value], seasons: [NAMES.indexOf(value)] }
    const m = Number(value) - 1
    if (!ALL.includes(m)) throw new Error('Nepoznato vreme: ' + value)
    return { value: String(m + 1), months: [m], seasons: [NAMES.findIndex((s) => SEASONS[s].includes(m))] }
  }
  const visits = (cell, t) => sum(t.months, cell.lists)
  const found = (bird, cell, t) => (bird.n.has(cell.index) ? sum(t.months, bird.n.get(cell.index)) : 0)
  // iNaturalist je sabran po sezoni, pa za jedan mesec govori samo o celoj njegovoj sezoni.
  const second = (bird, cell, t) => t.seasons.reduce((s, i) => s + (bird.inat?.[i]?.[cell.id] || 0), 0)
  const effort = (n) => (n >= GOOD ? 'dobro' : n >= ENOUGH ? 'srednje' : n ? 'slabo' : 'nema')
  const strength = (e) => (e === null ? null : STEPS.findIndex((s) => e >= s))

  const memo = new Map()
  function neighbours(cell, t) {
    const key = cell.id + ' ' + t.value
    if (!memo.has(key)) {
      let near = []
      // Drugi krug se uključuje samo kada u prvom nema dovoljno obiđenih polja.
      for (let d = 1; d <= 2 && near.length < NEAR; d++) {
        near = []
        for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) {
          const other = (i || j) && at.get(cell.x + i + '-' + (cell.y + j))
          if (other && visits(other, t) >= ENOUGH) near.push(other)
        }
      }
      memo.set(key, near.length < NEAR ? null : near)
    }
    return memo.get(key)
  }
  // Na koliko lista bi vrsta bila da je ovde česta kao u okolini. Jedna lista ima vrstu najviše jednom.
  function expected(bird, cell, t) {
    const near = neighbours(cell, t)
    if (!near) return null
    return (near.reduce((s, c) => s + found(bird, c, t) / visits(c, t), 0) / near.length) * visits(cell, t)
  }

  // Provera na samim podacima: u poljima sa istim očekivanjem, koliko često je vrsta zaista upisana.
  // Server za agente dobija gotove brojeve (alati/mcp.mjs), jer račun traje duže nego što mu je dozvoljeno po pitanju.
  const checked = new Map(Object.entries(data.provera ?? {}))
  function calibration(value) {
    const t = time(value)
    if (!checked.has(t.value)) {
      const out = STEPS.map((from) => ({ from, cases: 0, recorded: 0 }))
      for (const cell of cells) {
        if (!visits(cell, t) || !neighbours(cell, t)) continue
        for (const bird of birds.values()) {
          const e = expected(bird, cell, t)
          if (!e) continue
          const row = out[strength(e)]
          row.cases++
          if (found(bird, cell, t)) row.recorded++
        }
      }
      checked.set(t.value, out)
    }
    return checked.get(t.value)
  }

  // Šta je zabeleženo u jednom polju.
  function inField(id, value) {
    const cell = byId.get(id), t = time(value), lists = visits(cell, t)
    const species = [], onlyInat = []
    for (const bird of birds.values()) {
      const n = found(bird, cell, t), other = second(bird, cell, t)
      if (n) species.push({ bird, n, share: n / lists, inat: other })
      else if (other) onlyInat.push({ bird, inat: other })
    }
    species.sort((a, b) => b.n - a.n)
    onlyInat.sort((a, b) => b.inat - a.inat)
    return { cell, time: t, lists, records: sum(t.months, cell.records), effort: effort(lists), species, onlyInat }
  }

  // Gde vrsta nije zabeležena, a po okolini i broju obilazaka bi se očekivala.
  function gaps(id, value) {
    const bird = birds.get(id), t = time(value)
    const rows = cells.map((cell) => {
      const n = found(bird, cell, t), other = second(bird, cell, t), lists = visits(cell, t)
      const e = expected(bird, cell, t)
      const kind = n ? 'ima' : other ? 'inat' : !lists || e === null ? 'bez' : ['jak', 'srednji', 'slab', 'bez'][strength(e)]
      return { cell, n, inat: other, lists, expected: e, near: neighbours(cell, t)?.length ?? 0, kind }
    })
    // Kod slabog traga vrsta nedostaje skoro u svakom drugom polju, pa se on vidi samo na mapi.
    const missing = rows.filter((r) => ['jak', 'srednji'].includes(r.kind) && r.cell.share >= INNER)
    missing.sort((a, b) => b.expected - a.expected)
    return { bird, time: t, rows, missing, total: rows.reduce((s, r) => s + r.n, 0), calibration: calibration(value) }
  }

  // Polja u kojima su zabeležene obe vrste. Broji samo eBird, jer ima i broj obilazaka.
  function together(first, other, value) {
    const a = birds.get(first), b = birds.get(other), t = time(value)
    const rows = cells.map((cell) => {
      const n = [found(a, cell, t), found(b, cell, t)], lists = visits(cell, t)
      const kind = n[0] && n[1] ? 'obe' : n[0] ? 'prva' : n[1] ? 'druga' : lists >= ENOUGH ? 'nijedna' : 'malo'
      return { cell, n, lists, kind }
    })
    const count = Object.fromEntries(['obe', 'prva', 'druga', 'nijedna', 'malo'].map((k) => [k, rows.filter((r) => r.kind === k).length]))
    // Broj obilazaka u poljima sa jednom vrstom: malo obilazaka može da sakrije drugu.
    const thin = rows.filter((r) => (r.kind === 'prva' || r.kind === 'druga') && r.lists < ENOUGH).length
    const shared = rows.filter((r) => r.kind === 'obe').sort((x, y) => Math.min(...y.n) - Math.min(...x.n))
    return { birds: [a, b], time: t, rows, count, thin, shared }
  }

  // Po čemu se dva polja razlikuju. Vrsta je razlika samo ako bi je i u drugom polju bilo lako upisati.
  function compare(first, other, value) {
    const pair = [byId.get(first), byId.get(other)], t = time(value)
    const lists = pair.map((c) => visits(c, t))
    const both = [], only = [[], []]
    for (const bird of birds.values()) {
      const n = pair.map((c) => found(bird, c, t))
      if (n[0] && n[1]) both.push({ bird, n })
      else if (n[0] || n[1]) {
        const i = n[0] ? 0 : 1
        const e = (n[i] / lists[i]) * lists[1 - i]
        only[i].push({ bird, n: n[i], share: n[i] / lists[i], expected: e, clear: n[i] >= FEW && e >= STEPS[1], inat: second(bird, pair[1 - i], t) })
      }
    }
    for (const list of only) list.sort((a, b) => b.expected - a.expected || b.n - a.n)
    both.sort((a, b) => Math.min(...b.n) - Math.min(...a.n))
    return { cells: pair, time: t, lists, effort: lists.map(effort), both, only }
  }

  return { cells, birds, hidden, byId, time, visits, found, inField, gaps, together, compare, calibration, ENOUGH, GOOD, INNER, STEPS }
}
