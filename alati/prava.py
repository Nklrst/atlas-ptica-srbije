"""Offline registar. Bez izbora izvora proverava celovitost, ne odobrava paket."""
import argparse
import csv
import hashlib
from html import unescape
import json
import re
from collections import Counter
from datetime import date

from PIL import Image

from prava_gps import TERMS, dokaz, dozvoljen_skup, doi, filtriraj
from putanje import GEO, IZLAZ, PODACI

PRAVA = PODACI / 'prava'
USLOVI = {'CC0 1.0': TERMS['CC0'], 'CC BY 4.0': TERMS['CC BY 4.0'],
          'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/'}
KOD = {'cc0': 'CC0 1.0', 'cc-by': 'CC BY 4.0'}
S3 = 'https://inaturalist-open-data.s3.amazonaws.com/photos/'
INAT = 'https://www.inaturalist.org/'
SAJT = {'BB': 'CC BY 4.0', 'AV': 'CC BY 4.0', 'NE': 'javno dobro',
        'ANAGE': 'CC BY 3.0', 'USGS': 'javno dobro', 'SH18': 'CC0 1.0', 'WIKI': 'CC BY-SA 4.0',
        'IUCN': 'CC BY 4.0', 'EOX': 'CC BY-NC-SA 4.0', 'EOX-MAP': 'EOX Maps', 'WDPA': 'nekomercijalni prikaz',
        'NASA': 'NASA Earth', 'IBA-RS': 'urednički prikaz',
        'NATDA': 'CC BY 4.0', 'OFM': 'stil i ODbL', 'OSM': 'ODbL 1.0', 'JRC': 'Copernicus',
        'CESIUM': 'Apache-2.0 i druge', 'MAPLIBRE': 'BSD-3-Clause i druge'}
ALBUM = {k: SAJT[k] for k in ('BB', 'AV', 'NE')}


# Bez navedene licence: na sajt smeju samo pojedinačne činjenice uz navod izvora, nikad popis ni preuzimanje.
CINJENICE = {'EURING', 'JP20', 'WWT83'}


def redovi(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def indeks(path, key='id'):
    rows = redovi(path)
    result = {r[key]: r for r in rows}
    if not result or len(result) != len(rows) or '' in result:
        raise ValueError(f'Prazan ili dupliran ključ u {path.name}')
    return result


def zahtev(ok, message):
    if not ok:
        raise ValueError(message)


def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def dimenzije(path):
    with Image.open(path, formats=['JPEG']) as im:
        zahtev(im.width * im.height <= 85_000_000, 'Prevelik broj piksela')
        im.load()
        return im.size[::-1] if im.getexif().get(274) in (5, 6, 7, 8) else im.size


def proveri_foto(r, p):
    k = r['id']
    zahtev(re.fullmatch(r'PS-[0-9]{4}', k) and r['putanja'] == f'fotografije/{k}.jpg'
           and r['autor'].strip() and r['uslovi'] == USLOVI.get(r['licenca'], '-')
           and r['licenca'] in USLOVI, f'{k} putanja ili licenca')
    if k == 'PS-0090':
        name = 'MNHN-ZO-2012-171_Numenius_tenuirostris_Vieillot,_1817_Holotype_1.jpg'
        zahtev(r['licenca'] == 'CC BY-SA 4.0'
               and r['autor'] == 'Muséum national d’histoire naturelle, Paris, MNHN-ZO-2012-171 (holotip)'
               and r['izvor'] == 'https://commons.wikimedia.org/wiki/File:' + name
               and r['url'] == 'https://upload.wikimedia.org/wikipedia/commons/5/5a/' + name
               and r['sha256'] == '2dd1fc46182051efd762ce802b23b004b02034aa1aa993f0e12e4353337f4981',
               'PS-0090 MNHN')
    else:
        date.fromisoformat(p['datum'])
        zahtev(p['id'] == k and p['foto'].isdigit() and p['nalaz'].isdigit()
               and r['izvor'] == INAT + 'photos/' + p['foto']
               and r['nalaz'] == INAT + 'observations/' + p['nalaz']
               and re.fullmatch(re.escape(S3 + p['foto']) + r'/large\.(?:jpg|jpeg|JPG)', r['url'])
               and r['licenca'] == KOD.get(p['kod']) and r['autor'] == unescape(p['potpis'])
               and r['sha256'] == p['sha256'] and r['takson'] == p['takson']
               and min(int(p['sirina']), int(p['visina'])) > 0, f'{k} dokaz iNaturalist')
    path = IZLAZ / r['putanja']
    zahtev(sha(path) == r['sha256'], f'{k} SHA-256')
    zahtev(dimenzije(path) == (int(r['sirina_px']), int(r['visina_px'])), f'{k} dimenzije')


def fotografije():
    rows = indeks(PODACI / 'fotografije.csv')
    meta = indeks(PRAVA / 'inat.csv')
    zahtev(set(rows) == set(indeks(PODACI / 'vrste.csv')) == set(meta) | {'PS-0090'}
           and len(rows) == 413 and 'PS-0090' not in meta, 'Obuhvat fotografija')
    for k, r in rows.items():
        proveri_foto(r, meta.get(k))
    return rows


def kredit(r, izmene):
    zahtev(izmene.strip(), 'Nedostaje opis izmena')
    sa = ' Obrada se deli pod istom licencom CC BY-SA 4.0.' if r['licenca'] == 'CC BY-SA 4.0' else ''
    return f"{r['id']} · {r['takson']} · {r['autor']} · {r['izvor']} · {r['licenca']} {r['uslovi']} · {izmene}{sa}"


def izvori():
    rows = indeks(PRAVA / 'izvori.csv', 'sifra')
    for k, r in rows.items():
        date.fromisoformat(r['datum'])
        zahtev(r['dokaz'].startswith('https://') and r['uslov'].strip()
               and r['url'].startswith('https://') and r['naziv'].strip(), f'{k} dokaz')
        for product, allowed in [('sajt', SAJT), ('album', ALBUM)]:
            zahtev((r[product] == 'ČINJENICE') == (product == 'sajt' and k in CINJENICE)
                   and r[product] in ('DA', 'NE', 'ČINJENICE')
                   and (r[product] != 'DA' or allowed.get(k) == r['licenca']), f'{k} {product}')
    for k, r in indeks(PODACI / 'izvori.csv', 'sifra').items():
        zahtev(rows[k]['url'] == r['url'] and rows[k]['naziv'] == r['naziv'], f'{k} izmenjen izvor')
    for k, ident in [('BB', '10.6084/m9.figshare.27051040.v1'), ('AV', '10.6084/m9.figshare.16586228.v7')]:
        zahtev(rows[k]['dokaz'] == 'https://api.datacite.org/dois/' + ident
               and rows[k]['url'] == 'https://doi.org/' + ident, f'{k} DOI')
    for r in redovi(PODACI / 'osobine.csv'):
        zahtev(r['izvor'] in ('BB', 'AV') and rows[r['izvor']]['url'] == r['url'], 'Izvor osobine')
    sets = json.loads((GEO / 'skupovi.json').read_text(encoding='utf8'))
    zahtev({k for k in rows if k.startswith('gbif:')} == {'gbif:' + s[0] for s in sets}, 'GBIF skupovi')
    for key, name, ident, url in sets:
        r = rows['gbif:' + key]
        zahtev(r['naziv'] == name and r['url'] == 'https://doi.org/' + ident
               and url.replace('http:', 'https:') == TERMS[r['licenca']] + 'legalcode', key)
    return rows


def registar(product, izmene):
    zahtev(product in ('sajt', 'album'), 'Nepoznat proizvod')
    rows = izvori()
    result = {k: ' · '.join(filter(None, [r['naziv'], r['url'], r['licenca'], USLOVI.get(r['licenca']), r['uslov']]))
              for k, r in rows.items() if r[product] == 'DA'}
    photos = fotografije()
    result.update({'foto:' + k: kredit(r, izmene) for k, r in photos.items()})
    data = json.loads((GEO / 'gps/movebank.json').read_text(encoding='utf8'))
    for group in data.values():
        for s in group['skupovi']:
            key = doi(s['url'])
            code = dokaz(key)
            zahtev(code and code == s['licenca'], f'Nepotvrđen GPS skup {key}')
            if code == 'CC BY-NC 4.0' and product != 'sajt':
                continue
            zahtev(dozvoljen_skup(s, sajt=product=='sajt'), f'Izmena GPS skupa {key}')
            result['gps:' + key] = (f"{s['izvor']} · {'Movebank Data Repository' if key.startswith('10.5441/') else 'GBIF'} · {s['url']} · "
                                    f"{code} {TERMS[code]} · Izbor i proređivanje putanja, zaokruživanje.")
    safe = filtriraj(data, sajt=product=='sajt')
    print('Fotografije', dict(Counter(r['licenca'] for r in photos.values())))
    print('GPS po proveri licence', sum(len(g['ptice']) for g in safe.values()),
          'od', sum(len(g['ptice']) for g in data.values()), 'putanja')
    return result


def odaberi(allowed, keys):
    rejected = set(keys) - allowed.keys()
    zahtev(not rejected, 'Bez dozvole ili nepoznato: ' + ', '.join(sorted(rejected)))
    return [allowed[k] for k in keys]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--proizvod', choices=['sajt', 'album'], default='sajt')
    parser.add_argument('--izmene', default='Bez lokalnih izmena.')
    parser.add_argument('--foto', action='store_true', help='Dodaj sve proverene fotografije')
    parser.add_argument('kljucevi', nargs='*')
    args = parser.parse_args()
    try:
        allowed = registar(args.proizvod, args.izmene)
        keys = list(args.kljucevi)
        if args.foto:
            keys += sorted(k for k in allowed if k.startswith('foto:'))
        for line in odaberi(allowed, keys):
            print(line)
        print('Provereno izabranih izvora', len(keys))
    except (OSError, KeyError, ValueError) as exc:
        parser.error(str(exc))
