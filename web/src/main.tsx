import React, { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Map,
  BookOpen,
  Library,
  Bookmark,
  ArrowUpDown,
  LayoutGrid,
  List,
  Check,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  SearchX,
  Menu,
  X,
  Leaf,
  Waves,
  Mountain,
  Trees,
  Building2,
  ArrowUpRight,
  Images,
  Download,
  Link2,
  Binoculars,
  Columns2,
} from 'lucide-react'
import { morph } from './morph'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion'
import { Selection, Status, Thumbnail } from './Comparison'
import { catalogCsv, catalogHash, readHash, relatives, sorts, totals } from './catalogTools.mjs'
import { Chips, Filters, Identify, withoutAnswers } from './Filters'
import { Profile } from './Profile'
import { prepare, optionsFor, query, colourHits, cap, clean, foundAs, foundByLook, unconfirmed, groups as groupList } from './catalog.mjs'
import { Glossary } from './Glossary'

const data = JSON.parse(document.getElementById('podaci').textContent)
const birds = data.birds.map(prepare)
const options = optionsFor(birds)
const groups: any[] = groupList.filter((g) => options.grupa.includes(g.name))
const documented = birds.filter((b) => b.documented)
const verifiedOptions = optionsFor(documented)
const counts = totals(birds)
const sizes = [24, 48, 100, 0]
const sizeKey = 'ptice-srbije.po-stranici'
const storedSize = (() => {
  try {
    const n = Number(localStorage.getItem(sizeKey))
    return sizes.includes(n) && localStorage.getItem(sizeKey) !== null ? n : 48
  } catch {
    return 48
  }
})()
// Naslovna fotografija grupe: ručno izabrana vrsta, inače prva izdvojena vrsta iz grupe.
const covers = Object.fromEntries(
  groups.map((g) => {
    const members = documented.filter((b) => b.group.key === g.key)
    const best =
      members.find((b) => b.naziv_lat === g.cover) ||
      [...members].sort((a, b) => a.rank - b.rank)[0]
    return [g.name, best]
  }),
)
const savedKey = 'ptice-srbije.sacuvane'
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(savedKey) || '[]').filter((x) =>
      birds.some((v) => v.id === x),
    )
  } catch {
    return []
  }
}
const logo = (
  <svg viewBox="0 0 54 44" width="49" height="42" fill="currentColor" aria-hidden="true">
    <path
      d="M1 2Q16 4 29 17Q36 10 41 12L53 16L43 17C39 27 31 31 21 31L4 42L12 30L1 32L17 23Q12 12 1 2ZM13 8Q21 16 23 24L33 23Q25 13 13 8ZM39 14.2a1.2 1.2 0 1 0 .1 2.4 1.2 1.2 0 1 0-.1-2.4Z"
      fillRule="evenodd"
    />
  </svg>
)

// Javni sajt već ima zajednički meni iznad baze (alati/meni.py). Ovde je samo drugi red.
function Tabs({ route, saved, go }) {
  const item = (where, name, extra = {}) => (
    <a
      href={'#' + where}
      onClick={(e) => {
        e.preventDefault()
        go(where)
      }}
      aria-current={where === route ? 'page' : undefined}
      {...extra}
    >
      {name}
    </a>
  )
  return (
    <div className="meni-strane" role="navigation" aria-label="Ptice">
      <div>
        {item('baza', 'Baza ptica')}
        <a href="brojke.html">Ptice u brojkama</a>
        {item('izvori', 'Rečnik oznaka')}
        {item(
          'sacuvane',
          <>
            <Bookmark /> Sačuvane {saved.length}
          </>,
          { className: 'desno' },
        )}
      </div>
    </div>
  )
}

function Nav({ route, saved, go }) {
  const [open, set] = useState(false)
  const menu = React.useRef<HTMLButtonElement>(null)
  const nav = React.useRef<HTMLElement>(null)
  useEffect(() => set(false), [route])
  useEffect(() => {
    if (open) nav.current?.querySelector('a')?.focus()
  }, [open])
  const item = (where, name, Icon) => (
    <a
      href={'#' + where}
      onClick={(e) => {
        e.preventDefault()
        set(false)
        go(where)
        if (where === route) document.querySelector('main')?.focus()
      }}
      aria-current={where === route ? 'page' : undefined}
    >
      <Icon />
      {name}
    </a>
  )
  return (
    <header
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false)
      }}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          set(false)
          menu.current?.focus()
        }
      }}
    >
      <div className="wrap bar">
        <a
          href="#baza"
          className="brand"
          onClick={(e) => {
            e.preventDefault()
            set(false)
            go('baza')
          }}
        >
          {logo}Atlas ptica Srbije
        </a>
        <nav ref={nav} id="glavni-meni" className={open ? 'shown' : ''} aria-label="Glavni meni">
          {item('baza', 'Baza ptica', BookOpen)}
          <a href="Globus.html">
            <Map />
            Atlas
          </a>
          {item('izvori', 'Izvori', Library)}
        </nav>
        <a
          href="#sacuvane"
          className="favorites"
          aria-current={route === 'sacuvane' ? 'page' : undefined}
          onClick={(e) => {
            e.preventDefault()
            set(false)
            go('sacuvane')
          }}
        >
          <Bookmark />
          Sačuvane <span>{saved.length}</span>
        </a>
        <button
          ref={menu}
          aria-controls="glavni-meni"
          aria-label="Meni"
          aria-expanded={open}
          className="menu"
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
function Habitat({ b }) {
  const local = b.traits.staniste_srbija?.vrednost
  const v = local || b.traits.sredine?.vrednost.split(', ').slice(0, 3).join(', ')
  const Icon = /^(vod|obal|bar|rek|velike rek|brže|ribnj|jezer|slatin|vlaž|taložn|star[ie] tršć|velik[ie] tršć|gusto|močvar|morsk|otvoreno more|prirodne bare|sve vrste prirodnih)/.test(v)
    ? Waves
    : /šum|voćnja/.test(v)
      ? Trees
      : /sten|litic|kamenjar/.test(v)
        ? Mountain
        : /^(nasel|građev|visoke građ|kuće|sela|izmenj)/.test(v)
          ? Building2
          : Leaf
  return (
    <span className="habitat">
      <Icon size={16} />
      <span>
        <small>{local ? 'Stanište u Srbiji' : 'Staništa u celom arealu'}</small> <span>{cap(v)}</span>
      </span>
    </span>
  )
}
function Card({ b, visit, mark, saved, selected, toggle, alias = '', look = '', caution = '', mass = '' }) {
  return (
    <article className="record" id={'card-' + b.id}>
      <a
        href={'#' + b.id}
        onClick={(e) => {
          if (!e.ctrlKey && !e.metaKey) {
            e.preventDefault()
            visit(b.id)
          }
        }}
      >
        <div className="cover">
          <Thumbnail b={b} />
        </div>
        <div className="card-text">
          <h3>{b.naziv_sr}</h3>
          <Status b={b} />
          <i>{b.naziv_lat}</i>
          {alias && (
            <span className="alias">
              Drugi naziv: <b translate="no">{alias}</b>
            </span>
          )}
          {mass && <span className="look">{mass}</span>}
          {look && <span className="look">{look}</span>}
          {caution && <span className="caution">{caution}</span>}
        </div>
        <div className="caption">
          <Habitat b={b} />
        </div>
      </a>
      <button
        className="compare-toggle"
        aria-label={'Uporedi — ' + b.naziv_sr}
        aria-pressed={selected.includes(b.id)}
        disabled={selected.length >= 4 && !selected.includes(b.id)}
        onClick={() => toggle(b.id)}
      >
        {selected.includes(b.id) ? <Check size={16} /> : <Columns2 size={16} />}
        Uporedi
      </button>
      {selected.length >= 2 && selected.includes(b.id) && (
        <button
          className="skip"
          onClick={() =>
            document
              .querySelector<HTMLButtonElement>('.selection [aria-haspopup="dialog"]')
              ?.focus()
          }
        >
          Pređi na poređenje
        </button>
      )}
      <button
        className="bookmark"
        aria-pressed={saved}
        aria-label={(saved ? 'Ukloni iz sačuvanih — ' : 'Sačuvaj — ') + b.naziv_sr}
        onClick={() => mark(b.id)}
      >
        <Bookmark size={19} fill={saved ? 'currentColor' : 'none'} />
      </button>
    </article>
  )
}
function GroupBar({ rows, q, filters, update }) {
  const chosen = filters.grupa || []
  const counts = {}
  for (const b of query(rows, q, { ...filters, grupa: [] }))
    counts[b.group.name] = (counts[b.group.name] || 0) + 1
  const total = Object.values(counts).reduce((a: number, b: any) => a + b, 0) as number
  const toggle = (name) =>
    update({
      ...filters,
      grupa: chosen.includes(name) ? chosen.filter((x) => x !== name) : [...chosen, name],
    })
  return (
    <div className="groups" role="group" aria-label="Grupe ptica">
      <button
        className="group-chip all"
        aria-pressed={!chosen.length}
        onClick={() => update({ ...filters, grupa: [] })}
      >
        <span className="dot">
          <Images size={20} />
        </span>
        <span>
          Sve grupe
          <small>{total}</small>
        </span>
      </button>
      {groups.map((g) => (
        <button
          key={g.key}
          className="group-chip"
          title={g.hint}
          aria-pressed={chosen.includes(g.name)}
          disabled={!counts[g.name] && !chosen.includes(g.name)}
          onClick={() => toggle(g.name)}
        >
          <span className="dot">{covers[g.name] && <Thumbnail b={covers[g.name]} />}</span>
          <span>
            {g.name}
            <small>{counts[g.name] || 0}</small>
          </span>
        </button>
      ))}
    </div>
  )
}
function PageSize({ size, set }) {
  return (
    <div className="page-size" role="group" aria-label="Broj ptica po stranici">
      <span>Po stranici</span>
      <div className="switch">
        {sizes.map((n) => (
          <button key={n} aria-pressed={size === n} onClick={() => set(n)}>
            {n || 'Sve'}
          </button>
        ))}
      </div>
    </div>
  )
}
function pageList(page, pages) {
  const out = []
  for (let n = 1; n <= pages; n++)
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) out.push(n)
    else if (out[out.length - 1] !== '…') out.push('…')
  return out
}
function Sources() {
  const [q, set] = useState('')
  return (
    <main className="wrap narrow" id="sadrzaj" tabIndex={-1}>
      <h1>Rečnik oznaka</h1>
      <Glossary />
      <h2>Kako čitati podatke</h2>
      <p className="intro">
        Dokumentovanih vrsta ima {counts.documented} ({counts.ck} iz Crvene knjige i{' '}
        {counts.extra} dopunskih). Još {counts.candidates} čeka proveru i ne ulazi u taj broj.
        Dokumentovani spisak uključuje istorijske i unete vrste. Kod Kritičkog spiska i Crvene
        knjige navodimo štampane strane.
      </p>
      <Accordion type="multiple">
        {Object.entries(data.guide).map(([key, value]) => (
          <AccordionItem value={key} key={key}>
            <AccordionTrigger>{key.replace('¹ ', '')}</AccordionTrigger>
            <AccordionContent>{String(value)}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <h2>Literatura i skupovi podataka</h2>
      <input
        className="source-input"
        placeholder="Pretraži izvore…"
        aria-label="Pretraži izvore"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      <ul>
        {Object.values(data.sources)
          .filter((s: any) => clean([s.sifra, s.naziv, s.namena].join(' ')).includes(clean(q)))
          .map((s: any) => (
            <li className="ref" key={s.sifra}>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.sifra} · {s.naziv} <ArrowUpRight size={16} />
              </a>
              <p>{s.namena}</p>
            </li>
          ))}
      </ul>
    </main>
  )
}
function readLocation() {
  const { route, ...shared } = readHash(location.hash, options, birds)
  const state = {
    back: route === 'sacuvane' ? route : 'baza',
    size: storedSize,
    page: 1,
    ...shared,
    ...history.state?.catalog,
  }
  return { route, state }
}

function exportResults(rows) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([catalogCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  const english = document.documentElement.lang === 'en'
  a.download = (english ? 'birds-of-serbia-' : 'ptice-srbije-') + rows.length + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function Share({ hash }) {
  const [message, set] = useState('')
  const url = new URL(hash, location.href).href
  useEffect(() => set(''), [url])
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button>
          <Link2 />
          Podeli filtere
        </button>
      </PopoverTrigger>
      <PopoverContent className="share">
        <p>
          {location.protocol === 'file:'
            ? 'Lokalna veza radi uz isti put do kataloga.'
            : 'Veza otvara ovaj izbor u bazi ptica.'}
        </p>
        <input
          readOnly
          aria-label="Veza za deljenje"
          value={url}
          onFocus={(e) => e.target.select()}
        />
        <Button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url)
              set('Kopirano')
            } catch {
              set('Označi i kopiraj vezu iz polja.')
            }
          }}
        >
          Kopiraj vezu
        </Button>
        <span role="status">{message}</span>
      </PopoverContent>
    </Popover>
  )
}

const initial = readLocation()
data.oznake = Object.fromEntries(
  data.birds.flatMap((b) => Object.entries(b.traits).map(([k, x]: any) => [k, x.naziv])),
)
function App() {
  const [saved, save] = useState(load)
  const [route, setRoute] = useState(initial.route)
  const [state, set] = useState(initial.state)
  const [panel, setPanel] = useState(/[?&]prepoznaj=1/.test(location.hash) ? 'identify' : '')
  const [selected, setSelected] = useState<string[]>([])
  const routeNow = useRef(route)
  routeNow.current = route
  const toggle = (id) =>
    setSelected((list) =>
      list.includes(id) ? list.filter((v) => v !== id) : list.length < 4 ? [...list, id] : list,
    )
  const [sortOpen, setSortOpen] = useState(false)
  const current = birds.find((b) => b.id === route)
  const favorites = route === 'sacuvane' || Boolean(current && state.back === 'sacuvane')
  const pool = favorites ? birds.filter((b) => saved.includes(b.id)) : birds
  const working = favorites ? totals(pool).candidates : counts.candidates
  const rows = state.candidates ? pool : favorites ? pool.filter((b) => b.documented) : documented
  const choices = state.candidates ? options : verifiedOptions
  const matches = query(rows, state.q, state.filters, state.sort)
  const pageSize = state.size || matches.length || 1
  const pages = Math.max(1, Math.ceil(matches.length / pageSize)),
    page = Math.min(pages, state.page)
  const shown = matches.slice((page - 1) * pageSize, page * pageSize)
  // Dve ili više boja dele spisak po broju pogođenih, inače ga deli redosled po grupama.
  const wanted = state.filters.boja?.length || 0
  const groupFor = (b) => {
    if (state.q.trim()) return null
    if (wanted > 1) {
      const n = colourHits(b, state.filters)
      return n === wanted
        ? { key: 'boja-' + n, name: 'Imaju sve izabrane boje', hint: '' }
        : { key: 'boja-' + n, name: `Imaju ${n} od ${wanted} izabranih boja`, hint: 'Boja može da nedostaje i u našem opisu.' }
    }
    return state.sort === 'grupa' ? b.group : null
  }
  const blocks = []
  for (const b of shown) {
    const last = blocks[blocks.length - 1]
    // Bez grupisanja svi rezultati čine jednu mrežu, a ne po jednu karticu u redu.
    const group = groupFor(b)
    if (last && last.group?.key === group?.key) last.items.push(b)
    else blocks.push({ group, items: [b] })
  }
  const inGroup = {}
  for (const b of matches) {
    const key = groupFor(b)?.key
    if (key !== undefined) inGroup[key] = (inGroup[key] || 0) + 1
  }
  const setSize = (n) => {
    try {
      localStorage.setItem(sizeKey, String(n))
    } catch {}
    change({ size: n })
  }
  const active = state.q.trim() || Object.values(state.filters).some((v: any) => v?.length)
  // Koliko ptica prekidač stvarno dodaje uz trenutnu pretragu i filtere.
  const extra = active ? query(pool, state.q, state.filters).filter((b) => !b.documented).length : working
  function setCandidates(candidates) {
    const filters = { ...state.filters }
    if (!candidates) {
      for (const k of Object.keys(filters))
        if (Array.isArray(filters[k]))
          filters[k] = filters[k].filter((v) => verifiedOptions[k].includes(v))
      setSelected(selected.filter((id) => documented.some((b) => b.id === id)))
    }
    change({ candidates, filters })
  }
  const change = (patch) => {
    const next = { ...state, page: 1, ...patch }
    history.replaceState({ ...history.state, catalog: next }, '', catalogHash(route, next))
    set(next)
  }
  function go(next) {
    if (current && next === state.back && history.state?.fromList) {
      history.back()
      return
    }
    history.replaceState({ ...history.state, catalog: state, y: window.scrollY }, '')
    const profile = next.startsWith('PS-')
    const catalog = {
      ...state,
      back: profile ? route : next,
      ...(!profile && next !== state.back ? { page: 1, filters: {}, q: '' } : {}),
    }
    history.pushState({ catalog, fromList: profile, y: 0 }, '', catalogHash(next, catalog))
    const apply = () => {
      set(catalog)
      setRoute(next)
    }
    const top = () => window.scrollTo(0, 0)
    morph(profile ? next : current?.id || '', apply, top)
  }
  function mark(k) {
    const next = saved.includes(k) ? saved.filter((s) => s !== k) : [...saved, k]
    save(next)
    try {
      localStorage.setItem(savedKey, JSON.stringify(next))
    } catch {}
  }
  useEffect(() => {
    history.scrollRestoration = 'manual'
    const restore = (e) => {
      const restored = readLocation()
      const id = restored.route.startsWith('PS-') ? restored.route : routeNow.current
      const apply = () => {
        setRoute(restored.route)
        set(restored.state)
      }
      const scroll = () => window.scrollTo(0, history.state?.y || 0)
      // Pregledač koji sam animira povratak prstom ne dobija još jedan prelaz.
      morph(e.hasUAVisualTransition ? '' : id, apply, scroll)
      requestAnimationFrame(scroll)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  useLayoutEffect(() => {
    document.querySelector('main')?.focus({ preventScroll: true })
    document.title =
      (current?.naziv_sr ||
        (favorites ? 'Sačuvane' : route === 'izvori' ? 'Rečnik oznaka' : 'Baza ptica')) + ' · Atlas ptica Srbije'
  }, [route])
  const navigatePage = (n) => {
    change({ page: n })
    window.scrollTo(0, 0)
  }
  return (
    <>
      <a
        href="#sadrzaj"
        className="skip"
        onClick={(e) => {
          e.preventDefault()
          document.querySelector('main')?.focus()
        }}
      >
        Pređi na sadržaj
      </a>
      {data.javno === true ? (
        <Tabs route={current ? state.back : route} saved={saved} go={go} />
      ) : (
        <Nav route={current ? state.back : route} saved={saved} go={go} />
      )}
      {current ? (
        <Profile
          key={current.id}
          b={current}
          data={data}
          saved={saved.includes(current.id)}
          mark={() => mark(current.id)}
          back={() => go(state.back)}
          favorites={favorites}
          related={relatives(current, birds)}
        />
      ) : route === 'izvori' ? (
        <Sources />
      ) : (
        <main id="sadrzaj" tabIndex={-1} className="wrap catalog">
          <div className="heading">
            <h1>{favorites ? 'Sačuvane ptice' : 'Baza ptica'}</h1>
            <Badge variant="secondary" className="count" aria-live="polite">
              {active ? matches.length + ' od ' : ''}
              {rows.length} zapisa
            </Badge>
            <div className="display">
              <Popover open={sortOpen} onOpenChange={setSortOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    className="sort"
                    aria-label={'Redosled — ' + sorts[state.sort]}
                  >
                    <ArrowUpDown />
                    {sorts[state.sort]}
                    <ChevronDown />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="sortmenu">
                  {Object.entries(sorts).map(([k, v]) => (
                    <button
                      key={k}
                      onClick={() => {
                        change({ sort: k })
                        setSortOpen(false)
                      }}
                    >
                      {v}
                      {k === state.sort && <Check size={18} />}
                    </button>
                  ))}
                </PopoverContent>
              </Popover>
              <div className="switch">
                {[
                  ['grid', LayoutGrid, 'Kartice'],
                  ['album', Images, 'Album'],
                  ['list', List, 'Lista'],
                ].map(([k, Icon, title]: any) => (
                  <button
                    key={k}
                    title={title}
                    aria-label={title}
                    aria-pressed={state.view === k}
                    onClick={() => change({ view: k, page })}
                  >
                    <Icon size={19} />
                  </button>
                ))}
              </div>
            </div>
          </div>
          {favorites && <p className="intro">Izbor se čuva u ovom pregledaču na ovom uređaju.</p>}
          <Filters
            filters={state.filters}
            update={(filters) => change({ filters })}
            options={choices}
            rows={rows}
            search={state.q}
            change={(q) => {
              // Ko ukuca naziv više ne prepoznaje pticu: panel se zatvara i njegovi odgovori ne sužavaju pretragu.
              if (panel === 'identify' && q.trim()) {
                setPanel('')
                change({ q, filters: withoutAnswers(state.filters) })
              } else change({ q })
            }}
          />
          {panel !== 'identify' && (
            <Chips filters={state.filters} update={(filters) => change({ filters })} />
          )}
          <div className="tools">
            <button
              aria-expanded={panel === 'groups'}
              onClick={() => setPanel(panel === 'groups' ? '' : 'groups')}
            >
              <Images />
              Grupe ({choices.grupa.length})<ChevronDown />
            </button>
            <button
              aria-expanded={panel === 'identify'}
              onClick={() => {
                setPanel(panel === 'identify' ? '' : 'identify')
                // Za prepoznavanje je korisnije da prve budu ptice koje se ovde najčešće viđaju.
                // Ko prepoznaje pticu ne zna joj ime, a zaostala pretraga bi skoro sve brojeve svela na nulu.
                if (panel !== 'identify')
                  change({ q: '', sort: state.sort === 'grupa' ? 'prijave' : state.sort })
              }}
            >
              <Binoculars />
              Prepoznaj pticu
              <ChevronDown />
            </button>
            {!favorites && <Share hash={catalogHash('baza', state)} />}
            <button
              title="Preuzmi sve rezultate kao CSV"
              onClick={() => exportResults(matches)}
              disabled={!matches.length}
            >
              <Download />
              CSV ({matches.length})
            </button>
          </div>
          {panel === 'identify' && (
            <Identify
              rows={rows}
              q={state.q}
              show={() =>
                document.querySelector('.results-bar')?.scrollIntoView({
                  behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
                })
              }
              options={choices}
              filters={state.filters}
              update={(filters) => change({ filters })}
              clearSearch={() => change({ q: '' })}
              reset={() => change({ filters: {}, q: '' })}
            />
          )}
          {/* Iznad panela bi svaki izbor pomerio ponuđene boje pod prstom. */}
          {panel === 'identify' && (
            <Chips filters={state.filters} update={(filters) => change({ filters })} />
          )}
          {panel === 'groups' && (
            <GroupBar
              rows={rows}
              q={state.q}
              filters={state.filters}
              update={(filters) => change({ filters })}
            />
          )}
          <div className="scope">
            <span>
              Na spisku su i vrste kojih u Srbiji više nema i one koje je doneo čovek.{' '}
              <a
                className="source-link"
                href="#izvori"
                onClick={(e) => {
                  e.preventDefault()
                  go('izvori')
                }}
              >
                Šta znače oznake na karticama?
              </a>
              {shown.some((b) => b.status?.includes('¹')) && (
                <small>
                  ¹ Crvena knjiga ovde ubraja i ptice za koje do 2016. nije bilo sigurno da se gnezde.
                </small>
              )}
            </span>
            {(working > 0 || state.candidates) && (
              <label>
                <input
                  type="checkbox"
                  checked={state.candidates}
                  onChange={(e) => setCandidates(e.target.checked)}
                />
                <span>
                  <span>Prikaži i nepotvrđene i odbegle ptice</span>{' '}
                  <span>
                    {!active ? `(${working})` : extra ? `(${extra} za ovaj izbor)` : '(nijedna za ovaj izbor)'}
                  </span>
                  <small>
                    Nalaz u Srbiji nije potvrđen ili je ptica pobegla iz uzgoja. Na kartici piše „Za
                    proveru“ i ne ulaze u broj vrsta Srbije.
                  </small>
                </span>
              </label>
            )}
          </div>
          {matches.length > 0 && (
            <div className="results-bar">
              <span aria-live="polite" className="range">
                {matches.length > shown.length
                  ? (page - 1) * pageSize +
                    1 +
                    '–' +
                    ((page - 1) * pageSize + shown.length) +
                    ' od ' +
                    matches.length
                  : 'Ukupno ' + matches.length}
              </span>
              <PageSize size={state.size} set={setSize} />
            </div>
          )}
          {matches.length > 0 && foundByLook(matches[0], state.q) && (
            <p className="note">
              Nijedan naziv ne odgovara, pa su ovo ptice kojima odgovara opis izgleda.
            </p>
          )}
          <div className="results" aria-label="Rezultati">
            {blocks.map(({ group, items }, i) => (
              <section key={`${group?.key || ''}-${i}`} className="block">
                {group && (
                  <div className="group-head">
                    <h2>{group.name}</h2>
                    <span>{group.hint}</span>
                    <small>
                      {items.length < inGroup[group.key]
                        ? items.length + ' od ' + inGroup[group.key]
                        : inGroup[group.key]}
                    </small>
                  </div>
                )}
                <div className={'records ' + state.view}>
                  {items.map((b) => (
                    <Card
                      key={b.id}
                      b={b}
                      saved={saved.includes(b.id)}
                      mark={mark}
                      visit={go}
                      alias={foundAs(b, state.q)}
                      look={
                        state.filters.boja?.length || foundByLook(b, state.q)
                          ? b.izgled.opis
                          : ''
                      }
                      caution={unconfirmed(b, state.filters)}
                      mass={['masa', 'teze'].includes(state.sort) ? b.traits.masa?.prikaz : ''}
                      selected={selected}
                      toggle={toggle}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
          {!matches.length && (
            <div className="empty">
              <SearchX />
              <h2>
                {favorites && !saved.length
                  ? 'Još nema sačuvanih ptica'
                  : 'Nema rezultata za ovaj izbor'}
              </h2>
              {!state.candidates &&
                working > 0 &&
                query(pool, state.q, state.filters).length > 0 && (
                  <Button onClick={() => setCandidates(true)}>Prikaži i nepotvrđene i odbegle ptice</Button>
                )}
              {favorites && !saved.length ? (
                <Button onClick={() => go('baza')}>
                  Otvori bazu ptica
                  <ArrowRight />
                </Button>
              ) : (
                <Button variant="outline" onClick={() => change({ filters: {}, q: '' })}>
                  Poništi pretragu i filtere
                </Button>
              )}
            </div>
          )}
          {pages > 1 && (
            <div className="pager">
              <Button
                disabled={page === 1}
                aria-label="Prethodna stranica"
                onClick={() => navigatePage(page - 1)}
                variant="outline"
              >
                <ChevronLeft />
                Prethodna
              </Button>
              <span className="pages">
                {pageList(page, pages).map((n, i) =>
                  n === '…' ? (
                    <i key={'g' + i}>…</i>
                  ) : (
                    <button
                      key={n}
                      aria-label={'Stranica ' + n}
                      aria-current={n === page ? 'page' : undefined}
                      onClick={() => navigatePage(n)}
                    >
                      {n}
                    </button>
                  ),
                )}
              </span>
              <span className="sr-only" aria-live="polite">
                {page} / {pages}
              </span>
              <Button
                disabled={page === pages}
                aria-label="Sledeća stranica"
                onClick={() => navigatePage(page + 1)}
                variant="outline"
              >
                Sledeća
                <ChevronRight />
              </Button>
            </div>
          )}
          {selected.length > 0 && (
            <Selection
              birds={selected.map((id) => birds.find((b) => b.id === id))}
              toggle={toggle}
              clear={() => setSelected([])}
            />
          )}
        </main>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
