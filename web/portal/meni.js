'use strict'
// Meni na telefonu: dugme otvara spisak, a Escape, klik sa strane i izbor ga zatvaraju.
{
  const menu = document.querySelector('.meni')
  const button = menu.querySelector('.meni-dugme')
  const show = open => {
    menu.classList.toggle('otvoren', open)
    button.setAttribute('aria-expanded', String(open))
  }
  button.addEventListener('click', () => show(!menu.classList.contains('otvoren')))
  menu.addEventListener('click', e => { if (e.target.closest('.meni-lista a')) show(false) })
  document.addEventListener('pointerdown', e => { if (!menu.contains(e.target)) show(false) })
  menu.addEventListener('focusout', e => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) show(false) })
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !menu.classList.contains('otvoren')) return
    e.stopPropagation()
    show(false)
    button.focus()
  }, true)
}
// Podmeni na računaru. Miš ga otvara uz kratko zadržavanje, da ne iskoči kad samo prelazi preko menija.
{
  const wide = matchMedia('(min-width: 1200px)')
  const items = [...document.querySelectorAll('.meni-stavka')].filter(x => x.querySelector('.meni-strelica'))
  const arrow = item => item.querySelector('.meni-strelica')
  let timer
  const show = item => {
    clearTimeout(timer)
    for (const x of items) {
      x.classList.toggle('siri', x === item)
      arrow(x).setAttribute('aria-expanded', String(x === item))
    }
  }
  const later = (item, ms) => {
    clearTimeout(timer)
    timer = setTimeout(show, ms, item)
  }
  for (const item of items) {
    let byMouse = false
    item.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || !wide.matches) return
      byMouse = true
      later(item, 120)
    })
    item.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse') return
      byMouse = false
      later(null, 250)
    })
    // Klik mišem na strelicu ne zatvara ono što je miš upravo otvorio.
    arrow(item).addEventListener('click', e => show(byMouse && e.detail || !item.classList.contains('siri') ? item : null))
    item.addEventListener('focusout', e => { if (e.relatedTarget && !item.contains(e.relatedTarget) && item.classList.contains('siri')) show(null) })
    item.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' || !wide.matches) return
      e.preventDefault()
      e.stopPropagation()
      const links = [...item.querySelectorAll('.meni-pod a')]
      if (!item.classList.contains('siri')) show(item)
      links[(links.indexOf(document.activeElement) + 1) % links.length].focus()
    })
  }
  document.addEventListener('pointerdown', e => { if (!e.target.closest?.('.meni-stavka')) show(null) })
  document.addEventListener('keydown', e => {
    const open = items.find(x => x.classList.contains('siri'))
    if (e.key !== 'Escape' || !open) return
    e.stopPropagation()
    if (open.contains(document.activeElement)) arrow(open).focus()
    show(null)
  }, true)
  wide.addEventListener('change', () => show(null))
}
// Prijava greške nosi stranu i pticu, da posetilac ne mora sam da ih prepisuje (kontakt.js).
document.addEventListener('click', e => {
  const link = e.target.closest?.('a[href*="kontakt"][href$="#greska"]')
  if (!link || link.pathname === location.pathname) return
  const bird = /^#PS-\d{4}/.exec(location.hash)?.[0] ?? ''
  const page = decodeURIComponent(location.pathname.split('/').pop()).replace(/\.html$/, '') || 'index'
  link.search = new URLSearchParams({ strana: page + bird, naziv: document.title.split(' · ')[0] })
}, true)
// Na uskom ekranu izabrana strana odeljka mora da se vidi u drugom redu.
{
  const current = document.querySelector('.meni-strane [aria-current]')
  if (current) current.parentElement.scrollLeft = current.offsetLeft + current.offsetWidth - current.parentElement.offsetWidth
}
