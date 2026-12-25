# Engleska verzija sajta

`python -B alati/pages.py` pravi srpske strane, a zatim `alati/prevod.mjs` pored svake pravi englesku sa prefiksom `en-` (`PS-0184.html` i `en-PS-0184.html`). Podaci, fotografije i skripte su zajednički. Prekidač jezika u zaglavlju vodi na istu stranu i zadržava deo adrese iza `#`.

**Srpski tekst je izvor i ključ.** Piši i menjaj samo srpske strane i podatke. Engleski tekst dodaj u rečnik `podaci/prevod/`. Ne pravi posebne engleske HTML strane.

## Kako dodati prevod

1. Napravi ili dopuni fajl za svoju temu, na primer `podaci/prevod/zivot.json`. Svi `.json` fajlovi iz foldera se čitaju zajedno. Poseban fajl po temi sprečava sukobe između grana.
2. Upiši parove `"srpski tekst": "English text"`. Ključ je ceo pasus, naslov ili ćelija tabele, sa jednim razmakom između reči.
3. Pokreni `python -B alati/pages.py`, pa `node alati/prevod.mjs --nedostaje`. Spisak pokazuje stranu i tačan ključ za svaki tekst koji nema prevod.

Tekst bez prevoda ostaje na srpskom i izrada ne pada. Kada dva fajla različito prevedu isti tekst, izrada ispiše upozorenje i koristi prvi fajl po abecedi. Kada promeniš srpsku rečenicu, stari ključ više ne važi i rečenica se vraća na spisak.

## Pravila za ključeve

| Zapis | Značenje | Primer |
|---|---|---|
| `#` | bilo koji broj | `"# prijava": "# records"` |
| `{2}` | drugi broj iz ključa, kada se redosled menja | `"# od #": "{1} of {2}"` |
| `%1`, `%2` | promenljiv tekst, koji se takođe prevodi | `"Fotografija: %1": "Photo: %1"` |
| `<1>…</1>` | umetnuta oznaka, na primer veza ili podebljan tekst | `"Vidi <1>izvore</1>.": "See the <1>sources</1>."` |

Brojevi se sami menjaju iz 885.283 u 885,283 i iz 12,5 u 12.5. Prepoznaju se i datumi kao što su „21. decembar 2026.“ i „18.6.2026.“. Tekst koji treba da ostane isti ide u `isto.json`. Element sa `translate="no"` se u pregledaču preskače.

## Tekst koji crta JavaScript

Engleske strane učitavaju `recnik-en.js` i `prevod.js`. Skripta prati izmene na strani i prevodi tekst i atribute (`title`, `aria-label`, `placeholder`, `alt`) istim rečnikom. U konzoli `[...prevodNedostaje]` ispisuje ono što nije prevedeno. Tekst na canvas-u i u preuzetim fajlovima mora kroz `window.prevedi ? prevedi(tekst) : tekst`.

Profili i ostale strane bez podataka koje crta JavaScript ne učitavaju rečnik. Strana sa takvim podacima mora da se doda u spisak `anchor` u `alati/prevod.mjs`.

## Nazivi ptica

`podaci/prevod/imena.csv` ima engleski naziv za svih 410 profila, prema BIRDBASE v2025.1 (CC BY 4.0), uz ručno sređene crtice i četiri strnadice. Pretraga na engleskoj strani nalazi i srpski naziv i engleski naziv iz knjige Šćiban i sar. 2015.

Nazivi lokaliteta, IBA područja, oznake praćenih ptica i naslovi studija ostaju isti ako u rečniku nema prevoda.

## Provera

`node tests/prevod.mjs` iz foldera `web/` otvara engleske strane, prolazi kroz filtere, kartice, slojeve i tabele i pada ako nađe tekst bez prevoda. `--bez-globusa` preskače Globus kada nema mreže. Pokreni proveru kada dodaš tekst koji crta JavaScript, jer ga `--nedostaje` ne vidi.

Vrednost filtera i `<option>` mora da ima svoj `value`. Bez njega bi pregledač vratio prevedeni natpis i filter ne bi radio.

## Oznaka „(in Serbian)“

Veze ka stranama na .rs dobijaju `hreflang="sr"`, a `meni.css` na engleskoj strani dodaje oznaku „(in Serbian)“. Pravilo i izuzeci su u funkciji `serbian` u `web/portal/prevod.js`. Ne upisivati oznaku ručno u nov prevod.

Mali „jun“ i „jul“ su skraćenice („Jun“, „Jul“), a veliki „Jun“ i „Jul“ puni nazivi („June“, „July“).
