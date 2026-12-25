'use strict'
// Početna: pretraga i pogađanje ptice. Grafikoni su na strani „Ptice u brojkama“.
{
  const prefix = document.documentElement.lang === 'en' ? 'en-' : ''
  if (/^#(kalendar|gnezdarice|istorija|osobine)$/.test(location.hash)) location.replace(prefix + 'brojke.html' + location.hash)

  const form = document.getElementById('trazi')
  const field = form.querySelector('input')
  const plain = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'dj').trim()
  const names = document.getElementById('imena')
  names.append(...PTICE.map(b => new Option(b.name)))
  form.addEventListener('submit', e => {
    e.preventDefault()
    const text = plain(field.value)
    const bird = text && PTICE.find(b => plain(b.name) === text || plain(b.latin) === text)
    location.href = prefix + (bird ? bird.id + '.html' : 'Ptice-Srbije.html' + (text ? '#baza?' + new URLSearchParams({ q: field.value.trim() }) : ''))
  })

  // Ptica dana je pogađalica: fotografija se izoštrava iz polja, kao mapa iz prijava.
  // Biraju se vrste koje posmatrači često sreću. Osetljive i spojene vrste nemaju prijave, pa ne ulaze.
  const pool = PTICE.filter(b => !b.z && !b.sp && b.m.reduce((n, x) => n + x, 0) >= 500)
  const canvas = document.getElementById('danas-slika')
  const pen = canvas.getContext('2d')
  const small = document.createElement('canvas')
  const answers = document.getElementById('danas-odgovori')
  const status = document.getElementById('danas-stanje')
  const result = document.getElementById('danas-ishod')
  const show = document.getElementById('danas-prikazi')
  const sharper = document.getElementById('danas-izostri')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const LEVELS = [8, 12, 16, 24, 32, 48, 80]
  const now = new Date()
  let turn = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)
  let bird, photo, level, open, timer
  const fields = () => LEVELS[level] ** 2 * 3 / 4

  function paint() {
    const { naturalWidth: w, naturalHeight: h } = photo
    if (open) {
      // Cela fotografija, bez isecanja.
      const k = Math.min(960 / w, 720 / h)
      pen.clearRect(0, 0, 960, 720)
      return pen.drawImage(photo, (960 - w * k) / 2, (720 - h * k) / 2, w * k, h * k)
    }
    const part = Math.min(w / 4, h / 3), columns = LEVELS[level], rows = columns * 3 / 4, step = 960 / columns, gap = step * 0.09
    small.width = columns * 8
    small.height = rows * 8
    const s = small.getContext('2d', { willReadFrequently: true })
    s.drawImage(photo, (w - part * 4) / 2, (h - part * 3) / 2, part * 4, part * 3, 0, 0, small.width, small.height)
    const { data } = s.getImageData(0, 0, small.width, small.height)
    pen.fillStyle = '#0e2f28'
    pen.fillRect(0, 0, 960, 720)
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const sum = [0, 0, 0]
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) for (let c = 0; c < 3; c++) sum[c] += data[((y * 8 + j) * small.width + x * 8 + i) * 4 + c]
      pen.fillStyle = 'rgb(' + sum.map(v => Math.round(v / 64)).join() + ')'
      pen.fillRect(x * step + gap / 2, y * step + gap / 2, step - gap, step - gap)
    }
  }
  function step() {
    level++
    paint()
    status.textContent = 'Sada vidite ' + fields().toLocaleString('sr-Latn') + ' polja.'
    sharper.disabled = level === LEVELS.length - 1
    if (sharper.disabled) clearInterval(timer)
  }
  function reveal(guess) {
    if (open || !photo?.naturalWidth) return
    clearInterval(timer)
    const seen = fields()
    open = true
    paint()
    canvas.setAttribute('aria-label', bird.name)
    for (const b of answers.children) {
      b.disabled = true
      if (b.dataset.id === bird.id) b.className = 'da'
      else if (b.dataset.id === guess) b.className = 'ne'
    }
    status.textContent = ''
    show.hidden = sharper.hidden = true
    const line = (tag, text) => Object.assign(document.createElement(tag), { textContent: text })
    const link = line('a', 'Otvori profil →')
    link.href = bird.id + '.html'
    const credit = line('p', '')
    credit.className = 'note'
    credit.innerHTML = bird.credit
    const text = guess === bird.id ? 'Tako je. Prepoznali ste je iz ' + seen.toLocaleString('sr-Latn') + ' polja.' : guess ? 'Nije ta. Ovo je:' : 'Ovo je:'
    // Po čemu se prepoznaje.
    const look = bird.izgled ? [line('p', bird.izgled)] : [document.createElement('br')]
    result.replaceChildren(line('p', text), line('h3', bird.name), line('i', bird.latin), ...look, link, credit)
  }
  // Isti dan i ista ptica uvek daju iste odgovore. Inače osvežavanje strane odaje rešenje,
  // jer se od ponuđenih ponavlja samo tačna.
  function dice(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  function start() {
    clearInterval(timer)
    const random = dice(turn)
    bird = pool[turn % pool.length]
    level = -1
    open = false
    photo = new Image()
    // Jedna slična vrsta iz iste grupe i dve druge.
    const other = (test) => {
      const list = pool.filter(b => b !== bird && !picks.includes(b) && test(b))
      if (list.length) picks.push(list[Math.floor(random() * list.length)])
    }
    const picks = [bird]
    other(b => b.g === bird.g)
    while (picks.length < 4) other(() => true)
    picks.sort((a, b) => (a.name < b.name ? -1 : 1))
    answers.replaceChildren(...picks.map(b => {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = b.name
      button.dataset.id = b.id
      button.addEventListener('click', () => reveal(b.id))
      return button
    }))
    result.replaceChildren()
    status.textContent = ''
    show.hidden = sharper.hidden = false
    canvas.setAttribute('aria-label', 'Fotografija ptice složena od polja')
    const mine = photo
    photo.onload = () => {
      if (mine !== photo) return
      step()
      if (!calm) timer = setInterval(step, 2600)
    }
    photo.src = bird.cover
  }
  answers.closest('section').hidden = false
  show.addEventListener('click', () => reveal())
  sharper.addEventListener('click', () => {
    if (open || !photo?.naturalWidth || level === LEVELS.length - 1) return
    clearInterval(timer)
    step()
  })
  document.getElementById('danas-sledeca').addEventListener('click', () => { turn++; start() })
  // Slika se učitava tek kada odeljak stigne na ekran.
  const seen = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return
    seen.disconnect()
    start()
  }, { threshold: 0.25 })
  seen.observe(answers.closest('section'))
}
