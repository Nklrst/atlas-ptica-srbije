import { flushSync } from 'react-dom'

// Fotografija iz kartice preraste u fotografiju na profilu i nazad.
// Bez podrške u pregledaču, uz smanjeno kretanje ili kada slika nije na ekranu, strana se menja kao i do sada.
const photo = (id) =>
  document.querySelector<HTMLImageElement>('.gallery .zoom-img img') ||
  document.querySelector<HTMLImageElement>('#card-' + id + ' .cover img')

function visible(img) {
  if (!img) return false
  const box = img.getBoundingClientRect()
  return box.width > 0 && box.bottom > 0 && box.top < innerHeight
}

export function morph(id: string, apply: () => void, scroll: () => void) {
  const from = id ? photo(id) : null
  if (
    !document.startViewTransition ||
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !visible(from)
  ) {
    flushSync(apply)
    scroll()
    return
  }
  let to: HTMLImageElement | null = null
  from.style.setProperty('view-transition-name', 'ptica')
  const change = document.startViewTransition(async () => {
    from.style.removeProperty('view-transition-name')
    flushSync(apply)
    scroll()
    to = photo(id)
    if (!visible(to)) return
    // Nova slika kratko sačeka učitavanje, da se ne pojavi prazan okvir.
    await Promise.race([to.decode().catch(() => {}), new Promise((done) => setTimeout(done, 250))])
    to.style.setProperty('view-transition-name', 'ptica')
  })
  change.ready.catch(() => {})
  change.finished.finally(() => to?.style.removeProperty('view-transition-name'))
}
