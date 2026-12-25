import React from 'react'
import { Comparison, Status } from './Comparison'
import { MapReadout } from './MapReadout'
import { Life } from './Life'
import { Recent, Until } from './Recent'
import { Threat } from './Threat'
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  ExternalLink,
  MapPin,
  ChevronDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Gallery, PhotoCredit } from './Gallery'
import { Sound, SoundCredit } from './Sound'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { months, monthNames, explain, cap, skExplain, shown } from './catalog.mjs'
import { YearFields, usualMonths } from './YearFields'

const labels = { g: 'Gnežđenje', m: 'Mesto na seobi', z: 'Zima' }
const grades = {
  r: 'Redovno',
  nr: 'Neredovno',
  m: 'Moguće',
  h: 'Nekadašnje',
  'r i nr': 'Različita učestalost',
}
const bioGroups = [
  ['Stanište i ponašanje', 'staniste_srbija sredine visina kretanje ponasanje ishrana hrana'],
  ['Telesne mere', 'masa zenka muzjak krilo rep kljun pisak'],
  ['Razmnožavanje', 'gnezdo podloga legla jaja lezi inkubacija poletanje parazit'],
]
const fmt = (n) => n?.toLocaleString('sr-Latn-RS') || '—'
function Link({ url, children }) {
  if (!url) return <>{children}</>
  return (
    <a className="source-link" href={url} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={15} />
    </a>
  )
}
function Facts({ items }) {
  return (
    <dl>
      {items
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  )
}
function Bio({ b, data }) {
  return (
    <>
      <p className="note">
        Podaci za ceo areal vrste, osim reda „Stanište u Srbiji“. Pojedine populacije mogu se
        razlikovati po staništu, ishrani i seobama.
      </p>
      {bioGroups.map(([group, keys]) => (
        <section key={group}>
          <h3>{group}</h3>
          {keys.split(' ').map((k) => {
            const v = b.traits[k]
            if (!v) return null
            return (
              <details className="trait" key={k}>
                <summary>
                  <span>{v.naziv}</span>
                  <strong>
                    {v.prikaz || (
                      <>
                        {cap(v.vrednost)} {v.jedinica}
                      </>
                    )}
                    {v.napomena?.includes('interpolacijom') ? ' (procena)' : ''}
                  </strong>
                  <ChevronDown size={16} />
                </summary>
                <div>
                  {v.napomena && <p>{v.napomena}</p>}
                  <Link url={v.url}>{data.sources[v.izvor]?.naziv}</Link>
                  <p>
                    <i>{v.takson_izvora}</i> ·{' '}
                    {v.red_izvora ? (
                      <>
                        <span translate="no">{v.list_izvora}</span> · red {v.red_izvora} ·{' '}
                      </>
                    ) : null}
                    <span translate="no">{v.polja}</span>
                  </p>
                  {v.izvorne_vrednosti && (
                    <details>
                      <summary>Izvorne vrednosti</summary>
                      <div translate="no">
                        <Facts
                          items={Object.entries(JSON.parse(v.izvorne_vrednosti)).map(([k, x]) => [
                            k,
                            String(x ?? '—'),
                          ])}
                        />
                      </div>
                    </details>
                  )}
                </div>
              </details>
            )
          })}
        </section>
      ))}
      {b.checks.length > 0 && (
        <section>
          <h3>Vrednosti za proveru</h3>
          <p>Ovi podaci su izdvojeni zbog nejasnog raspona ili načina merenja.</p>
          {b.checks.map((v) => (
            <details className="trait" key={v.osobina}>
              <summary>
                <span>{data.oznake[v.osobina] || v.osobina}</span>
                <strong>Nejasno u izvoru</strong>
                <ChevronDown size={16} />
              </summary>
              <div>
                <Link url={v.url}>{data.sources.BB?.naziv}</Link>
                <p translate="no">
                  {v.donja ?? '—'} / {v.gornja ?? '—'} · {v.polja}
                </p>
              </div>
            </details>
          ))}
        </section>
      )}
    </>
  )
}
const calendarSources = { oba: 'Zajedno', ebird: 'eBird', inat: 'iNaturalist' }
function Calendar({ b, data }) {
  const [picked, pick] = React.useState('oba')
  const m = b.kalendar || {},
    second = b.inat,
    source = m.spojeno ? 'inat' : second ? picked : 'ebird',
    peakOf = (x) => Math.max(1, ...months.map((k) => x?.[k] || 0)),
    peak = peakOf(m),
    secondPeak = peakOf(second)
  if (m.zasticeno)
    return (
      <section>
        <h3>Kalendar posmatranja</h3>
        <p className="protected">
          <b>Skriveno radi zaštite.</b> {m.obuhvat}{' '}
          <a href="podaci.html#osetljive">Zašto?</a>
        </p>
      </section>
    )
  const merged = m.spojeno && (
    <p className="protected">
      <b>Spojeno sa srodnom vrstom.</b> {m.obuhvat}
    </p>
  )
  if (merged && !second)
    return (
      <section>
        <h3>Kalendar posmatranja</h3>
        {merged}
      </section>
    )
  return (
    <section>
      <h3>Kalendar posmatranja</h3>
      {merged}
      {source !== 'inat' && (
        <p className="note">
          {m.obuhvat || (data.javno === true ? 'GBIF' : 'GBIF · RS · 2000–2026')}
        </p>
      )}
      {second && (
        <>
          <div className="source-pick" role="group" aria-label="Izvor kalendara" hidden={!!merged}>
            {Object.entries(calendarSources).map(([k, name]) => (
              <button key={k} aria-pressed={source === k} onClick={() => pick(k)}>
                {name}
              </button>
            ))}
          </div>
          <p className="note">
            {source === 'oba'
              ? 'Zeleno je eBird, plavo iNaturalist. Visina stubića prati najjači mesec svakog izvora posebno. Brojeve ne sabiramo.'
              : source === 'inat'
                ? 'iNaturalist preko GBIF-a · RS i XK · 2000–2025 · nalazi sa fotografijom ili zvukom koje su potvrdili drugi korisnici · datum upisuje posmatrač, pa pojedinačan nalaz van sezone može biti greška · CC BY-NC'
                : 'Samo eBird prijave.'}
          </p>
        </>
      )}
      <Until data={data} />
      {b.inat_bez_mesta && (
        <p className="note">{'iNaturalist prijave sa zamagljenim ili nepreciznim mestom: ' + b.inat_bez_mesta + '. Ne računamo ih, pa ovo ne znači da ptica nije prijavljena.'}</p>
      )}
      <p className="note">
        Jedna ptica može biti prijavljena više puta. Crta označava da nema podatka. Mesec bez
        prijava ne dokazuje odsustvo.
      </p>
      {source !== 'inat' && data.raspored && <p className="note">{data.raspored}</p>}
      {source !== 'inat' && <YearFields b={b} data={data} />}
      <div className="months">
        {months.map((k, i) => (
          <Link
            key={k}
            url={
              m.url || data.javno === true
                ? null
                : data.sources['M' + String(i + 1).padStart(2, '0')]?.url
            }
          >
            <div title={monthNames[i]}>
              <span className="sr-only">{monthNames[i]} </span>
              {source !== 'inat' && <b>{fmt(m[k])}</b>}
              {source !== 'ebird' && (
                <b className="inat">
                  <span className="sr-only">iNaturalist </span>
                  {fmt(second[k])}
                </b>
              )}
              <div className="track">
                {source !== 'inat' && <div style={{ height: (100 * (m[k] || 0)) / peak + '%' }} />}
                {source !== 'ebird' && (
                  <div className="inat" style={{ height: (100 * second[k]) / secondPeak + '%' }} />
                )}
              </div>
              <span aria-hidden>{k}</span>
            </div>
          </Link>
        ))}
      </div>
      <p>
        {source !== 'inat' && 'eBird · ' + months.filter((k) => m[k] > 0).length + ' od 12 meseci sa prijavama. '}
        {source !== 'ebird' &&
          'iNaturalist · ' + months.filter((k) => second[k] > 0).length + ' od 12 meseci sa prijavama.'}
      </p>
      <p>
        {months.reduce((n, k) => n + (m[k] || 0), 0) < 100 && 'Broj nezavisnih nalaza nije utvrđen. '}
        <a className="source-link" href={'brojke.html?vrsta=' + b.id + '#istorija'}>
          Pogledaj prijave po godinama i mesecima
        </a>
      </p>
      {m.url && <Link url={m.url}>GBIF · izvor i metod</Link>}
      {m.nazivi_gbif && (
        <p>
          <i>{m.nazivi_gbif}</i>
        </p>
      )}
    </section>
  )
}
function Geography({ b, data }) {
  const url = (k, p) => data.sources[k]?.url && data.sources[k].url + (p ? '#page=' + p : '')
  return (
    <>
      <section>
        <h3>Obuhvat mape</h3>
        <p className="note">
          Mapa prikazuje prijave za RS i XK iz perioda 2000–2025.{' '}
          {!b.kalendar?.obuhvat &&
            data.javno !== true &&
            'Mesečni kalendar ima drugačiji obuhvat. '}
          Prisustvo u sezoni ne dokazuje gnežđenje ili seobu.
        </p>
        {!b.sites.length && !b.areas.length && !Object.keys(b.seasons).length && (
          <p>Još nema prostornih podataka za ovaj profil.</p>
        )}
      </section>
      {b.areas.length > 0 && (
        <section>
          <h3>Gnežđenje po oblastima</h3>
          <p>Crvena knjiga, presek do 2016. godine.</p>
          <Facts
            items={b.areas.map((x) => [
              x.naziv,
              <Link url={url(x.izvor, x.pdf_strana)}>{grades[x.ocena]}</Link>,
            ])}
          />
        </section>
      )}
      {b.sites.length > 0 && (
        <section>
          <h3>Terenski nalazi</h3>
          {b.sites.map((x, i) => (
            <div className="ref" key={i}>
              <Link url={url(x.izvor, x.pdf_strana)}>
                {x.naziv} · {labels[x.sloj]}
              </Link>
              <p>
                {x.period} · {x.nalaz}
              </p>
              <small>{x.takson}</small>
            </div>
          ))}
        </section>
      )}
      {b.tracks.length > 0 && (
        <section>
          <h3>Satelitsko praćenje</h3>
          {b.tracks.map((x, i) => (
            <p key={i}>
              <Link url={url(x.izvor, x.pdf_strana)}>
                {x.jedinka} · {x.naziv} · {x.datum}
              </Link>
            </p>
          ))}
        </section>
      )}
    </>
  )
}
function UsualMonths({ b, data }) {
  const text = usualMonths(b, data)
  if (!text) return null
  const open = () => {
    const tab = Array.from(document.querySelectorAll<HTMLButtonElement>('.profile-tabs [role=tab]'))[2]
    tab?.focus({ preventScroll: true })
    tab?.scrollIntoView({ block: 'start' })
  }
  return (
    <p className="usual">
      <span>{text}</span>{' '}
      <button className="source-link" onClick={open}>
        Po mesecima
      </button>
    </p>
  )
}
function otherNames(b, ...languages) {
  // Na engleskoj strani glavni engleski naziv je već u naslovu.
  const names = (b.sinonimi || [])
    .filter(([name, , language]) => languages.includes(language) && name !== shown(b.naziv_sr))
    .map(([name]) => name)
  return names.length > 0 && <span translate="no">{names.join(', ')}</span>
}

export function Profile({ b, data, saved, mark, back, favorites, related }) {
  const frame = React.useRef<HTMLIFrameElement>(null)
  const jump = () => {
    const bio = document.querySelector<HTMLButtonElement>('.profile-tabs [role=tab]')
    bio?.focus({ preventScroll: true })
    bio?.click()
    bio?.scrollIntoView({ block: 'start' })
  }
  const refs = Array.from(
    new Set<string>([
      ...b.sources,
      ...b.sites.map((x) => x.izvor),
      ...b.tracks.map((x) => x.izvor),
    ]),
  )
  const avibase = {
    'Rare/Accidental': 'Retka ili slučajna',
    'Introduced species': 'Uneta vrsta',
    'Uncertain origin': 'Neizvesno poreklo',
    Extirpated: 'Lokalno iščezla',
  }
  return (
    <main className="wrap profile" id="sadrzaj" tabIndex={-1}>
      <div className="crumbs">
        <button className="back" onClick={back}>
          <ArrowLeft size={18} />
          {favorites ? 'Sačuvane' : 'Baza ptica'}
        </button>
        <Button onClick={mark} variant="outline" aria-pressed={saved} aria-label={(saved ? 'Sačuvano · ' : 'Sačuvaj · ') + b.naziv_sr}>
          <Bookmark fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'Sačuvano' : 'Sačuvaj'}
        </Button>
      </div>
      <div className="profile-layout">
        <div>
          <div className="title">
            <div className="kicker">
              {b.id}
            </div>
            <h1>{b.naziv_sr}</h1>
            <Status b={b} />
            <i>
              {b.naziv_lat}
              {b.naziv_domaci && (
                <span lang="sr-Latn" translate="no" className="not-italic">
                  {' · ' + b.naziv_domaci}
                </span>
              )}
            </i>
            {b.status?.includes('¹') && (
              <p className="note">¹ Crvena knjiga (2018) ovde računa i moguće gnežđenje do 2016.</p>
            )}
            {b.izgled && (
              <p className="look">
                <b>Izgled:</b> <span>{b.izgled.opis}</span>
              </p>
            )}
            <Threat b={b} />
            <UsualMonths b={b} data={data} />
            {b.difference && (
              <p className="difference">
                {b.difference} Kritički spisak ({b.gnezdjenje_sk}) · Crvena knjiga ({b.g_ck})
              </p>
            )}
            {!b.documented && (
              <p className="difference">Za proveru: van dokumentovanog spiska. {b.napomena}</p>
            )}
          </div>
          <Gallery photos={b.galerija} name={b.naziv_sr} />
          {b.skriveno?.foto && <p className="note">{b.skriveno.foto}</p>}
          <Sound key={b.id} b={b} />
          <Life b={b} data={data} />
          <div className="identify-profile">
            {related.length > 0 && (
              <>
                <p className="note">
                  {b.slicne
                    ? 'Prve su vrste koje posmatrači u Evropi na iNaturalist-u najčešće zamene sa ovom. Ako ih je manje od tri, dodate su srodne vrste slične mase.'
                    : 'Predlozi iz iste porodice daju prednost istom rodu i bliskoj prosečnoj masi.'}{' '}
                  Izgled proveri na fotografijama.
                </p>
                <Comparison birds={[b, ...related]} label="Uporedi sa sličnim vrstama" />
              </>
            )}
          </div>
          <MapReadout b={b} frame={frame} />
          <Until data={data} />
          <Recent key={'nedavno' + b.id} b={b} data={data} />
          <Tabs defaultValue="bio" className="profile-tabs">
            <TabsList variant="line">
              <TabsTrigger value="bio">Osobine</TabsTrigger>
              <TabsTrigger value="status">Status</TabsTrigger>
              <TabsTrigger value="area">Nalazi</TabsTrigger>
              <TabsTrigger value="sources">Izvori</TabsTrigger>
            </TabsList>
            <TabsContent value="bio">
              <Bio b={b} data={data} />
            </TabsContent>
            <TabsContent value="status">
              <h3>Prisustvo u Srbiji</h3>
              {b.difference && (
                <p className="difference">
                  {b.difference} Izvori se razlikuju po periodu i kriterijumima.
                </p>
              )}
              {b.napomena && <p>{b.napomena}</p>}
              <Facts
                items={[
                  ['Status', (b.status || '').replace('¹', '')],
                  ['Osnova zapisa', b.osnova],
                  ['Drugi srpski nazivi', otherNames(b, 'sr', 'hr')],
                  ['Engleski nazivi', otherNames(b, 'en')],
                  ['Stariji naučni nazivi', otherNames(b, 'la')],
                  ['Zimski nalazi', b.zimski_nalazi],
                  ['Van gnežđenja', b.van_gnezdjenja],
                  ['Avibase (raniji pregled)', avibase[b.avibase] || b.avibase],
                ]}
              />
              {b.status?.includes('¹') && <p className="note">{data.guide['¹ Gnezdarica']}</p>}
              <h3>Sistematika</h3>
              <Facts
                items={[
                  ['Klasa', 'Aves'],
                  ['Red', b.red],
                  ['Porodica', b.porodica],
                  ['Rod', b.rod],
                  ['Naučni naziv', b.naziv_lat],
                  ['Izvor naziva', b.izvor_naziva],
                  ['Izvor sistematike', b.sistematika],
                ]}
              />
              {b.naziv_ck && (
                <>
                  <h3>Crvena knjiga 2018</h3>
                  <p className="note">
                    Procena do 2016. Vrednosti se odnose na različite populacije.
                  </p>
                  <Facts
                    items={[
                      ['Naziv u knjizi', b.naziv_ck],
                      ['Broj vrste', b.broj_ck],
                      ['Štampana strana', b.strana_ck],
                      ['Gnezdeća', explain(b.g_ck)],
                      ['Negnezdeća', explain(b.ng_ck)],
                    ]}
                  />
                </>
              )}
              <h3>Kritički spisak 2015</h3>
              {b.kategorija_sk ? (
                <Facts
                  items={[
                    ['Naziv u knjizi', b.naziv_sk],
                    ['Prisutnost', skExplain(b).occ.join('; ')],
                    ['Gnežđenje', skExplain(b).breed.join('; ') || 'Nema unosa'],
                    ['Strana u knjizi', b.strana_sk],
                  ]}
                />
              ) : (
                <p className="note">
                  Nema unosa iz Kritičkog spiska (Šćiban i sar. 2015) za ovaj profil.
                </p>
              )}
              <Link url={b.url}>Izvor zapisa</Link>
            </TabsContent>
            <TabsContent value="area">
              <Calendar b={b} data={data} />
              <Geography b={b} data={data} />
            </TabsContent>
            <TabsContent value="sources">
              <h3>Dokumentacija</h3>
              <Link url={b.url}>Osnovni izvor zapisa</Link>
              {refs.map((k) => {
                const x = data.sources[k]
                return (
                  x && (
                    <div className="ref" key={k}>
                      <Link url={x.url}>
                        {k} · {x.naziv}
                      </Link>
                      <p>{x.namena}</p>
                    </div>
                  )
                )
              })}
              <h3>{b.galerija.length === 1 ? 'Fotografija' : 'Fotografije'}</h3>
              {b.galerija.map((pic, i) => (
                <div className="photo-source" key={pic.putanja}>
                  {b.galerija.length > 1 && <b>{i + 1}. </b>}
                  <PhotoCredit pic={pic} />
                  <p>
                    {pic.takson} · {pic.sirina_px} × {pic.visina_px} px
                  </p>
                  <Link url={pic.nalaz}>Izvorni nalaz</Link> · <Link url={pic.url}>Datoteka</Link>
                  <details>
                    <summary>Podaci o datoteci</summary>
                    <p>{pic.putanja}</p>
                    <p>SHA-256 {pic.sha256}</p>
                  </details>
                </div>
              ))}
              {b.zvuci && <h3>{b.zvuci.length > 1 ? 'Zvučni snimci' : 'Zvučni snimak'}</h3>}
              {b.zvuci?.map((z) => (
                <div className="ref" key={z.putanja}>
                  <SoundCredit z={z} />
                  <p>
                    {z.takson} · {z.datum}
                  </p>
                  {z.url !== z.izvor && <Link url={z.url}>Izvorna datoteka</Link>}
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </div>
        <section className="map-column">
          <div className="map-title">
            <h2>
              <MapPin size={20} />
              Rasprostranjenost
            </h2>
            <button className="jump" onClick={jump}>
              Na osobine <ChevronDown size={16} />
            </button>
            <a href={'Globus.html#' + b.id}>
              3D atlas <ExternalLink size={15} />
            </a>
          </div>
          {b.oprez && (
            <p className="protected">
              <b>Ako je sretnete.</b> <span>{b.oprez}</span>
              {data.javno === true && (
                <>
                  {' '}
                  <a className="source-link" href="ucestvujte.html#pravila">Zašto?</a>
                </>
              )}
            </p>
          )}
          <iframe
            allowFullScreen
            ref={frame}
            src={(document.documentElement.lang === 'en' ? 'en-' : '') + 'Atlas.html?profil=1#' + b.id}
            title={'Rasprostranjenost — ' + b.naziv_sr}
          />
          <p className="note">
            Mapa ne pokazuje broj ptica, nego prijave posmatrača. Polje je veliko oko 27 × 28 km. Izaberi ga za
            detalje i izvor.
          </p>
        </section>
      </div>
    </main>
  )
}
