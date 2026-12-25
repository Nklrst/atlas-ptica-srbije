'use strict'
// Početna: mapa neznanja jednom prođe kroz godinu kada stigne na ekran i stane na tekućem mesecu.
{
  const box = document.getElementById('neznanje')
  const cells = [...box.querySelectorAll('rect')]
  const label = document.getElementById('neznanje-mesec')
  const again = document.getElementById('neznanje-pusti')
  const names = 'Januar Februar Mart April Maj Jun Jul Avgust Septembar Oktobar Novembar Decembar'.split(' ')
  const now = new Date().getMonth()
  const show = m => {
    for (const c of cells) c.setAttribute('class', 'k' + c.dataset.l[m])
    label.textContent = names[m]
  }
  let timer
  function play() {
    clearInterval(timer)
    again.hidden = true
    let step = 1
    show((now + 1) % 12)
    timer = setInterval(() => {
      step++
      show((now + step) % 12)
      if (step === 12) {
        clearInterval(timer)
        again.hidden = false
      }
    }, 900)
  }
  show(now)
  again.addEventListener('click', play)
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const seen = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { seen.disconnect(); play() }
    }, { threshold: 0.4 })
    seen.observe(box.querySelector('svg'))
  } else again.hidden = false
}
