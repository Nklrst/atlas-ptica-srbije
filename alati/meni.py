"""Zajednički meni javnog sajta. Isti je na statičnim stranama, u bazi i na obe mape.

Svaka stavka odgovara na jedno pitanje posetioca. Prva strana u odeljku otvara se iz menija,
a ostale su u podmeniju, u drugom redu ispod zaglavlja i na telefonu u samom meniju.
"""
from putanje import PODACI
from znak import znak

SECTIONS = (
    ('Ptice', (('Ptice-Srbije.html', 'Baza ptica'), ('brojke.html', 'Ptice u brojkama'), ('domace.html', 'Domaće ptice'))),
    ('Mape', (('Globus.html', 'Globus'), ('Atlas.html', '2D mapa'), ('upiti.html', 'Upiti'))),
    ('Gde gledati ptice', (('mesta.html', 'Gde gledati ptice'),)),
    ('Učestvujte u istraživanju', (('ucestvujte.html', 'Izađite na teren'), ('sta-ne-znamo.html', 'Šta još ne znamo'))),
    ('O podacima', (('o-podacima.html', 'Kako nastaju podaci'), ('podaci.html', 'Metod i preuzimanje'), ('mcp.html', 'Pitajte svojim rečima'), ('o-sajtu.html', 'O sajtu'))),
)
# Kratak opis ispod naziva u podmeniju na računaru.
ABOUT = {
    'Ptice-Srbije.html': 'Pretraga, profili i poređenje vrsta',
    'brojke.html': 'Grafikoni po mesecima, godinama i ugroženosti',
    'domace.html': 'Kokoške, patke, guske i ćurke',
    'Globus.html': '3D prikaz, seobe i praćene ptice',
    'Atlas.html': 'Prijave u Srbiji, polje po polje',
    'upiti.html': 'Odgovori iz podataka, uz ocenu pouzdanosti',
    'ucestvujte.html': 'Gde i kada su potrebni posmatrači',
    'sta-ne-znamo.html': 'Slabo dokumentovane vrste i otvorena pitanja',
    'o-podacima.html': 'Ko beleži ptice i gde podaci greše',
    'podaci.html': 'Tabele, licence i citiranje',
    'mcp.html': 'Povežite atlas sa alatom koji već koristite',
    'o-sajtu.html': 'Čemu sajt služi',
}
HELP = 'pomoc.html'
# Strane iza dugmeta za pomoć. Povređena ptica i ugrožavanje ptica traže različite službe.
HELP_PAGES = ((HELP, 'Povređena ptica'), ('prijava.html', 'Prijavite ugrožavanje ptica'))
# Prekidač jezika ubacuje alati/prevod.mjs na ovo mesto.
LANGUAGE = '<!--jezik-->'
LOGO = znak()
# Postoji samo u javnom repozitorijumu, vidi alati/javni_repo.py.
SHORTER = (PODACI / 'IZOSTAVLJENO.md').exists()
NOTICE = ('<p class="meni-napomena" role="note">Ova kopija je napravljena bez podataka iz Crvene knjige (2018) i Kritičkog spiska (2015) i bez dela rekorda starosti. '
          'Zato brojevi i praznine mogu da se razlikuju od objavljenog sajta.</p>')
# Tema ide pre svih stilova i bez defer, da strana ne bljesne u pogrešnoj boji.
THEME = '<script src="tema.js"></script><link rel="stylesheet" href="tema.css">'
HEAD = THEME + '<link rel="stylesheet" href="meni.css"><script src="meni.js" defer></script>'
THEME_BUTTON = ('<button class="meni-tema" type="button" title="Svetla ili tamna tema">'
                '<svg class="mesec" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>'
                '<svg class="sunce" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5"/></svg>'
                '<span class="na-tamnu">Tamna tema</span><span class="na-svetlu">Svetla tema</span></button>')


def link(url, text, page, extra=''):
    current = ' aria-current="page"' if url == page else ''
    return f'<a href="{url}"{current}{extra}>{text}</a>'


def header(page):
    items = ''
    for i, (name, pages) in enumerate(SECTIONS):
        here = ' ovde' if page in dict(pages) or (name == 'Ptice' and page.startswith('PS-')) else ''
        more = ''.join(link(url, f'<b>{text}</b><small>{ABOUT[url]}</small>', page) for url, text in pages) if len(pages) > 1 else ''
        items += (f'<div class="meni-stavka{here}"><a class="meni-glavna" href="{pages[0][0]}">{name}</a>'
                  + (f'<button class="meni-strelica" type="button" aria-label="Podstrane · {name}" aria-expanded="false" aria-controls="meni-pod-{i}"></button>'
                     f'<div class="meni-pod" id="meni-pod-{i}">{more}</div>' if more else '') + '</div>')
    return (f'<div class="meni" role="banner"><div class="meni-red"><a class="meni-ime" href="index.html">{LOGO}<span>Atlas ptica Srbije</span></a>'
            '<button class="meni-dugme" type="button" aria-label="Meni" aria-expanded="false" aria-controls="meni"><i></i></button>'
            f'<div class="meni-lista" id="meni" role="navigation" aria-label="Glavni meni">{items}'
            + link(HELP, 'Povređena ptica?', page, ' class="meni-pomoc"') + THEME_BUTTON + LANGUAGE + '</div></div></div>'
            + (NOTICE if SHORTER and page not in ('Globus.html', 'Atlas.html') else ''))


def tabs(page):
    """Drugi red: strane istog odeljka."""
    for name, pages in (*SECTIONS, ('Pomoć pticama', HELP_PAGES)):
        if page in dict(pages) and len(pages) > 1:
            return (f'<div class="meni-strane" role="navigation" aria-label="{name}"><div>'
                    + ''.join(link(url, text, page) for url, text in pages) + '</div></div>')
    return ''


def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError('Očekivano tačno jedno mesto: ' + old[:60])
    return text.replace(old, new)


def maps(name, html):
    """Meni u javnoj kopiji mape. Prelaz Globus / 2D mapa obe mape već imaju među dugmadima."""
    html = replace(html, '</head>', HEAD + '</head>')
    old, new = ('<body class="loading">', '<body class="loading sa-menijem">') if name == 'Globus.html' else ('<body>', '<body class="sa-menijem">')
    return replace(html, old, new + header(name))
