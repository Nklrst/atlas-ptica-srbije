import React, { useState } from 'react'
import { cc, clean, shown, skBreed, skOcc } from './catalog.mjs'

// Kratko objašnjenje svake oznake koja se vidi na karticama, profilima i mapama.
// Oznake iz dve knjige dolaze iz istih spiskova koje koristi i profil, pa se ne mogu razići.
const terms: [string, [string, string][]][] = [
  [
    'Reči i skraćenice na sajtu',
    [
      ['Areal', 'Celo područje na kome vrsta živi, a ne samo Srbija. Stanište u celom arealu zato može da bude i savana.'],
      ['Gnezdarica', 'Ptica koja se u Srbiji gnezdi: ovde polaže jaja i podiže mlade. Neke gnezdarice zimu provode drugde.'],
      ['Gnezdarica¹', 'Crvena knjiga (2018) ovde zajedno računa potvrđeno, verovatno i moguće gnežđenje do 2016. godine.'],
      ['Van gnežđenja', 'Ptice koje se ovde ne gnezde: prolaze na seobi ili zimuju. Crvena knjiga ih ocenjuje posebno, kao negnezdeću populaciju.'],
      ['Prijava', 'Jedan zapis posmatrača da je video ili čuo vrstu. Nije broj ptica: istu pticu može da prijavi više ljudi.'],
      ['Polje', 'Kvadrat na mapi, oko 27 × 28 km, u kome se sabiraju prijave.'],
      ['Za proveru', 'Vrsta je pomenuta u nekom izvoru, ali nalaz u Srbiji nije potvrđen, ili je ptica pobegla iz uzgoja. Ne ulazi u broj dokumentovanih vrsta.'],
      ['CK', 'Crvena knjiga faune Srbije III, Ptice (2018). Procenjuje koliko je koja vrsta ugrožena u Srbiji.'],
      ['SK', 'Ptice Srbije: kritički spisak vrsta (Šćiban i sar. 2015). Navodi koje su vrste pouzdano zabeležene i koje su se gnezdile.'],
      ['eBird', 'Baza u koju posmatrači širom sveta upisuju spiskove viđenih ptica.'],
      ['iNaturalist', 'Baza nalaza sa fotografijom ili zvukom, koje određuju i potvrđuju drugi korisnici.'],
      ['GBIF', 'Međunarodna baza koja okuplja podatke iz mnogih izvora. Iz nje preuzimamo prijave sa eBird-a i iNaturalist-a.'],
      ['RS i XK', 'Oznake za teritorije u GBIF-u: RS je Srbija, a XK Kosovo i Metohija. Naši podaci obuhvataju obe.'],
      ['Pisak', 'Goli deo ptičje noge, između prstiju i zgloba koji podseća na koleno okrenuto unazad.'],
      ['Platforma', 'Ravno gnezdo složeno od grana ili stabljika, kao kod rode.'],
      ['Ramsar', 'Vlažno područje od međunarodnog značaja, upisano na spisak Ramsarske konvencije.'],
      ['IBA', 'Područje važno za ptice, izabrano po međunarodnim merilima. Samo po sebi nije zakonska zaštita.'],
      ['Movebank i Argos', 'Movebank je baza praćenih životinja. Argos je satelitski sistem koji određuje položaj predajnika, manje tačno od GPS-a.'],
      ['CC0, CC BY, CC BY-SA, CC BY-NC', 'Dozvole autora. CC0: slobodno za sve. BY: uz ime autora. SA: prerada mora da zadrži istu dozvolu. NC: samo nekomercijalno.'],
    ],
  ],
  [
    'Ugroženost u Crvenoj knjizi (2018)',
    [
      ...(Object.entries(cc) as [string, string][]),
      ['° uz oznaku', 'Ocena je u knjizi snižena za jednu kategoriju, najčešće zato što populaciju mogu da dopune ptice iz okoline. Bez toga bi vrsta bila ugroženija.'],
    ],
  ],
  ['Prisutnost u Kritičkom spisku (2015)', Object.entries(skOcc) as [string, string][]],
  [
    'Gnežđenje u Kritičkom spisku (2015)',
    [...(Object.entries(skBreed) as [string, string][]), ['? uz oznaku', 'Autori nisu sigurni u ocenu.']],
  ],
]

export function Glossary() {
  const [q, set] = useState('')
  const wanted = clean(q)
  const groups = terms
    .map(([name, rows]) => [name, rows.filter(([k, v]) => !wanted || [k, v, shown(k), shown(v)].some((x) => clean(x).includes(wanted)))] as const)
    .filter(([, rows]) => rows.length)
  return (
    <section className="glossary" aria-label="Rečnik oznaka">
      <input
        className="source-input"
        placeholder="Pronađi oznaku, na primer NT ili areal…"
        aria-label="Pronađi oznaku"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      <div aria-live="polite">
        {groups.map(([name, rows]) => (
          <section key={name}>
            <h3>{name}</h3>
            <dl>
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        {!groups.length && <p>Nema te oznake u rečniku.</p>}
      </div>
    </section>
  )
}
