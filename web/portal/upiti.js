'use strict'
// Crtež i tekst strane upiti.html. Račun je u upiti-logika.js.
{
  const Q = Upiti(UPITI, typeof INAT === 'undefined' ? null : INAT)
  const english = document.documentElement.lang === 'en'
  const el = (id) => document.getElementById(id)
  const tr = (s) => (window.prevedi ? window.prevedi(s) : s)
  const make = (name, text, attrs = {}) => {
    const n = document.createElement(name)
    if (text !== undefined) n.textContent = text
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    return n
  }
  const svg = (name, attrs) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', name)
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    el('mapa').append(n)
    return n
  }
  const fmt = (n) => n.toLocaleString('sr-Latn')
  const form = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many)
  const count = (n, one, few, many) => fmt(n) + ' ' + form(n, one, few, many)
  const visits = (n) => count(n, 'obilazak', 'obilaska', 'obilazaka')
  const records = (n) => count(n, 'prijava', 'prijave', 'prijava')
  const percent = (x) => (x < 0.01 ? 'manje od 1' : String(Math.round(x * 100))) + '%'
  const name = (bird) => (typeof IMENA !== 'undefined' && IMENA[bird.id]) || bird.name
  const plain = (s) => s.toLowerCase().replaceAll('đ', 'dj').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim()
  const FIRST = 24

  // ------------------------------------------------------------ mapa
  const K = Math.cos((44.2 * Math.PI) / 180) * 100
  const at = (lon, lat) => [(lon - 18.6) * K, (46.3 - lat) * 100]
  const rects = Q.cells.map((c) => {
    const [x, y] = at(c.lon, c.lat + 0.25)
    const r = svg('rect', { x: x + 0.6, y: y + 0.6, width: K / 3 - 1.2, height: 23.8, rx: 3 })
    if (c.share < Q.INNER) r.classList.add('edge')
    // Natpis je već preveden, a ime mesta ostaje isto.
    r.setAttribute('translate', 'no')
    r.append(document.createElementNS('http://www.w3.org/2000/svg', 'title'))
    r.addEventListener('click', () => choose(c))
    return r
  })
  svg('path', { d: 'M' + UPITI.okvir.map((p) => at(...p).map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z', class: 'frame' })
  for (const [town, lon, lat] of [['Novi Sad', 19.84, 45.26], ['Beograd', 20.46, 44.81], ['Kraljevo', 20.69, 43.72], ['Niš', 21.9, 43.32], ['Priština', 21.16, 42.66]]) {
    const [x, y] = at(lon, lat)
    svg('circle', { cx: x, cy: y, r: 2.6, class: 'town' })
    svg('text', { x: x + 5, y: y + 4 }).textContent = town
  }
  const place = (c) => c.place + (c.side ? ' · ' + tr(c.side) : '')

  // ------------------------------------------------------------ izbor
  const PLACES = [...Q.cells].sort((a, b) => a.place.localeCompare(b.place, 'sr-Latn') || a.side.localeCompare(b.side))
  for (const id of ['polje', 'drugo']) el(id).append(...PLACES.map((c) => make('option', place(c), { value: c.id })))
  const species = [...Q.birds.values(), ...Q.hidden.values()]
  species.sort((a, b) => name(a).localeCompare(name(b), english ? 'en' : 'sr-Latn'))
  el('vrste-spisak').append(...species.map((b) => make('option', b.latin, { value: name(b) })))
  function lookup(text) {
    const q = plain(text)
    if (!q) return null
    const words = (b) => [name(b), b.name, b.latin].map(plain)
    return species.find((b) => words(b).includes(q)) ?? species.find((b) => words(b).some((w) => w.startsWith(q))) ?? species.find((b) => words(b).some((w) => w.includes(q)))
  }
  const anyBird = (id) => Q.birds.get(id) ?? Q.hidden.get(id)

  // Početni primeri daju smislen odgovor čim se strana otvori.
  const START = { upit: 'polje', vrsta: 'PS-0215', druga: 'PS-0214', polje: '59-181', drugo: '61-179', vreme: 'godina' }
  const USES = { polje: ['polje'], praznine: ['vrsta'], zajedno: ['vrsta', 'druga'], uporedi: ['polje', 'drugo'] }
  let state = { ...START }
  let unknown // adresa traži vrstu koju nemamo, pa odgovor važi za početni primer
  function read() {
    const q = new URLSearchParams(location.hash.slice(1))
    const next = { ...START, ...Object.fromEntries([...q].filter(([k]) => k in START)) }
    if (!USES[next.upit]) next.upit = START.upit
    unknown = USES[next.upit].some((k) => k !== 'polje' && k !== 'drugo' && !anyBird(next[k]))
    for (const k of ['vrsta', 'druga']) if (!anyBird(next[k])) next[k] = START[k]
    for (const k of ['polje', 'drugo']) if (!Q.byId.has(next[k])) next[k] = START[k]
    if (![...el('vreme').options].some((o) => o.value === next.vreme)) next.vreme = START.vreme
    state = next
  }
  function update(change) {
    const question = change.upit && change.upit !== state.upit
    state = { ...state, ...change }
    const q = new URLSearchParams({ upit: state.upit, ...Object.fromEntries(USES[state.upit].map((k) => [k, state[k]])), vreme: state.vreme })
    history[question ? 'pushState' : 'replaceState'](null, '', '#' + q)
    render()
  }
  function choose(cell) {
    if (state.upit === 'polje') return update({ polje: cell.id })
    if (state.upit === 'uporedi') return update({ drugo: cell.id })
    describe(cell)
  }

  // ------------------------------------------------------------ odgovor
  let details // rečenica o polju za praznine i zajedno
  let table // redovi za CSV
  function describe(cell) {
    rects.forEach((r, i) => r.classList.toggle('on', Q.cells[i] === cell))
    el('o-polju').hidden = false
    el('o-polju').replaceChildren(make('b', place(cell), { translate: 'no' }), ' ', make('span', details(cell)))
  }
  function paint(kind, title) {
    rects.forEach((r, i) => {
      r.dataset.v = kind(Q.cells[i])
      r.classList.remove('on')
      r.firstChild.textContent = place(Q.cells[i]) + ': ' + tr(title(Q.cells[i]))
    })
  }
  function legend(rows) {
    el('skala').replaceChildren(...rows.map(([kind, text]) => {
      const li = make('li')
      li.append(make('i', undefined, { 'data-v': kind }), text)
      return li
    }))
  }
  const byVisits = (t) => {
    paint((c) => 'n' + [1, 30, 60, 300].filter((x) => Q.visits(c, t) >= x).length, (c) => visits(Q.visits(c, t)))
    legend([['n0', 'bez obilazaka'], ['n1', 'manje od 30'], ['n2', '30–59'], ['n3', '60–299'], ['n4', '300 i više obilazaka']])
  }
  function say(title, text, level, trust) {
    el('zakljucak').textContent = title
    el('objasnjenje').textContent = text
    el('pouzdano').hidden = !level
    if (level) el('pouzdano').replaceChildren(make('h3', 'Pouzdanost: ' + level), ...trust.filter(Boolean).map((x) => make('p', x)))
  }
  const facts = (rows) => el('brojke').replaceChildren(...rows.map(([label, value, kind]) => {
    const div = make('div')
    const dt = make('dt', label)
    if (kind) dt.prepend(make('i', undefined, { 'data-v': kind }))
    div.append(dt, make('dd', fmt(value)))
    return div
  }))
  function further(url, text) {
    el('dalje').hidden = !url
    if (url) el('dalje').href = (english ? 'en-' : '') + url
    el('dalje').textContent = text ?? ''
  }
  // Dugačak spisak se otvara na zahtev.
  function group(title, text, rows, draw) {
    if (!rows.length) return
    const box = make('section'), ol = make('ol')
    const head = make('h3', title)
    head.append(' ', make('span', fmt(rows.length), { class: 'how-many' }))
    box.append(head)
    if (text) box.append(make('p', text, { class: 'note' }))
    ol.append(...rows.slice(0, FIRST).map(draw))
    box.append(ol)
    if (rows.length > FIRST) {
      const more = make('button', 'Prikaži sve', { type: 'button', class: 'more' })
      more.addEventListener('click', () => {
        const items = rows.slice(FIRST).map(draw)
        ol.append(...items)
        more.remove()
        items[0].querySelector('a,button').focus()
      })
      box.append(more)
    }
    el('spisak').append(box)
  }
  function birdRow(bird, ...lines) {
    const li = make('li'), a = make('a', undefined, { href: (english ? 'en-' : '') + bird.id + '.html' }), words = make('span')
    words.append(make('b', name(bird), { translate: 'no' }), ...lines.filter(Boolean).map((x) => make('small', x)))
    a.append(make('img', undefined, { src: bird.photo, alt: '', width: 56, height: 56, loading: 'lazy' }), words)
    li.append(a)
    return li
  }
  function cellRow(cell, text, kind) {
    const li = make('li'), b = make('button', undefined, { type: 'button' }), words = make('span')
    words.append(make('b', place(cell), { translate: 'no' }), make('small', text))
    b.append(make('i', undefined, { 'data-v': kind }), words)
    b.addEventListener('click', () => {
      describe(cell)
      // Na telefonu je mapa iznad spiska.
      el('mapa').scrollIntoView({ block: 'nearest' })
    })
    li.append(b)
    return li
  }
  const inatNote = (t, n) => (n ? (t.months.length === 1 ? 'iNaturalist, celo godišnje doba: ' : 'iNaturalist: ') + records(n) : '')
  const LEVEL = { dobro: 'dobra', srednje: 'srednja', slabo: 'slaba', nema: 'nema podataka' }

  function field() {
    const r = Q.inField(state.polje, state.vreme)
    byVisits(r.time)
    rects[r.cell.index].classList.add('on')
    const text = {
      dobro: ['Spisak čestih vrsta je verovatno potpun', 'Ovo polje je dobro obiđeno. Retke i povučene vrste i dalje mogu da nedostaju.'],
      srednje: ['Česte vrste su verovatno na spisku', 'Za ostale je bilo premalo obilazaka, pa mogu da budu tu, a da ih niko nije upisao.'],
      slabo: ['Premalo obilazaka za zaključak', 'Vrste ispod su ovde zabeležene, ali spisak sigurno nije potpun.'],
      nema: ['Odavde nema nijedne eBird liste', 'Za ovaj period ne znamo koje su ptice ovde. To ne znači da ih nema.'],
    }[r.effort]
    say(...text, LEVEL[r.effort], [
      r.lists ? 'Zaključak se oslanja na ' + visits(r.lists) + ' za 26 godina.' : '',
      { dobro: 'Vrsta koja je ovde bar na svakoj dvadesetoj listi verovatno bi već bila upisana.', srednje: 'Vrsta koja je ovde bar na svakoj desetoj listi verovatno bi već bila upisana.' }[r.effort],
      r.cell.share < Q.INNER ? 'Samo manji deo ovog polja je u obuhvatu mape.' : '',
    ])
    facts([['Zabeležene vrste', r.species.length], ['Obilasci', r.lists], ['Prijave svih ptica', r.records]])
    group('Vrste na eBird listama', 'Procenat pokazuje na koliko obilazaka je vrsta upisana.', r.species, (x) =>
      birdRow(x.bird, percent(x.share) + ' obilazaka · ' + records(x.n), inatNote(r.time, x.inat)))
    group('Samo na iNaturalistu', 'Ove vrste ovde nisu ni na jednoj eBird listi iz ovog perioda.', r.onlyInat, (x) => birdRow(x.bird, inatNote(r.time, x.inat)))
    const season = r.time.months.length === 12 ? '' : 'sezona=' + ['prolece', 'leto', 'jesen', 'zima'][r.time.seasons[0]] + '&'
    if (season && r.time.months.length > 1) further('Globus.html#bogatstvo?' + season + 'polje=' + r.cell.id, 'Isto polje na Globusu')
    table = [['id', 'naziv_lat', 'polje', 'prijave', 'liste_u_polju', 'udeo_lista'], r.species.map((x) => [x.bird.id, x.bird.latin, r.cell.id, x.n, r.lists, x.share.toFixed(4)])]
  }

  const TRACE = { jak: 'Jak trag', srednji: 'Srednji trag', slab: 'Slab trag' }
  function gaps() {
    const r = Q.gaps(state.vrsta, state.vreme)
    const strong = r.missing.filter((x) => x.kind === 'jak'), fair = r.missing.filter((x) => x.kind === 'srednji')
    const of = new Map(r.rows.map((x) => [x.cell, x]))
    const guess = (x) => Math.max(1, Math.round(x.expected))
    details = (cell) => {
      const x = of.get(cell)
      if (x.kind === 'ima') return 'Zabeležena: ' + records(x.n) + '. Obilasci: ' + fmt(x.lists) + '.'
      if (x.kind === 'inat') return 'Nema je na eBird listama, ali je ima na iNaturalistu.'
      if (!x.lists) return 'Nije zabeležena. U ovom periodu nema nijednog obilaska.'
      if (x.expected === null) return 'Nije zabeležena. Okolina je premalo obiđena za poređenje. Obilasci: ' + fmt(x.lists) + '.'
      if (x.kind === 'bez') return 'Nije zabeležena, ali se to ovde i očekuje: malo je obilazaka ili je u okolini retka. Obilasci: ' + fmt(x.lists) + '.'
      return 'Nije zabeležena. Obilasci: ' + fmt(x.lists) + '. Očekivane prijave: oko ' + fmt(guess(x)) + '.'
    }
    paint((c) => of.get(c).kind, details)
    legend([['ima', 'zabeležena'], ['jak', 'nedostaje, jak trag'], ['srednji', 'srednji trag'], ['slab', 'slab trag'], ['inat', 'samo na iNaturalistu'], ['bez', 'ne može da se zaključi']])
    const sure = (i) => { const c = r.calibration[i]; return c.cases ? Math.round((100 * c.recorded) / c.cases) + '%' : '' }
    const habitat = r.bird.habitat ? 'Stanište u Srbiji: ' + r.bird.habitat : ''
    if (!r.total) say('Nema sa čime da se poredi', 'Ova vrsta u izabranom periodu nema nijednu eBird prijavu u Srbiji.')
    else if (strong.length || fair.length) {
      const n = strong.length || fair.length
      say((n === 1 ? 'U 1 polju' : 'U ' + fmt(n) + ' polja') + (strong.length ? ' vrsta upadljivo nedostaje' : ' vrsta možda nedostaje'),
        'Tamo je bilo dovoljno obilazaka, a okolna polja je imaju. Mogući razlozi su drugačije stanište ili ptica koju niko nije upisao.',
        strong.length ? 'dobra za jak trag' : 'srednja', [
          strong.length && sure(0) ? 'Kada očekujemo bar 10 prijava, vrste su zaista zabeležene u ' + sure(0) + ' polja.' : '',
          fair.length && sure(1) ? 'Kada očekujemo od 3 do 10 prijava, zabeležene su u ' + sure(1) + ' polja.' : '',
          'Ovo je trag za proveru na terenu, a ne dokaz da vrste nema.'])
    } else say('Vrsta nigde ne nedostaje upadljivo', 'Tamo gde nije zabeležena bilo je malo obilazaka ili je i u okolini retka.', 'slaba za odsustvo',
      ['Iz ovih podataka ne može da se kaže gde vrste nema.'])
    if (habitat) el('objasnjenje').after(make('p', habitat, { class: 'note', id: 'staniste' }))
    facts([['Polja u kojima je zabeležena', r.rows.filter((x) => x.kind === 'ima').length], ['Jak trag', strong.length], ['Srednji trag', fair.length]])
    group('Polja u kojima nedostaje', 'Poređana su po broju prijava koji bismo očekivali. Izaberite polje da ga vidite na mapi.', r.missing, (x) =>
      cellRow(x.cell, TRACE[x.kind] + '. Obilasci: ' + fmt(x.lists) + '. Očekivane prijave: oko ' + fmt(guess(x)) + '.', x.kind))
    further('Atlas.html#' + r.bird.id + (r.time.months.length > 1 && r.time.months.length < 12 ? '?sezona=' + r.time.value : ''), 'Ova vrsta na 2D mapi')
    table = [['id', 'naziv_lat', 'polje', 'prijave', 'liste_u_polju', 'ocekivane_prijave', 'okolnih_polja', 'odgovor'],
      r.rows.map((x) => [r.bird.id, r.bird.latin, x.cell.id, x.n, x.lists, x.expected === null ? '' : x.expected.toFixed(2), x.near,
        x.n ? 'zabelezena' : !x.lists || x.expected === null || x.expected < 1 ? 'bez_zakljucka' : x.expected >= 10 ? 'jak_trag' : x.expected >= 3 ? 'srednji_trag' : 'slab_trag'])]
  }

  function together() {
    const r = Q.together(state.vrsta, state.druga, state.vreme)
    const of = new Map(r.rows.map((x) => [x.cell, x]))
    const label = { obe: 'obe vrste', prva: 'samo prva', druga: 'samo druga', nijedna: 'nijedna, a ima bar 30 obilazaka', malo: 'nijedna, premalo obilazaka' }
    details = (cell) => {
      const x = of.get(cell)
      return 'Prva vrsta: ' + records(x.n[0]) + '. Druga vrsta: ' + records(x.n[1]) + '. Obilasci: ' + fmt(x.lists) + '.'
    }
    paint((c) => of.get(c).kind, details)
    legend(Object.entries(label))
    const n = r.count.obe
    say(n ? (n === 1 ? 'Obe vrste su zabeležene u 1 polju' : 'Obe vrste su zabeležene u ' + fmt(n) + ' polja') : 'Ni u jednom polju nisu zabeležene obe vrste',
      'Isto polje ne znači isto mesto ni isti dan, jer je široko oko 27 km.', r.thin ? 'srednja' : 'dobra', [
        r.thin ? 'Od polja sa samo jednom vrstom, ' + fmt(r.thin) + ' ima manje od 30 obilazaka. Tamo druga vrsta može da bude samo neupisana.' : 'Sva polja sa samo jednom vrstom imaju bar 30 obilazaka.',
        'Odgovor koristi samo eBird prijave.'])
    facts(Object.entries(label).map(([k, text]) => [text[0].toUpperCase() + text.slice(1), r.count[k], k]))
    group('Polja sa obe vrste', '', r.shared, (x) => cellRow(x.cell, details(x.cell), 'obe'))
    table = [['polje', 'prva_vrsta', 'prijave_prva', 'druga_vrsta', 'prijave_druga', 'liste_u_polju'],
      r.rows.map((x) => [x.cell.id, r.birds[0].latin, x.n[0], r.birds[1].latin, x.n[1], x.lists])]
  }

  function compare() {
    const r = Q.compare(state.polje, state.drugo, state.vreme)
    byVisits(r.time)
    for (const c of r.cells) rects[c.index].classList.add('on')
    const clear = r.only.map((x) => x.filter((y) => y.clear)), n = clear[0].length + clear[1].length
    const empty = r.lists.includes(0), same = state.polje === state.drugo
    const weak = Math.min(...r.lists)
    if (same) say('Izaberite dva različita polja', 'Drugo polje možete da izaberete i na mapi.')
    else if (empty) say('Poređenje nije moguće', 'Bar jedno od ova dva polja u izabranom periodu nema nijednu eBird listu.', 'nema podataka', ['Razlika u spisku ovde govori samo o posmatračima.'])
    else say(n ? count(n, 'vrsta pravi jasnu razliku', 'vrste prave jasnu razliku', 'vrsta pravi jasnu razliku') : 'Nema jasne razlike',
      n ? 'Zabeležene su samo u jednom polju, a u drugom je bilo dovoljno obilazaka da budu upisane.' : 'Vrste koje su samo u jednom polju mogu da nedostaju u drugom i zbog manjeg broja obilazaka.',
      LEVEL[r.effort[r.lists.indexOf(weak)]], ['Slabije obiđeno polje ima ' + visits(weak) + '.', 'Jasna razlika znači da vrsta ima bar 3 prijave u jednom polju, a da bi i u drugom bila na bar 3 liste kada bi tamo bila jednako česta.'])
    facts([['Obilasci, prvo polje', r.lists[0]], ['Obilasci, drugo polje', r.lists[1]], ['Vrste u oba polja', same ? 0 : r.both.length]])
    const row = (x) => birdRow(x.bird, percent(x.share) + ' obilazaka · ' + records(x.n), x.inat ? 'U drugom polju je ima na iNaturalistu' : '')
    if (!same) {
      const where = ['prvom', 'drugom']
      if (!empty) clear.forEach((x, i) => group('Jasna razlika, samo u ' + where[i] + ' polju', '', x, row))
      r.only.forEach((x, i) => group((empty ? 'Zabeležene u ' : 'Nejasno, samo u ') + where[i] + ' polju', empty ? '' : 'Imaju malo prijava ili je u drugom polju bilo premalo obilazaka.', empty ? x : x.filter((y) => !y.clear), row))
    }
    table = [['id', 'naziv_lat', 'polje', 'prijave', 'liste_u_polju', 'drugo_polje', 'prijave_drugo', 'liste_drugo'],
      same ? [] : [...r.both.map((x) => [x.bird, ...x.n]), ...r.only[0].map((x) => [x.bird, x.n, 0]), ...r.only[1].map((x) => [x.bird, 0, x.n])]
        .map(([b, x, y]) => [b.id, b.latin, r.cells[0].id, x, r.lists[0], r.cells[1].id, y, r.lists[1]])]
  }

  const REASON = {
    ebird: ['Skriveno radi zaštite', 'Prijave ove vrste skriva eBird, pa ni mi ne znamo gde su. To ne znači da je nema.'],
    mi: ['Skriveno radi zaštite', 'Za ovu vrstu ne pokazujemo gde je zabeležena ni gde nedostaje, da niko ne bi tražio gnezdo ili noćište. To ne znači da je nema.'],
    spojeno: ['Prijave su spojene sa srodnom vrstom', 'Istočnu i zapadnu sredozemnu beloguzu izvor vodi pod jednim imenom, pa ne znamo kojoj prijave pripadaju.'],
  }
  function concealed(bird) {
    paint(() => 'bez', () => REASON[bird.reason][0])
    legend([])
    details = () => REASON[bird.reason][0] + '.'
    say(...REASON[bird.reason])
    facts([])
    table = null
    further('podaci.html#osetljive', 'Ko šta skriva')
  }

  const HINT = { polje: 'Izaberite polje na mapi ili u spisku iznad.', uporedi: 'Klik na mapu menja drugo polje.', praznine: 'Kliknite na polje za objašnjenje.', zajedno: 'Kliknite na polje za objašnjenje.' }
  function render() {
    for (const b of el('pitanja').children) b.setAttribute('aria-pressed', String(b.value === state.upit))
    for (const a of document.querySelectorAll('#primeri li a')) {
      const same = [...new URLSearchParams(a.hash.slice(1))].every(([k, v]) => state[k] === v)
      if (same) a.setAttribute('aria-current', 'true')
      else a.removeAttribute('aria-current')
    }
    for (const l of document.querySelectorAll('#izbor [data-za]')) l.hidden = !l.dataset.za.split(' ').includes(state.upit)
    el('ime-vrste').textContent = state.upit === 'zajedno' ? 'Prva vrsta' : 'Vrsta'
    el('ime-polja').textContent = state.upit === 'uporedi' ? 'Prvo polje' : 'Polje na mapi'
    for (const k of ['vrsta', 'druga']) el(k).value = name(anyBird(state[k]))
    for (const k of ['polje', 'drugo', 'vreme']) el(k).value = state[k]
    for (const id of ['o-polju', 'greska-izbora']) el(id).hidden = true
    el('staniste')?.remove()
    el('spisak').replaceChildren()
    el('uputstvo').textContent = HINT[state.upit]
    further()
    const secret = USES[state.upit].map((k) => Q.hidden.get(state[k])).find(Boolean)
    if (secret) concealed(secret)
    else ({ polje: field, praznine: gaps, zajedno: together, uporedi: compare })[state.upit]()
    el('csv').hidden = !table?.[1].length
  }

  // ------------------------------------------------------------ preuzimanje
  const HEAD = { naziv_lat: 'scientific_name', polje: 'square', prijave: 'records', liste_u_polju: 'checklists_in_square', udeo_lista: 'share_of_checklists', ocekivane_prijave: 'expected_records',
    okolnih_polja: 'squares_compared', odgovor: 'answer', prva_vrsta: 'first_species', prijave_prva: 'first_records', druga_vrsta: 'second_species', prijave_druga: 'second_records',
    drugo_polje: 'second_square', prijave_drugo: 'second_square_records', liste_drugo: 'second_square_checklists', period: 'period', izvor: 'source', izdanje: 'edition' }
  const VALUE = { zabelezena: 'recorded', bez_zakljucka: 'inconclusive', jak_trag: 'strong', srednji_trag: 'medium', slab_trag: 'weak',
    godina: 'year', prolece: 'spring', leto: 'summer', jesen: 'autumn', zima: 'winter' }
  function download() {
    const say = (x) => (english && VALUE[x]) || x
    const source = 'eBird (EOD) doi:10.15468/aomfnb, 2000–2025, CC BY 4.0; Atlas ptica Srbije'
    const rows = [[...table[0], 'period', 'izvor', 'izdanje'].map((h) => (english && HEAD[h]) || h),
      ...table[1].map((r) => [...r, state.vreme, source, UPITI.izdanje].map(say))]
    const text = '\uFEFF' + rows.map((r) => r.map((x) => (/[",\n]/.test(x) ? '"' + String(x).replaceAll('"', '""') + '"' : x)).join(',')).join('\n') + '\n'
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
    make('a', undefined, { href: url, download: ['upit', state.upit, ...USES[state.upit].map((k) => state[k]), state.vreme].join('-') + '.csv' }).click()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }

  function warn() {
    el('greska-izbora').hidden = !unknown
    el('greska-izbora').textContent = 'Te vrste nema među dokumentovanim pticama Srbije. Odgovor ispod je za vrstu upisanu u polju iznad.'
  }
  el('pitanja').addEventListener('click', (e) => e.target.value && update({ upit: e.target.value }))
  el('primeri').addEventListener('click', (e) => {
    const a = e.target.closest('li a')
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    update(Object.fromEntries(new URLSearchParams(a.hash.slice(1))))
    el('odgovor').scrollIntoView({ block: 'start' })
  })
  for (const k of ['polje', 'drugo', 'vreme']) el(k).addEventListener('change', (e) => update({ [k]: e.target.value }))
  for (const k of ['vrsta', 'druga']) {
    // Ceo spisak se nudi tek kada je polje prazno, pa se stari naziv označi za brisanje.
    el(k).addEventListener('focus', (e) => e.target.select())
    el(k).addEventListener('change', (e) => {
      const bird = lookup(e.target.value)
      if (bird) return update({ [k]: bird.id })
      unknown = true
      e.target.value = name(anyBird(state[k]))
      warn()
    })
  }
  el('csv').addEventListener('click', download)
  for (const event of ['hashchange', 'popstate']) addEventListener(event, () => { read(); render(); warn() })
  read()
  render()
  warn()
}
