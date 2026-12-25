"""Sastavi izolovanu statičku verziju u rad/pages. Bez mreže, naloga i objave."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import csv
import gzip
from datetime import date
from html import escape
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from urllib.parse import urlencode

from PIL import Image, ImageOps
from dopuna_ebird import NAMES
from godine import BASE, PARAMS
from putanje import ROOT, IZLAZ as SOURCE, RAD, GEO, PODACI
from portal_ebird import SEASONS, load_grid, load_years
import prijave_inat
from prava import registar
from prava_gps import filtriraj
from gps_provera import ocisti
from seo import ICONS, finish
from zivot import REGISTAR, redovi
import doprinesi
import liste_ebird
import mala_mapa
import domace
import mesta
import meni
import znanje
from galerije import digest, attach, taken
import zvuci
from pomoc import sadrzaj as pomoc
from prijava import sadrzaj as prijava
from kontakt import sadrzaj as kontakt
import mcp_strana
import o_sajtu
import period
import inat_taksoni
import preuzimanja
import upiti
import znak
from status_naziv import NO_STATUS, breeding_kind, full_names

WEB = ROOT / 'web' / 'portal'
MONTHS = 'jan feb mar apr maj jun jul avg sep okt nov dec'.split()
MONTH_NAMES = 'januar februar mart april maj jun jul avgust septembar oktobar novembar decembar'.split()
PERIOD = f'eBird preko GBIF-a · RS i XK · 2000–{period.LAST} · prijave posmatrača sa koordinatama · CC BY 4.0'
SK_BREED = {'G': 'Više od 10 puta posle 1950.', 'R': 'Manje od 10 puta posle 1950.', 'D': 'Unesena gnezdarica',
            'B': 'Samo 1800–1949.', 'E': 'Nestala kao gnezdarica posle 1950.', 'N': 'Nikad se nije gnezdila'}


def sk_kind(code):
    """„G,E“ je nekadašnja gnezdarica, a „N,R?“ samo nesiguran navod. Prvo slovo nije dovoljno."""
    parts = code.split(',')
    if 'E' in parts:
        return SK_BREED['E']
    if parts[0] == 'N' and len(parts) > 1:
        return 'Samo nesigurni navodi'
    return SK_BREED.get(parts[0], 'Bez ocene gnežđenja')


EVIDENCE = {'Crvena knjiga', 'Dodatni nalaz'}
CODES = {'RE': 'Regionalno iščezla', 'CR': 'Kritično ugrožena', 'EN': 'Ugrožena',
         'VU': 'Ranjiva', 'NT': 'Skoro ugrožena', 'LC': 'Najmanja briga', 'DD': 'Nedovoljno podataka'}
# Oznake Crvene knjige koje nisu stepen ugroženosti. Isti nazivi su u web/src/catalog.mjs.
OTHER_CODES = {'/': 'Nije razmatrano', 'EX': 'Izumrla', 'NA2': 'Podivljala populacija', 'NA3': 'Mešovito poreklo', 'NA4': 'Nova gnezdarica',
               'NA5': 'Povratak gnežđenja', 'NA6': 'Moguće gnežđenje', 'NA1a': 'Uneta vrsta',
               'NA3a': 'Nerazdvojeno poreklo', 'NA4a': 'Nerazdvojene populacije',
               'NA5a': 'Prvi nalaz u periodu procene', 'NA6a': 'Neredovna na seobi ili zimovanju'}


def in_words(code):
    """„Kritično ugrožena (CR)“. Kosa crta i prazno polje nemaju oznaku koju vredi pokazati."""
    if not code:
        return 'Nema podatka'
    text = (CODES | OTHER_CODES)[code.rstrip('°')]
    return text if code == '/' else f'{text} ({code})'


def threat(st):
    """Ugroženost rečima: gde, ocena, čija je i veza. Domaća i svetska se često razlikuju, pa stoje jedna uz drugu."""
    rows = []
    breeding, other = st['ck_g'], st['ck_ng']
    if breeding.rstrip('°') in CODES:
        # Ocena „Regionalno iščezla“ starija je od potvrde da se ptica vratila.
        back = breeding == 'RE' and st['status'] != 'Nekadašnja gnezdarica'
        rows.append(['U Srbiji', in_words(breeding), 'Crvena knjiga 2018, ' + ('pre povratka na gnežđenje' if back else 'ptice na gnežđenju'), ''])
    if other.rstrip('°') in CODES and (not rows or breeding == 'RE'):
        rows.append(['U Srbiji', in_words(other), 'Crvena knjiga 2018, ptice van gnežđenja', ''])
    if st['svet']:
        rows.append(['U svetu', in_words(st['svet']), f'IUCN {st["svet_god"]}' + (f', ocenjena zajedno sa srodnicima kao {st["svet_sira"]}' if st['svet_sira'] else ''), st['svet_url']])
    return rows


def threat_html(rows):
    return '<dl class="threat">' + ''.join(
        f'<dt>{place}</dt><dd><b>{escape(value)}</b> {link(url, note) if url else "<span>" + escape(note) + "</span>"}</dd>'
        for place, value, note, url in rows) + '</dl>' if rows else ''
ROOT_FILES = ('Atlas.html', 'Globus.html', 'atlas.js', 'atlas.css', 'globus.js', 'globus.css',
              'atlas-spisak.js', 'baza.js', 'baza.css', 'iba.js', 'slojevi.js', 'slojevi-spisak.js', 'slojevi-spisak.css', 'kartica.js', 'mape.css', 'mapa-crtez.css', 'mapa-profila.css', 'seobe.js',
              'source-sans-3-LICENSE.txt', 'source-serif-4-LICENSE.txt','THIRD-PARTY-LICENSES.txt',
              )


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def raw(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')


def script(name):
    text = (SOURCE / name).read_text(encoding='utf-8')
    return json.loads(text.split('=', 1)[1].strip().rstrip(';'))


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8', newline='\n')


def write_js(dst, filename, var, data):
    write(dst / filename, f'const {var} = {raw(data)}\n')


def num(n):
    return f'{n:,}'.replace(',', '.')


def link(url, text):
    return f'<a href="{escape(url)}">{escape(text)}</a>'


def credit(pic):
    author=pic['autor'].split(', some rights')[0].replace('no rights reserved','Bez zadržanih prava')
    place = ''.join(f' · {escape(x)}' for x in (pic.get('drzava'), pic.get('napomena')) if x)
    look = f'<b>{escape(pic["izgled"])}</b> · ' if pic.get('izgled') else ''
    return look + link(pic['izvor'], author) + place + ' · ' + link(pic['uslovi'], pic['licenca']) + ' · prilagođeno za veb'


def photos(birds, dst):
    def copy_bird(b):
        pid = b['id']
        if not re.fullmatch(r'PS-\d{4}', pid) or b['fotografije']['putanja'] != f'fotografije/{pid}.jpg':
            raise ValueError(pid)
        for pic in b['galerija']:
            path=pic['putanja']
            if not re.fullmatch(r'fotografije/(?:(?:portreti/)?PS-\d{4}\.jpg|galerija/(?:\d+|mnhn2)\.webp)',path):
                raise ValueError(path)
            src=SOURCE/path
            if digest(src)!=pic['sha256'] or pic['licenca'] not in ('CC BY 4.0','CC0 1.0','CC BY-SA 4.0'):
                raise ValueError(f'Nepoznata slika ili licenca {pid}')
            shutil.copyfile(SOURCE/pic['minijatura'],dst/pic['minijatura'])
            if src.suffix=='.webp':
                shutil.copyfile(src,dst/path)
            else:
                # Nova kopija bez EXIF lokacije. Evidencija u paketu prati javnu datoteku.
                with Image.open(src) as im:
                    im=ImageOps.exif_transpose(im).convert('RGB')
                im.info.clear()
                im.thumbnail((1440,1440),Image.Resampling.LANCZOS)
                im.save(dst/path,quality=90,optimize=True)
                pic.update(sha256_izvora=pic['sha256'],sha256=digest(dst/path),sirina_px=im.width,visina_px=im.height)
            if path==b['fotografije']['putanja']:
                b['fotografije']=pic
            if path==b.get('portret',{}).get('putanja'):
                b['portret']=pic
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(copy_bird,birds))


def sounds(birds, dst):
    for b in birds:
        for z in b.get('zvuci', ()):
            if not z['putanja'].startswith(f'zvuci/{b["id"]}') or z['licenca'] not in zvuci.USLOVI or digest(SOURCE/z['putanja']) != z['sha256']:
                raise ValueError('Zvuk '+b['id'])
            for key in ('putanja','spektrogram'):
                if z[key]:
                    shutil.copyfile(SOURCE/z[key],dst/z[key])


def sound(b):
    if 'zvuci' not in b:
        return ''
    out = ''
    for z in b['zvuci']:
        glas = z['glas'][:1].upper() + z['glas'][1:]
        izmena = 'isečak, ujednačena glasnoća.' if z['spektrogram'] else 'ceo snimak, bez izmena.'
        out += ((f'<h3>{escape(glas)}</h3>' if glas else '') +
                f'<audio controls preload="none" src="{z["putanja"]}" aria-label="Snimak · {escape(b["naziv_sr"])}{" · "+escape(glas) if glas else ""}"></audio>'
                f'<p class="note">{link(z["izvor"], z["autor"])} · {escape(z["drzava"])} · {escape(z["arhiv"])} · {link(z["uslovi"], z["licenca"])} · {izmena} '
                f'{escape(z["napomena"]) or "Vrstu je odredila zajednica posmatrača, a potvrdio računar programom BirdNET."}</p>')
    return (f'<section class="glas"><h2>Oglašavanje</h2>{out}{hidden(b, "zvuk")}'
            '<p class="note">Vrsta ima i glasove koji se ovde ne čuju. Ne puštajte snimke pticama u prirodi, naročito u vreme gnežđenja.</p></section>')


PROTECTED_TEXT = ('eBird za Srbiju ne deli prijave ove osetljive vrste, radi zaštite ptica. '
                  'Zato ovde nema mesečnih ni prostornih podataka. Vrsta je zabeležena u Srbiji, ali ne pokazujemo gde.')


def protected_ids():
    """Vrste koje eBird skriva u preseku za RS i XK (podaci/registar/osetljive.csv)."""
    with (PODACI/'registar'/'osetljive.csv').open(encoding='utf-8') as f:
        return {r['id'] for r in csv.DictReader(f)}


PROTECTED = protected_ids()
MERGED_TEXT = ('GBIF eBird prijave istočne i zapadne sredozemne beloguze vodi pod jednim imenom, pa ne znamo kojoj pripadaju. '
               'Zato ih ne prikazujemo. To ne znači da vrsta nije viđena.')


def calendar(pid, cells):
    totals = [sum(cell[i] for cell in cells.values()) for i in range(12)]
    return dict(zip(MONTHS, totals), id=pid, meseci=sum(n > 0 for n in totals),
                nazivi_gbif='', obuhvat=PERIOD, url='podaci.html#metod')


NO_SCRIPT = '<noscript>Uključi JavaScript za pregled baze ptica.</noscript>'


def bird_list(birds):
    """Spisak u bazi za čitače bez JavaScripta. Većina AI pretraživača ne izvršava skripte."""
    items = ''.join(f'<li>{link(b["id"]+".html", b["naziv_sr"])} <i>{escape(b["naziv_lat"])}</i></li>'
                    for b in sorted(birds, key=lambda b: b['naziv_sr']) if b['osnova'] in EVIDENCE)
    return ('<noscript><h1>Baza ptica</h1><p>Za pretragu i filtere uključite JavaScript. Svaka vrsta ima i svoju stranu.</p>'
            f'<ul class="list">{items}</ul></noscript>')


# Rečnik u bazi važi i za lokalnu arhivu (podaci/tumacenje.csv). Ovo su stavke koje na javnom sajtu glase drugačije.
PUBLIC_GUIDE = {
    'Kako čitati mesece': 'Nula znači da u izboru nema prijava. Prazno polje znači da broj ne znamo: vrsta je skrivena radi zaštite ptica ili spojena sa srodnom vrstom. '
                          'Više ljudi može prijaviti istu pticu. Podaci zavise od napora posmatrača i nisu broj jedinki.',
    'Povezivanje naziva': 'Prijave povezujemo sa profilom preko GBIF oznake vrste. Pet vrsta GBIF vodi samo do nivoa roda, pa smo njihove prijave našli po izvornom nazivu iz eBird-a i vratili ih u zbir. '
                          'Ukrštene i domaće ptice ne ulaze u kalendar.',
    'Poreklo vrednosti': 'Uz svaku osobinu na profilu stoji izvor. Značenje kolona i šifara u tabelama za preuzimanje je u datoteci opis-kolona.csv, na strani „Metod i preuzimanje“.',
    'Provera osobina': 'Vrednosti sa nejasnim rasponom ili načinom merenja izdvojene su na profilu, pod „Vrednosti za proveru“.',
    'Fotografije': 'Fotografije su smanjene i prilagođene za veb. Mesto snimanja ne mora biti u Srbiji. Autor, licenca i veza do originala stoje uz svaku.',
}
PRIVATE_GUIDE = ('Objavljivanje', 'Avibase')


def crowded_share():
    """Udeo polja Beograd–Pančevo (61-179) u prijavama svih ptica, po mesecima."""
    with gzip.open(GEO/'polja-meseci.json.gz', 'rt', encoding='utf8') as f:
        cells = json.load(f)['polja']
    total, field = [0]*12, [0]*12
    for name, record in cells.items():
        cell, m = name.rsplit('-', 1)
        total[int(m)-1] += record['total']
        if cell == '61-179':
            field[int(m)-1] += record['total']
    share = [round(100*a/b) for a, b in zip(field, total)]
    low, high = min(share), max(share)
    return (f'Polje Beograd–Pančevo daje od {low}% ({MONTH_NAMES[share.index(low)]}) do {high}% ({MONTH_NAMES[share.index(high)]}) svih eBird prijava. '
            'Zato razlika između meseci delom pokazuje kuda su posmatrači išli, a ne samo šta ptice rade.')


CROWDED = crowded_share()


def compile_data(dst, geo, series, inat, version, cautions):
    page = (SOURCE / 'Ptice-Srbije.html').read_text(encoding='utf-8')
    prefix, tail = page.split('id="podaci">', 1)
    if NO_SCRIPT not in prefix:
        raise ValueError('Nema mesta za spisak ptica u bazi')
    data = json.loads(tail.split('</script>', 1)[0])
    attach({b['id']:b for b in data['birds']})
    photos(data['birds'],dst)
    sounds(data['birds'],dst)
    data['javno'] = True
    if set(PUBLIC_GUIDE) - set(data['guide']) or set(PRIVATE_GUIDE) - set(data['guide']):
        raise ValueError('Promenjene stavke rečnika, proveriti PUBLIC_GUIDE')
    data['guide'].update(PUBLIC_GUIDE)
    for key in PRIVATE_GUIDE:
        del data['guide'][key]
    data['sources']['XK']['namena'] = 'Regionalni kod XK. Mesečni pregled i mape obuhvataju i RS i XK.'
    data['raspored'] = CROWDED
    data['godina'] = period.NOTE
    data['nedavno'] = period.RECENT_INTRO
    taxa = inat_taksoni.read()
    data['guide']['Kalendar'] = PERIOD
    data['guide']['Pregled'] = 'Javni pregled · ' + PERIOD
    for key in list(data['sources']):
        if re.fullmatch('M[01][0-9]', key):
            del data['sources'][key]
    statuses = script('status-vrsta.js')['v']
    for b in data['birds']:
        b['fotografije'] = b['galerija'][0]
        values = series.get(b['id'],[])
        b['kalendar'] = calendar(b['id'], {i:values[i:i+12] for i in range(0,len(values),12)})
        if not values and b['id'] not in znanje.MERGED:
            raise ValueError('Vrsta nema upit, nula bi bila lažna '+b['id'])
        if b['id'] in znanje.MERGED:
            b['kalendar']['spojeno'] = True
            b['kalendar']['obuhvat'] = MERGED_TEXT
        if b['id'] in PROTECTED:
            if any(values):
                raise ValueError('Osetljiva vrsta ima prijave, proveriti spisak '+b['id'])
            b['kalendar']['zasticeno'] = True
            b['kalendar']['obuhvat'] = PERIOD + '. ' + PROTECTED_TEXT
        b['seasons'] = {season:sum(n for pairs in cells.values() for _,n in pairs)
                        for season,cells in zip(SEASONS, geo['birds'][b['id']]['s']) if cells}
        if months := inat['meseci'].get(b['id']):
            b['inat'] = dict(zip(MONTHS, months))
        elif n := prijave_inat.vague(inat).get(b['id']):
            b['inat_bez_mesta'] = n
        b['tracks'] = []
        b['sites'] = []
        b['avibase'] = ''
        b['ugrozenost'] = threat(statuses[b['id']])
        if text := cautions.get(b['id']):
            b['oprez'] = text
        # „Nedavno viđeno“: broj vrste na iNaturalistu, ili 0 kada najnovije prijave ne prikazujemo.
        if b['osnova'] in EVIDENCE:
            if b['id'] in PROTECTED or b.get('oprez') == doprinesi.CAUTION:
                b['nedavno'] = 0
            elif b['id'] in taxa:
                b['nedavno'] = taxa[b['id']]
    write(dst / 'Ptice-Srbije.html', prefix.replace('</head>', RECENT_HEAD + meta('Atlas ptica Srbije', 'Pretraži ptice po imenu, staništu i statusu.') + meni.HEAD + '</head>').replace('<body>', '<body>' + meni.header('Ptice-Srbije.html'), 1)
          .replace(NO_SCRIPT, footer(version, 'podnozje') + bird_list(data['birds']), 1) +
          'id="podaci">' + raw(data) + '</script>' + tail.split('</script>', 1)[1])
    return data


def safe_maps(dst, inat):
    html = (dst/'Globus.html').read_text(encoding='utf8')
    # Drugi izvor prijava ide samo u javni nekomercijalni paket.
    second = '<script src="prijave-inat.js"></script>\n    <script src="geo-podaci.js"></script>'
    report = '<a class="prijava-greske" href="kontakt.html#greska">Prijavite grešku</a>'
    links = {'Globus.html': '<a id="map-link" href="Atlas.html">Otvori 2D mapu</a>', 'Atlas.html': '<button id="about">O podacima</button>'}
    for name, text in (('Globus.html', html.replace('<script src="geo-fino.js"></script>', '')),
                       ('Atlas.html', (dst/'Atlas.html').read_text(encoding='utf8'))):
        if text.count('<script src="geo-podaci.js"></script>') != 1:
            raise ValueError('Nema mesta za drugi izvor u '+name)
        if text.count(links[name]) != 1:
            raise ValueError('Nema mesta za prijavu greške u '+name)
        text = text.replace(links[name], links[name] + report)
        write(dst/name, meni.maps(name, text.replace('<script src="geo-podaci.js"></script>', second)))
    write_js(dst, 'prijave-inat.js', 'INAT', dict(
        kljuc=prijave_inat.KEY, doi=prijave_inat.DOI, preuzeto=inat['acquired'][:10],
        polja={pid: [cells[season] for season in SEASONS] for pid, cells in inat['polja'].items()},
        bezMesta=prijave_inat.vague(inat)))
    geo = load_grid(script('geo-podaci.js'))
    # Samo opšti lokaliteti iz objavljenih studija seobe. Bez gnezda i ostalih tačaka.
    # Slano Kopovo je poznato zaštićeno područje, pa uz njega ostaje i opis iz Kritičkog spiska.
    published = {'Slano Kopovo','Rit kod Jagodine','Rusanda','Grdelička klisura','Okolina Niša'}
    for b in geo['birds'].values():
        b['p'] = [[kind,name,round(lon,1),round(lat,1),note if src=='SK15' else '',period,src,page,taxon]
                  for kind,name,lon,lat,note,period,src,page,taxon in b['p']
                  if kind=='m' and name in published and src in geo['sources']]
    geo['trips'] = {}
    geo['zasticeno'] = sorted(PROTECTED)
    geo['spojeno'] = sorted(znanje.MERGED)
    catalog, risk = script('atlas-spisak.js'), script('status-vrsta.js')['v']
    documented = [dict(id=k, latin=geo['birds'][k]['n'][1], g=g, risk=(risk[k]['ck_g'] or '').rstrip('°'))
                  for k, g in catalog['birds'].items() if catalog['profiles'].get(k, {}).get('documented')]
    geo['oprez'] = doprinesi.cautions(doprinesi.quiet(documented, catalog['groups'], PROTECTED))
    statuses = script('status-vrsta.js')
    for st in statuses['v'].values():
        st.update(evropa='')
    write_js(dst, 'status-vrsta.js', 'STATUS', statuses)
    # Svi navodi moraju imati izričito dozvoljenu licencu.
    tracks = ocisti(filtriraj(load(GEO / 'gps/movebank.json'), sajt=True))
    write_js(dst, 'gps-rode.js', 'PRACENJE', tracks)
    return tracks, geo


def meta(title, desc, photo='fotografije/PS-0215.jpg'):
    return f"""<meta name="description" content="{escape(desc)}">
<meta property="og:type" content="website">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(desc)}">
<meta property="og:image" content="{escape(photo)}">"""


def shell(title, desc, body, version, photo='fotografije/PS-0215.jpg', page=''):
    return f"""<!doctype html>
<html lang="sr-Latn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title>{meta(title, desc, photo)}
<link rel="stylesheet" href="portal.css">{meni.HEAD}</head><body>
<a class="skip" href="#sadrzaj">Pređi na sadržaj</a>
{meni.header(page)}{meni.tabs(page)}<main id="sadrzaj" class="wrap">{body}</main>
{footer(version)}</body></html>"""


def footer(version, kind='wrap'):
    return (f'<footer class="{kind}"><span>Atlas ptica Srbije · {escape(version)}</span>' + link('pomoc.html', 'Povređena ptica') + link('prijava.html', 'Prijavite ugrožavanje ptica') + link('o-sajtu.html', 'O sajtu')
            + link('kontakt.html#greska', 'Greška na sajtu') + link('podaci.html#metod', 'Metodologija i citiranje') + '</footer>')


LIFE_SCOPE = 'Opis važi za vrstu u celom svetu. Zimovališta, brojnost i navike u Srbiji mogu biti drugačiji.'
# Opis važi za ceo areal, pa u opisu strane ne sme da se nastavi na „u Srbiji“. Deli ga i alati/prevod.mjs.
ABOUT = ' O vrsti uopšte: '
# Redovne gnezdarice bez ijedne eBird prijave (provereno na GBIF-u).
NEVER_REPORTED = {'PS-0246', 'PS-0351'}
LIFE_SOURCES = {'EURING': 'EURING 2023', 'ANAGE': 'AnAge', 'SH18': 'Storchová i Hořák 2018',
                'USGS': 'USGS 2025', 'JP20': 'Yoshiyasu i saradnici 2020', 'WWT83': 'Hillgarth i saradnici 1983'}


# Samo u javnom repozitorijumu, vidi alati/javni_repo.py. Isti tekst je u web/src/Life.tsx.
AGE_LEFT_OUT = 'Podatak nije u ovoj kopiji. Popis iz kog potiče ne navodi dozvolu za dalju podelu, pa je starost prikazana samo na sajtu.'


def life(b, sources):
    """Život i vek na statičnoj strani. Isti tekstovi i redosled kao u katalogu."""
    z = b['zivot']

    def src(code):
        return link(sources[code]['url'], LIFE_SOURCES[code])

    ages = ''.join(f'<dt>{escape(v["naziv"])}</dt><dd>{escape(v["tekst"])}<small>{escape(v["opis"])} {src(v["izvor"])}</small></dd>'
                   for v in z['vek'])
    if p := z['prosek']:
        ages += (f'<dt>Prosek za odraslu pticu</dt><dd>Još oko {escape(p["tekst"])}<small>Toliko u proseku još poživi ptica koja je već odrasla. Naš račun: godišnje ugine oko '
                 f'{p["smrtnost"]}% odraslih. {src(p["izvor"])}</small></dd>')
    ages = f'<dl>{ages}</dl>' if ages else f'<p>{AGE_LEFT_OUT}</p>' if z.get('vek_izostavljen') else '<p>Nismo našli pouzdan podatak. U popisima koje smo pregledali nema pouzdane starosti za ovu vrstu.</p>'
    if z['napomena']:
        ages += f'<p class="note">{escape(z["napomena"])}</p>'
    if any(v['izvor'] == 'EURING' for v in z['vek']):
        ages += '<p class="note">Kod vrsta koje se retko prstenuju evropski rekord može biti mnogo niži od stvarnog veka.</p>'
    traits = ''.join(f'<dt>{escape(k)}</dt><dd>{escape(v)}</dd>' for k, v in z['crte'])
    text = f'<p>{escape(z["opis"])}</p>' if z['opis'] else ''
    if w := z['zima']:
        text += f'<p>{escape(w["tekst"])} {link(w["url"], w["izvor"])}</p>'
    if not z['opis']:
        text += '<p>Opis ponašanja ne postoji u članku koji koristimo kao izvor.</p>'
    fact = f'<p class="fact"><b>Zanimljivost</b>{escape(z["fakt"])}</p>' if z['fakt'] else ''
    migration = ''
    if s := z.get('seoba'):
        migration = ('<h3 id="seoba">Zašto odlaze i kako nalaze put?</h3>' + ''.join(f'<p>{escape(x)}</p>' for x in s['tekst'])
                     + '<p class="note">Izvori: ' + ' · '.join(link(url, name) for name, url in s['izvori']) + '</p>')
    credits = []
    if z['clanak']:
        credits.append(link(z['clanak'][1], f'Wikipedia: {z["clanak"][0]}') + ' (CC BY-SA 4.0)')
    if traits:
        credits.append(src('SH18'))
    credits = f'<p class="note">Izvor: {" · ".join(credits)}</p>' if credits else ''
    if text or fact:
        # Izvor opisuje vrstu na celom arealu, pa svetski podatak ne sme da se čita kao srpski.
        text = f'<p class="note">{LIFE_SCOPE}</p>' + text
    return f"""<div class="two life"><section><h2>Život i ponašanje</h2>{text}{fact}{migration}{f'<dl>{traits}</dl>' if traits else ''}{credits}</section>
<section><h2>Koliko živi?</h2>{ages}<p class="note">{link('podaci.html#zivot', 'Rekord i prosek nisu isto. Kako čitati?')}</p></section></div>"""


def hidden(b, kind):
    """Napomena da snimaka iz Srbije ima, a da su skriveni radi zaštite (alati/galerije.py)."""
    text = b.get('skriveno', {}).get(kind)
    return f'<p class="note">{escape(text)}</p>' if text else ''


def gallery(b):
    """Sve fotografije vrste u jednom bloku, a autori u jednom spisku ispod.

    Širine prate odnos stranica, pa su slike u redu iste visine i ne seku se. Uz uspravnu naslovnu
    ostale idu u stubac sa desne strane. Preko tri ostale dele se u redove, da oznaka izgleda ostane
    čitljiva na telefonu. Raspored je u web/portal/portal.css.
    """
    pics = b['galerija']
    ratio = [p['sirina_px'] / p['visina_px'] for p in pics]
    name = escape(b['naziv_sr'])

    def shot(i):
        p = pics[i]
        extra = f'alt="{name}" style="view-transition-name:{b["id"]}"' if i == 0 else f'loading="lazy" alt="{name} · kadar {i+1}"'
        # Velika datoteka sa iNaturalista stoji uz umanjenu, pod istom adresom.
        full = escape(p['url'].replace('/large.', '/original.'))
        look = f'<span class="oznaka"><span>{escape(p["izgled"])}</span></span>' if p.get('izgled') else ''
        return (f'<a class="uvecaj" href="{p["putanja"]}" data-original="{full}" style="--r:{ratio[i]:.3f}">'
                f'<img src="{p["putanja"]}" width="{p["sirina_px"]}" height="{p["visina_px"]}" {extra}>{look}</a>')

    rest, kind, total = '', '', ratio[0]
    if len(pics) > 1:
        first = len(pics) if len(pics) < 5 else 1 + len(pics) // 2
        tall = ratio[0] < 1.15
        rest = '<div class="ostale">' + ''.join(shot(i) for i in range(1, first)) + '</div>'
        if first < len(pics):
            rest += (f'<div class="ostale red" style="--s:{sum(ratio[first:]):.3f}">'
                     + ''.join(shot(i) for i in range(first, len(pics))) + '</div>')
        kind = ' uspravna' if tall else ' par' if len(pics) == 2 else ''
        total = 1 / sum(1 / r for r in ratio[1:first]) if tall else sum(ratio[1:first])
    credits = ''.join(f'<li>{credit(p)}</li>' for p in pics)
    return (f'<figure class="galerija{kind}" style="--r:{ratio[0]:.3f};--s:{total:.3f}">{shot(0)}{rest}'
            f'<figcaption><ol>{credits}</ol>{hidden(b, "foto")}</figcaption></figure>')


def photo_box(count):
    """Okvir za fotografiju preko profila. Puni ga web/portal/slika.js."""
    steps = ('<button data-korak="-1" aria-label="Prethodna fotografija">‹</button><span class="broj" aria-live="polite"></span>'
             '<button data-korak="1" aria-label="Sledeća fotografija">›</button>') if count > 1 else '<span class="broj" hidden></span>'
    return (f'<dialog id="slika" aria-label="Fotografija ptice"><img alt=""><div class="traka"><p class="potpis"></p>'
            f'<a class="original" target="_blank" rel="noreferrer">Puna veličina ↗</a>{steps}</div>'
            '<button class="zatvori" aria-label="Zatvori">✕</button></dialog><script src="slika.js"></script>')


def year_fields(values, base):
    """Godina jedne ptice u poljima: udeo vrste među prijavama svakog meseca, osam polja je najjači mesec.

    Ispod 20 prijava jedan nalaz bi izgledao kao pun mesec, pa ostaju samo brojevi.
    """
    if sum(values) < 20:
        return ''
    share = [n / total for n, total in zip(values, base)]
    top = share.index(max(share))
    # Mesec sa prijavama ima bar jedno polje. Okvir je samo mesec bez ijedne.
    height = [max(1, int(x / share[top] * 8 + .5)) if n else 0 for n, x in zip(values, share)]
    columns = ''.join(f'<div class="p{h}{" vrh" if m == top else ""}" style="--m:{m}">{"<i></i>" * 8}<b>{MONTHS[m]}</b></div>'
                      for m, h in enumerate(height))
    rate = share[top] * 1000
    text = 'manje od 0,1' if rate < .1 else f'{rate:.1f}'.replace('.', ',').removesuffix(',0')
    # Prazan prostor iznad stupca, mesec bez prijava i mesec sa jednom prijavom ne smeju da se pomešaju.
    empty = ' Prazni kvadrati iznad stupca samo pokazuju dokle bi mogao da ide.'
    if any(n and int(x / share[top] * 8 + .5) == 0 for n, x in zip(values, share)):
        empty += ' I mesec sa samo nekoliko prijava dobija jedan pun kvadrat.'
    if 0 in height:
        empty += ' Mesec bez ijedne prijave ima samo okvir na dnu, što ne dokazuje da ptice nema.'
    return (f'<div class="godina" aria-hidden="true">{columns}</div>'
            f'<p class="note">Najviši stubac: {MONTH_NAMES[top]}, {text} od 1.000 prijava svih vrsta u tom mesecu. '
            f'Ostali meseci su prikazani u odnosu na njega.{empty} Udeo raste i kad druge vrste odu na seobu ili kad su liste posmatrača kraće.</p>')


ABC = 'a b c č ć d dž đ e f g h i j k l lj m n nj o p r s š t u v z ž'.split()


def alphabetical(name):
    """Redosled srpske latinice. Običan bi č, š i ž stavio posle z."""
    return [ABC.index(x) if x in ABC else -1 for x in re.findall('dž|lj|nj|.', name.lower())]


def neighbours(before, after):
    """Susedne vrste istim redom kao na Globusu, pa su srodne ptice jedna do druge."""
    return ('<nav class="susedi" aria-label="Druge vrste">'
            f'<a rel="prev" href="{before["id"]}.html"><small>Prethodna vrsta</small><b>{escape(before["naziv_sr"])}</b></a>'
            f'<a rel="next" href="{after["id"]}.html"><small>Sledeća vrsta</small><b>{escape(after["naziv_sr"])}</b></a></nav>')


RECENT_HEAD = '<link rel="stylesheet" href="nedavno.css"><script src="uzivo-polja.js" defer></script><script src="uzivo.js" defer></script>'


def recent(b):
    """Najnovije prijave sa iNaturalista. Iste rečenice su u web/src/Recent.tsx."""
    if 'nedavno' not in b:
        return ''
    if not b['nedavno']:
        return ('<section id="nedavno"><h2>Nedavno viđeno</h2><p class="protected"><b>Skriveno radi zaštite.</b> '
                f'<span>{period.RECENT_HIDDEN}</span> {link("podaci.html#osetljive", "Zašto?")}</p></section>')
    return (f'<section id="nedavno"><h2>Nedavno viđeno</h2><p>{period.RECENT_INTRO} {link(period.WHY, "Zašto?")}</p>'
            f'<div data-nedavno="{b["nedavno"]}" translate="no"></div><p class="note">{period.RECENT_NOTE}</p></section>')


# Stoji uz same brojeve, i to samo kad neki mesec ima nulu. Iznad grafikona se čitalo kao da je nula prazan kvadrat.
ZERO = '<p class="note">Nula znači da za taj mesec nema prijava iz ovog izvora. To ne dokazuje da ptice tada nema.</p>'


def with_map(chart, small_map):
    """Grafikon meseci i mapa istih prijava jedno pored drugog. Ispod 20 prijava grafikona nema, a mapa ostaje."""
    if not small_map:
        return chart
    alone = '' if chart else ' bez-grafikona'
    # Na telefonu je mapa odmah ispod grafikona, da se izbor meseca i mapa vide na jednom ekranu.
    fields, note = chart.split('<p class="note">', 1) if chart else ('', '')
    note = '<p class="note">' + note if note else ''
    script = '<script src="mala-mapa.js"></script>' if small_map['pick'] else ''
    return (f'<div class="prijave-mesta{alone}"{small_map["pick"]}>{small_map["guide"]}{fields}{small_map["map"]}'
            f'{small_map["text"]}{note}</div>{script}')


def profile(b, st, version, sources, base, gap='', nav='', small_map=None):
    pid = b['id']
    pic = b['galerija'][0]
    name, latin = escape(b['naziv_sr']), escape(b['naziv_lat'])
    traits = b['traits']
    look = ''
    if 'izgled' in b:
        title, url, _ = b['izgled']['clanak']
        look = (f'<p><b>Izgled:</b> <span>{escape(b["izgled"]["opis"])}</span></p><p class="note">Naš sažetak prema fotografijama i članku '
                f'{link(url, "Wikipedia: " + title)} (CC BY-SA 4.0).</p>')
    facts = ''.join(f'<dt>{escape(t["naziv"])}</dt><dd>{escape(t.get("prikaz") or f'{t["vrednost"]} {t["jedinica"] or ""}'.strip())}</dd>'
                    for k in ('masa','krilo','sredine','ishrana','kretanje') if (t := traits.get(k)))
    local = traits.get('staniste_srbija')
    local_html = (f'<h2>{escape(local["naziv"])}</h2><p>{escape(local["vrednost"][0].upper()+local["vrednost"][1:])}.</p>'
                  f'<p>Izvor: Kritički spisak ptica Srbije 2015, {escape(local["polja"])}</p>') if local else ''
    months = ''.join(f'<li>{m}<b>{num(b["kalendar"][m])}</b></li>' for m in MONTHS)
    zero = 0 in [b['kalendar'][m] for m in MONTHS]
    if b['kalendar'].get('zasticeno'):
        calendar_html = (f'<p class="protected"><b>Skriveno radi zaštite.</b> {escape(PROTECTED_TEXT)} '
                         + link('podaci.html#osetljive', 'Zašto?') + '</p>')
    else:
        calendar_html = f'<p class="protected"><b>Spojeno sa srodnom vrstom.</b> {escape(MERGED_TEXT)}</p>' if b['kalendar'].get('spojeno') else (f'<p>{escape(b["kalendar"]["obuhvat"])}. {link("o-podacima.html#gbif","Šta su eBird i GBIF?")}</p>\n{with_map(year_fields([b["kalendar"][m] for m in MONTHS], base), small_map)}<ol class="months">{months}</ol>{ZERO if zero else ""}<p class="note">{CROWDED}</p>')
        calendar_html += f'<p class="note">{period.NOTE_HTML}</p>'
        if pid in NEVER_REPORTED:
            calendar_html += (f'<p class="note">Ova ptica se gnezdi u Srbiji, a ovde stoje same nule. Živi samo visoko na Šar-planini i Prokletijama, odakle na eBird stiže malo prijava. '
                              f'{link("sta-ne-znamo.html?spisak=malo#praznine","Druge gnezdarice sa malo prijava")}</p>')
        if second := b.get('inat'):
            shown = ''.join(f'<li>{m}<b>{num(second[m])}</b></li>' for m in MONTHS)
            calendar_html += (f'<h3>Drugi izvor · iNaturalist</h3><p>Nalaza sa fotografijom ili zvukom: {num(sum(second.values()))}. '
                              'Određenje su potvrdili drugi korisnici. Ne sabiramo ih sa eBird prijavama, jer ista osoba '
                              f'može da prijavi istu pticu u oba. GBIF, 2000–2025, CC BY-NC.</p><ol class="months inat">{shown}</ol>' + (ZERO if 0 in second.values() and (b['kalendar'].get('spojeno') or not zero) else ''))
        elif n := b.get('inat_bez_mesta'):
            calendar_html += f'<p class="note">iNaturalist prijave sa zamagljenim ili nepreciznim mestom: {num(n)}. Ne računamo ih, pa ovo ne znači da ptica nije prijavljena.</p>'
    conflict = {'PS-0045':'B / B','PS-0025':'A1 / G?', 'PS-0186':'A2 / N','PS-0261':'A1 / G'}.get(pid)
    history = ''
    if b['strana_sk']:
        history = f'<li>Šćiban i sar. 2015, str. {escape(b["strana_sk"])} · prisustvo {escape(b["kategorija_sk"])} · gnežđenje {escape(b["gnezdjenje_sk"] or "bez oznake")}</li>'
    if conflict and b['strana_sk']:
        history += ('<li>Uz opis vrste stoji E (nestala posle 1950). Isti opis kaže da je poslednji siguran nalaz iz 1934. i da 1940. ptica više nije nađena. Zato pratimo prilog knjige (str. 168), gde stoji B.</li>'
                    if pid == 'PS-0045' else f'<li>Prilog iste knjige navodi drugačije oznake ({conflict}). Ovde pratimo opis vrste.</li>')
    if b['osnova']=='Crvena knjiga':
        history += (f'<li>{link(b["url"], "Crvena knjiga (2018)")} · do 2016. · '
                    f'gnezdeća populacija: {escape(in_words(st["ck_g"]))} · van gnežđenja: {escape(in_words(st["ck_ng"]))}</li>')
    else:
        history += f'<li>{link(b["url"], b["osnova"])} · {escape(full_names(st["status"]))}</li>'
    if st['status'] == 'Moguća gnezdarica' and b['napomena']:
        history += f'<li>{escape(b["napomena"])}</li>'
    if event := st.get('novost'):
        history += f'<li>{escape(event["tekst"])} {link(event["url"],event["izvor"])}</li>'
    if st['pop']:
        history += f'<li>{escape(st["pop"])} {escape(st["izvor_pop"])}</li>'
        if not st.get('novost'):
            history += '<li>Noviju procenu za celu Srbiju nismo uneli. Današnja brojnost može biti drugačija.</li>'
    elif 'G' in (codes := (b['gnezdjenje_sk'] or '').split(',')) and 'E' not in codes:
        history += ('<li>Procenu brojnosti nismo uneli. Procene za gnezdarice Srbije u periodu 2008–2013. dala je knjiga Puzovića i saradnika (2015). '
                    + link('sta-ne-znamo.html#praznine', 'Šta još nedostaje') + '</li>')
    for trend, years_of in [('trend','period_trenda'), ('trend_dugi','period_dugi')]:
        if st[trend]:
            history += f'<li>{escape(st[years_of])} · {escape(st[trend])} · {escape(st["izvor_trenda"])}</li>'
    if st['razlika_sk_ck']:
        history += f'<li>{escape(st["razlika_sk_ck"])}</li>'
    uncertain = '<p class="note">Crvena knjiga među gnezdarice ubraja i moguće gnežđenje do 2016.</p>' if '¹' in b['status'] else ''
    body = f"""<section class="intro"><article><small>{pid}</small>
<h1>{name}</h1><p><i>{latin}</i></p><p>{escape(full_names(st["status"]))}</p>{look}{domace.kin_note(pid)}{threat_html(b["ugrozenost"])}{uncertain}
<a class="cta" href="Ptice-Srbije.html#{pid}">Mapa, mere i svi izvori →</a> <a class="sub" href="Globus.html#{pid}">Na mapi →</a></article>
{gallery(b)}</section>
{sound(b)}{life(b, sources)}<h2>Prijave po mesecima</h2>{calendar_html}{recent(b)}{gap}<div class="two"><div><h2>Izvori statusa</h2><ul>{history}</ul>
<p>Oznake su vezane za vreme objavljivanja izvora. {link('podaci.html#metod','Kako čitati podatke')}</p></div>
<div>{local_html}<h2>Globalne osobine</h2><dl>{facts}</dl><p>BIRDBASE i AVONET · CC BY 4.0</p></div></div>{nav}{photo_box(len(b['galerija']))}<script src="otkrivanje.js"></script>"""
    # Vrednosti iz b, a ne name i latin, jer shell sam sređuje znakove za HTML.
    title = f'{b["naziv_sr"]} ({b["naziv_lat"]})'
    desc = f'{title} u Srbiji. Ponašanje, životni vek, mesečne prijave i status.'
    if text := b['zivot']['opis']:
        desc += ABOUT + text
    html = shell(title+' · Atlas ptica Srbije', desc, body, version, pic['putanja'], pid+'.html')
    return html.replace('</head>', RECENT_HEAD + '</head>', 1)


def bars(groups):
    return ''.join(f'<li><span>{escape(key)}</span><meter value="{n}" max="{max(groups.values())}">{n}</meter><b>{n}</b></li>'
                   for key, n in groups.most_common())


# Istorijski primer iz provere 2b51271. Brojevi pripadaju tom preseku,
# nezavisno od tekućeg kalendara.
REVIEW_TOTAL, REVIEW_GROUPED = 885_283, 882_625
REVIEW_GAP = REVIEW_TOTAL - REVIEW_GROUPED


def door(picture, title, text, url, label):
    """Ulaz sa početne: pitanje posetioca i strana koja na njega odgovara."""
    return (f'<a class="door" href="{url}"><span class="pic">{picture}</span><b>{title}</b><span>{text}</span>'
            f'<em>{label} <i aria-hidden="true">→</i></em></a>')


def homepage(rows, tracks, version, unknown=''):
    total = sum(sum(r['m']) for r in rows)
    active = sum(bool(sum(r['m'])) for r in rows)
    gps = sum(len(g['ptice']) for g in tracks.values())
    tracked = ('praćena jedinka' if gps%10==1 and gps%100!=11 else
               'praćene jedinke' if 2<=gps%10<=4 and not 12<=gps%100<=14 else 'praćenih jedinki')
    counts = ((len(rows),'dokumentovanih profila'), (active, 'profila sa prijavama'), (total,'prijava u kalendaru'), (gps,tracked))
    stats = ''.join(f'<div><strong>{num(n)}</strong>{s}</div>' for n,s in counts)
    featured = next(r for r in rows if r['id']=='PS-0215')
    doors = (door('<img src="minijature/PS-0282.webp" alt="">', 'Koja je ovo ptica?', 'Prepoznajte je po veličini, slici, staništu i mesecu ili uporedite slične vrste.', 'Ptice-Srbije.html#baza?prepoznaj=1&amp;sort=prijave', 'Prepoznaj pticu')
             + door('<img src="fotografije/galerija/114280212.webp" alt="">', 'Gde živi i kuda se seli?', 'Prijave po sezonama, gnežđenje, seobe i praćene ptice.', 'Globus.html', 'Globus')
             + door('<img src="minijature/PS-0150.webp" alt="">', 'Gde da ih gledam?', 'Mesta za izlazak, zaštićena područja na mapi i pravila ponašanja.', 'mesta.html', 'Gde gledati ptice')
             + door('<img src="minijature/PS-0157.webp" alt="">', 'Šta još ne znamo?', 'Pronađite kraj i mesec u kojima vaše posmatranje najviše vredi.', 'ucestvujte.html', 'Učestvujte u istraživanju'))
    body = f"""<section class="intro home"><article><small>Interaktivna enciklopedija, mape i podaci</small>
<h1>Atlas ptica Srbije</h1>
<p>Upoznajte ptice Srbije i pogledajte gde i kada su ih posmatrači beležili.</p>
<form id="trazi" class="search" action="Ptice-Srbije.html" role="search"><input type="search" list="imena" autocomplete="off" aria-label="Pretraži ptice" placeholder="Ime ptice, npr. vodomar"><button>Nađi</button><datalist id="imena"></datalist></form>
<p class="hitna"><a href="pomoc.html">Našli ste povređenu pticu?</a></p>
<ul class="promise"><li>Besplatno</li><li>Bez reklama</li><li>Iz prijava posmatrača i stručne literature</li></ul>
<p class="about"><a href="#danas">Pogodite pticu dana ↓</a></p>
<p class="about"><a href="o-sajtu.html">O sajtu i njegovoj misiji →</a></p>
</article><figure><a href="PS-0215.html"><img fetchpriority="high" src="{featured['cover']}" alt="Vodomar" style="view-transition-name:PS-0215"></a>
<figcaption><b>Vodomar</b> · <i>Alcedo atthis</i> · {featured['credit']}</figcaption></figure></section>
<div class="doors">{doors}</div>
{unknown}
<div class="stats">{stats}</div>
<p class="note">eBird preko GBIF-a, 2000–2025, RS i XK. Broj prijava zavisi i od toga gde i kada posmatrači izlaze na teren. Profili uključuju i istorijske i unete vrste, pa njihov broj nije broj ptica koje danas žive u Srbiji. Praćene jedinke su uglavnom iz drugih zemalja. <a href="o-podacima.html#gbif">Šta je GBIF?</a> · <a href="brojke.html">Ptice u brojkama</a></p>
<p class="note">{period.NOTE_HTML}</p>
<section id="danas" hidden><canvas id="danas-slika" width="960" height="720" role="img" aria-label="Fotografija ptice složena od polja"></canvas>
<article><h2>Pogodite pticu dana</h2><p>Svakog dana druga. Fotografija se izoštrava iz polja. Što ranije pogodite, to ste je prepoznali iz manje podataka.</p>
<div id="danas-odgovori" class="odgovori" role="group" aria-label="Ponuđene ptice"></div><p id="danas-stanje"></p><div id="danas-ishod" aria-live="polite"></div>
<div class="radnje"><button type="button" id="danas-izostri">Izoštri</button><button type="button" id="danas-prikazi">Prikaži odgovor</button><button type="button" id="danas-sledeca">Sledeća ptica</button></div></article></section>
<script src="pregled.js"></script><script src="pocetna.js"></script><script src="neznanje.js"></script>"""
    return shell('Atlas ptica Srbije · Interaktivna enciklopedija, mape i podaci', 'Ptice Srbije: profili vrsta sa fotografijama i zvukom, kada i gde su beležene, seobe, mapa i 3D globus. Besplatno i bez reklama.',body,version,featured['cover'],'index.html')


def numbers(rows, groups, version, lists):
    kinds = Counter(breeding_kind(r['status']) for r in rows)
    letters = Counter(sk_kind(r['sk']) for r in rows)
    risk = Counter(CODES.get(r['risk'],'Ostale oznake') for r in rows)
    opts = ''.join(f'<option value="{i}">{escape(g[1])}</option>' for i,g in enumerate(groups) if any(r['g']==i for r in rows))
    body = f"""<section class="numbers"><h1>Ptice u brojkama</h1>
<p>Kada se vrste beleže, koje se gnezde, koliko su ugrožene i kolike su. Izaberite pitanje.</p>
<nav class="chips" aria-label="Na ovoj stranici"><a href="#kalendar">Po mesecima</a><a href="#istorija">Kroz godine</a><a href="#gnezdarice">Gnežđenje</a><a href="#ugrozenost">Ugroženost</a><a href="#osobine">Masa i krila</a><a href="#spisak">Abecedni spisak</a></nav></section>
<section class="svako"><div><h2>Svako polje je jedna vrsta</h2>
<p>Vodomar je složen od {num(len(rows))} polja, po jedno za svaku dokumentovanu vrstu. Izaberite pitanje i ista polja se presele u odgovor.</p>
<div id="pitanja" class="pitanja" role="group" aria-label="Pitanje"><button type="button" aria-pressed="true">Vodomar</button><button type="button" aria-pressed="false">Ko se gnezdi?</button><button type="button" aria-pressed="false">Ko je ugrožen?</button><button type="button" aria-pressed="false">Koliko su teške?</button></div>
<p id="krajnje" hidden></p>
<p id="polje-vrste">Pređite preko polja ili ga dodirnite.</p></div>
<div id="sva-polja" class="ptica" data-znak="{' '.join(znak.PUN)}" role="img" aria-label="Polja vrsta. Isti brojevi su u trakama i tabelama ispod."></div></section>
<section id="kalendar"><small>Sezonski pregled</small><h2>Kada se ptice beleže?</h2>
<p>Uporedite prijave po mesecima. Za svaki mesec udeo se računa među svim prijavama dokumentovanih profila u mreži. Jedna ptica može biti prijavljena više puta. U prikazu „Zajedno“ gornji broj je eBird, a donji plavi iNaturalist.</p>
<div class="tools"><label>Grupa <select id="grupa">{opts}</select></label>
<label>Izvor <select id="izvor"><option value="oba">Zajedno</option><option value="ebird">eBird</option><option value="inat">iNaturalist</option></select></label>
<label>Vrednost <select id="mera"><option value="share">Udeo prijava (%)</option><option value="raw">Broj prijava</option></select></label></div>
<p class="note" id="opis">Jača boja znači veću vrednost. Crtica označava mesec bez prijava. Udeo može da poraste i zato što su druge vrste otišle na seobu. Na uskom ekranu pomerite tabelu u stranu.</p>
<p class="note">{CROWDED}</p>
<div class="scroll" tabindex="0" role="region" aria-label="Tabela po mesecima"><table aria-describedby="opis"><thead><tr><th scope="col">Vrsta</th>{''.join(f'<th scope="col">{m}</th>' for m in MONTHS)}</tr></thead><tbody id="grid"></tbody></table></div></section>
<section id="gnezdarice"><small>Dve knjige, isto pitanje</small><h2>Koje vrste se gnezde u Srbiji?</h2>
<div class="metrics" role="group" aria-label="Izvor statusa" hidden><button data-status="oba" aria-pressed="true">Zajedno</button><button data-status="ck" aria-pressed="false">Crvena knjiga 2018</button><button data-status="sk" aria-pressed="false">Šćiban i sar. 2015</button></div>
<div class="two"><div data-source="ck"><h3>Crvena knjiga 2018 i noviji nalazi</h3><ul class="bars">{bars(kinds)}</ul>
<p class="note">Stanje do 2016. Oznaka „Gnezdarica“ ovde uključuje i verovatno i moguće gnežđenje. Nove i nedavno potvrđene gnezdarice brojimo odvojeno.</p></div>
<div data-source="sk"><h3>Kritički spisak 2015</h3><ul class="bars">{bars(letters)}</ul>
<p class="note">Broji gnežđenja kroz istoriju, pa ne kaže da li se vrsta gnezdi i danas. „Samo nesigurni navodi“ su vrste čije gnežđenje nikad nije pouzdano potvrđeno.</p></div></div>
<p class="note">Obuhvat obe knjige, kao i prijava na ovoj strani, uključuje Kosovo i Metohiju.</p></section>
<section id="ugrozenost"><small>Crvena knjiga · do 2016.</small><h2>Ugroženost gnezdećih populacija</h2><ul class="bars">{bars(risk)}</ul>
<p class="note">Ostale oznake uključuju vrste bez primenljive ocene za gnezdeću populaciju.</p></section>
<section id="istorija"><small>eBird · 2000–2025</small><h2>Kako se menjalo beleženje?</h2>
<p>Izaberite vrstu da uporedite mesece i godine. Poslednje tri kolone prikazuju prijave vrste, sve prijave ptica i broj eBird lista, odnosno obilazaka. Rast broja prijava sam po sebi ne pokazuje rast populacije. Ni udeo ne pokazuje trend: {lists} Kad su liste duže, udeo svake vrste pada, i ako je ptica jednako česta. Na spisku nema osam osetljivih vrsta, jer eBird skriva njihove prijave.</p>
<label>Vrsta <select id="vrsta"></select></label>
<p id="period" class="note"></p>
<p class="note">{period.NOTE_HTML}</p>
<div class="scroll" role="region" tabindex="0" aria-label="Godišnji pregled">
<table><thead><tr><th scope="col">Godina</th>{''.join(f'<th scope="col">{m}</th>' for m in MONTHS)}<th>Vrsta</th><th>Sve ptice</th><th>Liste</th></tr></thead><tbody id="years"></tbody></table></div></section>
<section id="osobine"><small>BIRDBASE i AVONET · ceo areal</small><h2>Masa i dužina krila</h2>
<p>Izaberite grupu, zatim pticu na grafikonu ili u tabeli. Dužina krila meri se od pregiba do vrha pera. Obe ose su logaritamske da bi se videle i male i velike vrste.</p>
<label>Grupa <select id="grupa-mera">{opts}</select></label>
<div class="traits"><div><div class="scatter" id="grafik"></div><p id="tacka" aria-live="polite"></p></div>
<div class="scroll" role="region" tabindex="0" aria-label="Mere i ishrana"><table><thead><tr><th>Vrsta</th><th>Masa (g)</th><th>Krilo (mm)</th><th>Ishrana</th><th>Jaja</th></tr></thead><tbody id="mere"></tbody></table></div></div>
<p class="note">Prikazane su vrste sa dostupnim podacima za obe mere. Klik na naziv vodi do profila. Za vrednosti i napomene iz izvornog skupa pogledajte osobine u bazi.</p></section>
<noscript>Za grafikone uključite JavaScript. Profili su dostupni u abecednom pregledu.</noscript><details id="spisak"><summary>Abecedni pregled dokumentovanih profila</summary><ul class="list">
{''.join('<li>'+link(r['id']+'.html',r['name'])+'</li>' for r in rows)}</ul></details>
<script src="pregled.js"></script><script src="godine.js"></script><script src="portal.js"></script><script src="brojke-polja.js"></script>"""
    return shell('Ptice u brojkama · Atlas ptica Srbije', 'Prijave ptica Srbije po mesecima i godinama, gnežđenje, ugroženost i telesne mere.',body,version,page='brojke.html')


def longer_lists(years):
    """Prosečan broj vrsta na listi, da se vidi zašto udeo opada."""
    first, last = 2014, 2025
    mean = [sum(years['total'][i:i+12]) / sum(years['liste'][i:i+12]) for i in ((first-2000)*12, (last-2000)*12)]
    if mean[1] <= mean[0]:
        raise ValueError('Liste nisu duže, izmeniti tekst uz godišnji pregled')
    return 'prosečna eBird lista imala je {} vrste {}, a {} vrste {}.'.format(*(x for m, y in zip(mean, (first, last)) for x in (f'{m:.1f}'.replace('.', ','), y)))


# Prikaz, izvor i granica izvora. Kratko, za posetioca.
VIEWS = (
    ('Gde je viđena', 'eBird i iNaturalist preko GBIF-a, 2000–2025.', 'Gustinu ptica. Više prijava često znači više posmatrača.'),
    ('Nedavno viđeno', 'iNaturalist uživo, poslednjih 12 meseci. Potvrđene prijave sa slobodnom licencom.', 'Koliko je ptica česta. Ne ulazi u mape i kalendar.'),
    ('Kalendar i sezone', 'Isti zapisi kao na mapi.', 'Datum dolaska ili odlaska. Mesec bez prijava nije dokaz odsustva.'),
    ('Bogatstvo vrsta', 'Unija vrsta iz oba izvora po polju.', 'Pravi broj vrsta u slabo obiđenim poljima. Uporedite sa prijavama svih ptica.'),
    ('Upiti', 'eBird po polju i mesecu, uz broj obilazaka. iNaturalist je naveden odvojeno.', 'Odsustvo vrste. „Nedostaje“ je trag za proveru na terenu, a ne dokaz.'),
    ('Oblasti gnežđenja', 'Crvena knjiga 2018, stanje do 2016. Gde ona ne deli Srbiju na oblasti, sažetak je iz Šćibana i sar. 2015.', 'Mesta gnezda. Šrafura preko cele Srbije znači samo da je vrsta široko raširena.'),
    ('Status gnežđenja', 'Crvena knjiga 2018 i Šćiban i sar. 2015, odvojeno. Noviji nalazi imaju svoj datum.', 'Sadašnje stanje svake vrste.'),
    ('Ugroženost u Srbiji', 'Crvena knjiga 2018, posebno za gnezdeću i negnezdeću populaciju.', 'Gde ptica živi. Ocena važi za celu Srbiju.'),
    ('Ugroženost u svetu', 'Crvena lista IUCN preko GBIF-a, verzija 2026-1, CC BY 4.0. Godina procene je na profilu.', 'Stanje u Srbiji. Neke vrste IUCN ocenjuje zajedno sa srodnicima.'),
    ('Brojnost i trend', 'Uglavnom Puzović i sar. 2015, prema Crvenoj knjizi. Većina procena je za 2008–2013.', 'Današnju brojnost.'),
    ('Seobe po regionima', 'Sve zbirke GBIF-a sa slobodnom licencom, 2000–2025.', 'Kuda sele ptice iz Srbije. Obuhvata sve populacije vrste.'),
    ('Mesta na seobi u Srbiji', 'Objavljeni radovi sa pet mesta.', 'Sva mesta na kojima se ptice zadržavaju. Većina podataka je sa jednog mesta, iz Rita kod Jagodine.'),
    ('Praćene ptice', 'Movebank i GBIF, objavljene studije.', 'Put drugih ptica. Jedinke su uglavnom obeležene u drugim zemljama. Za beloglave supove mesto obeležavanja nije objavljeno.'),
    ('Zaštićena područja', 'EEA NatDA v24 za granice i Centralni registar (Zavod za zaštitu prirode Srbije) za kategorije, 2026.', 'Pravni dokaz o granici ili zone I, II i III stepena.'),
    ('Mesta za posmatranje', 'Izleti i praćenja Društva za zaštitu i proučavanje ptica Srbije, 2022–2026.', 'Rang-listu. Broj vrsta sa jednog izleta zavisi od vremena, trajanja i broja ljudi.'),
    ('Stanište u Srbiji', 'Šćiban i sar. 2015, za gnezdarice i stalne vrste.', 'Ceo svetski areal. On je naveden posebno, iz BIRDBASE-a.'),
    ('Stanište u svetu, ishrana, kretanje, gnezdo', 'BIRDBASE, ceo areal vrste.', 'Ponašanje populacije u Srbiji.'),
    ('Telesne mere', 'AVONET i BIRDBASE, proseci vrste.', 'Mere ptica iz Srbije.'),
)


def life_files(dst, version):
    """Javna preuzimanja bez EURING popisa i bez engleskih navoda."""
    for source, target in [('zivot.csv', 'zivot.csv'), ('izgled.csv', 'izgled.csv'), ('vek.csv', 'zivotni-vek.csv')]:
        columns = preuzimanja.header(target)
        preuzimanja.write(dst, target, [[(r | {'izdanje': version})[c] for c in columns] for r in redovi(REGISTAR/source)])


# Isti upit kao alati/godine.py. Primer daje samo zbirove po mesecima, bez pojedinačnih zapisa.
RECIPE = [('datasetKey', f'{PARAMS["datasetKey"]} (EOD – eBird Observation Dataset)'), ('country', 'RS, XK'), ('year', '2000,2025'), ('month', '1–12'),
          ('taxonKey', '2481912 (Ciconia ciconia)'), *((k, str(PARAMS[k])) for k in ('basisOfRecord', 'occurrenceStatus', 'hasCoordinate', 'hasGeospatialIssue')),
          ('license', ', '.join(PARAMS['license']))]
STORK = BASE + 'occurrence/search?' + urlencode(dict({k: PARAMS[k] for k in ('datasetKey', 'country', 'basisOfRecord', 'occurrenceStatus', 'hasCoordinate', 'hasGeospatialIssue', 'license')},
                                                     year='2000,2025', taxonKey=2481912, facet='month', facetLimit=12, limit=0), doseq=True)


def methodology(data, tracks, version, n, total, inat, quiet_n):
    lives = [b['zivot'] for b in data['birds']]
    life_counts = dict(evropa=sum(any(v['izvor']=='EURING' for v in z['vek']) for z in lives),
                       dopuna=sum(any(v['izvor'] in ('USGS', 'JP20', 'WWT83') for v in z['vek']) for z in lives),
                       prosek=sum(bool(z['prosek']) for z in lives),
                       bez=sum(not z['vek'] and not z['prosek'] and not z.get('vek_izostavljen') for z in lives),
                       bez_opisa=sum(not z['opis'] for z in lives))
    looks = sum('izgled' in b for b in data['birds'])
    names = {b['id']: b['naziv_sr'] for b in data['birds']}
    sounds_n = sum('zvuci' in b for b in data['birds'] if b['osnova'] in EVIDENCE)
    ours = [[p for p in b['galerija'] if p.get('drzava') in ('Srbija', 'Kosovo i Metohija')] for b in data['birds']]
    ours_n, ours_birds = sum(map(len, ours)), sum(map(bool, ours))
    protected_links = ', '.join(link(pid+'.html', names[pid]) for pid in sorted(PROTECTED, key=lambda k: names[k]))
    views = ''.join(f'<tr><th scope="row">{escape(a)}</th><td>{escape(b)}</td><td>{escape(c)}</td></tr>' for a, b, c in VIEWS)
    datasets = '<li>' + link('https://doi.org/10.15468/aomfnb','EOD – eBird Observation Dataset · Cornell Lab of Ornithology') + ' · CC BY 4.0 · zbirni prikaz po vremenu i poljima.</li>'
    datasets += '<li>' + link('https://doi.org/'+inat['doi'],'iNaturalist Research-grade Observations') + f' · CC BY-NC 4.0 · {num(inat["ukupno"])} zapisa za Srbiju, preuzeto {inat["acquired"][:10]}.</li>'
    skipped = inat['izuzeto']
    review = inat['ukupno'] - sum(skipped.values()) - sum(sum(b['inat'].values()) for b in data['birds'] if 'inat' in b and b['osnova'] in ('Crvena knjiga','Dodatni nalaz'))
    tracking = ''.join(f'<li>{link(s["url"], s["izvor"])} · {escape(s["licenca"])}</li>'
                       for group in tracks.values() for s in group['skupovi'])
    recipe = ''.join(f'<tr><th scope="row">{k}</th><td>{escape(v)}</td></tr>' for k, v in RECIPE)
    verbatim = ', '.join(f'<i>{v}</i>' for v in NAMES.values())
    publications = ''.join(f'<li>{link(s["url"], s["naziv"])}</li>' for s in data['sources'].values())
    body = f"""<article class="reading"><small>Otvoreni pregled · {escape(version)}</small>
<h1>Metod i preuzimanje</h1>
<p>Registar sadrži {len(data['birds'])} profila. Dokumentovano je {n} zapisa, uključujući istorijske. Ostali se mogu istraživati u radnom delu kataloga. Ukupan broj zapisa nije broj današnjih divljih vrsta Srbije.</p>
<p>Prvi put čujete za GBIF? {link("o-podacima.html","Počnite od toga kako nastaju podaci")}. Ovde su metod, licence, preuzimanje i citiranje.</p>
<a class="cta" href="#preuzimanje">Sve tabele za preuzimanje</a>
<p>{link("opis-kolona.csv","Opis kolona (CSV)")} · {link("izdanje.json","Verzija i obuhvat (JSON)")} · {link("Ptice-Srbije.html#izvori","Rečnik oznaka")}</p>
<nav aria-label="Na ovoj stranici"><a href="#preuzimanje">Preuzimanje</a><a href="#metod">Prijave</a><a href="#upit">Tačan upit</a><a href="#prikazi">Izvor po prikazu</a><a href="#seobe">Seobe</a><a href="#pracenje">Praćenje ptica</a><a href="#zivot">Život i vek</a><a href="#knjige">Knjige i fotografije</a><a href="#citiranje">Citiranje</a></nav>
<section id="preuzimanje" tabindex="-1"><h2>Tabele za preuzimanje</h2>
<p>Tabele su CSV datoteke u kodu UTF-8, sa zarezom između kolona i tačkom u decimalnim brojevima. Povezuju se preko kolona „id“ i „polje“. Šta znači svaka kolona piše u datoteci {link("opis-kolona.csv","opis-kolona.csv")}.</p>
<div class="scroll files" tabindex="0" role="region" aria-label="Tabele za preuzimanje"><table class="views"><thead><tr><th scope="col">Datoteka</th><th scope="col">Sadržaj</th><th scope="col">Uslovi i navođenje</th></tr></thead><tbody><!--preuzimanja--></tbody></table></div>
<p class="note">Naši tekstovi su pod licencom {link("https://creativecommons.org/licenses/by-sa/4.0/","CC BY-SA 4.0")}. Fotografije, snimci, podloge mapa i podaci drugih autora zadržavaju svoje licence, koje stoje uz njih.</p>
<p class="note"><b>Skriveno ne znači da podataka nema.</b> Deo prijava skriva eBird, a deo mi, radi zaštite ptica. U tabelama to piše u koloni „napomena“. {link("#osetljive","Ko šta skriva")}</p><p class="note">Tabele prijava imaju i {link("#citiranje","trajni arhiv sa DOI oznakom")}, za navođenje u radovima.</p></section>
<section id="provera-prijava" aria-labelledby="provera-naslov" tabindex="-1">
<small>Primer provere · 21. decembar 2026.</small>
<h2 id="provera-naslov">Kako smo otkrili da nedostaje {num(REVIEW_GAP)} prijava</h2>
<p>U kalendaru je uz jastreba svih dvanaest meseci stajala nula. I mapa je bila prazna. Oba prikaza su zavisila od istog koraka obrade, pa je ista greška mogla da promakne u oba.</p>
<p>Posmatrači beleže ptice u eBird-u. Preko međunarodne mreže GBIF možemo da preuzmemo i ukupan broj njihovih prijava i broj prijava za svaku vrstu.</p>
<p>U dodatnoj proveri uporedili smo ta dva zbira. Tako smo uočili razliku koja lako promakne kada se pregleda jedna po jedna vrsta. Račun smo ponovili na sačuvanim podacima, prvo za 312 mesečnih upita, zatim za 628 upita po poljima mape i sezonama. Oba puta dobili smo isti rezultat.</p>
<dl class="check-totals">
<dt>Ukupno prijava u izvoru</dt><dd>{num(REVIEW_TOTAL)}</dd>
<dt>Razvrstano po vrstama</dt><dd>{num(REVIEW_GROUPED)}</dd>
<dt>Bez oznake vrste u zbiru</dt><dd>{num(REVIEW_GAP)}</dd>
</dl>
<p><b>Zašto se to dogodilo?</b> Posmatrač može da zabeleži puno ime vrste, a da ga sistem pri obradi prepozna samo do nivoa roda. Ako saberemo samo zapise sa oznakom vrste, takve prijave ispadaju iz zbira.</p>
<p><b>Šta smo vratili u prikaz?</b> Proverom izvornih naziva u eBird-u pronašli smo 971 prijavu žalara slepića, 775 čapljice, 579 jastreba, 304 daurske laste i 29 kratkoprstog kopca. Proverili smo svaki mesec i svako polje mape. Svaka od tih prijava ušla je u zbir tačno jednom.</p>
<p><a href="PS-0189.html">Pogledajte kalendar jastreba →</a> · <a href="o-podacima.html#ispravke">Sve ispravke →</a></p>
<p class="note">Primer iz provere verzije 2b51271 · eBird preko GBIF-a · RS i XK · 2000–2025. Račun obuhvata sve prijave iz izabranog skupa, uključujući i one van dokumentovanih profila. <a href="#metod">Kako čitati brojeve u kalendaru ↓</a></p>
</section>
<h2 id="metod">Kako čitati podatke</h2>
<p>{PERIOD}. Prikaz po mesecima obuhvata {num(total)} prijava dokumentovanih profila. Broj za mesec delimo zbirom prijava svih tih profila u istom mesecu. Godišnji pregled na strani „Ptice u brojkama“ prikazuje i ukupan broj prijava ptica, uključujući one bez veze sa profilom. Na Globusu i 2D mapi grupišemo prijave po sezonama u poljima približno 27 × 28 km. Oba prikaza koriste isti skup i kriterijume. Zbirovi mogu odstupati zbog rubnih polja ili naknadnih izmena indeksa.</p>
<p>{period.NOTE_HTML}</p>
<p>Zapadna i istočna sredozemna beloguza nisu razdvojive u ovim agregatima GBIF-a. Izostavljene su iz oba zbira. Neodređene zapise ne pripisujemo određenoj vrsti.</p>
<p>Jedna ptica može biti prijavljena više puta. Na broj prijava utiču pristupačnost, posećenost i mogućnost otkrivanja vrste. Prazno polje ne dokazuje odsustvo. Letnji nalaz ne dokazuje gnežđenje. Udeo prijava pomaže pri poređenju sezona različitog trajanja. I on zavisi od toga ko posmatra, gde i koliko često.</p>
<section id="upit" tabindex="-1"><h3>Kako da ponovite naše brojeve</h3>
<p>Isti upit možete poslati na {link("https://techdocs.gbif.org/en/openapi/v1/occurrence","GBIF API")}. Primer za belu rodu: {link(STORK,"zbir po mesecima")}. Broj može malo da odstupa ako je GBIF u međuvremenu osvežio podatke.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Parametri upita"><table class="views"><thead><tr><th scope="col">Parametar</th><th scope="col">Vrednost</th></tr></thead><tbody translate="no">{recipe}</tbody></table></div>
<ul><li><b>Pet vrsta se traži po izvornom nazivu.</b> GBIF njihove eBird prijave vodi samo do roda, pa upit po oznaci vrste daje nulu. Umesto taxonKey upišite verbatimScientificName: <span translate="no">{verbatim}</span>.</li>
<li><b>Oznake vrsta su iz stare GBIF sistematike.</b> Sajt GBIF-a sada podrazumeva Catalogue of Life, pa u adresu pretrage na gbif.org dodajte <span translate="no">checklistKey=d7dddbf4-2cf0-4f39-9b2a-bb099caae36c</span>. Bez toga pretraga daje nula rezultata. API-ju ovo ne treba.</li>
<li><b>Polje mape X-Y</b> ima zapadnu ivicu X/3 i južnu Y/4 stepeni, a široko je 1/3 i visoko 1/4 stepena (WGS84). Zapis pripada polju ako je X ceo deo od 3 × dužina, a Y ceo deo od 4 × širina.</li>
<li><b>Za iNaturalist</b> zamenite datasetKey sa <span translate="no">{prijave_inat.KEY}</span> i izostavite license. Zatim primenite izuzeća iz sledećeg odeljka.</li></ul>
<p>Tačna mesta osetljivih vrsta ne objavljujte, ni kada ih GBIF prikazuje.</p></section>
<section id="dva-izvora" tabindex="-1"><h3>eBird i iNaturalist · zajedno ili odvojeno</h3>
<p>Na mapama i u kalendaru možete da izaberete izvor. eBird čine spiskovi posmatrača i ima mnogo više prijava. iNaturalist čine pojedinačni nalazi sa fotografijom ili zvukom, čije su određenje potvrdili drugi korisnici. Brojeve ne sabiramo i ne pravimo prosek, jer ista osoba može da prijavi istu pticu u oba.</p>
<p>Iz {num(inat['ukupno'])} iNaturalist zapisa izostavili smo {num(skipped['nepouzdan položaj'])} sa položajem nepreciznijim od 14 km, {num(skipped['bez profila'])} domaćih, ukrštenih ili neodređenih ptica i {num(skipped['osetljiva vrsta'])} prijava osetljivih vrsta. Izostavili smo i {num(skipped['neispravan datum'])} nalaza iz januara 2010, jer datum očigledno nije tačan: među njima su seoska lasta i siva muharica, koje zimu provode u Africi. Razloge smo proveravali ovim redom: profil, osetljiva vrsta, datum, pa položaj. Zapis se broji samo kod prvog razloga, pa upit na GBIF-u samo po preciznosti daje veći broj. Još {num(review)} pripada vrstama koje čekaju proveru i nisu među {n} dokumentovanih. Zapisi su uglavnom CC BY-NC, samo za nekomercijalnu upotrebu.</p></section>
<section id="prikazi" tabindex="-1"><h3>Koji izvor hrani koji prikaz?</h3>
<div class="scroll" tabindex="0" role="region" aria-label="Izvori po prikazima"><table class="views"><thead><tr><th scope="col">Prikaz</th><th scope="col">Izvor</th><th scope="col">Šta ne pokazuje</th></tr></thead><tbody>{views}</tbody></table></div></section>
<section id="osetljive" tabindex="-1"><h3>Nula koja nije greška · skriveno radi zaštite</h3>
<p>Za neke vrste eBird namerno ne objavljuje prijave, da posmatrači i fotografi ne bi uznemiravali ptice na gnezdu. Za Srbiju, Kosovo, Hrvatsku i Bosnu i Hercegovinu GBIF za te vrste vraća nula prijava, iako ih posmatrači beleže. U Mađarskoj, Bugarskoj ili Rumuniji iste vrste često imaju stotine prijava. Zato kod njih ne prikazujemo nule, već oznaku „Skriveno radi zaštite“, i ne isključujemo ih kada birate mesec u alatu za prepoznavanje.</p>
<p>Vrste sa ovom oznakom: {protected_links}. Spisak smo proverili 21. decembra 2026. upitima GBIF-a za eBird po državama. {link('https://support.ebird.org/en/support/solutions/articles/48000803210-sensitive-species-in-ebird','eBird · osetljive vrste')}</p>
<h4>Šta skrivamo mi?</h4>
<p>Kod drugih osetljivih vrsta prijave postoje, ali ne dajemo sve što imamo. Ima ih {quiet_n}. To su ostale grabljivice i sove, crna roda i ugrožene gnezdarice, kojima uznemiravanje najviše šteti. U tabelama stoji samo zbir za sva polja, bez rasporeda. Mape prikazuju broj u polju od oko 27 × 28 km, ali ne i vezu ka pojedinačnim nalazima. Te vrste ne predlažemo ni za traženje na strani „Učestvujte“, a na profilu ne prikazujemo ni najnovije prijave.</p>
<p>Za osam vrsta iz prvog spiska ne prikazujemo ni nalaze sa iNaturalista. Izostavljeno ih je {num(inat['izuzeto']['osetljiva vrsta'])}.</p>
<p><b>Pouka.</b> Zbir koji se slaže do poslednje prijave dokazuje da obrada ništa nije izgubila. Ne dokazuje da izvor sadrži sve. Za svaku nulu pitamo: da li ptice nema, da li je greška u obradi ili izvor namerno čuva podatak?</p></section>
<h2 id="seobe">Seobe · gde je vrsta češća u prijavama?</h2>
<p><b>Da li naše laste zimuju u Indiji?</b> U Južnoj Aziji na svakih 10.000 prijava ptica dolazi oko 77 prijava seoske laste zimi i 14 od maja do jula. Tu su obuhvaćene i druge populacije iste vrste. Za vezu sa Srbijom bio bi nam potreban dokaz o kretanju iste jedinke, poput ponovnog nalaza prstenovane ptice.</p>
<p>GBIF objedinjuje podatke različitih izdavača. Za regionalno poređenje koristimo prijave posmatrača sa koordinatama iz više zbirki (CC0 i CC BY, 2000–2025). Živi sloj „Svet“ zasebna je mapa GBIF-a sa sopstvenim obuhvatom. <a href="seobe-izvori.csv">Preuzmi spisak zbirki, izdavača i veza za citiranje (CSV)</a>.</p>
<details><summary>Kako računamo sezonske razlike?</summary><p> Za maj–jul i decembar–februar delimo prijave vrste ukupnim prijavama ptica u istom regionu i periodu. Prikazujemo do pet regiona po sezoni izvan Balkana, sa najmanje 50.000 prijava ptica u oba perioda, najmanje 10 prijava vrste u jačoj sezoni i najmanje trostrukom razlikom udela. U jačoj sezoni mora biti i više prijava, a ne samo veći udeo. Kad selice zimi odu, udeo stanarica raste iako ih ljudi ne prijavljuju češće. Zato vrste koje su u Srbiji stanarice ne poredimo. Zadržavamo regione sa najmanje 15% udela vodećeg regiona u toj sezoni. Ne može se utvrditi da li su to iste jedinke. Mesta iz literature su približna. Praćene ptice imaju zasebne izvore. Podaci za osičara su samo za nekomercijalnu upotrebu.</p></details>
<h2 id="pracenje">Kako pratimo jednu pticu?</h2>
<p>Naučnici objavljuju položaje obeleženih ptica u arhivama Movebank i GBIF. Na Globusu uz svaku jedinku navodimo kako je njen položaj određen. Ptice iz iste studije mogu nositi različite uređaje.</p>
<ul><li><b>GPS</b> koristi signale satelita za određivanje položaja. Mobilna mreža može poslužiti za slanje podataka.</li>
<li><b>Argos</b> u ovim studijama procenjuje položaj iz promene frekvencije signala predajnika dok satelit prelazi iznad njega.</li>
<li><b>Svetlosni geolokator</b> meri svetlost. Iz vremena svitanja i sumraka istraživači procenjuju gde je ptica boravila. Oko ravnodnevice dan na različitim širinama traje približno isto pa je procena nesigurna.</li></ul>
<p>Za geolokatore prikazujemo približne položaje iz sedmodnevnih intervala i isprekidanu vezu. Za ostale uređaje puna linija povezuje zadržane položaje. Veće prekide ostavljamo prazne. Stvarni let između dva merenja može biti drugačiji.</p>
<p><b>Gde su ptice obeležene?</b> Na Globusu odvajamo ptice obeležene u Srbiji, na Kosovu i Metohiji i u drugim zemljama. Do 22. decembra 2026. nismo našli nijedan javni skup za koji je potvrđeno da su ptice obeležene u Srbiji van Kosova i Metohije. Takva praćenja postoje, ali njihovi podaci nisu objavljeni.</p>
<p><b>Beloglavi supovi.</b> {link('https://doi.org/10.15468/uarkf5', 'Skup na GBIF-u')} ima sedam supova i samo položaje u Srbiji i na Kosovu i Metohiji. Druga zbirka istog izdavača ima još osam, pa na strani o izvorima piše najviše 15. Nju ne prikazujemo. Svi se prvi put javljaju blizu granice sa Bugarskom ili Severnom Makedonijom, a mesto obeležavanja nije navedeno. Da ne bismo otkrili kolonije, noćišta i hranilišta, ne preuzimamo tačne koordinate. Za svaku nedelju prikazujemo jedno polje od oko 20 × 28 km, ono najudaljenije od glavnog područja ptice, i ništa posle 2024. godine.</p>
<details><summary>Kako proveravamo položaje i računamo put?</summary>
<p>Proveravamo oznake za nepoznat položaj i kvalitet signala u studiji. Brzina preko 150 km/h služi kao prag kontrole u ovom prikazu. Ne prenosimo nepouzdane visine. Visina u odnosu na elipsoid meri se od matematičkog modela Zemlje, a ne od tla ispod ptice.</p>
<p>Za GPS i Argos sabiramo rastojanja između približno nedeljnih položaja unutar neprekinutih delova. Kad su prekidi toliko dugi da je zbir manji od najveće udaljenosti od početka, zbir ne prikazujemo. Povratak računamo kada se posle udaljavanja preko 1.000 km ptica približi početku na manje od 300 km unutar istog dela putanje. To nije dokaz povratka u gnezdo.</p>
<p><a href="https://www.bto.org/learn/about-birds/articles/bird-tracking-masterclass">Više o uređajima · British Trust for Ornithology</a></p></details>
<section id="zivot" tabindex="-1"><h2>Ponašanje, zanimljivosti i životni vek</h2>
<p><b>Koliko ptica živi?</b> Rekord i prosek su dva različita odgovora. Najstariji vodomar na evropskom popisu prstenovanih ptica imao je 19 godina, a prosečan odrasli vodomar poživi još oko 10 meseci. Zato ih prikazujemo odvojeno.</p>
<ul><li><b>Najstarija prstenovana ptica.</b> Evropski popis EURING beleži najstariju pticu nađenu sa prstenom. Zemlja uz rekord je ona koja je izdala prsten, a ptica je mogla biti nađena i drugde. Imamo ga za {life_counts['evropa']} od {len(data['birds'])} profila. Kod retko prstenovanih vrsta rekord je nizak zato što je malo ptica obeleženo.</li>
<li><b>Druga divlja ptica, zatočeništvo ili nepoznato poreklo.</b> Ove podatke daje AnAge. Prikazujemo ih samo kada su veći od evropskog rekorda i uvek pišemo o kojoj je ptici reč. Vrednosti koje AnAge označava kao sumnjive izostavljamo. Izostavljamo i rekorde divljih ptica koje je preuzeo iz popisa EURING iz 2010, ako izdanje iz 2023. za tu vrstu navodi manju starost.</li>
<li><b>Severna Amerika, Japan i zatočeništvo.</b> Za {life_counts['dopuna']} profila kojih nema u ta dva popisa koristimo pojedinačne rekorde iz američkog i japanskog prstenovanja i iz britanskog rada o guskama u zatočeništvu. Japanski popis meri vreme od prstenovanja do nalaza, pa je ptica mogla biti i starija. Ovi rekordi stoje samo na profilima, ne i u preuzimanju.</li>
<li><b>Zbirni pregled literature.</b> Broj iz rada Storchová i Hořák prikazujemo samo kada je znatno veći od ostalih ili jedini. Izvor ne navodi o kojoj je ptici reč, pa može biti i ptica iz zatočeništva.</li>
<li><b>Prosek za odraslu pticu.</b> Ovo je naš račun, dostupan za {life_counts['prosek']} profila. Polazimo od godišnje smrtnosti odraslih (m) i računamo (2 − m) / 2m. Račun pretpostavlja istu smrtnost u svakom uzrastu. Mlade ptice stradaju mnogo češće i nisu uračunate.</li>
<li><b>Nismo našli pouzdan podatak.</b> Tako piše na {life_counts['bez']} profila bez ijednog podatka o veku. Rekordi nastaju tako što neko prijavi prsten. {link('sta-ne-znamo.html#prsten', 'Šta da uradite kad ga nađete')}.</li></ul>
<p><b>Ponašanje i zanimljivosti</b> smo sažeto preveli iz članaka na engleskoj Wikipediji. Na profilu je veza do tačne verzije članka, a u bazi i literatura na koju se članak poziva. Wikipedia je polazni, a ne konačni izvor, i originalne radove nismo pojedinačno proveravali. Kod malog broja vrsta tekst i opis izgleda smo ispravili prema drugim izvorima, a za tekst su oni navedeni u literaturi. Podaci važe za ceo areal vrste, ne samo za Srbiju. Zanimljivost ima svaki profil, a kratak opis ponašanja nismo našli za {life_counts['bez_opisa']}.</p>
<p><b>Izgled i boje</b> smo ukratko opisali za svih {looks} profila, prema člancima na engleskoj Wikipediji i fotografijama na sajtu. Boja znači da je ptica negde ima, i na kljunu ili nogama, bar kod jednog pola ili uzrasta. Kod sličnih vrsta, kao što su trstenjaci, zviždaci i sprudnici, opis nije dovoljan za sigurno određivanje. Opise nije pregledao ornitolog.</p>
<p>Preuzmite <a href="zivot.csv">opise i zanimljivosti (CSV, CC BY-SA 4.0)</a>, <a href="izgled.csv">opise izgleda i boje (CSV, CC BY-SA 4.0)</a> i <a href="zivotni-vek.csv">podatke o veku i načinu života (CSV)</a> iz AnAge (CC BY 3.0) i rada Storchová i Hořák (CC0). EURING popis nije u preuzimanju jer mu licenca nije navedena. {link('https://euring.org/node/1946', 'Otvorite ga kod izdavača')}.</p></section>
<h2 id="knjige">Fotografije, osobine i knjige</h2>
<p>Fotografije potiču sa iNaturalista i Wikimedia Commons. BIRDBASE opisuje ishranu, staništa i ponašanje u celom arealu. Zato vrsta viđena na Dunavu može imati morsku obalu kao glavno stanište u svetu. AVONET daje telesne mere. Dužina jednog sklopljenog krila razlikuje se od raspona oba raširena krila.</p>
<p>Fotografije služe za prepoznavanje. U Srbiji je snimljena {ours_n} fotografija, za ukupno {ours_birds} vrsta. Ostale su iz drugih zemalja, jer slobodnih i dovoljno jasnih fotografija odavde ima malo. Uz svaku piše zemlja, ako je poznata. Oznaka „prilagođeno za veb“ znači da je fotografija smanjena ili sačuvana u drugom formatu. Boje i isečak nismo menjali. Kod ptica koje je lako uznemiriti ne koristimo fotografije ni snimke glasa iz Srbije čija prijava otkriva tačno mesto. Mlada ptica ili podvrsta koja izgleda drugačije od naših posebno je označena. Decembra 2026. pregledali smo sve fotografije, ali ne sa ornitologom, pa poneka oznaka može da nedostaje. Određenje na iNaturalistu prati podatke opažanja i može se promeniti. Muzejske fotografije tankokljune carske šljuke prikazuju isti tipski primerak. Na stranici vrste otvorite galeriju za pojedinačne potpise, licence i vezu do izvora.</p>
<h3 id="zvuci">Zvučni snimci</h3>
<p>Na {sounds_n} profila možete čuti kako se ptica oglašava. Snimci su sa otvorenih arhiva, pod licencama Creative Commons, i nisu svi iz Srbije. Uz svaki pišu autor, zemlja, izvor i licenca. Deo snimaka sme da se koristi samo nekomercijalno.</p>
<p>Snimke sa iNaturalist-a i Observation.org uporedili smo programom BirdNET, koji prepoznaje ptice po glasu, i izabrali isečak do {zvuci.NAJDUZE} sekundi na kom se tražena vrsta najjasnije čuje. To nije stručna potvrda određenja. Snimke sa arhiva Xeno-canto izabrali smo ručno. Vrstu je na njima odredio autor, a uz svaki piše da li se BirdNET slaže. Ista vrsta ima više različitih glasova, a ovde su najčešće samo jedan ili dva. Snimke čija licenca ne dozvoljava izmene puštamo cele i neizmenjene. Ostalima smo ujednačili glasnoću i uklonili najdublji šum. Na spektrogramu je vreme sleva nadesno, a visina tona odozdo nagore, do 11 kHz.</p>
<p>Šćiban i sar. 2015 daju istorijske kategorije prisutnosti i gnežđenja. Crvena knjiga iz 2018. obrađuje status do 2016. Za novije nalaze pogledajte datum i izvor na profilu. Oznaka PDF prati redni broj lista u datoteci. U prilogu i opisima za ruševca, šiljkana, prugastog orla i poljsku ševu postoje razlike. Registar prati opise.</p>
<h2 id="citiranje">Kako citirati</h2><p><b>Za naučni rad navedite trajni arhiv.</b> Tabele prijava sa eBird-a i iNaturalista sačuvane su na Zenodu: {link("https://doi.org/"+preuzimanja.ARCHIVE_DOI,"doi:"+preuzimanja.ARCHIVE_DOI)}. Ova oznaka vodi na najnovije sačuvano izdanje, a gotov navod stoji na strani arhiva. Svako izdanje ima i svoj DOI, pa brojevi koje ste koristili ostaju dostupni i kad osvežimo sajt.</p><p>Za profile, mape i ostale tabele navedite sajt:</p><blockquote>Atlas ptica Srbije ({version[:4]}). <i>Pregled dokumentovanih profila i mesečnih prijava</i>. Izdanje {escape(version)}. Atlas ptica Srbije, nezavisan projekat. https://atlasptica.org</blockquote>
<p>Dodajte adresu strane koju ste koristili, datum pristupa i izvor podataka. Za prijave to je: EOD – eBird Observation Dataset, Cornell Lab of Ornithology, {link('https://doi.org/10.15468/aomfnb','doi:10.15468/aomfnb')}, preko GBIF-a.</p>
<p>Taj DOI pripada celom svetskom eBird skupu, a ne našem izboru za Srbiju. Ako su vam potrebni sirovi zapisi, preuzmite sopstveni presek sa DOI-jem prema {link("https://www.gbif.org/citation-guidelines","smernicama GBIF-a")}.</p>
<h2>Izmene u izdanju</h2><p>Odvojene su vrste za proveru, istorijske procene i savremeni nalazi. Prikaz meseci koristi isti prostorni presek kao globus. Detaljne lokacije iz lokalne literature, putanje iz časopisa i zatvoreni izvori nisu deo preuzimanja.</p>
<h2>Autorstvo</h2><p>Autori, izvori i licence fotografija navedeni su na profilima. Fotografije su skalirane i komprimovane za veb. Prava izvorne fotografije važe i za njenu sličicu. Podaci o osobinama su prevedeni, odabrani i zaokruženi iz BIRDBASE i AVONET pod licencom {link("https://creativecommons.org/licenses/by/4.0/","CC BY 4.0")}. Granice i reke su iz {link("https://www.naturalearthdata.com/","Natural Earth")}. Granice pojedinih oblasti su približne.</p>
<details><summary>Zbirke prijava na GBIF-u</summary><ul>{datasets}<li><a href="seobe-izvori.csv">Seobe · izdavači i izvori (CSV)</a></li></ul></details>
<details><summary>Podloge, programi i pisma</summary>
<p>Podloge na Globusu potiču od EOX, OpenStreetMap i drugih autora označenih uz mapu. Satelit prikazuje obrađene podatke Copernicus Sentinel (EOxCloudless 2025, CC BY-NC-SA). Noćna svetla su iz NASA Black Marble, površinske vode iz EC JRC/Google. Protected Planet prikazuje zaštićena područja. Oznake 79 IBA iz pregleda DZPPS (2020) predstavljaju približne položaje, bez preciznih granica.</p>
<p><a href="THIRD-PARTY-LICENSES.txt">Licence biblioteka kataloga</a> · <a href="source-sans-3-LICENSE.txt">Source Sans 3</a> · <a href="source-serif-4-LICENSE.txt">Source Serif 4</a> · <a href="https://github.com/CesiumGS/cesium/blob/main/LICENSE.md">CesiumJS</a></p></details>
<details><summary>Movebank i GBIF · izvori praćenja</summary><ul>{tracking}</ul></details>
<details><summary>Literatura i baze</summary><ul>{publications}</ul></details></article>"""
    return shell('Metod i preuzimanje podataka · Atlas ptica Srbije', 'Izvori, metode, ograničenja i preuzimanje podataka o pticama Srbije.', body, version, page='podaci.html')


def build(dst):
    if dst.resolve().parent != RAD.resolve() or dst.name != 'pages':
        raise ValueError('Odredište mora biti rad/pages')
    RAD.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=RAD) as folder:
        staged=Path(folder)/'pages'
        assemble(staged)
        previous=None
        if dst.exists():
            previous=Path(tempfile.mkdtemp(prefix='prethodno-',dir=RAD))/'pages'
            dst.rename(previous)
        try:
            staged.rename(dst)
        except OSError:
            if previous:
                previous.rename(dst)
            raise
        print('Paket',dst)


def assemble(dst):
    for path in ('fotografije/portreti','fotografije/galerija','minijature','zvuci'):
        (dst/path).mkdir(parents=True,exist_ok=True)
    for name in ROOT_FILES:
        shutil.copyfile(SOURCE/name,dst/name)
    approved = registar('sajt','Smanjene slike i kompresija za veb.')
    inat = prijave_inat.read()
    tracks, geo = safe_maps(dst, inat)
    catalog = script('atlas-spisak.js')
    all_ids = [dict(id=pid) for pid in catalog['birds']]
    years = load_years(all_ids)
    period.check(years)
    series = {r['id']:r['years'] for r in all_ids if 'years' in r}
    years['liste'] = [n for _, n in sorted(liste_ebird.read()['meseci'].items())]
    version = date.today().isoformat() + ' · ' + subprocess.check_output(
        ['git','describe','--always','--dirty=+lokalno'],cwd=ROOT,text=True).strip()
    data = compile_data(dst,geo,series,inat,version,geo['oprez'])
    # Vrste čija mesta ne otkrivamo. Mape za njih ne nude veze ka pojedinačnim prijavama, a tabele nemaju raspored po poljima.
    geo['tiho'] = sorted(doprinesi.quiet([dict(id=b['id'],latin=b['naziv_lat'],g=catalog['birds'][b['id']],risk=(b['g_ck'] or '').rstrip('°'))
                                         for b in data['birds']], catalog['groups'], PROTECTED))
    geo['godina'] = period.EXPECTED
    write_js(dst, 'geo-podaci.js', 'GEO', geo)
    if not all('foto:'+b['id'] in approved for b in data['birds']):
        raise ValueError('Nedostaje dozvola fotografije')
    stats = script('status-vrsta.js')['v']
    documented = [b for b in data['birds'] if b['osnova'] in EVIDENCE]
    rows, pages = [], []
    with (dst/'meseci.csv').open('w',encoding='utf-8-sig',newline='') as f:
        csvout = csv.writer(f)
        csvout.writerow(preuzimanja.header('meseci.csv'))
        for b in sorted(documented,key=lambda x:x['naziv_sr']):
            pid = b['id']
            totals = [b['kalendar'][m] for m in MONTHS]
            # Prazna ćelija, a ne nula: prijave postoje, ali ih izvor ne deli ili ne razdvaja.
            unknown_text = preuzimanja.HIDDEN if pid in PROTECTED else preuzimanja.MERGED if pid in znanje.MERGED else ''
            csvout.writerow([pid,b['naziv_sr'],b['naziv_lat'],*([''] * 12 if unknown_text else totals),PERIOD,unknown_text,version])
            if sum(totals) != sum(b['seasons'].values()):
                raise ValueError('Nesaglasni prostorni i vremenski zbirovi '+pid)
            rows.append(dict(id=pid,name=b['naziv_sr'],latin=b['naziv_lat'],m=totals,cover=b['galerija'][0]['putanja'],
                             traits=[b['traits'].get(k,{}).get('vrednost') for k in ('masa','krilo','ishrana','jaja')],
                             g=catalog['birds'][pid], status=stats[pid]['status'], kind=breeding_kind(stats[pid]['status']),
                             risk=(b['g_ck'] or '').rstrip('°'),credit=credit(b['galerija'][0]),
                             i=[b['inat'][m] for m in MONTHS] if 'inat' in b else [0]*12,
                             sk=b['gnezdjenje_sk'] or '',
                             **({'izgled': b['izgled']['opis']} if 'izgled' in b else {}),
                             **({'z':1} if pid in PROTECTED else {}), **({'sp':1} if pid in znanje.MERGED else {})))
            pages.append(b)
    unknown = doprinesi.load(rows,catalog['groups'],PROTECTED,inat)
    doprinesi.check_origin(unknown,taken(),zvuci.redovi())
    fields, outline = znanje.grid(geo)
    doprinesi.attach_places(unknown,{f['id']:f for f in fields})
    base = [sum(r['m'][m] for r in rows) for m in range(12)]
    if doprinesi.cautions(unknown['quiet']) != geo['oprez']:
        raise ValueError('Okvir „Ako je sretnete“ nije isti na profilima i mapama')
    pages.sort(key=lambda b: (catalog['birds'][b['id']], alphabetical(b['naziv_sr'])))
    ground = mala_mapa.ground(geo)
    for i, b in enumerate(pages):
        small_map = None
        if b['id'] not in PROTECTED and b['id'] not in znanje.MERGED:
            year = [b['kalendar'][m] for m in MONTHS]
            small_map = mala_mapa.build(b['id'], geo['birds'][b['id']]['s'], unknown, ground,
                                        months=year if sum(year) >= 20 else None,
                                        recent=b.get('nedavno'))
        nav = neighbours(pages[i-1], pages[(i+1) % len(pages)])
        write(dst/(b['id']+'.html'),profile(b,stats[b['id']],version,data['sources'],base,doprinesi.card(unknown,b['id']),nav,small_map))
    total = sum(sum(r['m']) for r in rows)
    documented_ids = {r['id'] for r in rows}
    candidates = sum(sum(v) for k,v in series.items() if k not in documented_ids)
    if total + candidates + sum(years['excluded'].values()) != sum(years['total']):
        raise ValueError('Nepotpun bilans prijava')
    write_js(dst,'godine.js','GODINE',dict(years, birds={r['id']:series[r['id']] for r in rows if r['id'] in series and r['id'] not in PROTECTED}))
    write_js(dst,'pregled.js','PTICE',rows)
    write(dst/'izdanje.json', raw(dict(verzija=version, obuhvat=PERIOD, broj_profila=len(rows),
                                      prijave=total, pocetak_upita=years['start'], kraj_upita=years['end'],
                                      doi_izvora=years['doi'], doi_obrade=preuzimanja.ARCHIVE_DOI,
                                      ukupno=sum(years['total']), radni_profili=candidates,
                                      izuzeti=years['excluded'], po_izvornom_nazivu=years['recovered'])))
    missing = znanje.gaps(rows,geo,PROTECTED)
    write(dst/'index.html',homepage(rows,tracks,version,doprinesi.teaser(unknown,outline,missing)))
    write(dst/'brojke.html',numbers(rows,catalog['groups'],version,longer_lists(years)))
    write(dst/'podaci.html',methodology(data,tracks,version,len(rows),total,inat,sum(r['id'] in geo['tiho'] and r['id'] not in PROTECTED and bool(sum(r['m'])+sum(r['i'])) for r in rows)))
    znanje.build(dst,rows,geo,tracks,years,PROTECTED,version,shell)
    doprinesi.build(dst,unknown,pages,outline,version,shell)
    upiti.build(dst,unknown,pages,PROTECTED,znanje.MERGED,outline,version,shell)
    mesta.build(dst,version,shell)
    domace.build(dst,version,shell)
    shutil.copytree(WEB/'domace',dst/'domace')
    write(dst/'pomoc.html',shell('Povređena ptica ili ptić: koga pozvati u Srbiji · Atlas ptica Srbije',
                                  'Prva pomoć za povređenu pticu i ptića van gnezda. Kome se javiti u Srbiji i kako prijaviti trovanje i krivolov.',
                                  pomoc(),version,'fotografije/galerija/579255566.webp','pomoc.html'))
    write(dst/'prijava.html',shell('Prijavite ugrožavanje ptica: seča, svetla, stanište, krivolov · Atlas ptica Srbije',
                                    'Kome u Srbiji da prijavite seču stabala sa gnezdima, uznemiravanje sova, uništavanje staništa, trovanje i krivolov, uz gotov tekst prijave.',
                                    prijava(),version,next(b for b in pages if b['id']=='PS-0210')['galerija'][0]['putanja'],'prijava.html'))
    write(dst/'o-sajtu.html',shell('O sajtu · Atlas ptica Srbije',
                                    'Kako Atlas ptica Srbije okuplja podatke, traži obrasce i pokazuje gde podaci nedostaju ili greše.',
                                    o_sajtu.body(len(rows),dict(
                                        prijave=num(total), vrste=num(sum(bool(sum(r['m'])) for r in rows)),
                                        retko=num(doprinesi.almost_empty(unknown)),
                                        bez_mape=num(doprinesi.without_map(missing)),
                                        ispravke=num(len(znanje.rows_of(znanje.PODACI/'ispravke.csv'))))),version,page='o-sajtu.html').replace('</head>','<link rel="stylesheet" href="znanje.css"></head>',1))
    write(dst/'mcp.html',shell('Pitajte svojim rečima · Atlas ptica Srbije',
                                'Povežite Atlas ptica Srbije sa AI alatom koji već koristite i pitajte svojim rečima gde je koja ptica zabeležena.',
                                mcp_strana.body(),version,page='mcp.html').replace('</head>','<link rel="stylesheet" href="znanje.css"></head>',1))
    write(dst/'kontakt.html',shell('Pišite nam · Atlas ptica Srbije',
                                    'Prijavite grešku na sajtu ili ponudite podatke, fotografije i zvuk ptica Srbije.',
                                    kontakt(),version))
    for name in ('portal.css','portal.js','kontakt.js','prijava.js','neznanje.js','slika.js','meni.css','meni.js','tema.css','tema.js','pocetna.js','brojke-polja.js','otkrivanje.js','mala-mapa.js','preusmeri.js','nedavno.css','domace.css','_headers','ptice.svg','favicon.ico','apple-touch-icon.png'):
        shutil.copyfile(WEB/name,dst/name)
    shutil.copyfile(GEO/'seobe-izvori.csv',dst/'seobe-izvori.csv')
    life_files(dst, version)
    preuzimanja.build(dst, rows, geo, inat, years, series, PROTECTED, znanje.MERGED, version)
    preuzimanja.finish(dst)
    finish(dst, rows, photos={b['id']:b['galerija'] for b in pages})
    # Engleske strane i prekidač jezika. Rečnik: podaci/prevod, uputstvo: docs/PREVOD.md.
    subprocess.run(['node',str(ROOT/'alati'/'prevod.mjs'),str(dst)],check=True)
    old_addresses(dst)
    not_found(dst)
    verify(dst)
    print(version,len(rows),total)


def old_addresses(dst):
    """Strane koje su se preselile. Ne ulaze u mapu sajta."""
    for lang, text in (('', 'Strana se preselila'), ('en-', 'This page has moved')):
        for old, new in (('kako-znamo', 'o-podacima'), ('doprinesi', 'ucestvujte')):
            write(dst/f'{lang}{old}.html', f"""<!doctype html>
<html lang="{'en' if lang else 'sr-Latn'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{text}</title><meta name="robots" content="noindex">{ICONS}<script src="preusmeri.js"></script>
<noscript><meta http-equiv="refresh" content="0;url={lang}{new}.html"></noscript></head>
<body><p><a href="{lang}{new}.html">{text}</a></p></body></html>""")


def not_found(dst):
    """Strana za pogrešnu adresu (not_found_handling u cloudflare/sajt/wrangler.jsonc).

    Otvara se i na dubljim adresama, pa su stil i veze od korena sajta.
    """
    write(dst/'404.html', f"""<!doctype html>
<html lang="sr-Latn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Strana ne postoji · Atlas ptica Srbije</title><meta name="robots" content="noindex">{ICONS}
<link rel="stylesheet" href="/portal.css"><script src="/tema.js"></script><link rel="stylesheet" href="/tema.css"></head>
<body><main class="wrap"><h1>Ove strane nema</h1><p>Adresa je možda pogrešna ili se strana preselila.</p>
<p><a href="/index.html">Početna</a> · <a href="/brojke.html#spisak">Spisak ptica</a> · <a href="/kontakt.html#greska">Prijavite grešku</a></p>
<div lang="en"><h2>Page not found</h2><p>The address may be wrong or the page may have moved.</p>
<p><a href="/en-index.html">Home</a> · <a href="/en-brojke.html#spisak">List of birds</a> · <a href="/en-kontakt.html#greska">Report an error</a></p></div></main></body></html>""")


def verify(dst):
    files = [f for f in dst.rglob('*') if f.is_file()]
    if not files or len(files)>20000 or max(f.stat().st_size for f in files)>25*1024**2:
        raise ValueError('Proveriti Pages ograničenja')
    for f in files:
        if f.is_symlink() or f.suffix not in ('.css','.html','.js','.jpg','.webp','.mp3','.json','.csv','.txt','.svg','.ico','.png','.xml',''):
            raise ValueError(f)
        if f.suffix in ('.html','.js','.json','.css'):
            s=f.read_text(encoding='utf8')
            if re.search(r'eyJ[A-Za-z0-9_-]{15,}\.|api\.cesium\.com|localhost:\d+',s):
                raise ValueError(f'Neočekivan servis ili token u {f.name}')
    print(len(files),'fajlova,',sum(f.stat().st_size for f in files),'bajtova')


if __name__ == '__main__':
    build(RAD/'pages')
