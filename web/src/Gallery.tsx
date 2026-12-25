import React, { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Image, Maximize2, ZoomIn, ZoomOut } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog'

// Velika datoteka sa iNaturalista stoji uz umanjenu, pod istom adresom.
const original = (pic) => pic.url.replace('/large.', '/original.')

export function PhotoCredit({ pic }) {
  return (
    <>
      {pic.izgled && (
        <>
          <b>{pic.izgled}</b>
          {' · '}
        </>
      )}
      <a className="source-link" href={pic.izvor} target="_blank" rel="noreferrer">
        {pic.autor
          .replace('(c)', '©')
          .replace(', some rights reserved', '')}
      </a>
      {pic.drzava && ' · ' + pic.drzava}
      {pic.napomena && ' · ' + pic.napomena}
      {' · '}
      <a className="source-link" href={pic.uslovi} target="_blank" rel="noreferrer">
        {pic.licenca}
      </a>
      {' · prilagođeno za veb'}
    </>
  )
}

// Bez posebne minijature koristi samo fotografije koje je čitalac već otvorio.
function Preview({ photo, index, active, select }) {
  const [seen, setSeen] = useState(false)
  const [failed, setFailed] = useState(false)
  React.useEffect(() => {
    if (active) setSeen(true)
  }, [active])
  const small = !failed && photo.minijatura !== photo.putanja && photo.minijatura
  const src = small || ((active || seen) && photo.putanja)
  return (
    <button
      aria-label={'Prikaži fotografiju ' + (index + 1)}
      aria-pressed={active}
      onClick={() => select(index)}
    >
      {src ? (
        <img loading="lazy" src={src} alt="" onError={() => setFailed(true)} />
      ) : (
        <>
          <Image size={16} />
          {index + 1}
        </>
      )}
    </button>
  )
}

export function Gallery({ photos, name }) {
  const [index, setIndex] = useState(0)
  const [zoom, setZoom] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const swiped = useRef(false)
  const touch = useRef<{ id: number; x: number; y: number } | null>(null)
  const current = photos[index]
  const count = photos.length
  const position = index + 1 + ' / ' + count
  const alt = count > 1 ? name + ' · fotografija ' + (index + 1) + ' od ' + count : name

  function select(next) {
    setZoom(false)
    setIndex((next + count) % count)
  }

  React.useLayoutEffect(() => {
    const row = strip.current
    if (!row) return
    const thumb = row.children[index] as HTMLButtonElement
    row.scrollLeft = thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2
    if (row.contains(document.activeElement)) thumb.focus({ preventScroll: true })
  }, [index])

  React.useLayoutEffect(() => {
    const area = viewport.current
    if (!area) return
    area.scrollLeft = (area.scrollWidth - area.clientWidth) / 2
    area.scrollTop = (area.scrollHeight - area.clientHeight) / 2
  }, [zoom, index])

  function keys(e: React.KeyboardEvent) {
    if (zoom && e.shiftKey && viewport.current && e.key.startsWith('Arrow')) {
      e.preventDefault()
      e.stopPropagation()
      viewport.current.scrollBy(
        e.key === 'ArrowLeft' ? -60 : e.key === 'ArrowRight' ? 60 : 0,
        e.key === 'ArrowUp' ? -60 : e.key === 'ArrowDown' ? 60 : 0,
      )
      return
    }
    if (count < 2 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: count - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    e.stopPropagation()
    select(next)
  }

  const swipe =
    count > 1 && !zoom
      ? {
          onPointerDown(e: React.PointerEvent) {
            swiped.current = false
            touch.current =
              e.pointerType === 'touch' && e.isPrimary
                ? { id: e.pointerId, x: e.clientX, y: e.clientY }
                : null
          },
          onPointerCancel() {
            touch.current = null
          },
          onPointerUp(e: React.PointerEvent) {
            const start = touch.current
            touch.current = null
            if (!start || start.id !== e.pointerId) return
            const dx = e.clientX - start.x
            if (Math.abs(dx) >= 42 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - start.y)) {
              swiped.current = true
              select(index + (dx < 0 ? 1 : -1))
            }
          },
        }
      : {}

  function skipAfterSwipe(e: React.MouseEvent) {
    if (swiped.current && e.detail > 0) e.preventDefault()
  }

  const arrows = (children) =>
    count > 1 && (
      <div className="gallery-nav">
        <button
          className="photo-step"
          aria-label="Prethodna fotografija"
          onClick={() => select(index - 1)}
        >
          <ChevronLeft />
        </button>
        {children}
        <button
          className="photo-step"
          aria-label="Sledeća fotografija"
          onClick={() => select(index + 1)}
        >
          <ChevronRight />
        </button>
      </div>
    )
  if (!current) return null
  return (
    <figure className="gallery" aria-label={'Fotografije · ' + name} onKeyDown={keys}>
      <Dialog onOpenChange={() => setZoom(false)}>
        <DialogTrigger
          aria-label={'Uvećaj fotografiju · ' + alt}
          className="zoom-img"
          onClick={skipAfterSwipe}
          {...swipe}
        >
          <img key={current.putanja} src={current.putanja} alt={alt} draggable={false} />
          <span>
            <Maximize2 size={18} />
          </span>
        </DialogTrigger>
        <DialogContent className="lightbox" onKeyDown={keys}>
          <DialogTitle>{name}</DialogTitle>
          <div className="photo-frame">
            <div ref={viewport} className="photo-window">
              <button
                className="photo-zoom"
                aria-label={zoom ? 'Smanji fotografiju' : 'Uvećaj još dva puta'}
                aria-pressed={zoom}
                title={
                  zoom ? 'Pomeri sliku dodirom ili uz Shift i strelice' : 'Uvećaj još dva puta'
                }
                onClick={(e) => {
                  skipAfterSwipe(e)
                  if (!e.defaultPrevented) setZoom(!zoom)
                }}
                {...swipe}
              >
                <img key={current.putanja} src={current.putanja} alt={alt} draggable={false} />
                <span>{zoom ? <ZoomOut /> : <ZoomIn />}</span>
              </button>
            </div>
          </div>
          {arrows(<span>{position}</span>)}
          <DialogDescription aria-live="polite" aria-atomic="true">
            <span className="sr-only">{alt} · </span>
            <PhotoCredit pic={current} />
            {' · '}
            <a className="source-link" href={original(current)} target="_blank" rel="noreferrer">
              Puna veličina ↗
            </a>
          </DialogDescription>
        </DialogContent>
      </Dialog>
      {arrows(
        <div ref={strip} className="photo-strip">
          {photos.map((photo, i) => (
            <Preview
              key={photo.putanja}
              photo={photo}
              index={i}
              active={index === i}
              select={select}
            />
          ))}
        </div>,
      )}
      <figcaption aria-live="polite" aria-atomic="true">
        {count > 1 && <b>{position} · </b>}
        <PhotoCredit pic={current} />
      </figcaption>
    </figure>
  )
}
