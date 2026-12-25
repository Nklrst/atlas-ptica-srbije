'use strict'
// Svetla ili tamna tema. Učitava se u <head> bez defer, da strana ne bljesne u pogrešnoj boji.
// Dok posetilac ne izabere sam, tema prati uređaj. Izbor koji je isti kao na uređaju se ne pamti, pa ga sajt i dalje prati.
{
  const system = matchMedia('(prefers-color-scheme: dark)')
  const root = document.documentElement
  const saved = () => {
    try { return localStorage.getItem('tema') } catch { return null }
  }
  const apply = () => {
    const choice = saved()
    const next = /^(tamna|svetla)$/.test(choice) ? choice : system.matches ? 'tamna' : 'svetla'
    if (root.dataset.tema === next) return
    root.dataset.tema = next
    // Mape koje same crtaju boje slušaju ovaj događaj (mesta.js).
    document.dispatchEvent(new Event('tema'))
  }
  apply()
  system.addEventListener('change', apply)
  // Isti izbor važi u drugim karticama i u maloj mapi u profilu.
  addEventListener('storage', apply)
  document.addEventListener('DOMContentLoaded', () => {
    for (const b of document.querySelectorAll('.meni-tema')) {
      b.addEventListener('click', () => {
        const next = root.dataset.tema === 'tamna' ? 'svetla' : 'tamna'
        try {
          if ((next === 'tamna') === system.matches) localStorage.removeItem('tema')
          else localStorage.setItem('tema', next)
          apply()
        } catch {}
        // Bez dozvole za čuvanje izbor važi samo na ovoj strani.
        if (root.dataset.tema !== next) {
          root.dataset.tema = next
          document.dispatchEvent(new Event('tema'))
        }
      })
    }
  })
}
