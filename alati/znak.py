"""Znak sajta: vodomar (Alcedo atthis) od polja sa mape. Prazno polje je podatak koji nedostaje.

Zaglavlje koristi znak() neposredno. Posle izmene crteža `python alati/znak.py` ponovo pravi
ptice.svg, favicon.ico i apple-touch-icon.png u web/portal.
"""
from PIL import Image, ImageDraw
from putanje import ROOT

WEB = ROOT / 'web' / 'portal'
POZADINA = '#123c33'
ZLATNA = '#f4d895'
# k leđa i glava, o stomak, c belo na vratu i kljun, ? prazno polje. Tačka u glavi je oko.
PUN = ('.kkk.....',
       'kkkkk....',
       'kkk.kcccc',
       '.kcoc....',
       'kkkooo...',
       'kkkooo...',
       'kkk?o....',
       '.kko.....',
       '.kk......')
# Za male veličine: manje polja, bez razmaka i jače boje. Na 16 px svako polje ima tačno 2 px.
MALI = ('.kkk...',
        'kk.kccc',
        'kkcoo..',
        'kkooo..',
        'kkooo..',
        '.kko...',
        '.k.....')
BOJE = dict(k='#3f9f97', o='#e2954f', c='#f7f1e0')
BOJE_MALI = dict(k='#4fb3aa', o='#ee9d55', c='#f7f1e0')


def polja(crtez):
    return [(x, y, znak) for y, red in enumerate(crtez) for x, znak in enumerate(red) if znak != '.']


def znak(velicina=45):
    """Pun znak za tamnu podlogu: korak mreže 5, polje 4,2."""
    delovi = {}
    for x, y, vrsta in polja(PUN):
        if vrsta != '?':
            delovi[vrsta] = delovi.get(vrsta, '') + f'M{x * 5 + .6:g} {y * 5}h3a.6.6 0 0 1 .6.6v3a.6.6 0 0 1-.6.6h-3a.6.6 0 0 1-.6-.6v-3a.6.6 0 0 1 .6-.6z'
    prazno = next((x, y) for x, y, vrsta in polja(PUN) if vrsta == '?')
    return (f'<svg width="{velicina}" height="{velicina}" viewBox="0 0 45 45" aria-hidden="true">'
            + ''.join(f'<path fill="{BOJE[v]}" d="{d}"/>' for v, d in delovi.items())
            + f'<rect x="{prazno[0] * 5 + .4:g}" y="{prazno[1] * 5 + .4:g}" width="3.4" height="3.4" rx=".4" fill="none" '
              f'stroke="{ZLATNA}" stroke-width=".8"/></svg>')


def mali_svg():
    putanje = {}
    for y, red in enumerate(MALI):
        x = 0
        while x < len(red):
            kraj = x
            while kraj < len(red) and red[kraj] == red[x]:
                kraj += 1
            if red[x] != '.':
                putanje[red[x]] = putanje.get(red[x], '') + f'M{1 + 2 * x} {1 + 2 * y}h{2 * (kraj - x)}v2h-{2 * (kraj - x)}z'
            x = kraj
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><title>Atlas ptica Srbije: vodomar</title>'
            f'<rect width="16" height="16" rx="3" fill="{POZADINA}"/><g shape-rendering="crispEdges">'
            + ''.join(f'<path fill="{BOJE_MALI[v]}" d="{d}"/>' for v, d in putanje.items()) + '</g></svg>\n')


def mali_png(n):
    """Umnožak od 16 px, pa su ivice polja oštre. Uglovi su zaobljeni i providni."""
    k = n // 16
    maska = Image.new('L', (n * 8, n * 8))
    ImageDraw.Draw(maska).rounded_rectangle((0, 0, n * 8 - 1, n * 8 - 1), n * 1.5, fill=255)
    slika = Image.new('RGBA', (n, n), POZADINA)
    olovka = ImageDraw.Draw(slika)
    for x, y, v in polja(MALI):
        a, b = (1 + 2 * x) * k, (1 + 2 * y) * k
        olovka.rectangle((a, b, a + 2 * k - 1, b + 2 * k - 1), fill=BOJE_MALI[v])
    slika.putalpha(maska.resize((n, n), Image.LANCZOS))
    return slika


def ikonica(n):
    """Pun znak na kvadratu bez zaobljenja: početni ekran telefona i profil na iNaturalist-u."""
    s = 4
    slika = Image.new('RGB', (n * s, n * s), POZADINA)
    olovka = ImageDraw.Draw(slika)
    e = n * s * .74 / 44.2
    od = (n * s - 44.2 * e) / 2
    for x, y, v in polja(PUN):
        a, b = od + x * 5 * e, od + y * 5 * e
        mesto = (a, b, a + 4.2 * e, b + 4.2 * e)
        if v == '?':
            olovka.rounded_rectangle(mesto, .6 * e, outline=ZLATNA, width=round(.8 * e))
        else:
            olovka.rounded_rectangle(mesto, .6 * e, fill=BOJE[v])
    return slika.resize((n, n), Image.LANCZOS)


if __name__ == '__main__':
    (WEB / 'ptice.svg').write_text(mali_svg(), encoding='utf8', newline='\n')
    slike = [mali_png(n) for n in (48, 32, 16)]
    slike[0].save(WEB / 'favicon.ico', sizes=[s.size for s in slike], append_images=slike[1:])
    ikonica(180).save(WEB / 'apple-touch-icon.png')
