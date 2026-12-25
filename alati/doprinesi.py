"""Strana ucestvujte.html: gde su potrebni posmatrači, po mesecu, i svi načini da neko pomogne.

Predlog vrste za polje i mesec je poređenje sa okolnim poljima, a ne tvrdnja da je ptica tamo.
Ulaz je geografija/polja-meseci.json.gz (alati/polja_meseci.py). Bez mreže.
"""
from collections import Counter
import csv
import gzip
from html import escape
import json
import math

from liste_ebird import read as read_lists
from mesta import MINES
from polja_meseci import check
from portal_ebird import SEASONS, keys, read_extra
import period
import preuzimanja
from prijave_inat import SEASON
from putanje import GEO, PODACI, ROOT
from redovi import redovi
import znak

WEB = ROOT / 'web' / 'portal'
MONTHS = 'januar februar mart april maj jun jul avgust septembar oktobar novembar decembar'.split()
SIDES = 'severno severoistočno istočno jugoistočno južno jugozapadno zapadno severozapadno'.split()
MIN_SHARE = .5       # rubna polja se ne preporučuju
MIN_NEIGHBOUR = 100  # okolno polje se računa tek uz ovoliko prijava svih ptica u tom mesecu
MIN_FIELDS = 3       # manje okolnih polja nije poređenje
SHOWN = 8
SHOWN_NEW = 5       # od toga najviše toliko vrsta bez ijedne prijave cele godine, ako ima i drugih
# Polje sa više mesta nosi ime najvećeg, da ga posetilac lakše prepozna.
CITIES = set('''Beograd,Novi Sad,Niš,Priština,Kragujevac,Subotica,Zrenjanin,Pančevo,Čačak,Kraljevo,Kruševac,Novi Pazar,Užice,
Smederevo,Valjevo,Leskovac,Vranje,Šabac,Loznica,Sremska Mitrovica,Jagodina,Sombor,Vršac,Kikinda,Požarevac,Zaječar,Bor,Pirot,
Prokuplje,Prizren,Peć,Đakovica,Gnjilane,Uroševac,Kosovska Mitrovica'''.replace('\n', '').split(','))
# Ljude ne šaljemo za vrstama kojima uznemiravanje najviše šteti, bez obzira na mesec.
QUIET_GROUPS = ('Dnevne grabljivice', 'Sove')
QUIET_RISK = ('RE', 'CR', 'EN', 'VU')
QUIET_IDS = ('PS-0156',)  # crna roda
# Kolekcijski projekat atlasa: ptice, mesta 7147 i 10298, Research Grade i Needs ID.
PROJECT = 'https://www.inaturalist.org/projects/atlas-ptica-srbije-bird-atlas-of-serbia'


# Okvir „Ako je sretnete“. Isti tekst stoji na profilu, iznad mape u bazi i na Globusu.
CAUTION = 'Posmatrajte iz daljine i ne tražite gnezdo. Tačno mesto ne objavljujte.'
COLONY = 'Koloniju gledajte izdaleka i ne zaklanjajte ulaze u gnezda.'
BURROW = 'Gnezdo je u rupi u obali. Gledajte izdaleka i ne zaklanjajte ulaz.'
DIGGERS = {'PS-0214': COLONY, 'PS-0280': COLONY, 'PS-0215': BURROW}  # pčelarica, bregunica, vodomar


def cautions(hush):
    """Tekst okvira po vrsti. Osetljive vrste imaju stroži, pa on ima prednost."""
    return {**DIGGERS, **dict.fromkeys(sorted(hush), CAUTION)}


def link(url, text):
    return f'<a href="{escape(url)}">{escape(text)}</a>'


def quiet(rows, groups, protected):
    """Vrste koje se nikad ne predlažu za traženje."""
    wanted = {i for i, g in enumerate(groups) if g[1] in QUIET_GROUPS}
    if len(wanted) != len(QUIET_GROUPS):
        raise ValueError('Promenjeni nazivi grupa')
    if next(r['latin'] for r in rows if r['id'] == QUIET_IDS[0]) != 'Ciconia nigra':
        raise ValueError('Promenjen ID crne rode')
    # U javnom repozitorijumu nema ocena ugroženosti, pa stiže gotov spisak (alati/bez_knjiga.py).
    ready = PODACI / 'registar/bez-predloga.csv'
    listed = {r['id'] for r in redovi(ready)} if ready.exists() else set()
    return {r['id'] for r in rows if r['id'] in protected or r['id'] in QUIET_IDS or r['id'] in listed
            or r['g'] in wanted or r['risk'] in QUIET_RISK}


def load(rows, groups, protected, second):
    """Prijave po polju i mesecu, i predlozi vrsta za svako polje."""
    with gzip.open(GEO / 'polja-meseci.json.gz', 'rt', encoding='utf8') as f:
        source = json.load(f)
    with gzip.open(GEO / 'polja-ebird.json.gz', 'rt', encoding='utf8') as f:
        seasons = json.load(f)['cells']
    check(seasons, source['polja'], read_extra(), source['dopuna'])
    names = {v: k for k, v in keys().items()}
    known = {r['id'] for r in rows}
    totals, counts, kinds = {}, {}, {}
    for name, record in source['polja'].items():
        cell, month = name.rsplit('-', 1)
        at = (cell, int(month) - 1)
        totals[at] = record['total']
        found = Counter({names[k]: n for k, n in record['species'].items() if k in names})
        found.update(source['dopuna'].get(name, {}))
        counts[at] = {k: n for k, n in found.items() if k in known}
        kinds[at] = len(counts[at]) + record.get('skriveno', (0, 0))[0]
    cells = sorted({c for c, _ in totals})
    hush = quiet(rows, groups, protected)
    allowed = known - hush
    # iNaturalist je sačuvan po sezoni. Ako je vrsta tu već viđena u toj sezoni, nije nepoznata.
    seen_there = {(cell, s, pid) for pid, by in second['polja'].items() for s, cs in by.items() for cell in cs}
    hints = {}
    for cell in cells:
        x, y = map(int, cell.split('-'))
        rings = [[f'{x + i}-{y + j}' for i in range(-d, d + 1) for j in range(-d, d + 1) if i or j] for d in (1, 2)]
        for m in range(12):
            # Drugi krug polja uključuje se samo kada u prvom nema dovoljno podataka.
            for ring, around in enumerate(rings, 1):
                near = [c for c in around if totals.get((c, m), 0) >= MIN_NEIGHBOUR]
                if len(near) >= MIN_FIELDS:
                    break
            else:
                continue
            first = ring == 1
            seen = Counter(pid for c in near for pid in counts[c, m])
            share = {pid: sum(counts[c, m].get(pid, 0) / totals[c, m] for c in near) / len(near) for pid in seen}
            # Bar polovina okolnih polja, a ovde nijedna prijava tog meseca od 2000. do 2025.
            picks = [pid for pid, n in seen.items() if pid in allowed and pid not in counts[cell, m]
                     and (cell, SEASONS[SEASON[m]], pid) not in seen_there and n * 2 >= len(near) and n > 1]
            picks.sort(key=lambda pid: (-seen[pid] / len(near), -share[pid], pid))
            hints[cell, m] = [(pid, seen[pid], len(near), share[pid], first) for pid in picks]
    inat = {(cell, pid) for cell, _, pid in seen_there}
    lists = {(c, m): read['polja'][f'{c}-{m + 1}'] for read in [read_lists()] for c in cells for m in range(12)}
    return dict(lists=lists, inat=inat, cells=cells, totals=totals, counts=counts, kinds=kinds, hints=hints, allowed=allowed, quiet=hush, date=source['preuzeto'][:10])


def elsewhen(data, cell, pid):
    """Meseci (bitovi) u kojima je vrsta ovde ipak upisana. -1: samo na iNaturalistu, 0: nikad."""
    months = sum(1 << m for m in range(12) if pid in data['counts'].get((cell, m), {}))
    return months or (-1 if (cell, pid) in data['inat'] else 0)


def shortlist(data, cell, m):
    """Spisak za karticu: prvo vrste kojih ovde nema cele godine, pa one kojima nedostaje samo ovaj mesec."""
    if (cell, m) not in data['hints']:
        return None
    picks = [(pid, seen, near, elsewhen(data, cell, pid)) for pid, seen, near, *_ in data['hints'][cell, m]]
    new, known = [p for p in picks if not p[3]], [p for p in picks if p[3]]
    room = max(SHOWN_NEW, SHOWN - len(known))
    return new[:room] + known[:SHOWN - len(new[:room])]


def places():
    with (GEO / 'mesta.csv').open(encoding='utf-8') as f:
        return [(r['naziv'], float(r['lon']), float(r['lat'])) for r in csv.DictReader(f)]


def check_origin(data, taken, sounds):
    """Uz vrstu za koju tražimo da se mesto ne objavljuje izvor slike ili glasa ne sme da pokaže mesto kod nas."""
    ours = ('Srbija', 'Kosovo i Metohija')
    shown = [(pid, fid) for (pid, fid), r in taken.items() if r['drzava'] in ours and r['polozaj'] != 'skriven']
    shown += [(r['id'], r['putanja']) for r in sounds if r['drzava'] in ours]
    wrong = [x for x in shown if x[0] in data['quiet']]
    if wrong:
        raise ValueError(f'Prijava osetljive vrste sa otvorenim mestom: {wrong}')


def attach_places(data, fields):
    """Polje nosi ime mesta u njemu, a bez mesta ime najbližeg uz stranu sveta. Služi samo za snalaženje."""
    towns = places()
    data['places'] = []
    for name, lon, lat in towns:
        cell = f'{math.floor(lon * 3)}-{math.floor(lat * 4)}'
        if cell not in fields:
            raise ValueError('Mesto van mreže ' + name)
        data['places'].append((name, cell))
    data['near'] = {}
    for cell, f in fields.items():
        lon, lat = f['lon'] + 1 / 6, f['lat'] + 1 / 8
        inside = {n for n, c in data['places'] if c == cell}
        inside = inside & CITIES or inside
        name, x, y = min((t for t in towns if not inside or t[0] in inside),
                         key=lambda t: ((t[1] - lon) * .717) ** 2 + (t[2] - lat) ** 2)
        side = SIDES[round(math.degrees(math.atan2((lon - x) * .717, lat - y)) / 45) % 8]
        data['near'][cell] = (name, '' if inside else side)
    if len(set(data['near'].values())) != len(fields):
        raise ValueError('Dva polja sa istim imenom')
    data['fields'] = fields


def best_gaps(data, pid):
    """Do tri polja u kojima vrsta najviše odudara od okoline. Po jedan mesec za svako polje."""
    found = {}
    for (cell, m), picks in data['hints'].items():
        if data['fields'][cell]['udeo'] < MIN_SHARE:
            continue
        for p, seen, near, share, first in picks:
            if p == pid and first:
                # Koliko bi prijava bilo da je vrsta ovde česta kao u okolini, uz malo polje u prednosti.
                score = (seen / near, share, -data['totals'][cell, m])
                if cell not in found or score > found[cell][0]:
                    found[cell] = (score, m, seen, near)
    best = sorted(found.items(), key=lambda kv: kv[1][0], reverse=True)[:3]
    return [(cell, m, seen, near) for cell, (_, m, seen, near) in best]


def card(data, pid):
    """Mala kartica na profilu vrste. Za osetljive vrste umesto poziva stoji molba."""
    if pid not in data['allowed']:
        return (f'<aside class="gapcard"><h2>Ako je sretnete</h2><p>{CAUTION} Zato ovde ne pišemo gde prijave nedostaju. '
                + link('ucestvujte.html#pravila', 'Zašto?') + '</p></aside>')
    near_nest = ''
    if pid in DIGGERS:
        near_nest = (f'<aside class="gapcard"><h2>Ako je sretnete</h2><p>{DIGGERS[pid]} '
                     + link('ucestvujte.html#pravila', 'Zašto?') + '</p></aside>')
    gaps = best_gaps(data, pid)
    if not gaps:
        return near_nest
    items = ''.join(
        f'<li><a href="ucestvujte.html#polje-{cell}-{m + 1}"><span translate="no">{escape(data["near"][cell][0])}</span> <span>{data["near"][cell][1]}</span> <b>{MONTHS[m].capitalize()}</b></a>'
        f'<small>ima je u {seen} od {near} polja unaokolo</small></li>' for cell, m, seen, near in gaps)
    return (near_nest + '<aside class="gapcard"><h2>Gde njene prijave nedostaju?</h2>'
            '<p>U ovim poljima tog meseca nema nijedne eBird prijave, a u bar polovini okolnih polja ih ima. '
            'Možda je tu, a niko je nije upisao. A možda joj ovde stanište ne odgovara.</p>'
            f'<ul>{items}</ul></aside>')


def level(n):
    return sum(n >= x for x in (1, 10, 100, 1000))


def inner(data):
    return [c for c in data['cells'] if data['fields'][c]['udeo'] >= MIN_SHARE]


def almost_empty(data):
    return sum(data['totals'][c, m] < 10 for c in inner(data) for m in range(12))


def without_map(missing):
    return sum(not m['oblasti'] and not m['cela'] for m in missing)


K = math.cos(math.radians(44.2)) * 100   # širina jednog stepena na crtežu, visina je 100


def frame(outline):
    return 'M' + 'L'.join(f'{(x - 18.6) * K:.1f} {(46.3 - y) * 100:.1f}' for x, y in outline) + 'Z'


def kingfisher(data):
    """Naslovni crtež: ista polja jednom čine vodomara (znak sajta), a jednom mapu. Kretanje: web/portal/ucestvujte.js."""
    spots = znak.polja(znak.PUN)
    cells = inner(data)
    size = 325 / 9
    home = {c: ((f['lon'] - 18.6) * K + .6, (46.3 - f['lat'] - .25) * 100 + .6) for c in cells for f in [data['fields'][c]]}
    # Svako polje ide na najbliži slobodan kvadrat ptice. Prazno polje na stomaku čini samo jedno.
    room = [1 if kind == '?' else math.ceil((len(cells) - 1) / (len(spots) - 1)) for *_, kind in spots]
    pairs = sorted((math.hypot(x / 325 - (a + .5) / 9, y / 455 - (b + 1.5) / 11.5), c, i)
                   for c, (x, y) in home.items() for i, (a, b, _) in enumerate(spots))
    seat = {next(c for _, c, i in pairs if spots[i][2] == '?'): next(i for i, p in enumerate(spots) if p[2] == '?')}
    taken = [0] * len(spots)
    # Prvi krug popunjava svaki kvadrat bar jednom, drugi raspoređuje ostatak.
    for limit in ([min(1, r) for r in room], room):
        for _, c, i in pairs:
            if c not in seat and taken[i] < limit[i] and spots[i][2] != '?':
                seat[c] = i
                taken[i] += 1
    if len(seat) != len(cells) or 0 in [t for t, p in zip(taken, spots) if p[2] != '?']:
        raise ValueError('Vodomar nema dovoljno polja')
    out = ''
    for c, (x, y) in home.items():
        a, b, kind = spots[seat[c]]
        out += (f'<rect width="{K / 3 - 1.2:.1f}" height="23.8" rx="3" data-id="{c}" class="{dict(k="ledja", o="stomak", c="belo").get(kind, "prazno")}"'
                f' style="--x:{x:.1f}px;--y:{y:.1f}px;--a:{a * size:.1f}px;--b:{b * size + 55:.1f}px"/>')
    return out


def teaser(data, outline, missing):
    """Odeljak na početnoj. Mapa prolazi kroz mesece (web/portal/neznanje.js), a bez skripta stoji januar."""
    k = K
    boxes = ''.join(
        f'<rect x="{(f["lon"] - 18.6) * k + .6:.1f}" y="{(46.3 - f["lat"] - .25) * 100 + .6:.1f}" width="{k / 3 - 1.2:.1f}" height="23.8" rx="3"'
        f' class="k{level(data["totals"][c, 0])}" data-l="{"".join(str(level(data["totals"][c, m])) for m in range(12))}"/>'
        for c in inner(data) for f in [data['fields'][c]])
    facts = (
        (almost_empty(data), 'kombinacija polja i meseca ima manje od deset prijava', 'ucestvujte.html#izlet', 'Gde su potrebni posmatrači'),
        (without_map(missing), 'redovnih gnezdarica nema mapu gnežđenja, samo kratak opis', 'sta-ne-znamo.html?spisak=oblasti#praznine', 'Koje su to vrste'),
        (sum(not m['procena'] for m in missing), 'redovnih gnezdarica, većinom čestih, nema procenu brojnosti u ovoj bazi', 'sta-ne-znamo.html#ponoviti', 'Šta vredi ponoviti'))
    items = ''.join(f'<li><b>{n}</b><span>{text}</span>{link(url, label + " →")}</li>' for n, text, url, label in facts)
    return f"""<section id="neznanje" class="unknown"><div><h2>Šta još ne znamo o pticama Srbije</h2>
<p>Atlas pokazuje i rupe u podacima, da se zna gde trud istraživača i posmatrača najviše vredi.</p>
<ul>{items}</ul><a class="cta" href="ucestvujte.html">Učestvujte u istraživanju</a></div>
<figure><svg viewBox="0 0 325 455" role="img" aria-label="Mapa prijava ptica po poljima i mesecima. Prazna polja nemaju nijednu prijavu.">{boxes}<path d="{frame(outline)}"/></svg>
<figcaption><b id="neznanje-mesec">Januar</b> <button type="button" id="neznanje-pusti" hidden>Pusti ponovo</button><span>Prazna polja nemaju nijednu eBird prijavu u tom mesecu, od 2000. do 2025.</span></figcaption></figure></section>"""


def way(ident, time, title, text):
    return f'<a class="way" href="#{ident}"><small>{time}</small><b>{title}</b><span>{text}</span></a>'


def when(*months):
    """Dvanaest polja, po jedno za mesec. Tekući mesec označava skript."""
    return '<span class="when" aria-hidden="true">' + ''.join('<i class="on"></i>' if m in months else '<i></i>' for m in range(1, 13)) + '</span>'


def step(kind, n, title, text):
    return (f'<li><input type="checkbox" id="{kind}-{n}"><div><h3><label for="{kind}-{n}">{title}</label></h3><p>{text}</p></div></li>')


def follow(ident, *links):
    """Ispod poslednjeg koraka: dokle je posetilac stigao i kuda može dalje."""
    items = ''.join(f'<li>{link(url, text)}</li>' for url, text in links)
    return f'<div class="next"><p id="{ident}" class="done" role="status" hidden></p><h3>Šta dalje?</h3><ul>{items}</ul></div>'


def body(data, outline):
    y, m, d = map(int, data['date'].split('-'))
    options = ''.join(f'<option value="{c}">{escape(n)}</option>' for n, c in data['places'])
    empty, slots = almost_empty(data), f'{len(inner(data)) * 12:,}'.replace(',', '.')
    steps = ''.join(step('korak', n, *s) for n, s in enumerate((
        ('Zabeležite pticu',
         'Slikajte je ili snimite glas. Slika ne mora da bude lepa, dovoljno je da se ptica vidi. Ne prilazite gnezdu.'),
        ('Otvorite nalog',
         f'''Na sajtu {link('https://www.inaturalist.org/signup', 'iNaturalist')} ili u besplatnoj aplikaciji. Na iPhone-u i Androidu zove se „iNaturalist“, a „iNaturalist Next“ za Android je još probna. Nalog obično već ima licencu CC BY-NC: svako sme da koristi vašu prijavu i sliku uz vaše ime, ali ne za zaradu. To je dovoljno da prijava stigne do GBIF-a. Za dete mlađe od 13 godina {link('https://help.inaturalist.org/en/support/solutions/articles/151000216150-how-can-i-make-an-account-for-my-child-who-is-under-13-years-of-age-', 'nalog otvara roditelj')}, uz proveru karticom od 1 USD.'''),
        ('Dodajte snimak',
         f'''Jedna prijava je jedna ptica ili jedno jato iste vrste. Više slika iste ptice stavite u istu prijavu. {link('https://help.inaturalist.org/en/support/solutions/articles/151000192921-how-to-make-an-observation', 'Uputstvo za telefon i za sajt')} je na engleskom.'''),
        ('Proverite datum i mesto',
         'Treba da stoji kada i gde ste videli pticu, a ne gde ste sada. Oboje vide svi. Kod kuće, škole ili gnezda izaberite skriveno mesto (Obscured), jer iNaturalist ne skriva sam svaku retku vrstu.'),
        ('Upišite vrstu',
         'Ako je ne znate, upišite samo „Aves“, što znači ptice. Drugi će predložiti vrstu. Kada se dovoljno njih složi, prijava dobija oznaku „Research Grade“.'),
        ('Pošaljite',
         'Dodirnite „Upload“, a na sajtu „Submit“. U novoj aplikaciji „Save“ čuva prijavu samo u telefonu. Obična aplikacija za Android šalje je sama kada ima interneta. Dok nije poslata, ne vidi je niko osim vas.'),
    ), 1))
    checklist = ''.join(step('lista', n, *s) for n, s in enumerate((
        ('Pripremite aplikaciju',
         f'''eBird je besplatan za {link('https://apps.apple.com/app/ebird/id988799279', 'iPhone')} i {link('https://play.google.com/store/apps/details?id=edu.cornell.birds.ebird', 'Android')}, a ima i srpski jezik. U podešavanjima preuzmite paket vrsta (Packs) za Srbiju, da spisak radi i bez interneta.'''),
        ('Počnite listu',
         'Kada krenete, dodirnite „Start checklist“. Aplikacija sama meri vreme i put.'),
        ('Upišite sve vrste koje prepoznate',
         'I vrapca i vranu, uz broj ptica. Ako ih niste brojali, umesto broja stavite X. Vrstu u koju niste sigurni izostavite.'),
        ('Izaberite mesto',
         'Dodirnite naziv mesta na vrhu liste i stavite tačku tamo gde ste gledali. Tačka određuje koje polje mape popunjavate. Vide je svi.'),
        ('Završite i pošaljite',
         'Dodirnite „Stop“. Na pitanje da li su to sve vrste koje ste prepoznali odgovorite iskreno, pa dodirnite „Submit“. Lista koja ostane pod „Not Submitted“ postoji samo u vašem telefonu.'),
    ), 1))
    return f"""<article class="know give"><div class="hero"><div class="call-in">
<h1>Učestvujte u istraživanju</h1>
<p>Svako obojeno polje popunio je neko ko je zastao, pogledao pticu i to upisao. Polja sa zlatnim okvirom još čekaju. Ne morate da budete stručnjak.</p>
<div class="acts"><a class="cta" href="#posaljite">Pošaljite prvu fotografiju</a><a class="cta ghost" href="#izlet">Nađite prazno polje</a></div>
<p class="fine">Fotografija ide na iNaturalist i ne popunjava polje. Polje popunjava {link('#lista', 'lista ptica na eBird-u')}.</p>
<p id="do-sada" class="so-far" aria-live="off"></p></div>
<svg id="polja" class="ptica" viewBox="0 0 325 455" role="img" aria-label="Polja sa mape Srbije. Polja sa zlatnim okvirom ovog meseca nemaju nijednu eBird prijavu.">{kingfisher(data)}<path d="{frame(outline)}"/></svg>
<div id="polja-tekst" class="tale" hidden><div aria-live="polite"><h2 id="polja-naslov"></h2><div id="polja-opis"></div></div>
<div class="acts"><button type="button" class="cta fill" id="polja-jedno">Popunite jedno polje</button><button type="button" class="cta ghost" id="polja-sva">Popunite sva</button></div>
<p class="fine">Ovde svetlije polje ima više prijava. Mapa niže na strani ima svoje boje i legendu. Ovo je samo prikaz. Pravo polje popunjava lista na eBird-u, i to tek kada stigne novi godišnji paket podataka. Današnji izlazak zato ne menja mapu odmah.</p></div></div>

<h2 class="ways-title">Koliko vremena imate?</h2>
<nav class="ways" aria-label="Koliko vremena imate?">
{way('pet-minuta', '5 minuta', 'Upišite jednu pticu', 'Iz dvorišta, parka ili sa prozora.')}
{way('izlet', 'Jedan izlet', 'Popunite prazno polje', 'Izaberite kraj i mesec, dobijate spisak vrsta.')}
{way('redovno', 'Nekoliko dana godišnje', 'Priključite se popisu', 'Isto mesto, svake godine.')}
{way('istrazivaci', 'Istraživanje', 'Podelite podatke', 'Otvorena pitanja i kako objaviti zbirku.')}
{way('zastita', 'Kad zatreba', 'Zaštitite pticu', 'Povreda, otrov, krivolov i prozori.')}
</nav>

<section id="uzivo" tabindex="-1"><h2>Upravo stiglo iz Srbije</h2>
<p>Potvrđene prijave koje su poslednje stigle na iNaturalist, po jedna za svaku vrstu i najviše dve od iste osobe. Neko pošalje i staru fotografiju, zato uz svaku piše kada je ptica viđena. Vaša može biti sledeća.</p>
<div data-uzivo></div>
<noscript translate="no"><p>Prikaz traži JavaScript. Prijave su na sajtu <a href="https://www.inaturalist.org/observations?place_id=7147,10298&amp;taxon_id=3">iNaturalist</a>.</p></noscript>
<div id="uzivo-mesec" class="month" hidden></div>
<p class="note">Mesto je dato samo kao polje od oko 27 × 28 km. Grabljivice, sove, crnu rodu i ugrožene gnezdarice ovde ne prikazujemo, a ni prijave označene kao uginula ptica. Slike i brojevi, i oni na vrhu strane, stižu pravo sa iNaturalista, koji pri tome vidi vašu IP adresu.</p></section>

<section id="posaljite" tabindex="-1" class="trail"><div class="trail-side"><h2>Pošaljite prvu fotografiju</h2>
<p>{link('https://www.inaturalist.org/', 'iNaturalist')} je besplatna svetska mreža na kojoj ljubitelji prirode i stručnjaci zajedno određuju vrste. Fotografiju ne šaljete nama, već tamo. Tako je drugi provere, a podatak ostaje sačuvan i za istraživače.</p>
<p class="mark">Označite korak kada ga završite. Oznake ostaju samo u vašem pregledaču.</p>
<aside class="aha"><h3>Pridružite se Atlasu na iNaturalistu</h3><p>Projekat {link(PROJECT, 'Atlas ptica Srbije')} okuplja prijave ptica iz cele Srbije na jednom mestu. Vaše ulaze same, i ako se ne pridružite. Ako se pridružite, na prijavi se vidi oznaka projekta.</p></aside></div>
<div><ol class="steps">{steps}</ol>
{follow('koraci-stanje', (PROJECT, 'Pogledajte prijave u projektu Atlasa'), ('#kada', 'Kada vaša prijava stiže ovamo'), ('#izlet', 'Nađite prazno polje za sledeći izlazak'))}</div></section>

<section id="lista" tabindex="-1" class="trail"><div class="trail-side"><h2>Pošaljite prvu listu</h2>
<p>{link('https://ebird.org/', 'eBird')} je besplatna svetska baza za one koji ptice prepoznaju. Od tih lista nastaju mape i kalendar na ovom sajtu, i samo one popunjavaju prazna polja.</p>
<p>Pre slanja pročitajte {link('#javno', 'šta je javno i kako da sačuvate gnezdo')}. {link('https://support.ebird.org/support/solutions/articles/48000957940', 'Zvanično uputstvo')} je na engleskom.</p>
<p>Ako ste neku pticu i slikali, {link('https://support.ebird.org/en/support/solutions/articles/48000825713-uploading-media', 'dodajte sliku na istu listu')}.</p></div>
<div><ol class="steps">{checklist}</ol>
{follow('lista-stanje', ('#izlet', 'Nađite prazno polje za sledeći izlazak'), ('#kada', 'Kada vaša prijava stiže ovamo'))}</div></section>

<section id="pet-minuta" tabindex="-1"><h2>Imate pet minuta</h2>
<aside class="aha" id="javno"><h3>Pre nego što pošaljete</h3><ul class="rules">
<li><b>Mesto i vreme vide svi.</b> Na iNaturalistu možete da izaberete skriveno mesto (Obscured). Na eBird-u tačku ne možete da sakrijete, samo {link('https://ebird.org/news/privacy-in-ebird-and-how-to-protect-your-data', 'ime ili celu listu')}. Ako ne želite da se vidi gde živite, ptice za eBird beležite u parku, a ne u dvorištu.</li>
<li><b>Gnezdo i noćište ne otkrivajte.</b> Oba servisa sama skrivaju samo neke retke vrste. Za eBird sačekajte da ptice odu, pa listu pošaljite {link('https://support.ebird.org/en/support/solutions/articles/48000803210-sensitive-species-in-ebird', 'bez tačnog mesta')}, na primer samo sa imenom parka.</li>
<li><b>eBird nije za mlađe od 13 godina.</b> Tako pišu {link('https://www.birds.cornell.edu/home/terms-of-use/', 'pravila korišćenja')}. Kada ptice beležite sa detetom, listu pošaljite sa svog naloga.</li></ul></aside><div class="help two-up">
<article><h3>Prepoznali ste pticu</h3><p>Upišite je u {link('https://ebird.org/', 'eBird')}. Nalog i aplikacija su besplatni. Od tih podataka nastaju mape i kalendar na ovom sajtu. {link('#lista', 'Pogledajte kako')}, korak po korak.</p></article>
<article><h3>Imate fotografiju ili snimak</h3><p>Pošaljite ih na iNaturalist, i kada niste sigurni koja je ptica. {link('#posaljite', 'Pogledajte kako')}, korak po korak.</p></article>
<article><h3>Imate beležnicu ili tabelu</h3><p>Stare beleške vrede ako imaju vrstu, tačan datum i mesto. Možete sami da ih upišete u eBird: {link('https://support.ebird.org/en/support/solutions/articles/48000804866', 'listu po listu')} ili {link('https://support.ebird.org/en/support/solutions/articles/48000907878-upload-spreadsheet-data-to-ebird', 'kao tabelu')}. Mi ih ne unosimo, ali ako ne znate odakle da počnete, {link('kontakt.html#podaci', 'pišite nam')}.</p></article>
<article id="greska"><h3>Našli ste grešku na sajtu</h3><p>{link('kontakt.html#greska', 'Pišite nam')} šta piše na sajtu i gde ste našli tačan podatak.</p><p>Pogrešnu pojedinačnu prijavu ispravite tamo gde je upisana, u eBird-u ili na iNaturalistu.</p></article>
</div></section>

<section id="izlet" tabindex="-1"><h2>Gde su potrebni posmatrači</h2>
<p>Izaberite mesto i mesec. Što je boja slabija, to je manje prijava ptica u tom mesecu, u zbiru za 26 godina. Od {slots} kombinacija polja i meseca, <b>{empty}</b> ima manje od deset prijava. Računamo samo polja kojima je bar polovina površine u obuhvatu mape. Ostala su oivičena isprekidanom linijom.</p>
<div class="tools"><label>Mesto <select id="mesto" translate="no"><option value="">—</option>{options}</select></label></div>
<div class="gapmap"><div><svg id="mapa" role="img" aria-label="Mapa prijava po poljima za izabrani mesec. Isti podaci su u CSV datoteci."></svg><ul class="scale" id="skala"></ul></div>
<div id="kartica"><h3 id="naslov"></h3><div class="count" aria-live="polite"><p id="stanje"></p><p id="prosek"></p></div>
<div id="meseci" role="group" aria-label="Mesec"></div>
<h4>Koje vrste ovde nedostaju?</h4><p class="note" id="objasnjenje"></p><div id="vrste"></div><p class="note">Grabljivice, sove, crnu rodu i ugrožene gnezdarice namerno skrivamo sa ovog spiska, radi zaštite ptica. To ne znači da ih ovde nema.</p>
<h4>Najmanje prijava u blizini</h4><div class="seg" id="blizu"></div>
<p class="note"><a id="granice-polja">Pogledajte granice polja na mapi</a>. Računa se tačka koju izaberete za listu, bilo gde unutar njih.</p></div></div>
<noscript translate="no"><p>Mapa traži JavaScript. Isti podaci su u CSV datoteci ispod.</p></noscript>
<aside class="aha"><h3>Kako nastaje spisak?</h3><p>Upoređujemo polje sa poljima oko njega, a gde su i ona prazna, uzimamo i sledeći krug. Vrstu predlažemo ako je tog meseca prijavljena u bar polovini tih polja, a ovde nijednom od 2000. do 2025. Preskačemo je i ako je iNaturalist ovde beleži u toj sezoni. To je trag, a ne dokaz. Na planini nećete naći barsku pticu, zato pogledajte i stanište. Pišemo ga samo kada imamo podatak za Srbiju.</p></aside>
<p class="note" translate="no">eBird preko GBIF-a, presek od {d}. {m}. {y}. · Polje je veliko oko 27 × 28 km i nosi ime mesta u njemu ili najbližeg mesta. <a href="polja-meseci.csv" download>Preuzmi polja po mesecima (CSV)</a>, CC BY 4.0, uz navođenje eBird-a i Atlasa · <a href="podaci.html#preuzimanje">Sve tabele</a> · Položaj mesta: {link('https://www.geonames.org/', 'GeoNames')}, CC BY 4.0</p>
<h3>Pre nego što krenete</h3>
<p>Polje popunjava lista poslata na eBird. {link('#lista', 'Pogledajte kako se šalje')}.</p>
<ul class="rules"><li><b>Upišite sve vrste koje prepoznate</b>, i vrapca i vranu. Tek takva lista govori i šta nije bilo tu.</li>
<li><b>Upišite i ako je bilo malo ptica.</b> Obilazak sa tri vrste u praznom polju vredi više od stote liste sa istog jezera.</li>
<li><b>Tačno mesto gnezda i noćišta ne upisujte</b>, ni na eBird. {link('#javno', 'Šta je javno i šta servis skriva')}</li>
<li><b>Ostanite na putevima i stazama.</b> Za privatno zemljište tražite dozvolu, a uz državnu granicu proverite pravila kod policije.</li>
<li>{MINES}</li></ul></section>

<section id="redovno" tabindex="-1"><h2>Možete redovno</h2>
<p>Najvredniji podatak je isto mesto, izbrojano na isti način, godinu za godinom. Popise organizuje Društvo za zaštitu i proučavanje ptica Srbije.</p><div class="year">
<article><div class="season"><b>Januar</b>{when(1)}</div><div><h3>Zimski popis vodenih ptica</h3><p>Može da se priključi {link('https://www.021.rs/zivot/svet-zivotinja/431859/drustvo-za-zastitu-ptica-srbije-poziva-gradjane-prikljucite-se-popisu-ptica-vodenih-stanista', 'svako, bez obzira na predznanje')}. U 2026. trajao je od 8. do 31. januara. Za uputstva i termine za 2027. pišite na iwc@pticesrbije.rs.</p></div></article>
<article><div class="season"><b>Novembar–decembar</b>{when(11, 12)}</div><div><h3>Popis utina na zimovalištu</h3><p>Utine zimi dan provode u krošnjama, često usred grada. {link('https://pticesrbije.rs/pocinje-zimski-popis-utina-prikljucite-se/', 'Popis za 2026.')} trajao je od 23. novembra do 23. decembra, sa težištem na Vojvodini. Na toj strani je i obrazac za prijavu. Brojte sa zemlje, tiho. Mesto šaljite Društvu, a ne na mreže.</p></div></article>
<article><div class="season"><b>April–jun</b>{when(4, 5, 6)}</div><div><h3>Popis čestih ptica</h3><p>Za one koji ptice prepoznaju i po glasu. Dva obilaska istog kvadrata svakog proleća. Koordinatori su na strani {link('https://pecbms.info/country/serbia/', 'evropskog programa')}.</p></div></article>
<article><div class="season"><b>Proleće i leto</b>{when(3, 4, 5, 6, 7, 8)}</div><div><h3>Atlas gnezdarica Srbije</h3><p>Društvo prikuplja podatke o pticama koje se gnezde. {link('https://pticesrbije.rs/ucestvujte-u-izradi-prvog-atlasa-gnezdarica-srbije/', 'Poziv iz 2023')} navodi adresu podaci@pticesrbije.rs.</p></div></article>
<article><div class="season"><b>Cele godine</b>{when(*range(1, 13))}</div><div><h3>Vaše mesto</h3><p>Izaberite park, baru ili put kojim ionako prolazite. Jednom mesečno zabeležite sve ptice i trajanje šetnje. Za godinu dana imate niz kakav za većinu mesta u Srbiji ne postoji.</p></div></article>
</div></section>

<div class="pair"><section id="istrazivaci" tabindex="-1"><h2>Istražujete ptice</h2>
<ul class="rules"><li>{link('sta-ne-znamo.html#praznine', 'Šta nedostaje po vrstama i oblastima')}: gnezdarice bez procene brojnosti, bez mape gnežđenja i sa malo prijava.</li>
<li>{link('sta-ne-znamo.html#ponoviti', 'Istraživanja koja vredi ponoviti')}, sa postupkom i periodom prethodnog popisa.</li>
<li>{link('sta-ne-znamo.html#objavite', 'Kako objaviti zbirku na GBIF-u')}, uz obrazac za terenske podatke.</li>
<li>{link('kontakt.html#podaci', 'Ponudite nam podatke')} koji nisu na GBIF-u: vrste, godine i područje.</li></ul></section>

<section id="zastita" tabindex="-1"><h2>Zaštita ne traži predznanje</h2>
<ul class="rules"><li>{link('pomoc.html#povredjena', 'Povređena ptica')} ili {link('pomoc.html#ptic', 'ptić na zemlji')}: šta da uradite i koga da zovete.</li>
<li>{link('pomoc.html#otrov', 'Trovanje, krivolov i hvatanje ptica')}: ništa ne dirajte, zovite policiju.</li>
<li>{link('prijava.html', 'Seča stabala sa gnezdima, svetla uz sove, uništavanje staništa')}: kome da prijavite i šta da napišete.</li>
<li>{link('pomoc.html#zastita', 'Prozori, mačke, orezivanje i hranilice')}: šta možete da promenite u svom dvorištu.</li>
<li>{link('sta-ne-znamo.html#prsten', 'Ptica sa prstenom')}: jedna prijavljena oznaka otkriva koliko je stara i odakle je.</li></ul></section></div>

<section id="kada" tabindex="-1"><h2>Kada vaša prijava stiže ovamo?</h2>
<p>Ne odmah, i ne svaka. Zato ovde stoje tačni uslovi.</p>
<ul class="rules"><li><b>eBird: jednom godišnje.</b> Ako se raspored ne promeni, prijava iz 2026. stiže u jesen 2027, a prijava iz 2027. u jesen 2028. {link(period.WHY, 'Zašto?')}</li>
<li><b>iNaturalist: čim je drugi potvrde</b>, može da se pojavi u prikazu {link('#uzivo', 'Upravo stiglo')}. Na mape stiže kada osvežimo podatke.</li></ul>
<div class="scroll" tabindex="0" role="region" aria-label="Uslovi po izvoru"><table class="src uslovi"><thead><tr><th scope="col">Gde ste upisali</th><th scope="col">Šta je uslov</th><th scope="col">Kada je na GBIF-u</th><th scope="col">Gde je vidite na ovom sajtu</th></tr></thead><tbody>
<tr><th scope="row">eBird</th><td><div class="lab">Šta je uslov</div>Lista je javna i ima tačno mesto. Neobičnu prijavu prvo {link('https://support.ebird.org/support/solutions/articles/48000795278', 'pregleda volonter')}. Licencu ne birate.</td><td><div class="lab">Kada je na GBIF-u</div>{link('https://support.ebird.org/en/support/solutions/articles/48000838205/', 'Jednom godišnje')}. Paket iz oktobra 2026. završava se sa 2025. godinom.</td><td><div class="lab">Gde je vidite na ovom sajtu</div>U kalendaru, na mapama i na ovoj strani, kada posle novog paketa osvežimo podatke.</td></tr>
<tr><th scope="row">iNaturalist</th><td><div class="lab">Šta je uslov</div>Nalaz ima datum, mesto i fotografiju ili snimak, vrstu su potvrdili drugi članovi („Research Grade“), a {link('https://help.inaturalist.org/en/support/solutions/articles/151000170346', 'licenca nalaza')} je CC0, CC BY ili CC BY-NC.</td><td><div class="lab">Kada je na GBIF-u</div>Novi paket izlazi svake nedelje.</td><td><div class="lab">Gde je vidite na ovom sajtu</div>Čim je potvrđena, može da se pojavi u prikazu {link('#uzivo', 'Upravo stiglo')}. Zatim na {link('Globus.html', 'Globusu')}, u sloju „Prijave vrste u svetu · GBIF“, koji stiže pravo sa GBIF-a. Na profilu vrste je u delu „Nedavno viđeno“, osim kod osetljivih vrsta. U kalendaru i na mapama stoji kao poseban izvor, kada osvežimo podatke. Mapa „Gde su potrebni posmatrači“ broji samo eBird prijave.</td></tr>
<tr><th scope="row">Popisi i atlas Društva</th><td><div class="lab">Šta je uslov</div>Pravila određuje Društvo.</td><td><div class="lab">Kada je na GBIF-u</div>Nismo našli njihovu zbirku na GBIF-u.</td><td><div class="lab">Gde je vidite na ovom sajtu</div>Samo kroz objavljene rezultate, uz navedeni izvor.</td></tr>
</tbody></table></div></section>

<section id="pravila" tabindex="-1"><h2>Dva pravila</h2>
<div class="help two-up"><article><h3>„Nema prijava“ ne znači „nema ptica“</h3><p>Prazno polje govori o posmatračima. Ako ste vrstu tražili i niste je našli, i to je podatak: potpuna lista ga čuva.</p></article>
<article class="stop"><h3>Gnezda ne tražimo</h3><p>Uznemirena ptica može da napusti jaja ili mlade. Zato na spisku nikad nema grabljivica, sova, crne rode ni vrsta kojima je gnezdeća populacija ranjiva ili ugrožena.</p><p>Prijave osam vrsta eBird za Srbiju skriva. Njihova praznina na mapi je zaštita, a ne propust. {link('podaci.html#osetljive', 'Koje su to vrste?')}</p><p>Ne puštajte snimke glasa da biste dozvali pticu i ne objavljujte mesto gnezda ili noćišta.</p></article></div></section></article>
<script src="doprinesi-podaci.js"></script><script src="uzivo-vrste.js"></script><script src="doprinesi.js"></script><script src="uzivo.js"></script><script src="ucestvujte.js"></script>"""


def build(dst, data, birds, outline, version, shell):
    thumbs = {b['id']: b['galerija'][0]['minijatura'] for b in birds}
    names = {b['id']: b['naziv_sr'] for b in birds}
    habitat = {b['id']: str((b['traits'].get('staniste_srbija') or {}).get('vrednost') or '') for b in birds}
    lists = {(c, m): shortlist(data, c, m) for c in data['cells'] for m in range(12)}
    used = sorted({p[0] for picks in lists.values() for p in picks or []})
    index = {pid: i for i, pid in enumerate(used)}
    fields = []
    for c in data['cells']:
        f = data['fields'][c]
        hints = [None if lists[c, m] is None else [[index[p], *rest] for p, *rest in lists[c, m]] for m in range(12)]
        fields.append([c, round(f['lon'], 4), f['lat'], f['udeo'], *data['near'][c],
                       [data['totals'][c, m] for m in range(12)], [data['kinds'][c, m] for m in range(12)], hints, [data['lists'][c, m] for m in range(12)]])
    payload = dict(okvir=outline, prag=MIN_SHARE, polja=fields,
                   vrste=[[pid, names[pid], habitat[pid], thumbs[pid]] for pid in used])
    text = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    (dst / 'doprinesi-podaci.js').write_text(f'const NEZNANJE = {text}\n', encoding='utf8', newline='\n')
    # Samo vrste za kojima sme da se traga. Zaštićene i osetljive ne ulaze ni u datoteku.
    live = {b['naziv_lat'].lower(): [b['id'], b['naziv_sr']] for b in birds if b['id'] in data['allowed']}
    (dst / 'uzivo-vrste.js').write_text(f"const UZIVO = {json.dumps(live, ensure_ascii=False, separators=(',', ':'))}\n",
                                        encoding='utf8', newline='\n')
    # Isti nazivi polja za „Nedavno viđeno“ na profilima, bez velike datoteke ove strane.
    near = json.dumps(data['near'], ensure_ascii=False, separators=(',', ':'))
    (dst / 'uzivo-polja.js').write_text(f'const UZIVO_POLJA = {near}\n', encoding='utf8', newline='\n')
    html = shell('Učestvujte u istraživanju · Atlas ptica Srbije',
                 'Gde i kog meseca u Srbiji nedostaju prijave ptica, i kako svako može da pomogne istraživanju i zaštiti.',
                 body(data, outline), version, page='ucestvujte.html')
    (dst / 'ucestvujte.html').write_text(html.replace(
        '</head>', '<link rel="stylesheet" href="znanje.css"><link rel="stylesheet" href="doprinesi.css"></head>', 1),
        encoding='utf8', newline='\n')
    for name in ('doprinesi.css', 'doprinesi.js', 'uzivo.js', 'ucestvujte.js'):
        (dst / name).write_bytes((WEB / name).read_bytes())
    with (dst / 'polja-meseci.csv').open('w', encoding='utf-8-sig', newline='') as f:
        out = csv.writer(f)
        out.writerow(preuzimanja.header('polja-meseci.csv'))
        for c in data['cells']:
            p = data['fields'][c]
            for m in range(12):
                out.writerow([c, ' '.join(data['near'][c]).strip(), round(p['lon'], 4), p['lat'], round(p['lon'] + 1 / 3, 4), p['lat'] + .25,
                              p['udeo'], m + 1, data['totals'][c, m], data['kinds'][c, m], data['lists'][c, m], version])
