'use strict'
// Prevod sajta na engleski. Isti kod radi pri izradi (alati/prevod.mjs) i u pregledaču (en-*.html).
// Izvorni tekst ostaje na srpskom i služi kao ključ. Rečnik: podaci/prevod/*.json, uputstvo: docs/PREVOD.md.
// Ključ može imati # umesto broja (i {2} za drugi broj u prevodu) ili %1, %2 za promenljiv deo teksta.
;(function (root) {
  const LETTER = /\p{L}/u
  // Autori, adrese, licence i oznake izvora ostaju isti.
  const SAME = /^(\(c\) .*|https?:\S+|[\w.-]+@[\w.-]+|\d{4}-\d\d-\d\d|[0-9a-f]{7}(\+lokalno)?|Data from: .*|SHA-256|© .*|[0-9a-f]{40,}|fotografije\/\S+|Wikipedia: .*|10\.\d{4,}\/\S+|CC[ 0-9A-Z.-]*|PS-\d{4}|[A-Z]{1,5}\d*[a-z]?[°?]?|[A-Z]{1,2}\d?\??((,| \/ )[A-Z]{1,2}\d?\??)+|g|kg|m|mm|cm|km|km²|km\/h)$/
  const UNIT = /^[\d.,–×<>≈~+ -]+ ?(g|kg|m|mm|cm|km|km\/h|km²|ha|°C|%)$/
  const NUMBER = /(?<!<\/?\d*)\d+(?:[.,]\d+)*/g
  const MONTHS = 'januar februar mart april maj jun jul avgust septembar oktobar novembar decembar'.split(' ')
  const EN = 'January February March April May June July August September October November December'.split(' ')
  const tidy = (s) => s.replace(/\s+/g, ' ').trim()

  // 885.283 postaje 885,283, a 12,5 postaje 12.5. DOI, verzije i datumi ostaju isti.
  const numbers = (s) =>
    s
      .replace(/(?<![\d.,/])0,(\d{3,})(?![\d/]|[.,]\d)/g, '0.$1')
      .replace(/(?<![\d.,/])(\d{1,3}(?:\.\d{3})+|\d+)(,\d{1,2})?(?![\d/]|[.,]\d)/g, (all, whole, part) =>
        (/^0\./.test(whole) ? whole : whole.replaceAll('.', ',')) + (part ? '.' + part.slice(1) : ''),
      )

  function translator({ words = {}, names = {} }) {
    const exact = new Map()
    const patterns = []
    for (const [key, value] of Object.entries(words)) {
      const k = tidy(key)
      if (/%\d/.test(k)) {
        const order = []
        const source = k
          .split(/%(\d)|(#)/)
          .filter((x) => x !== undefined)
          .map((x, i) => {
            if (i % 2 === 0) return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            order.push(x)
            // Promenljiv deo ne prelazi u sledeću rečenicu.
            return x === '#' ? '(\\d+(?:[.,]\\d+)*)' : '((?:(?!\\. \\p{Lu}).)+?)'
          })
          .join('')
        patterns.push([new RegExp('^' + source + '$', 'u'), order, value])
      } else exact.set(k, value)
    }
    // Duži obrazac je određeniji.
    patterns.sort((a, b) => b[0].source.length - a[0].source.length)
    const lower = new Map()
    for (const [sr, en] of Object.entries(names)) {
      exact.has(sr) || exact.set(sr, en)
      lower.set(sr.toLowerCase(), en)
      lower.set(en.toLowerCase(), en)
    }
    // Engleski tekst koji je već na strani nije propust.
    const english = new Set(Object.values(names))
    for (const value of Object.values(words))
      for (const x of [value, ...value.split(/<\/?\d+\/?>/)]) english.add(tidy(x).replace(/\{\d\}/g, '#').replace(NUMBER, '#'))
    const cache = new Map()
    function fill(value, order, args) {
      const plain = args.filter((_, i) => order[i] === '#')
      let i = 0
      return value.replace(/%(\d)|\{(\d)\}|#/g, (_, n, k) => (n ? args[order.indexOf(n)] : plain[k ? k - 1 : i++]) ?? '')
    }

    function direct(s) {
      if (exact.has(s)) return numbers(exact.get(s))
      if (lower.has(s)) return lower.get(s)
      const found = s.match(NUMBER)
      if (found) {
        const value = exact.get(s.replace(NUMBER, '#'))
        if (value !== undefined) {
          let i = 0
          return value.replace(/\{(\d)\}|#/g, (_, n) => numbers(found[n ? n - 1 : i++] ?? ''))
            .replace(/(^|[^\d.,])1 (record|cell)s\b/g, (_, before, word) => before + '1 ' + word)
        }
      }
      return null
    }
    function dated(s) {
      const short = /^(\d{1,2})\. ?(\d{1,2})\. ?(\d{4})\.?$/.exec(s)
      if (short && short[2] <= 12) return +short[1] + ' ' + EN[short[2] - 1] + ' ' + short[3]
      const m = /^(\d{1,2})\. (\p{L}+?)a? (\d{4})\.?$/u.exec(s)
      const i = m ? MONTHS.findIndex((x) => x === m[2] || x === m[2] + 'a' || x.slice(0, -2) + 'r' === m[2]) : -1
      return i < 0 ? null : +m[1] + ' ' + EN[i] + ' ' + m[3]
    }
    // Vraća prevod ili null kada bar jedan deo nije poznat.
    function find(s, depth = 0) {
      const date = dated(s)
      if (date) return date
      if (!LETTER.test(s) || UNIT.test(s)) return exact.get(s) ?? numbers(s)
      if (!exact.has(s) && SAME.test(s)) return s
      const known = direct(s)
      if (known !== null || depth > 5) return known
      if (english.has(s) || english.has(s.replace(NUMBER, '#'))) return s
      const capital = s[0].toLowerCase() + s.slice(1)
      if (capital !== s) {
        const value = direct(capital)
        if (value) return value[0].toUpperCase() + value.slice(1)
      }
      for (const [re, order, value] of patterns) {
        const m = re.exec(s)
        if (!m) continue
        const args = order.map((_, i) => find(tidy(m[i + 1]), depth + 1))
        if (!args.includes(null)) return fill(value, order, args)
      }
      for (const mark of [' · ', ' — ', ' → ', ' / ', '; ', ', ']) {
        if (!s.includes(mark)) continue
        const parts = s.split(mark).map((x) => (x ? find(x.trim(), depth + 1) : x))
        if (parts.every((x) => x !== null)) return parts.join(mark)
      }
      // Rečenice spojene u kodu ili podacima.
      const sentences = s.split(/(?<=[.?!]) (?=[„“]?\p{Lu}|eBird|iNaturalist|¹)/u)
      if (sentences.length > 1) {
        const parts = sentences.map((x) => find(x, depth + 1))
        if (parts.every((x) => x !== null)) return parts.join(' ')
      }
      const year = /^(.+) (\((?:\d{4}|[A-Z/][A-Za-z0-9/]{0,3}[?°]?)\)\.?|\d+)$/.exec(s)
      if (year) {
        const value = find(year[1], depth + 1)
        if (value !== null) return value + ' ' + year[2]
      }
      // Strelica prva, da zagrada sa godinom ispred nje ostane deo naziva.
      const arrow = / ?↗$/.exec(s)?.[0]
      if (arrow && arrow.length < s.length) {
        const value = find(s.slice(0, -arrow.length), depth + 1)
        if (value !== null) return value + arrow
      }
      const start = /^[\s·.,:;()„“”"→←↗↓×▾▶+−-]+/.exec(s)?.[0] ?? ''
      const end = /[\s·.,:;()„“”"→←↗↓×▾▶…–—%¹]+$/.exec(s)?.[0] ?? ''
      for (const [x, y] of [[start, ''], ['', end], [start, end]]) {
        if (!(x || y) || x.length + y.length >= s.length) continue
        const value = find(s.slice(x.length, s.length - y.length), depth + 1)
        if (value !== null) return x.replace('„', '“') + value + y.replace('“', '”')
      }
      return null
    }
    // Kada celina nije poznata, prevede se šta može, a nepoznati delovi se popišu.
    function soft(s, unknown) {
      const value = find(s)
      if (value !== null) return value
      for (const [re, order, target] of patterns) {
        const m = re.exec(s)
        if (!m) continue
        return fill(target, order, order.map((_, i) => soft(tidy(m[i + 1]), unknown)))
      }
      for (const mark of [' · ', ' / ']) if (s.includes(mark)) return s.split(mark).map((x) => soft(x, unknown)).join(mark)
      const sentences = s.split(/(?<=[.?!]) (?=[„“]?\p{Lu}|eBird|iNaturalist|¹)/u)
      if (sentences.length > 1) return sentences.map((x) => soft(x, unknown)).join(' ')
      unknown.push(s)
      return numbers(s)
    }
    // Razmaci na krajevima se čuvaju. Spisak unknown je prazan kada je sve prevedeno.
    function look(raw) {
      const key = tidy(raw)
      if (!key) return { text: raw, unknown: [] }
      if (!cache.has(key)) {
        const unknown = []
        cache.set(key, { value: soft(key, unknown), unknown })
      }
      const { value, unknown } = cache.get(key)
      return { text: raw.match(/^\s*/)[0] + value + raw.match(/\s*$/)[0], unknown }
    }
    return { look }
  }

  const page = (href) =>
    href.replace(/^(?!en-)([\w-]+\.html)(?=$|[?#])/, 'en-$1').replace(/^(?!en-)([\w-]+\.csv|izdanje\.json)$/, 'en-$1')

  // Strane na .rs su na srpskom, osim radova na engleskom i Ciconie, koja ima članke na oba jezika.
  // Oznaku „(in Serbian)“ dodaje meni.css prema hreflang, a veza koja to već kaže ostaje kakva je.
  const serbian = (href, text) =>
    /^https?:\/\/[^/]+\.rs(\/|$)/.test(href) && !/ceon\.rs|\/KJS\/en\/|\/Ciconia_/.test(href) && !/Serbian/.test(text)

  root.PREVOD = { translator, numbers, tidy, page, serbian }
  if (typeof document === 'undefined' || !root.RECNIK) return

  // ---------------------------------------------------------------- pregledač
  const { look } = translator(root.RECNIK)
  const missing = (root.prevodNedostaje = new Set())
  root.prevedi = (s) => {
    if (typeof s !== 'string') return s
    const { text, unknown } = look(s)
    unknown.forEach((x) => missing.add(x))
    return text
  }
  const ATTRS = ['title', 'aria-label', 'placeholder', 'alt', 'aria-valuetext']
  const done = new WeakMap()
  const skip = (el) => !el || /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(el.nodeName) || el.closest('[translate="no"]')
  function text(node) {
    if (done.get(node) === node.data || !node.data.trim() || skip(node.parentElement)) return
    const value = root.prevedi(node.data)
    done.set(node, value)
    if (value !== node.data) node.data = value
  }
  function attribute(el, name) {
    const value = el.getAttribute(name)
    if (!value || skip(el)) return
    let seen = done.get(el)
    if (!seen) done.set(el, (seen = {}))
    if (seen[name] === value) return
    const next = name === 'href' || name === 'src' ? page(value) : root.prevedi(value)
    seen[name] = next
    if (next !== value) el.setAttribute(name, next)
  }
  function mark(a) {
    if (a.hasAttribute('data-jezik')) return
    if (serbian(a.getAttribute('href'), a.textContent)) a.hreflang = 'sr'
    else if (a.hreflang === 'sr') a.removeAttribute('hreflang')
  }
  function walk(node) {
    if (node.nodeType === 3) return text(node)
    if (node.nodeType !== 1) return
    for (const el of [node, ...node.querySelectorAll('*')]) {
      for (const a of ATTRS) if (el.hasAttribute(a)) attribute(el, a)
      if (el.nodeName === 'A' && el.hasAttribute('href') && !el.hasAttribute('data-jezik')) attribute(el, 'href')
      if (el.nodeName === 'IFRAME') attribute(el, 'src')
    }
    const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) text(texts.currentNode)
    for (const a of [node.closest('a[href]'), ...node.querySelectorAll('a[href]')]) if (a) mark(a)
  }
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk)
      else if (m.type === 'characterData') text(m.target)
      else if ((m.attributeName !== 'href' && m.attributeName !== 'src') || (/^(A|IFRAME)$/.test(m.target.nodeName) && !m.target.hasAttribute('data-jezik')))
        attribute(m.target, m.attributeName), m.attributeName === 'href' && mark(m.target)
    }
  }).observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRS, 'href', 'src'],
  })
  walk(document.documentElement)
  const open = root.open
  root.open = (url, ...rest) => open.call(root, typeof url === 'string' ? page(url) : url, ...rest)
})(globalThis)
