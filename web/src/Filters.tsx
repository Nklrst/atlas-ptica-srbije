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
import { categories, clean, query, shown } from './catalog.mjs'

export function Identify({ filters, options, update }) {
  return (
    <div className="identify">
      <p>
        Počni od grupe, pa dodaj ono što znaš. Staništa, hrana, mere i ponašanje važe za ceo areal
        vrste. Mesec znači da postoji bar jedna prijava
        od 2000, a ne da je ptica tada česta. Osetljive vrste ostaju u svakom mesecu, jer eBird ne
        deli njihove prijave. Ako nema rezultata, ukloni taj uslov. Izaberi 2–4
        ptice za poređenje.
      </p>
      {['grupa', 'staniste', 'mesec', 'ponasanje'].map((k) => (
        <label key={k}>
          {categories[k]}
          <select
            value={filters[k]?.length === 1 ? filters[k][0] : ''}
            onChange={(e) => update({ ...filters, [k]: e.target.value ? [e.target.value] : [] })}
          >
            <option value="">
              {filters[k]?.length > 1 ? 'Više izabranih' : 'Bez ograničenja'}
            </option>
            {options[k].map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </label>
      ))}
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
  const visible = values.filter((v) => clean(shown(v)).includes(clean(term)))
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
            {v}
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
                Osobine važe za ceo areal. U jednoj grupi važi bilo koji izbor, između grupa svi
                uslovi.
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
              {k === 'min' ? 'Od ' + v + ' g' : k === 'max' ? 'Do ' + v + ' g' : v}
              <X size={15} />
            </button>
          ))}
          <button onClick={() => update({})}>Ukloni filtere</button>
        </div>
      )}
    </>
  )
}
