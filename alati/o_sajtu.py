"""Strana o-sajtu.html: pet stvari koje sajt radi sa podacima, misija i ograničenja.

Svaka stavka vodi na mesto gde se to vidi, a brojevi stižu iz izrade.
Ne navoditi partnere, podršku, neprofitni status ni imena.
"""


def body(count, numbers):
    """`numbers`: prijave, vrste, retko, bez_mape i ispravke, već oblikovani za prikaz."""
    work = (
        ('Okupljamo podatke',
         'Sajt ne prima prijave. Objedinjujemo ono što su posmatrači već upisali na eBird i iNaturalist i ono što piše u stručnoj literaturi. Uz podatke navodimo izvor i period.',
         numbers['prijave'], 'eBird prijava u kalendaru', 'o-podacima.html#izvori', 'Odakle su podaci'),
        ('Tražimo obrasce',
         'Prijave poređane po mesecima, godinama i krajevima pokazuju kada se i gde koja vrsta beleži i kako se to menja sa seobom.',
         numbers['vrste'], 'profila sa prijavama po mesecima', 'brojke.html', 'Ptice u brojkama'),
        ('Pokazujemo gde treba još istraživati',
         'Za svaki deo mape i svaki mesec vidi se koliko ima prijava. Tamo gde ih je malo, i jedan izlazak donosi nešto novo.',
         numbers['retko'], 'kombinacija polja i meseca ima manje od deset prijava', 'ucestvujte.html#izlet', 'Gde su potrebni posmatrači'),
        ('Beležimo šta nedostaje',
         'Nekim vrstama nedostaje procena brojnosti, nekima mapa gnežđenja, a neke imaju vrlo malo prijava. Prazno mesto označimo i napišemo zašto je prazno.',
         numbers['bez_mape'], 'redovnih gnezdarica nema mapu gnežđenja, samo kratak opis', 'sta-ne-znamo.html?spisak=oblasti#praznine', 'Koje su to vrste'),
        ('Otkrivamo greške i objavljujemo ih',
         'Poredimo izvore i proveravamo zbirove. Greške koje nađemo ispravljamo, bilo da su naše ili su došle iz izvora. Ono što ne možemo da ispravimo, opišemo.',
         numbers['ispravke'], 'ispravki sa objašnjenjem šta je bilo pogrešno', 'o-podacima.html#ispravke', 'Šta smo ispravili'))
    items = ''.join(
        f'<li><div><h3>{title}</h3><p>{text}</p></div><div class="proof"><b>{number}</b><span>{label}</span><a href="{url}">{more} →</a></div></li>'
        for title, text, number, label, url, more in work)
    return f"""<article class="know"><div class="lead"><small>O sajtu</small>
<h1>Šta podaci otkrivaju o pticama Srbije</h1>
<p>Atlas ptica Srbije okuplja podatke o pticama, traži obrasce u njima i pokazuje gde podaci nedostaju ili greše. Ovo je nezavisan projekat i ne pripada nijednoj ustanovi ni udruženju.</p></div>

<section id="rad"><h2>Šta radimo sa podacima</h2>
<ol class="work">{items}</ol></section>

<section id="misija"><h2>Zašto to radimo</h2>
<p>Želimo da pomognemo da se ptice Srbije bolje upoznaju, prouče i zaštite, zajedno sa staništima i prirodom od kojih zavise.</p>
<p>Sajt je za istraživače, za ljubitelje prirode i za svakoga ko se zapitao koja mu to ptica peva pod prozorom. <a href="Ptice-Srbije.html">Baza</a> ima {count} dokumentovanih profila, a podatke možete i da <a href="podaci.html">preuzmete</a>.</p></section>

<section id="granice"><h2>Šta treba imati na umu</h2>
<ul class="rules"><li>Prazno mesto na mapi ne znači da tamo nema ptica. Možda niko nije gledao ili podatak nije objavljen.</li>
<li>Broj prijava nije broj ptica. Zavisi i od toga koliko ljudi gleda.</li>
<li>Sajt nije zvaničan popis ptica i ne zamenjuje stručnu procenu na terenu.</li>
<li>Baza nije potpuna. Neki podaci postoje samo u knjigama, beležnicama ili zatvorenim bazama.</li>
<li>Mesta gnezda osetljivih vrsta ne objavljujemo.</li>
<li>Posete brojimo bez kolačića, preko usluge <a href="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics</a>.</li>
<li>Sajt je rađen uz pomoć savremenih digitalnih alata. Ako vas zanima kako su podaci prikupljeni i tekstovi pripremljeni, <a href="kontakt.html">pišite nam</a>.</li></ul></section>

<section id="ukljucite-se"><h2>Kako da se uključite</h2>
<p>Upišite svoja viđenja na eBird ili iNaturalist, posebno iz krajeva i meseci sa malo prijava. Ako ste našli grešku ili imate podatke, <a href="kontakt.html">pišite nam</a>.</p>
<p><a class="cta" href="ucestvujte.html">Učestvujte u istraživanju</a></p></section></article>"""
