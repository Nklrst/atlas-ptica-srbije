"""Strana „Našli ste pticu?“: prva pomoć, prijava trovanja i krivolova.

Brojevi telefona postoje samo u podaci/registar/pomoc-kontakti.csv. Pre svakog
izdanja otvoriti adresu iz kolone izvor, uporediti broj i upisati nov datum.
"""
import csv
from datetime import date
from html import escape

from putanje import PODACI

KONTAKTI = PODACI / 'registar' / 'pomoc-kontakti.csv'
MESECI = ('januara februara marta aprila maja juna jula avgusta '
          'septembra oktobra novembra decembra').split()


def kontakti():
    with KONTAKTI.open(encoding='utf-8') as f:
        return {r['kljuc']: r for r in csv.DictReader(f)}


def datum(iso):
    d = date.fromisoformat(iso)
    return f'{d.day}. {MESECI[d.month - 1]} {d.year}.'


def poziv(r, tekst):
    return (f'<a class="call" href="tel:{escape(r["telefon"])}"><span>{escape(tekst)}</span>'
            f'<b>{escape(r["prikaz"])}</b></a>')


def red(r, opis=''):
    delovi = [f'<a class="tel" href="tel:{escape(r["telefon"])}">{escape(r["prikaz"])}</a>']
    if r['email']:
        delovi.append(f'<a href="mailto:{escape(r["email"])}">{escape(r["email"])}</a>')
    if r['adresa']:
        delovi.append(escape(r['adresa']))
    if r['vreme']:
        delovi.append(escape(r['vreme']))
    naziv = 'portal „Poslednji let“' if 'poslednjilet.rs' in r['izvor'] else 'zvanična strana'
    delovi.append(f'<a href="{escape(r["izvor"])}">{naziv}</a>')
    return (f'<li><b>{escape(r["naziv"])}</b><span>{" · ".join(delovi)}</span>'
            + (f'<span>{opis}</span>' if opis else '') + '</li>')


def sadrzaj():
    k = kontakti()
    provereno = datum(min(r['provereno'] for r in k.values()))
    return f"""<article class="reading help"><small>Prva pomoć i prijava</small>
<h1>Našli ste povređenu pticu ili ptića?</h1>
<p>Za povređenu pticu pozovite zavod za zaštitu prirode. Oni kažu šta dalje i po potrebi preuzimaju pticu. Ako je ptić zdrav, najčešće mu je najbolje tamo gde jeste.</p>
<div class="calls">{poziv(k['pzzp'], 'Vojvodina')}{poziv(k['zzps_bg'], 'Ostatak Srbije · Beograd')}{poziv(k['zzps_nis'], 'Ostatak Srbije · Niš')}{poziv(k['policija'], 'Trovanje ili krivolov · policija')}</div>
<p class="note">Brojevi su provereni na zvaničnim stranama {provereno} Pokrajinski zavod radi radnim danima od 8 do 16 časova. Zavod za zaštitu prirode Srbije na svojoj strani ne navodi radno vreme. Ako se niko ne javi, <a href="#van-radnog-vremena">pogledajte šta možete van radnog vremena</a>.</p>
<nav aria-label="Šta ste našli"><a href="#ptic">Ptić na zemlji</a><a href="#povredjena">Povređena ptica</a><a href="#macka">Mačka ili prozor</a><a href="#posebni">Čiopa, sova, roda</a><a href="#otrov">Otrov i krivolov</a><a href="#kontakti">Svi kontakti</a><a href="#zastita">Kako da ih čuvamo</a></nav>

<section id="ptic"><h2>Ptić na zemlji</h2>
<p>Od proleća do kraja leta mladi ptići izlaze iz gnezda pre nego što nauče da lete. Nekoliko dana skakuću po zemlji, a roditelji ih hrane. Često čekaju da se vi udaljite.</p>
<div class="cases">
<div><h3>Ima perje i skakuće</h3><p><b>Ostavite ga.</b> Sklonite pse i mačke, pa se udaljite i vi i deca. Ako je na putu ili ga vreba mačka, a vama ne preti saobraćaj, prenesite ga nekoliko metara, u žbun ili na granu, tako da ga roditelji i dalje čuju.</p></div>
<div><h3>Go je ili ima tek poneko pero</h3><p><b>Vratite ga u gnezdo</b> ako ga vidite i možete bezbedno da priđete. Ako je ptić hladan, prvo ga ugrejte u rukama. Ako je gnezdo palo ili ne možete do njega, okačite na isto drvo, u hlad, korpicu ili plastičnu posudu sa suvom travom. Na dnu probušite rupe da kiša oteče. Roditelji ga neće odbaciti zato što ste ga dodirnuli.</p></div>
<div><h3>Pomoć mu treba</h3><p>Ako krvari, krilo mu visi, ima muve ili ga je uhvatila mačka, ili ako se roditelji ne pojave ni posle dva sata posmatranja iz daljine, <b>pozovite zavod</b>.</p></div>
</div>
<p>Ne nosite zdravog ptića kući. Roditelji ga hrane i uče bolje nego što čovek može. Ako ste ga dodirnuli, operite ruke sapunom.</p></section>

<section id="povredjena"><h2>Povređena ptica</h2>
<p>Povređena je ako krvari, krilo joj visi, ne može da stoji, leži na boku ili sedi nakostrešena i ne beži od vas. Pomoć joj treba i kada deluje zdravo, ako ju je <a href="#macka">uhvatila mačka</a> ili je <a href="#prozor">udarila u prozor</a>.</p>
<ol class="steps">
<li><b>Prvo pazite na sebe.</b> Na put izađite tek kada je bezbedno. Ako je ptica na stubu ili blizu pokidane žice, ne prilazite. Zovite Elektrodistribuciju na <a href="tel:{k['eds']['telefon']}">{k['eds']['prikaz']}</a>, poziv je besplatan.</li>
<li><b>Pozovite zavod pre nego što je uhvatite</b>, ako nije u neposrednoj opasnosti. Recite tačno mesto i pošaljite fotografiju ako je traže.</li>
<li><b>Zaštitite ruke i lice.</b> Uzmite debele rukavice, najbolje kožne. Tanke ne štite od kandži. Orlovi, jastrebovi i sove ranjavaju kandžama, a čaplje i rode kljunom, pa lice držite dalje. Veliku pticu ne hvatajte sami bez uputstva.</li>
<li><b>Prebacite preko nje peškir ili jaknu</b>, pa je podignite sa krilima priljubljenim uz telo. Ne stežite grudi, jer ptica tako ne može da diše.</li>
<li><b>Stavite je u kartonsku kutiju</b> sa rupama za vazduh i novinama ili glatkom krpom na dnu, na primer starom majicom. Frotirski peškir nije dobar, jer se prsti zakače za petlje. Zatvorite kutiju. Mrak je smiruje.</li>
<li><b>Ostavite je na miru</b>, u tihoj i umereno toploj prostoriji, dalje od dece, ljubimaca, sunca i grejalice. Ne otvarajte kutiju da proverite kako je.</li>
<li><b>Zapišite gde ste je našli.</b> Oporavljena ptica treba da se vrati na isto mesto.</li>
<li><b>Operite ruke sapunom</b> pre nego što dodirnete lice ili hranu. I ptica koja deluje zdravo može da prenese bolest.</li>
</ol>
<div class="dont"><h3>Nemojte</h3><ul>
<li>Ne dajte joj hranu ni vodu dok vam stručnjak ne kaže. Nikad ne sipajte vodu u kljun. Hleb i mleko nisu hrana za ptice.</li>
<li>Ne dajte joj lekove za ljude i ne nameštajte krilo.</li>
<li>Ne zadržavajte je kod kuće duže nego što je potrebno da je neko preuzme. Zakon traži da se nalaz bolesne, povređene ili mrtve zaštićene životinje odmah prijavi ministarstvu ili zavodu.</li></ul></div>
<h3 id="macka">Mačka je uhvatila pticu</h3><p>Hitno je i kada ranu ne vidite. Bakterije iz mačjeg ugriza brzo izazivaju trovanje krvi. Ptici treba veterinar, po mogućstvu u roku od četiri sata.</p>
<h3 id="prozor">Udarila je u prozor</h3><p>Stavite je u zatvorenu kutiju na tiho mesto i pozovite zavod. Ptica može imati unutrašnju povredu i kada deluje dobro. Dok čekate savet, pustite je da miruje. Ako vam kažu da je pustite, otvorite kutiju napolju, danju, i sačekajte da sama izađe. Ne bacajte je u vazduh.</p>
<p>Ako se niko ne javi, neka miruje dva sata. Zatim danju otvorite kutiju napolju, daleko od stakla, ali samo ako je ptica budna, stoji uspravno i nema vidljivu povredu. Ako ne odleti, zatvorite kutiju i potražite veterinara.</p>
<h3 id="van-radnog-vremena">Veče, vikend ili praznik</h3>
<p><b>Krvari, teško diše ili ju je uhvatila mačka?</b> Ne čekajte jutro. Potražite dežurnu veterinarsku ambulantu koja radi noću.</p>
<p><b>Mirna je i ne krvari?</b> Može da prenoći u zatvorenoj kutiji, na toplom i tihom mestu, bez hrane i vode. Ujutru odmah zovite: radnim danom zavod, a vikendom i praznikom Palić, koji je otvoren svakog dana. Ne čekajte ponedeljak.</p>
<p>Noću ni ova mesta verovatno neće odgovoriti. <b>Pre polaska pitajte da li primaju divlje ptice</b>:</p>
<ul class="contacts">
{red(k['palic'], 'U prihvatilište dolaze povređene divlje životinje iz cele Srbije. Zoo vrt daje savet i telefonom.')}
{red(k['beozoo'], 'Zavod je 2019. upućivao građane i ovde. Proverite da li to i dalje važi.')}
{red(k['fvm'], 'Radi i vikendom. Na zvaničnoj strani ne piše da li prima divlje ptice.')}
<li><b>Najbliža veterinarska ambulanta</b><span>Pitajte za prvu pomoć dok se zavod ne javi. Noću na internetu tražite „veterinar 0–24“ i ime svog grada.</span></li></ul></section>

<section id="posebni"><h2>Četiri ptice koje najčešće zbune</h2>
<dl class="species">
<dt><a href="PS-0063.html">Crna čiopa</a></dt><dd>Tamna, sa dugim srpastim krilima i vrlo kratkim nogama. Kada je na zemlji, gotovo uvek joj treba pomoć. <b>Ne bacajte je u vazduh</b>, iako se taj savet i dalje čuje. Stavite je u kutiju i zovite zavod.</dd>
<dt><a href="PS-0210.html">Mlada utina</a></dt><dd>Paperjasta mala sova sa crnim licem. Mladi izlaze iz gnezda pre nego što polete i često padnu. Ako nije povređena, popnite je na višu granu istog drveta. Nosite rukavice. Roditelji je hrane noću.</dd>
<dt><a href="PS-0157.html">Bela roda zimi</a></dt><dd>Neke rode prezime u Srbiji i same nalaze hranu. Ne hvatajte rodu samo zato što nije otišla na jug. Javite Društvu gde ste je videli. Pomoć joj treba ako ne može da stoji ili leti.</dd>
<dt><a href="PS-0228.html">Vetruška</a></dt><dd>Mali soko koji se gnezdi i na zgradama. Mladunče bez vidljive povrede sklonite sa puta na zaklonjeno, povišeno mesto u blizini i pitajte zavod. Kandže su oštre.</dd>
</dl></section>

<section id="otrov"><h2>Otrov, krivolov i hvatanje ptica</h2>
<p>Posumnjajte na otrov ako je više mrtvih ptica na istom mestu, ako pored njih leži komad mesa, iznutrice ili uginula životinja, ili ako vidite prah ili granule jarke boje. Otrovana može biti i samo jedna ptica, naročito grabljivica sa zgrčenim kandžama.</p>
<div class="dont"><h3>Ništa ne dirajte</h3><p>Otrovi poput karbofurana opasni su i za ljude i u veoma maloj količini. Udaljite decu i pse. Ako je neko dirao mamac i oseća se loše, odmah zovite hitnu pomoć.</p><a class="hitno" href="tel:194">Hitna pomoć <b>194</b></a></div>
<ol class="steps">
<li><b>Pozovite policiju na <a href="tel:{k['policija']['telefon']}">{k['policija']['prikaz']}</a></b> i tražite da izađu na lice mesta. Ubijanje zaštićenih životinja je krivično delo.</li>
<li><b>Fotografišite iz daljine</b> ptice, mamac i okolinu. Zabeležite koordinate sa telefona, datum i vreme.</li>
<li><b>Ne sukobljavajte se</b> sa počiniocem. Registarsku tablicu i opis zapišite samo ako je bezbedno.</li>
<li><b>Prijavite i zavodu i Društvu za zaštitu i proučavanje ptica.</b> Društvo prati ovakve slučajeve i pomaže oko prijave. <a href="https://poslednjilet.rs/prijavite-slucaj/">Otvorite formular „Poslednji let“</a>.</li>
</ol>
<p><a href="prijava.html#otrov">Gotov tekst prijave i gde se šalje</a></p>
<p>Isto važi za pucanje van sezone, elektronske vabilice, mreže, lepak, klopke i prodaju divljih ptica. Istim formularom prijavite i ptice stradale od struje ili udara u žice.</p>
<ul class="contacts">{red(k['policija'])}{red(k['inspekcija'], 'Srbija van Vojvodine.')}{red(k['inspekcija_apv'])}{red(k['sume'], 'Za nezakonit lov. Ovo je opšti broj Uprave, tražite lovnu inspekciju.')}</ul>
<h3>Više mrtvih labudova, pataka ili galebova</h3><p>Uzrok može biti i ptičji grip. Ne dirajte ih i ne puštajte pse blizu. Javite Upravi za veterinu ili najbližoj veterinarskoj stanici i zavodu. Ako ste pticu morali da dodirnete, dobro operite ruke sapunom.</p>
<ul class="contacts">{red(k['veterina'])}</ul></section>

<section id="kontakti"><h2>Svi kontakti</h2>
<h3>Povređene i mrtve zaštićene ptice</h3>
<ul class="contacts">{red(k['pzzp'], 'Teritorija Vojvodine. Zavod prima dojave, po potrebi izlazi na teren i prevozi pticu do prihvatilišta na Paliću.')}{red(k['zzps_bg'], 'Srbija van Vojvodine.')}{red(k['zzps_nis'], 'Srbija van Vojvodine. Zavod ne objavljuje podelu po okruzima, pa zovite bližu kancelariju, a ako se ne jave, onu drugu.')}{red(k['palic'])}</ul>
<p>Za Kosovo i Metohiju nismo našli proveren broj službe koja preuzima povređene ptice. Tamo se prvo javite najbližem veterinaru.</p>
<h3>Savet, prsten na nozi, ugrožavanje ptica</h3>
<ul class="contacts">{red(k['dzpps_ns'])}{red(k['dzpps_bg'], 'Društvo navodi da je ovaj broj za članstvo, medije i volontere. Za pticu prvo zovite Novi Sad ili Niš.')}{red(k['dzpps_nis'])}</ul>
<p>Društvo je udruženje građana i nema bolnicu za ptice. Povređene ptice preuzimaju zavodi. Ako ptica ima <b>prsten</b>, zapišite ili fotografišite oznaku i <a href="https://pticesrbije.rs/pronasli-ste-pticu-sa-prstenom/">javite je Društvu</a>. Tako se saznaje kuda ptice putuju i koliko žive.</p></section>

<section id="zastita"><h2>Kako da ih čuvamo</h2>
<ul class="steps">
<li><b>Prozori.</b> Ptica u staklu vidi odraz drveta. Zalepite tačkice ili trake sa spoljne strane, gusto, na oko 5 cm. Jedna nalepnica na velikom oknu ne pomaže.</li>
<li><b>Mačke.</b> Držite ih u kući ili u ograđenom prostoru, naročito dok su ptići van gnezda.</li>
<li><b>Orezivanje.</b> Ne secite žbunje i drveće u kome se ptice gnezde dok se gnežđenje ne završi.</li>
<li><b>Gnezda.</b> Ne prilazite im. Od gnezda grabljivica i čaplji budite udaljeni najmanje 60 metara. Tačno mesto ne objavljujte na mrežama.</li>
<li><b>Otrov za glodare.</b> Sova koja pojede otrovanog miša i sama strada. Otrov nikad ne ostavljajte na otvorenom.</li>
<li><b>Hrana i voda.</b> Zimi stavite nesoljene semenke i menjajte vodu. Hleb samo puni stomak.</li>
</ul></section>

<section id="izvori-saveta"><h2>Odakle su saveti</h2>
<p>Kontakti su sa zvaničnih strana. Savete smo uporedili u više izvora. Za čiopu se razlikuju: predstavnik zavoda je 2019. u razgovoru za BBC preporučio da se zdrava ptica pusti sa travnate površine, uz mali izbačaj. Izabrali smo oprezniji savet specijalizovane organizacije Swift Conservation. Razlikuju se i za udar u prozor: RSPCA i Tufts preporučuju puštanje ako se ptica oporavi u roku od oko dva sata, a FLAP Canada tek kada je pregleda stručnjak. Zato prvo zovite zavod. Strana ne zamenjuje veterinara.</p>
<ul>
<li><a href="https://pzzp.rs/zbrinjavanje-strogo-zasticenih-i-zasticenih-divljih-zivotinja.html">Pokrajinski zavod · zbrinjavanje divljih životinja</a></li>
<li><a href="https://www.paragraf.rs/propisi/zakon_o_zastiti_prirode.html">Zakon o zaštiti prirode, član 93</a> i <a href="https://www.paragraf.rs/propisi/krivicni-zakonik-2019.html">Krivični zakonik, član 269</a></li>
<li>Društvo za zaštitu i proučavanje ptica Srbije · <a href="https://pticesrbije.rs/10-nacina-da-pomognete-pticama/">pomoć pticama</a>, <a href="https://pticesrbije.rs/kako-zastiti-gnezda-ptica/">zaštita gnezda</a>, <a href="https://poslednjilet.rs/trovanje-ptica/">trovanje</a></li>
<li><a href="https://n1info.rs/magazin/lifestyle/a595457-Pronasli-ste-mladunce-sove-Vratite-ga-na-drvo/">Mladunci utine</a> i <a href="https://www.021.rs/story/Zivot/Svet-zivotinja/263856/Drustvo-za-zastitu-ptica-apeluje-na-gradjane-Ne-hvatajte-bele-rode.html">bele rode zimi</a> · saopštenja Društva</li>
<li><a href="https://www.b92.net/lokal/subotica/drustvo/249942/zoo-vrt-palic-vec-dve-decenije-sigurno-utociste-za-povredjene-iscrpljene-i-napustene-divlje-zivotinje/vest">Prihvatilište na Paliću</a> · B92</li>
<li><a href="https://www.rspca.org.uk/adviceandwelfare/wildlife/birds/baby">RSPCA · ptići van gnezda</a>, <a href="https://www.nottinghamshirewildlife.org/injured-bird-advice">Wildlife Trusts · povređene ptice</a>, <a href="https://vet.tufts.edu/tufts-wildlife-clinic/found-wildlife/what-do-if-you-found-sick-or-injured-baby-bird">Tufts · veterinarski fakultet</a></li>
<li><a href="https://vet.tufts.edu/tufts-wildlife-clinic/resource-library/bird-strikes-and-windows">Tufts · udar u prozor</a>, <a href="https://www.rspca.org.uk/adviceandwelfare/wildlife/birds/injured">RSPCA · povređene ptice i pranje ruku</a>, <a href="https://www.flap.org/found-a-bird">FLAP Canada · ptice stradale od stakla</a></li>
<li><a href="https://vet.tufts.edu/tufts-wildlife-clinic/resource-library/all-about-nests">Tufts · zamensko gnezdo</a>, <a href="https://dwr.virginia.gov/wildlife/injured/birds/">Virginia DWR · hladan ptić</a>, <a href="https://bestfriends.org/pet-care-resources/how-help-injured-wild-bird">Best Friends · kutija bez frotira</a>, <a href="https://raptor.umn.edu/injured-bird/raptor-handling-tips">The Raptor Center · hvatanje grabljivica</a>, <a href="https://vet.tufts.edu/tufts-wildlife-clinic">Tufts · ptica preko noći</a></li>
<li><a href="https://swift-conservation.org/SwiftFirstAid.htm">Swift Conservation · prva pomoć čiopi</a> i <a href="https://www.021.rs/story/BBC/220472/Sove-zmije-i-divlje-zivotinje-u-Srbiji-Sta-raditi-kad-ih-nadjete-u-gradu.html">BBC na srpskom, 2019</a></li>
<li><a href="https://www.fws.gov/story/threats-birds-collisions-buildings-glass">U.S. Fish &amp; Wildlife Service · udari u staklo</a></li>
</ul></section></article>"""
