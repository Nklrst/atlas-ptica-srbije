import { ArrowUpRight, ChevronDown, Sparkles } from 'lucide-react'

const shortSource = {
  EURING: 'EURING 2023',
  ANAGE: 'AnAge',
  SH18: 'Storchová i Hořák 2018',
  USGS: 'USGS 2025',
  JP20: 'Yoshiyasu i saradnici 2020',
  WWT83: 'Hillgarth i saradnici 1983',
}

function Out({ url, children }) {
  if (!url) return <>{children}</>
  return (
    <a className="source-link" href={url} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight size={14} />
    </a>
  )
}

export function Life({ b, data }) {
  const z = b.zivot
  if (!z) return null
  const source = (code) => <Out url={data.sources[code]?.url}>{shortSource[code]}</Out>
  const top = Math.max(1, ...z.vek.map((v) => v.god), z.prosek?.god || 0)
  const ages = [
    ...z.vek,
    ...(z.prosek
      ? [
          {
            ...z.prosek,
            naziv: 'Prosek za odraslu pticu',
            tekst: 'Još oko ' + z.prosek.tekst,
            opis: `Toliko u proseku još poživi ptica koja je već odrasla. Naš račun: godišnje ugine oko ${z.prosek.smrtnost}% odraslih.`,
            prosek: true,
          },
        ]
      : []),
  ]
  return (
    <section className="life" aria-labelledby="zivot-naslov">
      <h2 id="zivot-naslov">Život i ponašanje</h2>
      {/* Izvor opisuje vrstu na celom arealu, pa svetski podatak ne sme da se čita kao srpski. */}
      {(z.opis || z.fakt) && (
        <p className="note">
          Opis važi za vrstu u celom svetu. Zimovališta, brojnost i navike u Srbiji mogu biti drugačiji.
        </p>
      )}
      {z.opis && <p className="life-text">{z.opis}</p>}
      {z.zima && (
        <p className="life-text">
          {z.zima.tekst} <Out url={z.zima.url}>{z.zima.izvor}</Out>
        </p>
      )}
      {!z.opis && <p className="note">Opis ponašanja ne postoji u članku koji koristimo kao izvor.</p>}
      {z.fakt && (
        <aside className="life-fact">
          <b>
            <Sparkles size={17} aria-hidden /> Zanimljivost
          </b>
          <p>{z.fakt}</p>
        </aside>
      )}
      {z.seoba && (
        <>
          <h3>Zašto odlaze i kako nalaze put?</h3>
          {z.seoba.tekst.map((x) => (
            <p className="life-text" key={x}>
              {x}
            </p>
          ))}
          <p className="note">
            Izvori:{' '}
            {z.seoba.izvori.map(([naziv, url], i) => (
              <span key={url}>
                {i > 0 && ' · '}
                <Out url={url}>{naziv}</Out>
              </span>
            ))}
          </p>
        </>
      )}
      <h3>Koliko živi?</h3>
      {ages.length ? (
        <ul className="ages">
          {ages.map((v) => (
            <li key={v.naziv} className={v.prosek ? 'average' : undefined}>
              <span>{v.naziv}</span>
              <strong>{v.tekst}</strong>
              <div className="age-bar" aria-hidden>
                <div style={{ width: Math.max(1.5, (100 * v.god) / top) + '%' }} />
              </div>
              <small>
                {v.opis} {source(v.izvor)}
              </small>
            </li>
          ))}
        </ul>
      ) : z.vek_izostavljen ? (
        <p className="protected">
          <b>Podatak nije u ovoj kopiji.</b> Popis iz kog potiče ne navodi dozvolu za dalju podelu, pa je starost prikazana samo na sajtu.
        </p>
      ) : (
        <p className="protected">
          <b>Nismo našli pouzdan podatak.</b> U popisima koje smo pregledali nema pouzdane starosti za ovu vrstu.
        </p>
      )}
      {z.napomena && <p className="note">{z.napomena}</p>}
      {z.vek.length > 0 && (
        <p className="note">
          Rekord pokazuje koliko je najduže poživela jedna poznata ptica. Većina ugine mnogo ranije.
          {z.vek.some((v) => v.izvor === 'EURING') &&
            ' Kod vrsta koje se retko prstenuju evropski rekord može biti mnogo niži od stvarnog veka.'}
          {data.javno === true && (
            <>
              {' '}
              <a className="source-link" href="podaci.html#zivot">
                Kako čitati?
              </a>
            </>
          )}
        </p>
      )}
      {(z.crte.length > 0 || z.clanak || b.izgled) && (
        <details className="life-more">
          <summary>
            Način života i izvori <ChevronDown size={16} />
          </summary>
          {z.crte.length > 0 && (
            <>
              <dl>
                {z.crte.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="note">Važi za evropske populacije. {source('SH18')}</p>
            </>
          )}
          {z.clanak && (
            <p className="note">
              Opis i zanimljivost su sažeti prevod članka{' '}
              <Out url={z.clanak[1]}>{`Wikipedia: ${z.clanak[0]}`}</Out> (verzija {z.clanak[2]}, CC BY-SA
              4.0).
            </p>
          )}
          {b.izgled && (
            <p className="note">
              Opis izgleda je naš sažetak prema fotografijama i članku{' '}
              <Out url={b.izgled.clanak[1]}>{`Wikipedia: ${b.izgled.clanak[0]}`}</Out> (CC BY-SA 4.0). Nije ga
              pregledao ornitolog.
            </p>
          )}
          {z.literatura.length > 0 && (
            <>
              <p className="note">Članak se tu poziva na:</p>
              <ul className="life-refs" translate="no">
                {z.literatura.map(([naziv, url]) => (
                  <li key={naziv}>
                    <Out url={url}>{naziv}</Out>
                  </li>
                ))}
              </ul>
            </>
          )}
        </details>
      )}
    </section>
  )
}
