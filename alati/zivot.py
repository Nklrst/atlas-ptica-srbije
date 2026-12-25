"""Život, ponašanje i životni vek za profil. Čita registar i sastavlja prikaz na srpskom."""
from redovi import redovi
from putanje import PODACI

REGISTAR = PODACI / 'registar'
PARTNERI = {'M': 'jedan partner u sezoni', 'PG': 'mužjak sa više ženki',
            'PA': 'ženka sa više mužjaka', 'PM': 'bez stalnog para'}
GNEZDJENJE = {'S': 'u odvojenim parovima', 'SC': 'u rasutoj koloniji', 'C': 'u koloniji'}
DRUSTVO = {'GR': 'u jatu', 'PA': 'u paru', 'SO': 'sama'}
VAN_GNEZDJENJA = 'Van gnežđenja živi'
# Navike u Srbiji koje pregled osobina za celu Evropu ne pokazuje.
ZIMA = {'PS-0210': dict(tekst='Zimi danju miruje u grupama, često na drveću u naselju.',
                        izvor='Mérő i Žuljević 2020', url='https://reference-global.com/article/10.2478/orhu-2020-0014')}


def oblik(n, jedan, dva, pet):
    if n % 10 == 1 and n % 100 != 11:
        return jedan
    return dva if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else pet


def godine(broj, meseci=0):
    """„43 godine i 1 mesec“, „28,3 godine“."""
    broj = float(broj)
    if broj % 1:
        return f'{broj:g}'.replace('.', ',') + ' godine'
    n, m = int(broj), int(meseci or 0)
    tekst = f'{n} {oblik(n, "godina", "godine", "godina")}'
    return tekst + (f' i {m} {oblik(m, "mesec", "meseca", "meseci")}' if m else '')


def spoji(kodovi, nazivi):
    delovi = [nazivi[k] for k in kodovi.split(',') if k]
    tekst = ' ili '.join(filter(None, [', '.join(delovi[:-1]), *delovi[-1:]]))
    return tekst[:1].upper() + tekst[1:]


DOPUNA = {'amerika': 'Najstarija prstenovana ptica u Severnoj Americi', 'japan': 'Najstarija prstenovana ptica u Japanu',
          'zatocenistvo': 'U zatočeništvu'}


def dopuna(r):
    """Vrste kojih nema u EURING i AnAge popisu. Svaki red je ručno proveren u izvoru."""
    return dict(naziv=DOPUNA[r['poreklo']], tekst=godine(r['god'], r['mes']), opis=r['opis'], izvor=r['izvor'],
                god=round(int(r['god']) + int(r['mes']) / 12, 1))


def vek(r):
    """Redovi od najpouzdanijeg ka najslabijem. Prvi je glavni podatak na strani vrste."""
    out = []

    def red(naziv, polje, opis, izvor, meseci=0):
        if r[polje]:
            out.append(dict(naziv=naziv, tekst=godine(r[polje], meseci), opis=opis, izvor=izvor,
                            god=round(float(r[polje]) + int(meseci or 0) / 12, 1)))

    red('Najstarija prstenovana ptica u Evropi', 'evropa_god',
        # Popis uz prsten navodi zemlju koja ga je izdala, a ne mesto na kom je ptica nađena.
        ', '.join(filter(None, ['Prsten: ' + r['evropa_drzava'], r['evropa_nalaz']])), 'EURING', r['evropa_mes'])
    red('Najstarija poznata divlja ptica' if not r['evropa_god'] else 'Divlja ptica, svetski popis', 'divlja_god',
        'Popis ne prikazuje pojedinosti nalaza.', 'ANAGE')
    red('U zatočeništvu', 'zatoceno_god', 'Uz stalnu hranu i bez grabljivica ptice često žive duže.', 'ANAGE')
    red('Ptica nepoznatog porekla', 'nepoznato_god', 'Izvor ne navodi da li je bila divlja ili u zatočeništvu.', 'ANAGE')
    red('Zbirni pregled literature', 'zbirno_god',
        'Izvor ne navodi pojedinačan nalaz, pa ovaj broj uzmite sa rezervom.', 'SH18')
    return out


def prosek(r):
    if not r['jos_god']:
        return None
    n = float(r['jos_god'])
    tekst = f'{round(n * 12)} {oblik(round(n * 12), "mesec", "meseca", "meseci")}' if n < 1 else godine(n)
    return dict(tekst=tekst, god=n, smrtnost=r['smrtnost_pct'].replace('.', ','), izvor='SH18')


def gnezdjenje(r, tekst):
    """Pregled osobina daje samo uobičajen oblik. Kada opis pominje i drugi, „najčešće“ ih miri."""
    nacin = spoji(r['gnezdjenje'], GNEZDJENJE)
    drugi = {'S': 'koloni', 'C': 'Gnezdi se u paru'}.get(r['gnezdjenje'])
    return 'Najčešće ' + nacin[0].lower() + nacin[1:] if drugi and drugi in tekst else nacin


def crte(r, tekst=''):
    parovi = [('Partneri', spoji(r['partneri'], PARTNERI)),
              ('Gnezdi se', gnezdjenje(r, tekst)),
              (VAN_GNEZDJENJA, DRUSTVO_DOPUNA.get(r['naziv_lat']) or spoji(r['van_gnezdjenja'], DRUSTVO)),
              ('Brani teritoriju', {'1': 'Da', '0': 'Ne'}.get(r['teritorija'], '')),
              ('Prvo gnežđenje', r['prvo_gnezdjenje'] and 'Sa oko ' + godine(r['prvo_gnezdjenje']).replace('1 godina', 'godinu dana'))]
    return [list(p) for p in parovi if p[1]]


# Izvor ima samo jednu oznaku po vrsti. Kos je u njemu „u jatu“, a članak iz iste kartice (Snow i Perrins 1998)
# kaže da odrasli ostaju na svojoj teritoriji i zimi, dok se u malim jatima drže ptice na seobi.
DRUSTVO_DOPUNA = {'Turdus merula': 'Uglavnom sama na svojoj teritoriji, a na seobi u malim jatima'}


def uskladi(bird):
    """Kad jedan izvor kaže „sama“, a drugi navodi jata, posetilac bi iz prvog zaključio pogrešno. Taj red se izostavlja."""
    drugi = bird['traits'].get('ponasanje')
    if drugi and drugi['vrednost'].startswith('jata'):
        z = bird['zivot']
        z['crte'] = [c for c in z['crte'] if c != [VAN_GNEZDJENJA, 'Sama']]


def literatura(tekst):
    out = []
    for stavka in filter(None, tekst.split(' | ')):
        naziv, _, url = stavka.rpartition(' ')
        out.append([naziv, url] if url.startswith('https://') else [stavka, ''])
    return out


def zivot():
    """Podaci po profilu. Prazna polja ostaju prazna, prikaz ih navodi kao podatke koji fale."""
    vekovi = {r['id']: r for r in redovi(REGISTAR / 'vek.csv')}
    dopune = {r['id']: r for r in redovi(REGISTAR / 'vek-dopuna.csv')}
    out = {}
    for t in redovi(REGISTAR / 'zivot.csv'):
        r = vekovi.pop(t['id'])
        out[t['id']] = dict(
            opis=t['opis'], fakt=t['zanimljivost'], vek=vek(r) + [dopuna(d) for d in [dopune.pop(t['id'], None)] if d], prosek=prosek(r), crte=crte(r, t['opis'] + ' ' + t['zanimljivost']),
            napomena=r['napomena'], zima=ZIMA.get(t['id']),
            clanak=[t['clanak'], 'https://en.wikipedia.org/w/index.php?oldid=' + t['revizija'], t['datum']]
            if t['opis'] or t['zanimljivost'] else None,
            literatura=literatura(t['literatura']))
    for s in redovi(REGISTAR / 'seoba-objasnjenje.csv'):
        out[s['id']]['seoba'] = dict(tekst=[s['zasto'], s['kako']], izvori=literatura(s['izvori']))
    if vekovi or dopune:
        raise ValueError('Vek bez opisa ' + ', '.join([*vekovi, *dopune]))
    return out
