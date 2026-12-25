"""Broj vrste na iNaturalist-u za svaki naš profil, za „Nedavno viđeno“ (web/portal/uzivo.js).

Pretraga po nazivu tamo nije tačna: „Pica pica“ vraća i brgljeza, jer se slaže sa narodnim imenima
na drugim jezicima. Zato se šalje broj. Pokretanje sa mrežom, ispod minuta: python -B alati/inat_taksoni.py
"""
import csv
import time

from putanje import PODACI
from redovi import redovi

PATH = PODACI/'registar'/'inat-taksoni.csv'
SERBIA = '7147,10298'


def seen(get, place, pages):
    """Vrste zabeležene na jednom području, u nekoliko zahteva umesto jednog po vrsti."""
    out = {}
    for page in range(1, pages + 1):
        for r in get('observations/species_counts', place_id=place, taxon_id=3, quality_grade='research', per_page=500, page=page):
            out[r['taxon']['name'].lower()] = r['taxon']['id']
        time.sleep(1)
    return out


def main():
    from slicne import EUROPE, get, taxon  # Izrada strana čita samo tabelu.
    known = seen(get, EUROPE, 3) | seen(get, SERBIA, 1)
    rows = []
    with (PODACI/'vrste.csv').open(encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            number = known.get(r['naziv_lat'].lower())
            if not number:
                time.sleep(1)
                number = (taxon(r) or {}).get('id', '')
            if not number:
                print('Bez broja:', r['id'], r['naziv_lat'])
            rows.append([r['id'], r['naziv_lat'], number])
    with PATH.open('w', encoding='utf-8', newline='') as f:
        csv.writer(f, lineterminator='\n').writerows([['id', 'naziv_lat', 'takson'], *rows])


def read():
    return {r['id']: int(r['takson']) for r in redovi(PATH) if r['takson']}


if __name__ == '__main__':
    main()
