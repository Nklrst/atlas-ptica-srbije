"""Strana mesta.html: gde i kako gledati ptice, sa mapom zaštićenih područja.

Mesta: podaci/registar/mesta-posmatranja.csv. Ramsar: podaci/registar/ramsar.csv.
Granice: geografija/zasticena-podrucja.json (alati/zasticena_preuzmi.py). Bez mreže.
Kontakti: podaci/registar/kontakti-mesta.csv. Kolona „upravljac“ je popunjena samo gde registar greši ili ga nema.
"""
import csv
from html import escape
import json
from math import floor
import re

from putanje import GEO, IZLAZ, PODACI, ROOT

WEB = ROOT / 'web' / 'portal'
DZPPS = 'https://pticesrbije.rs/'
SOURCES = {
    'E26': ('Izveštaj sa izleta 2026.', DZPPS + 'ebw-u-jednom-vikendu-vise-do-23-hiljade-ljudi-posmatralo-ptice/'),
    'E25': ('Izveštaj sa izleta 2025.', DZPPS + 'rezultati-evropskog-vikenda-posmatranja-ptica-2025/'),
    'N24': ('Najava izleta 2024. i fotografije iz 2023.', DZPPS + 'pridruzite-se-nekom-od-30-izleta-sa-posmatranjem-ptica-sirom-srbije/'),
    'E23': ('Izveštaj sa izleta 2023.', DZPPS + 'ptice-spajaju-ljude-najuspesniji-evropski-vikend-posmatranja-ptica/'),
    'E22': ('Izveštaj sa izleta 2022.', DZPPS + 'stotine-posmatraca-sirom-srbije-ispratilo-jesenju-seobu-ptica/'),
    'N22': ('Najava izleta 2022.', DZPPS + 'vikend-posvecen-posmatranju-ptica-2/'),
    'P22': ('Program skupa Polet 2022.', DZPPS + 'polet-2022-obedska-bara/'),
    'V26': ('Praćenje ptica na Vlasini, 2026.', DZPPS + 'vlasinsko-jezero-ornitoloski-dragulj-juga-srbije/'),
}
UNDP = 'https://files.acquia.undp.org/public/migration/rs/UNDP_SRB_Atlas_of_Tourism_Potential_of_Serbian_Protected_Areas.pdf'
LAW = 'https://www.paragraf.rs/propisi/zakon_o_zastiti_prirode.html'
IBA_SOURCE = 'https://pticesrbije.rs/wp-content/uploads/Detlic-18.pdf#page=13'
RAMSAR = 'https://rsis.ramsar.org/ris/'
# Izjava Centra za razminiranje Srbije od juna 2026. Isti tekst stoji na ucestvujte.html.
MINES = ('<b>Bujanovac: opasnost od mina.</b> U ovoj opštini još ima '
         '<a href="https://www.apminebanconvention.org/fileadmin/_APMBC-DOCUMENTS/Meetings/2026/IM26-4-Serbia-Art5-Ext-Req.pdf">površina sumnjivih na mine</a>. '
         'Raspitajte se lokalno pre izlaska i ne skrećite sa puta. Isto uradite i na Kosovu i Metohiji.')
# Registar oznaku (KiM) ne piše uz svaku opštinu.
MINED = re.compile(r'Bujanovac|KiM|Obilić|Orahovac|Prizren|Suva Reka|Štrpce')
# Grupa na mapi, naziv kategorije i jedna rečenica za posetioca. Redosled je redosled u legendi.
GROUPS = (
    ('np', 'Nacionalni parkovi', ('NP',)),
    ('rez', 'Rezervati prirode', ('SRP', 'STRP', 'ORP', 'REZ')),
    ('pp', 'Parkovi prirode', ('PP',)),
    ('pio', 'Predeli izuzetnih odlika', ('PIO',)),
    ('zs', 'Zaštićena staništa', ('ZS',)),
    ('sp', 'Spomenici i mala područja', ('SP', 'OST')),
)
TYPES = {
    'NP': ('Nacionalni park', 'Veliko područje sa više očuvanih ekosistema. Ima upravu, staze i čuvare.'),
    'PP': ('Park prirode', 'Veće područje očuvane prirode u kome ljudi i dalje žive i rade.'),
    'PIO': ('Predeo izuzetnih odlika', 'Predeo prepoznatljiv po izgledu i po spoju prirode i načina života.'),
    'SRP': ('Specijalni rezervat prirode', 'Čuva određena staništa ili vrste, često baš ptice. Deo može biti zatvoren za posete.'),
    'STRP': ('Strogi rezervat prirode', 'Priroda prepuštena sama sebi. Ne ulazite bez dogovora sa upravljačem.'),
    'ORP': ('Opšti rezervat prirode', 'Čuva celu retku ili očuvanu celinu. Pre dolaska pitajte upravljača.'),
    'REZ': ('Rezervat po starom zakonu', 'Zaštićen pre 2009. Pre dolaska pitajte upravljača.'),
    'ZS': ('Zaštićeno stanište', 'Manji prostor koji čuva stanište određenih vrsta.'),
    'SP': ('Spomenik prirode', 'Pojedinačna vrednost: stablo, park, pećina ili stena.'),
    'OST': ('Drugo područje po starom zakonu', 'Na primer okolina spomenika kulture ili stari park.'),
}


def link(url, text):
    return f'<a href="{escape(url)}">{escape(text)}</a>'


def rows(name):
    with (PODACI / 'registar' / name).open(encoding='utf8') as f:
        return list(csv.DictReader(f))


def inside(x, y, polygons):
    """Da li je tačka u području. Rupe se poništavaju jer se broje sve ivice istog poligona."""
    for rings in polygons:
        odd = False
        for ring in rings:
            for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
                if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                    odd = not odd
        if odd:
            return True
    return False


def load():
    areas = json.loads((GEO / 'zasticena-podrucja.json').read_text(encoding='utf8'))
    places = rows('mesta-posmatranja.csv')
    ramsar = rows('ramsar.csv')
    iba = json.loads('[' + re.sub(r',\s*$', '', re.search(r'IBA_RS = \[(.*)\]', (IZLAZ / 'iba.js').read_text(encoding='utf8'), re.S)[1].strip()) + ']')
    names = {name for name, *_ in iba}
    sites = {r['mesto']: r for r in ramsar if r['mesto']}
    contacts = {r['id']: r for r in rows('kontakti-mesta.csv')}
    if unknown := (set(sites) | set(contacts)) - {p['id'] for p in places}:
        raise ValueError(f'Ramsar ili kontakt upućuje na nepoznato mesto {unknown}')
    for p in places:
        p['lon'], p['lat'] = float(p['lon']), float(p['lat'])
        if p['iba'] and p['iba'] not in names:
            raise ValueError('Nepoznato IBA područje ' + p['iba'])
        p['zastita'] = [a for a in areas['podrucja'] if a['granica'] and inside(p['lon'], p['lat'], a['granica'])]
        p['kontakt'] = contacts.get(p['id'])
        if p['kontakt'] and p['kontakt']['upravljac'] and p['zastita']:
            # Ispravka važi i za okvir na mapi, jer je to isti zapis.
            p['zastita'][0]['upravljac'] = p['kontakt']['upravljac']
        p['ramsar'] = sites.get(p['id'])
        p['reference'] = [SOURCES[s] for s in p['izvori'].split()]
        p['brojevi'] = [tuple(map(int, x.split(':'))) for x in p['vrste'].split()]
    return areas, places, ramsar, iba


def ha(n):
    return f'{round(n):,}'.replace(',', '.') + ' ha'


def listed(items):
    items = [str(x) for x in items]
    return items[0] if len(items) == 1 else ', '.join(items[:-1]) + ' i ' + items[-1]


SEASONS = (('zima', 'Zimi'), ('prolece', 'U proleće'), ('leto', 'Leti'), ('jesen', 'U jesen'))


def cell(p):
    """Polje na Globusu u kome je mesto. Ista mreža kao GX i GY u globus.js."""
    return f"{floor(p['lon'] * 3)}-{floor(p['lat'] * 4)}"


def contact(p):
    k = p['kontakt']
    name = k['upravljac'] if k and k['upravljac'] else p['zastita'][0]['upravljac'] if p['zastita'] else ''
    out = f'<dt>{"Upravljač" if p["zastita"] else "Ribnjak vodi"}</dt><dd translate="no">{escape(name)}</dd>' if name else ''
    if not k:
        return out + ('' if p['zastita'] else '<dt>Upravljač</dt><dd>Nema ga, jer mesto nije u zaštićenom području čiju granicu imamo.</dd>')
    ways = []
    if k['telefon']:
        ways.append(f'<a translate="no" href="tel:{k["telefon"].replace(" ", "")}">{k["telefon"]}</a>')
    if k['mejl']:
        ways.append(f'<a translate="no" href="mailto:{k["mejl"]}">{k["mejl"]}</a>')
    if k['sajt']:
        ways.append(f'<a translate="no" href="{escape(k["sajt"])}">{re.sub(r"^https?://(www[.])?|/.*$", "", k["sajt"])}</a>')
    out += '<dt>Kontakt</dt><dd class="kontakt">' + ''.join(f'<span>{x}</span>' for x in ways) + '</dd>'
    if k['pravilo']:
        out += f'<dt>Pre dolaska</dt><dd>{escape(k["pravilo"])}</dd>'
    return out


def card(i, p):
    tags = ''.join(f'<i class="z-{next(g for g, _, t in GROUPS if a["tip"] in t)}">{TYPES[a["tip"]][0]}</i>' for a in p['zastita'][:1])
    if not p['zastita']:
        tags = '<i>Van zaštićenog područja</i>'
    if p['ramsar']:
        tags += '<i class="z-ramsar">Ramsar</i>'
    facts = ''
    if p['zastita']:
        facts += '<dt>Zaštita</dt><dd>' + ''.join(
            f'<span>{TYPES[a["tip"]][0]} <b translate="no">{escape(a["naziv"])}</b></span>' for a in p['zastita']) + '</dd>'
    else:
        facts += '<dt>Zaštita</dt><dd>Tačka na mapi nije u zaštićenom području čiju granicu imamo.</dd>'
    if p['izleti']:
        facts += f'<dt>Izleti i skupovi Društva</dt><dd><span translate="no">{", ".join(p["izleti"].split())}</span></dd>'
    if p['brojevi']:
        facts += '<dt>Vrsta na jednom izletu</dt><dd><span translate="no">' + ' · '.join(f'{n} ({y})' for y, n in p['brojevi']) + '</span></dd>'
    if p['osmatranje_2012']:
        facts += f'<dt>Osmatranje</dt><dd><span>{escape(p["osmatranje_2012"])}</span> <span>Podatak iz 2012, proverite kod upravljača.</span></dd>'
    if p['iba']:
        facts += f'<dt>IBA</dt><dd><span translate="no">{escape(p["iba"])}</span></dd>'
    if p['pristup']:
        facts += f'<dt>Pristup</dt><dd>{escape(p["pristup"])}</dd>'
    seasons = ''.join(link(f'Globus.html#bogatstvo?sezona={s}&polje={cell(p)}', name) for s, name in SEASONS)
    osm = f'https://www.openstreetmap.org/?mlat={p["lat"]}&mlon={p["lon"]}#map=13/{p["lat"]}/{p["lon"]}'
    sources = ' · '.join(link(url, text) for text, url in p['reference'])
    if p['osmatranje_2012']:
        sources += ' · ' + link(UNDP, 'Atlas UNDP-a 2012.')
    return f"""<li><details class="place" id="mesto-{p['id']}" data-id="{p['id']}"><summary><span class="n">{i}</span><span><b translate="no">{escape(p['naziv'])}</b><small>{escape(p['kraj'])}</small><span class="tags">{tags}</span></span></summary><div class="more">
<p>{escape(p['opis'])}</p>
<div class="seasons"><b>Koje ptice su zabeležene u ovom kraju?</b><nav aria-label="Ptice po godišnjem dobu">{seasons}</nav><small>Otvara Globus sa spiskom za kvadrat od oko 27 × 28 km oko ovog mesta, 2000–2025.</small></div>
<dl>{facts}{contact(p)}</dl>
<p class="note"><b>Orijentaciona tačka, a ne ulaz.</b> <a href="{escape(osm)}" target="_blank" rel="noopener">Otvori na mapi OpenStreetMap ↗</a></p><p class="note">{sources}</p></div></details></li>"""


def body(areas, places, ramsar, iba):
    register = areas['registar']
    count = register['po_tipu']
    with_border = len(areas['podrucja'])
    missing = [r for r in areas['bez_granice'] if r['tip'] not in ('SP', 'OST')]
    biggest = max(missing, key=lambda r: r['ha'] or 0)
    if biggest['naziv'] != 'Bosutske šume':
        raise ValueError('Promenio se spisak područja bez granice, ispraviti tekst')
    y, m, d = register['datum'].split('-')
    types = ''.join(f'<tr><th scope="row"><i class="dot z-{g}"></i>{TYPES[t][0]}</th><td>{count.get(t, 0)}</td><td>{TYPES[t][1]}</td></tr>'
                    for g, _, ts in GROUPS for t in ts if t not in ('REZ', 'OST'))
    layers = ''.join(f'<label><input type="checkbox" data-sloj="{g}"{"" if g == "sp" else " checked"}><i class="dot z-{g}"></i>{name}</label>' for g, name, _ in GROUPS)
    cards = ''.join(card(i, p) for i, p in enumerate(places, 1))
    outside = sum(not p['zastita'] for p in places)
    return f"""<article class="know spots"><div class="lead"><h1>Gde gledati ptice</h1>
<p>Za početak su dovoljni prozor, park i malo strpljenja. Ovde je {len(places)} mesta za posmatranje, mapa zaštićenih područja i pravila koja čuvaju ptice.</p>
<nav aria-label="Na ovoj stranici"><a href="#prvi-put">Prvi put</a><a href="#karta">Mapa i mesta</a><a href="#oznake">Šta znače oznake</a><a href="#ponasanje">Pravila ponašanja</a><a href="#granice">Izvori i šta fali</a></nav></div>

<section id="prvi-put" tabindex="-1"><h2>Kako da počnete</h2>
<p>Posmatranje ptica (engleski: birdwatching) je gledanje i slušanje divljih ptica u prirodi, bez uznemiravanja. Ne treba vam predznanje.</p>
<ol class="flow"><li><span class="n">1</span><h3>Krenite od kuće</h3><p>Odaberite park, dvorište ili obalu reke. Pogledajte i čujte šta je tu svakog dana.</p></li>
<li><span class="n">2</span><h3>Izađite ujutru</h3><p>Ptice su tada najaktivnije. Stanite na jedno mesto i budite tihi desetak minuta.</p></li>
<li><span class="n">3</span><h3>Ponesite dvogled</h3><p>Bilo koji je dobar za početak. Obucite se slojevito i u neupadljive boje.</p></li>
<li><span class="n">4</span><h3>Saznajte ko je to</h3><p>Uporedite pticu sa {link('Ptice-Srbije.html', 'našom bazom')}. Viđenje upišite, {link('ucestvujte.html#pet-minuta', 'to pomaže istraživanju')}.</p></li></ol>
<p>Najlakše se uči uz iskusne. {link(DZPPS, 'Društvo za zaštitu i proučavanje ptica Srbije')} svakog prvog vikenda oktobra organizuje izlete širom zemlje. Učešće je 2024. bilo besplatno, uz obaveznu prijavu.</p></section>

<section id="karta" tabindex="-1"><h2>Mapa i mesta</h2>
<p>Brojevi su mesta za posmatranje, a boje zaštićena područja. Kliknite na broj ili na obojenu površinu.</p>
<fieldset class="layers"><legend>Prikaži na mapi</legend>
<label><input type="checkbox" data-sloj="mesta" checked><i class="dot z-mesta"></i>Mesta za posmatranje</label>{layers}
<label><input type="checkbox" data-sloj="ramsar"><i class="dot z-ramsar"></i>Ramsarska močvarna područja</label>
<label><input type="checkbox" data-sloj="iba"><i class="dot z-iba"></i>IBA područja (orijentaciono)</label></fieldset>
<div class="spotmap"><div class="mapbox"><div id="mapa-mesta" translate="no"></div><p id="mapa-stanje" role="status">Mapa se učitava…</p></div>
<div class="side"><div id="podrucje" aria-live="polite" hidden></div>
<ol class="places">{cards}</ol></div></div>
<noscript><p>Mapa traži JavaScript. Spisak mesta radi i bez nje.</p></noscript>
<aside class="aha"><h3>Zašto baš ova mesta?</h3><p>Na spisku su mesta gde je Društvo za zaštitu i proučavanje ptica Srbije od 2022. vodilo ili najavilo izlet za građane, a Vlasina zato što tamo redovno prati ptice. To nije rang-lista. Dobrih mesta ima mnogo više.</p>
<p>Broj vrsta je sa jednog izleta početkom oktobra. Zavisi i od vremena, trajanja i broja ljudi, pa njime ne treba porediti mesta.</p></aside></section>

<section id="oznake" tabindex="-1"><h2>Šta znače oznake</h2>
<p><b>Zaštićeno područje i dobro mesto za ptice nisu isto.</b> Park prirode može biti zaštićen zbog šume ili stena, a ribnjak pun ptica može biti bez ikakve zaštite. Od {len(places)} mesta sa spiska, {outside} je van područja čije granice imamo.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Razlika između oznaka"><table class="src marks"><thead><tr><th scope="col">Oznaka</th><th scope="col">Ko je dodeljuje</th><th scope="col">Da li je to zaštita po zakonu?</th><th scope="col">Šta znači za vas</th></tr></thead><tbody>
<tr><th scope="row">Kategorija</th><td><small>Ko je dodeljuje</small>Vlada, pokrajina, grad ili opština, posebnim aktom.</td><td><small>Da li je to zaštita po zakonu?</small>Da.</td><td><small>Šta znači za vas</small>Govori šta se čuva: nacionalni park, rezervat, park prirode i druge.</td></tr>
<tr><th scope="row">Režim zaštite (I, II, III stepen)</th><td><small>Ko je dodeljuje</small>Isti akt, za delove područja.</td><td><small>Da li je to zaštita po zakonu?</small>Da. I stepen je najstroži.</td><td><small>Šta znači za vas</small>U istom parku pravila se menjaju od dela do dela. U I stepenu su moguće samo kontrolisane posete. Zone nisu na našoj mapi.</td></tr>
<tr><th scope="row">Ramsarsko područje</th><td><small>Ko je dodeljuje</small>Država ga prijavljuje na međunarodni spisak močvara.</td><td><small>Da li je to zaštita po zakonu?</small>Međunarodna obaveza države. Zaštitu na terenu daje domaći akt.</td><td><small>Šta znači za vas</small>Močvara važna za ptice vodenih staništa. Srbija ih ima {len(ramsar)}. Granica ne mora da se poklapa sa rezervatom.</td></tr>
<tr><th scope="row">IBA područje</th><td><small>Ko je dodeljuje</small>Ornitolozi, prema merilima organizacije BirdLife.</td><td><small>Da li je to zaštita po zakonu?</small>Ne, sama oznaka nije zaštita.</td><td><small>Šta znači za vas</small>Mesto važno za ptice po broju i vrstama. U mreži iz 2020. ima ih {len(iba)}.</td></tr>
</tbody></table></div>
<h3>Kategorije zaštićenih područja</h3>
<div class="scroll" tabindex="0" role="region" aria-label="Kategorije zaštićenih područja"><table class="src kinds"><thead><tr><th scope="col">Kategorija</th><th scope="col">U registru</th><th scope="col">Šta znači</th></tr></thead><tbody>{types}</tbody></table></div>
<p class="note">Broj uključuje i područja zaštićena po ranijim zakonima, kada je stara kategorija odgovarala novoj. U registru su i {count['REZ']} rezervata po starom zakonu i {count['OST']} drugih područja, na primer okoline manastira, spomen-mesta i stari parkovi. {link(LAW, 'Zakon o zaštiti prirode')}</p></section>

<section id="ponasanje" tabindex="-1"><h2>Pravila ponašanja</h2><div class="help">
<article><h3>Ptica je važnija od snimka</h3><ul class="rules"><li>Ako je prestala da se hrani, uzbunila se ili poletela, preblizu ste. Udaljite se.</li><li>Ne puštajte snimke glasa da biste je dozvali.</li><li>Dron ne dižite iznad ptica. U zaštićenom području prvo pitajte upravljača.</li><li>Psa vodite na povocu.</li></ul></article>
<article class="stop"><h3>Gnezda ostavite na miru</h3><ul class="rules"><li>Ne tražite ih i ne prilazite im. Uplašeni roditelji mogu da napuste jaja ili mlade.</li><li>Ne objavljujte mesto gnezda ili noćišta, ni fotografiju iz koje se mesto vidi.</li><li>Zato na ovoj mapi nema gnezda ni nalazišta osetljivih vrsta.</li></ul></article>
<article><h3>Poštujte mesto i ljude</h3><ul class="rules"><li>Ostanite na stazama i putevima. Neki delovi su zatvoreni cele godine ili samo u doba gnežđenja.</li><li>Pre dolaska proverite kod upravljača: ulaz, ulaznicu, vodiča i vodostaj.</li><li>Za ribnjak, njivu i drugi privatni posed tražite dozvolu.</li><li>Uz državnu granicu proverite pravila kod granične policije. Od ovih mesta na samoj granici je samo obala Dunava u Apatinu.</li><li>{MINES}</li></ul></article></div>
<p>Našli ste povređenu pticu? {link('pomoc.html', 'Šta da uradite i koga da zovete')}.</p></section>

<section id="granice" tabindex="-1"><h2>Izvori i šta fali</h2>
<ul class="rules"><li><b>Granice.</b> {link('https://doi.org/10.2909/028003e7-7585-4d69-92fc-7f81e0cc2340', '© Evropska agencija za životnu sredinu (EEA), NatDA v24')}, podaci koje je Srbija prijavila do aprila 2026, {link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Linije smo pojednostavili za oko 20 metara. Služe za snalaženje, a ne kao pravni dokaz.</li>
<li><b>Kategorije, površine i upravljači.</b> {link(register['url'], 'Izvod iz Centralnog registra')}, Zavod za zaštitu prirode Srbije, {int(d)}. {int(m)}. {y}.</li>
<li><b>Šta fali.</b> U registru je {register['ukupno']} područja, a granicu ili položaj smo pouzdano povezali za {with_border}. Najveće koje nedostaje su Bosutske šume, rezervat proglašen 2025. ({ha(biggest['ha'])}). Ostala su uglavnom pojedinačna stabla i mali objekti.</li>
<li><b>Kontakti.</b> Uzeti su 23. 12. 2026. sa sajtova upravljača, a za Veliko blato i Ovčarsko-kablarsku klisuru iz spiska Zavoda iz 2022. Za Carsku baru i Zobnatičko jezero registar navodi ranijeg upravljača, pa smo upisali sadašnjeg. Ne znamo da li odgovaraju i na engleskom.</li>
<li><b>Kosovo i Metohija.</b> Prikazana su područja iz registra Srbije. Uprava i pravila na terenu mogu biti drugačiji.</li>
<li><b>Zone I, II i III stepena.</b> Nismo našli njihove granice sa jasnom dozvolom za objavljivanje. Pitajte upravljača.</li>
<li><b>Ramsar.</b> {link('https://rsis.ramsar.org/', 'Ramsarska baza')}: naziv, datum, površina i središnja tačka. Granice ne prikazujemo.</li>
<li><b>IBA.</b> {link(IBA_SOURCE, 'Pregled Društva u časopisu Detlić 18')}, mreža iz 2020. Tačke su očitane sa pregledne mape i mogu da odstupaju više kilometara.</li>
<li><b>Mesta.</b> Objave Društva od 2022. do 2026. Kule i zakloni su iz {link(UNDP, 'atlasa UNDP-a iz 2012')}, pa možda više ne postoje. Tačke pokazuju kraj, a ne ulaz.</li></ul>
<p>Znate da se nešto promenilo? {link('kontakt.html#greska', 'Pišite nam')}.</p></section></article>
<script src="mesta-podaci.js"></script><script src="mesta.js"></script>"""


def build(dst, version, shell):
    areas, places, ramsar, iba = load()
    group = {t: g for g, _, ts in GROUPS for t in ts}
    payload = dict(tipovi={t: list(v) for t, v in TYPES.items()},
                   mesta=[[p['id'], p['naziv'], p['lon'], p['lat']] for p in places],
                   ramsar=[[r['broj'], r['naziv'], r['datum'][:4], int(r['ha']), float(r['lon']), float(r['lat']), int(bool(r['mesto']))] for r in ramsar], iba=iba)
    (dst / 'mesta-podaci.js').write_text('const MESTA = ' + json.dumps(payload, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c') + '\n',
                                         encoding='utf8', newline='\n')
    features = []
    for a in areas['podrucja']:
        shape = dict(type='MultiPolygon', coordinates=a['granica']) if a['granica'] else dict(type='Point', coordinates=a['tacka'])
        features.append(dict(type='Feature', id=len(features), geometry=shape, properties=dict(
            g=group[a['tip']], t=a['tip'], n=a['naziv'], y=a['godina'], o=a['opstine'], u=a['upravljac'],
            **({'ha': a['ha']} if a['ha'] else {'m': a['mereno']}), **({'mine': 1} if MINED.search(a['opstine']) else {}))))
    (dst / 'mesta-granice.json').write_text(json.dumps(dict(type='FeatureCollection', features=features), ensure_ascii=False, separators=(',', ':')),
                                            encoding='utf8', newline='\n')
    html = shell('Gde gledati ptice u Srbiji · Atlas ptica Srbije',
                 'Kako početi sa posmatranjem ptica, mesta u Srbiji i mapa zaštićenih područja sa granicama i kategorijama.',
                 body(areas, places, ramsar, iba), version, page='mesta.html')
    (dst / 'mesta.html').write_text(html.replace(
        '</head>', '<link rel="stylesheet" href="znanje.css"><link rel="stylesheet" href="mesta.css"></head>', 1), encoding='utf8', newline='\n')
    for name in ('mesta.css', 'mesta.js'):
        (dst / name).write_bytes((WEB / name).read_bytes())
    for name in ('maplibre-gl.js', 'maplibre-gl.css', 'maplibre-gl-LICENSE.txt'):
        (dst / name).write_bytes((IZLAZ / 'lib' / name).read_bytes())
