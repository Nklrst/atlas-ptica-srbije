"""Puna imena dve knjige i kategorije statusa. Iste koriste baza ptica, profili i brojke."""
import re

# Status je kratak opis iz Crvene knjige ili novijeg nalaza. Ovde se svrstava za filter i zbirove.
BREEDING = {'Gnezdarica', 'Gnezdarica¹ po starijem nazivu', 'Gnezdarica¹, malo podataka', 'Gnezdarica 2026.',
            'Gnezdarica podivljalog porekla', 'Gradska forma, gnezdarica'}
NEW_BREEDING = {'Nova gnezdarica u CK', 'Potvrđeno gnežđenje', 'Obnovljeno gnežđenje',
                'Gnežđenje potvrđeno 2021.', 'Gnežđenje potvrđeno 2024.', 'Gnežđenje potvrđeno 2026.'}
# Samo u izradi iz javnog repozitorijuma, vidi alati/bez_knjiga.py.
NO_STATUS = 'Status nije u ovoj kopiji'
DOCUMENTED = {'Crvena knjiga', 'Dodatni nalaz'}


def breeding_kind(status):
    status = status.rstrip('¹')
    if status in BREEDING:
        return 'Gnezdarica'
    if status in NEW_BREEDING:
        return 'Nova ili nedavno potvrđena gnezdarica'
    if status == NO_STATUS:
        return status
    if status == 'Negnezdarica po CK':
        return 'Negnezdarica'
    if status in ('Negnezdarica', 'Neredovna gošća', 'Nekadašnja gnezdarica', 'Moguća gnezdarica'):
        return status
    if 'nezd' in status.replace('bez gnežđenja', '') or 'gnežđ' in status.replace('bez gnežđenja', '').lower():
        raise ValueError('Nesvrstan status gnežđenja: ' + status)
    return 'Pojedinačni nalazi i ostalo'


def full_names(text):
    """Skraćenice CK i SK posetilac ne poznaje. Zamena pazi na padež."""
    for old, new in [
        ('CK G i CK NG', 'Ocene G i NG u Crvenoj knjizi'),
        ('NA za G', 'Oznaka NA za gnezdeću populaciju'),
        ('NA za NG', 'Oznaka NA za negnezdeću populaciju'),
        ('CK PDF označava', '„PDF“ uz Crvenu knjigu označava'),
    ]:
        if text == old or 'PDF' in old:
            text = text.replace(old, new)
    text = re.sub(r'\bu CK i SK\b', 'u Crvenoj knjizi i Kritičkom spisku', text)
    text = re.sub(r'\b(u|po|prema) CK(?![A-Za-z0-9])', r'\1 Crvenoj knjizi', text)
    text = re.sub(r'\b(iz|spiska|procene|periodu|grupa) CK\b', r'\1 Crvene knjige', text)
    text = re.sub(r'\bCK PDF\b', 'Crvena knjiga, PDF', text)
    text = re.sub(r'\bCK\b', 'Crvena knjiga', text)
    return re.sub(r'\bSK\b', 'Kritički spisak', text)
