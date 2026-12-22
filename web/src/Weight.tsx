import React, { useEffect, useRef } from 'react'

export const grams = (b) => Number(String(b.traits.masa?.vrednost ?? '').replace(',', '.')) || 0
const columns = (n) => Math.max(4, Math.ceil(Math.sqrt(n)))

// Jedno polje je 10 g, a poslednje je delimično. Sve ptice u poređenju imaju istu veličinu polja.
export function WeightFields({ b, birds }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const most = Math.max(...birds.map(grams)) / 10
  const own = grams(b) / 10
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !own) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const pen = canvas.getContext('2d')
    const ratio = window.devicePixelRatio || 1
    const width = 160
    const size = Math.min(14, width / columns(most))
    const height = Math.ceil(most / columns(most)) * size + 2
    canvas.width = width * ratio
    canvas.height = height * ratio
    canvas.style.height = height + 'px'
    const total = Math.ceil(own)
    const across = columns(own)
    let frame = 0
    let start = 0
    const draw = (t) => {
      pen.setTransform(ratio, 0, 0, ratio, 0, 0)
      pen.clearRect(0, 0, width, height)
      pen.fillStyle = grams(b) === most * 10 ? '#3f9f97' : '#d17f35'
      let moving = false
      for (let i = 0; i < total; i++) {
        const at = Math.min(1, Math.max(0, (t - (i / total) * 1100) / 380))
        if (at < 1) moving = true
        if (!at) continue
        const x = (i % across) * size
        const y = height - (Math.floor(i / across) + 1) * size - (1 - at) ** 2 * height
        pen.fillRect(x, y, size * 0.88 * Math.min(1, own - i), size * 0.88)
      }
      return moving
    }
    if (calm) {
      draw(1e6)
      return
    }
    const run = (now) => {
      start ||= now
      if (draw(now - start)) frame = requestAnimationFrame(run)
    }
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      seen.disconnect()
      frame = requestAnimationFrame(run)
    })
    seen.observe(canvas)
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [b.id, most, own])
  return own ? <canvas ref={ref} className="weight" aria-hidden /> : null
}

export function weightNote(birds) {
  const known = birds.filter(grams).sort((a, b) => grams(b) - grams(a))
  if (known.length < 2) return ''
  const [big, small] = [known[0], known[known.length - 1]]
  const times = grams(big) / grams(small)
  if (times < 1.1) return 'Jedno polje je 10 g. Mase su približno iste.'
  return (
    'Jedno polje je 10 g. Najteža: ' +
    big.naziv_sr +
    '. Najlakša: ' +
    small.naziv_sr +
    '. Najteža ima oko ' +
    times.toLocaleString('sr-Latn', { maximumFractionDigits: times < 10 ? 1 : 0, useGrouping: false }) +
    ' puta veću masu.'
  )
}
