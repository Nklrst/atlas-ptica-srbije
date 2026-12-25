import React from 'react'
import { months, monthNames } from './catalog.mjs'

// Udeo vrste među prijavama svakog meseca. Osam polja je njen najjači mesec.
// Isti račun je u year_fields u alati/pages.py.
const documented = ['Crvena knjiga', 'Dodatni nalaz']

const totals = (data) =>
  months.map((k) =>
    data.birds.reduce((n, x) => n + ((documented.includes(x.osnova) && x.kalendar?.[k]) || 0), 0),
  )

// „od marta do avgusta“ traži genitiv.
const genitive =
  'januara februara marta aprila maja juna jula avgusta septembra oktobra novembra decembra'.split(' ')
/* Glavni deo godine: meseci u kojima je udeo bar petina najjačeg meseca. Piše se samo kad je to jedan
   neprekidan niz i kad ima bar 50 prijava, jer se inače ne vidi obrazac nego slučaj. */
export function usualMonths(b, data) {
  if (b.kalendar?.zasticeno || b.kalendar?.spojeno) return ''
  const values = months.map((k) => b.kalendar?.[k] || 0)
  const base = totals(data)
  if (values.reduce((n, x) => n + x, 0) < 50 || base.includes(0)) return ''
  const share = values.map((n, i) => n / base[i])
  const on = share.map((x) => x >= Math.max(...share) / 5)
  const starts = on.map((x, i) => (x && !on[(i + 11) % 12] ? i : -1)).filter((i) => i >= 0)
  const length = on.filter(Boolean).length
  if (length >= 10 && !values.includes(0)) return 'U Srbiji je prijavljuju tokom cele godine.'
  if (starts.length !== 1 || length < 2) return ''
  return `U Srbiji je najviše prijavljuju od ${genitive[starts[0]]} do ${genitive[(starts[0] + length - 1) % 12]}.`
}

export function YearFields({ b, data }) {
  const base = React.useMemo(() => totals(data), [data])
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
            <span>{months[m]}</span>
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
          ' Prazni kvadrati iznad stupca samo pokazuju dokle bi mogao da ide.' +
          (values.some((n, i) => n && Math.round((share[i] / share[top]) * 8) === 0)
            ? ' I mesec sa samo nekoliko prijava dobija jedan pun kvadrat.'
            : '') +
          (height.includes(0)
            ? ' Mesec bez ijedne prijave ima samo okvir na dnu, što ne dokazuje da ptice nema.'
            : '') +
          ' Udeo raste i kad druge vrste odu na seobu ili kad su liste posmatrača kraće.'}
      </p>
    </>
  )
}
