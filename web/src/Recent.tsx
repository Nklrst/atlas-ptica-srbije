import React, { useEffect, useRef } from 'react'

// Do koje godine idu mape i kalendar. Tekst je u alati/period.py i postoji samo u javnom paketu.
export function Until({ data }) {
  if (!data.godina) return null
  return (
    <p className="note">
      {data.godina} <a className="source-link" href="o-podacima.html#godina">Zašto?</a>
    </p>
  )
}

// Najnovije prijave sa iNaturalista crta uzivo.js, isto kao na strani vrste (recent u alati/pages.py).
export function Recent({ b, data }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (box.current) (window as any).nedavnoVidjeno?.(box.current)
  }, [])
  if (b.nedavno === undefined) return null
  return (
    <section className="nedavno">
      <h2>Nedavno viđeno</h2>
      {b.nedavno ? (
        <>
          <p>
            {data.nedavno} <a className="source-link" href="o-podacima.html#godina">Zašto?</a>
          </p>
          <div ref={box} data-nedavno={b.nedavno} translate="no" />
          <p className="note">
            To su samo nalazi sa fotografijom ili zvukom koje su drugi potvrdili, pa malo prijava ne znači da je
            ptica retka. Ne brojimo prijave označene kao uginula ptica ili samo pero, trag ili jaje, ni one sa
            skrivenim mestom. Mesto je dato kao polje od oko 27 × 28 km. Podaci stižu pravo sa iNaturalista, koji
            pri tome vidi vašu IP adresu.
          </p>
        </>
      ) : (
        <p className="protected">
          <b>Skriveno radi zaštite.</b>{' '}
          <span>
            Najnovije prijave ove vrste ne prikazujemo, da ptice ne bi bile uznemiravane. To ne znači da je niko
            nije video.
          </span>{' '}
          <a href="podaci.html#osetljive">Zašto?</a>
        </p>
      )}
    </section>
  )
}
