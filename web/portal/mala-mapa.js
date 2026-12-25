'use strict'
// Strana vrste: izbor meseca na grafikonu „Prijave po mesecima“ ostavlja na maloj mapi samo prijave iz tog meseca.
// Kad prikaz stigne na ekran, godina se jednom mirno odvrti od januara do decembra, pa ostaju svi meseci.
// data-m na polju ima 12 cifara, razred prijava za svaki mesec. Skala je ista za svaki mesec i za zbir.
// Vrste čija mesta ne otkrivamo nemaju data-m ni ovu skriptu (alati/mala_mapa.py).
{
  const box = document.querySelector('.prijave-mesta')
  const chart = box.querySelector('.godina')
  const map = box.querySelector('.mala-mapa svg')
  const title = box.querySelector('.mapa-naslov')
  const back = box.querySelector('.svi-meseci')
  const fields = [...map.querySelectorAll('rect')].map(rect => ({ rect, all: rect.getAttribute('class'), months: rect.dataset.m }))
  const totals = box.dataset.prijave.split(',').map(Number)
  const columns = [...chart.children]
  const whole = [...title.childNodes]
  const en = document.documentElement.lang === 'en'
  const NAMES = (en ? 'January February March April May June July August September October November December'
    : 'Januar Februar Mart April Maj Jun Jul Avgust Septembar Oktobar Novembar Decembar').split(' ')
  const plural = (n, one, few, many) =>
    n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many
  const words = m => {
    const n = totals[m]
    const places = fields.filter(f => f.months[m] !== '0').length
    if (!n) return en ? 'no records' : 'nema prijava'
    return en ? `${n.toLocaleString('en')} ${n === 1 ? 'record' : 'records'} in ${places} ${places === 1 ? 'cell' : 'cells'}`
      : `${n.toLocaleString('sr-Latn')} ${plural(n, 'prijava', 'prijave', 'prijava')} u ${places} ${plural(places, 'polju', 'polja', 'polja')}`
  }

  // m je mesec od 0 do 11, a null su svi meseci.
  function show(m) {
    box.classList.toggle('mesec', m !== null)
    columns.forEach((c, i) => c.setAttribute('aria-pressed', i === m))
    for (const f of fields) {
      const level = m === null ? f.all : 'r' + f.months[m]
      // Polje bez prijava nestaje u svojoj boji, da pri prelazu ne zasvetli druga nijansa.
      if (level === 'r0') f.rect.classList.add('nema')
      else f.rect.setAttribute('class', level)
    }
    if (m === null) title.replaceChildren(...whole)
    else {
      const name = document.createElement('b')
      name.textContent = NAMES[m]
      const size = document.createElement('span')
      size.textContent = words(m)
      title.replaceChildren(name, ' ', size)
    }
  }

  let picked = false, armed = true, run = 0, timer
  const stop = () => {
    run++
    clearTimeout(timer)
  }
  function pick(m) {
    stop()
    picked = true
    title.setAttribute('aria-live', 'polite')
    show(m)
  }
  chart.removeAttribute('aria-hidden')
  chart.setAttribute('role', 'group')
  chart.setAttribute('aria-label', en ? 'Month shown on the map' : 'Mesec prikazan na mapi')
  columns.forEach((c, m) => {
    c.setAttribute('role', 'button')
    c.setAttribute('aria-pressed', 'false')
    c.setAttribute('aria-label', NAMES[m] + ', ' + words(m))
    c.tabIndex = 0
    const toggle = () => pick(picked && c.getAttribute('aria-pressed') === 'true' ? null : m)
    c.addEventListener('click', toggle)
    c.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      toggle()
    })
  })
  back.addEventListener('click', () => {
    pick(null)
    chart.querySelector('div').focus({ preventScroll: true })
  })
  box.classList.add('radi')
  addEventListener('beforeprint', () => {
    stop()
    show(null)
  })

  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const wait = ms => new Promise(done => setTimeout(done, ms))
    async function year() {
      if (!armed || picked) return
      armed = false
      const mine = ++run
      // Prvi put grafikon još pada na svoje mesto.
      await Promise.allSettled(chart.getAnimations({ subtree: true }).map(a => a.finished))
      await wait(500)
      for (let m = 0; m < 12; m++) {
        if (mine !== run) return
        show(m)
        await wait(700)
      }
      if (mine === run) show(null)
    }
    new IntersectionObserver(([e]) => {
      clearTimeout(timer)
      if (picked) return
      if (!e.isIntersecting) {
        stop()
        show(null)
        armed = true
      } else if (e.intersectionRatio >= .5) year()
      else timer = setTimeout(year, 700)
    }, { threshold: [0, .5] }).observe(map)
  }
}
