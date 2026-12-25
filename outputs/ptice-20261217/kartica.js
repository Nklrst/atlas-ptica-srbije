'use strict'
// Leva kartica i traka „Na mapi“, zajedničke za Globus i 2D mapu. Nazivi, boje, razredi i objašnjenja
// stoje samo ovde, pa ne mogu da se razlikuju od mape do mape.
const KARTICA = (() => {
  const $ = (id) => document.getElementById(id)
  const esc = (t) =>
    String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const link = (url, label) => '<a target="_blank" rel="noopener" href="' + esc(url) + '">' + esc(label) + ' ↗</a>'
  const ref = (k, page) =>
    GEO.sources?.[k]?.[1] ? link(GEO.sources[k][1] + (page ? '#page=' + page : ''), GEO.sources[k][0] + (page ? ', PDF ' + page : '')) : esc(k)
  const fmt = (n) => n.toLocaleString('sr-Latn-RS')
  const cyrillic = Object.fromEntries([...'абвгдђежзијклљмнњопрстћуфхцчџш'].map((c,i) => [c, 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')[i]]))
  const plain = (s) =>
    s.toLowerCase().replace(/[а-яђјљњћџ]/g,c => cyrillic[c] || c).replaceAll('đ', 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const few = (n) => n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)
  const records = (n) => fmt(n) + ' ' + (few(n) ? 'prijave' : 'prijava')
  const seasons = ['Proleće', 'Leto', 'Jesen', 'Zima']
  const months = ['mart – maj', 'jun – jul', 'avgust – novembar', 'decembar – februar']

  const grades = {
    r: ['Redovno', '#2fae7c'],
    nr: ['Neredovno', '#e3923a'],
    m: ['Moguće', '#b07cc0'],
    'r i nr': ['Različita učestalost', '#5aa6bb'],
    h: ['Nekadašnje', '#a88466'],
  }
  const flyColors = { zima: '#ff7a45', gnezdjenje: '#5cc3ff' }
  const flyNames = { zima: 'Decembar – februar', gnezdjenje: 'Maj – jul' }
  // Telefon uspravno: mapa je odmah ispod ptice, a izbori ispod mape. Isti uslov stoji u globus.css.
  const phone = matchMedia('(max-width: 499px), (max-width: 760px) and (min-height: 551px)')

  const OBS = 'obs',
    NEST = 'gn',
    STOP = 'odm',
    FLY = 'seobe',
    TRACK = 'prac',
    STAT = 'status',
    RICH = 'bogatstvo'
  // Nizak prozor i položen telefon.
  const compact = matchMedia('(max-height: 550px)')
  const profiles = SPISAK.profiles || {}
  const documented = (k) => profiles[k]?.documented === true
  const included = Object.keys(GEO.birds).filter(documented)
  // Ocene ugroženosti (status-vrsta.js). Uži paket može da bude bez njih.
  const statusOf = (k) => (documented(k) && typeof STATUS !== 'undefined' && STATUS.v?.[k]) || null
  // Vrsta raširena u celoj Srbiji (Kritički spisak), bez podele na oblasti.
  const wholeCountry = (k) => GEO.prazno?.[k]?.g?.[0] === 'cela'
  const hasNest = (k) => GEO.birds[k].g.length > 0 || wholeCountry(k) || GEO.birds[k].p.some((p) => p[0] === 'g')
  const hasStop = (k) => GEO.birds[k].p.some((p) => p[0] === 'm')
  const hasFly = (k) => typeof SEOBE !== 'undefined' && !!SEOBE.birds[k]
  const NO_DATA = { [TRACK]: 'nema GPS podataka', [FLY]: 'nema seobe po regionima', [STOP]: 'nema mesta na seobi iz literature', [NEST]: 'nema karte gnežđenja' }
  const LAYER_NAMES = { [OBS]: 'Gde je viđena', [NEST]: 'Gnežđenje', [STOP]: 'Mesta na seobi', [FLY]: 'Seobe po regionima', [TRACK]: 'Praćene ptice' }
  // Područja iz slojevi.js, ista za svaku pticu, i svetske prijave izabrane ptice.
  const MAP_LAYERS = { svet: 'Prijave vrste u svetu · GBIF', iba: 'IBA područja Srbije', zastita: 'Zaštićena područja', vode: 'Plavne zone i bare' }
  // Pitanje „Kuda se seli“ ima tri vrste podataka. Prva dva prikaza izlaze iz Srbije.
  const WAYS = [FLY, TRACK, STOP]
  const WORLD = [FLY, TRACK]
  const SHARE_CLASSES = [[0, '0%'], [Number.MIN_VALUE, '<1%'], [1, '1–<5%'], [5, '5–<10%'], [10, '10%+']]
  const CLASSES = [
      [1, '1'],
      [2, '2–4'],
      [5, '5–19'],
      [20, '20–99'],
      [100, '100+'],
    ],
    RICH_CLASSES = [
      [1, '1–4'],
      [5, '5–19'],
      [20, '20–49'],
      [50, '50–99'],
      [100, '100+'],
    ],
    // Pokrivenost: od desetina do stotina hiljada prijava po polju, logaritamska skala.
    COVER_CLASSES = [
      [1, '1–99'],
      [100, '100–999'],
      [1000, '1.000–9.999'],
      [10000, '10.000–99.999'],
      [100000, '100.000+'],
    ],
    CLASS_TONES = [0, 1, 3, 4, 5],
    SHARE_COLORS = ['#cbd2d5', '#99dcc8', '#62b699', '#34947d', '#126958', '#05382e']
  const classOf = (n, classes = CLASSES) => classes.reduce((c, [min], i) => (n >= min ? i : c), 0)
  const ramps = {
    // Prijave svih ptica su bez boje, jer plava znači iNaturalist, a zelena udeo.
    all: ['#e6e1d5', '#cfc8b8', '#b7ae9b', '#958b77', '#6b6250', '#3f392d'],
    warm: ['#f6dfae', '#efb874', '#e58a4c', '#d0602d', '#a8401c', '#7c2a12'],
    rich: ['#ece6fa', '#cbbdf0', '#a68fe0', '#8064c9', '#5e44aa', '#3e2b7d'],
  }
  // iNaturalist su uvek plavi krugovi, na obe mape. Veličina je razred, a sivo je 0% kod udela.
  const INAT_BLUE = '#2b69a3', INAT_ZERO = '#7d898e'
  // Sve što može da se doda preko glavnog prikaza.
  const EXTRAS = [OBS, NEST, STOP, FLY, TRACK, ...Object.keys(MAP_LAYERS)]
  // Oznaka vrste na GBIF-u.
  const gbifKey = (k) => (typeof SPISAK === 'undefined' ? null : (SPISAK.keys?.[k] ?? null))
  // Uz premalo podataka udeo ne znači ništa, pa polje nema boju razreda: bledo je i išarano. Prva boja je podloga, druga linije.
  const FEW_TONES = { zero: ['#f1f2f2', '#87939a'], seen: ['#e0f5ee', '#23856d'], cover: ['#f4f1ea', '#958b77'] }
  const small = 20
  // Status: cela Srbija obojena bojom nacionalne kategorije ugroženosti (Crvena knjiga). Nije mapa gustine.
  const RL = {
    RE: ['Regionalno iščezla', '#6b3d8f'],
    CR: ['Kritično ugrožena', '#d81e05'],
    EN: ['Ugrožena', '#fc7f3f'],
    VU: ['Ranjiva', '#f9e814'],
    NT: ['Skoro ugrožena', '#cce226'],
    LC: ['Najmanja briga', '#60c659'],
    EX: ['Izumrla', '#1c1c1c'],
    DD: ['Nedovoljno podataka', '#b9b9ad'],
    NA: ['Nije procenjivana', '#8d9a96'],
  }
  const rlCode = (v) => (v || '').replace(/[°\d a-z]/g, '').replace(/^\/$/, '') || ''
  const MAIN_NAMES = { [OBS]: 'gde je viđena', [NEST]: 'gde se gnezdi', [FLY]: 'seoba po regionima', [TRACK]: 'praćene ptice', [STOP]: 'mesta na seobi', [STAT]: 'koliko je ugrožena', [RICH]: 'broj vrsta po polju' }
  const layerName = (l) => LAYER_NAMES[l] || MAP_LAYERS[l]
  // Sezona, sloj, izvor i boja stoje u adresi iza oznake vrste. Iste reči čita i 2D mapa (atlas.js, query).
  const SEASON_WORDS = ['prolece', 'leto', 'jesen', 'zima']
  const LAYER_WORDS = { [NEST]: 'gnezdjenje', [STOP]: 'mesta', [FLY]: 'seobe', [TRACK]: 'pracene', [STAT]: 'status' }
  // Dodati slojevi stoje u „slojevi“. Prijave su glavni prikaz bez reči u adresi, pa im ovde treba ime.
  const EXTRA_WORDS = { [OBS]: 'prijave', [NEST]: 'gnezdjenje', [STOP]: 'mesta', [FLY]: 'seobe', [TRACK]: 'pracene', svet: 'svet', iba: 'iba', zastita: 'zastita', vode: 'vode' }
  return {
    $, CLASSES, CLASS_TONES, COVER_CLASSES, EXTRAS, EXTRA_WORDS, FEW_TONES, FLY, INAT_BLUE, INAT_ZERO, LAYER_NAMES,
    LAYER_WORDS, MAIN_NAMES, MAP_LAYERS, NEST, NO_DATA, OBS, RICH, RICH_CLASSES, RL, SEASON_WORDS,
    SHARE_CLASSES, SHARE_COLORS, STAT, STOP, TRACK, WAYS, WORLD, classOf, compact, cyrillic, esc, few,
    flyColors, flyNames, fmt, gbifKey, grades, hasFly, hasNest, hasStop, layerName, link, months, phone, plain,
    documented, included, profiles, ramps, records, statusOf, ref, rlCode, seasons, small, wholeCountry,
  }
})()
// `map` daje trenutno stanje (id, b, mode, shown…) i radnje svoje mape (choose, setMode, draw…).
function createCard(map) {
  const {
    $, CLASSES, CLASS_TONES, COVER_CLASSES, EXTRAS, EXTRA_WORDS, FEW_TONES, FLY, INAT_BLUE, INAT_ZERO, LAYER_NAMES,
    LAYER_WORDS, MAIN_NAMES, MAP_LAYERS, NEST, NO_DATA, OBS, RICH, RICH_CLASSES, RL, SEASON_WORDS,
    SHARE_CLASSES, SHARE_COLORS, STAT, STOP, TRACK, WAYS, WORLD, classOf, compact, cyrillic, esc, few,
    flyColors, flyNames, fmt, gbifKey, grades, hasFly, hasNest, hasStop, layerName, link, months, phone, plain,
    documented, included, profiles, ramps, records, statusOf, ref, rlCode, seasons, small, wholeCountry,
  } = KARTICA
  // Ove radnje i izvedeno stanje daje mapa. Ono što se menja (id, b, mode, source, shown…) čita se kao map.x.
  const {
    CELL_KM, FINE, INAT_DATA, LAYERS, TRACKS, aggregate, both, choose, circles, countsOf, fields, gridOpen,
    gridSource, hasMigration, hasObs, hasTracks, layerHas, maps, on, oneSource, openObs, others, overlay, periodLabel,
    question, ready, setMode, solo, waiting,
  } = map
  // Gnezdeća i negnezdeća populacija imaju zasebne ocene. Boja prikazuje jednu izabranu, bez mešanja.
  let population = 'ck_g'
  const populationCode = (st, field) => (RL[rlCode(st?.[field])] ? rlCode(st[field]) : '')
  const shownPopulation = (st) =>
    populationCode(st, population) ? population : ['ck_g', 'ck_ng'].find((f) => populationCode(st, f)) || population
  const nationalCode = (st) => populationCode(st, shownPopulation(st))
  const pct = (n) => n > 0 && n < 0.01 ? '&lt;0,01%' : fmt(+n.toFixed(2)) + '%'
  function ratio(n, total) {
    return total ? pct(100 * n / total) + ' (' + fmt(n) + ' od ' + fmt(total) + ')' : 'nema prijava nijedne ptice'
  }
  function sample(n) {
    return n && n < small ? '<strong class="caution">Mali uzorak · manje od ' + small + ' prijava svih ptica.</strong>' : ''
  }
  // Broj mesta iz literature na mapi, nezavisno od ostalih uključenih slojeva.
  const siteCount = (kind) => new Set(map.b.p.filter((p) => p[0] === kind && p[2] != null).map((p) => p[1])).size
  const how = (text) => '<details class="how"><summary>Kako čitati ovaj prikaz</summary>' + text + '</details>'
  // ---------------------------------------------------------------- legenda
  const key = (color, text, cls = '') => '<span><i class="' + cls + '" style="background:' + color + '"></i>' + esc(text) + '</span>'

  function classesHtml(classes, colors) {
    return '<div class="classes">' + classes.map(([, label], i) =>
      key(colors[CLASS_TONES[i]], label)).join('') + '</div>'
  }
  function reportClasses(classes, colors) {
    if (!circles()) return classesHtml(classes, colors)
    return '<div class="classes">' + classes.map(([min, label], i) =>
      '<span><i class="dot" style="--d:' + (6 + 3.5 * i) + 'px;background:' + (min ? INAT_BLUE : INAT_ZERO) + '"></i>' + esc(label) + '</span>').join('') + '</div>'
  }
  const fewKey = (tone, text) => {
    if (circles()) return key(tone === 'zero' ? '#ffffff' : '#dcebf6', text, 'round few' + (tone === 'zero' ? ' zero' : ''))
    const [ground, line] = FEW_TONES[tone]
    return key('repeating-linear-gradient(45deg,' + ground + ' 0 3px,' + line + ' 3px 4.5px)', text, 'sparse')
  }
  const fewKeys = () => '<div class="keys">' + fewKey('zero', 'nije prijavljena, premalo podataka') +
    fewKey('seen', 'prijavljena, premalo podataka, manje od ' + small + ' prijava svih ptica') + '</div>'
  const inatKey = () => '<div class="keys">' + key(INAT_BLUE, 'Plavi krug · iNaturalist, veći znači više prijava', 'round') + '</div>'
  // Uključeni dodatni slojevi: boja i značenje, da se ne pomešaju sa prijavama izabrane vrste.
  function otherLayers() {
    const list = others()
    const absent = waiting().filter((l) => l !== map.mode)
    const missing = absent.length ? '<p class="caution no-data">Uključeno, ali nema podataka za ovu pticu · ' + absent.map((l) => LAYER_NAMES[l]).join(' · ') + '</p>' : ''
    if (!list.length) return missing
    const body = {
      [OBS]: () => '<p>' + (map.share ? 'Udeo po polju' : 'Broj prijava po polju') + ' · 2000–2025 · ' + periodLabel() + '</p>' +
        reportClasses(map.share ? SHARE_CLASSES : CLASSES, map.share ? SHARE_COLORS : ramps.warm) + (map.share ? fewKeys() : overlay() ? inatKey() : ''),
      [NEST]: () => map.b.g.length ? '<p>Crvena knjiga, stanje do 2016.</p><div class="keys">' + Object.entries(grades)
          .filter(([code]) => map.b.g.some(([, grade]) => grade === code)).map(([, [label, color]]) => key(color, label)).join('') + '</div>'
        : wholeCountry(map.id) ? '<div class="keys">' + key('repeating-linear-gradient(-45deg,#dcebd9 0 3px,#4f8a5b 3px 6px)', 'Cela Srbija, bez podele na oblasti') + '</div>'
          : '<div class="keys">' + key('#ffffff', 'Zasebni lokalni izvori', 'round') + '</div>',
      [STOP]: () => '<div class="keys">' + key('#ffd166', 'Mesto iz literature', 'round') + '</div>',
      [FLY]: () => '<div class="keys">' + ['gnezdjenje', 'zima'].filter((s) => map.flyPeriod === 'sve' || map.flyPeriod === s)
        .map((s) => key(flyColors[s], flyNames[s], 'round')).join('') + '</div>',
      [TRACK]: () => '<p>Svaka linija je jedna praćena ptica.</p>',
    }
    const grid = on(OBS) && on(NEST)
    return missing + '<div class="group other-layers"><p class="scale-title">Još na mapi</p>' +
      list.map((l) => '<section><b>' + LAYER_NAMES[l] + '</b>' + body[l]() + '</section>').join('') +
      (grid ? '<p class="soft">Dok su uključene prijave, gnežđenje je obris sa šrafurom, da se boje ne mešaju.</p>' : '') +
      '<p class="soft">Slojevi potiču iz različitih izvora i godina. Ako se poklapaju, to ne dokazuje da su povezani.</p></div>'
  }
  function extraLayers() {
    const { iba, zastita, vode } = maps.state
    const rows = [
      iba && key('#6933a8', 'Ljubičaste tačke · područja važna za ptice (IBA)', 'round'),
      zastita && key('#49aa1f', 'Zelene površine · zaštićena područja prirode'),
      vode && key('linear-gradient(90deg,#d22,#939,#23d)', 'Crvene do plave površine · od retko plavljenih do skoro stalno pod vodom'),
      maps.active.svet && key('linear-gradient(90deg,#fe0,#f80,#d60a00)', 'Žuta do crvena polja · prijave ove vrste u svetu (GBIF)'),
    ].filter(Boolean)
    return rows.length ? '<div class="group extra-layers"><p class="scale-title">Dodatni slojevi na mapi</p><div class="keys">' + rows.join('') + '</div>' +
      (iba || zastita || vode ? '<p class="soft">' + [iba && 'Tačke', (zastita || vode) && 'površine'].filter(Boolean).join(' i ').replace(/^p/, 'P') +
        ' ne pokazuju gde je ptica viđena.</p>' +
        (on(OBS) && (iba || zastita) ? '<p class="soft">Kvadrat je širok oko ' + (FINE ? 7 : 27) + ' km. Ako dodiruje takvo područje, ptica nije nužno viđena u njemu.</p>' : '') : '') + '</div>' : ''
  }
  // Naslov odgovora počinje imenom ptice, da se zna na koga se odnosi.
  const title = (text) => '<h3>' + (map.mode === RICH ? 'Sve vrste zajedno' : esc(map.b.n[0])) + ' · ' + text + '</h3>'
  function gridLegend() {
    const rich = map.mode === RICH
    const total = fields().reduce((sum, [, n]) => sum + n, 0)
    const count = Object.values(aggregate().reports).reduce((sum, n) => sum + n, 0)
    const top = Math.max(0, ...Object.values(aggregate().species))
    const relative = !rich && map.share
    const seen = both() && !rich ? Object.values(countsOf(map.id, 'inat')).reduce((sum, n) => sum + n, 0) : 0
    const merged = !rich && map.source !== 'inat' && GEO.spojeno?.includes(map.id)
    // Svaki izvor u svojoj koloni: naziv iznad, broj ispod.
    const stat = (name, n) => '<span><small>' + name + '</small> ' + records(n) + '</span>'
    const numbers = rich ? 'Do ' + fmt(top) + (few(top) ? ' vrste' : ' vrsta') + ' u jednom kvadratu'
      : relative ? 'Udeo u celoj Srbiji · ' + ratio(total, count) : total ? (both() ? stat('eBird', total) + (seen ? stat('iNaturalist', seen) : '') : records(total))
        : seen ? stat('iNaturalist', seen) : GEO.zasticeno?.includes(map.id) ? 'Skriveno radi zaštite' : merged ? 'Spojeno sa srodnom vrstom' : 'Nema prijava u preseku'
    const choice = (label, buttons, cls = '') => '<div class="choice"><span>' + label + '</span><div class="metrics' + cls + '" role="group" aria-label="' + label + '">' + buttons + '</div></div>'
    const metric = (value, label) => '<button data-metric="' + value + '" aria-pressed="' +
      ((value === 'share') === map.share) + '">' + label + '</button>'
    if (map.unavailable) return title('mreža prijava') + '<p class="caution">' + map.unavailable + '</p>'
    const hiddenPlaces = GEO.zasticeno?.includes(map.id) || merged
    return title(rich ? 'broj vrsta po polju' : relative ? 'udeo među pticama' : 'broj prijava') +
      '<div class="stats">' + numbers + '</div>' +
      '<div class="eyebrow">' + (rich ? '' : gridSource() + ' · ') + '2000–2025 · ' + periodLabel() + '</div>' +
      '<div class="group scale">' +
      (!rich && map.source !== 'ebird' && INAT_DATA?.bezMesta?.[map.id] ? '<p class="caution">iNaturalist prijave sa zamagljenim ili nepreciznim mestom: ' + fmt(INAT_DATA.bezMesta[map.id]) + '. Ne računamo ih, pa ovo ne znači da ptica nije prijavljena.</p>' : '') +
      (!rich && !total && !seen ? (GEO.zasticeno?.includes(map.id)
        ? '<p class="caution">Skriveno radi zaštite · eBird za Srbiju ne deli prijave ove osetljive vrste.' + (INAT_DATA ? ' Zato ni iNaturalist prijave ovde ne prikazujemo.' : '') + ' Vrsta je zabeležena u Srbiji, ali ne pokazujemo gde.</p>'
        : merged ? '' : '<p>Ovaj izbor nema prijava sa položajem. To ne dokazuje odsustvo vrste.</p>') : '') +
      (merged ? '<p class="caution">Spojeno sa srodnom vrstom · GBIF ne razdvaja eBird prijave istočne i zapadne sredozemne beloguze. To ne znači da vrsta nije viđena.</p>' : '') +
      (relative ? '<p>Koliki deo svih prijava ptica u polju čini izabrana vrsta. Na primer, 5% znači 5 od svakih 100 prijava.' +
        (hiddenPlaces ? '' : (circles() ? ' Sivi krug' : ' Sivo polje') + ': ima prijava drugih ptica, a izabrane vrste nema.') + '</p>' + sample(count) : '') +
      (rich ? classesHtml(RICH_CLASSES, ramps.rich) : reportClasses(relative ? SHARE_CLASSES : CLASSES, relative ? SHARE_COLORS : ramps.warm)) +
      (relative ? fewKeys() : '') +
      (overlay() && seen ? inatKey() : '') +
      '<p class="caution">' + (rich ? 'Klikni polje za spisak. Osam vrsta nije ubrojano, jer eBird skriva njihove prijave radi zaštite ptica.'
        : (circles() ? 'Krug meri prijave' : 'Boja meri prijave') + ', a ne broj ptica. Prazno polje ne znači da ptice nema.') + '</p>' +
      '</div>' +
      (INAT_DATA || (!rich && documented(map.id)) ? '<div class="group controls">' +
        (INAT_DATA ? choice('Izvor prijava', [['oba', 'Oba izvora'], ['ebird', 'eBird'], ['inat', 'iNaturalist']].map(([v, t]) =>
          '<button data-source="' + v + '" aria-pressed="' + (map.source === v) + '"' + (v === 'oba' && oneSource() ? ' disabled' : '') + '>' + t + '</button>').join(''), ' sources') : '') +
        (!rich && documented(map.id) ? choice('Mapa pokazuje', metric('count', 'Broj prijava') + metric('share', 'Udeo među pticama')) : '') +
        (INAT_DATA && oneSource() ? '<p class="soft">Ovde se bira jedan izvor, jer prijave iz dva izvora ne sabiramo.</p>' : '') + '</div>' : '') +
      otherLayers() + extraLayers() +
      (FINE ? '<div class="group">' + map.byMonth(rich, relative) + '</div>' : '') + '<div class="group">' +
      map.comparison() +
      '</div>' +
      (map.breakdown?.() || '') +
      how((rich ? '<p>Broj dokumentovanih profila sa prijavom po polju.</p>' : relative ? '<p>Udeo olakšava poređenje polja sa mnogo i sa malo posmatrača.</p>'
        : '<p>Koliko puta je izabrana vrsta prijavljena u polju. Gde ima više posmatrača, stiže i više prijava.</p>') +
        (both() ? '<p>' + (rich ? 'Vrsta se računa ako je beleži bar jedan izvor. Prijave svih ptica brojimo samo iz eBird-a.' :
          'Izvore ne sabiramo, jer ista osoba može da prijavi istu pticu u oba.') + '</p>' : '') +
        '<p><b>Zašto su kvadrati toliki?</b></p>' +
        '<p>Jedno polje je kvadrat od oko ' + CELL_KM + '. Mreža je ista za sve ptice. Veličina kvadrata zato ne govori koliko ptica ima, niti koliki prostor koriste.</p>' +
        '<p>U manjim kvadratima često ima premalo prijava za poređenje. Ovako krupni ne otkrivaju ni tačno mesto nalaza, što je važno za osetljive vrste.</p>' +
        '<p>Zato se ne vidi gde je u kvadratu ptica viđena.' + (rich || !circles() ? ' Jedna prijava boji ceo kvadrat.' : '') +
        (!rich && (circles() || overlay()) ? ' Krug stoji u sredini kvadrata, a ne na mestu nalaza.' : '') + '</p>' +
        '<p><b>Podaci</b></p>' +
        '<p>' + gridSource() + ' · RS i XK · 2000–2025. Prijave ne mere broj ptica ni posmatrača i nisu procena populacije.' + (GEO.godina ? ' ' + GEO.godina + ' <a href="o-podacima.html#godina">Zašto?</a>' : '') + '</p>' +
        '<p>Zbirni prikazi obuhvataju ' + included.length + ' dokumentovanih profila, uključujući istorijske i unete vrste. Vrste za proveru su izostavljene. Na poređenja utiču razlike u pokrivenosti i ponovljene prijave.</p>' +
        '<p>Proleće · mart – maj, leto · jun – jul, jesen · avgust – novembar, zima · decembar – februar. Sezone različito traju. Meseci sabiraju godine i ne pokazuju trend.</p>' +
        '<p>Stariji kalendar, grublja mreža i ovaj presek mogu se razlikovati zbog filtera, datuma upita i rubnih polja. Licence prijava · eBird CC BY 4.0, iNaturalist uglavnom CC BY-NC 4.0, samo za nekomercijalnu upotrebu.</p>')
  }
  // Spisak vrsta u kliknutom polju zbirne mape.
  function richBody(k) {
    const list = included
      .map((x) => [x, countsOf(x)[k] || 0, both() ? countsOf(x, 'inat')[k] || 0 : 0])
      .filter(([, n, m]) => n || m)
      .sort((a, z) => z[1] - a[1] || z[2] - a[2])
    return (
      '<p>Prijave svih ptica u polju · ' + fmt(aggregate().reports[k] || 0) + '</p>' + sample(aggregate().reports[k]) +
      '<p>Kvadrat od oko ' + CELL_KM + ', ' + periodLabel() + '. Dokumentovani profili (klikni za mapu vrste):</p><div class="picks">' +
      list
        .map(([x, n, m]) => '<button data-pick="' + x + '">' + esc(GEO.birds[x].n[0]) + ' <small>' + fmt(n) + (m ? ' · iNat ' + fmt(m) : '') + '</small></button>')
        .join('') +
      '</div>' + (GEO.zasticeno?.length ? '<p class="soft">Na spisku nema ' + GEO.zasticeno.length + ' osetljivih vrsta. Zabeležene su u Srbiji, ali mesta skrivamo radi zaštite.</p>' : '')
    )
  }
  function national(st) {
    const status = st?.status || map.b.n[3]
    return documented(map.id) && status ? esc(status.replaceAll('¹', '').replace(/ CK$/, ' Crvenoj knjizi')) : 'Status nije utvrđen u ovom prikazu'
  }
  function statusBody(st) {
    const ckMeaning = {
      NA2: 'Podivljala populacija', NA3: 'Mešovito poreklo', NA4: 'Nova gnezdarica',
      NA5: 'Povratak gnežđenja', NA6: 'Moguće gnežđenje', NA1a: 'Uneta vrsta',
      NA3a: 'Nerazdvojeno poreklo', NA4a: 'Nerazdvojene populacije',
      NA5a: 'Prvi nalaz u periodu procene', NA6a: 'Neredovna na seobi ili zimovanju',
    }
    const chip = (raw) => {
      const c = rlCode(raw)
      return RL[c] ? '<span class="rl" style="--rl:' + RL[c][1] + '"><b>' + esc(raw) + '</b> ' + (ckMeaning[raw] || RL[c][0]) + '</span>'
        : raw === '/' ? 'Nije razmatrano' : esc(raw || 'Nema podatka')
    }
    const explainCodes = (codes, meanings) => (codes || '').split(',').map(code => {
      const text = meanings?.[code.replace('?', '')]
      return text ? '<div>' + esc(code) + ' · ' + esc(text) + '</div>' : ''
    }).join('')
    const row = (title, value) => '<dt>' + title + '</dt><dd>' + value + '</dd>'
    const trend = (label, value, period) => value && period
      ? '<p>' + label + ' (' + esc(period) + ') · ' + esc(value) + '</p>' : ''
    const sk = profiles[map.id]?.skPage
    const different = st.sk_g?.split(',').includes('N') && st.ck_g === 'NA4'
    const skBreed = st.sk_g || '—'
    const pairs = st.parovi
    const code = nationalCode(st)
    return title(code ? RL[code][0].toLowerCase() + ' (' + code + ')' : 'koliko je ugrožena') +
      '<div class="eyebrow">Status u Srbiji · ' + national(st) + '</div>' +
      (code ? '<p class="caution">Boja je ocena za celu Srbiju, a ne mesto gde ptica živi.</p>' : '') +
      '<p>Sve ocene ovde važe za Srbiju' + (st.evropa ? ', osim redova Evropa i Svet' : st.svet ? ', osim reda Svet' : ', ne za ceo svet') + '. Ptica može kod nas da bude ugrožena, a u svetu brojna, i obrnuto. ' +
        link(st.svet_url || 'https://www.iucnredlist.org/search?query=' + encodeURIComponent(map.b.n[1]), 'Svetska ocena na Crvenoj listi IUCN') + '</p>' +
      (st.novost ? '<p>'+esc(st.novost.tekst)+' <a href="'+esc(st.novost.url)+'" target="_blank" rel="noopener">'+esc(st.novost.izvor)+' ↗</a></p>' : '') +
      (different ? '<p class="caution">Razlika izvora · Kritički spisak 2015 (' + esc(skBreed) + ') ne potvrđuje gnežđenje. Crvena knjiga 2018 ima oznaku NA4, koja obuhvata i moguće gnežđenje.</p>' : '') +
      (st.napomena_takson ? '<p class="caution">' + esc(st.napomena_takson) + '</p>' : '') +
      (['ck_g', 'ck_ng'].every((f) => populationCode(st, f)) ? '<div class="metrics" role="group" aria-label="Populacija na mapi">' +
        [['ck_g', 'Gnezdeća'], ['ck_ng', 'Van gnežđenja']].map(([v, t]) =>
          '<button data-population="' + v + '" aria-pressed="' + (shownPopulation(st) === v) + '">' + t + '</button>').join('') + '</div>' : '') +
      '<dl class="status">' +
      row('Ugroženost, ptice na gnežđenju', chip(st.ck_g)) + row('Ugroženost, van gnežđenja', chip(st.ck_ng)) +
      row('Kritički spisak 2015' + (sk ? ', str. ' + sk : ''), 'Prisutnost · ' + esc(st.sk || '—') +
        '<br>Gnežđenje · ' + esc(skBreed)) +
      (st.evropa ? row('Evropa, BirdLife 2015', chip(st.evropa)) : '') +
      (st.svet ? row('Svet, IUCN ' + esc(st.svet_god), chip(st.svet) + (st.svet_sira ? '<br>Zajedno sa srodnicima, kao ' + esc(st.svet_sira) : '')) : '') +
      '</dl>' +
      (st.sk || st.sk_g ? '<details class="how"><summary>Kodovi Kritičkog spiska (2015)</summary>' +
        explainCodes(st.sk, SPISAK.skOcc) + explainCodes(skBreed.split(' ')[0], SPISAK.skBreed) +
        '<p>Upitnik označava nesigurnost u izvoru.</p></details>' : '') +
      '<div class="pop">' +
      (pairs?.length === 2 && pairs.every(Number.isFinite)
        ? '<b>' + [...new Set(pairs)].map(fmt).join('–') + ' gnezdećih parova</b><p>Procena za Srbiju · ' +
          esc(st.period || 'period nepoznat') + (st.izvor_pop ? ' · ' + esc(st.izvor_pop) : '') + '</p>' +
          (st.novost ? '' : '<p>Noviju procenu za celu Srbiju nismo uneli. Današnja brojnost može biti drugačija.</p>')
        : '<p>Procena broja parova nije dostupna u ovom preseku. To ne znači nula parova.</p>') +
      (st.pop ? '<p>' + esc(st.pop) + '</p>' : '') +
      trend('Kratkoročni trend', st.trend, st.period_trenda) +
      trend('Dugoročni trend', st.trend_dugi, st.period_dugi) + '</div>' +
      '<p>Ugroženost · ' +
      (typeof STATUS !== 'undefined' && STATUS.ck ? link(STATUS.ck + (st.ck_strana ? '#page=' + st.ck_strana : ''), 'Crvena knjiga (2018)') : 'Crvena knjiga (2018)') +
      '. Prisutnost i gnežđenje · Kritički spisak, Šćiban i sar. (2015). Crtica znači da kod nije dostupan.</p>'
  }
  // Zašto vrsta nema prikaz seobe. Stanarice su iz Kritičkog spiska (opis-sk.csv).
  function noMigration() {
    if (!documented(map.id)) return '<p>Vrste za proveru ne poredimo.</p>'
    if (GEO.prazno?.[map.id]?.m?.[0] === 'Ne važi za ovu vrstu')
      return '<p>Ova ptica je u Srbiji uglavnom stanarica, pa seobu ne prikazujemo.</p>'
    return '<p>Ovde prikazujemo regione u kojima se vrsta bar tri puta češće prijavljuje leti nego zimi, ili obrnuto. Za ovu vrstu nijedan region nema dovoljno prijava i toliku razliku.</p>' +
      '<p>To ne znači da se ptica ne seli.</p>'
  }
  // Jedan red koji ostaje i kad je legenda skupljena: šta znače boje na mapi.
  // Tab stoji i kod ptice bez putanja: kartica tada kaže da podataka nema.
  function noTracks() {
    if (hasTracks(map.id)) return title(map.loadingTracks ? 'Učitavanje…' : 'Praćenje trenutno nije dostupno')
    return title('nema GPS podataka') + '<p>U javnim arhivama nismo našli praćenje ove vrste koje smemo da prikažemo. To ne znači da se ptica ne seli.</p>' +
      (map.flat ? '' : '<p>Sloj ostaje uključen. Linije se pojavljuju čim izabereš pticu koja ima podatke.</p>') +
      '<button class="open-layer" data-kind="prac">Pokaži ptice sa GPS podacima ›</button>'
  }
  function glance() {
    if (map.unavailable && gridOpen()) return ''
    if (map.mode === RICH) return 'Tamnije polje: više vrsta.'
    if (map.mode === OBS && GEO.zasticeno?.includes(map.id)) return ''
    if (map.mode === OBS) return (circles() ? 'Veći krug: ' : 'Tamnije polje: ') + (map.share ? 'veći udeo ove vrste.' : 'više prijava, ne više ptica.')
    // 2D mapa seobe ne crta, pa bi boje perioda bile oznake bez značenja.
    if (map.flat && WORLD.includes(map.mode)) return map.names[map.mode] ? 'Ova mapa pokazuje samo Srbiju.' : ''
    if (map.mode === FLY && hasFly(map.id))
      return '<div class="keys">' + key(flyColors.gnezdjenje, 'Maj – jul', 'round') + key(flyColors.zima, 'Decembar – februar', 'round') + '</div>'
    if (map.mode === TRACK && TRACKS[map.id]) return 'Svaka linija je jedna ptica.'
    if (map.mode === NEST) return map.b.g.length ? 'Boja je ocena za celu oblast.' : wholeCountry(map.id) ? 'Šrafura ne pokazuje mesta gnezda.' : ''
    if (map.mode === STAT && nationalCode(statusOf(map.id))) return 'Boja je ocena za celu Srbiju.'
    if (map.mode === STOP && hasStop(map.id)) return 'Žuta tačka: mesto iz literature.'
    return ''
  }
  // Mapa je poziva iz svoje funkcije legend(). `own` je odgovor koji piše sama mapa (seobe po regionima i praćene ptice postoje samo na Globusu).
  function legend(own = '') {
    let h = ''
    const st = statusOf(map.id) || {}
    if (own) h = own
    else if (gridOpen()) h = gridLegend()
    else if (map.mode === STAT) h = statusBody(st)
    else if (map.mode === NEST) {
      const [breeds, note] = GEO.prazno?.[map.id]?.g?.slice(1) || ['Podatak nedostaje', '']
      h = title(map.b.g.length ? 'gnežđenje po oblastima' : esc(breeds)) +
        '<div class="eyebrow">Status u Srbiji · ' + national(st) + '</div>' +
        (map.b.g.length ? '<div class="keys">' + Object.entries(grades).map(([code, [label, color]]) =>
          key(color, label + ' · ' + map.b.g.filter(([, grade]) => grade === code).length)).join('') + '</div>' +
          '<p>Broj uz svaku ocenu je broj oblasti. Crvena knjiga 2018, stanje do 2016.</p>' +
          '<p class="caution">Obojena je cela oblast. Mesta gnezda se ne prikazuju.</p>' :
          (wholeCountry(map.id) ? '<div class="keys">' + key('repeating-linear-gradient(-45deg,#dcebd9 0 3px,#4f8a5b 3px 6px)', 'Cela Srbija, bez podele na oblasti') + '</div>' : '') +
          (note ? '<p>' + esc(note) + '</p>' : '') +
          (wholeCountry(map.id) ? '<p class="caution">Šrafura ne pokazuje mesta gnezda.</p>' : '')) +
        (siteCount('g') ? '<p>Bele oznake · zasebni lokalni izvori.</p>' : '') +
        (map.b.g.length ? how('<p>Istorijski i mogući navodi ne potvrđuju sadašnje gnežđenje.</p>') : '')
    } else if (map.mode === STOP && !hasStop(map.id)) {
      const [missing, why] = GEO.prazno?.[map.id]?.m || ['Podatak nedostaje', '']
      h = title(esc(missing)) + '<div class="eyebrow">Mesta na seobi</div><p>' + esc(why) + '</p>'
    } else if (map.mode === STOP) {
      const n = siteCount('m')
      h = title(n ? n + (n === 1 ? ' mesto na seobi' : ' mesta na seobi') : 'nema lokaliteta u ovom preseku') +
        '<div class="eyebrow">Terenski nalazi u Srbiji</div>' +
        '<div class="keys">' + key('#ffd166', 'Mesto iz literature', 'round') + '</div>' +
        '<p class="caution">Spisak nije potpun. Prikazana su samo mesta opisana u literaturi, a ne sva na kojima se vrsta zadržava.</p>' +
        how('<p>Približni položaji mesta na kojima je vrsta prijavljena u istraživanjima seobe. Pojedinačni nalaz ne potvrđuje da se ptica tu odmarala.</p>' +
          '<p>Svako mesto potiče iz objavljenog rada ili izveštaja (izvor je u kartici kad klikneš tačku).</p>')
    }
    if (!gridOpen()) h += (map.breakdown?.() || '') + otherLayers() + extraLayers()
    h += map.more?.() || ''
    const el = $('legend')
    const lkey = map.mode + '/' + map.id
    if (!documented(map.id) && map.mode !== RICH)
      h = '<strong class="caution">Vrsta za proveru · van zbirnih prikaza. ' + esc(profiles[map.id]?.decision || 'Potrebna provera.') + '</strong>' + h
    if (legend.key !== lkey) el.scrollTop = 0
    el.innerHTML = '<button class="fold" aria-expanded="' + !legendFolded + '" aria-label="' +
      (legendFolded ? 'Otvori legendu' : 'Skupi legendu') + '">' + (legendFolded ? '▾' : '▴') + '</button>' + h.replace('</h3>', '</h3><div class="glance">' + glance() + '</div>')
    el.classList.toggle('folded', legendFolded)
    if (lkey !== legend.key) {
      el.classList.remove('enter')
      void el.offsetWidth
      el.classList.add('enter')
      el.classList.add('grow')
    } else el.classList.remove('grow')
    legend.key = lkey
    onMap()
    placeLegend()
  }
  // 2D mapa nema svetske prijave ni vode, a seobe i praćene ptice postoje samo na Globusu.
  const addable = map.addable || EXTRAS
  // Šta je trenutno na mapi: glavni prikaz, pa dodati slojevi, svaki sa bojom i dugmetom za uklanjanje.
  let adding = false
  const extraOn = (l) => LAYERS.includes(l) ? !solo() && l !== map.mode && map.shown.has(l) : maps.state[l] && !(l === 'svet' && map.mode === RICH)
  const hasLayer = (l) => l === 'svet' ? !!gbifKey(map.id) && !GEO.zasticeno?.includes(map.id) : !LAYERS.includes(l) || layerHas[l](map.id)
  function onMap() {
    const focus = document.activeElement.closest('#on-map') && document.activeElement
    const swatch = (l) => '<i class="ls-swatch ' + l + '"></i>'
    $('on-map').innerHTML = '<b>Na mapi</b><span class="main">' + (map.mode === RICH ? 'Sve vrste zajedno' : esc(map.b.n[0])) + ' · ' + (map.names?.[map.mode] || MAIN_NAMES[map.mode]) + '</span>' +
      addable.filter(extraOn).map((l) => '<span class="extra' + (hasLayer(l) ? '' : ' wait') + '">' + swatch(l) + '<span>' + layerName(l) + (hasLayer(l) ? '' : ' · nema za ovu pticu') +
        '</span><button value="' + l + '" title="Ukloni sloj" aria-label="Ukloni sloj · ' + layerName(l) + '">×</button></span>').join('') +
      '<button id="add-layer" aria-expanded="' + adding + '" aria-controls="add-menu">+ Dodaj sloj</button>'
    if (focus) ($('on-map').querySelector('button[value="' + focus.value + '"]') || $('add-layer')).focus({ preventScroll: true })
    $('back').hidden = ![map.mode, ...others()].some((l) => WORLD.includes(l) && ready(l))
    $('add-menu').hidden = !adding
    if (!adding) return
    const item = (l) => '<button value="' + l + '"' + (hasLayer(l) ? '' : ' disabled') + '>' + swatch(l) + '<span>' + layerName(l) +
      (hasLayer(l) ? '' : '<small>' + (NO_DATA[l] || 'nema svetske karte prijava') + '</small>') + '</span></button>'
    const free = addable.filter((l) => l !== map.mode && !extraOn(l))
    const bird = free.filter((l) => LAYERS.includes(l) || l === 'svet'), areas = free.filter((l) => !bird.includes(l))
    $('add-menu').innerHTML = '<p>Dodati sloj ide preko glavnog prikaza. Glavni prikaz biraš pitanjem u kartici ptice.</p>' +
      (solo() ? map.mode === STAT ? '<p>Ocena boji celu Srbiju, pa se podaci o ptici ne crtaju preko nje.</p>' : ''
        : bird.length ? '<h4>' + esc(map.b.n[0]) + '</h4>' + bird.map(item).join('') : '') +
      (areas.length ? '<h4>Isto za svaku pticu</h4>' + areas.map(item).join('') : '') +
      '<button class="more" value="podesi">Vidljivost i redosled slojeva</button>'
  }
  function openAdd(open) {
    if (adding === open) return
    adding = open
    onMap()
  }
  $('on-map').onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    if (button.id === 'add-layer') {
      openAdd(!adding)
      if (adding) $('add-menu').querySelector('button:enabled').focus({ preventScroll: true })
    } else setLayer(button.value, false)
  }
  $('add-menu').onclick = (e) => {
    const button = e.target.closest('button')
    if (!button) return
    openAdd(false)
    if (button.value === 'podesi') return $('layers').click()
    setLayer(button.value, true)
    $('add-layer').focus({ preventScroll: true })
  }
  const setLayer = (l, value) => LAYERS.includes(l) ? map.toggleLayer(l, value) : maps.set({ [l]: value })
  // Legenda je nastavak panela izabrane ptice (gore levo), jer objašnjava prikaz te ptice; može da se skupi.
  // Na telefonu i u niskom prozoru otvorena legenda pokriva mapu, pa zapamćeni izbor važi samo na širem ekranu.
  function startFolded() {
    if (phone.matches || compact.matches) return true
    try {
      return localStorage.getItem('globus-legenda-skupljena') === '1'
    } catch {
      return false
    }
  }
  let legendFolded = startFolded()
  for (const screen of [phone, compact])
    screen.addEventListener('change', () => {
      if (legendFolded === startFolded()) return
      legendFolded = !legendFolded
      map.legend()
    })
  document.querySelector('.skip').onclick = (e) => {
    e.preventDefault()
    if (legendFolded) $('legend').querySelector('.fold').click()
    $('legend').focus()
  }
  function placeLegend() {
    document.body.classList.toggle('collapsed', legendFolded)
    const r = $('bird').getBoundingClientRect()
    document.body.style.setProperty('--bird-bottom', r.bottom + 'px')
    $('legend').style.top = phone.matches ? '' : r.bottom + 'px'
    const timeline = $('timeline')?.getBoundingClientRect()
    $('legend').style.maxHeight = phone.matches ? '' : Math.max(48, innerHeight - 44 - r.bottom) + 'px'
    document.body.style.setProperty('--timeline-space', timeline?.width ? innerHeight - timeline.top + 8 + 'px' : '44px')
  }
  addEventListener('resize', placeLegend)
  const layoutObserver = new ResizeObserver(placeLegend)
  layoutObserver.observe($('bird'))
  if ($('timeline')) layoutObserver.observe($('timeline'))
  $('legend').addEventListener('click', (e) => {
    // Skupljena kartica se otvara dodirom bilo gde na njoj.
    if (!e.target.closest('.fold') && !legendFolded) return
    legendFolded = !legendFolded
    if (!phone.matches && !compact.matches)
      try {
        localStorage.setItem('globus-legenda-skupljena', legendFolded ? '1' : '0')
      } catch {}
    map.legend()
    elFocus('legend', '.fold')
  })
  function elFocus(container, selector) {
    $(container).querySelector(selector)?.focus()
  }
  // Četiri pitanja, vrste podataka o seobi i izbor jedne ptice ili svih vrsta.
  function questions() {
    // Četiri pitanja su ista za svaku pticu, da se ne pomeraju. Bez podataka kartica kaže zašto ih nema.
    const none = 'Nema podataka za ovu pticu. Klikni za razlog'
    const list = [
      [OBS, 'Gde je viđena', 'Prijave posmatrača u Srbiji (' + gridSource() + ' 2000–2025)'],
      [NEST, 'Gde se gnezdi', 'Oblasti gnežđenja (Crvena knjiga) ili cela Srbija (Kritički spisak)'],
      [FLY, 'Kuda se seli', hasMigration(map.id) ? 'Sezonske razlike u prijavama i dostupni podaci o kretanju' : none, !hasMigration(map.id)],
      [STAT, 'Koliko je ugrožena', 'Izvori, brojnost i periodi trendova'],
    ]
    const sites = siteCount('m')
    // Seobe izlaze iz Srbije, pa na 2D mapi piše gde se vide.
    const elsewhere = map.flat ? ' ·\u00a0na\u00a0globusu' : ''
    const ways = [
      [FLY, 'Regioni iz prijava' + (hasFly(map.id) ? elsewhere : ' ·\u00a0nema'), hasFly(map.id)],
      [TRACK, 'Praćene ptice' + (hasTracks(map.id) ? TRACKS[map.id] ? ' ·\u00a0' + TRACKS[map.id].ptice.length : elsewhere : ' ·\u00a0nema'), hasTracks(map.id)],
      [STOP, 'Mesta u Srbiji' + (hasStop(map.id) ? sites ? ' ·\u00a0' + sites : '' : ' ·\u00a0nema'), hasStop(map.id)],
    ]
    const rich = map.mode === RICH
    document.body.classList.toggle('rich-mode',rich)
    $('rich-view').setAttribute('aria-pressed',String(rich))
    $('one-view').setAttribute('aria-pressed',String(!rich))
    $('bird').setAttribute('aria-label',rich ? 'Pregled svih vrsta' : 'Izabrana ptica')
    document.title=(rich ? 'Sve vrste zajedno' : map.b.n[0]) + map.title
    document.body.classList.toggle('tracking', map.mode === TRACK && !!TRACKS[map.id])
    document.body.classList.toggle('migration', question() === FLY)
    $('tabs').innerHTML = list
      .map(([v, t, tip, empty]) => '<button' + (empty ? ' class="empty"' : '') + ' value="' + v + '" title="' + tip + '" aria-pressed="' + (question() === v) + '">' + t + '</button>')
      .join('')
    $('ways').hidden = question() !== FLY
    $('ways').innerHTML = ways
      .map(([v, t, has]) => '<button' + (has ? '' : ' class="empty" title="' + none + '"') + ' value="' + v + '" aria-pressed="' + (map.mode === v) + '">' + t + '</button>')
      .join('')
  }
  // ------------------------------------------------------------- izbor ptice
  const GROUPS = typeof SPISAK === 'undefined' ? [['sve', 'Sve ptice', '']] : SPISAK.groups
  const groupIndex = (k) => (typeof SPISAK === 'undefined' ? 0 : (SPISAK.birds[k] ?? GROUPS.length - 1))
  const names = Object.keys(GEO.birds).sort(
    (a, z) => groupIndex(a) - groupIndex(z) || GEO.birds[a].n[0].localeCompare(GEO.birds[z].n[0], 'sr-Latn'),
  )
  const KINDS = [
    ['obs', 'Prijave', 'k-obs', hasObs],
    ['gn', 'Gnežđenje', 'k-gn', hasNest],
    ['seobe', 'Seobe', 'k-fly', hasMigration],
    ['prac', 'Praćene ptice', 'k-gps', hasTracks],
  ]
  const filt = { group: -1, kind: null }
  $('working').checked = !documented(map.id)
  const eligible = (k) => $('working').checked || documented(k)
  const matchesKind = (k) => eligible(k) && (!filt.kind || KINDS.find((x) => x[0] === filt.kind)[3](k))
  const inFilter = (k) => matchesKind(k) && (filt.group < 0 || groupIndex(k) === filt.group)
  function sequence() {
    const seq = names.filter(inFilter)
    return seq.includes(map.id) ? seq : names.filter((k) => eligible(k) && groupIndex(k) === groupIndex(map.id))
  }
  let thumbnails = true
  function photoFor(k) {
    const cover = SPISAK.naslovne?.[k]
    if (cover?.putanja) return cover
    const [autor, licenca, izvor, uslovi] = SPISAK.foto?.[k] || []
    return {
      putanja: 'fotografije/' + k + '.jpg',
      minijatura: thumbnails ? 'minijature/' + k + '.webp' : '',
      autor, licenca, izvor, uslovi,
    }
  }
  function photoTitle(photo) {
    return ['Foto', photo.autor, photo.licenca].filter(Boolean).join(' · ')
  }
  function photoCredits(photo) {
    const source = photo.izvor || photo.nalaz
    return [
      esc(photo.autor || ''),
      photo.uslovi ? link(photo.uslovi, photo.licenca) : esc(photo.licenca || ''),
      source && link(source, 'izvor'),
      photo.nalaz && photo.nalaz !== source && link(photo.nalaz, 'nalaz'),
    ].filter(Boolean).join(' · ')
  }
  // Za profil bez minijature sačekaj da red stigne do vidljivog dela spiska.
  const listPhotos = new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) continue
      target.src = target.dataset.src
      observer.unobserve(target)
    }
  }, { root: $('list'), rootMargin: '90px' })
  function listPhoto(k) {
    const photo = photoFor(k)
    const path = photo.minijatura ? 'src="' + esc(photo.minijatura) : 'data-src="' + esc(photo.putanja)
    return '<img loading="lazy" data-bird="' + k + '" ' + path + '" title="' + esc(photoTitle(photo)) + '" alt="">'
  }
  function watchListPhotos() {
    listPhotos.disconnect()
    for (const img of $('list').querySelectorAll('img[data-src]')) listPhotos.observe(img)
  }

  document.addEventListener('error', (e) => {
    const img = e.target
    if (!(img instanceof HTMLImageElement) || !img.dataset.bird) return
    const k = img.dataset.bird
    const photo = photoFor(k)
    if (img.getAttribute('src') === photo.putanja) return
    if (img === $('pic') && !SPISAK.naslovne?.[k]?.putanja) thumbnails = false
    img.src = photo.putanja
  }, true)
  function showBird() {
    $('open-profile').href = 'Ptice-Srbije.html#' + map.id
    // Upozorenje stoji i ovde, jer se sa mape bira gde se ide. U radnoj verziji spiska nema.
    const care = GEO.oprez?.[map.id]
    $('oprez').hidden = !care
    $('oprez').innerHTML = care ? '<b>Ako je sretnete.</b> <span>' + esc(care) + '</span>' : ''
    $('pic').dataset.bird = map.id
    const photo = photoFor(map.id)
    $('pic').src = photo.minijatura || photo.putanja
    $('photo').title = 'Uvećaj fotografiju · ' + photoTitle(photo)
    $('name').textContent = map.b.n[0]
    $('latin').textContent = (documented(map.id) ? '' : 'Za proveru · ') + map.b.n[1]
    const seq = sequence()
    $('where').textContent = seq.indexOf(map.id) + 1 + '/' + seq.length
    $('where').title = GROUPS[groupIndex(map.id)][1]
    document.title = map.b.n[0] + map.title
  }
  function step(d) {
    const seq = sequence()
    choose(seq[(seq.indexOf(map.id) + d + seq.length) % seq.length])
  }
  $('prev').onclick = () => step(-1)
  $('next').onclick = () => step(1)
  // Pretraga spiska: naziv, naučni naziv i drugi nazivi (SPISAK.drugi, a na engleskom i domaći naziv iz imena-en.js).
  // Reči mogu biti bilo kojim redom, ali sve u istom nazivu. Vraća '' za glavni naziv, drugi naziv kad je ptica nađena po njemu, a null kad je nema.
  const spelling = (s) => plain(s).replace(/\bgray/g, 'grey').replace(/colored\b/g, 'coloured')
  function foundAs(k, text) {
    const words = spelling(text).split(/\s+/).filter(Boolean)
    const fits = (name) => words.every((w) => spelling(name).includes(w))
    const bird = GEO.birds[k]
    if ([k, bird.n[0], bird.n[1]].some(fits)) return ''
    return [bird.domace, bird.drugo, ...((typeof SPISAK === 'undefined' ? {} : SPISAK.drugi || {})[k] || [])].find((name) => name && fits(name)) ?? null
  }
  function fillList() {
    const q = $('search').value.trim()
    const found = names.filter(
      (k) => matchesKind(k) && foundAs(k, q) !== null,
    )
    $('group').innerHTML = [-1, ...GROUPS.keys()]
      .filter((g) => g < 0 || names.some((k) => groupIndex(k) === g))
      .map(
        (g) =>
          '<option value="' + g + '"' + (filt.group === g ? ' selected' : '') + '>' + esc(g < 0 ? 'Sve grupe' : GROUPS[g][1]) + ' (' + found.filter((k) => g < 0 || groupIndex(k) === g).length + ')</option>',
      )
      .join('')
    $('kinds').innerHTML =
      '<span>Ima na mapi:</span>' +
      KINDS.map(([v, t, c]) => '<button value="' + v + '" aria-pressed="' + (filt.kind === v) + '"><i class="' + c + '"></i>' + t + '</button>').join('')
    const shown = found.filter((k) => filt.group < 0 || groupIndex(k) === filt.group)
    let last = -1,
      h = ''
    for (const k of shown) {
      const g = groupIndex(k),
        r = GEO.birds[k]
      if (g !== last) h += '<h5>' + esc(GROUPS[g][1]) + '</h5>'
      last = g
      h +=
        '<button role="option" value="' + k + '" aria-selected="' + (k === map.id) + '">' + listPhoto(k) + '<span class="nm">' +
        esc(r.n[0]) + (documented(k) ? '' : ' · za proveru') + '<i>' + esc(r.n[1]) + '</i>' + (foundAs(k, q) ? '<i translate="no">' + esc(foundAs(k, q)) + '</i>' : '') + '</span><span class="dots">' +
        (hasObs(k) ? '<i class="k-obs" title="Prijave"></i>' : '') +
        (hasNest(k) ? '<i class="k-gn" title="Gnežđenje"></i>' : '') +
        (hasMigration(k) ? '<i class="k-fly" title="Seobe"></i>' : '') +
        (hasTracks(k) ? '<i class="k-gps" title="Praćene ptice"></i>' : '') +
        '</span></button>'
    }
    $('list').innerHTML = h || '<p>Nema ptice za ovu pretragu.</p>'
    watchListPhotos()
  }
  function openBrowser(open) {
    placeLegend()
    document.body.classList.toggle('choosing',open)
    $('browser').hidden = !open
    $('pick').setAttribute('aria-expanded', String(open))
    if (open) {
      map.closeOthers()
      fillList()
      const cur = $('list').querySelector('[aria-selected="true"]')
      $('list').scrollTop = cur ? cur.offsetTop - $('list').offsetTop - 60 : 0
      if (!phone.matches) $('search').focus()
    } else {
      $('search').value = ''
      if ($('browser').contains(document.activeElement)) $('pick').focus()
    }
  }
  $('pick').onclick = () => openBrowser($('browser').hidden)
  $('close-list').onclick = () => openBrowser(false)
  // Uvećana fotografija sa autorom i licencom.
  function openPhoto(open) {
    $('lightbox').hidden = !open
    for (const node of document.body.children) {
      if (node !== $('lightbox') && node.tagName !== 'SCRIPT') node.inert = open
    }
    if (!open) return $('photo').focus()
    map.pause()
    const photo = photoFor(map.id)
    $('bigpic').src = photo.putanja
    $('bigpic').alt = map.b.n[0]
    $('bigname').textContent = map.b.n[0]
    $('biglatin').textContent = map.b.n[1]
    const credits = photoCredits(photo)
    $('bigcredit').innerHTML = credits ? 'Foto · ' + credits + ' · Prikaz prilagođen veličini ekrana.' : ''
    $('lbclose').focus()
  }
  $('photo').onclick = () => openPhoto(true)
  $('lightbox').onclick = (e) => {
    if (e.target.closest('a')) return
    openPhoto(false)
  }
  document.addEventListener('keydown', (e) => {
    if ($('lightbox').hidden) return
    e.stopImmediatePropagation()
    if (e.key === 'Escape') openPhoto(false)
    if (e.key === 'Tab') {
      e.preventDefault()
      const items = [...$('lightbox').querySelectorAll('a[href],button')]
      const index = items.indexOf(document.activeElement)
      items[(index + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus()
    }
  }, true)
  $('search').oninput = () => fillList()
  $('working').onchange = () => {
    if (!eligible(map.id)) {
      if (!names.some(inFilter)) Object.assign(filt, { group: -1, kind: null })
      choose(names.find(inFilter))
    }
    showBird()
    fillList()
  }
  $('search').onkeydown = (e) => {
    if (e.key === 'Enter') $('list').querySelector('[role=option]')?.click()
  }
  $('group').onchange = (e) => {
    filt.group = +e.target.value
    fillList()
    showBird()
  }
  $('kinds').onclick = (e) => {
    const v = e.target.closest('button')?.value
    if (!v) return
    filt.kind = filt.kind === v ? null : v
    fillList()
    showBird()
  }
  $('list').onclick = (e) => {
    const k = e.target.closest('[role=option]')?.value
    if (!k) return
    openBrowser(false)
    if (map.mode === RICH) openObs()
    choose(k)
    map.picked?.(filt.kind)
  }
  // Izvor, broj ili udeo i populacija biraju se u samom odgovoru.
  $('legend').addEventListener('click', (e) => {
    const { source, metric, population: group, kind } = e.target.closest('button')?.dataset || {}
    if (source) map.setSource(source)
    else if (metric) map.setShare(metric === 'share')
    else if (group) {
      population = group
      map.draw()
    } else if (kind) {
      filt.kind = kind
      e.stopPropagation()
      return openBrowser(true)
    } else return
    elFocus('legend', source ? '[data-source="' + source + '"]' : metric ? '[data-metric="' + metric + '"]' : '[data-population="' + group + '"]')
  })
  $('tabs').onclick = (e) => {
    const v = e.target.closest('button')?.value
    if (v && v !== question()) setMode(v === FLY ? map.firstWay() : v)
  }
  $('ways').onclick = (e) => {
    const v = e.target.closest('button')?.value
    if (v && v !== map.mode) setMode(v)
  }
  $('one-view').onclick = () => map.mode === RICH && setMode(OBS)
  $('rich-view').onclick = () => {
    openBrowser(false)
    if (map.mode !== RICH) setMode(RICH)
  }
  return {
    elFocus, extraOn, fewKey, how, key, legend, names, nationalCode, noMigration, noTracks, onMap, openAdd, openBrowser,
    placeLegend, questions, ratio, reportClasses, richBody, sample, sequence, showBird, statusBody, siteCount, step, title,
    get adding() { return adding },
    fold(value) { legendFolded = value },
  }
}
