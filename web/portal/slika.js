'use strict'
// Fotografija preko profila. Bez skripta veza otvara samu sliku.
const box = document.getElementById('slika')
const links = [...document.querySelectorAll('a.uvecaj')]
// Autori su u spisku ispod galerije, istim redom kao slike.
const credits = [...document.querySelectorAll('.galerija li')]
const picture = box.querySelector('img')
const steps = [...box.querySelectorAll('[data-korak]')]
let index = 0
let start = null

function show(next) {
  index = (next + links.length) % links.length
  const link = links[index]
  picture.src = link.href
  picture.alt = link.querySelector('img').alt
  box.querySelector('.potpis').replaceChildren(
    ...[...credits[index].childNodes].map((n) => n.cloneNode(true)),
  )
  box.querySelector('.original').href = link.dataset.original
  box.querySelector('.broj').textContent = index + 1 + ' / ' + links.length
}

links.forEach((link, i) => {
  link.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    show(i)
    // Prostor klizača ostaje, da se profil ne pomeri iza slike.
    document.documentElement.style.paddingRight = innerWidth - document.documentElement.clientWidth + 'px'
    box.showModal()
    document.documentElement.classList.add('slika-otvorena')
  })
})
for (const button of steps) button.onclick = () => show(index + Number(button.dataset.korak))
box.querySelector('.zatvori').onclick = () => box.close()
// Zatamnjena površina oko okvira pripada samom dijalogu.
box.addEventListener('click', (e) => {
  if (e.target === box) box.close()
})
box.addEventListener('close', () => {
  document.documentElement.classList.remove('slika-otvorena')
  document.documentElement.style.paddingRight = ''
  links[index].focus()
})
box.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
  if (!step || links.length < 2 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  show(index + step)
})
picture.addEventListener('pointerdown', (e) => {
  start = e.pointerType === 'touch' && e.isPrimary ? { x: e.clientX, y: e.clientY } : null
})
picture.addEventListener('pointercancel', () => (start = null))
picture.addEventListener('pointerup', (e) => {
  if (!start || links.length < 2) return
  const dx = e.clientX - start.x
  if (Math.abs(dx) >= 42 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - start.y)) show(index + (dx < 0 ? 1 : -1))
  start = null
})
