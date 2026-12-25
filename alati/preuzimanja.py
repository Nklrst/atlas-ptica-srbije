"""Tabele za preuzimanje: raspored vrsta po poljima, godine, obilasci, opis kolona i spisak na podaci.html.

SPISAK je jedino mesto na kome stoje sadržaj, licenca i kolone svake datoteke. Iz njega nastaju spisak na
strani „Metod i preuzimanje“, opis-kolona.csv i engleske verzije (alati/prevod.mjs). Izrada pada ako se
zaglavlje datoteke ne slaže sa spiskom. Bez mreže.
"""
import csv
from html import escape

import prijave_inat
from liste_ebird import read as read_lists
from portal_ebird import DOI, SEASONS

MONTHS = 'jan feb mar apr maj jun jul avg sep okt nov dec'.split()
MONTHS_EN = 'jan feb mar apr may jun jul aug sep oct nov dec'.split()
SEASON_NAMES = dict(zip(SEASONS, ('proleće', 'leto', 'jesen', 'zima')))
SEASON_EN = ('spring', 'summer', 'autumn', 'winter')

# Trajni arhiv eBird i iNaturalist tabela na Zenodu (alati/arhiv.py). Oznaka vodi na najnovije sačuvano izdanje.
ARCHIVE_DOI = '10.5281/zenodo.25585185'
# Ko skriva mora da se vidi: eBird (osam vrsta) ili mi. Tekst sme da tvrdi da prijave postoje samo uz broj veći od nule.
HIDDEN = 'Skriveno radi zaštite. Prijave skriva eBird. Vrsta je zabeležena u Srbiji.'
HIDDEN_INAT = 'Skriveno radi zaštite. Nalaze skrivamo mi. Vrsta je zabeležena u Srbiji.'
MERGED = 'Spojeno sa srodnom vrstom'
QUIET = 'Prijave po poljima postoje, ali ih skrivamo mi, radi zaštite ptica. Broj je zbir za sva polja.'
NONE = 'Nema prijava'

BY = '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'
NC = '<a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>'
SA = '<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>'
EBIRD = f'{BY}. Navedite Atlas ptica Srbije i eBird (EOD, <a href="https://doi.org/{DOI}">doi:{DOI}</a>).'
INAT = (f'{NC}, samo za nekomercijalnu upotrebu. Navedite Atlas ptica Srbije i iNaturalist '
        f'(<a href="https://doi.org/{prijave_inat.DOI}">doi:{prijave_inat.DOI}</a>).')
WIKI = f'{SA}. Navedite Atlas ptica Srbije i članak na Wikipediji iz kolone „clanak“.'

# kolona, engleski naziv, tip, opis. Tip „tekst“ i „spisak“ prevode se u engleskoj datoteci.
ID = ('id', 'id', 'oznaka', 'Oznaka profila na sajtu. Povezuje sve tabele.')
SR = ('naziv_sr', 'serbian_name', 'naziv', 'Srpski naziv vrste.')
LAT = ('naziv_lat', 'scientific_name', 'naziv', 'Naučni naziv vrste.')
EDITION = ('izdanje', 'edition', 'oznaka', 'Datum izrade i oznaka verzije sajta.')
CELL = ('polje', 'square', 'oznaka', 'Oznaka polja X-Y. Zapadna ivica je X/3, a južna Y/4 stepeni (WGS84). Polje je široko 1/3, a visoko 1/4 stepena, oko 27 × 28 km.')
EDGES = [('zapad', 'west', 'broj', 'Zapadna ivica polja, stepeni geografske dužine (WGS84).'),
         ('jug', 'south', 'broj', 'Južna ivica polja, stepeni geografske širine (WGS84).'),
         ('istok', 'east', 'broj', 'Istočna ivica polja, stepeni geografske dužine (WGS84).'),
         ('sever', 'north', 'broj', 'Severna ivica polja, stepeni geografske širine (WGS84).'),
         ('udeo_u_obuhvatu', 'share_in_coverage', 'broj', 'Koliki deo površine polja leži u obuhvatu mape, od 0 do 1.')]
SEASON = ('sezona', 'season', 'tekst', 'proleće = mart–maj, leto = jun–jul, jesen = avgust–novembar, zima = decembar–februar.')
YEAR = ('godina', 'year', 'broj', 'Godina posmatranja, od 2000. do 2025.')
MONTH = ('mesec', 'month', 'broj', 'Mesec posmatranja, od 1 do 12. Kada nema kolone godina, sabrane su sve godine od 2000. do 2025.')
NOTE = ('napomena', 'note', 'tekst', 'Razlog kada je broj prazan ili kada polja nisu navedena. Prazan broj nije nula.')
LISTS = 'Broj eBird lista (eventID), odnosno obilazaka. Jedna lista ima jednu ili više prijava.'
ALL_BIRDS = 'Prijave svih ptica, i onih bez profila na sajtu. Zato je zbir veći nego u meseci.csv.'


def monthly(what):
    return [(m, en, 'broj', f'{what} u tom mesecu. Nula znači da prijava nema, a prazno da je razlog u koloni „napomena“.')
            for m, en in zip(MONTHS, MONTHS_EN)]


def seasonal(name, english, text):
    return [(f'{name}_{s}', f'{english}_{en}', 'broj', text) for s, en in zip(SEASONS, SEASON_EN)]


SPISAK = {
    'meseci.csv': ('Prijave po vrsti i mesecu, eBird, zbir za 2000–2025.', EBIRD,
        [ID, SR, LAT, *monthly('Broj eBird prijava'), ('obuhvat', 'coverage', 'tekst', 'Izvor, teritorija, period i licenca zapisa.'), NOTE, EDITION]),
    'meseci-inaturalist.csv': ('Prijave po vrsti i mesecu, iNaturalist, zbir za 2000–2025.', INAT,
        [ID, SR, LAT, *monthly('Broj iNaturalist nalaza'), NOTE, EDITION]),
    'vrste-polja-ebird.csv': ('Prijave po vrsti, polju mape i sezoni, eBird. Isti brojevi kao na mapama. Za osetljive vrste raspored je skriven i stoji samo zbir.', EBIRD,
        [ID, LAT, CELL, SEASON, ('prijave', 'records', 'broj', 'Broj eBird prijava vrste. Polja i sezone bez prijava nisu navedeni. Za udeo podelite sa prijavama svih ptica iz pokrivenost-polja.csv.'), NOTE, EDITION]),
    'vrste-polja-inaturalist.csv': ('Prijave po vrsti, polju mape i sezoni, iNaturalist. Za osetljive vrste raspored je skriven i stoji samo zbir.', INAT,
        [ID, LAT, CELL, SEASON, ('prijave', 'records', 'broj', 'Broj iNaturalist nalaza vrste. Ne sabirati sa eBird prijavama, jer ista osoba može da prijavi istu pticu u oba.'), NOTE, EDITION]),
    'vrste-godine-ebird.csv': ('Prijave po vrsti, godini i mesecu, eBird.', EBIRD,
        [ID, LAT, YEAR, *monthly('Broj eBird prijava'), NOTE, EDITION]),
    'trud-ebird.csv': ('Prijave svih ptica i broj eBird lista po godini i mesecu. Imenilac za poređenje godina.', EBIRD,
        [YEAR, MONTH, ('prijave', 'records', 'broj', ALL_BIRDS), ('liste', 'checklists', 'broj', LISTS), EDITION]),
    'pokrivenost-polja.csv': ('Prijave svih ptica, broj vrsta i broj eBird lista po polju i sezoni.', EBIRD,
        [CELL, *EDGES, ('oblasti', 'regions', 'spisak', 'Oblasti Srbije koje polje seče.'),
         *seasonal('prijave', 'records', ALL_BIRDS), *seasonal('vrste', 'species', 'Broj vrsta sa bar jednom prijavom u toj sezoni, bez osam vrsta čije prijave eBird skriva.'),
         *seasonal('liste', 'checklists', LISTS), EDITION]),
    'polja-meseci.csv': ('Prijave svih ptica, broj vrsta i broj eBird lista po polju i mesecu.', EBIRD,
        [CELL, ('najblize_mesto', 'nearest_place', 'mesto', 'Mesto u polju ili najbliže mesto i strana sveta. Položaj mesta: GeoNames, CC BY 4.0.'), *EDGES, MONTH,
         ('prijave', 'records', 'broj', ALL_BIRDS), ('vrste', 'species', 'broj', 'Broj vrsta sa profilom na sajtu koje su tu prijavljene, bez osam vrsta čije prijave eBird skriva.'), ('liste', 'checklists', 'broj', LISTS), EDITION]),
    'praznine-vrste.csv': ('Redovne gnezdarice: broj prijava, procena brojnosti i oblasti gnežđenja.',
        f'Broj prijava: {BY}. Procene i oblasti su iz Crvene knjige (2018) i Kritičkog spiska (2015), koji ne navode uslove korišćenja. Citirajte te knjige, a za ponovno objavljivanje pitajte izdavače.',
        [ID, SR, LAT, ('prijave_ebird', 'ebird_records', 'broj', 'Broj eBird prijava, 2000–2025. Prazno kada je razlog u koloni „napomena“.'),
         ('procena_brojnosti', 'population_estimate', 'tekst', 'Procena sa jedinicom, najčešće gnezdeći parovi. Prazno znači da je nismo uneli.'),
         ('period_procene', 'estimate_period', 'tekst', 'Godine na koje se procena odnosi.'),
         ('gnezdjenje_po_oblastima', 'breeding_by_region', 'spisak', 'Broj oblasti za svaku ocenu gnežđenja iz Crvene knjige, stanje do 2016.'), NOTE, EDITION]),
    'zivot.csv': ('Opis ponašanja i zanimljivost za svaku vrstu.', WIKI,
        [ID, LAT, ('opis', 'description', 'tekst', 'Kratak opis života vrste, za ceo areal.'), ('zanimljivost', 'interesting_fact', 'tekst', 'Zanimljivost o vrsti.'),
         ('literatura', 'references', 'naziv', 'Rad na koji se članak poziva. Nismo ga posebno proveravali.'), ('clanak', 'article', 'naziv', 'Naslov članka na engleskoj Wikipediji.'),
         ('revizija', 'revision', 'oznaka', 'Broj verzije članka. Verziju otvara en.wikipedia.org/w/index.php?oldid=broj.'), ('datum', 'date', 'datum', 'Datum te verzije članka.'), EDITION]),
    'izgled.csv': ('Opis izgleda i boje za svaku vrstu.', WIKI,
        [ID, LAT, ('opis', 'description', 'tekst', 'Kratak opis izgleda.'), ('boje', 'colours', 'spisak', 'Boje koje ptica negde ima, i na kljunu ili nogama, bar kod jednog pola ili uzrasta.'),
         ('clanak', 'article', 'naziv', 'Naslov članka na engleskoj Wikipediji.'), ('revizija', 'revision', 'oznaka', 'Broj verzije članka. Verziju otvara en.wikipedia.org/w/index.php?oldid=broj.'), ('datum', 'date', 'datum', 'Datum te verzije članka.'), EDITION]),
    'zivotni-vek.csv': ('Najveća starost, smrtnost i način gnežđenja, za ceo areal.',
        'AnAge: <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>. Storchová i Hořák (2018): CC0. Navedite Atlas ptica Srbije i oba izvora.',
        [ID, LAT, ('divlja_god', 'wild_years', 'broj', 'Najveća starost divlje ptice u godinama. AnAge.'), ('zatoceno_god', 'captive_years', 'broj', 'Najveća starost u zatočeništvu u godinama. AnAge.'),
         ('nepoznato_god', 'unknown_origin_years', 'broj', 'Najveća starost ptice nepoznatog porekla u godinama. AnAge.'), ('anage_takson', 'anage_taxon', 'naziv', 'Naziv vrste u bazi AnAge.'),
         ('zbirno_god', 'review_years', 'broj', 'Najveća starost iz zbirnog pregleda literature u godinama. Storchová i Hořák.'), ('smrtnost_pct', 'adult_mortality_pct', 'broj', 'Godišnja smrtnost odraslih u procentima. Storchová i Hořák.'),
         ('jos_god', 'further_years', 'broj', 'Koliko prosečna odrasla ptica još poživi, u godinama. Naš račun iz smrtnosti m: (2 − m) / 2m.'), ('prvo_gnezdjenje', 'first_breeding_year', 'broj', 'Starost pri prvom gnežđenju u godinama.'),
         ('gnezdjenje', 'nesting', 'šifra', 'S = odvojeni parovi, SC = rasuta kolonija, C = kolonija. Zarez odvaja više načina.'), ('van_gnezdjenja', 'outside_breeding', 'šifra', 'SO = sama, PA = u paru, GR = u jatu. Zarez odvaja više načina.'),
         ('teritorija', 'territorial', 'šifra', '1 = brani teritoriju, 0 = ne brani.'), ('partneri', 'mating_system', 'šifra', 'M = jedan partner u sezoni, PG = mužjak sa više ženki, PA = ženka sa više mužjaka, PM = bez stalnog para. Zarez odvaja više načina.'),
         ('crte_takson', 'traits_taxon', 'naziv', 'Naziv vrste u radu Storchová i Hořák.'), ('napomena', 'note', 'tekst', 'Upozorenje uz podatak o starosti.'), EDITION]),
    'seobe-izvori.csv': ('Zbirke na GBIF-u od kojih je napravljeno poređenje regiona.', 'Svaka zbirka ima svoju licencu, CC0 ili CC BY. Navedena je na strani zbirke.',
        [('izdavač', 'publisher', 'naziv', 'Ustanova koja objavljuje zbirku.'), ('zbirka', 'dataset', 'naziv', 'Naziv zbirke.'), ('doi', 'doi', 'oznaka', 'DOI zbirke, za citiranje.'), ('GBIF', 'gbif', 'oznaka', 'Strana zbirke na GBIF-u.'),
         ('dec_feb', 'dec_feb', 'broj', 'Korišćeni zapisi od decembra do februara.'), ('maj_jul', 'may_jul', 'broj', 'Korišćeni zapisi od maja do jula.')]),
    'obrazac-terenski-popis.csv': ('Prazan obrazac za vaš popis, sa dva izmišljena primera.', 'Popunjavate ga svojim podacima i sami birate licencu.', None),
    'izdanje.json': ('Verzija, vreme upita i bilans prijava.', 'Prateći podaci uz tabele.', None),
    'opis-kolona.csv': ('Značenje svake kolone i šifre u ovim tabelama.', 'Prateći podaci uz tabele.', [
        ('fajl', 'file', 'oznaka', 'Naziv datoteke.'), ('kolona', 'column', 'oznaka', 'Naziv kolone u datoteci.'), ('kolona_en', 'column_sr', 'oznaka', 'Naziv iste kolone u verziji na drugom jeziku.'),
        ('tip', 'type', 'tekst', 'Vrsta vrednosti: broj, tekst, naziv, oznaka, šifra, datum, mesto ili spisak odvojen tačkom i zarezom.'), ('opis', 'description', 'tekst', 'Značenje kolone, jedinica i šifre.')]),
}


def write_csv(path, header, lines):
    with path.open('w', encoding='utf-8-sig', newline='') as f:
        out = csv.writer(f)
        out.writerow(header)
        out.writerows(lines)


def header(name):
    return [c[0] for c in SPISAK[name][2]]


def write(dst, name, lines):
    write_csv(dst / name, header(name), lines)


def cells_of(rows, cells, quiet, blank, version):
    """Vrsta × polje × sezona. Osetljive vrste imaju samo zbir po sezoni za celu mrežu."""
    for r in rows:
        pid = r['id']
        found = cells.get(pid, {})
        totals = {s: sum(found.get(s, {}).values()) for s in SEASONS}
        if pid in blank:
            yield [pid, r['latin'], '', '', '', blank[pid], version]
        elif not sum(totals.values()):
            yield [pid, r['latin'], '', '', 0, NONE, version]
        elif pid in quiet:
            for s in SEASONS:
                yield [pid, r['latin'], '', SEASON_NAMES[s], totals[s], QUIET if totals[s] else NONE, version]
        else:
            for s in SEASONS:
                for cell, n in sorted(found.get(s, {}).items()):
                    if n:
                        yield [pid, r['latin'], cell, SEASON_NAMES[s], n, '', version]


def build(dst, rows, geo, inat, years, series, protected, merged, version):
    """Tabele kojih ranije nije bilo. rows su dokumentovani profili."""
    quiet = set(geo['tiho'])
    lists = read_lists()
    hidden = {pid: HIDDEN for pid in protected}
    hidden_inat = {pid: HIDDEN_INAT for pid in protected}
    ebird = {pid: {s: {c: sum(n for _, n in pairs) for c, pairs in cells.items()} for s, cells in zip(SEASONS, b['s'])}
             for pid, b in geo['birds'].items()}
    write(dst, 'vrste-polja-ebird.csv', cells_of(rows, ebird, quiet, hidden | {pid: MERGED for pid in merged}, version))
    write(dst, 'vrste-polja-inaturalist.csv', cells_of(rows, inat['polja'], quiet, hidden_inat, version))
    write(dst, 'meseci-inaturalist.csv',
          [[r['id'], r['name'], r['latin'], *(['']*12 if r['id'] in hidden else r['i']), hidden_inat.get(r['id'], ''), version] for r in sorted(rows, key=lambda r: r['name'])])
    blank = hidden | {pid: MERGED for pid in merged}
    lines = []
    for r in rows:
        if r['id'] in blank:
            lines.append([r['id'], r['latin'], '', *['']*12, blank[r['id']], version])
        elif not sum(series[r['id']]):
            lines.append([r['id'], r['latin'], '', *[0]*12, NONE, version])
        else:
            lines += [[r['id'], r['latin'], 2000 + y, *series[r['id']][y*12:y*12+12], '', version] for y in range(26)]
    write(dst, 'vrste-godine-ebird.csv', lines)
    write(dst, 'trud-ebird.csv', [[int(k[:4]), int(k[5:]), n, lists['meseci'][k], version]
                                  for k, n in zip(sorted(lists['meseci']), years['total'], strict=True)])


def size(n):
    return f'{n / 1e6:.1f} MB'.replace('.', ',') if n >= 1e6 else f'{max(1, round(n / 1e3))} kB'


def finish(dst):
    """Opis kolona i spisak na podaci.html, kada su sve datoteke napisane."""
    write(dst, 'opis-kolona.csv', [[name, *c] for name, (_, _, columns) in SPISAK.items() for c in columns or ()])
    present = {p.name for p in dst.glob('*.csv')} | {'izdanje.json'}
    if present != set(SPISAK):
        raise ValueError(f'Spisak preuzimanja nije potpun: {present ^ set(SPISAK)}')
    for name, (_, _, columns) in SPISAK.items():
        if columns:
            with (dst / name).open(encoding='utf-8-sig', newline='') as f:
                if next(csv.reader(f)) != header(name):
                    raise ValueError('Zaglavlje se ne slaže sa opisom kolona: ' + name)
    body = ''.join(f'<tr><th scope="row"><a href="{name}" download>{escape(name)}</a><small>{size((dst / name).stat().st_size)}</small></th>'
                   f'<td>{text}</td><td>{terms}</td></tr>' for name, (text, terms, _) in SPISAK.items())
    page = dst / 'podaci.html'
    html = page.read_text(encoding='utf-8')
    if html.count('<!--preuzimanja-->') != 1:
        raise ValueError('Nema mesta za spisak preuzimanja')
    page.write_text(html.replace('<!--preuzimanja-->', body), encoding='utf-8', newline='\n')
