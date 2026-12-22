'use strict'
// Naslov mejla i kopiranje adrese na kontakt.html.
;(() => {
  const link = document.getElementById('adresa')
  const button = document.getElementById('kopiraj')
  const address = link.textContent
  const english = document.documentElement.lang.startsWith('en')
  const subjects = english
    ? { greska: 'Error on the site', podaci: 'Data offer' }
    : { greska: 'Greška na sajtu', podaci: 'Ponuda podataka' }

  // Strana sa koje je posetilac došao. Kada se sajt otvori kao fajl, pregledač je ne šalje.
  let page = ''
  if (document.referrer.startsWith(location.origin + '/')) {
    page = decodeURIComponent(new URL(document.referrer).pathname.slice(1)).replace(/\.html$/, '')
    if (/^(en-)?kontakt$/.test(page)) page = ''
  }
  const fill = () => {
    const topic = location.hash.slice(1)
    const subject = Object.hasOwn(subjects, topic) ? subjects[topic] : ''
    const text = [subject, subject && page].filter(Boolean).join(': ')
    link.href = 'mailto:' + address + (text ? '?subject=' + encodeURIComponent(text) : '')
  }
  fill()
  addEventListener('hashchange', fill)

  const label = button.textContent
  const copied = english ? 'Copied' : 'Kopirano'
  let timer = 0
  button.hidden = false
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(address)
    } catch {
      // Kopiranje nije dozvoljeno: adresa se označi, pa posetilac može sam da je kopira.
      getSelection().selectAllChildren(link)
      return
    }
    button.textContent = copied
    clearTimeout(timer)
    timer = setTimeout(() => (button.textContent = label), 2000)
  })
})()
