"""Zajednički meni javnog sajta. Isti je na statičnim stranama, u bazi i na obe mape.

Svaka stavka odgovara na jedno pitanje posetioca. Prva strana u odeljku otvara se iz menija,
a ostale su u drugom redu ispod zaglavlja i na telefonu u samom meniju.
"""
from putanje import PODACI
from znak import znak

SECTIONS = (
    ('Ptice', (('Ptice-Srbije.html', 'Baza ptica'), ('brojke.html', 'Ptice u brojkama'))),
    ('Globus', (('Globus.html', 'Globus'), ('Atlas.html', '2D mapa'))),
    ('Gde gledati ptice', (('mesta.html', 'Gde gledati ptice'),)),
    ('Učestvujte u istraživanju', (('ucestvujte.html', 'Izađite na teren'), ('sta-ne-znamo.html', 'Šta još ne znamo'))),
    ('O podacima', (('o-podacima.html', 'Kako nastaju podaci'), ('podaci.html', 'Metod i preuzimanje'), ('o-sajtu.html', 'O sajtu'))),
)
HELP = 'pomoc.html'
# Prekidač jezika ubacuje alati/prevod.mjs na ovo mesto.
LANGUAGE = '<!--jezik-->'
LOGO = znak()
# Postoji samo u javnom repozitorijumu, vidi alati/javni_repo.py.
SHORTER = (PODACI / 'IZOSTAVLJENO.md').exists()
NOTICE = ('<p class="meni-napomena" role="note">Ova kopija je napravljena bez podataka iz Crvene knjige (2018) i Kritičkog spiska (2015). '
          'Zato brojevi i praznine mogu da se razlikuju od objavljenog sajta.</p>')
HEAD = '<link rel="stylesheet" href="meni.css"><script src="meni.js" defer></script>'


def link(url, text, page, extra=''):
    current = ' aria-current="page"' if url == page else ''
    return f'<a href="{url}"{current}{extra}>{text}</a>'


def header(page):
    items = ''
    for name, pages in SECTIONS:
        here = ' ovde' if page in dict(pages) or (name == 'Ptice' and page.startswith('PS-')) else ''
        more = ''.join(link(url, text, page) for url, text in pages) if len(pages) > 1 else ''
        items += (f'<div class="meni-stavka{here}"><a class="meni-glavna" href="{pages[0][0]}">{name}</a>'
                  + (f'<div class="meni-pod">{more}</div>' if more else '') + '</div>')
    return (f'<div class="meni" role="banner"><div class="meni-red"><a class="meni-ime" href="index.html">{LOGO}<span>Atlas ptica Srbije</span></a>'
            '<button class="meni-dugme" type="button" aria-label="Meni" aria-expanded="false" aria-controls="meni"><i></i></button>'
            f'<div class="meni-lista" id="meni" role="navigation" aria-label="Glavni meni">{items}'
            + link(HELP, 'Povređena ptica?', page, ' class="meni-pomoc"') + LANGUAGE + '</div></div></div>'
            + (NOTICE if SHORTER and page not in ('Globus.html', 'Atlas.html') else ''))


def tabs(page):
    """Drugi red: strane istog odeljka."""
    for name, pages in SECTIONS:
        if page in dict(pages) and len(pages) > 1:
            return (f'<div class="meni-strane" role="navigation" aria-label="{name}"><div>'
                    + ''.join(link(url, text, page) for url, text in pages) + '</div></div>')
    return ''


def replace(text, old, new):
    if text.count(old) != 1:
        raise ValueError('Očekivano tačno jedno mesto: ' + old[:60])
    return text.replace(old, new)


def maps(name, html):
    """Meni i prekidač Globus / 2D mapa u javnoj kopiji mape. Lokalna verzija ostaje bez njih."""
    html = replace(html, '</head>', HEAD + '</head>')
    if name == 'Globus.html':
        html = replace(html, '<body class="loading">', '<body class="loading sa-menijem">' + header(name))
        return replace(html, '<a class="home" href="Ptice-Srbije.html">← Baza ptica</a>',
                       '<span class="home prekidac"><b>Globus</b><a id="brza" href="Atlas.html">2D mapa</a></span>')
    html = replace(html, '<body>', '<body class="sa-menijem">' + header(name))
    start, end = html.index('<a class="brand"'), html.index('<div class="spacer">')
    html = html[:start] + '<span class="prekidac"><a id="globe" href="Globus.html">Globus</a><b>2D mapa</b></span>' + html[end:]
    return replace(html, '<a id="globe" class="crumb" href="Globus.html" style="display:inline">3D globus</a>', '')
