"""Strane o-podacima.html (izvori, preklapanje, propusti) i sta-ne-znamo.html (praznine, šta ponoviti, objava zbirke).

Svi brojevi iz podataka sajta računaju se pri izradi. Brojevi sa GBIF-a dolaze iz
datiranog preseka geografija/gbif-srbija.json (alati/gbif_srbija.py). Bez mreže.
"""
from collections import Counter
import csv
from datetime import date
import gzip
from html import escape
import json

from shapely.geometry import box, shape

from liste_ebird import read as read_lists
from portal_ebird import SEASONS, keys, read_extra
import period
import preuzimanja
from prijave_inat import SEASON
from putanje import GEO, PODACI, ROOT
from zivot import oblik

WEB = ROOT / 'web' / 'portal'
EBIRD = '4fa7b334-ce0d-4e88-aaae-2e0c138d049e'
INAT = '50c9509d-22c7-4a22-a47d-8c48425ef4a7'
EBBA1 = 'c779b049-28f3-4daf-bbf4-0a40830819b6'
VULTURES = ('b6ce735c-bb9c-4026-a317-0e985cf088df', '882161ab-5a7a-4206-b757-3f3383f4f363')
FEW = 100                 # urednički prag za „malo prijava“
RARE = 100                # urednički prag za „malobrojna“: gornja granica procene parova
GRADES = (('r', 'redovno'), ('r i nr', 'različito'), ('nr', 'neredovno'), ('m', 'moguće'))
MERGED = ('PS-0342', 'PS-0343')  # GBIF ih spaja, nula nije podatak (portal_ebird.keys)
MIN_SHARE = .5            # rubna polja se ne rangiraju
FIELDS = ['eventID', 'eventDate', 'eventTime', 'samplingProtocol', 'samplingEffort', 'sampleSizeValue',
          'sampleSizeUnit', 'decimalLatitude', 'decimalLongitude', 'geodeticDatum',
          'coordinateUncertaintyInMeters', 'countryCode', 'locality', 'occurrenceID', 'basisOfRecord',
          'scientificName', 'individualCount', 'occurrenceStatus', 'recordedBy', 'license']


def num(n):
    return f'{n:,}'.replace(',', '.')


def pct(part, whole, digits=0):
    return f'{part * 100 / whole:.{digits}f}'.replace('.', ',') + '%'


def link(url, text):
    return f'<a href="{escape(url)}">{escape(text)}</a>'


def rows_of(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def grid(geo):
    """Prijave svih ptica po polju i sezoni, uz udeo polja unutar okvira mape."""
    frame = next(shape(a['geometry']) for a in geo['areas'] if a['properties']['tip'] == 'okvir')
    with gzip.open(GEO / 'polja-ebird.json.gz', 'rt', encoding='utf8') as f:
        cells = json.load(f)['cells']
    ids, extra = keys(), read_extra()['cells']
    fields = {}
    for name, record in cells.items():
        cell, season = name.rsplit('-', 1)
        if cell not in fields:
            x, y = map(int, cell.split('-'))
            square = box(x / 3, y / 4, (x + 1) / 3, (y + 1) / 4)
            fields[cell] = dict(id=cell, lon=x / 3, lat=y / 4, udeo=round(square.intersection(frame).area / square.area, 2),
                                oblasti=[geo['regions'][r]['n'] if isinstance(geo['regions'][r], dict) else geo['regions'][r]
                                         for r in geo['overlaps'].get(cell, [])], n=[0] * 4, v=[0] * 4)
        i = SEASONS.index(season)
        fields[cell]['n'][i] = record['total']
        fields[cell]['v'][i] = len(record['species']) + sum(
            ids.get(pid) not in record['species'] for pid in extra.get(name, {}))
    outline = [[round(x, 3), round(y, 3)] for x, y in frame.simplify(.01).exterior.coords]
    return list(fields.values()), outline


def count_text(e):
    low, high = e['min'], num(int(e['max']))
    text = f'najviše {high}' if not low else high if low == e['max'] else f'{num(int(low))}–{high}'
    # Jedinica stoji u svakom redu, jer za neke vrste izvor broji odrasle ptice, a ne parove.
    return text + ' ' + ('odraslih ptica' if e['jedinica'] == 'odrasle jedinke' else oblik(int(e['max']), 'par', 'para', 'parova'))


def gaps(rows, geo, protected):
    """Šta u ovoj bazi nedostaje za redovne gnezdarice (oznaka G, Šćiban i sar. 2015).

    Potvrđeno izumrle gnezdarice (G,E) nisu praznina u podacima. Sporne (G,E?) ostaju.
    Vrsta koju knjiga opisuje kao raširenu u celoj Srbiji nije praznina u oblastima.
    Mali broj prijava nije isto što i slabo poznata vrsta: zato „zasto“ razdvaja malobrojne
    (procena do RARE parova), slabo beležene (procena veća) i one bez procene.
    """
    codes = {r['id']: r.get('gnezdjenje_sk') or '' for r in rows_of(PODACI / 'vrste.csv')}
    estimates = {r['id']: r for r in rows_of(PODACI / 'registar' / 'procene.csv')}
    result = []
    for r in rows:
        code = codes[r['id']].split(',')
        if 'G' not in code or 'E' in code:
            continue
        estimate = estimates.get(r['id'])
        hidden = r['id'] in protected
        merged = r['id'] in MERGED
        total = sum(r['m'])
        few = not hidden and not merged and total < FEW
        grades = Counter(g[1] for g in geo['birds'][r['id']]['g'])
        if set(grades) - {k for k, _ in GRADES}:
            raise ValueError('Nepoznata ocena gnežđenja ' + r['id'])
        whole = not grades and geo['prazno'][r['id']]['g'][0] == 'cela'
        result.append(dict(id=r['id'], ime=r['name'], lat=r['latin'], prijave=None if hidden or merged else total,
                           procena=(estimate['period'] or 'bez navedenog perioda') if estimate else '',
                           broj=count_text(estimate) if estimate else '',
                           oblasti=[[name, grades[k]] for k, name in GRADES if grades[k]], cela=whole,
                           malo=few, zasticeno=hidden,
                           zasto='' if not few else 'nepoznato' if not estimate
                           else 'malobrojna' if int(estimate['max']) <= RARE else 'slabo'))
    return result


def sources(rows, key_of):
    """Presek GBIF-a po zbirkama i preklapanje vrsta između eBird-a i iNaturalista."""
    data = json.loads((GEO / 'gbif-srbija.json').read_text(encoding='utf8'))
    data['po'] = {d['kljuc']: d['zapisa'] for d in data['zbirke']}
    if sum(data['po'].values()) != data['ukupno'] or data['srbija_clanica']:
        raise ValueError('Presek GBIF-a se promenio, proveriti tekst stranice')
    if len(data['iz_srbije']) != 3:
        raise ValueError('Nova zbirka iz Srbije na GBIF-u, proveriti tekst stranice')
    if any(n > data['po'][k] for k, n in data['odsustvo'].items()):
        raise ValueError('Više zapisa o odsustvu nego svih zapisa u zbirci')
    owl = data['snezna_sova']
    if not owl['zapisa'] or owl['zapisa'] != owl['odsustvo']:
        raise ValueError('Zapisi snežne sove su se promenili, proveriti tekst stranice')
    inat = data['inat']
    data['inat_vrste'] = {r['id']: inat['vrste'].get(str(key_of.get(r['id'])), 0) + inat['po_nazivu'].get(r['id'], 0)
                          for r in rows}
    a = {r['id'] for r in rows if sum(r['m'])}
    b = {k for k, n in data['inat_vrste'].items() if n}
    data['oba'], data['samo_ebird'], data['samo_inat'] = len(a & b), len(a - b), sorted(b - a)
    data['nijedan'] = len(rows) - len(a | b)
    return data


def step(n, title, text):
    return f'<li><b class="n" aria-hidden="true">{n}</b><h3>{title}</h3><p>{text}</p></li>'


def bar(label, n, top, note=''):
    return (f'<li><span>{label}</span><i class="bar" style="--w:{n / top * 100:.2f}%"></i>'
            f'<b>{num(n)}</b>{"<small>" + note + "</small>" if note else ""}</li>')


def issue(state, title, seen, cause, now):
    names = {'info': 'Objašnjeno', 'open': 'Otvoreno'}
    return (f'<details class="issue"><summary><span class="tag {state}">{names[state]}</span>{title}</summary>'
            f'<dl><dt>Kako je izgledalo</dt><dd>{seen}</dd><dt>Uzrok</dt><dd>{cause}</dd>'
            f'<dt>Šta je sada na sajtu</dt><dd>{now}</dd></dl></details>')


def corrections():
    """Javni spisak ispravki iz podaci/ispravke.csv, najnovije prvo. Nova ispravka je nov red i prevod."""
    items = rows_of(PODACI / 'ispravke.csv')
    for r in items:
        if not all(r[k] for k in ('datum', 'naslov', 'bilo', 'sada')) or bool(r['veza']) != bool(r['tekst_veze']):
            raise ValueError('Nepotpuna ispravka: ' + r['naslov'])
    result = ''
    for r in sorted(items, key=lambda r: date.fromisoformat(r['datum']), reverse=True):
        day = date.fromisoformat(r['datum'])
        more = ' ' + link(r['veza'], r['tekst_veze']) if r['veza'] else ''
        result += (f'<details class="issue"><summary><span class="tag ok">{day.day}.{day.month}.{day.year}.</span>{escape(r["naslov"])}</summary>'
                   f'<dl><dt>Šta je bilo pogrešno</dt><dd>{escape(r["bilo"])}</dd>'
                   f'<dt>Šta je sada na sajtu</dt><dd>{escape(r["sada"])}{more}</dd></dl></details>')
    return result


def study(title, before, how, learn):
    return (f'<article class="study"><h3>{title}</h3><dl><dt>Dosad</dt><dd>{before}</dd>'
            f'<dt>Kako ponoviti</dt><dd>{how}</dd><dt>Šta bismo saznali</dt><dd>{learn}</dd></dl></article>')


def body(rows, src, fields, missing, tracks, years, protected, geo_regions):
    names = {r['id']: r['name'] for r in rows}
    reports = {r['id']: sum(r['m']) for r in rows}
    bird = lambda pid: link(pid + '.html', names[pid])
    total = sum(sum(f['n']) for f in fields)
    busiest = max(sum(f['n']) for f in fields)
    ranked = sorted((sum(f['n']) for f in fields), reverse=True)
    before_2014 = sum(years['total'][:14 * 12])
    vultures = sum(src['po'].get(k, 0) for k in VULTURES)
    others = src['ukupno'] - src['po'][EBIRD] - src['po'][INAT] - src['po'][EBBA1] - vultures
    top = max(rows, key=lambda r: sum(r['m']))
    tagged = sum(len(t['ptice']) for t in tracks.values())
    no_area = sum(not m['oblasti'] and not m['cela'] for m in missing)
    whole = sum(m['cela'] for m in missing)
    no_estimate = sum(not m['procena'] for m in missing)
    few = sum(m['malo'] for m in missing)
    hidden = sum(m['zasticeno'] for m in missing)
    counted = date.fromisoformat(src['preuzeto'][:10])
    counted = f'{counted.day}. {counted.month}. {counted.year}.'
    bars = ''.join([
        bar('eBird', src['po'][EBIRD], src['po'][EBIRD], 'posmatrači, liste sa terena'),
        bar('GPS beloglavih supova', vultures, src['po'][EBIRD], f'najviše {sum(src["supovi"])} obeleženih ptica, bugarski Fond za divlju floru i faunu'),
        bar('iNaturalist', src['po'][INAT], src['po'][EBIRD], 'fotografije i snimci koje potvrđuje zajednica'),
        bar('Evropski atlas gnezdarica', src['po'][EBBA1], src['po'][EBIRD], f'prvi atlas, terenski podaci do 1995. Od toga {num(src["odsustvo"][EBBA1])} zapisa kaže da vrsta nije nađena'),
        bar(f'Ostalih {len(src["zbirke"]) - 5} zbirki', others, src['po'][EBIRD], 'muzeji, zvučni zapisi, praćene ptice, druge aplikacije')])
    parts = [('oba', src['oba'], 'u oba izvora'), ('eb', src['samo_ebird'], 'samo u eBird-u'),
             ('in', len(src['samo_inat']), 'samo na iNaturalistu'), ('no', src['nijedan'], 'ni u jednom')]
    strip = ''.join(f'<i class="{c}" style="flex:{n}"></i>' for c, n, _ in parts)
    legend = ''.join(f'<li><i class="{c}"></i><b>{n}</b> {t}</li>' for c, n, t in parts)
    return f"""<article class="know"><div class="lead"><small>Izvori, provera i greške</small>
<h1>Od posmatranja do mape</h1>
<p>Nijedan izvor ne zna sve. Ovde piše ko prikuplja podatke o pticama Srbije, kako od njih nastaje zaključak na ovom sajtu i gde smo pogrešili.</p>
<nav aria-label="Na ovoj stranici"><a href="#gbif">Šta je GBIF?</a><a href="#godina">Zašto nema {period.LAST + 1}?</a><a href="#izvori">Izvori</a><a href="#sinteza">Od zapisa do zaključka</a><a href="#provera">Kako proveravamo</a><a href="#propusti">Zamke u podacima</a></nav></div>

<section id="gbif" tabindex="-1"><h2>Šta je GBIF?</h2>
<p><b>GBIF je svetski katalog zapisa o živom svetu.</b> Skraćenica znači Globalni informacioni sistem o biodiverzitetu (Global Biodiversity Information Facility). Niko ne posmatra ptice „za GBIF“. Muzeji, istraživači i aplikacije kao što je eBird objavljuju svoje zapise po istom pravilniku, a GBIF omogućava da se svi pretraže na jednom mestu. Mrežu finansiraju države, a podaci su besplatni.</p>
<ol class="flow">
{step(1, 'Neko vidi pticu', 'Posmatrač upiše vrstu, mesto i vreme u eBird ili pošalje fotografiju na iNaturalist.')}
{step(2, 'Zapis se proverava', 'Neobične prijave u eBird-u pregledaju lokalni poznavaoci. Na iNaturalistu vrstu potvrđuju drugi članovi.')}
{step(3, 'GBIF ga uvrsti u katalog', 'eBird podatke šalje jednom godišnje, u velikom paketu. Zato današnja prijava ovde stiže tek sa paketom za tu godinu.')}
{step(4, 'Mi ga saberemo', 'Ovaj sajt prikazuje zbirove po mesecu i polju mape. Imena posmatrača i tačna mesta ne prikazujemo.')}
</ol>
<p><b>Zapis nije ptica.</b> Ako deset ljudi istog dana vidi istu rodu, nastaje deset zapisa. Ako rodu niko ne prijavi, nema nijednog.</p>
<p class="note">GBIF danas ima oko {str(round(src['svet'] / 1e9, 1)).replace('.', ',')} milijardi zapisa o svim živim bićima.</p>
</section>

{period.section()}

<section id="izvori" tabindex="-1"><h2>Ko je objavio podatke o pticama Srbije?</h2>
<p>Na GBIF-u ima {num(src['ukupno'])} zapisa o pticama Srbije, zajedno sa Kosovom i Metohijom, iz {len(src['zbirke'])} zbirki. Među njima je {num(sum(src['odsustvo'].values()))} zapisa koji kažu da vrsta <b>nije</b> nađena.</p>
<ul class="hbars">{bars}</ul>
<aside class="aha"><h3>Zašto ne saberemo sve?</h3>
<p>Uređaj na leđima beloglavog supa šalje položaj iznova i iznova. Tako je od {pct(vultures, src['ukupno'])} svih zapisa o pticama Srbije „autor“ šačica supova. Prostim sabiranjem beloglavi sup bi bio daleko najčešća ptica u zemlji. Zato GPS zapisi ne ulaze u kalendar i mape prijava. Tu su eBird i, odvojeno, iNaturalist. U eBird-u je najviše prijava dobila vrsta {bird(top['id'])}, {num(sum(top['m']))}.</p></aside>
<h3>Koliko se izvori preklapaju?</h3>
<p>Od {len(rows)} dokumentovanih vrsta na ovom sajtu, {src['oba']} ima zapise i u eBird-u i na iNaturalistu.</p>
<div class="strip" aria-hidden="true">{strip}</div><ul class="legend">{legend}</ul>
<p>Osoba može isti susret da upiše u oba izvora. Zbog toga ih ne sabiramo. Na mapi i u kalendaru birate jedan izvor ili oba zajedno, sa odvojenim brojevima. {link('podaci.html#prikazi', 'Koji izvor stoji iza kog prikaza')}.</p>
<p>Drugi izvor je i provera prvog. To se isplatilo: od {len(src['samo_inat'])} vrsta kojih nema u eBird preseku, {sum(p in protected for p in src['samo_inat'])} su osetljive vrste čije prijave eBird namerno skriva, a među njima su {bird('PS-0184')} i {bird('PS-0235')}.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Šta koji izvor zna"><table class="src"><thead><tr><th scope="col">Izvor</th><th scope="col">Šta nam govori</th><th scope="col">Period</th><th scope="col">Šta ne može da kaže</th></tr></thead><tbody>
<tr><th scope="row">{link('https://doi.org/10.15468/aomfnb', 'eBird preko GBIF-a')}</th><td>U kom mesecu i polju mape su posmatrači prijavili vrstu</td><td>2000–2025, ali {pct(before_2014, total)} prijava je starije od 2014.</td><td>Koliko ptica ima i da li vrste negde nema</td></tr>
<tr><th scope="row">Šćiban i sar. 2015</th><td>Koje vrste su pouzdano zabeležene i koje se gnezde</td><td>do 2015.</td><td>Šta se promenilo posle objave</td></tr>
<tr><th scope="row">Crvena knjiga ptica (2018)</th><td>Ugroženost, brojnost, trend i oblasti gnežđenja ugroženih vrsta</td><td>procene uglavnom 2008–2013.</td><td>Oblasti i brojnost većine čestih vrsta</td></tr>
<tr><th scope="row">DZPPS i časopisi</th><td>Noviji popisi, nove gnezdarice i retki nalazi</td><td>uz svaki nalaz</td><td>Celu sliku: objavljuju se izabrani nalazi</td></tr>
<tr><th scope="row">{link('https://www.movebank.org/', 'Movebank')}</th><td>Put jedne obeležene ptice</td><td>uz svaku studiju</td><td>Kuda sele naše ptice. Od {tagged} praćenih ptica na sajtu samo za 8 roda znamo da su obeležene na teritoriji koju pokrivamo, sve na Kosovu i Metohiji</td></tr>
<tr><th scope="row">BIRDBASE i AVONET</th><td>Masa, krilo, ishrana i stanište vrste u celom svetu</td><td>nije vezano za godinu</td><td>Kako vrsta živi baš kod nas</td></tr>
<tr><th scope="row">iNaturalist</th><td>Fotografije i dodatna potvrda prisustva</td><td>najviše od 2022.</td><td>Učestalost: ljudi slikaju ono što im je zanimljivo</td></tr>
</tbody></table></div>
<p class="note">Zbirke na GBIF-u prebrojane {counted} Pun spisak literature i licenci je na strani {link('podaci.html', 'Metod i preuzimanje')}.</p></section>

<section id="sinteza" tabindex="-1"><h2>Od zapisa do zaključka</h2>
<p>Primer: <b>kako stoji orao krstaš?</b> Četiri izvora daju četiri različita odgovora. Nijedan nije pogrešan.</p>
<ol class="chain">
<li><b>0</b><div><h3>eBird</h3><p>Nula prijava. Vrsta je osetljiva, pa eBird njene prijave za Srbiju skriva.</p></div></li>
<li><b>{src['inat_vrste']['PS-0184']}</b><div><h3>iNaturalist</h3><p>Potvrđeni nalazi. Dokaz da je vrsta tu, ali ne i koliko je ima.</p></div></li>
<li><b>5–8</b><div><h3>Crvena knjiga</h3><p>Broj gnezdećih parova u periodu 2011–2013.</p></div></li>
<li><b>29</b><div><h3>{link('https://pticesrbije.rs/od-jednog-para-do-rekordne-populacije-decenija-zastite-krstasa-donela-rezultate/', 'DZPPS, 2026.')}</h3><p>Teritorijalni parovi. Gnežđenje je započelo 27, a uspelo je 16.</p></div></li>
<li class="end"><b aria-hidden="true">→</b><div><h3>Zaključak na profilu</h3><p>Krstaš se gnezdi u Srbiji i brojnost mu raste. Nula u eBird-u govori o zaštiti podataka, a ne o ptici. {link('PS-0184.html', 'Pogledaj profil')}</p></div></li>
</ol></section>

<section id="provera" tabindex="-1"><h2>Kako proveravamo podatke</h2>
<p>Za svaki prikaz pitamo šta će neko iz njega zaključiti i da li je to tačno. Kada nije, menjamo prikaz i grešku upisujemo ovde.</p>
<h3>Pravila kojih se držimo</h3>
<ul class="rules"><li><b>Svaki prikaz ima svoj izvor.</b> {link('podaci.html#prikazi', 'Tabela')} pokazuje odakle je koji podatak i šta ne može da kaže.</li>
<li><b>Ne računamo prosek izvora.</b> Svaka tvrdnja nosi svoj datum i referencu. Prijave sa eBird-a i iNaturalista {link('#izvori', 'ne sabiramo')}.</li>
<li><b>Prazno polje ne znači da ptice nema.</b> Svaku nulu ispitujemo: ptice nema, niko nije gledao, obrada je pogrešila ili izvor čuva podatak?</li>
<li><b>Novi podatak ne briše stari.</b> Stoje jedan pored drugog, jer se samo tako vidi promena.</li>
<li><b>Ne mešamo mere.</b> Prijava, jedinka, teritorijalni par i uspešno leglo nisu isto.</li>
<li><b>Prijava ne menja status vrste.</b> Letnji nalaz ne dokazuje gnežđenje. Za to su potrebni knjiga ili objavljen dokaz.</li></ul>
<h3 id="ispravke">Greške koje smo našli i ispravili</h3>
<p>Ovde su greške koje su mogle da navedu na pogrešan zaključak. One od 21. i 22. decembra 2026. našli smo dok smo pripremali sajt, pre objave.</p>
{corrections()}
<h3 id="neprovereno">Šta još nije provereno</h3>
<ul class="rules"><li><b>Opise vrsta nije pregledao ornitolog.</b> Ponašanje i zanimljivosti su sažeti prevod članaka sa engleske Vikipedije, a originalne radove nismo pojedinačno proveravali. {link('podaci.html#zivot', 'Odakle su opisi')}</li>
<li><b>Uzrast i podvrsta na fotografijama.</b> Pregledali smo sve fotografije, ali ne sa ornitologom. Poneka oznaka može da nedostaje.</li>
<li><b>Zvučni snimci.</b> Nismo preslušali svaki snimak. {link('podaci.html#zvuci', 'Kako su izabrani')}</li>
<li><b>Položaj IBA područja.</b> Tačke za 79 međunarodno značajnih područja za ptice su približne i ne pokazuju granice.</li></ul>
<aside class="aha"><h3>Poznajete ptice?</h3><p>Pregled makar jednog profila mnogo bi nam značio. Ako nađete grešku, {link('kontakt.html#greska', 'pišite nam')} šta piše i gde ste našli tačan podatak. Ispravku ćemo upisati u ovaj spisak.</p></aside></section>

<section id="propusti" tabindex="-1"><h2>Zamke u samim podacima</h2>
<p>Ovo ne možemo da ispravimo sami, jer dolazi iz izvora ili podatak ne postoji. Otvorite svaku stavku za objašnjenje.</p>
{issue('info', 'Osam osetljivih vrsta izgledalo je kao da ih nema', 'Krstaš, suri orao, sivi i stepski soko, buljina, dugorepa sova, tetreb i leštarka sa nula prijava.', 'eBird ne objavljuje njihove prijave za Srbiju da ptice ne bi bile uznemiravane.', 'Piše „Skriveno radi zaštite“. ' + link('podaci.html#osetljive', 'Više o osetljivim vrstama'))}
{issue('info', 'Mapa prikazuje posmatrače, a ne ptice', f'Tamna mrlja oko Beograda kod skoro svake vrste. Jedno polje, od Beograda do Pančeva, nosi {pct(busiest, total)} svih prijava, a deset najposećenijih polja {pct(sum(ranked[:10]), total)}.', 'Prijave nastaju tamo gde ljudi žive i izlaze.', 'Globus nudi udeo prijava po polju, a oba atlasa imaju mapu pokrivenosti. Ni udeo ne rešava problem potpuno.')}
{issue('info', 'Snežna sova ima zapise u Srbiji, a niko je nije video', f'Pretraga GBIF-a za Srbiju i Kosovo daje {src["snezna_sova"]["zapisa"]} zapisa snežne sove.', 'Prvi evropski atlas gnezdarica (1972–1995) za svako polje je upisao i vrste koje nisu nađene. Svi ovi zapisi nose oznaku „absent“, odnosno odsutna, i nula jedinki.', 'Mape i kalendar uzimaju samo zapise sa oznakom „present“. Šćiban i sar. (2015) navode tri stara nalaza snežne sove bez dokaza i ne smatraju je delom faune Srbije. Ako sami preuzimate podatke sa GBIF-a, uključite filter „Occurrence status: present“.')}
{issue('info', 'Rast broja prijava liči na rast populacije', f'Godine 2013. bilo je {num(sum(years["total"][13 * 12:14 * 12]))} prijava, a 2025. {num(sum(years["total"][25 * 12:]))}.', 'Više ljudi koristi eBird. Broj ptica za to nije odgovoran.', 'Uz vrstu uvek prikazujemo i zbir svih ptica za istu godinu. Trend brojnosti preuzimamo samo iz stručnih popisa.')}
{issue('open', 'Za većinu gnezdarica nemamo mapu gnežđenja po oblastima', f'Podela na oblasti ne postoji za {no_area + whole} od {len(missing)} redovnih gnezdarica. Prazna mapa je izgledala kao da se te vrste ovde ne gnezde.', 'Mapa prati Crvenu knjigu, koja oblasti detaljno opisuje samo za ugrožene vrste.', f'Za {whole} vrsta Kritički spisak kaže da se gnezde širom Srbije, pa je cela mapa šrafirana. Za preostalih {no_area} stoji kratak opis, a mapa nedostaje. Popunio bi je nacionalni atlas gnezdarica.')}
{issue('open', 'Dve sredozemne beloguze ne možemo da razdvojimo', 'U eBird delu nema nijedne prijave za istočnu i zapadnu sredozemnu beloguzu.', 'Nekada su bile jedna vrsta, a GBIF ih u zbirovima i dalje spaja.', 'Prijave iz eBird-a su izostavljene dok se ne razdvoje pouzdano. Zapisi sa iNaturalista nose tačan naziv, pa istočnu beloguzu prikazujemo iz tog izvora.')}
{issue('open', 'Ista knjiga ponekad daje dve oznake', 'Za ruševca, šiljkana, prugastog orla i poljsku ševu razlikuju se opis vrste i tabela u prilogu knjige Šćibana i saradnika.', 'Neslaganje unutar samog izvora.', 'Pratimo opis vrste, a razlika je navedena na profilu. Izuzetak je ruševac: opis kaže da ga nema od 1940, pa važi oznaka iz priloga.')}
{issue('open', 'Nemamo uporednu brojnost po državama Evrope', 'Ne možemo da pokažemo koliki deo evropske populacije neke vrste živi kod nas.', 'Evropska baza (EEA) bila je nedostupna 20. i 21. decembra 2026, a procene BirdLife-a nismo uspeli da preuzmemo sa mreže.', 'Podatak ne prikazujemo dok ne dobijemo pouzdan izvor.')}
</section></article>
<script src="otkrivanje.js"></script>""", f"""<article class="know"><div class="lead"><small>Učestvujte u istraživanju</small>
<h1>Šta još ne znamo</h1>
<p>Spisak otvorenih pitanja o pticama Srbije: koje vrste su slabo dokumentovane, šta nedostaje celoj zemlji, koja istraživanja vredi ponoviti i kako da objavite svoje podatke.</p>
<nav aria-label="Na ovoj stranici"><a href="#praznine">Slabo dokumentovane vrste</a><a href="#zemlja">Šta nedostaje celoj zemlji</a><a href="#ponoviti">Šta vredi ponoviti</a><a href="#objavite">Objavite podatke</a></nav></div>

<section id="praznine" tabindex="-1"><h2>Za koje gnezdarice nam nedostaju podaci?</h2>
<p>Proverili smo {len(missing)} vrsta koje Šćiban i sar. (2015) vode kao redovne gnezdarice. Spisak pokazuje šta nedostaje <b>u ovoj bazi</b>. Neki od ovih podataka postoje u knjigama, beležnicama ili zatvorenim bazama, ali ih nismo našli u otvorenom obliku.</p>
<p><b>Malo prijava ne znači uvek da je vrsta slabo istražena.</b> Neke ptice su retke, pa je i prijava malo. Zato pored broja prijava stoji i procena brojnosti.</p>
<div class="seg" id="filter" role="group" aria-label="Vrsta praznine"><button type="button" value="malo">Manje od {FEW} prijava <b>{few}</b></button><button type="button" value="procena">Bez procene brojnosti <b>{no_estimate}</b></button><button type="button" value="oblasti">Bez mape gnežđenja <b>{no_area}</b></button><button type="button" value="zasticeno">Skriveno radi zaštite <b>{hidden}</b></button></div>
<div class="scroll gaps" tabindex="0" role="region" aria-label="Vrste sa prazninama"><table><thead><tr><th scope="col">Vrsta</th><th scope="col">eBird prijave, 2000–2025.</th><th scope="col">Procena brojnosti na gnežđenju</th><th scope="col">U koliko oblasti se gnezdi, od {len(geo_regions)}</th></tr></thead><tbody id="vrste"></tbody></table></div>
<p class="note">„Skriveno“ znači da eBird skriva prijave te vrste, radi zaštite ptica. „Spojeno“ znači da GBIF njene prijave ne razdvaja od srodne vrste. Procena brojnosti i oblasti su iz Crvene knjige (stanje do 2016), a „cela Srbija“ iz Kritičkog spiska. Srbija ima 30 oblasti: 29 okruga i Beograd. Pet okruga je na Kosovu i Metohiji.</p>
<p class="note">Procena brojnosti u bazi postoji za {len(missing) - no_estimate} ovih vrsta, uglavnom ugroženih, i gotovo sve su iz perioda 2008–2013. Izvor najčešće broji parove, a ponekad odrasle ptice. Ostale su većinom česte vrste. Njihove procene dala je knjiga Puzovića i saradnika (2015), koju nismo našli na mreži. <a href="praznine-vrste.csv" download>Preuzmi spisak (CSV)</a>. Broj prijava je CC BY 4.0, uz navođenje eBird-a i Atlasa. Za procene i oblasti {link("podaci.html#preuzimanje", "važe uslovi knjiga")}.</p>
<p>Gde i kog meseca nedostaju prijave svih ptica pokazuje mapa {link("ucestvujte.html#izlet", "Gde su potrebni posmatrači")}. <a href="pokrivenost-polja.csv" download>Preuzmi polja po sezonama (CSV)</a>, CC BY 4.0, uz navođenje eBird-a i Atlasa. {link("podaci.html#preuzimanje", "Sve tabele")}</p></section>

<section id="zemlja" tabindex="-1"><h2>Šta nedostaje celoj zemlji</h2>
<ul class="rules"><li><b>Dug niz istih popisa.</b> Popis čestih ptica po evropskom postupku počeo je {link('https://pecbms.info/international-census-plots-the-beginning-of-common-bird-monitoring-in-serbia/', '2021. godine')}. Raniji program, započet 2010, nije nastavljen. Za pouzdan trend potrebno je mnogo godina na istim mestima.</li>
<li><b>Otvoreni domaći podaci.</b> Na GBIF-u smo našli tri zbirke ustanova iz Srbije: o insektima, osolikim muvama i orhidejama. Nijednu o pticama. Srbija nije ni {link('https://www.gbif.org/the-gbif-network', 'članica GBIF-a')}, za razliku od Hrvatske, Slovenije i Bugarske.</li>
<li><b>Potvrđeno odsustvo.</b> Skoro svi zapisi kažu šta je viđeno. Izuzetak je prvi evropski atlas, ali su njegovi podaci stariji od trideset godina. Danas retko ko zabeleži da je na nekom mestu tražio vrstu i nije je našao.</li>
<li><b>Noćne i povučene vrste.</b> Sove, leganj i jarebica se teško otkrivaju, što ističe i {link('https://pticesrbije.rs/ucestvujte-u-izradi-prvog-atlasa-gnezdarica-srbije/', 'DZPPS')}.</li>
<li><b>Kuda sele naše ptice.</b> Potrebno je više ptica obeleženih u Srbiji i više prijavljenih prstenova.</li></ul></section>

<section id="ponoviti" tabindex="-1"><h2>Istraživanja koja vredi ponoviti</h2>
<p>Ponovljeno istraživanje vredi samo ako je uporedivo: isto mesto, isto doba godine, isti način brojanja i zabeležen trud. Promeni li se postupak, neko vreme treba raditi stari i novi uporedo. Izbor je naš predlog, a ne zvaničan spisak prioriteta.</p>
<div class="studies">
{study('Procena broja gnezdećih parova', 'Puzović i sar. objavili su 2003. procene za 1990–2002, a 2015. za 2008–2013. Najnoviji period stariji je od deset godina.', 'Za svaku vrstu dati raspon od–do, period, način dobijanja i ocenu pouzdanosti. Za promene koristiti iste granice područja i ponovo proceniti stari period ako se metod promenio.', 'Koje vrste rastu, a koje nestaju, i da li su kategorije u Crvenoj knjizi još tačne.')}
{study('Atlas gnezdarica', 'Za drugi evropski atlas (2013–2017) isplanirana je mreža od 188 polja 10 × 10 km sa stalnim transektima. ' + link('https://www.ebcc.info/wp-content/uploads/2020/06/bcn-28-1.pdf', 'Autori su 2015.') + ' kao najveću prazninu naveli središnju Srbiju.', 'Proći iste transekte od 3 do 4 km jednom u maju ili junu, uz odvojeno beleženje ptica do 50 m i dalje od linije. Prvo polja koja tada nisu obiđena.', 'Gde se vrste šire ili povlače, i oblasti gnežđenja koje na našoj mapi nedostaju.')}
{study('Popis čestih ptica', 'Probna sezona 2021: 34 kvadrata od 2 × 2 km, u svakom dve linije po 1 km. Popis je ' + link('https://pecbms.info/country/serbia/', 'i dalje u toku') + '.', 'Dva obilaska svake godine, 15. april–10. maj i 15. maj–10. jun, isti kvadrati i po mogućstvu isti popisivač. Nove kvadrate birati slučajno i van okoline gradova.', 'Trend poljskih, šumskih i gradskih ptica, najraniji znak promene u predelu.')}
{study('Zimski popis vodenih ptica', 'U januaru 2026. preko 150 učesnika obišlo je više od 1.100 mesta. ' + link('https://pticesrbije.rs/sta-porucuju-rezultati-zimskog-popisa-ptica-vodenih-stanista/', 'DZPPS') + ' upozorava da liska opada skoro svuda.', 'Zadržati ista mesta svake godine i upisati i ona bez ptica, uz led, vodostaj i uznemiravanje.', 'Da li je pad stvaran ili su se ptice zbog leda i suše pomerile.')}
{study('Grabljivice na celoj teritoriji', 'Atlas ptica grabljivica Srbije (Puzović, 2000) obuhvata period 1977–1996. Pojedine vrste, kao krstaš, danas se prate svake godine.', 'Ponoviti ista područja i obraditi vrste sa malo novih podataka. Rezultat objaviti u grubim poljima, bez položaja gnezda.', 'Tri decenije promena kod vrsta koje trpe trovanje, krivolov i gubitak staništa.')}
{study('Noćni popis', f'U otvorenim podacima za 26 godina {bird("PS-0061")} ima {num(reports["PS-0061"])} prijava, a {bird("PS-0206")} {num(reports["PS-0206"])}.', 'Stalne tačke za slušanje, isti datumi i trajanje, tiho vreme. Zabeležiti i tačke bez odziva. Puštanje glasa samo po stručnom protokolu jer uznemirava ptice.', 'Stvarnu rasprostranjenost sova i leganja, umesto mape noćnih šetača.')}
</div></section>

<section id="objavite" tabindex="-1"><h2>Objavite svoje podatke</h2>
<p>Prijave ptica ne primamo direktno. Podatak poslat u veliku bazu ostaje trajno sačuvan i koristan svima. Za pojedinačna viđenja pogledajte {link('ucestvujte.html', 'Izađite na teren')}.</p>
<div class="help">
<article><small>Istraživači i ustanove</small><h3>Objavite zbirku podataka</h3><ol><li>Ustanova se {link('https://www.gbif.org/become-a-publisher', 'prijavljuje kao izdavač')} na GBIF-u. Pošto Srbija nije članica, prijavu odobravaju predstavnici regiona. Pojedinac objavljuje preko ustanove ili društva.</li><li>Uz nalaze priložite trud: način, trajanje, površinu i obilaske bez nalaza.</li><li>Zbirka dobija DOI, pa je drugi mogu citirati kao rad.</li><li>Putanje obeleženih ptica idu na {link('https://www.movebank.org/', 'Movebank')}.</li></ol></article>
</div>
<aside class="aha" id="prsten"><h3>Našli ste pticu sa prstenom?</h3><p>Fotografišite prsten i zabeležite oznaku, boje, mesto i datum. Javite Centru za markiranje životinja Prirodnjačkog muzeja: animig@nhmbeo.rs. {link('https://pticesrbije.rs/pronasli-ste-pticu-sa-prstenom/', 'Uputstvo DZPPS')}</p></aside>
<aside class="aha warn"><h3>Šta ne treba objaviti</h3><p>Tačno mesto gnezda, noćišta ili hranilišta ugrožene vrste. Za istraživanja postoji {link('https://docs.gbif.org/sensitive-species-best-practices/master/en/', 'vodič GBIF-a')} o tome koliko mesto treba uopštiti. U opisu zbirke napišite da je mesto uopšteno.</p></aside>
<details><summary>Kako da izgleda tabela sa podacima</summary>
<p>GBIF koristi standard Darwin Core. Jedan red je jedna vrsta na jednom obilasku. Obrazac sadrži dva izmišljena primera, koje treba obrisati.</p>
<p><a class="cta" href="obrazac-terenski-popis.csv" download>Preuzmi obrazac (CSV)</a></p>
<dl class="dwc"><dt>eventID</dt><dd>Oznaka obilaska. Ista je u svim redovima istog obilaska.</dd>
<dt>eventDate, eventTime</dt><dd>Datum kao 2027-05-12 i vreme početka.</dd>
<dt>samplingProtocol, samplingEffort</dt><dd>Način popisa i uloženi trud, na primer „linijski transekt“ i „1 popisivač, 90 minuta“.</dd>
<dt>sampleSizeValue, sampleSizeUnit</dt><dd>Veličina uzorka i jedinica, na primer 1 i kilometre.</dd>
<dt>decimalLatitude, decimalLongitude</dt><dd>Koordinate u sistemu WGS84.</dd>
<dt>coordinateUncertaintyInMeters</dt><dd>Koliko mesto može da odstupa. Bez ovoga podatak često nije upotrebljiv.</dd>
<dt>scientificName</dt><dd>Naučni naziv. Zadržite naziv iz beležnice i ako se rod kasnije promenio.</dd>
<dt>individualCount, occurrenceStatus</dt><dd>Broj ptica i „present“. Ako je vrsta tražena a nije nađena, 0 i „absent“.</dd>
<dt>license</dt><dd>CC0 ili CC BY omogućavaju najširu upotrebu, i na ovom sajtu.</dd></dl></details>
<h3>Primetili ste grešku?</h3>
<p>Ako je pogrešan pojedinačni zapis, najbolje je prijaviti ga na izvoru, u eBird-u ili iNaturalistu. Tako se ispravlja svuda, pa i ovde.</p></section></article>
<script src="znanje-podaci.js"></script><script src="znanje.js"></script>"""


def by_season(visits):
    """Broj lista po polju i sezoni iz broja po polju i mesecu."""
    out = {}
    for key, n in visits.items():
        cell, m = key.rsplit('-', 1)
        out.setdefault(cell, [0] * 4)[SEASON[int(m) - 1]] += n
    return out


def template(path):
    common = ['primer-1', '2027-05-12', '06:10', 'linijski transekt', '1 popisivač, 60 minuta', 1, 'kilometre',
              '44.0000', '21.0000', 'WGS84', 100, 'RS', 'IZMIŠLJEN PRIMER, obrisati']
    end = ['Ime Prezime', 'CC_BY_4_0']
    preuzimanja.write_csv(path, FIELDS, [common + ['primer-1-1', 'HumanObservation', 'Lanius collurio', 2, 'present'] + end,
                             common + ['primer-1-2', 'HumanObservation', 'Perdix perdix', 0, 'absent'] + end])


def build(dst, rows, geo, tracks, years, protected, version, shell):
    """Napiše stranicu, njene podatke i tri CSV datoteke."""
    keys = json.loads((GEO / 'gbif-kljucevi.json').read_text(encoding='utf8'))
    src = sources(rows, keys)
    fields, outline = grid(geo)
    missing = gaps(rows, geo, protected)
    if sum(sum(f['n']) for f in fields) != sum(years['total']):
        raise ValueError('Polja i godine nemaju isti zbir')
    know, open_questions = body(rows, src, fields, missing, tracks, years, protected, geo['regions'])
    for name, title, desc, text in (
            ('o-podacima.html', 'Od posmatranja do mape · Kako nastaju podaci · Atlas ptica Srbije',
             'Šta je GBIF, ko beleži ptice Srbije, kako se izvori slažu i gde podaci greše.', know),
            ('sta-ne-znamo.html', 'Šta još ne znamo o pticama Srbije · Atlas ptica Srbije',
             'Slabo dokumentovane vrste, istraživanja koja vredi ponoviti i kako objaviti podatke o pticama Srbije.', open_questions)):
        (dst / name).write_text(
            shell(title, desc, text, version, page=name).replace('</head>', '<link rel="stylesheet" href="znanje.css"></head>', 1),
            encoding='utf8', newline='\n')
    data = dict(retka=RARE, praznine=missing)
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    (dst / 'znanje-podaci.js').write_text(f'const ZNANJE = {text}\n', encoding='utf8', newline='\n')
    for name in ('znanje.css', 'znanje.js'):
        (dst / name).write_bytes((WEB / name).read_bytes())
    visits = by_season(read_lists()['polja'])
    preuzimanja.write(dst, 'pokrivenost-polja.csv',
              [[f['id'], round(f['lon'], 4), f['lat'], round(f['lon'] + 1 / 3, 4), f['lat'] + .25, f['udeo'],
                '; '.join(f['oblasti']), *f['n'], *f['v'], *visits[f['id']], version] for f in fields])
    preuzimanja.write(dst, 'praznine-vrste.csv',
              [[m['id'], m['ime'], m['lat'], '' if m['prijave'] is None else m['prijave'],
                m['broj'], m['procena'], 'cela Srbija' if m['cela'] else '; '.join(f'{name} {n}' for name, n in m['oblasti']),
                preuzimanja.HIDDEN if m['zasticeno'] else preuzimanja.MERGED if m['prijave'] is None else '', version] for m in missing])
    template(dst / 'obrazac-terenski-popis.csv')
