"""Politika za uvoz i pakovanje. Dozvola se vezuje za DOI i citat."""
import json
import re
from pathlib import Path

REGISTAR = json.loads((Path(__file__).resolve().parents[1] /
                       'podaci/prava/movebank.json').read_text(encoding='utf8'))
CC = 'https://creativecommons.org/'
TERMS = {'CC0': CC + 'publicdomain/zero/1.0/',
         'CC BY 4.0': CC + 'licenses/by/4.0/',
         'CC BY-NC 4.0': CC + 'licenses/by-nc/4.0/'}
NAMES = {
    'CC0': ('CC0 1.0 Universal', 'Creative Commons Zero v1.0 Universal', 'CC0', 'CC0 1.0'),
    'CC BY 4.0': ('Attribution 4.0 International', 'Creative Commons Attribution 4.0 International', 'CC BY 4.0'),
    'CC BY-NC 4.0': ('Creative Commons Attribution Non Commercial 4.0 International', 'CC BY-NC 4.0'),
}
SPDX = {'CC0': 'cc0-1.0', 'CC BY 4.0': 'cc-by-4.0', 'CC BY-NC 4.0': 'cc-by-nc-4.0'}


def doi(value):
    return re.sub(r'^(?:https://doi.org/|doi:)', '', value or '')


def licenca(rights):
    for code in ('CC0', 'CC BY 4.0'):
        if rights in NAMES[code]:
            return code
    return None


def dokaz(key):
    row = REGISTAR.get(key)
    if not row or row['dokaz'] != 'https://api.datacite.org/dois/' + key:
        return None
    # DataCite ponekad navodi i isto pravo u dodatnom tekstualnom polju.
    rights = row['prava']
    formal = [p for p in rights if set(p) != {'rights'}]
    if len(formal) != 1:
        return None
    for code, names in NAMES.items():
        if (all(p.get('rights') in names for p in rights)
                and formal[0].get('rightsIdentifier') == SPDX[code]
                and formal[0].get('rightsUri') == TERMS[code] + 'legalcode'):
            return code
    return None


def dozvoljen(item):
    key = doi(item.get('doi'))
    code = licenca(item.get('rights'))
    if not code or dokaz(key) != code:
        return False
    entry = REGISTAR[key]
    uri = item.get('uri')
    if uri is not None and uri not in (TERMS[code], TERMS[code].replace('https:', 'http:')):
        return False
    return (item.get('title') == entry['naslov'] and bool(entry['citat'])
            and (item.get('cite') or '').split('. Movebank')[0] == entry['citat'])


def dozvoljen_skup(s, *, sajt=False):
    """Provera već sastavljenog reda iz geografija/gps/movebank.json."""
    key = doi(s.get('url'))
    nc_site = sajt and key == '10.5441/001/1.335' and s.get('licenca') == 'CC BY-NC 4.0'
    return (s.get('url') == 'https://doi.org/' + key and
            (nc_site or licenca(s.get('licenca')) is not None) and s['licenca'] == dokaz(key)
            and s.get('izvor') == REGISTAR[key]['citat']
            and s.get('naslov') == REGISTAR[key]['naslov'].removeprefix('Data from: ').replace('Study ', '').strip('"'))


def filtriraj(data, *, sajt=False):
    """Vrati novu strukturu sa ispravljenim indeksima, bez upisa na disk."""
    out = {}
    for pid, group in data.items():
        sets = group['skupovi']
        mapping = {i: s for i, s in enumerate(sets) if dozvoljen_skup(s, sajt=sajt)}
        indices = {old: new for new, old in enumerate(mapping)}
        birds = []
        for bird in group['ptice']:
            i = bird['skup']
            if type(i) is not int or not 0 <= i < len(sets):
                raise ValueError(f'{pid} nema ispravan indeks skupa')
            if i in indices:
                birds.append(dict(bird, skup=indices[i]))
        if birds:
            out[pid] = dict(skupovi=list(mapping.values()), ptice=birds)
    return out
