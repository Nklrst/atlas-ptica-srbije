'use strict'
// Prelazak na drugi jezik zadržava izabranu vrstu, filtere i mesto na strani.
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[data-jezik]')
  if (a) a.href = a.getAttribute('href').split(/[?#]/)[0] + location.search + location.hash
}, true)
