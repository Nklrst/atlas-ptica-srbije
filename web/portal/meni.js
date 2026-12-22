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
// Na uskom ekranu izabrana strana odeljka mora da se vidi u drugom redu.
{
  const current = document.querySelector('.meni-strane [aria-current]')
  if (current) current.parentElement.scrollLeft = current.offsetLeft + current.offsetWidth - current.parentElement.offsetWidth
}
