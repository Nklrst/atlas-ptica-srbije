import { categories, fullNames, shown } from './catalog.mjs'

export const sorts = {
  grupa: 'Po grupama',
  prijave: 'Najviše prijava prvo',
  izbor: 'Izdvojene prvo',
  az: 'Naziv A–Š',
  za: 'Naziv Š–A',
  lat: 'Latinski naziv',
  masa: 'Najlakše prvo',
  teze: 'Najteže prvo',
}

export function totals(rows) {
  const ck = rows.filter((b) => b.osnova === 'Crvena knjiga').length
  const documented = rows.filter((b) => b.documented).length
  return { ck, documented, extra: documented - ck, candidates: rows.length - documented }
}

// Fragment radi i pri otvaranju lokalnog HTML fajla. Ne deli lokalne obeleživače.
export function catalogHash(route, state) {
  if (!['baza', 'sacuvane'].includes(route)) return '#' + route
  const p = new URLSearchParams()
  if (state.q) p.set('q', state.q)
  if (state.candidates) p.set('kandidati', '1')
  if (state.sort !== 'grupa') p.set('sort', state.sort)
  if (state.view !== 'grid') p.set('prikaz', state.view)
  for (const [key, value] of Object.entries(state.filters)) {
    if (Array.isArray(value)) value.forEach((x) => p.append(key, x))
    else if (value) p.set(key, value)
  }
  return '#' + route + (p.size ? '?' + p : '')
}

// Linkovi podeljeni pre spajanja dva filtera staništa i dalje moraju da rade.
const oldHabitats = {
  'Travnjaci i pašnjaci': 'Travnjaci',
  'Otvorene šume i šumarci': 'Otvorene šume',
  'Otvorene ravnice': 'Ravnice',
  'Stenoviti predeli': 'Stene',
  'Žbunje i šikare': 'Šikare',
  'Staništa pod uticajem čoveka': 'Izmenjena staništa',
}
export function readHash(hash, options, birds = []) {
  const [route, params] = hash.slice(1).split('?')
  const p = new URLSearchParams(params)
  const filters = {}
  // Ranije je filter statusa nudio svaki opis posebno. Stara veza bira kategoriju u kojoj je taj opis.
  const kindOf = (v) => birds.find((b) => b.status.replace('¹', '') === fullNames(v))?.status_grupa
  for (const key of Object.keys(categories)) {
    const raw = p.getAll(key)
    if (key === 'staniste') raw.push(...p.getAll('sredine'))
    const values = raw.map((v) => (key === 'staniste' && oldHabitats[v]) || (key === 'status' && !options.status.includes(v) && kindOf(v)) || v).filter((v) => options[key].includes(v))
    if (values.length) filters[key] = [...new Set(values)]
  }
  for (const k of ['min', 'max']) {
    const v = p.get(k)
    if (v && Number.isFinite(+v) && +v >= 0) filters[k] = String(+v)
  }
  return {
    route: route || 'baza',
    q: p.get('q') || '',
    candidates: p.get('kandidati') === '1',
    sort: Object.hasOwn(sorts, p.get('sort')) ? p.get('sort') : 'grupa',
    view: ['list', 'album'].includes(p.get('prikaz')) ? p.get('prikaz') : 'grid',
    filters,
  }
}

function cell(value) {
  const text = String(value ?? '')
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

// Izvoz se ograničava na polja iz učitanog kataloga. Bez koordinata i beležaka.
// Oznake iz Crvene knjige i Kritičkog spiska ostaju na profilima: za deljenje cele tabele nemamo dozvolu.
export function catalogCsv(rows) {
  const header = [
    'ID',
    'Srpski naziv',
    'Naučni naziv',
    'Provera',
    'Osnova',
    'Status',
    'Grupa',
    'Porodica',
    'Izvor zapisa',
  ]
  const values = rows.map((b) => [
    b.id,
    b.naziv_sr,
    b.naziv_lat,
    shown(b.facets.evidence[0]),
    shown(b.osnova),
    shown(b.status),
    shown(b.group.name),
    b.porodica,
    b.url,
  ])
  return '\uFEFF' + [header.map(shown), ...values].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

// Prvo vrste koje posmatrači zaista mešaju (podaci/registar/slicne.csv), zatim srodne slične mase.
// Srodnost i masa su pomoć za izbor poređenja, ne dokaz sličnog izgleda.
export function relatives(b, birds) {
  const mistaken = (b.slicne || []).map((id) => birds.find((x) => x.id === id)).filter((x) => x?.documented)
  const kin = birds
    .filter((x) => x.id !== b.id && x.documented && b.porodica && x.porodica === b.porodica && !mistaken.includes(x))
    .sort(
      (x, y) =>
        Number(y.rod === b.rod) - Number(x.rod === b.rod) ||
        Math.abs(x.weight - b.weight) - Math.abs(y.weight - b.weight),
    )
  return [...mistaken, ...kin].slice(0, 3)
}
