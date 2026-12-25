"""Strana domace.html: kokoške, patke, guske i ćurke koje mape i baza namerno ne sadrže.

Brojevi su iz baze Republičkog zavoda za statistiku (data.stat.gov.rs) i menjaju se jednom godišnje, oko 1. aprila.
Tada promeniti YEAR, COUNT, KILLED i EGGS, a za HENS tabelu „Production of eggs for human consumption“.
Zavod odbija automatsko preuzimanje, pa brojeve treba pročitati u pregledaču.
Stav sajta je samo u odeljku #stav. Ostatak strane su činjenice sa izvorom.
"""
from doprinesi import link

try:
    from stav_autora import BOX
except ModuleNotFoundError:
    BOX = ''  # Taj okvir postoji samo na živom sajtu. Strana je bez njega potpuna.

YEAR = 2025
# Broj živine 1. decembra, u hiljadama. Zbir se od ukupnog broja razlikuje za 1 zbog zaokruživanja.
COUNT = (('Kokoške koje se ne gaje za meso, najviše nosilje', 8343), ('Brojleri, pilići za meso', 5830), ('Patke', 88), ('Ćurke', 66), ('Guske', 40), ('Ostala živina', 143))
TOTAL = 14509
KILLED = 82697  # Zaklano živine ukupno, u hiljadama.
EGGS = 1570  # Miliona komada.
# Nosilje po veličini jata na gazdinstvu, u hiljadama: manje od 350, 350 do 5.000, 5.001 i više.
HENS = (2741, 278, 4323)
# Svet. Masa u gigatonama ugljenika (Bar-On i sar. 2018), brojevi u milijardama. Zaklane: kokoške, patke, guske i ćurke, 2024.
MASS = {'domace': .005, 'divlje': .002}
WORLD = (('Domaće ptice, zaklane tokom godine', 84.1, '84,1 milijarda', ''), ('Divlje ptice, žive', 50, 'oko 50 milijardi', ' wild'), ('Domaće ptice, žive', 29.6, '29,6 milijardi', ''))
MONTH = 365.25 / 12
CAGE, A4 = 550, 21 * 29.7

RZS = 'https://data.stat.gov.rs/Home/Result/{}?languageCode=sr-Latn'
BROILERS = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9941850/'
LAYERS = 'https://www.efsa.europa.eu/sites/default/files/2023-02/efs2-7789.pdf'
RULES = 'https://www.tehnologijahrane.com/pravilnik/pravilnik-o-uslovima-za-dobrobit-zivotinja-u-pogledu-prostora-za-zivotinje-prostorija-i-opreme-u-objektima-u-kojima-se-drze-uzgajaju-i-stavljaju-u-promet-zivotinje'
MINDS = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5306232/'
WILD = 'https://digitalcommons.usf.edu/cgi/viewcontent.cgi?article=22714&context=auk'
EURING = 'https://euring.org/node/1946'
CULL = 'https://www.europarl.europa.eu/RegData/etudes/ATAG/2022/739246/EPRS_ATA(2022)739246_EN.pdf'
KILL_RULES = 'https://www.tehnologijahrane.com/pravilnik/pravilnik-o-uslovima-i-sredstvima-za-lisavanje-zivotinja-zivota'
AGE = 'https://vetmed.illinois.edu/pet-health-columns/care-feeding-backyard-chickens/'

PHOTOS = {
    'kokoska': ('Calistemon', 'https://commons.wikimedia.org/wiki/File:Pekin_hen_with_seven_chicks,_March_2021_13.jpg', 'CC BY-SA 4.0'),
    'nosilja': ('Kai Löhr', 'https://www.inaturalist.org/observations/341672532', 'CC BY 4.0'),
    'patka': ('Ben', 'https://www.inaturalist.org/observations/362961615', 'CC0 1.0'),
    'guska': ('Tristo', 'https://www.inaturalist.org/observations/387608433', 'CC BY 4.0'),
    'curka': ('petrolej', 'https://www.inaturalist.org/observations/46213612', 'CC0 1.0'),
}
HEN = 'M2 5.5c.3 5 1.6 8.300 4.300 10.400 1.100.9 2.400 1.500 3.700 1.800v2.300l-1.600 1h5.600l-1.600-1v-2.200c4.100-.6 6.600-3.600 6.800-7.700.1-1 .3-1.700.6-2.300l2.200-.7-2.100-1.300c-.1-.7-.4-1.300-.9-1.700l.3-1.500-1.300.6-.7-1.400-.9 1.400-1.300-.5.2 1.500c-1 .8-1.300 2-1.600 3.300-.4 1.900-1.700 2.900-3.700 2.900C6.600 10.400 4.300 8.700 2 5.500z'
WILD_BIRD = 'M1 7.500c4.500-1 8.300.3 10.600 3.600C13.200 7.300 17 3.700 23 2.500c-3 2.800-4.900 6-5.900 9.300-.9 3-3.200 5.100-6.400 5.800L4.500 21.500l2-4.600C7.600 13.400 5.600 9.800 1 7.500z'
TERMS = {'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/'}
# Divlji srodnik ima profil u atlasu, pa njegova strana vodi ovamo.
KIN = {'PS-0024': 'Domaća patka se smatra potomkom gluvare.', 'PS-0002': 'Od divlje guske potiče evropska domaća guska.'}


def number(value, digits=0):
    return f'{value:,.{digits}f}'.replace(',', ' ').replace('.', ',').replace(' ', '.')


def photo(name, alt, caption=''):
    author, source, licence = PHOTOS[name]
    size = 'width="1440" height="1080"' if name == 'kokoska' else 'width="900" height="675" loading="lazy"'
    return (f'<figure><img src="domace/{name}.webp" alt="{alt}" {size}><figcaption>{caption}<span translate="no">{link(source, author)}</span> · '
            f'{link(TERMS[licence], licence)} · prilagođeno za veb</figcaption></figure>')


def months(filled, label):
    """Osam godina kao 96 polja, jedno polje je mesec. Delimičan mesec popunjava deo polja."""
    cells = ''
    for i in range(96):
        x, y = i % 24 * 10, i // 24 * 10
        part = max(0, min(1, filled - i))
        cells += f'<rect x="{x + .75}" y="{y + .75}" width="8.5" height="8.5" rx="1.2"/>'
        if part:
            cells += f'<rect class="on" x="{x + .75}" y="{y + .75}" width="{8.5 * part:.2f}" height="8.5" rx="{1.2 if part == 1 else 0}"/>'
    return f'<svg viewBox="0 0 240 40" role="img" aria-label="{label}">{cells}</svg>'


def scale():
    """Sto sličica, jedna je procenat mase svih ptica sveta. Zaokruženo na deset jer su i podaci grubi."""
    share = round(MASS['domace'] / sum(MASS.values()) * 10) * 10
    icons = ''.join(f'<svg class="{kind}" viewBox="0 0 24 24"><use href="#ptica-{kind}"/></svg>' for kind, n in (('domaca', share), ('divlja', 100 - share)) for _ in range(n))
    return share, f"""<svg width="0" height="0" class="dom-defs" aria-hidden="true"><defs><path id="ptica-domaca" d="{HEN}"/><path id="ptica-divlja" d="{WILD_BIRD}"/></defs></svg>
<div class="dom-scale"><div class="dom-icons" role="img" aria-label="Od 100 sličica {share} su domaće, a {100 - share} divlje ptice">{icons}</div>
<div class="dom-keys"><p class="domaca"><b>oko {share}%</b><span>domaće ptice, najviše kokoške</span></p><p class="divlja"><b>oko {100 - share}%</b><span>sve divlje ptice zajedno</span></p></div></div>"""


def kin_note(pid):
    """Red na profilu gluvare i divlje guske."""
    return f'<p class="note">{KIN[pid]} {link("domace.html", "Ptice koje ne brojimo")}</p>' if pid in KIN else ''


def body():
    top = max(n for _, n in COUNT)
    bars = ''.join(f'<li><span>{name}</span><div class="bar" style="--w:{n / top * 100:.2f}%"></div><b>{number(n * 1000)}</b></li>' for name, n in COUNT)
    chickens = (COUNT[0][1] + COUNT[1][1]) / TOTAL * 100
    small, _, large = (round(n / sum(HENS) * 100) for n in HENS)
    share, icons = scale()
    world = ''.join(f'<li><span>{name}</span><div class="bar{kind}" style="--w:{n / WORLD[0][1] * 100:.1f}%"></div><b>{label}</b></li>' for name, n, label, kind in WORLD)
    return f"""<article class="know dom"><div class="lead dom-lead"><div><small>Domaće ptice</small>
<h1>Ptice koje ne brojimo</h1>
<p>Mape i grafikoni u ovom atlasu prikazuju divlje ptice. Na njima nema kokošaka, pataka, gusaka ni ćuraka koje gaje ljudi, a u Srbiji ih je 1. decembra {YEAR}. bilo {number(TOTAL / 1000, 1)} miliona. {link(RZS.format('130202010206'), 'RZS, broj živine')} Ova strana je o njima.</p></div>
{photo('kokoska', 'Siva kokoška leži na travi, a žuti i crni pilići su uz njene grudi', 'Kokoška i njeni pilići. ')}</div>

<section id="koliko"><h2>Koliko ih je</h2>
<div class="dom-three">
<div class="proof"><b>{number(TOTAL / 1000, 1)} miliona</b><span>živih domaćih ptica 1. decembra {YEAR}. {link(RZS.format('130202010206'), 'RZS, broj živine')}</span></div>
<div class="proof"><b>{number(KILLED / 1000, 1)} miliona</b><span>zaklanih tokom {YEAR}. {link(RZS.format('130202010300'), 'RZS, zaklana živina')} To je u proseku {round(KILLED * 1000 / 365 / 24 / 60)} svakog minuta, po našem računu.</span></div>
<div class="proof"><b>{number(EGGS / 1000, 2)} milijardi</b><span>jaja proizvedenih tokom {YEAR}. {link(RZS.format('130202010402'), 'RZS, jaja')}</span></div></div>
<p>Zaklanih je više nego živih jer je prvi broj stanje jednog dana, a drugi zbir cele godine. Pilići za meso žive nekoliko nedelja, pa se na istom mestu tokom godine smeni više jata.</p>
<h3>Koje su to ptice</h3>
<ul class="hbars">{bars}</ul>
<p class="note">Broj živih ptica 1. decembra {YEAR}. {link(RZS.format('130202010206'), 'RZS, broj živine')}</p>
<p>Od 100 domaćih ptica oko {round(chickens)} su kokoške. Slično je i među zaklanim: prema podacima FAO, 2024. je zaklano 78,7 miliona kokošaka, 9.000 ćuraka i 8.000 pataka. {link('https://ourworldindata.org/grapher/land-animals-slaughtered-for-meat', 'FAO, preko Our World in Data')}</p>
<p class="note">RZS je Republički zavod za statistiku. Podaci su bez Kosova i Metohije.</p></section>

<section id="odnos"><h2>Domaće i divlje ptice u svetu</h2>
<p>Kad bi se sve ptice sveta stavile na vagu, oko {share}% mase činile bi domaće. Jedna sličica je jedan procenat mase.</p>
{icons}
<p class="note">Procena masu izražava količinom ugljenika. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC6016768/', 'Bar-On i sar. 2018')} Udeli su naš račun iz njihovih brojeva, zaokružen na deset.</p>
<h3>Po broju</h3>
<p class="dom-stand">Za godinu dana ljudi zakolju oko 84 milijarde domaćih ptica. To je više nego što po srednjoj proceni ima svih živih divljih ptica na svetu.</p>
<p>U jednom trenutku živih divljih ptica verovatno ima više nego živih domaćih. Broj živih ipak umanjuje razmere, jer pilići za meso žive samo nekoliko nedelja, a na njihovo mesto stalno stižu novi.</p>
<ul class="hbars">{world}</ul>
<p class="note">Broj zaklanih je zbir za 2024, a druga dva su stanje u jednom trenutku. To nije isto merilo, jer se i divlje ptice tokom godine rađaju i umiru. Broj divljih je vrlo nesigurna procena: srednja vrednost je oko 50 milijardi, a prosek u istom radu 428 milijardi. Poređenje sa zaklanima važi samo za srednju procenu. Izvori: {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC8166167/', 'Callaghan i sar. 2021')} za divlje, FAO preko Our World in Data za {link('https://ourworldindata.org/grapher/poultry-livestock-count', 'žive domaće')} i {link('https://ourworldindata.org/grapher/land-animals-slaughtered-for-meat', 'zaklane')}.</p>
<p>Za Srbiju nismo našli objavljen ukupan broj divljih ptica, pa takvog poređenja ovde nema.</p></section>

<section id="vek"><h2>Koliko žive, a koliko bi mogle</h2>
<p>Jedno polje je jedan mesec. Svaka ptica ima 96 polja, odnosno osam godina.</p>
<div class="dom-life">
<div><h3>Domaća kokoška koju niko ne zakolje</h3><p>Do 8 godina, ako ima dobru negu i nema težih bolesti. To je najviše što izvor navodi, a ne prosek. {link(AGE, 'Veterinarski fakultet Univerziteta Ilinois')}</p>{months(96, 'Popunjeno svih 96 meseci')}</div>
<div><h3>Kokoška nosilja u proizvodnji</h3><p>Proizvodnja traje do 70–100 nedelja starosti, često do oko 72, a onda je šalju na klanje. Polja pokazuju 100. {link(LAYERS, 'EFSA 2023, nosilje')}</p>{months(700 / MONTH, 'Popunjena 23 od 96 meseci')}</div>
<div><h3>Pile za meso</h3><p>Od 28 do 42 dana. Polja pokazuju 42. {link(BROILERS, 'EFSA 2023, pilići za meso')}</p>{months(42 / MONTH, 'Popunjeno manje od 2 od 96 meseci')}</div></div>
<p>Dobra nega znači odgovarajuću hranu, suv i zaštićen zaklon i veterinara kad je bolesna.</p>
<p>Brojevi za uzgoj su iz Evropske agencije za bezbednost hrane (EFSA) i važe za EU. Za Srbiju nismo našli objavljenu starost pri klanju. Prosečna živa masa živine zaklane u klanicama u Srbiji bila je 2,5 kg {YEAR}. godine. {link(RZS.format('130202010300'), 'RZS, zaklana živina')} EFSA navodi da pile tu masu dostigne sa 38 do 42 dana. {link(BROILERS, 'EFSA 2023, pilići za meso')}</p>
<h3>A divlje kokoške?</h3>
<p>Domaća kokoška potiče od crvene džunglovke. Koliko ona živi u prirodi u Aziji nismo našli ni u jednom istraživanju. Najbliži podatak je iz jata koje se slobodno kretalo po zoološkom vrtu u San Dijegu, gde su ga lovile lisice, mačke i jastrebovi. Praćenih 28 kokoški živelo je u proseku dve do tri godine. Taj prosek ne važi za svako izleženo pile, jer je od 511 jaja samo oko 11% dalo pile koje se osamostalilo. {link(WILD, 'Collias i sar. 1994')}</p>
<p>Ovaj broj ne treba porediti sa brojevima iznad. Osam godina je najviše što izvor navodi uz dobru negu, a ovo je prosek ptica izloženih grabljivicama. Nosilje se na kraju proizvodnje šalju na klanje, pa njihov vek ne pokazuje koliko bi mogle da žive.</p>
<div class="aha"><h3>Petlići rase koja nosi jaja</h3>
<p>Oko polovine izleženih pilića su mužjaci. Oni ne nose jaja, a rastu sporo, pa se ne isplati gajiti ih za meso. {link(LAYERS, 'EFSA 2023, nosilje')} Zato ih većinom ubijaju u inkubatorskim stanicama, nekoliko sati posle izleganja, čim ih odvoje po polu. Koriste se dva načina: pilići se živi samelju u mašini ili se ubiju gasom. {link(CULL, 'Evropski parlament, 2022')}</p>
<p>Pravilnik u Srbiji dozvoljava oba: mašinu „sa brzorotirajućim oštricama“ i ugljen-dioksid. Te piliće naziva viškom iz proizvodnje. {link(KILL_RULES, 'Pravilnik, „Sl. glasnik RS“ 14/2010, članovi 17 do 19')}</p>
<p>Smrt u mašini treba da bude trenutna. EFSA upozorava da nije kad se oštrice okreću presporo ili kad se ubaci previše pilića odjednom. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC7008794/', 'EFSA 2019')}</p>
<p>U Evropskoj uniji se tako ubije oko 240 miliona petlića godišnje. Evropska komisija je u decembru 2026. predložila zabranu, uz prelazni rok od pet godina. {link('https://www.agriland.ie/farming-news/eu-proposes-ban-on-poultry-cages-and-killing-of-day-old-chicks/', 'Agriland, 2026')} Zabrana već važi u Austriji, Francuskoj, Nemačkoj i Luksemburgu, u nekima uz izuzetke, a u Italiji počinje 2027. {link('https://ourworldindata.org/grapher/banning-of-chick-culling', 'Our World in Data, 2026')}</p></div>
{BOX}</section>

<section id="ko-su"><h2>Ko su one</h2>
<div class="dom-birds">
<div>{photo('nosilja', 'Glava riđe kokoške, gleda pravo u objektiv')}
<h3>Kokoška</h3>
<p>Potiče od crvene džunglovke (<i>Gallus gallus</i>), divlje ptice iz jugoistočne Azije. Po genima je najbliža podvrsti koja živi u jugozapadnoj Kini, na severu Tajlanda i u Mjanmaru. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC7395088/', 'Poređenje 863 genoma')}</p>
<p>Oglašava se na najmanje 24 različita načina. Petao drugačije upozorava na grabljivicu u vazduhu nego na zver na tlu. Pilići stari pet dana u ogledu prate gde je više predmeta, do ukupno pet. Kad je pilićima neprijatno, kokoški ubrza srce. {link(MINDS, 'Pregled naučnih radova, 2017')}</p></div>
<div>{photo('patka', 'Bela domaća patka na tamnoj vodi')}
<h3>Domaća patka</h3>
<p>Većina radova navodi da potiče od {link('PS-0024.html', 'gluvare')}. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC6007426/', 'Zhang i sar. 2018')} Jedno novije poređenje ukazuje na nepoznatog pretka, bliskog gluvari. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC7840458/', '118 genoma, 2021')}</p>
<p>Pačići stari jedan dan u ogledu razlikuju „isto“ od „različito“ i to primenjuju na predmete koje prvi put vide. {link('https://www.ox.ac.uk/node/510466', 'Univerzitet Oksford')}</p>
<p>Najstarija poznata divlja gluvara u Evropi imala je više od 26 godina. {link(EURING, 'EURING')}</p></div>
<div>{photo('guska', 'Siva domaća guska stoji pored vode')}
<h3>Domaća guska</h3>
<p>Evropska domaća guska potiče od {link('PS-0002.html', 'divlje guske')}, koja se i danas gnezdi u Srbiji. Po proceni iz genoma, pripitomljena je pre oko 7.500 godina. Procena je nesigurna, jer se oslanja na genom samo jedne divlje guske. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC9926862/', 'Poređenje genoma, 2023')}</p>
<p>Divlje guske žive u dugotrajnim parovima. Kad se partner ili član porodice sukobi sa drugom guskom, onoj koja gleda srce ubrza više nego kad se sukobe guske koje joj nisu bliske. Izmereno je kod 21 slobodne guske naviknute na ljude, sa ugrađenim meračem. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC2602813/', 'Merenje pulsa poludomaćih gusaka')}</p>
<p>Najstarija poznata divlja guska u Evropi imala je više od 27 godina. {link(EURING, 'EURING')}</p></div>
<div>{photo('curka', 'Jato belih ćuraka na travi')}
<h3>Ćurka</h3>
<p>Potiče od divlje ćurke iz Meksika (<i>Meleagris gallopavo</i>). Ta vrsta u Srbiji ne živi u divljini, pa nema profil u atlasu. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC5905111/', 'Istorija meksičkih ćuraka')}</p></div></div>
<p class="note">Pregled radova o ponašanju kokošaka napisan je u organizaciji za zaštitu životinja, a radovi koje navodi objavljeni su u naučnim časopisima. Najveće starosti gluvare i divlje guske su rekordi iz evropskog prstenovanja, a ne prosek.</p></section>

<section id="kavezi"><h2>Kako žive nosilje u Srbiji</h2>
<div class="dom-cage"><div>
<p>Pravilnik za neobogaćene kaveze traži najmanje {CAGE} cm² poda po nosilji, ne računajući prostor za hranjenje. To je manje od lista papira A4, koji ima {round(A4)} cm². U takvom kavezu gnezdo, prečka i prostirka nisu obavezni. {link(RULES, 'Pravilnik, član 32')}</p>
<p>Ko tek počinje ili otvara nov objekat ne sme da koristi ove kaveze. Rok za ostale pomeran je više puta. Po izmeni iz 2023. pravilo važi dok Srbija ne uđe u Evropsku uniju. Ko drži ove kaveze morao je do 31. decembra 2025. da napravi plan kako da prestane da ih koristi ili da ih unapredi i da ga dostavi veterinarskom inspektoru. {link(RULES, 'Pravilnik, član 32 i izmena 115/2023')} U EU su takvi kavezi zabranjeni od 2012. {link(LAYERS, 'EFSA 2023, nosilje')}</p>
<p>Od ukupno {number(sum(HENS) / 1000, 1)} miliona nosilja, {large}% živi na gazdinstvima sa više od 5.000 nosilja, a {small}% na onima koja ih imaju manje od 350. {link('https://stat.gov.rs/en-us/oblasti/poljoprivreda-sumarstvo-i-ribarstvo/stocarstvo-dodatne-tabele', 'RZS, nosilje po veličini jata')} Na ova mala gazdinstva pravila o kavezima se ne primenjuju. {link(RULES, 'Pravilnik, član 53')}</p></div>
<figure><svg viewBox="0 0 210 297" role="img" aria-label="List A4 i površina od {CAGE} cm² na njemu"><rect class="paper" x="1" y="1" width="208" height="295"/><rect class="on" x="1" y="1" width="208" height="{CAGE / 21 * 10:.0f}"/></svg><figcaption>Ceo list je A4. Obojeni deo je {CAGE} cm², koliko pripada jednoj nosilji.</figcaption></figure></div>
<p class="note">Pravilnik je objavljen u „Sl. glasniku RS“ 6/2010, 57/2014, 152/2020 i 115/2023. Broj nosilja je stanje 1. decembra {YEAR}.</p></section>

<section id="ne-znamo"><h2>Šta nismo našli</h2>
<ul class="rules"><li>Koliko nosilja u Srbiji živi u kavezima, a koliko u drugim uslovima.</li>
<li>Koliko se petlića u Srbiji ubije posle izleganja i na koji način. Zavod za statistiku vodi broj izleženih petlića odvojenih po polu, ali je u podacima koje smo pogledali (jul, avgust i septembar 2026) označen kao poverljiv. {link(RZS.format('13020201050102'), 'RZS, izleženi pilići')}</li></ul>
<p>Ako znate za objavljen izvor, {link('kontakt.html', 'pišite nam')}.</p></section>

<section id="stav"><h2>Naš stav</h2>
<p class="dom-stand">Smatramo da ptica nije manje vredna zato što je domaća.</p>
<p>Ovo je stav, a ne podatak. Brojevi i izvori iznad važe i ako mislite drugačije.</p>
<h3>Šta možete da uradite</h3>
<ul class="rules"><li><b>Zamenite meso i jaja biljnom hranom</b>, potpuno ili za početak u nekoliko obroka. Američka Akademija za ishranu i dijetetiku navodi da dobro isplanirana veganska ishrana odraslima može da obezbedi sve što im treba. {link('https://www.eatrightpro.org/news-center/research-briefs/new-position-paper-on-vegetarian-and-vegan-diets', 'Stav Akademije, 2025')} Uz nju je potreban {link('https://ods.od.nih.gov/factsheets/VitaminB12-Consumer/', 'vitamin B12')}, iz obogaćene hrane ili dodatka. Za decu, trudnice i bolesne pitajte lekara.</li>
<li><b>Ne puštajte domaće patke i guske na reke i jezera.</b> Poređenje genoma pokazuje da se domaće i divlje guske ukrštaju. {link('https://pmc.ncbi.nlm.nih.gov/articles/PMC9926862/', 'Izvor')}</li>
<li><b>Vidite belu ili šarenu patku među gluvarama?</b> Na eBird je upišite kao „Domestic type“. Kokoške i druge ptice koje se uveče vraćaju u dvorište ne upisujte. {link('https://support.ebird.org/support/solutions/articles/48001218430', 'Pravila eBird-a')}</li></ul></section></article>"""


def build(dst, version, shell):
    html = shell('Ptice koje ne brojimo: domaće ptice u Srbiji · Atlas ptica Srbije',
                 'Kokoške, patke, guske i ćurke u Srbiji: koliko ih je, koliko žive, od kojih divljih ptica potiču i kako ih gajimo.',
                 body(), version, 'domace/kokoska.webp', 'domace.html')
    (dst / 'domace.html').write_text(html.replace('</head>', '<link rel="stylesheet" href="znanje.css"><link rel="stylesheet" href="domace.css"></head>', 1), encoding='utf8')
