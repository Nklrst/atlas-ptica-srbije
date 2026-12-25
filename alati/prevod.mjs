// Engleska verzija statičkog paketa. Pokreće je alati/pages.py posle izrade srpskih strana.
//   node alati/prevod.mjs rad/pages            pravi en-*.html i dodaje prekidač jezika
//   node alati/prevod.mjs --nedostaje          ispisuje šta u paketu još nije prevedeno
// Rečnik je u podaci/prevod/*.json. Uputstvo: docs/PREVOD.md.
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import '../web/portal/prevod.js'

const { translator, tidy, page, serbian } = globalThis.PREVOD
const root = fileURLToPath(new URL('..', import.meta.url))
const source = join(root, 'podaci/prevod')
const report = join(root, 'rad/prevod-nedostaje.json')
const read = (path) => readFileSync(path, 'utf8')
const csv = (text) => {
  const rows = [[]]
  for (const [, quoted, plain, end] of text.replace(/^\uFEFF/, '').matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push(quoted === undefined ? plain : quoted.replaceAll('""', '"'))
    if (end !== ',') rows.push([])
  }
  const [head, ...body] = rows.filter((r) => r.length > 1)
  return body.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])))
}

if (process.argv[2] === '--nedostaje') {
  const missing = JSON.parse(read(report))
  for (const [text, where] of Object.entries(missing)) console.log(where + '\t' + text)
  console.log(Object.keys(missing).length, 'neprevedenih delova u statičkim stranama i podacima')
  process.exit()
}

const dst = process.argv[2]
const words = {}
for (const file of readdirSync(source).filter((f) => f.endsWith('.json')).sort()) {
  for (const [sr, en] of Object.entries(JSON.parse(read(join(source, file))))) {
    // Dve grane mogu da prevedu isti tekst. Važi prvi prevod po abecedi fajlova, a izrada ne pada.
    if (words[sr] !== undefined && words[sr] !== en) console.warn(`Dva prevoda, važi prvi: ${sr} · ${words[sr]} · ${en} (${file})`)
    words[sr] ??= en
  }
}
const data = JSON.parse(read(join(dst, 'Ptice-Srbije.html')).split('id="podaci">')[1].split('</script>')[0])
const english = Object.fromEntries(csv(read(join(source, 'imena.csv'))).map((r) => [r.id, r.naziv_en]))
const names = {}
const domestic = Object.fromEntries(data.birds.map((b) => [b.id, b.naziv_sr]))
for (const b of data.birds) {
  if (!english[b.id]) throw new Error('Nedostaje engleski naziv ' + b.id + ' u podaci/prevod/imena.csv')
  names[b.naziv_sr] = english[b.id]
  // Naučni nazivi, autori snimaka i imena uz CC0 fotografije ostaju isti.
  for (const latin of [b.naziv_lat, b.red, b.porodica, b.rod, b.naziv_ck, b.naziv_sk, ...(b.zvuci ?? []).map((z) => z.autor), ...b.galerija.filter((f) => f.licenca.startsWith('CC0')).map((f) => f.autor)]) if (latin) words[latin] ??= latin
}
// Nazivi lokaliteta ostaju domaći ako u rečniku nema prevoda.
const load = (file, name) => new Function(read(join(dst, file)) + ';return ' + name)()
for (const [site] of load('iba.js', 'IBA_RS')) words[site] ??= site
for (const b of Object.values(load('geo-podaci.js', 'GEO').birds)) for (const stop of b.p) if (stop[1]) words[stop[1]] ??= stop[1]
// Oznake praćenih ptica i naslovi studija ostaju isti.
for (const d of Object.values(load('gps-rode.js', 'PRACENJE')))
  for (const x of [...d.ptice.map((p) => p.ime), ...d.skupovi.map((s) => s.naslov)]) words[x] ??= x
for (const r of csv(read(join(root, 'geografija/mesta.csv')))) words[r.naziv] ??= r.naziv
// Nazivi mesta za posmatranje, zaštićenih područja i upravljača ostaju domaći.
for (const r of csv(read(join(root, 'podaci/registar/mesta-posmatranja.csv')))) words[r.naziv] ??= r.naziv
for (const a of JSON.parse(read(join(root, 'geografija/zasticena-podrucja.json'))).podrucja)
  for (const x of [a.naziv, a.upravljac]) if (x) words[x] ??= x
const { look } = translator({ words, names })
const missing = {}
let where = ''
function t(raw) {
  const { text, unknown } = look(raw)
  for (const x of unknown) missing[x] ??= where
  return text
}

// ------------------------------------------------------------------ HTML
const decode = (s) =>
  s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&nbsp;', '\u00a0').replaceAll('&amp;', '&')
const encode = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const INLINE = new Set('a abbr b br cite code em i mark small span strong sub sup u'.split(' '))
const ABOUT = ' O vrsti uopšte: ' // isto i u alati/pages.py
const has = (key) => look(key).unknown.length === 0

function attributes(tag) {
  const language = /\sdata-jezik/.test(tag)
  return tag.replace(/\s(href|src|content|alt|title|aria-label|placeholder)="([^"]*)"/g, (all, name, value) => {
    if (name === 'href') return language ? all : ' href="' + page(value) + '"'
    if (name === 'src') return tag.startsWith('<iframe') ? ' src="' + page(value) + '"' : all
    if (name === 'content' && !/(?:name="description"|property="og:(?:title|description)")/.test(tag)) return all
    // Opis strane vrste: posle ove oznake sledi ceo opis života, koji u rečniku ima svoj ključ.
    if (name === 'content' && value.includes(ABOUT)) {
      const [first, life] = decode(value).split(ABOUT)
      return ' content="' + encode(t(first) + ' About the species: ' + t(life)).replaceAll('"', '&quot;') + '"'
    }
    return ' ' + name + '="' + encode(t(decode(value))).replaceAll('"', '&quot;') + '"'
  })
}
// Pasus se prevodi kao celina, sa oznakama <1>…</1> umesto umetnutih tagova.
// Ako celina nije u rečniku, prevodi se svaki tekst u njoj zasebno.
function segment(parts) {
  const letters = parts.some((p) => p[0] !== '<' && /\p{L}/u.test(p))
  if (!letters) return parts.map((p) => (p[0] === '<' ? attributes(p) : t(p))).join('')
  const tags = []
  const stack = []
  let key = ''
  for (const p of parts) {
    if (p[0] !== '<') key += decode(p)
    else if (p[1] === '/') key += '</' + (stack.pop() ?? '') + '>'
    else {
      tags.push(p)
      const single = /^<br/.test(p) || p.endsWith('/>')
      key += '<' + tags.length + (single ? '/' : '') + '>'
      if (!single) stack.push(tags.length)
    }
  }
  key = tidy(key)
  if (tags.length && has(key)) {
    const close = tags.map((x) => '</' + /^<(\w+)/.exec(x)[1] + '>')
    return look(key).text.split(/(<\/?\d+\/?>)/).map((x) => {
      const m = /^<(\/?)(\d+)\/?>$/.exec(x)
      return m ? (m[1] ? close[m[2] - 1] : attributes(tags[m[2] - 1])) : encode(x)
    }).join('')
  }
  // Rečenica sa umetnutim tagovima prijavljuje se cela, da prevodilac dobije ceo smisao.
  if (tags.length && !key.includes(' · ') && /\p{L}/u.test(key.replace(/<(\d+)>.*?<\/\1>/g, '')) && look(key).unknown.length) {
    const pieces = parts.filter((p) => p[0] !== '<').some((p) => look(decode(p)).unknown.length)
    if (pieces) missing[key] ??= where
    return parts.map((p) => (p[0] === '<' ? attributes(p) : encode(look(decode(p)).text))).join('')
  }
  return parts.map((p) => (p[0] === '<' ? attributes(p) : encode(t(decode(p))))).join('')
}
function html(text) {
  const tokens = text.match(/<!--[\s\S]*?-->|<pre\b[^>]*translate="no"[^>]*>[\s\S]*?<\/pre>|<(script|style|svg)\b[\s\S]*?<\/\1\s*>|<[^>]+>|[^<]+/g)
  let out = ''
  let run = []
  const flush = () => {
    if (run.length) out += segment(run)
    run = []
  }
  for (const k of tokens) {
    const name = /^<\/?([\w-]+)/.exec(k)?.[1]
    if (/^<(!|script|style|svg)/.test(k) || /^<pre\b[^>]*translate="no"/.test(k)) {
      flush()
      out += k.startsWith('<svg') ? k.replace(/<svg[^>]*>/, attributes) : k
    } else if (!name || INLINE.has(name)) run.push(k)
    else {
      flush()
      out += attributes(k)
    }
  }
  flush()
  return out.replace(/<a ([^>]*href="([^"]+)"[^>]*)>([\s\S]*?)<\/a>/g, (all, tag, href, text) =>
    serbian(href, text) && !tag.includes('hreflang') ? `<a hreflang="sr" ${tag}>${text}</a>` : all)
}

// ------------------------------------------------------------------ strane
const button = (href, lang, label) =>
  `<a class="jezik" data-jezik href="${href}" hreflang="${lang}" lang="${lang}">${label}</a>`
const files = readdirSync(dst).filter((f) => f.endsWith('.html') && !f.startsWith('en-'))
const book = Object.fromEntries(csv(read(join(root, 'podaci/revizija/kriticki_spisak_2015.csv'))).map((r) => [r.id, r.naziv_en]))
const runtime = ['<script src="recnik-en.js"></script>', '<script src="prevod.js"></script>'].join('')
let base = ''
for (const file of files) {
  where = file
  const original = read(join(dst, file))
  const en = 'en-' + file
  const canonical = /<link rel="canonical" href="([^"]+)">/.exec(original)?.[1]
  const other = canonical && canonical.replace(/\/([^/]*)$/, (_, name) => '/en-' + (name || 'index'))
  if (canonical) base = canonical.slice(0, canonical.lastIndexOf('/'))
  const alternate = canonical
    ? `<link rel="alternate" hreflang="sr-Latn" href="${canonical}">\n<link rel="alternate" hreflang="en" href="${other}">\n<link rel="alternate" hreflang="x-default" href="${other}">\n`
    : ''
  const both = (text, href, lang, label) => {
    let done = text.replace('</head>', alternate + '<script src="jezik.js" defer></script>\n</head>')
    // Zajednički meni (alati/meni.py) stoji na svim stranama.
    done = done.replace('<!--jezik-->', button(href, lang, label))
    return done
  }
  const switched = both(original, en, 'en', 'English')
  if (!switched.includes('data-jezik')) throw new Error('Nema mesta za prekidač jezika: ' + file)
  writeFileSync(join(dst, file), switched)

  let text = both(original, file, 'sr-Latn', 'Srpski')
  text = text.replace('<html lang="sr-Latn">', '<html lang="en">').replace('<html lang="sr">', '<html lang="en">')
  text = text.replace(/<script type="application\/ld\+json">(.*?)<\/script>/, (_, json) => {
    const x = JSON.parse(json)
    for (const k of ['name', 'description']) if (x[k]) x[k] = t(x[k])
    if (x.creator) x.creator.name = t(x.creator.name)
    if (x.alternateName) x.alternateName = t(x.alternateName)
    x.inLanguage = 'en'
    if (x.url) x.url = other
    if (x.distribution) x.distribution.contentUrl = base + '/en-meseci.csv'
    return '<script type="application/ld+json">' + JSON.stringify(x).replaceAll('<', '\\u003c') + '</script>'
  })
  if (canonical) text = text.replace(`rel="canonical" href="${canonical}"`, `rel="canonical" href="${other}"`).replace(`property="og:url" content="${canonical}"`, `property="og:url" content="${other}"`)
  if (file === 'Ptice-Srbije.html') {
    const [head, tail] = text.split('id="podaci">')
    const cut = tail.indexOf('</script>')
    const birds = JSON.parse(tail.slice(0, cut))
    for (const b of birds.birds) {
      b.naziv_domaci = b.naziv_sr
      b.naziv_sr = english[b.id]
      b.naziv_drugi = book[b.id] || ''
    }
    const json = JSON.stringify(birds).replaceAll('<', '\\u003c')
    const tag = head.lastIndexOf('<')
    text = html(head.slice(0, tag)) + head.slice(tag) + 'id="podaci">' + json + tail.slice(cut)
    text = text.replace(/(<script[^>]*src="baza\.js")/, runtime + '$1')
  } else {
    text = html(text)
    // Domaći naziv stoji uz naučni.
    const id = file.slice(0, -5)
    if (domestic[id]) text = text.replace(/(<h1>[^<]*<\/h1><p><i>[^<]*<\/i>)/, (x) => x + ` · <span lang="sr-Latn">${encode(domestic[id])}</span>`)
    // Abecedni spisak prati engleske nazive.
    text = text.replace(/(<ul class="list">)([\s\S]*?)(<\/ul>)/, (_, open, list, close) =>
      open + list.match(/<li>.*?<\/li>/g).sort((a, b) => a.replace(/<[^>]+>/g, '').localeCompare(b.replace(/<[^>]+>/g, ''), 'en')).join('') + close)
    // Prvi sadržajni skript se izvršava posle rečnika, a imena se menjaju pre koda strane.
    const anchor = { 'Globus.html': /<script src="status-vrsta\.js"><\/script>/, 'Atlas.html': /<script src="atlas-spisak\.js"><\/script>/, 'index.html': /<script src="pregled\.js"><\/script>/, 'brojke.html': /<script src="godine\.js"><\/script>/, 'sta-ne-znamo.html': /<script src="znanje-podaci\.js"><\/script>/, 'ucestvujte.html': /<script src="doprinesi-podaci\.js"><\/script>/, 'upiti.html': /<script src="upiti-podaci\.js"><\/script>/, 'mesta.html': /<script src="mesta-podaci\.js"><\/script>/ }[file]
    // Sever na kompasu.
    if (file === 'Globus.html') text = text.replace('<span class="needle"><b>S</b>', '<span class="needle"><b>N</b>')
    if (anchor) {
      if (!anchor.test(text)) throw new Error('Nema mesta za rečnik: ' + file)
      text = text.replace(anchor, (x) => x + runtime + '<script src="imena-en.js"></script>')
    }
  }
  writeFileSync(join(dst, en), text)
}

// Podaci koji se crtaju tek u pregledaču: proveri ih ovde da se vidi šta fali.
where = 'Ptice-Srbije.html (podaci)'
for (const b of data.birds) {
  for (const k of ['status', 'napomena', 'osnova', 'van_gnezdjenja', 'zimski_nalazi']) if (b[k]) t(b[k].replace('¹', ''))
  if (b.kalendar?.obuhvat) t(b.kalendar.obuhvat)
  for (const x of Object.values(b.traits)) for (const k of ['naziv', 'vrednost', 'jedinica', 'napomena']) if (x[k]) t(String(x[k]))
}
for (const [k, v] of Object.entries(data.guide)) t(k.replace('¹ ', '')), t(String(v))
for (const s of Object.values(data.sources)) t(s.naziv), t(s.namena)

const js = (name, value) => `globalThis.${name} = ${JSON.stringify(value).replaceAll('<', '\\u003c')}\n`
writeFileSync(join(dst, 'recnik-en.js'), js('RECNIK', { words, names }))
// Imena vrsta u podacima mapa i početne strane, da abeceda i pretraga budu engleske.
writeFileSync(
  join(dst, 'imena-en.js'),
  js('IMENA', english) + js('IMENA_DOPUNA', book) +
    `if (typeof GEO !== 'undefined') for (const [k, b] of Object.entries(GEO.birds)) if (IMENA[k]) { b.domace = b.n[0]; b.drugo = IMENA_DOPUNA[k] || ''; b.n[0] = IMENA[k] }
if (typeof PTICE !== 'undefined') { for (const b of PTICE) b.name = IMENA[b.id] || b.name; PTICE.sort((a, b) => a.name.localeCompare(b.name, 'en')) }
if (typeof SEOBE !== 'undefined') for (const r of Object.values(SEOBE.regions)) if (r[0] === 'Južna Afrika') r[0] = 'Southern Africa'
if (typeof ZNANJE !== 'undefined') for (const r of ZNANJE.praznine) r.ime = IMENA[r.id] || r.ime
`,
)
copyFileSync(join(root, 'web/portal/prevod.js'), join(dst, 'prevod.js'))
copyFileSync(join(root, 'web/portal/jezik.js'), join(dst, 'jezik.js'))

// Tabele za preuzimanje. Zaglavlja i kolone sa tekstom određuje opis-kolona.csv (alati/preuzimanja.py).
const cell = (x) => (/[",\n]/.test(x) ? '"' + x.replaceAll('"', '""') + '"' : x)
const save = (file, rows) => writeFileSync(join(dst, 'en-' + file), '\uFEFF' + rows.map((r) => r.map((x) => cell(String(x))).join(',')).join('\n') + '\n')
const columns = csv(read(join(dst, 'opis-kolona.csv')))
const convert = {
  tekst: (x) => t(x),
  spisak: (x) => x.split('; ').map((y) => t(y)).join('; '),
  // Ime mesta ostaje, a strana sveta se prevodi: „Šid jugozapadno“.
  mesto: (x) => x.replace(/ (\S*(?:severo|jugo|sever|juž|istoč|zapad)\S*no)$/, (_, side) => ' ' + t(side)),
}
for (const file of new Set(columns.map((c) => c.fajl))) {
  where = file
  const own = columns.filter((c) => c.fajl === file)
  // Engleski naziv vrste dodaje se tamo gde već stoji srpski.
  const named = own.some((c) => c.kolona === 'naziv_sr')
  const swap = file === 'opis-kolona.csv'
  const rows = swap ? columns.flatMap((c) => [
    ...(c.kolona === 'naziv_sr' ? [{ fajl: 'en-' + c.fajl, kolona: 'english_name', kolona_en: '', tip: 'naziv', opis: 'Engleski naziv vrste.' }] : []),
    { ...c, fajl: 'en-' + c.fajl, kolona: c.kolona_en, kolona_en: c.kolona },
  ]) : csv(read(join(dst, file)))
  save(file, [
    own.flatMap((c) => (named && c.kolona === 'naziv_sr' ? ['english_name', c.kolona_en] : [c.kolona_en])),
    ...rows.map((r) => own.flatMap((c) => {
      const value = r[c.kolona] && convert[c.tip] ? convert[c.tip](r[c.kolona]) : r[c.kolona]
      return named && c.kolona === 'naziv_sr' ? [english[r.id], value] : [value]
    })),
  ])
}
where = 'obrazac-terenski-popis.csv'
const form = csv(read(join(dst, where)))
save(where, [Object.keys(form[0]), ...form.map((r) => Object.entries(r).map(([k, x]) => (['samplingProtocol', 'samplingEffort', 'sampleSizeUnit', 'locality', 'recordedBy'].includes(k) ? t(x) : x)))])
where = 'izdanje.json'
const edition = JSON.parse(read(join(dst, where)))
const KEYS = { verzija: 'edition', obuhvat: 'coverage', broj_profila: 'profiles', prijave: 'records', pocetak_upita: 'query_start', kraj_upita: 'query_end', doi_izvora: 'source_doi', doi_obrade: 'own_doi',
  ukupno: 'all_records', radni_profili: 'records_of_profiles_under_review', izuzeti: 'excluded', po_izvornom_nazivu: 'matched_by_original_name' }
writeFileSync(join(dst, 'en-' + where), JSON.stringify(Object.fromEntries(Object.entries(edition).map(([k, x]) => {
  if (!KEYS[k]) throw new Error('Nema engleskog naziva za ' + k)
  return [KEYS[k], k === 'obuhvat' ? t(x) : k === 'izuzeti' ? Object.fromEntries(Object.entries(x).map(([n, v]) => [n.replace('širi takson', 'broader taxon'), v])) : x]
}))))

// Engleski Globus koristi isto odstupanje od CSP pravila kao srpski.
const headers = read(join(dst, '_headers'))
const rule = /\/Globus\*\r?\n(?: {2}.*\r?\n?)+/.exec(headers)?.[0]
if (!rule) throw new Error('Nema pravila za Globus u _headers')
writeFileSync(join(dst, '_headers'), headers.replace(rule, () => rule + rule.replace('/Globus*', '/en-Globus*')))
if (base) {
  const map = join(dst, 'sitemap.xml')
  writeFileSync(map, read(map).replace('</urlset>', files.map((f) => `<url><loc>${base}/en-${f.replace(/\.html$/, '')}</loc></url>`).join('') + '</urlset>'))
}
writeFileSync(report, JSON.stringify(missing, null, 1) + '\n')
console.log('Engleski:', files.length, 'strana,', Object.keys(words).length, 'unosa,', Object.keys(missing).length, 'neprevedeno (node alati/prevod.mjs --nedostaje)')
