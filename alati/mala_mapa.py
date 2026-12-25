"""Pregledna mapa pored grafikona „Prijave po mesecima“ na strani vrste: iste eBird prijave, po poljima.

Razredi su isti kao na 2D mapi (CLASSES u kartica.js). Boja je zelena sa grafikona, a na 2D mapi narandžasta. Izbor meseca je u web/portal/mala-mapa.js.
"""
from html import escape

from shapely.geometry import shape
from shapely.ops import unary_union

import doprinesi
import period
from znanje import oblik

CLASSES = ((1, '1'), (2, '2–4'), (5, '5–19'), (20, '20–99'), (100, '100+'))
WIDTH, HEIGHT = doprinesi.K / 3, 25


def num(n):
    return f'{n:,}'.replace(',', '.')


def line(points):
    return 'M' + 'L'.join(f'{(x - 18.6) * doprinesi.K:.1f} {(46.3 - y) * 100:.1f}' for x, y in points)


def ground(geo):
    """Granica i reke, isti za sve vrste."""
    of = lambda kind: [shape(a['geometry']) for a in geo['areas'] if a['properties']['tip'] == kind]
    border = of('okvir')[0]
    outline = line(border.simplify(.01).exterior.coords) + 'Z'
    water = unary_union(of('reka')).intersection(border).simplify(.02)
    rivers = ''.join(line(r.coords) for r in getattr(water, 'geoms', [water]) if r.geom_type == 'LineString')
    return outline, rivers


def level(n):
    return sum(n >= least for least, _ in CLASSES)


def by_month(pid, cell, total, counts):
    """Razred prijava za svaki mesec, 12 cifara. Nula znači da tog meseca odatle nema prijava."""
    found = [counts.get((cell, m), {}).get(pid, 0) for m in range(12)]
    if sum(found) != total:
        raise ValueError(f'Meseci i sezone se ne slažu {pid} {cell}')
    return ''.join(str(level(n)) for n in found)


def build(pid, seasons, unknown, base, months, recent):
    """Mapa, legenda i veza ka velikoj mapi. Bez prijava nema ni mape, da prazna Srbija ne liči na dokaz odsustva.

    recent je broj vrste na iNaturalistu, 0 kad nove nalaze skrivamo i None kad vrste tamo nema. Plave krugove
    crta web/portal/uzivo.js iz istog odgovora kao „Nedavno viđeno“.
    """
    cells = {}
    for season in seasons:
        for cell, taxa in season.items():
            if n := sum(k for _, k in taxa):
                cells[cell] = cells.get(cell, 0) + n
    if not cells:
        return None
    hush = pid in unknown['quiet']
    outline, rivers = base
    fields = ''
    for cell, n in sorted(cells.items()):
        x, y = map(int, cell.split('-'))
        # Za vrste čija mesta ne otkrivamo mesec po polju ne ide na stranu.
        split = '' if hush else f' data-m="{by_month(pid, cell, n, unknown["counts"])}"'
        fields += (f'<rect class="r{level(n)}" x="{(x / 3 - 18.6) * doprinesi.K:.1f}" y="{(46.3 - (y + 1) / 4) * 100:.1f}" '
                   f'width="{WIDTH:.1f}" height="{HEIGHT}"{split}/>')
    total = sum(cells.values())
    size = f'{num(total)} {oblik(total, "prijava", "prijave", "prijava")} u {len(cells)} {oblik(len(cells), "polju", "polja", "polja")}'
    target = f'Atlas.html#{pid}?izvor=ebird'
    drawing = (f'<a class="mala-mapa" href="{target}"><svg viewBox="12 8 308 443" role="img" aria-label="Mapa Srbije: {size}">'
               f'<clipPath id="srbija"><path d="{outline}"/></clipPath>'
               f'<path class="zemlja" d="{outline}"/><g clip-path="url(#srbija)">{fields}</g>'
               f'<path class="reke" d="{rivers}"/><path class="granica" d="{outline}"/></svg></a>')
    keys = ''.join(f'<li><i class="r{i}"></i>{escape(text)}</li>' for i, (_, text) in enumerate(CLASSES, 1))
    fresh = ''
    if recent:
        fresh = f'<div class="note sveze" data-posle="{period.LAST}" translate="no"></div>'
    elif recent == 0:
        fresh = f'<p class="note">Radi zaštite ptice ne prikazujemo mesta po mesecima ni nove nalaze posle {period.LAST}.</p>'
    title = f'<p class="mapa-naslov"><b>Svi meseci</b> <span>{size}</span></p>'
    pick = guide = scale = ''
    # Udeo i broj su dve mere, pa to piše čim grafikon stoji pored mape.
    measures = ('<p class="note"><b>Visina stupca</b> je udeo među prijavama svih ptica, a <b>nijansa polja</b> '
                'broj prijava ove ptice.</p>') if months else ''
    if months and not hush:
        pick = f' data-prijave="{",".join(map(str, months))}"'
        guide = '<p class="uputstvo">Izaberite mesec i mapa pokazuje samo njegove prijave.</p>'
        title += '<button type="button" class="svi-meseci">Svi meseci</button>'
        scale = ', ista skala za svaki mesec'
    text = (f'<div class="mapa-opis"><p class="note" id="razredi">Broj prijava u polju{scale}</p>'
            f'<ul class="razredi" aria-labelledby="razredi">{keys}</ul>{measures}'
            '<p class="note">Broj prijava nije broj ptica. Prazno polje ne znači da ptice nema.</p>'
            f'{fresh}<p><a href="{target}">2D mapa sa slojevima →</a> <a href="{target.replace("Atlas", "Globus")}">Globus →</a></p>'
            '<p class="note">Tamo broj prijava ide od žute do crvene, a zelena pokazuje udeo među pticama.</p></div>')
    return dict(pick=pick, guide=guide, map=f'<div class="mapa-okvir">{title}{drawing}</div>', text=text)
