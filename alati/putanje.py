"""Zajedničke putanje projekta.

podaci/    izvorni CSV-ovi koji se menjaju ručno ili skriptama za preuzimanje (izvor istine)
geografija/ izvorni prostorni podaci
outputs/   izvedeno izdanje (HTML, SQLite, Excel, zip, fotografije); ne menjati ručno
rad/       privremeni keš, nije u gitu
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PODACI = ROOT / 'podaci'
GEO = ROOT / 'geografija'
IZLAZ = ROOT / 'outputs' / 'ptice-20261217'
RAD = ROOT / 'rad'
