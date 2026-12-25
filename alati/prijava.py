"""Strana „Prijavite ugrožavanje ptica“: kome se šalje prijava, šta snimiti i gotov tekst.

Prijave ne prima ovaj sajt, nego nadležne službe. Brojevi su u podaci/registar/pomoc-kontakti.csv.
Gotovi tekstovi ostaju na srpskom i u engleskoj verziji, jer ih čita inspekcija.
"""
from html import escape

from pomoc import kontakti, poziv, red

PORTAL = 'https://inspektor.gov.rs/submission'
ZAKON = 'https://www.paragraf.rs/propisi/zakon_o_zastiti_prirode.html'
NADZOR = 'https://www.paragraf.rs/propisi/zakon_o_inspekcijskom_nadzoru.html'
FORMULAR = 'https://poslednjilet.rs/prijavite-slucaj/'

KRAJ = """Molim da me, u skladu sa članom 18 Zakona o inspekcijskom nadzoru, obavestite kako ste postupili po ovoj prijavi.

U prilogu su fotografije.

[ime i prezime, telefon ili mejl]"""

TEKSTOVI = {
    'seca': f"""Predmet: Uništavanje gnezda ptica, [mesto]

Poštovani,

prijavljujem seču ili orezivanje stabala na kojima su gnezda ptica. [Ako se gnezda uklanjaju sa zgrade, napišite to.]

Mesto: [ulica i broj ili koordinate, opština]
Datum i vreme: [kada ste videli]
Ptice i gnezda: [vrsta ako je znate, broj gnezda, da li ptice sleću na gnezdo]
Ko izvodi radove: [firma ili natpis na vozilu, ili „nije poznato“]

Molim da hitno izađete na teren i proverite da li za radove postoje potrebna odobrenja. Član 74 Zakona o zaštiti prirode zabranjuje oštećivanje i uništavanje gnezda i legla strogo zaštićenih vrsta. Ako utvrdite da se to dešava, molim da zabranite dalje radove.

{KRAJ}""",
    'svetla': f"""Predmet: Uznemiravanje sova na mestu gde se odmaraju, [mesto]

Poštovani,

prijavljujem uznemiravanje sova na stablima na kojima se odmaraju.

Mesto: [ulica, trg ili park, opština]
Datum i vreme: [kada ste videli]
Ptice: [vrsta ako je znate, na primer utina, i koliko ih je]
Šta ih uznemirava: [svetla na stablu, vatromet, glasna muzika, radovi]
Ko je postavio ili organizuje: [ako znate]

Član 74 Zakona o zaštiti prirode zabranjuje znatno uznemiravanje strogo zaštićenih vrsta i oštećivanje područja na kojima se odmaraju. Molim da izađete na teren, procenite uticaj na ptice i naložite da se izvor uznemiravanja ukloni ili premesti.

{KRAJ}""",
    'staniste': f"""Predmet: Uništavanje staništa ptica, [mesto]

Poštovani,

prijavljujem uništavanje staništa ptica.

Mesto: [koordinate ili opis, opština, naziv zaštićenog područja ako ga znate]
Datum i vreme: [kada ste videli]
Šta se dešava: [na primer paljenje trske, isušivanje ili nasipanje bare, kopanje obale sa gnezdima, bacanje otpada]
Ptice: [koje ste vrste videli i da li se tu gnezde]
Ko izvodi radove: [firma ili natpis na vozilu, ili „nije poznato“]

Član 74 Zakona o zaštiti prirode zabranjuje ugrožavanje i uništavanje staništa strogo zaštićenih vrsta. Molim da izađete na teren, proverite da li za radove postoje potrebna odobrenja i, ako utvrdite da se stanište uništava, zabranite dalje radove.

{KRAJ}""",
    'otrov': f"""Predmet: Sumnja na trovanje ili krivolov ptica, [mesto]

Poštovani,

prijavljujem sumnju na [trovanje, pucanje, hvatanje ili prodaju] divljih ptica.

Mesto: [koordinate ili opis, opština]
Datum i vreme: [kada ste videli]
Šta ste videli: [broj i vrsta ptica, mamac, mreža, vabilica, pucnji]
Počinilac ili vozilo: [opis ili registarska oznaka, samo ako ste ih videli]
Policija je obaveštena: [da ili ne, kada]

Tragove nismo dirali. Molim da izađete na teren i obezbedite dokaze.

{KRAJ}""",
}


def tekst(kljuc):
    return (f'<details class="gotov"><summary>Gotov tekst prijave</summary>'
            f'<p>Kopirajte i zamenite delove u uglastim zagradama.</p>'
            f'<pre id="tekst-{kljuc}" lang="sr-Latn" translate="no" tabindex="0">{escape(TEKSTOVI[kljuc])}</pre>'
            f'<p><button class="cta kopiraj" type="button" data-tekst="tekst-{kljuc}" aria-live="polite" hidden>Kopiraj tekst</button> '
            f'<a href="#slanje">Gde da ga pošaljete ↓</a></p></details>')


def sadrzaj():
    k = kontakti()
    p = k['policija']
    policija = f'<a href="tel:{p["telefon"]}">{p["prikaz"]}</a>'
    opstine = k['inspekcija_apv']['izvor']
    return f"""<article class="reading help report"><small>Prijava nadležnima</small>
<h1>Neko ugrožava ptice? Evo kome da prijavite</h1>
<p>Izaberite šta se dešava. Uz svaki slučaj piše koga da zovete, šta da snimite i šta da napišete. Prijavu šaljete pravo službi koja može da izađe na teren. Ovaj sajt ne prima prijave.</p>
<div class="calls"><a class="call" href="tel:193"><span>Gori trska, šuma ili njiva · vatrogasci</span><b>193</b></a>{poziv(p, 'Otrov, krivolov ili uništavanje gnezda u toku · policija')}</div>
<p class="note">Imate povređenu pticu? <a href="pomoc.html">Prva pomoć i koga da zovete</a>. Našli ste grešku na sajtu? <a href="kontakt.html#greska">Pišite nama</a>.</p>
<nav aria-label="Šta se dešava"><a href="#seca">Seča i uklanjanje gnezda</a><a href="#svetla">Svetla i buka uz sove</a><a href="#staniste">Uništavanje staništa</a><a href="#otrov">Otrov i krivolov</a><a href="#slanje">Gde se šalje</a></nav>
<div class="dont"><h2>Vaša bezbednost je na prvom mestu</h2><p>Ne sukobljavajte se sa ljudima na licu mesta i ne ulazite na tuđe imanje. Snimajte iz daljine. Gnezdu ne prilazite, a tačno mesto šaljite službama, ne na mreže.</p></div>

<section id="seca"><h2>Seča stabala i uklanjanje gnezda</h2>
<p>Zakon zabranjuje da se oštećuju i uništavaju gnezda i legla strogo zaštićenih vrsta. Među njima su utina, bela roda, seoska i gradska lasta. Zakon o zaštiti prirode ne navodi mesece u kojima je seča zabranjena, pa je najvažniji dokaz da na stablu ima gnezda.</p>
<p>Nije svaka seča nezakonita. Ministarstvo može da dozvoli izuzetak, na primer zbog bezbednosti ljudi. Zato u prijavi tražite da se odobrenje proveri.</p>
<ol class="steps">
<li><b>Radovi su u toku?</b> Odmah zovite <a href="#slanje">inspekciju svoje opštine ili grada</a>. Ako se gnezda upravo uništavaju, zovite i policiju na {policija}.</li>
<li><b>Snimite</b> celo stablo, gnezdo i ptice na njemu, vozilo ili tablu izvođača i nešto po čemu se mesto prepoznaje.</li>
<li><b>Zapišite</b> ulicu i broj, vreme i broj gnezda. Ako ne znate vrstu, dovoljna je fotografija.</li>
<li><b>Pošaljite pisanu prijavu</b> istog dana, i kada ste već zvali.</li>
</ol>
{tekst('seca')}</section>

<section id="svetla"><h2>Svetla, vatromet i buka uz sove</h2>
<p>Utine zimi dan provode u krošnjama, često usred grada. Zakon zabranjuje da se strogo zaštićene vrste znatno uznemiravaju i da im se oštećuju mesta za odmor. Lampice i udaljenost ne pominje izričito, pa svaki slučaj procenjuje inspekcija.</p>
<p>Dobar primer je Kikinda. Prema <a href="https://www.danas.rs/zivot/kikinda-svetska-prestonica-sova/">tekstu Milana Ružića iz Društva za zaštitu i proučavanje ptica Srbije</a> iz 2018, drveće na kome sove odmaraju tamo se ne kiti i ne orezuje, a koncerti su pomereni na deo trga bez sova.</p>
<ol class="steps">
<li><b>Prvo se javite onome ko je postavio svetla</b>, a to je često grad ili opština. Tražite da se premeste na stabla bez sova. To je često najbrže rešenje.</li>
<li><b>Snimite dva puta:</b> danju sove u krošnji, a uveče upaljena svetla na istom stablu. Bez blica i bez prilaženja.</li>
<li><b>Prebrojte sove</b> sa zemlje, tiho. Ne tresite grane.</li>
<li><b>Pošaljite prijavu</b> inspekciji, a kopiju Društvu, koje prati zimovališta utina.</li>
</ol>
{tekst('svetla')}</section>

<section id="staniste"><h2>Uništavanje staništa</h2>
<p>Ovde spadaju paljenje trske, isušivanje i nasipanje bara, kopanje obala u kojima se gnezde bregunice i pčelarice i bacanje otpada na mestima gde ptice žive.</p>
<ol class="steps">
<li><b>Ako gori, prvo zovite vatrogasce na <a href="tel:193">193</a>.</b></li>
<li><b>Proverite da li je mesto zaštićeno</b> na mapi <a href="mesta.html#karta">Gde gledati ptice</a>. Ako jeste, javite i upravljaču. Njegova čuvarska služba nadzire područje, a upravljač je dužan da podnese prijavu kada utvrdi prekršaj.</li>
<li><b>Snimite širu sliku i detalj</b>, pa isto mesto ponovo za nekoliko dana. Dve fotografije iz istog ugla pokazuju šta je nestalo.</li>
<li><b>Zabeležite koordinate</b> sa telefona, jer van naselja nema adrese.</li>
</ol>
{tekst('staniste')}</section>

<section id="otrov"><h2>Otrov, krivolov i hvatanje ptica</h2>
<div class="dont"><h3>Ništa ne dirajte</h3><p>Otrov za ptice opasan je i za ljude. Udaljite decu i pse i zovite policiju na {policija}. <a href="pomoc.html#otrov">Kako da prepoznate otrov i šta dalje</a></p></div>
<p>Zatim popunite <a href="{FORMULAR}">formular „Poslednji let“</a>. Društvo za zaštitu i proučavanje ptica Srbije prati ovakve slučajeve i pomaže oko prijave. Isto važi za pucanje van sezone, vabilice, mreže, lepak i prodaju divljih ptica.</p>
{tekst('otrov')}</section>

<section id="slanje"><h2>Gde da pošaljete prijavu</h2>
<p>Ne morate da znate koja je inspekcija nadležna. Krenite od portala, jer na njemu samo birate opštinu.</p>
<ol class="steps">
<li><b><a href="{PORTAL}">Državni portal za prijavu inspekcijama</a>.</b> Izaberete opštinu, upišete opis i priložite dokaze, na primer fotografiju. Fajl može imati najviše 3 MB. Možete i anonimno, ali tada vam niko ne može odgovoriti. Portal navodi da vaše podatke prosleđuje samo inspekciji, a ne onome koga prijavljujete.</li>
<li><b>Zovite svoju opštinu ili grad</b> i tražite inspekciju za zaštitu životne sredine. Van zaštićenih područja, na primer na ulici ili trgu, zakon je nadzor poverio lokalnoj inspekciji. <a href="{escape(opstine)}">Telefoni za opštine u Vojvodini</a> su na strani pokrajinskog sekretarijata, a za ostale potražite broj na sajtu opštine ili grada.</li>
<li><b>Isti tekst pošaljite mejlom</b> pokrajinskoj inspekciji ako ste u Vojvodini, a ministarstvu u ostatku Srbije. To je najvažnije kada je mesto <a href="mesta.html#karta">zaštićeno područje</a>. Pošaljite i kada nije, jer te inspekcije nadziru i zaštitu vrsta.</li>
</ol>
<ul class="contacts">{red(k['inspekcija_apv'], 'Teritorija Vojvodine.')}{red(k['inspekcija'], 'Srbija van Vojvodine.')}{red(k['sume'], 'Seča u šumi i nezakonit lov. Ovo je opšti broj Uprave, tražite šumarsku ili lovnu inspekciju.')}{red(k['dzpps_ns'], 'Udruženje građana. Nema ovlašćenja inspekcije, ali može da pomogne oko prijave.')}</ul>
<h3>Šta se dešava posle</h3>
<p>Inspekcija sama odlučuje da li će pokrenuti postupak. Ako to zatražite, dužna je da vas najkasnije za 15 dana obavesti kako je postupila. Zato ta rečenica stoji u svakom gotovom tekstu. Sačuvajte kopiju prijave i datum slanja.</p></section>

<section id="izvori"><h2>Odakle su podaci</h2>
<p>Propise i kontakte proverili smo 23. i 24. decembra 2026. Strana ne zamenjuje pravni savet.</p>
<ul>
<li><a href="{ZAKON}">Zakon o zaštiti prirode</a>: član 74 (zabranjene radnje), član 75 (izuzeci), član 119 (ko vrši nadzor), član 121 (šta inspektor može da zabrani)</li>
<li><a href="{NADZOR}">Zakon o inspekcijskom nadzoru</a>, član 18: postupanje po prijavi i rokovi</li>
<li><a href="https://www.ekologija.gov.rs/sites/default/files/old-documents/I_Prirodni_resursi/1._Usvojeni_propisi/1.3._Pravilnici/PRAVILNIK-o-proglasenju-i-zastiti-zasticenih-vrsta.pdf">Pravilnik sa spiskom strogo zaštićenih vrsta</a>, tekst iz 2011. na sajtu ministarstva</li>
<li>Društvo za zaštitu i proučavanje ptica Srbije · <a href="https://pticesrbije.rs/kako-zastiti-gnezda-ptica/">šta uraditi kada je gnezdo u opasnosti</a></li>
<li>O svetlu i sovama: <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12578980">studija iz 2025</a> pokazala je da su kukuvija i šumska sova ređe zauzimale kutije za gnežđenje u crkvenim tornjevima osvetljenim svake noći. Praznične lampice i zimovališta utina nije ispitivala.</li>
</ul></section></article>
<script src="prijava.js" defer></script>"""
