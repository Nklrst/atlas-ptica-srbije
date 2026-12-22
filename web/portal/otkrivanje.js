'use strict'
// Trake i polja se popune kada stignu na ekran. Bez podrške ili uz smanjeno kretanje odmah su pune.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const seen = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.remove('wait'); seen.unobserve(e.target) }
  }, { threshold: 0.2 })
  for (const n of document.querySelectorAll('.hbars, .strip, .flow, .chain, .godina')) { n.classList.add('wait'); seen.observe(n) }
}
