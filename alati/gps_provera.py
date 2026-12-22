"""Provera prikaza putanja. Bez mreže, promene izvora ili izbora licence."""
from collections import Counter, defaultdict
from datetime import date, timedelta
import json
import math
from statistics import median

from gps_opis import ROOT, km
from gps_prilozi import TARGET, oznaka

SENZORI = ROOT / 'podaci/prava/senzori.json'


def udaljenost(a, b):
    return km(a[1:3], b[1:3])


def nedelje(points, start, meta, stats):
    """Po jedna izvorna procena blizu medijane za dovoljno saglasne nedelje."""
    groups = defaultdict(list)
    for p in points:
        dt = start + timedelta(days=int(p[0]))
        if p[2] == meta.get('null_lat'):
            stats['nepoznata širina'] += 1
        elif dt.month in (3, 9) or (dt.month in (4, 10) and dt.day <= 15):
            stats['ravnodnevica'] += 1
        elif meta['move'] == 3700 and 5 <= dt.month <= 7:
            # Kod škotskog petlovana zaklanjanje svetla tokom gnežđenja
            # daje prividne odlaske na jug. Ovaj period ne tumačimo kao put.
            stats['nesigurna letnja procena'] += 1
        else:
            groups[int(p[0] // 7)].append(p)
    result = []
    for group in groups.values():
        center = (median(p[1] for p in group), median(p[2] for p in group))
        distances = [km(center, p[1:3]) for p in group]
        if len(group) < 5 or sum(d <= 300 for d in distances) < len(group) * .6:
            stats['rasuti ili retki položaji'] += len(group)
            continue
        result.append(group[distances.index(min(distances))])
        stats['nedeljno sažimanje'] += len(group)-1
    return result


def proredi(points, method, stats):
    """Prvo izolovani skokovi tamo i nazad, zatim provera brzine suseda."""
    if method == 'argos':
        # Jedna loša tačka na samom početku može da istisne prve dobre
        # položaje. Odbaci usamljenu procenu ako u pet dana postoji uzorak
        # za poređenje, ali joj nijedan sused nije bliži od 600 km.
        supported = []
        for i, p in enumerate(points):
            neighbors = [q for q in points[max(0,i-2):i+3] if 0 < abs(q[0]-p[0]) <= 5]
            if neighbors and all(udaljenost(p,q) > 600 for q in neighbors):
                stats['bez obližnje potvrde Argos'] += 1
            else:
                supported.append(p)
        points = supported
    kept = []
    for point in points:
        kept.append(point)
        while method == 'argos' and len(kept) >= 3:
            a, b, c = kept[-3:]
            if c[0]-a[0] > 7 or min(udaljenost(a,b), udaljenost(b,c)) <= max(150, 3*udaljenost(a,c)):
                break
            kept.pop(-2)
            stats['izolovan skok Argos'] += 1
    result = []
    for p in kept:
        if result and udaljenost(result[-1], p) > 150*24*(p[0]-result[-1][0]):
            stats['prag brzine'] += 1
            continue
        result.append(p)
    return result


def pregled(t, breaks, start, states):
    """Sabiraj deonice samo unutar celina. Države određene presekom sa kopnom."""
    dist = [udaljenost(t[0], p) for p in t]
    far = max(range(len(t)), key=dist.__getitem__)
    seq, winter = [], Counter()
    total = 0
    dep = None
    returns = 0
    for first, end in zip([0]+breaks, breaks+[len(t)]):
        prev, run, last = None, 0, first
        away = False
        for i in range(first, end):
            country = states[i]
            run = run+1 if country == prev else 1
            prev = country
            if country and run == 3 and country not in seq:
                seq.append(country)
            if country and dist[i] > 500 and (start + timedelta(days=int(t[i][0]))).month in (12, 1, 2):
                winter[country] += 1
            if dist[i] > 300 and dep is None:
                dep = round(t[i][0])
            if dist[i] > 1000:
                away = True
            elif away and dist[i] < 300:
                away = False
                returns += 1
            if i == end-1 or t[i][0]-t[last][0] >= 7:
                total += udaljenost(t[last], t[i])
                last = i
    out = dict(s=states[0], e=states[-1], r=seq, km=round(total,-1),
               far=round(dist[far],-1), fc=states[far])
    if dep is not None:
        out['dep'] = dep
    if returns:
        out['pov'] = returns
    if sum(winter.values()) >= 5:
        out['z'] = winter.most_common(1)[0][0]
    return out


def putanja(p, meta, extra, stats):
    method = meta['senzor']
    if method == 'mesovito':
        method = meta['jedinke'][p['ime']]
    light = method == 'svetlost'
    # Nedeljna polja od 0,25° nisu položaji, pa iz njih ne računamo put, države ni povratke.
    coarse = light or meta.get('uprosceno', False)
    t = p['t']
    classes = extra.get('klase', '-' * len(t))
    if len(t) != len(classes) or (method == 'argos' and any(c not in '0123ABZ' for c in classes)):
        raise ValueError('Nepotpune klase Argosa')
    states = [name for name, n in extra.get('drzave', []) for _ in range(n)]
    if not coarse and len(states) != len(t):
        raise ValueError('Nedostaju oznake za ' + p['ime'] + '. Pokrenuti alati/gps_prilozi.py.')
    if any(a[0] >= b[0] for a,b in zip(t, t[1:])):
        raise ValueError('Proveriti redosled uzoraka za ' + p['ime'])
    start = date.fromisoformat(p['od'])
    processed = []
    for i, (day, lon, lat, alt) in enumerate(t):
        if not (-180 <= lon <= 180 and -90 <= lat <= 90 and math.isfinite(day)) or lon == lat == 0:
            stats['koordinate'] += 1
            continue
        if classes[i] == 'Z':
            stats['Argos Z'] += 1
            continue
        if alt is not None and not -100 <= alt <= 6500:
            stats['visina izvan praga'] += 1
            alt = None
        if alt is not None and not meta.get('visina'):
            stats['visina bez reference'] += 1
            alt = None
        processed.append([day, lon, lat, alt])
    if light:
        processed = nedelje(processed, start, meta, stats)
    points = proredi(processed, method, stats)
    if len(points) < 2:
        raise ValueError('Nedovoljno podataka za ' + p['ime'])
    span = 10 if light else 7
    breaks = [i for i in range(1, len(points)) if points[i][0]-points[i-1][0] > span]
    if coarse:
        info = dict(s=None, e=None, r=[], km=None, far=None, fc=None)
    else:
        by_time = dict(zip((x[0] for x in t), states))
        info = pregled(points, breaks, start, [by_time[x[0]] for x in points])
        info['rs'] = any(by_time[x[0]] in ('Srbija', 'Kosovo') for x in points)
    offset = points[0][0]
    first = start + timedelta(days=int(offset))
    last = date.fromisoformat(p['do']) if points[-1][0] == t[-1][0] else start+timedelta(days=int(points[-1][0]))
    for x in points:
        x[0] = round(x[0]-offset, 2)
    if 'dep' in info:
        info['dep'] = max(0, round(info['dep']-offset))
    stats['tačke pre'] += len(t)
    stats['tačke posle'] += len(points)
    stats['prekidi'] += len(breaks)
    if meta.get('uprosceno'):
        p = dict(p, uprosceno=True)
    return dict(p, poreklo=meta['poreklo'], t=points, o=info, prekidi=breaks, senzor=method,
                od=first.isoformat(), do=last.isoformat(), visina=meta.get('visina'))


def ocisti(tracks, stats=None):
    """Izvedeni javni prikaz posle prava_gps.filtriraj. Ne menja dati objekat."""
    if stats is None:
        stats = Counter()
    meta = json.loads(SENZORI.read_text(encoding='utf8'))
    extras = json.loads(TARGET.read_text(encoding='utf8'))
    cleaned = {}
    for pid, group in tracks.items():
        keys = [s['url'].removeprefix('https://doi.org/') for s in group['skupovi']]
        sets = [dict(s, senzor=meta[k]['senzor']) for s,k in zip(group['skupovi'], keys)]
        birds = []
        for p in group['ptice']:
            doi = keys[p['skup']]
            extra = extras.get(oznaka(doi, p), {})
            birds.append(putanja(p, meta[doi], extra, stats))
        cleaned[pid] = dict(group, skupovi=sets, ptice=birds)
    return cleaned


if __name__ == '__main__':
    import sys
    from gps_opis import SRC, JS
    from prava_gps import filtriraj
    sys.stdout.reconfigure(errors='backslashreplace')
    stats = Counter()
    clean = ocisti(filtriraj(json.loads(SRC.read_text(encoding='utf8')), sajt=True), stats)
    if sys.argv[1:] == ['--izvezi']:
        JS.write_text('const PRACENJE = '+json.dumps(clean,ensure_ascii=False,separators=(',',':'))+'\n',
                      encoding='utf8',newline='\n')
    print(stats)
