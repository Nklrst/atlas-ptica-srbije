"""Broj eBird lista (eventID) po polju i mesecu i po godini i mesecu. Poziva se ručno, koristi mrežu.

Prijava je jedna vrsta na jednoj listi, pa broj prijava zavisi i od dužine liste. Broj lista je broj obilazaka.
Isti skup, filteri i polja kao polja_meseci.py i godine.py. Čuva samo zbirove, bez oznaka lista.
Pokrenuti posle polja_meseci.py i godine.py: python -B alati/liste_ebird.py
"""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import gzip
import json
import time
from urllib.parse import parse_qs, urlencode, urlsplit

from godine import BASE, PARAMS, get
from putanje import GEO, RAD

PATH = GEO / 'liste-ebird.json'
PAGE = 1000  # GBIF ne vraća više vrednosti odjednom


def load():
    with gzip.open(GEO / 'polja-meseci.json.gz', 'rt', encoding='utf8') as f:
        cells = {k: r['total'] for k, r in json.load(f)['polja'].items()}
    months = {k: r['total'] for k, r in json.loads((GEO / 'godine-ebird.json').read_text('utf8'))['months'].items()}
    return cells, months


def check(d, cells, months):
    """Lista ima bar jednu prijavu, a jedna lista pripada jednom polju i jednom mesecu."""
    for name, lists, records in (('polja', d['polja'], cells), ('meseci', d['meseci'], months)):
        if lists.keys() != records.keys():
            raise ValueError('Nepotpun broj lista: ' + name)
        for k, n in lists.items():
            if type(n) is not int or not (0 < n <= records[k] if records[k] else n == 0):
                raise ValueError(f'Neispravan broj lista: {name} {k}')
    for m in range(1, 13):
        a = sum(n for k, n in d['polja'].items() if k.rsplit('-', 1)[1] == str(m))
        b = sum(n for k, n in d['meseci'].items() if int(k[5:]) == m)
        # Ista lista može da ima zapise sa obe strane granice polja, pa se dozvoljava zanemarljiva razlika.
        if abs(a - b) > b * .002:
            raise ValueError(f'Liste po poljima i godinama se ne slažu za mesec {m}: {a} i {b}')
    return d


def read():
    return check(json.loads(PATH.read_text('utf8')), *load())


def count(job):
    key, params, total = job
    url = BASE + 'occurrence/search?' + urlencode(dict(params, facet='eventId', facetLimit=PAGE), doseq=True)
    file = cache / (key + '.json')
    if not file.exists():
        lists = records = 0
        while True:
            time.sleep(.3)
            result = get(url + f'&facetOffset={lists}')
            page = result['facets'][0]['counts'] if result['facets'] else []
            lists += len(page)
            records += sum(x['count'] for x in page)
            if len(page) < PAGE:
                break
        if result['count'] != total or records != total:
            raise ValueError(f'{key}: {result["count"]} zapisa, {records} sa oznakom liste, a u preseku {total}')
        file.write_text(json.dumps(dict(url=url, liste=lists)), encoding='utf8')
    data = json.loads(file.read_text(encoding='utf8'))
    if data['url'] != url:
        raise ValueError(file)
    return key, data['liste']


def main():
    cells, months = load()
    with gzip.open(GEO / 'polja-ebird.json.gz', 'rt', encoding='utf8') as f:
        urls = {k.rsplit('-', 1)[0]: r['url'] for k, r in json.load(f)['cells'].items()}
    jobs = []
    for key, total in cells.items():
        cell, month = key.rsplit('-', 1)
        q = parse_qs(urlsplit(urls[cell]).query)
        if total:
            jobs.append((key, dict(PARAMS, year='2000,2025', month=month, **{k: q[k] for k in ('decimalLatitude', 'decimalLongitude')}), total))
    jobs += [(k, dict(PARAMS, year=k[:4], month=int(k[5:])), n) for k, n in months.items() if n]
    found = {}
    with ThreadPoolExecutor(4) as pool:
        for i, (key, n) in enumerate(pool.map(count, jobs), 1):
            found[key] = n
            if i % 200 == 0:
                print(i, 'od', len(jobs), flush=True)
    data = dict(preuzeto=datetime.now(timezone.utc).isoformat(timespec='seconds'),
                polja={k: found.get(k, 0) for k in sorted(cells)}, meseci={k: found.get(k, 0) for k in sorted(months)})
    check(data, cells, months)
    PATH.write_text(json.dumps(data, separators=(',', ':')) + '\n', encoding='utf8')
    print(sum(data['polja'].values()), sum(data['meseci'].values()))


if __name__ == '__main__':
    cache = RAD / 'liste' / datetime.now(timezone.utc).date().isoformat()
    cache.mkdir(parents=True, exist_ok=True)
    main()
