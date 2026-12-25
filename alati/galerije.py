"""Lokalna izrada više slika po profilu. Redosled iz ručnog vizuelnog pregleda."""
import csv
import hashlib
from html import unescape
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps

from putanje import IZLAZ, PODACI, RAD

EXTRA = IZLAZ/'fotografije/galerija'
CHOICE = PODACI/'prava/izbor.csv'
MANIFEST = PODACI/'prava/galerije.json'
# Zemlja i datum nalaza sa iNaturalista. Napomena upozorava kad ptica ne izgleda kao odrasla ptica u Srbiji.
# Za nalaze sa naših prostora „polozaj“ kaže da li iNaturalist skriva tačno mesto (polje obscured).
TAKEN = PODACI/'prava/snimljeno.csv'
# Kolona „izgled“: šta se na slici vidi. Prazno znači da se ne razaznaje ili da nije pregledano.
LOOKS = {'', 'mužjak', 'ženka', 'ženka ili mlada ptica', 'mužjak i ženka', 'ženka sa mladima',
         'mlada ptica', 'mlade ptice', 'odrasla i mlada ptica', 'odrasle ptice sa mladima',
         'letnji izgled', 'zimski izgled', 'mužjak, letnji izgled'}
CACHE = RAD/'izbor'
MNHN = 'MNHN-ZO-2012-171_Numenius_tenuirostris_Vieillot,_1817_Holotype_2.jpg'
MNHN_SHA = '7547cc9a08ccf45c1a479c81292702e64bcc41f77e638a5e5d19c163bfc0aca3'
LICENSES = {'CC BY 4.0':'licenses/by/4.0/', 'CC0 1.0':'publicdomain/zero/1.0/',
            'CC BY-SA 4.0':'licenses/by-sa/4.0/'}


HERE = ('Srbija','Kosovo i Metohija')
# Kolona „skriveno“ u izbor.csv kaže šta iz Srbije postoji, a ne prikazujemo ga zbog mesta ptice.
HIDDEN = {'foto':'Postoje i {}fotografije iz Srbije. Skrivene su radi zaštite, jer bi otkrile mesto ptice.',
          'zvuk':'Postoje i snimci iz Srbije. Skriveni su radi zaštite, jer bi otkrili mesto ptice.'}


def require(ok, detail):
    if not ok:
        raise ValueError(detail)


def digest(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()


def validate(photo, pid, name):
    fid = photo['foto']
    require(photo['id']==pid and photo['takson']==name, pid)
    require(photo['autor'].strip() and photo['uslovi']=='https://creativecommons.org/'+LICENSES[photo['licenca']],fid)
    if fid=='mnhn2':
        require(pid=='PS-0090' and photo['licenca']=='CC BY-SA 4.0' and
                photo['izvor']=='https://commons.wikimedia.org/wiki/File:'+MNHN and
                photo['url']=='https://upload.wikimedia.org/wikipedia/commons/b/b7/'+MNHN.replace(',','%2C')
                and photo['sha256_izvora']==MNHN_SHA, fid)
    else:
        require(fid.isdigit() and photo['ocena']=='research' and
                photo['licenca'] in ('CC BY 4.0','CC0 1.0') and
                photo['izvor']=='https://www.inaturalist.org/photos/'+fid and
                re.fullmatch(r'https://www.inaturalist.org/observations/\d+',photo['nalaz']) and
                re.fullmatch(r'https://inaturalist-open-data\.s3\.amazonaws\.com/photos/'+fid+r'/large\.(?:jpg|jpeg|JPG)',photo['url']),fid)
    require(photo['putanja']=='fotografije/galerija/'+fid+'.webp',fid)


def read_csv(path):
    with path.open(encoding='utf-8-sig',newline='') as stream:
        return {r['id']:r for r in csv.DictReader(stream)}


def render(pair):
    source, original = pair
    fid = original['foto']
    dest = EXTRA/(fid+'.webp')
    require(digest(source)==original['sha256'],fid)
    with Image.open(source) as image:
        im=ImageOps.exif_transpose(image).convert('RGB')
    im.thumbnail((1440,1440),Image.Resampling.LANCZOS)
    im.info.clear()
    im.save(dest, quality=84, method=4)
    # U sirovom kešu je API potpis. U manifestu čuvamo tekst spreman za HTML ili React.
    return dict(original,autor=unescape(original['autor']),sha256_izvora=original['sha256'],sha256=digest(dest),
                putanja=dest.relative_to(IZLAZ).as_posix(),sirina_px=im.width,visina_px=im.height)


def prepare():
    # Uvoz samo nakon izbora. Izvori ostaju u ignorisanom kešu.
    EXTRA.mkdir(parents=True,exist_ok=True)
    photos=json.loads((CACHE/'izbor.json').read_text(encoding='utf8'))
    for pid, items in json.loads((CACHE/'izbor-dopuna.json').read_text(encoding='utf8')).items():
        photos[pid].extend(items)
    originals=read_csv(PODACI/'fotografije.csv')
    portraits={p['id']:p for p in json.loads((PODACI/'prava/portreti.json').read_text(encoding='utf8'))}
    choices=read_csv(CHOICE)
    require(set(choices)==set(originals),'obuhvat izbora')
    photos['PS-0090']=[dict(id='PS-0090',foto='mnhn2',licenca='CC BY-SA 4.0',
        takson='Numenius tenuirostris',autor='Muséum national d’histoire naturelle, Paris · MNHN-ZO-2012-171',
        nalaz=originals['PS-0090']['nalaz'],uslovi='https://creativecommons.org/licenses/by-sa/4.0/',
        izvor='https://commons.wikimedia.org/wiki/File:'+MNHN,
        url='https://upload.wikimedia.org/wikipedia/commons/b/b7/'+MNHN.replace(',','%2C'),
        datum='2026-12-21',ocena='holotip',sha256=MNHN_SHA)]
    queue=[]
    order={}
    for pid,choice in choices.items():
        keep = ([] if '0' in choice['izostavi'].split('|') else ['0'])+(['P'] if pid in portraits else [])
        for photo in photos[pid]:
            fid = photo['foto']
            require(fid.isdigit() or fid=='mnhn2',fid)
            if fid in choice['izostavi'].split('|'):
                continue
            queue.append((CACHE/(fid+'.jpg'),photo))
            keep.append(fid)
        first=choice['prva']
        require(first in keep and len(keep)>=2 and len(set(keep))==len(keep),pid)
        order[pid]=[first]+[f for f in keep if f!=first]
    with ThreadPoolExecutor(max_workers=4) as pool:
        extra={p['foto']:p for p in pool.map(render,queue)}
    for fid,photo in extra.items():
        validate(photo,photo['id'],originals[photo['id']]['takson'])
    MANIFEST.write_text(json.dumps(dict(redosled=order,slike=extra),ensure_ascii=False,indent=1)+'\n',
                        encoding='utf8',newline='\n')
    print('Profili',len(order),'dodatne slike',len(extra))


def taken():
    with TAKEN.open(encoding='utf-8-sig',newline='') as stream:
        return {(r['id'],r['foto']):r for r in csv.DictReader(stream)}


def attach(birds):
    places=taken()
    choices=read_csv(CHOICE)
    obj=json.loads(MANIFEST.read_text(encoding='utf8'))
    require(set(obj['redosled'])==set(birds),'obuhvat galerija')
    used=set()
    for pid,ids in obj['redosled'].items():
        bird=birds[pid]
        base=bird['fotografije']
        require(len(ids)>=2 and ('P' in ids)==('portret' in bird) and len(set(ids))==len(ids),pid)
        if 'portret' in bird:
            # Osnovni snimak sme da izostane samo ako je urednik to zabeležio.
            require('0' in ids or '0' in choices[pid]['izostavi'].split('|'),pid)
        gallery=[]
        for fid in ids:
            if fid=='0':
                photo=base
            elif fid=='P':
                photo=bird['portret']
            else:
                photo=obj['slike'][fid]
                validate(photo,pid,base['takson'])
                require(fid==photo['foto'] and fid not in used and digest(IZLAZ/photo['putanja'])==photo['sha256'],fid)
                used.add(fid)
            path = 'minijature/' + pid + ('' if not gallery else '-'+fid) + '.webp'
            require(min(int(photo['sirina_px']),int(photo['visina_px']))>=500, (pid,fid,'kratka strana'))
            require('&amp;' not in photo['autor'], (pid,fid,'HTML entitet u potpisu'))
            place=places.pop((pid,fid),None)
            require(place and place['nalaz']==photo['nalaz'],(pid,fid,'zemlja snimka'))
            # Potpis CC0 slike sa API-ja je „no rights reserved“, bez imena. Ime posmatrača je u spisku.
            require((photo['autor']=='no rights reserved')==bool(place['autor']),(pid,fid,'ime autora'))
            require(place['izgled'] in LOOKS,(pid,fid,'nepoznat izgled'))
            gallery.append(dict(photo,minijatura=path,**{k:place[k] for k in ('drzava','izgled','napomena','autor') if place[k]}))
        # Muzejski holotip ima dva snimka istog primerka. Za iNaturalist tražimo
        # barem dva različita ID-ja nalaza i kad zadržavamo različite uglove sa jednog.
        require(pid=='PS-0090' or len({p['nalaz'] for p in gallery})>=2,(pid,'samo jedan nalaz'))
        bird['galerija']=gallery
        # Bez ove napomene bi posetilac pomislio da ptice kod nas nema.
        if hidden:=choices[pid]['skriveno']:
            other='druge ' if any(p.get('drzava') in HERE for p in gallery) else ''
            bird['skriveno']={k:HIDDEN[k].format(other) for k in hidden.split('|')}
    require(used==set(obj['slike']),'nepovezane slike')
    require(not places,'višak zemalja snimanja')


def thumbnails():
    (IZLAZ/'minijature').mkdir(exist_ok=True)
    originals=read_csv(PODACI/'fotografije.csv')
    portraits={p['id']:p for p in json.loads((PODACI/'prava/portreti.json').read_text(encoding='utf8'))}
    birds={k:dict(fotografije=r,portret=portraits[k]) if k in portraits else dict(fotografije=r)
           for k,r in originals.items()}
    attach(birds)

    def make(task):
        photo, is_cover = task
        size = 480 if is_cover else 180
        with Image.open(IZLAZ/photo['putanja']) as src:
            img=ImageOps.exif_transpose(src).convert('RGB')
            img.info.clear()
            img.thumbnail((size,size),Image.Resampling.LANCZOS)
            img.save(IZLAZ/photo['minijatura'], quality=79, method=4)

    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(make,[(p,i==0) for b in birds.values() for i,p in enumerate(b['galerija'])]))


if __name__=='__main__':
    prepare()
    thumbnails()
