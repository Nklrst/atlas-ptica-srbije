"""Presek po polju i mesecu za mapu „Gde su potrebni posmatrači“ (ucestvujte.html). Poziva se ručno, koristi mrežu.

Isti skup, filteri i polja kao polja_ebird.py, samo je sezona razdvojena na mesece.
Zbir meseci mora biti jednak sezonskom preseku, pa ga pokrenuti posle polja_ebird.py i dopuna_ebird.py.
"""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import gzip
import json
import time
from urllib.parse import parse_qs, urlencode, urlsplit

from dopuna_ebird import NAMES, read_extra
from godine import BASE, PARAMS, get
from putanje import GEO, RAD

PATH = GEO / 'polja-meseci.json.gz'


def check(seasons, months, extra, extra_months):
    """Meseci jedne sezone moraju dati isti ukupan broj i isti broj po vrsti.

    U javnom repozitorijumu vrste čija mesta ne otkrivamo nemaju svoj broj po mesecu, nego samo zajednički
    `skriveno`: [broj vrsta, broj prijava] (alati/javni_repo.py). Tada mora da se složi njihov zbir.
    """
    for name, record in seasons.items():
        cell = name.rsplit('-', 1)[0]
        own = [f'{cell}-{m}' for m in parse_qs(urlsplit(record['url']).query)['month']]
        species = sum((Counter(months[k]['species']) for k in own), Counter())
        added = sum((Counter(extra_months.get(k, {})) for k in own), Counter())
        season, season_added = Counter(record['species']), Counter(extra['cells'].get(name, {}))
        hidden = sum(months[k].get('skriveno', (0, 0))[1] for k in own)
        if hidden:
            # Vidljive vrste se i dalje porede jedna po jedna, a skrivene samo zbirno.
            rest = sum(n for k, n in season.items() if k not in species) + sum(n for k, n in season_added.items() if k not in added)
            if rest != hidden:
                raise ValueError(f'Skrivene vrste se ne slažu: {name}')
            season = Counter({k: n for k, n in season.items() if k in species})
            season_added = Counter({k: n for k, n in season_added.items() if k in added})
        if sum(months[k]['total'] for k in own) != record['total'] or species != season:
            raise ValueError(f'Meseci i sezona se ne slažu: {name}')
        if added != season_added:
            raise ValueError(f'Dopuna se ne slaže: {name}')


def query(job):
    key, params = job
    url = BASE + 'occurrence/search?' + urlencode(params, doseq=True)
    file = cache / (key + '.json')
    if not file.exists():
        time.sleep(.3)
        result = get(url)
        counts = {x['name']: x['count'] for f in result['facets'] for x in f['counts']}
        file.write_text(json.dumps(dict(url=url, total=result['count'], species=counts)), encoding='utf8')
    data = json.loads(file.read_text(encoding='utf8'))
    if data.pop('url') != url:
        raise ValueError(file)
    return key, data


def renamed(boxes):
    """Zapisi pod novim rodom nemaju oznaku vrste, pa se čitaju pojedinačno (v. dopuna_ebird.py)."""
    result = {}
    for pid, name in NAMES.items():
        base = {k: v for k, v in PARAMS.items() if not k.startswith('facet')}
        offset = 0
        while True:
            time.sleep(.35)
            page = get(BASE + 'occurrence/search?' + urlencode(dict(
                base, year='2000,2025', verbatimScientificName=name, limit=300, offset=offset), doseq=True))
            for r in page['results']:
                if r.get('speciesKey') is None:
                    cell = [c for c, x, X, y, Y in boxes if x <= r['decimalLongitude'] <= X and y <= r['decimalLatitude'] <= Y]
                    if len(cell) != 1:
                        raise ValueError('Neodređeno polje ' + pid)
                    result.setdefault(f'{cell[0]}-{r["month"]}', Counter())[pid] += 1
            offset += len(page['results'])
            if page['endOfRecords']:
                break
    return result


if __name__ == '__main__':
    cache = RAD / 'polja-meseci' / datetime.now(timezone.utc).date().isoformat()
    cache.mkdir(parents=True, exist_ok=True)
    with gzip.open(GEO / 'polja-ebird.json.gz', 'rt', encoding='utf8') as f:
        seasons = json.load(f)['cells']
    months, jobs, boxes = {}, [], {}
    for name, record in seasons.items():
        cell = name.rsplit('-', 1)[0]
        q = parse_qs(urlsplit(record['url']).query)
        area = {k: q[k] for k in ('decimalLatitude', 'decimalLongitude')}
        boxes[cell] = (*map(float, q['decimalLongitude'][0].split(',')), *map(float, q['decimalLatitude'][0].split(',')))
        for m in q['month']:
            if record['total']:
                jobs.append((f'{cell}-{m}', dict(PARAMS, year='2000,2025', month=m, **area)))
            else:
                months[f'{cell}-{m}'] = dict(total=0, species={})
    with ThreadPoolExecutor(3) as pool:
        for i, (key, value) in enumerate(pool.map(query, jobs), 1):
            months[key] = value
            if i % 200 == 0:
                print(i, 'od', len(jobs), flush=True)
    extra = renamed([(c, *b) for c, b in boxes.items()])
    check(seasons, months, read_extra(), extra)
    data = dict(preuzeto=datetime.now(timezone.utc).isoformat(timespec='seconds'),
                polja={k: months[k] for k in sorted(months)}, dopuna={k: dict(extra[k]) for k in sorted(extra)})
    PATH.write_bytes(gzip.compress(json.dumps(data, separators=(',', ':')).encode(), mtime=0))
    print(len(months), sum(r['total'] for r in months.values()), PATH.stat().st_size)
