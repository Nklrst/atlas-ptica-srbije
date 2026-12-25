import React, { useEffect, useState } from 'react'
import { ChevronRight, MapPinned } from 'lucide-react'
import { seasons, seasonMonths } from './catalog.mjs'

type Row = { key: string; name: string; description?: string; value: string }
type Summary = {
  header: string
  text: string
  sub: string
  rows: Row[]
  totals: number[]
  second?: number[] | null
  source?: string
  layer: number
  selected?: string
  order?: string
}

export function MapReadout({ b, frame }) {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [expanded, expand] = useState(false)
  function send(action) {
    frame.current?.contentWindow?.postMessage({ id: b.id, ...action }, '*')
  }
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (
        !frame.current ||
        e.source !== frame.current.contentWindow ||
        e.data?.type !== 'ptice:nalazi' ||
        e.data.id !== b.id
      )
        return
      setSummary(e.data)
    }
    window.addEventListener('message', receive)
    send({ type: 'ptice:ready' })
    return () => window.removeEventListener('message', receive)
  }, [b.id, frame])
  useEffect(() => expand(false), [summary?.layer])
  const list = summary?.rows || []
  const selected = list.find((r) => r.key === summary?.selected)
  const top = selected ? [selected, ...list.filter((r) => r.key !== selected.key)] : list
  const totals = summary?.totals || Object.keys(seasons).map((k) => b.seasons[k] || 0)
  const hidden = !!b.kalendar?.zasticeno
  const merged = !!b.kalendar?.spojeno
  const focus = (action) => {
    send(action)
    if (window.innerWidth <= 900) frame.current?.scrollIntoView({ block: 'center' })
  }
  return (
    <section className="map-data" aria-label="Podaci sa mape">
      <div className="map-data-head">
        <h3>
          <MapPinned size={19} />
          Prijave po sezonama
        </h3>
        <span>{summary?.source || 'GBIF'} · 2000–2025</span>
      </div>
      {b.kalendar?.zasticeno && (
        <p className="protected">
          <b>Skriveno radi zaštite.</b> eBird za Srbiju ne deli prijave ove osetljive vrste. Vrsta je
          zabeležena u Srbiji, ali ne pokazujemo gde.
        </p>
      )}
      {merged && (
        <p className="protected">
          <b>Spojeno sa srodnom vrstom.</b> {b.kalendar.obuhvat}
        </p>
      )}
      <div className="season-numbers">
        {Object.entries(seasons).map(([k, name], i) => {
          const [range, n] = seasonMonths[k]
          return (
            <button
              key={i}
              aria-pressed={summary?.layer === i}
              onClick={() => focus({ type: 'ptice:layer', layer: i })}
            >
              <span>{name}</span>
              <small>{range}</small>
              <strong>{hidden || merged ? '–' : totals[i].toLocaleString('sr-Latn-RS')}</strong>
              <small>
                {hidden
                  ? 'nije objavljeno'
                  : merged
                    ? 'nije razdvojeno'
                    : '≈ ' + Math.round(totals[i] / n).toLocaleString('sr-Latn-RS') + ' mesečno'}
              </small>
              {summary?.second && !hidden && (
                <small className="inat">
                  iNaturalist {summary.second[i].toLocaleString('sr-Latn-RS')}
                </small>
              )}
            </button>
          )
        })}
      </div>
      <p className="note">
        Sezone traju dva do četiri meseca. Za poređenje sezona koristite prosek po mesecu.
        {summary?.second && ' Veliki broj i prosek su iz eBird-a. iNaturalist je naveden posebno.'}
      </p>
      {b.inat_bez_mesta && (
        <p className="note">{'iNaturalist prijave sa zamagljenim ili nepreciznim mestom: ' + b.inat_bez_mesta + '. Ne računamo ih, pa ovo ne znači da ptica nije prijavljena.'}</p>
      )}
      {summary && (
        <>
          <div className="map-current" aria-live="polite">
            <span>{summary.header}</span>
            <b>{summary.text}</b>
          </div>
          <p className="note">{summary.sub}</p>
          {summary.order && <p className="note">{summary.order}</p>}
          {top.length > 0 && (
            <div className={'map-list ' + (expanded ? 'expanded' : '')}>
              {(expanded ? top : top.slice(0, 4)).map((r) => (
                <button
                  className="map-entry"
                  key={r.key}
                  aria-pressed={r.key === summary.selected}
                  onClick={() => focus({ type: 'ptice:select', key: r.key })}
                >
                  <span>{r.name}</span>
                  <span>{r.value}</span>
                  <ChevronRight size={16} />
                  {r.description && <small>{r.description}</small>}
                </button>
              ))}
            </div>
          )}
          {list.length > 4 && (
            <button className="map-more" onClick={() => expand(!expanded)} aria-expanded={expanded}>
              {expanded ? 'Prikaži manje' : 'Svi nalazi na mapi (' + list.length + ')'}
            </button>
          )}
        </>
      )}
    </section>
  )
}
