import React from 'react'
import { months, monthNames } from './catalog.mjs'

// Udeo vrste među prijavama svakog meseca. Osam polja je njen najjači mesec.
// Isti račun je u year_fields u alati/pages.py.
const documented = ['Crvena knjiga', 'Dodatni nalaz']

export function YearFields({ b, data }) {
  const base = React.useMemo(
    () =>
      months.map((k) =>
        data.birds.reduce((n, x) => n + ((documented.includes(x.osnova) && x.kalendar?.[k]) || 0), 0),
      ),
    [data],
  )
  const values = months.map((k) => b.kalendar?.[k] || 0)
  // Ispod 20 prijava jedan nalaz bi izgledao kao pun mesec.
  if (values.reduce((n, x) => n + x, 0) < 20 || base.includes(0)) return null
  const share = values.map((n, i) => n / base[i])
  const top = share.indexOf(Math.max(...share))
  const height = values.map((n, i) => (n ? Math.max(1, Math.round((share[i] / share[top]) * 8)) : 0))
  const rate = share[top] * 1000
  return (
    <>
      <div className="year-fields" aria-hidden>
        {height.map((h, m) => (
          <div key={m} className={m === top ? 'top' : undefined}>
            {Array.from({ length: 8 }, (_, i) => (
              <i
                key={i}
                className={i < h ? 'full' : !h && !i ? 'none' : undefined}
                style={{ animationDelay: m * 60 + i * 40 + 'ms' }}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="note">
        {'Najviši stubac: ' +
          monthNames[top] +
          ', ' +
          (rate < 0.1
            ? 'manje od 0,1'
            : rate.toLocaleString('sr-Latn', { maximumFractionDigits: 1, useGrouping: false })) +
          ' od 1.000 prijava svih vrsta u tom mesecu. Ostali meseci su prikazani u odnosu na njega.' +
          (height.includes(0)
            ? ' Prazan okvir je mesec bez ijedne prijave, što ne dokazuje da ptice nema.'
            : '')}
      </p>
    </>
  )
}
