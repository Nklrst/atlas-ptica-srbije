import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Pause, Play } from 'lucide-react'

// Samo jedan snimak svira u isto vreme, i kada je uporedo otvoreno više ptica.
let playing: HTMLAudioElement | null = null

const time = (s) => '0:' + String(Math.floor(s)).padStart(2, '0')

export function SoundCredit({ z }) {
  return (
    <>
      <a className="source-link" href={z.izvor} target="_blank" rel="noreferrer" translate="no">
        {z.autor}
      </a>
      {' · ' + z.drzava + ' · ' + z.arhiv + ' · '}
      <a className="source-link" href={z.uslovi} target="_blank" rel="noreferrer">
        {z.licenca}
      </a>
      {z.spektrogram ? ' · isečak, ujednačena glasnoća' : ' · ceo snimak, bez izmena'}
    </>
  )
}

function Player({ b, z }) {
  const audio = useRef<HTMLAudioElement>(null)
  const head = useRef<HTMLSpanElement>(null)
  const [on, setOn] = useState(false)
  const [now, setNow] = useState(0)
  const [failed, setFailed] = useState(false)
  const total = Number(z.trajanje_s)
  const glas = z.glas && z.glas[0].toUpperCase() + z.glas.slice(1)
  const name = b.naziv_sr + (glas ? ' · ' + glas : '')

  useEffect(() => {
    if (!on) return
    let id = 0
    const draw = () => {
      const a = audio.current
      if (a && head.current) head.current.style.left = (100 * a.currentTime) / total + '%'
      id = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(id)
  }, [on, total])

  function toggle() {
    const a = audio.current
    if (!a) return
    if (!a.paused) return a.pause()
    if (playing && playing !== a) playing.pause()
    playing = a
    setFailed(false)
    // Prekid zbog brzog drugog klika nije greška snimka.
    a.play().catch((e) => e.name !== 'AbortError' && setFailed(true))
  }

  function seek(value) {
    const a = audio.current
    if (!a) return
    a.currentTime = value
    setNow(value)
    if (head.current) head.current.style.left = (100 * value) / total + '%'
  }

  return (
    <div className="sound-item">
      {glas && <h3>{glas}</h3>}
      <div className={on ? 'sound-player on' : 'sound-player'}>
        <button
          className="sound-play"
          onClick={toggle}
          aria-label={(on ? 'Zaustavi' : 'Pusti') + ' snimak · ' + name}
        >
          {on ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <div className="sound-wave">
          {z.spektrogram ? (
            <img src={z.spektrogram} alt="" loading="lazy" draggable={false} />
          ) : (
            <span className="sound-line" />
          )}
          <span className="sound-head" ref={head} />
          <input
            type="range"
            min={0}
            max={total}
            step={0.1}
            value={now}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label={'Položaj u snimku · ' + name}
            aria-valuetext={time(now) + ' od ' + time(total)}
          />
        </div>
        <span className="sound-time" aria-hidden>
          {time(now)} / {time(total)}
        </span>
        <audio
          ref={audio}
          src={z.putanja}
          preload="none"
          onPlay={() => setOn(true)}
          onPause={() => setOn(false)}
          onEnded={() => seek(0)}
          onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
          onError={() => setFailed(true)}
        />
      </div>
      {failed && (
        <p className="note" role="alert">
          Snimak nije mogao da se učita. Probaj ponovo ili otvori izvor.
        </p>
      )}
      <p className="note sound-credit">
        <SoundCredit z={z} />
      </p>
      {z.napomena && <p className="note">{z.napomena}</p>}
    </div>
  )
}

// Samo dugme, za tabelu poređenja. Ceo snimak sa slikom i autorom je na profilu.
export function Listen({ b }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [on, setOn] = useState(false)
  function toggle() {
    const a = audio.current
    if (!a) return
    if (!a.paused) return a.pause()
    if (playing && playing !== a) playing.pause()
    playing = a
    a.play().catch(() => setOn(false))
  }
  // Zatvaranje tabele prekida snimak.
  useEffect(() => () => audio.current?.pause(), [])
  return (
    <span className="listen">
      <button onClick={toggle} aria-label={(on ? 'Zaustavi' : 'Pusti') + ' snimak · ' + b.naziv_sr}>
        {on ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
        {on ? 'Zaustavi snimak' : 'Pusti snimak'}
      </button>
      <audio
        ref={audio}
        src={b.zvuci[0].putanja}
        preload="none"
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
      />
    </span>
  )
}

export function Sound({ b }) {
  const more = (
    <a
      className="source-link"
      href={'https://xeno-canto.org/explore?query=' + encodeURIComponent(b.naziv_lat)}
      target="_blank"
      rel="noreferrer"
    >
      {b.zvuci ? 'Više snimaka na Xeno-canto' : 'Potraži zvučne snimke na Xeno-canto'}
      <ArrowUpRight size={15} />
    </a>
  )
  if (!b.zvuci)
    return (
      <section className="sound" aria-label="Oglašavanje">
        <h2>Oglašavanje</h2>
        <p className="note">Za ovu vrstu nismo našli potvrđen snimak sa slobodnom licencom. {more}</p>
      </section>
    )
  return (
    <section className="sound" aria-label="Oglašavanje">
      <h2>Oglašavanje</h2>
      {b.zvuci.map((z) => (
        <Player key={z.putanja} b={b} z={z} />
      ))}
      {b.skriveno?.zvuk && <p className="note">{b.skriveno.zvuk}</p>}
      <p className="note">
        Slika prikazuje visinu glasa kroz vreme: što je svetla linija viša, ton je viši. {more}
      </p>
      <p className="note">
        {b.zvuci.some((z) => !z.napomena) &&
          'Vrstu je odredila zajednica posmatrača, a potvrdio računar programom BirdNET. '}
        Vrsta ima i glasove koji se ovde ne čuju.
      </p>
      <p className="note">Ne puštaj snimke pticama u prirodi, naročito u vreme gnežđenja. To ih uznemirava.</p>
    </section>
  )
}
