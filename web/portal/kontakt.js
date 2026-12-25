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

  const asked = english
    ? ['Page:', 'What it says:', 'Where you found the correct information:']
    : ['Strana:', 'Šta piše:', 'Gde ste našli tačan podatak:']

  // Stranu i naziv šalje meni.js uz „Prijavite grešku“. Inače gledamo odakle je posetilac došao.
  const sent = new URLSearchParams(location.search)
  let page = /^[\w-]{1,40}(#PS-\d{4})?$/.test(sent.get('strana') ?? '') ? sent.get('strana') : ''
  const name = page ? (sent.get('naziv') ?? '').slice(0, 60) : ''
  if (!page && document.referrer.startsWith(location.origin + '/')) {
    page = decodeURIComponent(new URL(document.referrer).pathname.slice(1)).replace(/\.html$/, '')
    if (/^(en-)?kontakt$/.test(page)) page = ''
  }
  const fill = () => {
    const topic = location.hash.slice(1)
    const subject = Object.hasOwn(subjects, topic) ? subjects[topic] : ''
    const text = [subject, subject && (name || page)].filter(Boolean).join(': ')
    const query = []
    if (text) query.push('subject=' + encodeURIComponent(text))
    if (topic === 'greska' && page) query.push('body=' + encodeURIComponent([asked[0] + ' ' + location.origin + '/' + page, asked[1], asked[2], ''].join('\r\n')))
    link.href = 'mailto:' + address + (query.length ? '?' + query.join('&') : '')
  }
  fill()
  addEventListener('hashchange', fill)

  const label = button.textContent
  const [copied, selected] = english
    ? ['Copied', 'Copying was blocked. The address is selected, copy it yourself']
    : ['Kopirano', 'Kopiranje nije uspelo. Adresa je označena, kopirajte je sami']
  let timer = 0
  button.hidden = false
  button.addEventListener('click', async () => {
    let message = copied
    try {
      await navigator.clipboard.writeText(address)
    } catch {
      // Kopiranje nije dozvoljeno: adresa se označi, pa posetilac može sam da je kopira.
      getSelection().selectAllChildren(link)
      message = selected
    }
    button.textContent = message
    clearTimeout(timer)
    timer = setTimeout(() => (button.textContent = label), message === copied ? 2000 : 10000)
  })
})()
