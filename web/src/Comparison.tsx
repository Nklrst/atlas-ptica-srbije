import React, { useState } from 'react'
import { Columns2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog'
import { cap, explain, skExplain } from './catalog.mjs'
import { Listen } from './Sound'
import { WeightFields, weightNote } from './Weight'

export function Thumbnail({ b }) {
  return (
    <img
      loading="lazy"
      width="500"
      height="330"
      alt=""
      src={'minijature/' + b.id + '.webp'}
      onError={(e) => {
        const cover = b.galerija[0]?.putanja
        if (cover && e.currentTarget.getAttribute('src') !== cover) e.currentTarget.src = cover
      }}
    />
  )
}

export function Status({ b }) {
  return (
    <span className="bird-status">
      {!b.documented && <strong>Za proveru · </strong>}
      {b.status || 'Status nije poznat'}
    </span>
  )
}

function trait(b, key) {
  const t = b.traits[key]
  if (!t?.vrednost) return ''
  return [t.prikaz || cap(t.vrednost), t.prikaz ? '' : t.jedinica, t.napomena?.includes('interpolacijom') && '(procena)']
    .filter(Boolean)
    .join(' ')
}

export function Comparison({ birds, label }) {
  const [differences, setDifferences] = useState(false)
  const fields = [
    ...(birds.some((b) => b.izgled) ? [['Izgled', birds.map((b) => b.izgled?.opis || '')]] : []),
    ...(birds.some((b) => b.glas || b.zvuci)
      ? [['Glas', birds.map((b) => b.glas?.opis || (b.zvuci ? ' ' : ''))]]
      : []),
    ...(birds.some((b) => b.traits.masa)
      ? [['Masa', birds.map((b) => trait(b, 'masa'))]]
      : []),
    ['Porodica', birds.map((b) => b.porodica)],
    ['Status', birds.map((b) => b.status)],
    ['Gnežđenje · Kritički spisak 2015', birds.map((b) => skExplain(b).breed.join('; '))],
    ['Gnezdeća populacija · Crvena knjiga 2018', birds.map((b) => explain(b.g_ck))],
    [
      'Meseci sa prijavama',
      birds.map((b) =>
        b.kalendar?.zasticeno
          ? 'Skriveno radi zaštite'
          : b.kalendar?.spojeno
            ? 'Spojeno sa srodnom vrstom'
            : b.facets.mesec.join(', ') || 'Bez prijava u izboru',
      ),
    ],
    ...[
      'krilo',
      'kljun',
      'rep',
      'staniste_srbija',
      'sredine',
      'ishrana',
      'ponasanje',
      'kretanje',
      'gnezdo',
      'podloga',
    ].map((key) => [
      birds.find((b) => b.traits[key])?.traits[key].naziv,
      birds.map((b) => trait(b, key)),
    ]),
  ] as [string, string[]][]
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button disabled={birds.length < 2}>
          <Columns2 />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="comparison">
        <DialogTitle>Poređenje vrsta ({birds.length})</DialogTitle>
        <DialogDescription>
          Mere i osobine važe za ceo areal. Krilo je mereno od pregiba. Meseci bez prijava ne
          dokazuju odsustvo. Crta znači da nema podatka. Otvori profil za izvore i autore
          fotografija.
          {birds.length > 2 && (
            <span className="scroll-tip"> Pomeri tabelu bočno za ostale vrste.</span>
          )}
        </DialogDescription>
        <label>
          <input
            type="checkbox"
            checked={differences}
            onChange={(e) => setDifferences(e.target.checked)}
          />{' '}
          Samo različite vrednosti
        </label>
        <div className="compare-scroll" tabIndex={0} role="region" aria-label="Tabela poređenja">
          <table>
            <thead>
              <tr>
                {birds.map((b) => (
                  <th key={b.id} scope="col">
                    <a href={'#' + b.id} target="_blank" rel="noreferrer">
                      <Thumbnail b={b} />
                      {b.naziv_sr}
                    </a>
                    <i>{b.naziv_lat}</i>
                    {!b.documented && <strong>Za proveru</strong>}
                    {b.difference && <strong>Dve knjige različito ocenjuju gnežđenje</strong>}
                  </th>
                ))}
              </tr>
            </thead>
            {fields.map(([name, values]) => {
              if (!values.some(Boolean) || (differences && name !== 'Glas' && new Set(values).size === 1)) return null
              return (
                <tbody key={name}>
                  <tr>
                    <th scope="rowgroup" colSpan={birds.length}>
                      <span>{name}</span>
                      {name === 'Masa' && <small>{weightNote(birds)}</small>}
                    </th>
                  </tr>
                  <tr>
                    {values.map((value, i) => (
                      <td key={birds[i].id}>
                        {name === 'Masa' && <WeightFields b={birds[i]} birds={birds} />}
                        {value || '—'}
                        {name === 'Glas' && birds[i].glas && (
                          <a className="source-link compare-voice" href={birds[i].glas.clanak[1]} target="_blank" rel="noreferrer">
                            Wikipedia
                          </a>
                        )}
                        {name === 'Glas' && birds[i].zvuci && <Listen b={birds[i]} />}
                      </td>
                    ))}
                  </tr>
                </tbody>
              )
            })}
          </table>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function Selection({ birds, toggle, clear }) {
  return (
    <aside className="selection" aria-label="Izbor za poređenje">
      <div aria-live="polite">
        {birds.map((b) => (
          <button
            key={b.id}
            aria-label={'Ukloni iz poređenja — ' + b.naziv_sr}
            onClick={() => toggle(b.id)}
          >
            {b.naziv_sr} <X size={14} />
          </button>
        ))}
      </div>
      <Comparison
        birds={birds}
        label={birds.length === 1 ? 'Izaberi još jednu' : 'Uporedi (' + birds.length + '/4)'}
      />
      <button onClick={clear}>Poništi izbor</button>
    </aside>
  )
}
