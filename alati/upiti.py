"""Strana upiti.html: četiri pitanja nad prijavama po polju i mesecu. Bez mreže.

Račun je u web/portal/upiti-logika.js, crtež i tekst u upiti.js. Ovde nastaju podaci i nepomični tekst.
Vrste čija mesta ne otkrivamo (doprinesi.quiet) ulaze samo kao ime i razlog, bez ijednog broja.
"""
import json
from html import escape

from doprinesi import WEB, link
import period

FILES = ('upiti.css', 'upiti.js', 'upiti-logika.js')
QUESTIONS = (
    ('polje', 'Šta je zabeleženo u ovom polju?'),
    ('praznine', 'Gde vrsta neočekivano nedostaje?'),
    ('zajedno', 'Gde su zabeležene obe vrste?'),
    ('uporedi', 'Po čemu se dva polja razlikuju?'),
)
# Gotova pitanja su obične veze: ista adresa otvara isti odgovor i kada se podeli.
EXAMPLES = (
    ('upit=polje&polje=61-181&vreme=zima', 'Koje ptice su zimi zabeležene oko Zrenjanina?'),
    ('upit=praznine&vrsta=PS-0215&vreme=godina', 'Gde bi vodomar trebalo da bude, a niko ga nije upisao?'),
    ('upit=zajedno&vrsta=PS-0215&druga=PS-0214&vreme=leto', 'U kojim krajevima su leti zabeleženi i vodomar i pčelarica?'),
    ('upit=uporedi&polje=59-181&drugo=61-179&vreme=5', 'Po kojim pticama se u maju razlikuju Novi Sad i Beograd?'),
)
TIMES = (('godina', 'cela godina'), ('prolece', 'proleće (mart–maj)'), ('leto', 'leto (jun–jul)'),
         ('jesen', 'jesen (avgust–novembar)'), ('zima', 'zima (decembar–februar)'))
MONTHS = 'januar februar mart april maj jun jul avgust septembar oktobar novembar decembar'.split()


def body(date):
    buttons = ''.join(f'<button type="button" value="{key}">{text}</button>' for key, text in QUESTIONS)
    examples = ''.join(f'<li><a href="#{escape(query)}">{text}</a></li>' for query, text in EXAMPLES)
    times = ''.join(f'<option value="{key}">{text}</option>' for key, text in TIMES)
    times += ''.join(f'<option value="{i}">{name}</option>' for i, name in enumerate(MONTHS, 1))
    y, m, d = map(int, date.split('-'))
    return f"""<article class="know ask"><div class="lead"><h1>Postavite pitanje podacima</h1>
<p>Izaberite gotovo pitanje ili složite svoje. Uz svaki odgovor piše koliko je pouzdan i zašto.</p></div>
<section id="primeri" aria-labelledby="primeri-naslov"><h2 id="primeri-naslov">Gotova pitanja</h2><ul>{examples}</ul>
<p>Imate drugačije pitanje? <a href="mcp.html">Pitajte svojim rečima</a> kroz AI alat koji već koristite.</p></section>
<h2 id="slozite">Složite svoje pitanje</h2>
<div class="seg" id="pitanja" role="group" aria-labelledby="slozite">{buttons}</div>
<div class="tools" id="izbor">
<label data-za="praznine zajedno"><span id="ime-vrste">Vrsta</span> <input id="vrsta" list="vrste-spisak" autocomplete="off" spellcheck="false" translate="no"></label>
<label data-za="zajedno">Druga vrsta <input id="druga" list="vrste-spisak" autocomplete="off" spellcheck="false" translate="no"></label>
<label data-za="polje uporedi"><span id="ime-polja">Polje na mapi</span> <select id="polje" translate="no"></select></label>
<label data-za="uporedi">Drugo polje <select id="drugo" translate="no"></select></label>
<label>Period <select id="vreme">{times}</select></label>
<datalist id="vrste-spisak"></datalist></div>
<p id="greska-izbora" class="protected" role="status" hidden></p>
<div class="gapmap"><div><svg id="mapa" viewBox="0 0 325 455" role="img" aria-label="Mapa odgovora po poljima. Isti podaci su u spisku i u CSV datoteci."></svg>
<ul class="scale" id="skala"></ul><p class="note" id="uputstvo"></p><p id="o-polju" class="spot" role="status" hidden></p></div>
<div id="odgovor"><div aria-live="polite"><h2 id="zakljucak"></h2><p id="objasnjenje"></p></div>
<dl class="facts" id="brojke"></dl><aside class="aha" id="pouzdano"></aside><div id="spisak"></div>
<div class="acts"><button type="button" class="cta" id="csv">Preuzmi odgovor (CSV)</button><a id="dalje" class="sub" hidden></a></div></div></div>
<noscript translate="no"><p>Upiti traže JavaScript. Iste podatke možete da preuzmete kao tabele na strani <a href="podaci.html#preuzimanje">Metod i preuzimanje</a>.</p></noscript>
<section id="racun" tabindex="-1"><h2>Kako nastaje odgovor</h2><ul class="rules">
<li><b>Obilazak je jedna eBird lista.</b> Prijave pokazuju koliko puta je vrsta upisana, a ne koliko ptica ima. Zato je uz vrstu udeo obilazaka na kojima je upisana.</li>
<li><b>Polje je veliko oko 27 × 28 km.</b> U njemu mogu da budu i reka i planina. Dve vrste iz istog polja nisu morale da budu na istom mestu ni istog dana.</li>
<li><b>Kada kažemo da vrsta nedostaje</b>, uporedili smo polje sa okolnim poljima koja imaju bar 30 obilazaka. Računamo na koliko lista bi vrsta bila da je ovde česta kao tamo. Ako u prvom krugu nema bar tri takva polja, uzimamo i drugi. Trag je jak od 10 očekivanih prijava, srednji od 3, a slab od 1.</li>
<li><b>Račun proveravamo na istim podacima.</b> Za svaki period brojimo koliko često je vrsta zaista zabeležena tamo gde bismo je očekivali. Taj procenat piše uz odgovor.</li>
<li><b>Podaci su zbir za 2000–{period.LAST}.</b> {period.EXPECTED} {link(period.WHY, 'Zašto?')} Ne pokazuju da je vrsta tu i danas. Stanište ne ulazi u račun, pa ga proverite sami.</li>
<li><b>iNaturalist je odvojen.</b> Njegove prijave se ne sabiraju sa eBird-om i nemaju broj obilazaka. Sabrane su po godišnjem dobu, pa za jedan mesec prikazujemo celo njegovo godišnje doba.</li></ul>
<div class="aha warn"><h3>Skriveno radi zaštite</h3><p>Grabljivice, sove, crnu rodu, ugrožene gnezdarice i vrste koje skriva eBird ne navodimo u odgovorima. To ne znači da ih u polju nema. {link('podaci.html#osetljive', 'Ko šta skriva')}</p></div>
<p class="note">eBird preko GBIF-a, presek od {d}. {m}. {y}, {link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. iNaturalist preko GBIF-a, {link('https://creativecommons.org/licenses/by-nc/4.0/', 'CC BY-NC 4.0')}, nije u CSV datoteci. {link('podaci.html#citiranje', 'Kako da navedete izvor')}</p></section></article>
<script src="upiti-podaci.js"></script><script src="prijave-inat.js"></script><script src="upiti-logika.js"></script><script src="upiti.js"></script>"""


def payload(data, birds, protected, merged, outline):
    """data je rezultat doprinesi.load posle attach_places. Brojevi samo za vrste kojima sme da se traga."""
    index = {c: i for i, c in enumerate(data['cells'])}
    found = {}
    for (cell, m), species in data['counts'].items():
        for pid, n in species.items():
            if n:
                found.setdefault(pid, []).append((index[cell], m, n))
    open_, hidden = [], []
    for b in sorted(birds, key=lambda b: b['id']):
        pid, names = b['id'], [b['id'], b['naziv_sr'], b['naziv_lat']]
        reason = 'ebird' if pid in protected else 'spojeno' if pid in merged else 'mi' if pid not in data['allowed'] else None
        if reason:
            hidden.append([*names, reason])
        else:
            flat = [x for row in sorted(found.get(pid, [])) for x in row]
            habitat = str((b['traits'].get('staniste_srbija') or {}).get('vrednost') or '')
            open_.append([*names, b['galerija'][0]['minijatura'], habitat, flat])
    fields = []
    for c in data['cells']:
        f = data['fields'][c]
        fields.append([c, round(f['lon'], 4), f['lat'], f['udeo'], *data['near'][c],
                       [data['totals'][c, m] for m in range(12)], [data['lists'][c, m] for m in range(12)]])
    return dict(presek=data['date'], okvir=outline, polja=fields, vrste=open_, skrivene=hidden)


def build(dst, data, birds, protected, merged, outline, version, shell):
    text = json.dumps(dict(payload(data, birds, protected, merged, outline), izdanje=version), ensure_ascii=False, separators=(',', ':'))
    text = text.replace('<', r'\u003c')
    (dst / 'upiti-podaci.js').write_text(f'const UPITI = {text}\n', encoding='utf8', newline='\n')
    html = shell('Upiti nad podacima · Atlas ptica Srbije',
                 'Pitajte koje vrste su zabeležene u polju, gde neka neočekivano nedostaje i po čemu se dva kraja Srbije razlikuju.',
                 body(data['date']), version, page='upiti.html')
    (dst / 'upiti.html').write_text(html.replace(
        '</head>', '<link rel="stylesheet" href="znanje.css"><link rel="stylesheet" href="upiti.css"></head>', 1),
        encoding='utf8', newline='\n')
    for name in FILES:
        (dst / name).write_bytes((WEB / name).read_bytes())
