"""Metadata i mapa sajta. Produkcijski domen bira se tek pri izradi sa BASE_URL."""
from html import escape, unescape
import json
import os
import re
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

SPECIAL = {
    'Globus.html': 'Istražite sezonske prijave, gnežđenje, regionalne razlike i putanje praćenih ptica na globusu.',
    'Atlas.html': 'Istražite gde su ptice beležene u Srbiji, uporedite vrste i pokrivenost terena na 2D mapi.',
}


# Izvor je web/portal/ptice.svg. ICO je za starije pregledače, a PNG za početni ekran telefona.
ICONS = ('<link rel="icon" href="favicon.ico" sizes="32x32">'
         '<link rel="icon" type="image/svg+xml" href="ptice.svg">'
         '<link rel="apple-touch-icon" href="apple-touch-icon.png">')


def origin(value):
    if not value:
        return ''
    url = urlsplit(value)
    if (url.scheme!='https' or not re.fullmatch(r'[A-Za-z0-9.-]+',url.netloc)
            or url.path not in ('','/') or url.query or url.fragment):
        raise ValueError('BASE_URL mora biti HTTPS adresa sajta bez dodatne putanje')
    return 'https://' + url.netloc.lower()


def authorship(author):
    """Ime iz potpisa „(c) Ime, some rights reserved (CC BY)“. Prazno kada autor nije naveden."""
    name = author.split(', some rights')[0].removeprefix('(c) ').strip()
    return '' if name == 'no rights reserved' else name


def image_data(pic, base):
    """Autor i licenca fotografije, da ih Google Slike prikažu uz nju."""
    obj = {'@type': 'ImageObject', 'contentUrl': f'{base}/{pic["putanja"]}',
           'license': pic['uslovi'], 'acquireLicensePage': pic['izvor']}
    if name := authorship(pic['autor']):
        obj['creditText'] = name
        # Kod CC0 autor se odrekao prava, pa se navodi samo ime.
        free = pic['licenca'].startswith('CC0')
        if not free:
            obj['copyrightNotice'] = name
        # Bez „(c)“ je potpis ustanove, na primer muzeja.
        if free or pic['autor'].startswith('(c) '):
            obj['creator'] = {'@type': 'Person', 'name': name}
    return obj


def finish(dst, rows, base=None, photos=None):
    base = origin(os.getenv('BASE_URL','') if base is None else base)
    birds = {b['id']:b for b in rows}
    tree = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for path in sorted(dst.glob('*.html')):
        html = path.read_text('utf8')
        tags = [ICONS]
        title = re.search(r'<title>(.*?)</title>',html).group(1)
        if path.name in SPECIAL:
            desc = SPECIAL[path.name]
            tags.extend([f'<meta name="description" content="{desc}">',
                         f'<meta property="og:description" content="{desc}">',
                         f'<meta property="og:title" content="{title}">',
                         '<meta property="og:type" content="website">'])
        picture = re.search(r'<meta property="og:image" content="([^"]+)">',html)
        image = picture[1] if picture else 'fotografije/PS-0215.jpg'
        if picture:
            html = html.replace(picture[0],'')
        if not (dst / unescape(image)).is_file():
            raise ValueError('Nedostaje slika za deljenje '+image)
        bird = birds.get(path.stem)
        images = []
        if bird:
            images = (photos or {}).get(bird['id'], [])
            obj = dict(name=bird['latin'], alternateName=bird['name'], taxonRank='species')
            kind = 'Taxon'
        elif path.name=='podaci.html':
            obj = dict(name='Atlas ptica Srbije · mesečne prijave', temporalCoverage='2000/2025',
                       description='Mesečne prijave dokumentovanih profila iz eBird-a preko GBIF-a za RS i XK.',
                       creator={'@type':'Organization','name':'Atlas ptica Srbije'},
                       isBasedOn='https://doi.org/10.15468/aomfnb')
            kind = 'Dataset'
        elif path.name=='index.html':
            # Kratko ime je ono koje Google ispisuje iznad rezultata.
            obj = dict(name='Atlas ptica Srbije')
            kind = 'WebSite'
        else:
            obj = dict(name=unescape(title))
            kind = 'WebPage'
        if base:
            # Cloudflare Pages preusmerava /ime.html na /ime.
            url = base + '/' + ('' if path.name=='index.html' else path.stem)
            ET.SubElement(ET.SubElement(tree, 'url'),'loc').text=url
            tags.extend([f'<link rel="canonical" href="{url}">',
                         f'<meta property="og:url" content="{url}">',
                         f'<meta property="og:image" content="{base}/{image}">',
                         '<meta name="twitter:card" content="summary_large_image">'])
            obj.update(url=url,image=[image_data(p, base) for p in images] or base+'/'+unescape(image))
            if kind=='Dataset':
                obj['distribution']={'@type':'DataDownload','encodingFormat':'text/csv','contentUrl':base+'/meseci.csv'}
        ld=json.dumps({'@context':'https://schema.org','@type':kind,**obj},ensure_ascii=False).replace('<',r'\u003c')
        tags.append(f'<script type="application/ld+json">{ld}</script>')
        # Spoljne lokalne skripte omogućavaju CSP bez izvršavanja umetnutog koda.
        if path.name in SPECIAL:
            def script(match):
                name=f'{path.stem}-{match.start()}.js'
                (dst/name).write_text(match[1],encoding='utf8',newline='\n')
                return f'<script src="{name}"></script>'
            html = re.sub(r'<script>(.*?)</script>',script,html,flags=re.S)
        path.write_text(html.replace('</head>','\n'+'\n'.join(tags)+'\n</head>',1),encoding='utf8',newline='\n')
    robots = 'User-agent: *\nAllow: /\n'
    if base:
        ET.ElementTree(tree).write(dst/'sitemap.xml',encoding='utf-8',xml_declaration=True)
        robots += f'Sitemap: {base}/sitemap.xml\n'
    (dst/'robots.txt').write_text(robots,encoding='utf8',newline='\n')
