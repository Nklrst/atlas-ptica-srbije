export const months = [
  'jan',
  'feb',
  'mar',
  'apr',
  'maj',
  'jun',
  'jul',
  'avg',
  'sep',
  'okt',
  'nov',
  'dec',
]
export const monthNames =
  'Januar Februar Mart April Maj Jun Jul Avgust Septembar Oktobar Novembar Decembar'.split(' ')
export const categories = {
  grupa: 'Grupa ptica',
  velicina: 'Veličina',
  boja: 'Boja',
  staniste: 'Stanište u celom arealu',
  ishrana: 'Ishrana',
  status: 'Status prisustva',
  evidence: 'Provera zapisa',
  red: 'Red',
  porodica: 'Porodica',
  rod: 'Rod',
  kretanje: 'Kretanje u celom arealu',
  gnezdo: 'Tip gnezda',
  podloga: 'Mesto gnežđenja',
  ponasanje: 'Društveno ponašanje',
  mesec: 'Mesec posmatranja',
  sezona: 'Sezona posmatranja',
  oblast: 'Oblast gnežđenja (samo ugrožene vrste)',
  geo: 'Prostorni podaci',
  osnova: 'Osnova zapisa',
  g_ck: 'Gnezdeća populacija po Crvenoj knjizi',
  ng_ck: 'Negnezdeća populacija po Crvenoj knjizi',
  sk: 'Kritički spisak 2015',
}
// Grupe prate terenske vodiče: red ili porodica, ptice pevačice podeljene po srodnosti i izgledu.
// Poslednja vrednost je vrsta čija fotografija predstavlja grupu.
export const groups = [
  ['grabljivice', 'Dnevne grabljivice', 'Orlovi, jastrebovi, mišari, eje, lunje i sokolovi', ['Accipitriformes', 'Falconiformes'], 'Aquila heliaca'],
  ['sove', 'Sove', 'Kukuvije, ćuk, kukumavke, buljina, utine i sove', ['Strigiformes'], 'Asio otus'],
  ['plovke', 'Patke, guske i labudovi', 'Plovke, utve, ronci, guske i labudovi', ['Anseriformes'], 'Anas crecca'],
  ['ronci', 'Gnjurci, vranci i nesiti', 'Ptice otvorenih voda koje rone ili love ribu, sa zovojem', ['Gaviiformes', 'Podicipediformes', 'Suliformes', 'Procellariiformes', 'Pelecanidae'], 'Pelecanus onocrotalus'],
  ['caplje', 'Čaplje, rode i ibisi', 'Krupne gazarice plićaka, sa flamingom', ['Ardeidae', 'Threskiornithidae', 'Ciconiiformes', 'Phoenicopteriformes'], 'Ciconia ciconia'],
  ['zdralovi', 'Ždralovi, liske i droplje', 'Barski petlovi, kokice, liska, ždralovi i droplje', ['Gruiformes', 'Otidiformes'], 'Porzana porzana'],
  ['sljukarice', 'Šljukarice i vivci', 'Gazarice muljevitih obala i vlažnih livada', ['Scolopacidae', 'Charadriidae', 'Recurvirostridae', 'Haematopodidae', 'Burhinidae', 'Glareolidae'], 'Recurvirostra avosetta'],
  ['galebovi', 'Galebovi i čigre', 'Galebovi, čigre i pomornici', ['Laridae', 'Stercorariidae'], 'Larus michahellis'],
  ['koke', 'Jarebice, prepelice i tetrebi', 'Prepelica, jarebice, kamenjarke, fazan, leštarka i tetrebi', ['Galliformes'], 'Coturnix coturnix'],
  ['golubovi', 'Golubovi, kukavice i srodnici', 'Golubovi, grlice, kukavice, sadža i aleksandar', ['Columbiformes', 'Cuculiformes', 'Pterocliformes', 'Psittaciformes'], 'Streptopelia decaocto'],
  ['ciope', 'Čiope, vodomari i srodnici', 'Čiope, leganj, vodomar, pčelarica, modrovrana i pupavac', ['Apodiformes', 'Caprimulgiformes', 'Coraciiformes', 'Bucerotiformes'], 'Alcedo atthis'],
  ['detlici', 'Detlići', 'Detlići, žune i vijoglava', ['Piciformes'], 'Picus viridis'],
  ['vrane', 'Vrane, svračci i čvorci', 'Krupnije pevačice: vrane, svrake, svračci, čvorci i vuga', ['Corvidae', 'Laniidae', 'Sturnidae', 'Oriolidae'], 'Garrulus glandarius'],
  ['laste', 'Ševe, pliske i laste', 'Pevačice otvorenih predela i neba', ['Alaudidae', 'Motacillidae', 'Hirundinidae'], 'Hirundo rustica'],
  ['senice', 'Senice, brgljezi i carići', 'Senice, kraljići, carić, brgljezi i puzići', ['Paridae', 'Aegithalidae', 'Remizidae', 'Panuridae', 'Sittidae', 'Certhiidae', 'Tichodromidae', 'Troglodytidae', 'Regulidae'], 'Parus major'],
  ['grmuse', 'Grmuše, trstenjaci i zviždići', 'Neupadljive pevačice grmlja i trske', ['Sylviidae', 'Acrocephalidae', 'Locustellidae', 'Phylloscopidae', 'Cettiidae', 'Cisticolidae'], 'Acrocephalus arundinaceus'],
  ['drozdovi', 'Drozdovi, slavuji i muharice', 'Drozdovi, slavuji, crvendać, crvenrepke, beloguze, muharice i vodenkos', ['Turdidae', 'Muscicapidae', 'Cinclidae', 'Prunellidae', 'Bombycillidae'], 'Erithacus rubecula'],
  ['zebe', 'Zebe, strnadice i vrapci', 'Zrnojedi kratkog, jakog kljuna', ['Fringillidae', 'Emberizidae', 'Calcariidae', 'Passeridae'], 'Carduelis carduelis'],
].map(([key, name, hint, taxa, cover], i) => ({ key, name, hint, taxa, cover, i }))
const other = { key: 'ostalo', name: 'Ostale ptice', hint: '', taxa: [], i: groups.length }
export const groupOf = (b) =>
  groups.find((g) => g.taxa.includes(b.porodica)) || groups.find((g) => g.taxa.includes(b.red)) || other
// Veličina u poređenju sa poznatim pticama. Vrsta na granici pripada u obe susedne grupe,
// jer posmatrač veličinu procenjuje iz daljine. Poslednja vrednost je ptica sa slike.
export const sizes = [
  ['Manja od vrapca', 'kraljić, plava senica', 'Cyanistes caeruleus'],
  ['Kao vrabac', 'zeba, crvendać', 'Passer domesticus'],
  ['Kao kos', 'čvorak, veliki detlić', 'Turdus merula'],
  ['Kao golub', 'svraka, vetruška', 'Columba livia'],
  ['Kao vrana ili patka', 'mišar, veliki galeb', 'Corvus cornix'],
  ['Kao čaplja ili veća', 'roda, labud, orao', 'Ardea cinerea'],
].map(([name, hint, cover]) => ({ name, hint, cover }))
// Granice između grupa: masa u gramima i zbir dužina krila, noge i kljuna u milimetrima.
const massCuts = [20, 55, 190, 450, 1400]
const reachCuts = [108, 150, 230, 370, 560]
const between = (x, cuts, tolerance) =>
  sizes.map((_, i) => i).filter(
    (i) => (i === 0 || x * tolerance >= cuts[i - 1]) && (i === cuts.length || x / tolerance < cuts[i]),
  )
export function sizeOf(b) {
  const number = (k) => Number((b.traits[k]?.vrednost || '').replace(',', '.')) || 0
  const mass = number('masa')
  const parts = ['krilo', 'pisak', 'kljun'].map(number)
  if (!mass) return []
  const found = between(mass, massCuts, 1.3)
  if (parts.every(Boolean)) {
    const reach = parts.reduce((n, x) => n + x, 0)
    // Duga krila i noge čine lakšu pticu naizgled većom (čiopa, galeb), a kratka je ne umanjuju.
    found.push(...between(reach, reachCuts, 1.12).filter((i) => i > Math.max(...found)))
    // Bele čaplje i gak su teški kao vrana, ali ih posmatrač poredi sa sivom čapljom.
    if (groupOf(b).key === 'caplje' && reach > 400) found.push(sizes.length - 1)
  }
  return [...new Set(found)].map((i) => sizes[i].name)
}
// Boja bilo gde na ptici, i na kljunu i nogama (podaci/registar/izgled.csv).
export const colours = [
  ['Crna', '#1d1f1e'],
  ['Bela', '#ffffff'],
  ['Siva', '#9aa09e'],
  ['Smeđa', '#7a5230'],
  ['Riđa ili narandžasta', '#d0712a'],
  ['Crvena', '#c22a26'],
  ['Žuta', '#f2cd2e'],
  ['Zelena', '#5d8a3a'],
  ['Plava', '#3f7fc0'],
  ['Ružičasta', '#e5a3a8'],
].map(([name, hex]) => ({ name, hex }))
export const seasons = { prolece: 'Proleće', leto: 'Leto', jesen: 'Jesen', zima: 'Zima' }
// Sezone nisu iste dužine: meseci i broj meseci za prosek po mesecu.
export const seasonMonths = {
  prolece: ['mar–maj', 3],
  leto: ['jun–jul', 2],
  jesen: ['avg–nov', 4],
  zima: ['dec–feb', 3],
}
const seasonIndex = { prolece: [2, 3, 4], leto: [5, 6], jesen: [7, 8, 9, 10], zima: [11, 0, 1] }
export const cc = {
  CR: 'Kritično ugrožena',
  EN: 'Ugrožena',
  VU: 'Ranjiva',
  NT: 'Skoro ugrožena',
  LC: 'Najmanja briga',
  RE: 'Regionalno iščezla',
  DD: 'Nedovoljno podataka',
  '/': 'Gnežđenje nije razmatrano',
  NA2: 'Podivljala populacija',
  NA3: 'Mešovito poreklo',
  NA4: 'Nova gnezdarica',
  NA5: 'Povratak gnežđenja',
  NA6: 'Moguće gnežđenje',
  NA1a: 'Uneta vrsta',
  NA3a: 'Nerazdvojeno poreklo',
  NA4a: 'Nerazdvojene populacije',
  NA5a: 'Prvi nalaz u periodu procene',
  NA6a: 'Neredovna na seobi ili zimovanju',
}
// Puno ime knjige umesto skraćenice CK.
export const fullNames = (x) => (x || '').replace(/ CK(?=¹|$)/, ' Crvenoj knjizi')
export const explain = (x) => (x ? (cc[x.replace('°', '')] || 'Bez procene') + ' (' + x + ')' : '')
// Šćiban i sar. (2015), Ptice Srbije – kritički spisak vrsta
export const skOcc = {
  A1: 'Više od 10 potvrđenih nalaza posle 1950.',
  A2: 'Manje od 10 potvrđenih nalaza posle 1950.',
  A: 'Potvrđeni nalazi posle 1950.',
  B: 'Nalazi samo pre 1950.',
  C: 'Unesena samoodrživa populacija',
  D1: 'Divlje poreklo nije isključeno',
  D2: 'Verovatno odbegla iz zatočeništva',
  ND: 'Nedovoljno dokumentovana, nije deo faune',
}
export const skBreed = {
  G: 'Gnezdi se, više od 10 puta posle 1950.',
  B: 'Gnezdila se samo 1800–1949.',
  D: 'Unesena gnezdarica',
  R: 'Gnezdila se manje od 10 puta posle 1950.',
  N: 'Nikad se nije gnezdila',
  E: 'Nestala kao gnezdarica posle 1950.',
}
const decode = (map, x) =>
  (x || '')
    .split(',')
    .filter(Boolean)
    .map((k) => {
      const meaning = map[k.replace('?', '')]
      if (!meaning) return k
      return (k.includes('?') ? 'Nesigurna ocena · ' : '') + meaning + ' (' + k + ')'
    })
export const skExplain = (b) => ({ occ: decode(skOcc, b.kategorija_sk), breed: decode(skBreed, b.gnezdjenje_sk) })
export const cap = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : '')
const latin = Object.fromEntries(
  [...'абвгдђежзијклљмнњопрстћуфхцчџш'].map((letter, i) => [
    letter, 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')[i],
  ]),
)
export const clean = (x) =>
  (x || '')
    .toLowerCase()
    .replace(/[а-яђјљњћџ]/g, (c) => latin[c] || c)
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Američko pisanje u engleskim nazivima: Gray Heron, Cream-colored Courser.
    .replace(/\bgray/g, 'grey')
    .replace(/colored\b/g, 'coloured')
    .replace(/\s+/g, ' ')
    .trim()
// Tekst onako kako ga vidi čitalac: na engleskoj strani prevod, inače isti.
export const shown = (x) => globalThis.prevedi?.(x) ?? x
export const collate = (a, b) => a.localeCompare(b, 'sr-Latn')
// SK beleži i prošlost, a CK ocenjuje populaciju. Poredi samo jasno različite ocene.
function breedingDifference(b) {
  const sk = b.gnezdjenje_sk?.split(',') || []
  if (!b.g_ck || b.g_ck === '/' || !sk.length) return ''
  if (sk.includes('N') && b.g_ck === 'NA4')
    return 'Kritički spisak 2015 ne potvrđuje gnežđenje. Crvena knjiga 2018 daje oznaku NA4, koja obuhvata i moguće gnežđenje.'
  if (b.g_ck === 'RE' && sk.some((k) => ['G', 'R', 'D'].includes(k)) && !sk.includes('E'))
    return 'Kritički spisak 2015 beleži ranije gnežđenje. Crvena knjiga 2018 ocenjuje gnezdeću populaciju kao regionalno iščezlu.'
  if (b.g_ck === 'NA6' && sk.some((k) => ['G', 'R'].includes(k)))
    return 'Kritički spisak 2015 beleži ranije gnežđenje. Crvena knjiga 2018 navodi moguće gnežđenje.'
  return ''
}

const picks = [
  215, 210, 227, 190, 324, 216, 221, 213, 157, 204, 178, 214, 184, 208, 362, 156, 175, 150, 226, 258,
]
// Prijave po mesecima za redosled. Za osetljive vrste ih nema, a kod beloguza eBird ne razdvaja dve vrste.
function records(b) {
  if (b.kalendar?.zasticeno) return null
  const from = b.kalendar?.spojeno ? b.inat : b.kalendar
  return months.map((k) => from?.[k] || 0)
}
const seasonOf = Object.fromEntries(Object.entries(seasons).map(([k, name]) => [name, seasonIndex[k]]))
const chosenMonths = (filters) => [
  ...(filters.mesec || []).map((m) => monthNames.indexOf(m)),
  ...(filters.sezona || []).flatMap((s) => seasonOf[s] || []),
]
// Koliko prijava ima u izabranim mesecima, a bez izbora u celoj godini. -1 znači da se ne zna.
export function reported(b, filters = {}) {
  if (!b.monthly) return -1
  const chosen = chosenMonths(filters)
  return b.monthly.reduce((n, x, i) => n + (!chosen.length || chosen.includes(i) ? x : 0), 0)
}
// Osetljive vrste i beloguze prolaze filter meseca i bez dokaza. To mora da piše uz njih.
export function unconfirmed(b, filters) {
  const chosen = chosenMonths(filters)
  if (!chosen.length || !(b.kalendar?.zasticeno || b.kalendar?.spojeno)) return ''
  if (chosen.some((i) => b.inat?.[months[i]] > 0)) return ''
  return b.kalendar.zasticeno
    ? 'Mesec nije potvrđen · prijave su skrivene radi zaštite ptica'
    : 'Mesec nije potvrđen · eBird prijave su spojene sa srodnom vrstom'
}
// Naziv zbog kog je ptica u rezultatima, ako to nije njen glavni naziv.
export function foundAs(b, text) {
  const q = clean(text).replace(/^["„“](.*)["“”]$/, '$1')
  if (q.length < 2 || Number.isFinite(score(b.names, q))) return ''
  const words = q.split(' ')
  return b.synonyms.find((s) => s.key.includes(q))?.name || b.synonyms.find((s) => words.every((w) => s.key.includes(w)))?.name || ''
}

// Opis izgleda se pretražuje po rečima bez nastavka: „žut stomak“ nalazi i „žutog stomaka“.
const sameWord = { trbuh: 'stomak', teme: 'kapa', braon: 'smedja', stomach: 'belly', beak: 'bill', chest: 'breast' }
const skipWords = ['ptica', 'ptice', 'pticu', 'boja', 'boje', 'ima', 'bird', 'with', 'the', 'and', 'has']
const stem = (word) =>
  (sameWord[word] || word).replace(/^beo$/, 'bel').replace(/(?<=...)(?:ima|ama|og|om|im|ih|oj|em|es|[aeious])$/, '')
// „Bez crvene tačke“ kaže šta ptica nema, pa ne sme da je nađe upit „crvena tačka“.
const missing = /\b(?:bez|nema|nemaju|nisu|no|not|without|lacks?|lacking)\b.*?(?=[.,:;]| i | ali | and | but |$)/gi
const lookWords = (x) =>
  clean(x).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !skipWords.includes(w)).map(stem)
// 8 kad su reči jedna do druge, 8.5 kad su samo u istoj rečenici opisa. Jedna reč nije dovoljna.
function lookScore(b, q) {
  const words = lookWords(q)
  if (words.length < 2) return Infinity
  let best = Infinity
  for (const said of b.look) {
    if (said.some((_, i) => words.every((w, j) => said[i + j]?.startsWith(w)))) return 8
    if (words.every((w) => said.some((x) => x.startsWith(w)))) best = 8.5
  }
  return best
}
export const fits = (b, key, values) => values.some((v) => b.facets[key].includes(v))
// Boja ne izbacuje pticu koja ima bar neku od izabranih, jer i opis može da izostavi boju.
// Redosled zato prvo gleda koliko je izabranih boja pogođeno.
export const colourHits = (b, filters = {}) => (filters.boja || []).filter((v) => b.facets.boja.includes(v)).length

export function prepare(b) {
  const t = b.traits
  const text = (k) => t[k]?.vrednost || ''
  const one = (x) => (x ? [cap(x)] : [])
  const split = (k) => text(k).split(', ').filter(Boolean).map(cap)
  const position = picks.indexOf(Number(b.id.slice(3)))
  const evidence = ['Crvena knjiga', 'Dodatni nalaz'].includes(b.osnova) ? 'Dokumentovano' : 'Za proveru'
  const geo = []
  if (b.areas.length || b.sites.some((x) => x.sloj === 'g')) geo.push('Navodi o gnežđenju')
  if (b.sites.some((x) => x.sloj === 'm')) geo.push('Mesta na seobi u literaturi')
  if (b.sites.some((x) => x.sloj === 'z') || b.seasons.zima) geo.push('Zimski nalazi')
  if (b.tracks.length) geo.push('Satelitsko praćenje')
  if (!geo.length && !Object.keys(b.seasons).length) geo.push('Bez prostornih podataka')
  const group = groupOf(b)
  // eBird ne deli prijave osetljivih vrsta, a GBIF ne razdvaja dve beloguze.
  // Mesec bez prijava tu nije podatak o vrsti, pa ih filter ne isključuje.
  const unknown = b.kalendar?.zasticeno || b.kalendar?.spojeno
  const facets = {
    grupa: [group.name],
    velicina: sizeOf(b),
    boja: b.izgled.boje.map(cap),
    evidence: [evidence],
    geo,
    staniste: split('sredine'),
    ishrana: one(text('ishrana')),
    red: one(b.red),
    porodica: one(b.porodica),
    rod: one(b.rod),
    osnova: one(b.osnova),
    status: one(b.status_grupa),
    kretanje: split('kretanje'),
    gnezdo: split('gnezdo'),
    podloga: split('podloga'),
    ponasanje: split('ponasanje'),
    // Istorijski navod (h) nije današnja oblast gnežđenja.
    oblast: b.areas.filter((x) => x.ocena !== 'h').map((x) => x.naziv),
    sezona: Object.keys(seasons)
      .filter((k) => unknown || b.seasons[k] || seasonIndex[k].some((i) => b.inat?.[months[i]] > 0))
      .map((k) => seasons[k]),
    mesec: unknown ? [...monthNames] : monthNames.filter((_, i) => b.kalendar?.[months[i]] > 0 || b.inat?.[months[i]] > 0),
    g_ck: one(explain(b.g_ck)),
    ng_ck: one(explain(b.ng_ck)),
    sk: b.kategorija_sk ? skExplain(b).occ : ['Bez unosa iz kritičkog spiska'],
  }
  return {
    ...b,
    status: fullNames(b.status),
    galerija: b.galerija?.length ? b.galerija : [b.portret, b.fotografije].filter(Boolean),
    documented: evidence === 'Dokumentovano',
    difference: breedingDifference(b),
    facets,
    group,
    rank: position < 0 ? 999 : position,
    weight: Number(text('masa').replace(',', '.')),
    names: [b.naziv_sr, b.naziv_lat, b.id, b.naziv_ck, b.naziv_sk, b.naziv_domaci, b.naziv_drugi].filter(Boolean).map(clean),
    synonyms: (b.sinonimi || []).map(([name]) => ({ name, key: clean(name) })),
    // Reči iz opisa staništa u Srbiji, onako kako piše na kartici.
    place: [text('staniste_srbija'), shown(text('staniste_srbija'))].map((x) => ' ' + clean(x).replace(/[^a-z0-9]+/g, ' ')),
    look: [b.izgled.opis, shown(b.izgled.opis)].flatMap((x) => x.replace(missing, '').split('.')).map(lookWords),
    monthly: records(b),
  }
}
// Iste kategorije kao u brojkama, vidi breeding_kind u alati/status_naziv.py. Tačan opis je na profilu.
const statuses = [
  'Gnezdarica', 'Nova ili nedavno potvrđena gnezdarica', 'Moguća gnezdarica', 'Nekadašnja gnezdarica', 'Negnezdarica',
  'Neredovna gošća', 'Pojedinačni nalazi i ostalo', 'Status nije u ovoj kopiji', 'Za proveru',
]
export function optionsFor(rows) {
  return Object.fromEntries(
    Object.keys(categories).map((k) => {
      const vals = [...new Set(rows.flatMap((b) => b.facets[k]))]
      return [
        k,
        k === 'mesec'
          ? monthNames
          : k === 'sezona'
            ? Object.values(seasons)
            : k === 'velicina'
              ? sizes.map((s) => s.name)
            : k === 'boja'
              ? colours.map((c) => c.name).filter((n) => vals.includes(n))
            : k === 'grupa'
              ? [...groups, other].map((g) => g.name).filter((n) => vals.includes(n))
            : k === 'status'
              ? statuses.filter((n) => vals.includes(n))
              : vals.sort((x, y) => collate(shown(x), shown(y))),
      ]
    }),
  )
}
export function score(names, q, exact) {
  if (!q) return 1
  if (names.slice(0, 3).includes(q)) return 0
  if (names.includes(q)) return 0.5
  if (exact) return Infinity
  if (names.some((v) => v.startsWith(q))) return 1
  if (names.some((v) => v.includes(q))) return 2
  if (q.split(' ').every((word) => names.some((v) => v.includes(word)))) return 3
  return Infinity
}
// Glavni naziv ima prednost, zatim drugi nazivi, pa stanište u Srbiji (samo od početka reči).
function match(b, q, exact) {
  const own = score(b.names, q, exact)
  if (own <= 1) return own
  const other = score(b.synonyms.map((s) => s.key), q, exact)
  // Tačan drugi naziv je bolji pogodak od dela tuđeg imena.
  if (other < 1) return 1.5
  if (Number.isFinite(own)) return own
  if (Number.isFinite(other)) return 3 + other
  if (!exact && q.length > 2 && b.place.some((x) => q.split(' ').every((w) => x.includes(' ' + w)))) return 9
  return Infinity
}
// Da li je ptica u rezultatima zbog opisa izgleda. Tada opis piše i na kartici.
export const foundByLook = (b, text) =>
  !Number.isFinite(match(b, clean(text), false)) && Number.isFinite(lookScore(b, clean(text)))
export function query(rows, text, filters, sort = 'grupa') {
  const raw = clean(text),
    exact = /^["„“].+["“”]$/.test(raw)
  const q = exact ? raw.slice(1, -1).trim() : raw
  const { min, max, ...rest } = filters
  const tests = Object.entries(rest).filter(
    ([key, vals]) => key in categories && Array.isArray(vals) && vals.length,
  )
  const matches = []
  const passes = (b) => {
    if ((min || max) && !(b.weight > 0)) return false
    if ((min && b.weight < Number(min)) || (max && b.weight > Number(max))) return false
    return tests.every(([k, values]) => fits(b, k, values))
  }
  for (const b of rows) {
    if (!passes(b)) continue
    const priority = match(b, q, exact)
    if (Number.isFinite(priority)) matches.push({ b, priority })
  }
  // Opis izgleda važi tek kad nijedno ime i stanište ne odgovaraju, da „siva čaplja“ ne donese i druge ptice.
  if (!matches.length && !exact)
    for (const b of rows) {
      const priority = passes(b) ? lookScore(b, q) : Infinity
      if (Number.isFinite(priority)) matches.push({ b, priority })
    }
  return matches
    .sort(
      ({ b: a, priority: x }, { b: b, priority: y }) =>
        x - y ||
        colourHits(b, filters) - colourHits(a, filters) ||
        (sort === 'grupa'
          ? a.group.i - b.group.i
          : sort === 'prijave'
          ? reported(b, filters) - reported(a, filters)
          : sort === 'izbor'
          ? a.rank - b.rank
          : sort === 'masa'
            ? a.weight - b.weight
            : sort === 'teze'
              ? b.weight - a.weight
              : sort === 'lat'
                ? collate(a.naziv_lat, b.naziv_lat)
                : sort === 'za'
                  ? collate(b.naziv_sr, a.naziv_sr)
                  : 0) ||
        collate(a.naziv_sr, b.naziv_sr),
    )
    .map((r) => r.b)
}
