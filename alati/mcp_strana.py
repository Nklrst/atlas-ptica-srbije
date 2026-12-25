"""Strana mcp.html: kako se atlas povezuje sa bilo kojim AI alatom koji podržava MCP, i šta server beleži. Server: cloudflare/mcp.

Strana ne favorizuje nijedan alat. Uslovi u TOOLS su iz zvaničnih uputstava i menjaju se: kad ih proverite, promenite i CHECKED.
"""
from doprinesi import link
import period

ADDRESS = 'https://mcp.atlasptica.org/mcp'
LISTING = 'https://claude.ai/directory/bird-atlas-of-serbia'
CHECKED = '24. 12. 2026'
CODE = '<code translate="no" style="overflow-wrap:anywhere">{}</code>'
TOOLS = (
    ('ChatGPT', 'U pregledaču otvorite Plugins, pa plus i Add custom MCP server. Uputstvo potvrđuje planove Business, Enterprise i Edu, uz dozvolu administratora. Za lične naloge ne kaže jasno.',
     'https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt'),
    ('Claude', link(LISTING, 'Otvorite atlas u Claude direktorijumu') + ' i povežite ga bez kopiranja adrese. Na planovima Team i Enterprise prvo ga dodaje vlasnik naloga. '
     'Ručno: u podešavanjima otvorite Connectors, pa Add custom connector. Na besplatnom planu tako možete da dodate najviše jedan konektor.',
     'https://claude.com/docs/connectors/custom/add-unlisted.md'),
    ('Gemini', 'U podešavanjima veb aplikacije otvorite Connected Apps, pa Add a custom app. Za sada radi samo u SAD, na engleskom i uz lični nalog.',
     'https://support.google.com/gemini/answer/17209137?hl=en'),
    ('Grok', 'Na strani grok.com/connectors izaberite New Connector, pa Custom. Dostupno je svim korisnicima. Na planovima Business i Enterprise konektor prvo dodaje administrator.',
     'https://docs.x.ai/grok/connectors'),
    ('Mistral', 'Na strani Connectors izaberite Add Connector, pa Custom MCP Connector. Radi i na besplatnom planu.',
     'https://docs.mistral.ai/vibe/work/connectors/mcp-connectors'),
    ('VS Code', 'Uz GitHub Copilot, pokrenite komandu MCP: Add Server i izaberite HTTP.',
     'https://code.visualstudio.com/docs/agent-customization/mcp-servers'),
)


def body():
    tools = ''.join(f'<li><b translate="no">{name}</b><p style="margin:0">{text}</p>{link(url, "Zvanično uputstvo")}</li>' for name, text, url in TOOLS)
    return f"""<article class="know"><div class="lead"><h1>Pitajte atlas svojim rečima</h1>
<p>Povežite atlas sa AI alatom koji već koristite i pitajte ga o pticama Srbije. Radi sa svakim alatom ili agentom koji podržava udaljeni MCP server. Odgovor se računa iz istih podataka kao na strani <a href="upiti.html">Upiti</a>. Atlas je besplatan i ne traži nalog, ali neki alati traže plaćen plan.</p></div>

<section id="povezivanje"><h2>Kako da ga povežete</h2>
<ol class="rules"><li>U svom alatu otvorite podešavanja za konektore ili MCP servere.</li>
<li>Dodajte novi udaljeni server i upišite adresu {CODE.format(ADDRESS)}</li>
<li>Ako alat pita, vrsta veze je HTTP (Streamable HTTP), a prijava nije potrebna.</li></ol>
<h3>Gde je to u poznatijim alatima</h3>
<ul class="rules">{tools}</ul>
<p class="note">Uslovi alata su iz zvaničnih uputstava, provereno {CHECKED}. Mogu da se promene. Alati su poređani po abecedi i ovo nije preporuka.</p></section>

<section id="pitanja"><h2>Šta možete da pitate</h2>
<ul class="rules"><li>„Koje ptice su zimi zabeležene oko Zrenjanina i koliko je to pouzdano?“</li>
<li>„Gde bi vodomar trebalo da bude, a niko ga nije upisao?“</li>
<li>„U kojim krajevima su leti zabeleženi i vodomar i pčelarica?“</li>
<li>„Po kojim pticama se u maju razlikuju Novi Sad i Beograd?“</li></ul></section>

<section id="granice"><h2>Šta treba proveriti u odgovoru</h2>
<ul class="rules"><li><b>AI može da pogreši ili da skrati odgovor.</b> Uz svaki naš odgovor idu pouzdanost, ograničenja, izvor i veza ka istom upitu na sajtu. Za istraživanje proverite broj na toj vezi.</li>
<li><b>„Nema prijava“ ne znači „nema ptice“.</b> Polje je veliko oko 27 × 28 km, a podaci su zbir za 2000–{period.LAST}. {period.EXPECTED} {link(period.WHY, 'Zašto?')}</li>
<li><b>Prijave sa iNaturalista nisu uključene.</b> Zato na sajtu nekad piše da je vrsta zabeležena tamo gde AI kaže da nedostaje.</li></ul>
<div class="aha warn"><h3>Skriveno radi zaštite</h3><p>Za grabljivice, sove, crnu rodu, ugrožene gnezdarice i vrste koje skriva eBird server nema nijedan broj, pa ne može da ih otkrije ni drugačije postavljeno pitanje. To ne znači da ih nema. {link('podaci.html#osetljive', 'Ko šta skriva')}</p></div></section>

<section id="ne-radi"><h2>Ako ne radi</h2>
<ul class="rules"><li><b>Alat ne može da se poveže.</b> Proverite da adresa počinje sa https:// i završava se sa /mcp. Ako traži prijavu, izaberite vezu bez prijave.</li>
<li><b>Ne nalazi vrstu ili mesto.</b> Probajte naučni naziv ptice ili ime većeg mesta u blizini.</li>
<li><b>AI odgovara bez podataka iz atlasa.</b> Proverite da je atlas uključen u tom razgovoru i zatražite da ga koristi.</li></ul>
<p>Ako ni to ne pomogne, <a href="kontakt.html">pišite nam</a> i navedite alat i pitanje. Tako možete da prijavite i bezbednosni propust.</p></section>

<section id="privatnost"><h2>Privatnost</h2>
<ul class="rules"><li>Server dobija samo ono što mu AI pošalje: naziv vrste, mesto ili koordinate i period. Ceo razgovor ne vidi.</li>
<li>Pitanja ne čuvamo, ne beležimo i ne delimo. Nema naloga ni kolačića.</li>
<li>Server radi kod kompanije Cloudflare, koja obrađuje tehničke podatke o vezi, kao što je IP adresa, prema {link('https://www.cloudflare.com/privacypolicy/', 'svojim pravilima')}. Mi vidimo samo zbirnu statistiku zahteva.</li>
<li>Za razgovor sa AI alatom važe pravila tog alata.</li></ul>
<p>Pitanje ili primedba? <a href="kontakt.html">Pišite nam</a>.</p></section>

<section id="izvori"><h2>Izvori</h2>
<p>eBird preko GBIF-a, {link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Engleski nazivi su iz BIRDBASE-a, a mesta iz GeoNames-a, oba CC BY 4.0. {link('podaci.html#citiranje', 'Kako da navedete izvor')}</p></section></article>"""
