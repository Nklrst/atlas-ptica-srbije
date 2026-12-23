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
import { categories, clean, colours, fits, groups, noColour, query, shown, sizes, undescribed } from './catalog.mjs'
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
// Boja se traži samo među opisanim vrstama, pa uz rezultat uvek piše koliko ih je ostalo po strani.
export function Undescribed({ rows, q, filters, update }) {
  const n = undescribed(rows, q, filters)
  if (!n) return null
  return (
    <p className="undescribed">
      <span>{`Boje su opisane samo za česte vrste. Ostale uslove ispunjava još vrsta bez tog opisa: ${n}.`}</span>{' '}
      <button className="source-link" onClick={() => update(toggle(filters, 'boja', noColour))}>
        Prikaži i njih
      </button>
    </p>
  )
}
export function Identify({ rows, q, filters, options, update, show }) {
  // Broj uz svaku sličicu važi uz ostale uslove, pa izbor nikad ne vodi u prazan spisak.
  const without = (key) => query(rows, q, { ...filters, [key]: [] }, 'prijave')
  const bySize = without('velicina')
  const byGroup = without('grupa')
  const chosen = (filters.boja || []).filter((v) => v !== noColour)
  const byColour = without('boja').filter((b) => fits(b, 'boja', chosen.length ? chosen : b.facets.boja))
  const count = query(rows, q, filters).length
  return (
    <div className="identify">
      <p>Izaberi samo ono u šta si siguran. Možeš da označiš i dve susedne veličine.</p>
      <fieldset>
        <legend>1. Kolika je?</legend>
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
          Označi jednu ili dve koje najviše upadaju u oči. Tražimo ptice koje imaju sve izabrane boje,
          računajući i kljun i noge.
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
        <Undescribed rows={rows} q={q} filters={filters} update={update} />
      </fieldset>
      <fieldset>
        <legend>3. Na koju najviše liči?</legend>
        <p className="note">
          Na slici je ptica iz te grupe sa najviše prijava, uz ostale uslove koje izabereš.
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
              {categories[k]}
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
      <Button disabled={!count} onClick={show}>
        Prikaži ptice ({count})
      </Button>
      <details className="note">
        <summary>Kako biramo ptice</summary>
        <p>
          Veličinu računamo iz prosečne mase i dužine krila, noge i kljuna. Ptica na granici je u obe
          grupe. Boje smo upisali samo za česte vrste, za bilo koji pol i uzrast. Opise nije pregledao
          ornitolog. Stanište opisuje gde vrsta živi u celom svetu, ne samo kod nas. Mesec znači da postoji
          bar jedna prijava od 2000, a ne da je ptica tada česta. Prve su ptice sa najviše prijava, a
          kad izabereš mesec, baš iz tog meseca. Osetljive vrste su na kraju i ostaju u svakom mesecu,
          jer eBird ne deli njihove prijave.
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
  const chips = Object.entries(filters).flatMap(([k, v]: [string, any]) =>
    Array.isArray(v) ? v.map((x) => [k, x]) : v ? [[k, v]] : [],
  )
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
                izbor, između grupa svi uslovi. Samo kod boje ptica mora da ima sve izabrane.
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
                        {key === 'boja' && (
                          <p className="note">
                            Boje su opisane samo za česte vrste. Da vidiš i ostale, označi „Bez opisa boja“.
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
      {chips.length > 0 && (
        <div className="chips">
          {chips.map(([k, v]) => (
            <button
              key={k + v}
              onClick={() =>
                update(Array.isArray(filters[k]) ? toggle(filters, k, v) : { ...filters, [k]: '' })
              }
            >
              {k === 'min' ? 'Od ' + v + ' g' : k === 'max' ? 'Do ' + v + ' g' : optionName(k, v)}
              <X size={15} />
            </button>
          ))}
          <button onClick={() => update({})}>Ukloni filtere</button>
        </div>
      )}
    </>
  )
}
