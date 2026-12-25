"""Do koje godine idu prijave na sajtu i kada stižu nove. Jedino mesto za taj tekst.

eBird na GBIF šalje jednom godišnje, u jesen, i to završene godine. Kad stigne nov paket i podaci se
osveže, promeniti LAST i RELEASE, pa proći spisak u docs/IZDANJE.md, „Godišnje osvežavanje“.
Izrada staje ako se LAST ne slaže sa podacima (check).
"""
LAST = 2025                 # poslednja cela godina u podacima
RELEASE = 'oktobra 2026.'   # paket iz kog su podaci
WHY = 'o-podacima.html#godina'

EXPECTED = f'Prijave iz {LAST + 1}. očekujemo u jesen {LAST + 2}.'
NOTE = f'Godišnji podaci na mapama i u kalendaru idu do kraja {LAST}. {EXPECTED}'
LINK = f'<a href="{WHY}">Zašto?</a>'
NOTE_HTML = f'{NOTE} {LINK}'

RECENT_INTRO = f'Potvrđene prijave iz Srbije na iNaturalistu u poslednjih 12 meseci. One posle {LAST}. još nisu u godišnjim podacima za mape i kalendar.'
RECENT_NOTE = ('To su samo nalazi sa fotografijom ili zvukom koje su drugi potvrdili, pa malo prijava ne znači da je ptica retka. '
               'Ne brojimo prijave označene kao uginula ptica ili samo pero, trag ili jaje, ni one sa skrivenim mestom. '
               'Mesto je dato kao polje od oko 27 × 28 km. Podaci stižu pravo sa iNaturalista, koji pri tome vidi vašu IP adresu.')
RECENT_HIDDEN = 'Najnovije prijave ove vrste ne prikazujemo, da ptice ne bi bile uznemiravane. To ne znači da je niko nije video.'


def check(years):
    """Mesečni niz počinje januarom 2000."""
    if 1999 + len(years['total']) // 12 != LAST or not sum(years['total'][-12:]):
        raise ValueError('Podaci ne idu do kraja godine iz alati/period.py')


def section():
    """Odeljak na strani o-podacima.html."""
    rows = ''.join(f'<tr><th scope="row">{year}</th><td>{text}</td></tr>' for year, text in (
        (LAST, f'Na sajtu. Stigla je u paketu iz {RELEASE}'),
        (LAST + 1, f'Očekujemo je u jesen {LAST + 2}.'),
        (LAST + 2, f'Očekujemo je u jesen {LAST + 3}.')))
    return f"""<section id="godina" tabindex="-1"><h2>Zašto nema podataka za {LAST + 1}?</h2>
<p><b>Zato što ih eBird još nije objavio.</b> Svoje prijave šalje na GBIF <a href="https://support.ebird.org/en/support/solutions/articles/48000838205/">jednom godišnje</a>, u jesen, i to samo za završene godine.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Kada stižu podaci po godinama"><table class="src"><thead><tr><th scope="col">Godina posmatranja</th><th scope="col">Kada je na sajtu</th></tr></thead><tbody>{rows}</tbody></table></div>
<p>Raspored određuje eBird i može da ga promeni. Kad stigne nov paket, osvežavamo mape, kalendar, upite i tabele zajedno.</p>
<p><b>Zašto ne dodamo bar deo {LAST + 1}?</b> Nepotpuna godina bi izgledala kao da ptica ima manje, a samo podaci nisu stigli. Zato i prijave sa iNaturalista na velikim mapama i u kalendaru staju na kraju {LAST}, iako stižu svake nedelje. Na maloj mapi u profilu ptice noviji nalazi su plavi krugovi i ne sabiraju se sa ostalima.</p>
<p><b>Šta se viđa ovih dana?</b> Na profilu svake ptice pogledajte „Nedavno viđeno“, a za sve vrste zajedno <a href="ucestvujte.html#uzivo">Upravo stiglo iz Srbije</a>. Tu su najnovije prijave sa iNaturalista. Kod osetljivih vrsta piše da su skrivene radi zaštite.</p></section>"""
