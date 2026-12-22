"""Zvučni zapisi na profilima. Izvor istine je podaci/zvuci.csv.

Redovna izrada koristi sačuvane fajlove iz outputs/.../zvuci i ne traži mrežu:
    python alati/zvuci.py            proverava spisak, licence i SHA-256

Urednički korak posle izmene reda u podaci/zvuci.csv traži mrežu, ffmpeg i numpy:
    python alati/zvuci.py --izradi PS-0123 [PS-0124 ...]
Iz izvornog snimka uzima isečak (pocetak_s, trajanje_s), ujednačava glasnoću i crta spektrogram.

Snimci ručno preuzeti sa Xeno-canto (ime fajla „XC123 - Name - Genus species.mp3“):
    python alati/zvuci.py --dodaj FASCIKLA
Autora, zemlju, licencu i vrstu glasa traži preko GBIF-a, preskače već dodate i ispisuje šta nije našao.
Za red sa Xeno-canto i --izradi traži --originali FASCIKLA, jer se odatle ništa ne preuzima automatski.
"""
import csv
import hashlib
import io
import json
import re
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

from putanje import IZLAZ, PODACI

SPISAK = PODACI / 'zvuci.csv'
CC = 'https://creativecommons.org/'
# NC je dozvoljen samo na besplatnom sajtu, ne u albumu.
USLOVI = {'CC0 1.0': CC + 'publicdomain/zero/1.0/', 'CC BY 4.0': CC + 'licenses/by/4.0/',
          'CC BY-SA 4.0': CC + 'licenses/by-sa/4.0/', 'CC BY-NC 4.0': CC + 'licenses/by-nc/4.0/',
          'CC BY-NC-SA 4.0': CC + 'licenses/by-nc-sa/4.0/', 'CC BY-NC-ND 4.0': CC + 'licenses/by-nc-nd/4.0/'}
# ND zabranjuje preradu: takav snimak ide samo ceo, bajt po bajt, i bez spektrograma.
BEZ_PRERADE = {'CC BY-NC-ND 4.0'}
FAJL = {'iNaturalist': r'https://static\.inaturalist\.org/sounds/\d+\.\w+(\?\d+)?',
        'Observation.org': r'https://observation\.org/sounds/\d+\.\w+',
        'Xeno-canto': r'https://xeno-canto\.org/\d+'}
GLAS = {'begging call': 'mladunci traže hranu', 'flight call': 'zov u letu', 'call': 'zov', 'song': 'pesma',
        'duet, display': 'udvaranje para na gnezdu', 'alarm call': 'zov uzbune', 'drumming': 'bubnjanje'}
DRZAVE = {'FR': 'Francuska', 'HU': 'Mađarska', 'GR': 'Grčka', 'PL': 'Poljska', 'GB': 'Ujedinjeno Kraljevstvo',
          'RO': 'Rumunija', 'RS': 'Srbija', 'DE': 'Nemačka', 'ES': 'Španija', 'IT': 'Italija', 'BG': 'Bugarska',
          'HR': 'Hrvatska', 'TR': 'Turska', 'AT': 'Austrija', 'CZ': 'Češka', 'SK': 'Slovačka', 'UA': 'Ukrajina',
          'RU': 'Rusija', 'PT': 'Portugalija', 'NL': 'Holandija', 'SE': 'Švedska', 'KZ': 'Kazahstan',
          'MN': 'Mongolija', 'IR': 'Iran', 'AM': 'Jermenija', 'CH': 'Švajcarska', 'BE': 'Belgija'}
NAJDUZE = 15
SR = 44100


def zahtev(ok, poruka):
    if not ok:
        raise ValueError(f'Zvuk: {poruka}')


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def redovi():
    with SPISAK.open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def proveri(r, takson):
    k = r['id']
    zahtev(re.fullmatch(r'PS-\d{4}', k) and r['takson'] == takson, f'{k} takson')
    zahtev(r['uslovi'] == USLOVI.get(r['licenca'], '-'), f'{k} licenca')
    zahtev(r['arhiv'] in FAJL and re.fullmatch(FAJL[r['arhiv']], r['url']), f'{k} izvorna datoteka')
    zahtev(r['autor'].strip() and r['drzava'].strip() and r['izvor'].startswith('https://'), f'{k} potpis')
    ceo = r['licenca'] in BEZ_PRERADE
    zahtev(re.fullmatch(rf'zvuci/{k}(-[2-9])?\.mp3', r['putanja']), f'{k} putanja')
    zahtev(r['spektrogram'] == ('' if ceo else r['putanja'].replace('.mp3', '.webp')), f'{k} spektrogram')
    zahtev(re.fullmatch(r'BirdNET \d\.\d: \d,\d\d|BirdNET nije prepoznao|nije provereno', r['provera']), f'{k} provera')
    zahtev(1 <= float(r['trajanje_s']) <= (59 if ceo else NAJDUZE), f'{k} trajanje')
    zahtev(sha(IZLAZ / r['putanja']) == r['sha256'] and (ceo or (IZLAZ / r['spektrogram']).is_file()), f'{k} SHA-256')


def attach(birds):
    """Dodaj b['zvuci'] svakoj ptici koja ima snimak. Ostale zadržavaju samo vezu ka Xeno-canto."""
    rows = redovi()
    zahtev(len({r['putanja'] for r in rows}) == len(rows), 'duplirana putanja')
    zahtev(len({r['url'] for r in rows}) == len(rows), 'dupliran snimak')
    for r in rows:
        zahtev(r['id'] in birds, f"nepoznat profil {r['id']}")
        proveri(r, birds[r['id']]['naziv_lat'])
        birds[r['id']].setdefault('zvuci', []).append(
            {k: v for k, v in r.items() if k not in ('id', 'pocetak_s')} | {'napomena': napomena(r)})


def napomena(r):
    """Ko je odredio vrstu. Snimci iz prvog izbora imaju zajedničku rečenicu na profilu."""
    if r['arhiv'] != 'Xeno-canto':
        return ''
    ocena = re.search(r'\d,\d\d$', r['provera'])
    return 'Vrstu je odredio autor snimka.' + (
        '' if r['provera'] == 'nije provereno' else ' Program BirdNET je nije prepoznao.' if not ocena
        else ' Program BirdNET se slaže.' if ocena[0] >= '0,60' else ' Program BirdNET se slaže, ali nije siguran.')


def spektrogram(zvuk, path):
    import numpy as np
    from PIL import Image
    n, sirina, visina, vrh = 1024, 720, 120, 11000
    x = np.pad(zvuk, n // 2)
    mesta = np.linspace(0, len(x) - n, sirina).astype(int)
    okvir = np.lib.stride_tricks.sliding_window_view(x, n)[mesta] * np.hanning(n)
    s = 20 * np.log10(np.abs(np.fft.rfft(okvir, axis=1)) + 1e-6)[:, :int(vrh * n / SR)].T[::-1]
    pod, plafon = np.percentile(s, 55), np.percentile(s, 99.7)
    s = np.clip((s - pod) / max(plafon - pod, 20), 0, 1)
    boje = np.array([[16, 60, 50], [38, 110, 88], [160, 170, 110], [236, 211, 155], [255, 250, 232]])
    rgb = np.stack([np.interp(s, [0, .3, .6, .82, 1], boje[:, i]) for i in range(3)], -1).astype('uint8')
    Image.fromarray(rgb).resize((sirina, visina), Image.Resampling.LANCZOS).save(path, quality=60, method=6)


def isecak(izvor, r):
    """Izreži, ukloni duboku tutnjavu, ujednači glasnoću i sačuvaj mp3 i spektrogram."""
    import numpy as np
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-ss', r['pocetak_s'], '-t', r['trajanje_s'],
                          '-i', str(izvor), '-vn', '-ac', '1', '-ar', str(SR), '-af', 'highpass=f=70',
                          '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, 'float32').copy()
    zahtev(len(x) > SR, f"{r['id']} prazan isečak")
    nivo = np.percentile([np.sqrt(np.mean(b ** 2)) for b in np.array_split(x, max(8, len(x) // 4410))], 90)
    x *= min(.1 / max(nivo, 1e-6), .89 / max(np.percentile(np.abs(x), 99.99), 1e-6))
    x = np.clip(x, -.95, .95)
    ivica = SR // 6
    x[:ivica] *= np.linspace(0, 1, ivica)
    x[-ivica:] *= np.linspace(1, 0, ivica)
    (IZLAZ / 'zvuci').mkdir(exist_ok=True)
    out = IZLAZ / r['putanja']
    # Bez izvornih metapodataka, jer mogu da nose lokaciju ili uređaj.
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
                    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', '-fflags', '+bitexact',
                    '-flags:a', '+bitexact', str(out)], input=x.astype('float32').tobytes(), check=True)
    spektrogram(x, IZLAZ / r['spektrogram'])
    r['trajanje_s'] = f'{len(x) / SR:.2f}'
    r['sha256'] = sha(out)


def sacuvaj(rows):
    tekst = io.StringIO()
    w = csv.DictWriter(tekst, fieldnames=list(rows[0]), lineterminator='\n')
    w.writeheader()
    w.writerows(sorted(rows, key=lambda r: (r['id'], len(r['putanja']), r['putanja'])))
    SPISAK.write_text(tekst.getvalue(), encoding='utf-8-sig', newline='\n')


def original(fascikla, broj):
    nadjeni = [p for p in sorted(Path(fascikla).iterdir()) if re.match(rf'XC{broj}\D', p.name)]
    zahtev(nadjeni, f'XC{broj} nema original u {fascikla}')
    return nadjeni[0]


def obradi(izvor, r):
    if r['licenca'] not in BEZ_PRERADE:
        return isecak(izvor, r)
    zahtev(izvor.suffix == '.mp3', f"{r['id']} ND snimak mora već biti mp3")
    (IZLAZ / r['putanja']).write_bytes(izvor.read_bytes())
    r['trajanje_s'] = f'{trajanje(izvor):.2f}'
    r['sha256'] = sha(izvor)


def trajanje(path):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                                 str(path)], check=True, capture_output=True, text=True).stdout)


def gbif(broj):
    upit = urllib.parse.urlencode({'datasetKey': 'b1047888-ae52-4179-9dd5-5448ea342a24', 'catalogNumber': f'XC{broj}'})
    with urllib.request.urlopen('https://api.gbif.org/v1/occurrence/search?' + upit, timeout=60) as resp:
        nadjeni = json.load(resp)['results']
    return nadjeni[0] if nadjeni else None


def dodaj(fascikla, ptice):
    rows = redovi()
    ima = {r['url'] for r in rows}
    po_imenu = {b['naziv_lat']: k for k, b in ptice.items()}
    for p in sorted(Path(fascikla).iterdir()):
        m = re.match(r'XC(\d+) - .* - ([A-Z][a-z]+ [a-z]+)', p.name)
        url = m and f'https://xeno-canto.org/{m[1]}'
        if not m or url in ima:
            continue
        g, pid = gbif(m[1]), po_imenu.get(m[2])
        # Licenca snimka je uz sam zvuk; ona uz ceo GBIF zapis je uopštena.
        lic = g and next((x['license'] for x in g['media'] if x['type'] == 'Sound'), None)
        licenca = next((k for k, v in USLOVI.items() if lic and v.split('//')[1] == lic.split('//')[1]), None)
        if not (licenca and pid and g['species'] == m[2] and g['countryCode'] in DRZAVE and g['behavior'] in GLAS):
            print('NIJE DODATO', p.name, '|', 'nema u GBIF-u' if not g else (lic, g['species'], g['countryCode'], g['behavior']))
            continue
        n = 1 + sum(r['id'] == pid for r in rows)
        put = f"zvuci/{pid}{'' if n == 1 else f'-{n}'}"
        r = dict(id=pid, takson=m[2], glas=GLAS[g['behavior']], putanja=put + '.mp3',
                 spektrogram='' if licenca in BEZ_PRERADE else put + '.webp', autor=g['recordedBy'], licenca=licenca,
                 uslovi=USLOVI[licenca], arhiv='Xeno-canto', izvor=url, url=url, drzava=DRZAVE[g['countryCode']],
                 datum=g['eventDate'][:10], pocetak_s='0', trajanje_s=str(min(NAJDUZE, trajanje(p))),
                 provera='nije provereno', sha256='')
        obradi(p, r)
        rows.append(r)
        ima.add(url)
        print('dodato', put, p.name, licenca, r['glas'])
    sacuvaj(rows)


def izradi(ids, originali):
    rows = redovi()
    for r in rows:
        if r['id'] not in ids:
            continue
        if r['arhiv'] == 'Xeno-canto':
            if originali:
                obradi(original(originali, r['url'].rsplit('/', 1)[1]), r)
            else:
                print(r['id'], r['url'], 'preskočeno: treba --originali')
            continue
        with tempfile.TemporaryDirectory() as tmp:
            izvor = Path(tmp) / 'izvor'
            with urllib.request.urlopen(r['url'], timeout=90) as resp:
                izvor.write_bytes(resp.read())
            isecak(izvor, r)
        print(r['id'], r['takson'], r['trajanje_s'], 's')
    sacuvaj(rows)


if __name__ == '__main__':
    with (PODACI / 'vrste.csv').open(encoding='utf-8-sig', newline='') as f:
        ptice = {r['id']: r for r in csv.DictReader(f)}
    if '--dodaj' in sys.argv:
        dodaj(sys.argv[sys.argv.index('--dodaj') + 1], ptice)
    if '--izradi' in sys.argv:
        izradi(set(sys.argv), sys.argv[sys.argv.index('--originali') + 1] if '--originali' in sys.argv else None)
    attach(ptice)
    print('Zvučni zapisi', sum('zvuci' in b for b in ptice.values()), 'od', len(ptice), 'profila')
