"""Strana „Pišite nam“: email adresa sa vezom i dugmetom za kopiranje.

Naslov mejla popunjava web/portal/kontakt.js prema odeljku u adresi (#greska, #podaci)
i strani sa koje je posetilac došao.
"""
from html import escape
import re

# Jedino mesto za javnu adresu. Ne upisivati ličnu adresu vlasnika.
ADRESA = 'atlaspticasrbije@gmail.com'


def sadrzaj():
    if not re.fullmatch(r'[\w.+-]+@[\w-]+(\.[\w-]+)+', ADRESA, re.ASCII):
        raise ValueError('Upišite javnu email adresu u alati/kontakt.py (ADRESA)')
    adresa = escape(ADRESA)
    return f"""<article class="reading contact"><small>Kontakt</small>
<h1>Pišite nam</h1>
<p>Našli ste grešku, imate podatke koje biste podelili ili fotografiju bolju od naše? Pišite na:</p>
<p class="mail"><a id="adresa" href="mailto:{adresa}">{adresa}</a></p>
<p><button class="cta" id="kopiraj" type="button" aria-live="polite" hidden>Kopiraj adresu</button></p>
<p class="note">Možete da pišete na srpskom ili engleskom. Za grešku navedite naziv ptice ili adresu strane, šta piše i gde ste našli tačan podatak. Za zbirku podataka navedite vrste, godine i područje. Ne šaljite tačno mesto gnezda ugrožene vrste.</p>
<p class="note">Fotografiju objavljujemo samo uz ime autora i licencu CC0, CC BY ili CC BY-SA, pa u poruci napišite koju birate. Bez toga je ne objavljujemo.</p>
<p class="note">Atlas ptica Srbije je nezavisan projekat i ne pripada nijednoj ustanovi ni udruženju. Odgovor može da potraje. Vašu adresu koristimo samo da vam odgovorimo i ne objavljujemo je.</p>
<aside class="dont"><h2>Povređena ptica, trovanje ili krivolov?</h2><p>Ne pišite ovde, jer poruku možda nećemo videti na vreme. <a href="pomoc.html">Pogledajte koga da pozovete</a>. Za seču stabala sa gnezdima, uznemiravanje ptica ili uništavanje staništa <a href="prijava.html">prijavu šaljete pravo inspekciji</a>.</p></aside>
<section id="nalazi"><h2>Videli ste pticu?</h2>
<p>Pojedinačna viđenja ne šaljite nama. Upišite ih na <a href="https://ebird.org/">eBird</a> ili <a href="https://www.inaturalist.org/">iNaturalist</a>. Tamo ostaju trajno sačuvana, a sa pravom licencom stižu i do ovog sajta. <a href="ucestvujte.html">Učestvujte u istraživanju</a></p>
<p>Mesto i vreme prijave tamo vide svi. <a href="ucestvujte.html#javno">Pročitajte pre nego što pošaljete</a>.</p></section></article>
<script src="kontakt.js" defer></script>"""
