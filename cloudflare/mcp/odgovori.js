// Odgovori MCP servera. Račun je isti kao na strani upiti.html (web/portal/upiti-logika.js).
// Tekst je na engleskom, a agent ga prevodi. Ograničenja stoje u samom odgovoru, da se ne izgube u prepričavanju.
import '../../web/portal/upiti-logika.js'

export const SITE = 'https://atlasptica.org/'
export const PERIODS = {
  year: ['godina', 'whole year'], spring: ['prolece', 'spring (March–May)'], summer: ['leto', 'summer (June–July)'],
  autumn: ['jesen', 'autumn (August–November)'], winter: ['zima', 'winter (December–February)'],
}
'january february march april may june july august september october november december'.split(' ')
  .forEach((m, i) => { PERIODS[m] = [String(i + 1), m[0].toUpperCase() + m.slice(1)] })
const SIDES = { severno: 'north of', severoistočno: 'northeast of', istočno: 'east of', jugoistočno: 'southeast of', južno: 'south of', jugozapadno: 'southwest of', zapadno: 'west of', severozapadno: 'northwest of' }
const LEVEL = { dobro: 'good', srednje: 'medium', slabo: 'low', nema: 'no data' }
const plain = (s) => s.toLowerCase().replaceAll('đ', 'dj').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const fmt = (n) => n.toLocaleString('en-US')
const count = (n, one, many = one + 's') => fmt(n) + ' ' + (n === 1 ? one : many)
const percent = (x) => (x < 0.01 ? 'under 1' : Math.round(x * 100)) + '%'

// Pitanje na koje ne može da se odgovori. Poruka kaže šta treba promeniti.
export class Problem extends Error {}

export function answers(data) {
  const q = globalThis.Upiti(data)
  const species = [...q.birds.values(), ...q.hidden.values()].map((b) => {
    const english = data.engleski[b.id]
    return { ...b, english, words: [b.id, english, b.name, b.latin].map(plain) }
  })
  const byId = new Map(species.map((b) => [b.id, b]))
  const label = (b) => `${byId.get(b.id).english} (${b.latin}; Serbian: ${b.name}; ${b.id})`
  const short = (b) => `${byId.get(b.id).english} / ${b.name}`
  const place = (c) => (c.side ? SIDES[c.side] + ' ' : '') + c.place
  const square = (c) => `${place(c)} [${c.id}]`
  const squares = q.cells.map((c) => ({ cell: c, words: [c.id, place(c), (c.place + ' ' + c.side).trim(), ...(c.place === 'Beograd' && !c.side ? ['Belgrade'] : [])].map(plain) }))

  const rank = (words, s) => (words.includes(s) ? 0 : words.some((w) => w.startsWith(s)) ? 1 : words.some((w) => w.includes(s)) ? 2 : 3)
  function search(list, text) {
    const s = plain(text)
    if (!s) return []
    return list.map((x) => [rank(x.words, s), x]).filter(([r]) => r < 3).sort((a, b) => a[0] - b[0])
  }
  // Tačan naziv ili jedini pogodak. Kod više pogodaka agent bira sam, a ne mi umesto njega.
  function one(list, text, what, show) {
    const hits = search(list, text)
    const exact = hits.filter(([r]) => r === 0)
    const best = exact.length ? exact : hits
    if (best.length === 1) return best[0][1]
    if (best.length) throw new Problem(`"${text}" matches more than one ${what}: ${best.slice(0, 8).map(([, x]) => show(x)).join('; ')}. Use the ID.`)
    throw new Problem(`No ${what} in the atlas matches "${text}". Use find_species_or_square to look it up${what === 'square' ? ' by place name or coordinates' : ' by English, Serbian or scientific name'}.`)
  }
  const bird = (text) => one(species, text, 'species', label)
  const cell = (text) => one(squares, text, 'square', (x) => square(x.cell)).cell

  const REASON = {
    ebird: 'eBird itself hides the locations of this species, so the atlas does not have them either.',
    mi: 'The atlas does not show where this species has been recorded or is missing, so that nobody uses it to search for nests or roosts.',
    spojeno: 'The source reports two closely related species under one name, so the atlas cannot tell which one the records belong to.',
  }
  const concealed = (b) => [
    b.reason === 'spojeno' ? `${label(b)}: records are merged with a related species.` : `${label(b)}: hidden for protection.`,
    REASON[b.reason], 'This does not mean that the species is absent from Serbia.', `Who hides what: ${SITE}en-podaci.html#osetljive`,
  ].join('\n')

  const NOT_COUNT = 'Records show how many checklists a species was entered on, not how many birds there are.'
  const NO_PROOF = 'No record does not prove that a species is absent.'
  const HIDDEN = 'Birds of prey, owls, Black Stork, threatened breeding species and species hidden by eBird are deliberately left out. That does not mean they are absent.'
  const SQUARE = 'A square is about 27 × 28 km. Data are totals for 2000–2025, not the current situation.'
  function finish(lines, limits, state) {
    const address = '#' + new URLSearchParams(state)
    return [...lines.filter((x) => x !== null && x !== undefined), '', 'Limits: ' + [...limits, SQUARE].join(' '),
      `Source: eBird Observation Dataset via GBIF, https://doi.org/10.15468/aomfnb, CC BY 4.0, snapshot ${data.presek}; calculation by Bird Atlas of Serbia (Atlas ptica Srbije). English names: BIRDBASE, CC BY 4.0. Places: GeoNames, CC BY 4.0.`,
      `Same question on the site: ${SITE}en-upiti.html${address} (Serbian: ${SITE}upiti.html${address})`].join('\n')
  }
  const edge = (...cells) => (cells.some((c) => c.share < q.INNER) ? 'Only a smaller part of a square at the edge is covered by the atlas.' : null)

  function find({ query, latitude, longitude }) {
    if (latitude !== undefined || longitude !== undefined) {
      if (latitude === undefined || longitude === undefined) throw new Problem('Give both latitude and longitude.')
      const c = q.byId.get(Math.floor(longitude * 3) + '-' + Math.floor(latitude * 4))
      if (!c) throw new Problem('These coordinates are outside the area covered by the atlas (Serbia).')
      return `Square: ${square(c)}, ${count(c.lists.reduce((a, b) => a + b, 0), 'checklist')} in 2000–2025.`
    }
    if (!query || !plain(query)) throw new Problem('Give a species or place name in query, or latitude and longitude.')
    const birds = search(species, query), cells = search(squares, query)
    if (!birds.length && !cells.length) throw new Problem(`Nothing in the atlas matches "${query}". Try another spelling, the scientific name, or coordinates for a place: only one place per square has a name here.`)
    const list = (rows, show) => [...rows.slice(0, 10).map(([, x]) => '- ' + show(x)), ...(rows.length > 10 ? [`- and ${rows.length - 10} more; use a longer name`] : [])]
    return [...(birds.length ? ['Species:', ...list(birds, (b) => label(b) + (b.reason ? (b.reason === 'spojeno' ? ' – records merged with a related species' : ' – locations hidden for protection') : ''))] : []),
      ...(cells.length ? ['Squares:', ...list(cells, (x) => square(x.cell))] : [])].join('\n')
  }

  function inSquare({ square: text, period, limit }) {
    const [value, when] = PERIODS[period], r = q.inField(cell(text).id, value)
    const verdict = {
      dobro: 'The square is well visited, so the list of common species is probably complete. Rare and secretive species may still be missing.',
      srednje: 'Common species are probably on the list. There were too few checklists for the others.',
      slabo: 'Too few checklists for a conclusion. The species below were recorded, but the list is certainly incomplete.',
      nema: 'There is no eBird checklist for this period, so nothing is known. It does not mean there are no birds.',
    }[r.effort]
    return finish([`Square ${square(r.cell)}, ${when}: ${count(r.species.length, 'species', 'species')} recorded on ${count(r.lists, 'checklist')}.`,
      `Reliability: ${LEVEL[r.effort]}. ${verdict}`, edge(r.cell),
      ...(r.species.length ? ['Species, share of checklists, records:', ...r.species.slice(0, limit).map((x) => `- ${short(x.bird)}: ${percent(x.share)}, ${fmt(x.n)}`)] : []),
      r.species.length > limit ? `Shown: ${limit} most often recorded of ${r.species.length}. Raise limit for more.` : null],
    [NOT_COUNT, NO_PROOF, HIDDEN], { upit: 'polje', polje: r.cell.id, vreme: value })
  }

  function missing({ species: text, period }) {
    const b = bird(text)
    if (b.reason) return concealed(b)
    const [value, when] = PERIODS[period], r = q.gaps(b.id, value)
    const has = r.rows.filter((x) => x.kind === 'ima').length
    const of = (kind) => r.missing.filter((x) => x.kind === kind)
    const strong = of('jak'), fair = of('srednji')
    const sure = (i, text) => { const c = r.calibration[i]; return c.cases ? `Check on the same data: where ${text} are expected, species really were recorded in ${Math.round((100 * c.recorded) / c.cases)}% of squares.` : null }
    const row = (x) => `- ${square(x.cell)}: ${count(x.lists, 'checklist')}, about ${count(Math.max(1, Math.round(x.expected)), 'record')} expected, none found`
    const head = !r.total ? 'No eBird record in Serbia for this period, so there is nothing to compare with.'
      : r.missing.length ? `Unexpectedly missing from ${count(r.missing.length, 'square')} (${strong.length} strong, ${fair.length} medium leads).`
        : 'Not strikingly missing anywhere. Where it was not recorded there were few checklists, or it is rare in the surroundings too.'
    return finish([`${label(b)}, ${when}: recorded in ${has} of ${q.cells.length} squares. ${head}`,
      r.missing.length ? `Reliability: ${strong.length ? 'good for strong leads, medium for the rest' : 'medium'}. These are leads to check in the field, not proof of absence.` : r.total ? 'Reliability: low for absence. These data cannot show where the species is absent.' : 'Reliability: no data.',
      ...(strong.length ? ['Strong leads (10 or more records expected):', ...strong.map(row), sure(0, '10 or more records')] : []),
      ...(fair.length ? ['Medium leads (3 to 10 records expected):', ...fair.map(row), sure(1, '3 to 10 records')] : [])],
    ['Expected records come from how often the species is entered in surrounding squares with at least 30 checklists.',
      'Habitat is not considered: the square may simply lack it.', 'iNaturalist records are not checked here. The site shows them, so it can list fewer squares.'],
    { upit: 'praznine', vrsta: b.id, vreme: value })
  }

  function together({ species_a, species_b, period, limit }) {
    const pair = [bird(species_a), bird(species_b)]
    const secret = pair.filter((b) => b.reason)
    if (secret.length) return secret.map(concealed).join('\n\n')
    if (pair[0] === pair[1]) throw new Problem('Give two different species.')
    const [value, when] = PERIODS[period], r = q.together(pair[0].id, pair[1].id, value), n = r.count
    return finish([`${label(pair[0])} and ${label(pair[1])}, ${when}: both recorded in ${count(n.obe, 'square')}.`,
      `Only the first: ${n.prva}. Only the second: ${n.druga}. Neither, with at least 30 checklists: ${n.nijedna}. Neither, too few checklists: ${n.malo}.`,
      `Reliability: ${r.thin ? `medium. Of the squares with only one species, ${r.thin} ${r.thin === 1 ? 'has' : 'have'} fewer than 30 checklists, so the other may just be unrecorded.` : 'good. All squares with only one species have at least 30 checklists.'}`,
      ...(n.obe ? ['Squares with both, records of the first and second species:', ...r.shared.slice(0, limit).map((x) => `- ${square(x.cell)}: ${fmt(x.n[0])} and ${fmt(x.n[1])}, ${count(x.lists, 'checklist')}`)] : []),
      n.obe > limit ? `Shown: ${limit} of ${n.obe}. Raise limit for more.` : null],
    ['The same square does not mean the same place, the same day or any contact between the species.', NOT_COUNT, NO_PROOF],
    { upit: 'zajedno', vrsta: pair[0].id, druga: pair[1].id, vreme: value })
  }

  function compare({ square_a, square_b, period, limit }) {
    const pair = [cell(square_a), cell(square_b)]
    if (pair[0] === pair[1]) throw new Problem('Give two different squares.')
    const [value, when] = PERIODS[period], r = q.compare(pair[0].id, pair[1].id, value)
    const state = { upit: 'uporedi', polje: pair[0].id, drugo: pair[1].id, vreme: value }
    const head = `${square(pair[0])} (${count(r.lists[0], 'checklist')}) and ${square(pair[1])} (${count(r.lists[1], 'checklist')}), ${when}.`
    if (r.lists.includes(0)) return finish([head, 'Comparison is not possible: at least one square has no eBird checklist for this period.', 'Reliability: no data.'], [NO_PROOF], state)
    const weak = r.lists[1] < r.lists[0] ? 1 : 0
    const lines = r.only.flatMap((list, i) => {
      const clear = list.filter((x) => x.clear)
      return [`Clear difference, only in ${square(pair[i])}: ${clear.length}`,
        ...clear.slice(0, limit).map((x) => `- ${short(x.bird)}: ${percent(x.share)} of checklists, ${count(x.n, 'record')}`),
        ...(clear.length > limit ? [`- and ${clear.length - limit} more; raise limit`] : []),
        `Unclear, only there but too few records or checklists to conclude: ${list.length - clear.length}`]
    })
    return finish([head, `Species recorded in both: ${r.both.length}.`, `Reliability: ${LEVEL[r.effort[weak]]}. The less visited square has ${count(r.lists[weak], 'checklist')}.`, edge(...pair), ...lines],
      ['A clear difference needs at least 3 records in one square and at least 3 expected in the other.', NOT_COUNT, NO_PROOF, HIDDEN], state)
  }

  return { find, inSquare, missing, together, compare }
}
