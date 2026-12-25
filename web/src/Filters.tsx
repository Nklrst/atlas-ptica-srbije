import React, { useState, useEffect } from 'react'
import {
  Check,
  ChevronDown,
  SlidersHorizontal,
  Trees,
  Wheat,
  Feather,
  X,
  Search,
} from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetHeader,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { categories, clean, colourHits, colours, groups, query, shown, sizes } from './catalog.mjs'
import { Thumbnail } from './Comparison'

// Ova staništa postoje samo van Srbije, pa ne pomažu kod ptice viđene ovde.
const abroad = ['Bambus', 'Savane', 'Pustinje', 'Morske obale', 'Otvoreno more']
const optionName = (field, v) =>
  field === 'staniste' && v === 'Izmenjena staništa' ? 'Naselja, njive i drugo što je čovek izmenio' : v

function Tile({ bird, name, hint = '', count, pressed, onClick }) {
  return (
    <button className="tile" aria-pressed={pressed} disabled={!count && !pressed} onClick={onClick}>
      {bird && <Thumbnail b={bird} />}
      <span>
        {name}
        {hint && <small>{hint}</small>}
      </span>
      <b>{count}</b>
    </button>
  )
}
// Pitanja u panelu. Svaki drugi filter je izabran ranije i ćutke bi smanjivao brojeve.
const asked = ['velicina', 'boja', 'grupa', 'staniste', 'mesec']
export const withoutAnswers = (filters) =>
  Object.fromEntries(Object.entries(filters).filter(([k]) => !asked.includes(k)))
export function Identify({ rows, q, filters, options, update, show, clearSearch, reset }) {
  // Broj uz svaku sličicu važi uz ostale uslove, pa izbor nikad ne vodi u prazan spisak.
  const without = (key) => query(rows, q, { ...filters, [key]: [] }, 'prijave')
  const bySize = without('velicina')
  const byGroup = without('grupa')
  const chosen = filters.boja || []
  const byColour = without('boja')
  const found = query(rows, q, filters, 'prijave')
  const count = found.length
  const complete = found.filter((b) => colourHits(b, filters) === chosen.length).length
  const chips = chipsOf(filters)
  const others = chips.filter(([k]) => !asked.includes(k))
  return (
    <div className="identify">
      <div className="lead">
        <h2>Ne znaš koja je to ptica?</h2>
        <p>
          Odgovori na pitanja na koja možeš, ostala preskoči. Na vrhu spiska su ptice koje
          najbolje odgovaraju. Broj uz odgovor kaže koliko je takvih ptica.
        </p>
      </div>
      {q.trim() && (
        <p className="narrowed">
          <span>Brojevi su manji jer važi i pretraga:</span> <b translate="no">{q.trim()}</b>{' '}
          <button className="source-link" onClick={clearSearch}>
            Ukloni pretragu
          </button>
        </p>
      )}
      {others.length > 0 && (
        <p className="narrowed">
          <span>Brojevi su manji jer važe i drugi filteri:</span>{' '}
          {others.map(([k, v]) => (
            <b key={k + v}>{chipName(k, v)}</b>
          ))}{' '}
          <button
            className="source-link"
            onClick={() =>
              update(Object.fromEntries(Object.entries(filters).filter(([k]) => asked.includes(k))))
            }
          >
            Ukloni te filtere
          </button>
        </p>
      )}
      <fieldset>
        <legend>1. Kolika je?</legend>
        <p className="note">Ako se dvoumiš, označi dve susedne veličine.</p>
        <div className="tiles sizes">
          {sizes.map((s) => (
            <Tile
              key={s.name}
              bird={rows.find((b) => b.naziv_lat === s.cover)}
              name={s.name}
              hint={s.hint}
              count={bySize.filter((b) => b.facets.velicina.includes(s.name)).length}
              pressed={filters.velicina?.includes(s.name) || false}
              onClick={() => update(toggle(filters, 'velicina', s.name))}
            />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>2. Koje boje vidiš?</legend>
        <p className="note">
          Označi jednu ili dve koje najviše upadaju u oči, računajući i kljun i noge. Prve su ptice koje
          imaju sve izabrane boje, a ispod njih one koje imaju samo neku.
        </p>
        <div className="colours">
          {colours.map((c) => {
            const pressed = chosen.includes(c.name)
            const count = byColour.filter((b) => b.facets.boja.includes(c.name)).length
            return (
              <button
                key={c.name}
                className="colour"
                aria-pressed={pressed}
                disabled={!count && !pressed}
                onClick={() => update(toggle(filters, 'boja', c.name))}
              >
                <i aria-hidden style={{ background: c.hex }} />
                <span>{c.name}</span>
                <b>{count}</b>
              </button>
            )
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>3. Na koju najviše liči?</legend>
        <p className="note">
          Na slici je ptica iz te grupe koja najbolje odgovara tvojim odgovorima.
        </p>
        <div className="tiles">
          {groups.map((g) => {
            const found = byGroup.filter((b) => b.group === g)
            const pressed = filters.grupa?.includes(g.name) || false
            if (!found.length && !pressed) return null
            return (
              <Tile
                key={String(g.key)}
                bird={found[0]}
                name={String(g.name)}
                count={found.length}
                pressed={pressed}
                onClick={() => update(toggle(filters, 'grupa', g.name))}
              />
            )
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>4. Gde i kada?</legend>
        <div className="where">
          {['staniste', 'mesec'].map((k) => (
            <label key={k}>
              {k === 'staniste' ? 'Stanište, bilo gde u svetu' : 'Mesec kad je viđena'}
              <select
                value={filters[k]?.length === 1 ? filters[k][0] : ''}
                onChange={(e) => update({ ...filters, [k]: e.target.value ? [e.target.value] : [] })}
              >
                <option value="">
                  {filters[k]?.length > 1 ? 'Više izabranih' : 'Bez ograničenja'}
                </option>
                {options[k]
                  .filter((v) => k !== 'staniste' || !abroad.includes(v))
                  .map((v) => (
                    <option key={v} value={v}>{optionName(k, v)}</option>
                  ))}
              </select>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="outcome">
        <Button disabled={!count} onClick={show}>
          Prikaži ptice ({count})
        </Button>
        {(chips.length > 0 || q.trim()) && (
          <>
            <button className="source-link" onClick={reset}>
              Počni ispočetka
            </button>
            {count > 0 && chosen.length > 1 && (
              <p>{complete ? `Sve izabrane boje ima: ${complete}` : 'Nijedna nema sve izabrane boje.'}</p>
            )}
            {count > 0 && (
              <p>
                <span>Prve na spisku:</span>{' '}
                {found.slice(0, 3).map((b) => (
                  <b key={b.id}>{b.naziv_sr}</b>
                ))}
              </p>
            )}
          </>
        )}
      </div>
      <details className="note">
        <summary>Kako biramo ptice</summary>
        <p>
          Veličinu računamo iz prosečne mase i dužine krila, noge i kljuna. Ptica na granici je u obe
          grupe. Boje važe za bilo koji pol i uzrast. Opise nije pregledao
          ornitolog. Stanište opisuje gde vrsta živi u celom svetu, ne samo kod nas. Mesec znači da postoji
          bar jedna prijava od 2000, a ne da je ptica tada česta. Ako izabereš više boja, prve su
          ptice koje ih imaju najviše, a zatim one sa najviše prijava. Kad izabereš mesec, to su prijave baš iz
          tog meseca. Osetljive vrste su na kraju i ostaju u svakom mesecu,
          jer eBird skriva njihove prijave.
        </p>
      </details>
    </div>
  )
}

const quick = { staniste: Trees, ishrana: Wheat, status: Feather }
function toggle(filters, key, v) {
  const list = filters[key] || []
  return { ...filters, [key]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] }
}
function Options({ field, values, filters, update }) {
  const [term, setTerm] = useState('')
  const visible = values.filter((v) => clean(shown(optionName(field, v))).includes(clean(term)))
  return (
    <>
      {values.length > 10 && (
        <Input
          className="option-query"
          aria-label={'Pretraži filter ' + categories[field]}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Pronađi u listi…"
        />
      )}
      <div className="options">
        {visible.map((v) => (
          <label key={v}>
            <Checkbox
              checked={filters[field]?.includes(v) || false}
              onCheckedChange={() => update(toggle(filters, field, v))}
            />
            {optionName(field, v)}
          </label>
        ))}
        {!visible.length && <p>Nema poklapanja.</p>}
      </div>
    </>
  )
}
const chipName = (k, v) =>
  k === 'min' ? 'Od ' + v + ' g' : k === 'max' ? 'Do ' + v + ' g' : optionName(k, v)
const chipsOf = (filters) =>
  Object.entries(filters).flatMap(([k, v]: [string, any]) =>
    Array.isArray(v) ? v.map((x) => [k, x]) : v ? [[k, v]] : [],
  )
export function Chips({ filters, update }) {
  const chips = chipsOf(filters)
  if (!chips.length) return null
  return (
    <div className="chips">
      {chips.map(([k, v]) => (
        <button
          key={k + v}
          onClick={() =>
            update(Array.isArray(filters[k]) ? toggle(filters, k, v) : { ...filters, [k]: '' })
          }
        >
          {chipName(k, v)}
          <X size={15} />
        </button>
      ))}
      <button onClick={() => update({})}>Ukloni filtere</button>
    </div>
  )
}
export function Filters({ filters, update, options, rows, search, change }) {
  const [open, setOpen] = useState(false)
  const compact = window.matchMedia('(max-width:650px)')
  const [short, setShort] = useState(compact.matches)
  useEffect(() => {
    const updateWidth = (e) => setShort(e.matches)
    compact.addEventListener('change', updateWidth)
    return () => compact.removeEventListener('change', updateWidth)
  }, [])
  const [draft, setDraft] = useState<any>({})
  const chips = chipsOf(filters)
  const invalid = draft.min && draft.max && Number(draft.min) > Number(draft.max)
  const count = open ? query(rows, search, draft).length : 0
  return (
    <>
      <div className="toolbar">
        <div className="find">
          <Search aria-hidden size={20} />
          <Input
            type="text"
            inputMode="search"
            placeholder={short ? 'Pretraži ptice…' : 'Srpski, ћирилица ili naučni naziv…'}
            aria-label="Pretraži ptice"
            value={search}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') change('')
            }}
          />
          {search && (
            <button aria-label="Obriši pretragu" onClick={() => change('')}>
              <X size={19} />
            </button>
          )}
        </div>
        {Object.entries(quick).map(([key, Icon]) => (
          <Popover key={key}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={'quick ' + (filters[key]?.length ? 'active' : '')}
              >
                <Icon />
                {key === 'status' ? 'Status' : categories[key]}
                {filters[key]?.length > 0 && ' (' + filters[key].length + ')'}
                <ChevronDown />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="pick">
              <Options field={key} values={options[key]} filters={filters} update={update} />
              {filters[key]?.length > 0 && (
                <Button variant="ghost" onClick={() => update({ ...filters, [key]: [] })}>
                  Ukloni izbor
                </Button>
              )}
            </PopoverContent>
          </Popover>
        ))}
        <Sheet
          open={open}
          onOpenChange={(next) => {
            if (next) setDraft({ ...filters })
            setOpen(next)
          }}
        >
          <SheetTrigger asChild>
            <Button className="more">
              <SlidersHorizontal />
              <span>Svi filteri</span>
              {chips.length > 0 && ' (' + chips.length + ')'}
            </Button>
          </SheetTrigger>
          <SheetContent className="filter-sheet">
            <SheetHeader>
              <SheetTitle>Svi filteri</SheetTitle>
              <SheetDescription>
                Osobine važe za ceo areal, to jest svuda gde vrsta živi. U jednoj grupi važi bilo koji
                izbor, između grupa svi uslovi. Kod boje su prve ptice koje imaju najviše izabranih.
              </SheetDescription>
            </SheetHeader>
            <div className="sheet-scroll">
              <Accordion type="multiple">
                {Object.keys(categories)
                  .filter(
                    (key) =>
                      options[key].length > 0 && (key !== 'evidence' || options[key].length > 1),
                  )
                  .map((key) => (
                    <AccordionItem key={key} value={key}>
                      <AccordionTrigger>
                        {categories[key]}
                        {draft[key]?.length > 0 && (
                          <span className="selcount">{draft[key].length}</span>
                        )}
                      </AccordionTrigger>
                      <AccordionContent>
                        {key === 'ponasanje' && (
                          <p className="note">
                            Izvor opisuje vrstu uopšte i ne kaže u koje doba godine. Siva čaplja je
                            upisana samo pod „Kolonije“, iako je uz vodu najčešće sama. Bez ovog
                            podatka, pa se nikad ne prikazuju: {rows.filter((b) => !b.facets.ponasanje.length).length}.
                          </p>
                        )}
                        {key === 'oblast' && (
                          <p className="note">
                            Srbija ima 30 oblasti: 29 okruga i Beograd. Pet okruga je na Kosovu i Metohiji.
                          </p>
                        )}
                        {key === 'status' && (
                          <p className="note">
                            Tačan opis statusa, sa godinom potvrde, piše na profilu vrste.
                          </p>
                        )}
                        <Options
                          field={key}
                          values={options[key]}
                          filters={draft}
                          update={setDraft}
                        />
                      </AccordionContent>
                    </AccordionItem>
                  ))}
              </Accordion>
              <fieldset>
                <legend>Prosečna masa (g)</legend>
                <div className="weights">
                  {['min', 'max'].map((k) => (
                    <label key={k}>
                      {k === 'min' ? 'Od' : 'Do'}
                      <Input
                        value={draft[k] || ''}
                        type="number"
                        step="any"
                        min="0"
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            [k]:
                              e.target.value === ''
                                ? ''
                                : String(Math.max(0, e.target.valueAsNumber)),
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
                {invalid && <p role="alert">Donja granica mora biti manja ili jednaka gornjoj.</p>}
              </fieldset>
            </div>
            <SheetFooter>
              <Button variant="outline" onClick={() => setDraft({})}>
                Poništi
              </Button>
              <Button
                disabled={Boolean(invalid)}
                onClick={() => {
                  update(draft)
                  setOpen(false)
                }}
              >
                <Check />
                Prikaži rezultate ({count})
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}
