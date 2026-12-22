"""Strogo čitanje CSV tabele: ispravno zaglavlje i pun broj kolona u svakom redu."""
import csv
import re


def zahtev(uslov, opis):
    if not uslov:
        raise ValueError(opis)


def redovi(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        r = csv.DictReader(f, strict=True)
        h = r.fieldnames
        zahtev(h and all(re.fullmatch('[a-z_0-9]+', k) for k in h)
               and len(set(h)) == len(h), f'Zaglavlje: {path}')
        data = list(r)
        zahtev(data and all(None not in row and None not in row.values() for row in data),
               f'Nedostaju redovi ili pogrešan broj kolona: {path}')
        return data
