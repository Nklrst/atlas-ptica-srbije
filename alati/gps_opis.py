"""Sažetak kretanja svake praćene ptice (GPS) za karticu i legendu na globusu.

Čita geografija/gps/movebank.json (iz alati/gps_movebank.py spoji), svakoj ptici dodaje polje 'o':
  s   država prve tačke praćenja (obeležavanje ili početak objavljenih podataka)     e   država poslednje tačke
  km  preleteno najmanje (zbir rastojanja između nedeljnih položaja; dnevni šum i petlje se ne broje)
  far najveća udaljenost od mesta obeležavanja (km) i fc država te tačke
  r   države kroz koje je prošla, redom (bar 2 uzastopne tačke)
  z   država u kojoj je najviše boravila u decembru–februaru (ako je bar 500 km od početka)
  dep dan (od početka praćenja) kada se prvi put udaljila više od 300 km
  pov koliko puta se posle dalekog puta (>1000 km) vratila na manje od 300 km od početka
Države iz Natural Earth 1:50m (javno dobro), keš u rad/ne/. Prikaz pravi gps_provera.py --izvezi.

  python alati/gps_opis.py
"""
import json, math, urllib.request
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

from shapely.geometry import Point, shape
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'geografija' / 'gps' / 'movebank.json'
NE = ROOT / 'rad' / 'ne' / 'ne_50m_admin_0_countries.geojson'
NE_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson'
JS = ROOT / 'outputs' / 'ptice-20261217' / 'gps-rode.js'

SR = {
    'Sudan': 'Sudan', 'Dem. Rep. Congo': 'DR Kongo', 'Mali': 'Mali', 'Germany': 'Nemačka', 'Russia': 'Rusija', 'Chad': 'Čad',
    'Namibia': 'Namibija', 'Botswana': 'Bocvana', 'Turkey': 'Turska', 'Egypt': 'Egipat', 'Romania': 'Rumunija', 'Poland': 'Poljska',
    'Senegal': 'Senegal', 'Kenya': 'Kenija', 'Uganda': 'Uganda', 'Niger': 'Niger', 'Kazakhstan': 'Kazahstan', 'Hungary': 'Mađarska',
    'Angola': 'Angola', 'South Africa': 'Južna Afrika', 'Tanzania': 'Tanzanija', 'Sweden': 'Švedska', 'Nigeria': 'Nigerija',
    'Italy': 'Italija', 'Greece': 'Grčka', 'Ethiopia': 'Etiopija', 'Mozambique': 'Mozambik', 'Zambia': 'Zambija',
    'S. Sudan': 'Južni Sudan', 'Bulgaria': 'Bugarska', 'Finland': 'Finska', 'Zimbabwe': 'Zimbabve', 'Spain': 'Španija',
    'Syria': 'Sirija', 'Algeria': 'Alžir', 'Israel': 'Izrael', 'Lithuania': 'Litvanija', 'Serbia': 'Srbija', 'Czechia': 'Češka',
    'Congo': 'Kongo', 'Ukraine': 'Ukrajina', 'Denmark': 'Danska', 'Mauritania': 'Mauritanija', 'Belarus': 'Belorusija',
    'Central African Rep.': 'Centralnoafrička Republika', 'Libya': 'Libija', 'Cameroon': 'Kamerun', 'France': 'Francuska',
    'Netherlands': 'Holandija', 'Burkina Faso': 'Burkina Faso', 'Gabon': 'Gabon', 'Saudi Arabia': 'Saudijska Arabija',
    'Malawi': 'Malavi', 'Slovakia': 'Slovačka', 'Somalia': 'Somalija', 'Croatia': 'Hrvatska', 'United Kingdom': 'Velika Britanija',
    'Austria': 'Austrija', 'Guinea': 'Gvineja', 'Kosovo': 'Kosovo', 'Estonia': 'Estonija', 'Bosnia and Herz.': 'Bosna i Hercegovina',
    'Latvia': 'Letonija', 'Iraq': 'Irak', 'Albania': 'Albanija', 'Montenegro': 'Crna Gora', 'Palestine': 'Palestina',
    'Tunisia': 'Tunis', 'Benin': 'Benin', 'Morocco': 'Maroko', 'Ghana': 'Gana', 'North Macedonia': 'Severna Makedonija',
    'Iran': 'Iran', 'Eq. Guinea': 'Ekvatorijalna Gvineja', 'Jordan': 'Jordan', 'Yemen': 'Jemen', 'Lebanon': 'Liban',
    'Rwanda': 'Ruanda', 'Togo': 'Togo', "Côte d'Ivoire": 'Obala Slonovače', 'Liberia': 'Liberija', 'Lesotho': 'Lesoto',
    'Somaliland': 'Somalija', 'W. Sahara': 'Zapadna Sahara', 'Norway': 'Norveška', 'Moldova': 'Moldavija', 'Åland': 'Finska',
    'Slovenia': 'Slovenija', 'Portugal': 'Portugal', 'Belgium': 'Belgija', 'Burundi': 'Burundi', 'Djibouti': 'Džibuti',
    'Eritrea': 'Eritreja', 'Switzerland': 'Švajcarska', 'Madagascar': 'Madagaskar', 'N. Cyprus': 'Kipar', 'Cyprus': 'Kipar',
    'Armenia': 'Jermenija', 'eSwatini': 'Esvatini', 'Greenland': 'Grenland', 'Georgia': 'Gruzija', 'Azerbaijan': 'Azerbejdžan',
    'Oman': 'Oman', 'United Arab Emirates': 'UAE', 'Kuwait': 'Kuvajt', 'Qatar': 'Katar', 'Gambia': 'Gambija',
    'Guinea-Bissau': 'Gvineja Bisao', 'Sierra Leone': 'Sijera Leone', 'Ireland': 'Irska', 'Luxembourg': 'Luksemburg',
    'Malta': 'Malta', 'Iceland': 'Island', 'Turkmenistan': 'Turkmenistan', 'Uzbekistan': 'Uzbekistan', 'Afghanistan': 'Avganistan',
    'Pakistan': 'Pakistan', 'Cabo Verde': 'Zelenortska Ostrva', 'Saint Helena': 'Sveta Jelena', 'India': 'Indija', 'Mongolia': 'Mongolija', 'China': 'Kina',
}


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[1], a[0], b[1], b[0]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(min(1, h)))


def countries():
    if not NE.exists():
        NE.parent.mkdir(parents=True, exist_ok=True)
        NE.write_bytes(urllib.request.urlopen(NE_URL, timeout=120).read())
    ne = json.loads(NE.read_text(encoding='utf-8'))
    geoms = [shape(f['geometry']) for f in ne['features']]
    names = [f['properties']['NAME'] for f in ne['features']]
    tree = STRtree(geoms)

    def where(lon, lat, near=False):
        p = Point(lon, lat)
        hit = tree.query(p, predicate='within')
        if len(hit):
            n = names[hit[0]]
        elif near:  # tačka na moru ili obali: najbliža država
            n = names[tree.nearest(p)]
        else:
            return None
        if n not in SR:
            print('  nema srpskog naziva:', n)
        return SR.get(n, n)

    return where


def opis(p, where):
    # Tačke južnije od 37° J su greške (geolokatori po svetlu), nijedna od ovih vrsta ne ide južnije od rta Afrike.
    t = [x for x in p['t'] if x[2] > -37] or p['t']
    start = (t[0][1], t[0][2])
    d0 = date.fromisoformat(p['od'])
    weekly, last = [], None
    for x in t:
        if last is None or x[0] - last >= 7:
            weekly.append(x)
            last = x[0]
    weekly.append(t[-1])
    total = sum(km((a[1], a[2]), (b[1], b[2])) for a, b in zip(weekly, weekly[1:]))
    dist = [km(start, (x[1], x[2])) for x in t]
    far_i = max(range(len(t)), key=lambda i: dist[i])
    # Države redom prvog dolaska; ulazi samo država sa bar 3 uzastopne tačke, da šum ne napravi „posetu“.
    seq, prev, run = [], None, 0
    for x in t:
        c = where(x[1], x[2])
        run = run + 1 if c == prev else 1
        prev = c
        if c and run == 3 and c not in seq:
            seq.append(c)
    winter = Counter()
    for x, dd in zip(t, dist):
        m = (d0 + timedelta(days=int(x[0]))).month
        if m in (12, 1, 2) and dd > 500:
            c = where(x[1], x[2])
            if c:
                winter[c] += 1
    dep = next((round(x[0]) for x, dd in zip(t, dist) if dd > 300), None)
    pov, away = 0, False
    for dd in dist:
        if dd > 1000:
            away = True
        elif away and dd < 300:
            pov, away = pov + 1, False
    o = {
        's': where(*start, near=True),
        'e': where(t[-1][1], t[-1][2], near=True),
        'km': int(round(total, -1)),
        'far': int(round(dist[far_i], -1)),
        'fc': where(t[far_i][1], t[far_i][2], near=True),
        'r': seq,
    }
    if winter and sum(winter.values()) >= 5:
        o['z'] = winter.most_common(1)[0][0]
    if dep is not None:
        o['dep'] = dep
    if pov:
        o['pov'] = pov
    return o


def main():
    where = countries()
    d = json.loads(SRC.read_text(encoding='utf-8'))
    for pid, v in d.items():
        for p in v['ptice']:
            p['o'] = opis(p, where)
        print(pid, Counter(p['o']['s'] for p in v['ptice']).most_common())
    txt = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    SRC.write_text(txt, encoding='utf-8')


if __name__ == '__main__':
    main()
