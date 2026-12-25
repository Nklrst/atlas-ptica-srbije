"""Drugi izvor prijava: iNaturalist preko GBIF-a. Čuva samo zbirove po polju, sezoni i mesecu.

Mreža i period su isti kao za eBird (polja 1/3° x 1/4°, RS i XK, 2000–2025).
Razlika u filteru: iNaturalist zapisi su uglavnom CC BY-NC, pa je ovaj sloj
samo za nekomercijalni sajt. Vrste iz registra osetljive.csv se ne čuvaju.
Pokretanje sa mrežom: python -B alati/prijave_inat.py
"""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import datetime, timezone
import gzip
import json
import math
from urllib.parse import urlencode

from godine import BASE, PARAMS, get
from putanje import GEO, PODACI

KEY = '50c9509d-22c7-4a22-a47d-8c48425ef4a7'
DOI = '10.15468/ab3s5x'
LICENSE = 'https://creativecommons.org/licenses/by-nc/4.0/legalcode'
PATH = GEO/'prijave-inat.json'
QUERY = {k: PARAMS[k] for k in ('country', 'classKey', 'basisOfRecord', 'hasCoordinate',
                                'hasGeospatialIssue', 'occurrenceStatus')} | dict(datasetKey=KEY, year='2000,2025')
SEASONS = ['prolece', 'leto', 'jesen', 'zima']
SEASON = [3, 3, 0, 0, 0, 1, 1, 2, 2, 2, 2, 3]
# Svih 68 nalaza iz januara 2010. potiče od dva posmatrača iz okoline Loznice, dodati su 2023. i nose
# datum aparata vraćenog na početak: seoska lasta, siva muharica i šumski zviždak „usred zime“, a
# snimci danju nose vreme 20–21 h. Pravi mesec se ne zna, pa ne ulaze ni u mapu ni u kalendar.
WRONG_DATE = (2010, 1)
# Položaj koji promašuje više od polovine polja ne može da se smesti u polje od 27 x 28 km.
MAX_M = 14000


def protected():
    with (PODACI/'registar'/'osetljive.csv').open(encoding='utf-8') as f:
        return {r['id'] for r in csv.DictReader(f)}


def matcher():
    """Prvo tačan naziv sa iNaturalista, zatim GBIF ključ. Tako beloguze ostaju razdvojene,
    a jastreb i još četiri vrste ne ispadaju zato što ih GBIF vodi samo do roda."""
    with (PODACI/'vrste.csv').open(encoding='utf-8-sig') as f:
        names = {r['naziv_lat'].lower(): r['id'] for r in csv.DictReader(f)}
    keys = json.loads((GEO/'gbif-kljucevi.json').read_text('utf8'))
    by_key = {str(v): k for k, v in keys.items() if v and k not in ('PS-0342', 'PS-0343')}

    def match(r):
        words = r['naziv'].split()
        # Ukrštene i domaće forme GBIF broji uz divlju vrstu. Gradski golub ima svoj profil.
        # Ukrštanje dve podvrste iste vrste (tri reči pre znaka) ostaje ta vrsta.
        if '×' in words[:3] or (words[0] != 'passer' and 'domesticus' in words):
            return None
        return names.get(' '.join(words[:2])) or by_key.get(str(r.get('speciesKey', '')))
    return match


def aggregate(rows, cells, match, hidden):
    """Svaki zapis ulazi tačno jednom: u zbir ili u jedan od razloga izuzeća."""
    out = dict(polja={}, meseci={}, izuzeto=Counter(), bez_mesta=Counter())
    unknown = Counter()
    for r in rows:
        pid, m = match(r), r.get('month')
        cell = f"{math.floor(r['decimalLongitude']*3)}-{math.floor(r['decimalLatitude']*4)}"
        if not pid:
            out['izuzeto']['bez profila'] += 1
            unknown[r['naziv']] += 1
        elif pid in hidden:
            out['izuzeto']['osetljiva vrsta'] += 1
        elif not m:
            out['izuzeto']['bez meseca'] += 1
        elif (r.get('year'), m) == WRONG_DATE:
            out['izuzeto']['neispravan datum'] += 1
        elif (r.get('coordinateUncertaintyInMeters') or 0) > MAX_M:
            out['izuzeto']['nepouzdan položaj'] += 1
            # iNaturalist retkim vrstama sam zamagli mesto. Bez ovog broja patka njorka bi izgledala kao da je niko nije prijavio.
            out['bez_mesta'][pid] += 1
        elif cell not in cells:
            out['izuzeto']['van mreže'] += 1
        else:
            seasons = out['polja'].setdefault(pid, {s: {} for s in SEASONS})
            s = seasons[SEASONS[SEASON[m-1]]]
            s[cell] = s.get(cell, 0) + 1
            out['meseci'].setdefault(pid, [0]*12)[m-1] += 1
    out['ukupno'] = len(rows)
    out['bez_profila'] = dict(unknown.most_common())
    out['izuzeto'] = dict(out['izuzeto'])
    out['bez_mesta'] = dict(sorted(out['bez_mesta'].items()))
    out['polja'] = dict(sorted(out['polja'].items()))
    out['meseci'] = dict(sorted(out['meseci'].items()))
    return out


def check(d):
    if d['doi'] != DOI or d['license'] != LICENSE or d['query'] != QUERY:
        raise ValueError('Promenjeni uslovi za iNaturalist presek')
    if sum(d['bez_mesta'].values()) != d['izuzeto'].get('nepouzdan položaj', 0) or d['bez_mesta'].keys() & protected():
        raise ValueError('Neusaglašene iNaturalist prijave bez tačnog mesta')
    shown = 0
    if d['polja'].keys() != d['meseci'].keys() or d['polja'].keys() & protected():
        raise ValueError('Neispravan spisak vrsta u iNaturalist preseku')
    for pid, months in d['meseci'].items():
        by_season = [sum(d['polja'][pid][s].values()) for s in SEASONS]
        if by_season != [sum(n for i, n in enumerate(months) if SEASON[i] == t) for t in range(4)]:
            raise ValueError('Neusaglašeni meseci i polja '+pid)
        shown += sum(months)
    if shown + sum(d['izuzeto'].values()) != d['ukupno']:
        raise ValueError('Nepotpun bilans iNaturalist prijava')
    return d


def vague(d):
    """Vrste kojima je iNaturalist zamaglio sve prijave. Bez napomene bi stajala nula, kao da ih niko nije video."""
    return {pid: n for pid, n in d['bez_mesta'].items() if pid not in d['meseci']}


def read():
    return check(json.loads(PATH.read_text('utf8')))


def fetch():
    url = BASE+'occurrence/search?'+urlencode(QUERY, doseq=True)
    head = get(url+'&limit=0&facet=verbatimScientificName&facetLimit=2000')
    names = {c['name']: c['count'] for c in head['facets'][0]['counts']}
    if sum(names.values()) != head['count']:
        raise ValueError('Zapisi bez izvornog naziva')

    def page(task):
        name, offset = task
        result = get(f'{url}&limit=300&offset={offset}&'+urlencode({'verbatimScientificName': name}))
        if result['count'] != names[name]:
            raise ValueError(f"{name}: {result['count']} umesto {names[name]}")
        return [dict(r, naziv=name) for r in result['results']]
    with ThreadPoolExecutor(6) as pool:
        rows = {r['key']: r for part in pool.map(page, [(n, o) for n, c in names.items() for o in range(0, c, 300)])
                for r in part}
    if len(rows) != head['count']:
        raise ValueError(f"Preuzeto {len(rows)} od {head['count']}")
    return list(rows.values())


def main():
    dataset = get(BASE+'dataset/'+KEY)
    if dataset['doi'] != DOI or dataset['license'].replace('http:', 'https:') != LICENSE:
        raise ValueError('Proveriti DOI i licencu skupa')
    result = aggregate(fetch(), grid(), matcher(), protected())
    result = dict(dataset=dataset['title'], doi=DOI, license=LICENSE, query=QUERY,
                  acquired=datetime.now(timezone.utc).isoformat(), **result)
    check(result)
    PATH.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    print(result['ukupno'], result['izuzeto'], len(result['meseci']), 'vrsta', result['bez_profila'])


def grid():
    with gzip.open(GEO/'polja-ebird.json.gz', 'rt', encoding='utf8') as f:
        return {k.rsplit('-', 1)[0] for k in json.load(f)['cells']}


if __name__ == '__main__':
    main()
