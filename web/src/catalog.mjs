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
    return 'SK 2015 ne potvrđuje gnežđenje. CK 2018 daje oznaku NA4, koja obuhvata i moguće gnežđenje.'
  if (b.g_ck === 'RE' && sk.some((k) => ['G', 'R', 'D'].includes(k)) && !sk.includes('E'))
    return 'SK 2015 beleži ranije gnežđenje. CK 2018 ocenjuje gnezdeću populaciju kao regionalno iščezlu.'
  if (b.g_ck === 'NA6' && sk.some((k) => ['G', 'R'].includes(k)))
    return 'SK 2015 beleži ranije gnežđenje. CK 2018 navodi moguće gnežđenje.'
  return ''
}

const picks = [
  215, 210, 227, 190, 324, 216, 221, 213, 157, 204, 178, 214, 184, 208, 362, 156, 175, 150, 226, 258,
]
export function prepare(b) {
  const t = b.traits
  const text = (k) => t[k]?.vrednost || ''
  const one = (x) => (x ? [cap(x)] : [])
  const split = (k) => text(k).split(', ').filter(Boolean).map(cap)
  const position = picks.indexOf(Number(b.id.slice(3)))
  const evidence = ['Crvena knjiga', 'Dodatni nalaz'].includes(b.osnova) ? 'Dokumentovano' : 'Za proveru'
  const geo = []
  if (b.areas.length || b.sites.some((x) => x.sloj === 'g')) geo.push('Navodi o gnežđenju')
  if (b.sites.some((x) => x.sloj === 'm')) geo.push('Odmorišta seobe u literaturi')
  if (b.sites.some((x) => x.sloj === 'z') || b.seasons.zima) geo.push('Zimski nalazi')
  if (b.tracks.length) geo.push('Satelitsko praćenje')
  if (!geo.length && !Object.keys(b.seasons).length) geo.push('Bez prostornih podataka')
  const group = groupOf(b)
  // eBird ne deli prijave osetljivih vrsta, a GBIF ne razdvaja dve beloguze.
  // Mesec bez prijava tu nije podatak o vrsti, pa ih filter ne isključuje.
  const unknown = b.kalendar?.zasticeno || b.kalendar?.spojeno
  const facets = {
    grupa: [group.name],
    evidence: [evidence],
    geo,
    staniste: split('sredine'),
    ishrana: one(text('ishrana')),
    red: one(b.red),
    porodica: one(b.porodica),
    rod: one(b.rod),
    osnova: one(b.osnova),
    status: one((b.status || '').replace('¹', '')),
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
    galerija: b.galerija?.length ? b.galerija : [b.portret, b.fotografije].filter(Boolean),
    documented: evidence === 'Dokumentovano',
    difference: breedingDifference(b),
    facets,
    group,
    rank: position < 0 ? 999 : position,
    weight: Number(text('masa').replace(',', '.')),
    names: [b.naziv_sr, b.naziv_lat, b.id, b.naziv_ck, b.naziv_sk, b.naziv_domaci, b.naziv_drugi].filter(Boolean).map(clean),
  }
}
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
            : k === 'grupa'
              ? [...groups, other].map((g) => g.name).filter((n) => vals.includes(n))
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
export function query(rows, text, filters, sort = 'grupa') {
  const raw = clean(text),
    exact = /^["„“].+["“”]$/.test(raw)
  const q = exact ? raw.slice(1, -1).trim() : raw
  const { min, max, ...rest } = filters
  const tests = Object.entries(rest).filter(
    ([key, vals]) => key in categories && Array.isArray(vals) && vals.length,
  )
  const matches = []
  for (const b of rows) {
    if ((min || max) && !(b.weight > 0)) continue
    if ((min && b.weight < Number(min)) || (max && b.weight > Number(max))) continue
    if (!tests.every(([k, values]) => values.some((v) => b.facets[k].includes(v)))) continue
    const priority = score(b.names, q, exact)
    if (Number.isFinite(priority)) matches.push({ b, priority })
  }
  return matches
    .sort(
      ({ b: a, priority: x }, { b: b, priority: y }) =>
        x - y ||
        (sort === 'grupa'
          ? a.group.i - b.group.i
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
