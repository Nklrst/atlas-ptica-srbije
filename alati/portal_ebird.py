"""Zasebne, datirane agregacije jednog skupa za vremenski niz i 2D atlas."""
import gzip
import json
from urllib.parse import parse_qs, urlsplit

from godine import BASE, KEY, PARAMS
from dopuna_ebird import read_extra, check_partition, NAMES
from putanje import GEO

SEASONS = ['prolece', 'leto', 'jesen', 'zima']
BY = 'https://creativecommons.org/licenses/by/4.0/legalcode'
DOI = '10.15468/aomfnb'
# Van registra profila, uz zasebno izuzeće za nerazdvojive beloguze.
EXCLUDED = dict(zip('2479798 2493660 9326020 9770031 9606290 2479977 2495688 5231235 9451184 2493633 2495494 2473341 5959231'.split(),
                    ['Melopsittacus undulatus','Estrilda astrild','Gallus gallus','Agapornis roseicollis',
                     'Meleagris gallopavo','Nymphicus hollandicus','Streptopelia roseogrisea',
                     'Oenanthe hispanica (širi takson)','Pavo cristatus','Taeniopygia guttata',
                     'Geopelia cuneata','Numida meleagris','Ara ararauna'], strict=True))


def audit_keys(rows, ids):
    valid=set(ids.values())
    check(len(valid)==len(ids),'Dva profila sa istim ključem')
    unassigned={}
    for row in rows.values():
        for key,count in row['species'].items():
            if key not in valid:
                check(key in EXCLUDED,'Nepovezan GBIF ključ '+key)
                unassigned[key]=unassigned.get(key,0)+count
    return unassigned


def check(condition, key):
    if not condition:
        raise ValueError(key)


def keys():
    lookup = json.loads((GEO/'gbif-kljucevi.json').read_text(encoding='utf8'))
    # GBIF spaja podvrstu sa širim taksonom. Nema dokaza za preraspodelu
    # u agregatima po speciesKey. Obe isključiti iz ovih posebnih poređenja.
    return {k:str(v) for k,v in lookup.items() if v and k not in ('PS-0342','PS-0343')}


def load_grid(geo):
    with gzip.open(GEO/'polja-ebird.json.gz','rt',encoding='utf8') as f:
        dataset = json.load(f)
    source = dataset['dataset']
    check(source[0]==KEY and source[2]==DOI and source[3].replace('http:', 'https:') == BY, 'EOD')
    check(set(geo['urls'])==set(dataset['cells']), 'nepotpuna mreža')
    ids = keys()
    extra = read_extra()
    audit_keys(dataset['cells'],ids)
    check_partition(dataset['cells'],extra['cells'],'polje')
    geo['verbatim'] = NAMES
    geo['javno'] = True
    by_code = {key:pid for pid,key in ids.items()}
    labels = list(geo['birds'])
    indices = {pid:i for i,pid in enumerate(labels)}
    geo['taxa'] = [geo['birds'][pid]['n'][1] + (' · GBIF, izvorni naziv' if pid in NAMES else ' · GBIF ' + ids.get(pid,'–')) for pid in labels]
    geo['ds'] = [source]
    geo['izvorPrijava'] = 'eBird'
    for b in geo['birds'].values():
        b['s'] = [{},{},{},{}]
    for name, record in dataset['cells'].items():
        cell, season = name.rsplit('-',1)
        t = SEASONS.index(season)
        original = parse_qs(urlsplit(geo['urls'][name]).query)
        url = record['url']
        params = parse_qs(urlsplit(url).query)
        expected = {k:v if isinstance(v,list) else [str(v)] for k,v in PARAMS.items()}
        expected.update(year=['2000,2025'])
        for field in ('decimalLatitude','decimalLongitude','month'):
            expected[field]=original[field]
        check(url.startswith(BASE+'occurrence/search?') and params==expected,name)
        geo['urls'][name] = url
        for key,n in record['species'].items():
            check(type(n) is int and n>0,name)
            if key in by_code:
                pid = by_code[key]
                geo['birds'][pid]['s'][t][cell] = [[indices[pid], n]]
        for pid,n in extra['cells'].get(name,{}).items():
            pairs = geo['birds'][pid]['s'][t].setdefault(cell,[[indices[pid],0]])
            pairs[0][1] += n
    return geo


def load_years(rows):
    series = json.loads((GEO/'godine-ebird.json').read_text(encoding='utf8'))
    check(series['params']==PARAMS and series['doi']==DOI and series['license'].replace('http:', 'https:')==BY, 'licenca EOD')
    months=series['months']
    extra=read_extra()
    check_partition(months,extra['months'],'mesec')
    dates=[f'{y}-{m:02}' for y in range(2000,2026) for m in range(1,13)]
    check(sorted(months)==dates, 'nedostaju meseci')
    ids=keys()
    excluded=audit_keys(months,ids)
    for b in rows:
        k = ids.get(b['id'])
        if k or b['id'] in NAMES:
            b['years']=[months[d]['species'].get(k,0) + extra['months'].get(d,{}).get(b['id'],0) for d in dates]
    return dict(total=[months[d]['total'] for d in dates], doi=DOI,
                excluded={EXCLUDED[k]:v for k,v in excluded.items()}, recovered=extra['counts'],
                start=min(x['acquired'] for x in months.values()), end=max(extra['acquired'],max(x['acquired'] for x in months.values())))
