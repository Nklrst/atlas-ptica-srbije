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
  <a href="#ask-in-your-own-words">Ask it anything</a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="#help-improve-it">Help improve it</a> ·
  <a href="#licences">Licences</a> ·
  <a href="#srpski">Srpski</a>
</p>

<p align="center">
  <a href="https://atlasptica.org/en-index">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/images/home-dark.jpg">
      <img src="docs/images/home.jpg" alt="Home page with a kingfisher and four questions to start from" width="100%">
    </picture>
  </a>
</p>

<p align="center"><b>369</b> documented profiles · <b>884,079</b> eBird records, 2000–2025 · <b>334</b> profiles with a recorded voice</p>

## A look inside

<table>
  <tr>
    <td width="50%"><img src="docs/images/globe.jpg" alt="3D globe with White Stork records by grid square and a panel of questions about the bird"><br><b>3D globe.</b> Records by season, breeding areas and openly published GPS tracks.</td>
    <td width="50%"><img src="docs/images/identify.jpg" alt="Panel for identifying a bird by size and colour, with photographs from a blue tit to a heron"><br><b>Which bird was that?</b> Answer what you can about size, colour, habitat and month. The best matches come first.</td>
  </tr>
  <tr>
    <td><img src="docs/images/profile.jpg" alt="White Stork profile with three photographs, a short description and its threat status"><br><b>Species profiles.</b> Photographs, voices, traits, calendar, recent sightings and sources.</td>
    <td><img src="docs/images/numbers.jpg" alt="A kingfisher drawn from 369 squares, one for each documented species"><br><b>Birds in numbers.</b> One square per species. Pick a question and the kingfisher rearranges itself into the answer.</td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/images/months.png" alt="White Stork records by month with April selected, next to a map of Serbia showing only the April records" width="100%"><br><b>Month by month.</b> Pick a month and the map keeps only its records, on the same scale all year. Sensitive species have no monthly map.</td>
  </tr>
</table>

### Follow a bird across continents

![Satellite view of the Earth with coloured flight lines from Serbia over Türkiye and the Middle East to Egypt](docs/images/tracks.jpg)

Eight White Storks tagged in Kosovo and Metohija, 2016–2019. Seven of them were recorded in Africa. Each colour is one bird. Lines join recorded positions, so a straight stretch can mean missing data, and flight height is exaggerated 20 times.

<sub>Tracks: [Maxhuni et al. 2021, Movebank](https://doi.org/10.5441/001/1.s367rd3k), CC0. Imagery: [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2025), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).</sub>

There is also a guide to [places for birdwatching](https://atlasptica.org/en-mesta), help for [injured birds](https://atlasptica.org/en-pomoc), ready-made texts for [reporting harm to birds](https://atlasptica.org/en-prijava), a page about [the birds we do not count](https://atlasptica.org/en-domace), and a public list of [corrections](podaci/ispravke.csv).

## Where are the gaps?

Most bird maps show where birds were seen. This one also shows **where the data are missing**, so that the next trip into the field can count for more.

Where should there be a kingfisher that nobody has entered?

[![Map of Serbia in squares. Green squares have kingfisher records, orange ones may be missing it. The answer beside the map says its reliability is medium](docs/images/gaps.jpg)](https://atlasptica.org/en-upiti#upit=praznine&vrsta=PS-0215&vreme=godina)

The atlas compares each square with the squares around it and with the number of visits. Every answer says how reliable it is and why. An orange square is a lead to check in the field. **It does not prove that the bird is absent.**

[Ask your own question](https://atlasptica.org/en-upiti): what has been recorded in a square, where two species occur together, or how two places differ. The same question always gives the same answer, and you can download it as a table.

## Ask in your own words

The atlas also runs a public [MCP](https://modelcontextprotocol.io) server, so you can ask the same questions through an AI tool that supports remote MCP servers. It is read-only, free and needs no account.

```text
https://mcp.atlasptica.org/mcp
```

> *Which birds have been recorded around Zrenjanin in winter, and how reliable is that?*

It is listed in the [Claude directory](https://claude.ai/directory/bird-atlas-of-serbia), and there are [setup steps](https://atlasptica.org/en-mcp) for ChatGPT, Gemini, Grok, Mistral and VS Code. Each answer comes with its reliability, limits, source and a link to the same query on the site. AI tools can still make mistakes, so check the number at that link. The code is in [`cloudflare/mcp`](cloudflare/mcp).

## Read the data with care

> [!NOTE]
> - The number of records is not the number of birds. It also depends on how many people are looking.
> - This is not an official national checklist and does not replace expert field assessment.
> - Descriptions of appearance and behaviour are our summaries, based on Wikipedia articles and photographs. No ornithologist has reviewed them.
> - Records of sensitive species, such as birds of prey and owls, are left out of the query answers, and the answers say so. We do not publish nest sites. Please do not add them in issues or pull requests.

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

- [Prepoznajte pticu](https://atlasptica.org/Ptice-Srbije) po veličini, boji, staništu i mesecu.
- [Postavite pitanje podacima](https://atlasptica.org/upiti), na primer gde bi vodomar trebalo da bude, a niko ga nije upisao. Uz svaki odgovor piše koliko je pouzdan.
- [Pitajte svojim rečima](https://atlasptica.org/mcp) kroz AI alat koji već koristite.
- [Prijavite ugrožavanje ptica](https://atlasptica.org/prijava) uz gotov tekst prijave.

Opise izgleda i ponašanja sastavili smo prema Vikipediji i fotografijama, i nije ih pregledao ornitolog.

Statusi i oblasti gnežđenja iz Crvene knjige (2018) i Kritičkog spiska (2015) vide se na sajtu, ali [nisu u ovom repozitorijumu](podaci/IZOSTAVLJENO.md).

Videli ste pticu? Unesite je na [iNaturalist](https://www.inaturalist.org). Prijave ptica iz Srbije, zajedno sa Kosovom i Metohijom, same ulaze u [projekat Atlas ptica Srbije](https://www.inaturalist.org/projects/atlas-ptica-srbije-bird-atlas-of-serbia).

Našli ste grešku? Otvorite prijavu (Issues) i navedite izvor, ili pišite na [atlaspticasrbije@gmail.com](mailto:atlaspticasrbije@gmail.com). Mesta gnezda osetljivih vrsta ne objavljujte.

**[atlasptica.org](https://atlasptica.org)**
