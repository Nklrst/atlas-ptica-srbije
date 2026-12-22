<p align="center">
  <img src="docs/images/banner.png" alt="Bird Atlas of Serbia · Atlas ptica Srbije" width="100%">
</p>

<p align="center">
  <b>Which birds live in Serbia, where have they been recorded, and where has nobody looked yet?</b><br>
  A free interactive encyclopedia with maps and open data. No ads. In Serbian and English.
</p>

<h3 align="center"><a href="https://atlasptica.org/en-index">Open the atlas: atlasptica.org</a></h3>

<p align="center">
  <a href="#a-look-inside">A look inside</a> ·
  <a href="#where-are-the-gaps">The gaps</a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="#help-improve-it">Help improve it</a> ·
  <a href="#licences">Licences</a> ·
  <a href="#srpski">Srpski</a>
</p>

[![Home page with a kingfisher and four questions to start from](docs/images/home.jpg)](https://atlasptica.org/en-index)

<p align="center"><b>369</b> documented profiles · <b>884,079</b> eBird records, 2000–2025 · <b>334</b> profiles with a recorded voice</p>

## A look inside

<table>
  <tr>
    <td width="50%"><img src="docs/images/globe.jpg" alt="3D globe with White Stork records by grid square"><br><b>3D globe.</b> Records by season, breeding areas and openly published GPS tracks.</td>
    <td width="50%"><img src="docs/images/birds.jpg" alt="Bird database with filters and photographs"><br><b>Bird database.</b> Search by name, group, habitat, diet or status, and compare species.</td>
  </tr>
  <tr>
    <td><img src="docs/images/profile.jpg" alt="White Stork profile with a photograph and a map"><br><b>Species profiles.</b> Photographs, voices, traits, life span, calendar and sources.</td>
    <td><img src="docs/images/months.jpg" alt="Table of records by month for swifts and kingfishers"><br><b>Birds in numbers.</b> When each species is recorded, month by month.</td>
  </tr>
</table>

### Follow a bird across continents

![Satellite view of the Earth with coloured flight lines from Serbia over Türkiye and the Middle East to Egypt](docs/images/tracks.jpg)

Eight White Storks tagged in Kosovo and Metohija, 2016–2019. Seven of them were recorded in Africa. Each colour is one bird. Lines join recorded positions, so a straight stretch can mean missing data, and flight height is exaggerated 20 times.

<sub>Tracks: [Maxhuni et al. 2021, Movebank](https://doi.org/10.5441/001/1.s367rd3k), CC0. Imagery: [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2025), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).</sub>

There is also a guide to [places for birdwatching](podaci/registar/mesta-posmatranja.csv) with protected areas, advice for injured birds, and a public list of [corrections](podaci/ispravke.csv).

## Where are the gaps?

<img align="right" src="docs/images/map.jpg" alt="Map of Serbia in squares, from no records to more than 1,000 records in December" width="360">

Most bird maps show where birds were seen. This one also shows **where the data are missing**, so that the next trip into the field can count for more.

Pick a place and a month. The atlas shows how much has been recorded there, and which species nobody has reported although they are known from the squares around.

The map shows December records from 2000 to 2025. A white square means no records in the data. **It does not mean there are no birds.**

<br clear="right">

## Read the data with care

> [!NOTE]
> - The number of records is not the number of birds. It also depends on how many people are looking.
> - This is not an official national checklist and does not replace expert field assessment.
> - We do not publish nest sites of sensitive species. Please do not add them in issues or pull requests.

## Run it yourself

Python for the data and page generation, React and TypeScript for the species database, CesiumJS for the globe, and MapLibre GL JS for the 2D map. The result is a static site.

You need Git, Python 3.11 or later and Node 22 or later.

```sh
python -m pip install -r alati/requirements.txt
python -B alati/pages.py
python -m http.server 8766 --directory rad/pages
```

The second command builds the site into `rad/pages`. After the third, open <http://127.0.0.1:8766/en-index.html>.

The build needs no network and no accounts. Folder names and code comments are in Serbian: `alati` holds the scripts, `podaci` the tables, `geografija` the spatial data and `web` the interface. Some inputs are prepared snapshots, because a few of the original sources may not be redistributed in full.

**Your copy will show less than the website.** Most species will have no status, threat category or breeding map, because that data comes from two books that state no terms of reuse. The pages say so, and [this note](podaci/IZOSTAVLJENO.md) explains what is missing.

## Help improve it

- **Seen a bird?** Add it to [eBird](https://ebird.org) or [iNaturalist](https://www.inaturalist.org). The atlas uses their published data.
- **See what others find.** Our [iNaturalist project](https://www.inaturalist.org/projects/atlas-ptica-srbije-bird-atlas-of-serbia) gathers bird observations from Serbia, including Kosovo and Metohija. Yours joins automatically, with nothing extra to do.
- **Found a mistake?** Open an issue with a link to a source.
- **Have data or photographs, or want to know how the atlas is made?** Open an issue and ask.

No GitHub account? Write to [atlaspticasrbije@gmail.com](mailto:atlaspticasrbije@gmail.com).

If the atlas is useful to you, a ⭐ helps other people find it.

## Licences

| Part | Licence |
|---|---|
| Our source code | [AGPL-3.0-only](LICENSE) |
| Our texts, including species descriptions adapted from Wikipedia | [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0.txt) |
| Photographs, recordings, tracks and data from others | Each keeps its own licence, listed next to the item and in `podaci/prava`. **Some recordings and one set of tracks may not be used commercially.** |
| Name and logo | Not covered by the licences above |

Two books are cited on the site but **their data is not in this repository**: the Red Book (2018) and the checklist by Šćiban et al. (2015), listed below. Neither states terms of reuse. See [what is left out](podaci/IZOSTAVLJENO.md).

Main sources: eBird through [GBIF](https://doi.org/10.15468/aomfnb), iNaturalist, BIRDBASE, AVONET, Movebank Data Repository, the European Environment Agency, and Šćiban et al. (2015), *Ptice Srbije – kritički spisak vrsta*, and Radišić et al. (eds., 2018), [*Crvena knjiga faune Srbije III – Ptice*](https://zzps.rs/crvene-knjige/) (Red Book of Fauna of Serbia III – Birds). Photographs in the screenshots are credited in [docs/images/CREDITS.md](docs/images/CREDITS.md).

## Srpski

Atlas ptica Srbije je besplatna interaktivna enciklopedija sa mapama i podacima, na srpskom i engleskom. Pokazuje gde su ptice beležene, ali i gde podaci nedostaju, da bi se znalo gde sledeće posmatranje najviše vredi.

Statusi i oblasti gnežđenja iz Crvene knjige (2018) i Kritičkog spiska (2015) vide se na sajtu, ali [nisu u ovom repozitorijumu](podaci/IZOSTAVLJENO.md).

Videli ste pticu? Unesite je na [iNaturalist](https://www.inaturalist.org). Prijave ptica iz Srbije, zajedno sa Kosovom i Metohijom, same ulaze u [projekat Atlas ptica Srbije](https://www.inaturalist.org/projects/atlas-ptica-srbije-bird-atlas-of-serbia).

Našli ste grešku? Otvorite prijavu (Issues) i navedite izvor, ili pišite na [atlaspticasrbije@gmail.com](mailto:atlaspticasrbije@gmail.com). Mesta gnezda osetljivih vrsta ne objavljujte.

**[atlasptica.org](https://atlasptica.org)**
