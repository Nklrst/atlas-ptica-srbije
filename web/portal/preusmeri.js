'use strict'
// Stare adrese. Odeljci strane „Kako znamo“ sada su na dve strane, pa odredište zavisi i od dela iza #.
{
  const [, en, page] = /(en-)?([\w-]+?)(?:\.html)?$/.exec(location.pathname)
  const hash = location.hash
  const moved = { '#praznine': 'sta-ne-znamo.html#praznine', '#ponoviti': 'sta-ne-znamo.html#ponoviti', '#doprinesi': 'sta-ne-znamo.html#objavite' }
  const target = page === 'doprinesi' ? 'ucestvujte.html' + hash : moved[hash] || 'o-podacima.html' + hash
  location.replace((en || '') + target)
}
