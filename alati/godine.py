"""Opcioni zasebni vremenski niz. Samo javni zbirni GBIF odgovori za eBird, bez koordinata."""
from datetime import datetime, timezone
import json
import time
import urllib.request
from urllib.parse import urlencode
from urllib.error import HTTPError, URLError

from putanje import RAD, GEO

KEY = '4fa7b334-ce0d-4e88-aaae-2e0c138d049e'
BASE = 'https://api.gbif.org/v1/'
PARAMS = dict(country=['RS', 'XK'], classKey=212, basisOfRecord='HUMAN_OBSERVATION',
              hasCoordinate='true', hasGeospatialIssue='false', occurrenceStatus='PRESENT',
              license=['CC0_1_0', 'CC_BY_4_0'], datasetKey=KEY, facet='speciesKey', facetLimit=1000, limit=0)


def get(url):
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent':'PticeSrbije/1.0 (monthly statistics)'})
            with urllib.request.urlopen(req, timeout=40) as res:
                return json.load(res)
        except HTTPError as e:
            if e.code != 429 and e.code < 500:
                raise
            time.sleep(max(int(e.headers.get('Retry-After','0')), 10 * (attempt + 1)))
        except (URLError, TimeoutError):
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(url)


def main():
    dataset = get(BASE+'dataset/'+KEY)
    if dataset['license'].replace('http://','https://') != 'https://creativecommons.org/licenses/by/4.0/legalcode':
        raise ValueError('Proveriti licencu skupa')
    now = datetime.now(timezone.utc)
    folder = RAD/'godine'/now.date().isoformat()
    folder.mkdir(exist_ok=True,parents=True)
    result = dict(dataset=dataset['title'], doi=dataset['doi'], license=dataset['license'],
                  method=BASE+'occurrence/search?', params=PARAMS, months={})
    for year in range(2000,2026):
        for m in range(1,13):
            date = f'{year}-{m:02}'
            file = folder/(date+'.json')
            url = result['method'] + urlencode(dict(PARAMS,year=year,month=m),doseq=True)
            if not file.exists():
                time.sleep(.45)
                obj=dict(url=url, response=get(url), acquired=datetime.now(timezone.utc).isoformat())
                file.write_text(json.dumps(obj),encoding='utf8')
            saved = json.loads(file.read_text(encoding='utf8'))
            if saved['url'] != url:
                raise ValueError(file)
            j = saved['response']
            counts = j['facets'][0]['counts'] if j['facets'] else []
            mapped = {r['name']: r['count'] for r in counts}
            if len(counts)>=1000 or len(mapped)!=len(counts) or sum(mapped.values())>j['count']:
                raise ValueError(date)
            result['months'][date]=dict(total=j['count'], species=mapped, acquired=saved['acquired'])
        print(year,flush=True)
    target = GEO/'godine-ebird.json'
    temp = folder/'gotovo.json'
    temp.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    temp.replace(target)


if __name__=='__main__':
    main()
