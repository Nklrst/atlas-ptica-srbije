"""Obnova prostornih oznaka i klasa Argosa samo pri promeni polaznog preseka."""
import csv
from datetime import datetime
import hashlib
import io
from itertools import groupby
import json
from urllib.request import urlopen

from gps_opis import SRC, countries

TARGET = SRC.with_name('provera.json')
ARGOS = {
    354: 'c65b34f5-3354-4f28-bda0-eba5bb1e7212',
    743: 'f0147626-8366-4b23-9a55-b2a76e75acbc',
    1073: '8405a4b2-f3dd-4c09-b84c-8c166a3961f8',
    1604: 'e7cc9b16-fb95-4185-aa03-4cac22e5e1c8',
}


def oznaka(doi, bird):
    data = [doi, bird['ime'], bird['od'], bird['do'], bird['t']]
    return hashlib.sha256(json.dumps(data, separators=(',', ':')).encode()).hexdigest()


def klase(move, birds):
    """Uparivanje sa originalnim događajima, isti format kao gps_movebank.py."""
    starts = {}
    rows = {b['ime']: {} for b in birds}
    url = f'https://datarepository.movebank.org/server/api/core/bitstreams/{ARGOS[move]}/content'
    with urlopen(url, timeout=120) as src:
        for row in csv.DictReader(io.TextIOWrapper(src, encoding='utf8')):
            name = row['individual-local-identifier']
            if name not in rows or row['visible'] != 'true' or not row['location-long']:
                continue
            time = datetime.fromisoformat(row['timestamp'][:19])
            day = round((time - starts.setdefault(name, time)).total_seconds() / 86400, 2)
            coords = (day, round(float(row['location-long']), 3), round(float(row['location-lat']), 3))
            if row['argos:lc'] not in ('0','1','2','3','A','B','Z'):
                raise ValueError('Nepoznata klasa Argosa')
            rows[name][coords] = row['argos:lc']
    return {b['ime']: ''.join(rows[b['ime']][tuple(x[:3])] for x in b['t']) for b in birds}


def main():
    data = json.loads(SRC.read_text(encoding='utf8'))
    sensors = json.loads((SRC.parents[2]/'podaci/prava/senzori.json').read_text(encoding='utf8'))
    where = countries()
    result = {}
    for g in data.values():
        by_group = {}
        for p in g['ptice']:
            doi = g['skupovi'][p['skup']]['url'].removeprefix('https://doi.org/')
            meta = sensors[doi]
            if meta['senzor'] == 'svetlost' or meta.get('uprosceno'):
                continue
            # Okean i more ostaju bez pripisane države.
            names = (where(x[1], x[2]) for x in p['t'])
            spans = [[name, sum(1 for _ in pts)] for name, pts in groupby(names)]
            info = {'drzave': spans}
            if meta.get('jedinke', {}).get(p['ime'], meta['senzor']) == 'argos':
                by_group.setdefault(doi, []).append(p)
            result[oznaka(doi,p)] = info
        for doi, birds in by_group.items():
            quality = klase(sensors[doi]['move'], birds)
            for p in birds:
                result[oznaka(doi,p)]['klase'] = quality[p['ime']]
    TARGET.write_text(json.dumps(result, ensure_ascii=False, sort_keys=True) + '\n', encoding='utf8')


if __name__ == '__main__':
    main()
