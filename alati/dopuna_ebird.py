"""Dopuna samo za potvrđene izvorne nazive bez speciesKey. Čuva samo agregate."""
import gzip
import json
import time
from datetime import datetime, timezone
from collections import Counter
from urllib.parse import urlencode, urlsplit, parse_qs
from godine import PARAMS, BASE, get
from putanje import GEO

NAMES = {'PS-0084':'Thinornis dubius', 'PS-0163':'Botaurus minutus',
         'PS-0189':'Astur gentilis', 'PS-0284':'Cecropis rufula', 'PS-0187':'Tachyspiza brevipes'}
PATH = GEO/'dopuna-ebird.json'


def check_partition(source, extra, label):
    if set(extra) - set(source):
        raise ValueError(label+' van obuhvata')
    for key, row in source.items():
        added = extra.get(key, {})
        if any(pid not in NAMES or type(n) is not int or n <= 0 for pid,n in added.items()):
            raise ValueError('Neispravna dopuna '+key)
        if sum(row['species'].values()) + sum(added.values()) != row['total']:
            raise ValueError(f'Neobjašnjena razlika {label} {key}, obnoviti dopuna_ebird.py')


def read_extra():
    d = json.loads(PATH.read_text('utf8'))
    if d['names'] != NAMES or d['params'] != PARAMS:
        raise ValueError('Promenjeni uslovi dopune')
    for key in ('months','cells'):
        if sum((Counter(x) for x in d[key].values()), Counter()) != Counter(d['counts']):
            raise ValueError('Neusaglašena dopuna '+key)
    return d


def fetch():
    cells = json.load(gzip.open(GEO/'polja-ebird.json.gz'))['cells']
    months = json.loads((GEO/'godine-ebird.json').read_text('utf8'))['months']
    boxes = {}
    for key,row in cells.items():
        q = parse_qs(urlsplit(row['url']).query)
        x,X = map(float,q['decimalLongitude'][0].split(','))
        y,Y = map(float,q['decimalLatitude'][0].split(','))
        for m in q['month']:
            boxes.setdefault(int(m),[]).append((key,x,X,y,Y))
    data = dict(names=NAMES,params=PARAMS,months={},cells={},counts=Counter(),queries={})
    seen = set()
    for pid, name in NAMES.items():
        query = dict(PARAMS,year='2000,2025',verbatimScientificName=name,limit=300,
                     facet=['verbatimScientificName','speciesKey'])
        url = BASE+'occurrence/search?'+urlencode(query,doseq=True)
        data['queries'][pid] = url
        offset = 0
        while True:
            time.sleep(.35)
            j = get(url+'&offset='+str(offset))
            facets = {f['field']:f['counts'] for f in j['facets']}
            if j['count'] and facets.get('VERBATIM_SCIENTIFIC_NAME') != [dict(name=name.lower(), count=j['count'])]:
                raise ValueError(name)
            for r in j['results']:
                offset += 1
                if r.get('speciesKey') is not None:
                    continue
                if r['key'] in seen or r['taxonRank']!='GENUS' or r['genus']!=name.split()[0]:
                    raise ValueError('Nejednoznačna dopuna '+pid)
                seen.add(r['key'])
                m = r['month']
                date = f"{r['year']}-{m:02}"
                match = [c for c,x,X,y,Y in boxes[m] if x<=r['decimalLongitude']<=X and y<=r['decimalLatitude']<=Y]
                if len(match)!=1:
                    raise ValueError('Neodređeno polje '+pid)
                data['months'].setdefault(date,Counter())[pid]+=1
                data['cells'].setdefault(match[0],Counter())[pid]+=1
                data['counts'][pid]+=1
            if j['endOfRecords']:
                if offset!=j['count']:
                    raise ValueError('Nepotpun odgovor '+pid)
                break
            if not j['results']:
                raise ValueError('Prekinuto listanje '+pid)
        print(pid,name,data['counts'][pid],flush=True)
    check_partition(months,data['months'],'mesec')
    check_partition(cells,data['cells'],'polje')
    data['acquired']=datetime.now(timezone.utc).isoformat()
    tmp=PATH.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=1,sort_keys=True)+'\n','utf8')
    tmp.replace(PATH)


if __name__=='__main__':
    fetch()
