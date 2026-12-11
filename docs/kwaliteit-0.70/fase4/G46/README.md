# G46: levende wereld voor de gast en het platteland (#1499, onder #1460)

Branch `fase4-levendig2`, vanaf `integratie-0.67`. Vervolg op G44 (`../G44/README.md`): de drie open punten van G44.

## Wat er veranderd is

| Punt | Wat de speler merkt | Code | Test |
|---|---|---|---|
| Dressing bij een gast | Een gast ziet dezelfde posters, borden, kramen, bankje, bloembakken en het buurtfeest als wie het spel opende, op dezelfde plek, ook als hij later aansluit. | `multiplayerdressing.js` (puur), `coopextra.js` (`MISC_DRESSING`, tag 19, `standDressing`), `citydressing3d.js` (`dressingBron`), `coopgastlokaal.js` | `multiplayerdressing_test`, testbankstap `scripts/coop/gastkant_dressing.mjs` |
| Dorp en platteland | Buiten de stad gold de stadsdichtheid (het wijkprofiel gaf daar `standaard`): in een polder evenveel wandelaars als in een woonwijk. Nu een dorp of gehucht `dorp`, open land `platteland`, een stadje `stad`, een industriegebied `industrie` (bebouwde kom uit de provincieplaatsen). Wandelaars volgen de simlagen-dichtheid; auto's krijgen in dorp en polder een factor (0,235 en 0,15, met een bodem zodat een provinciale weg niet leeg is). Nooit meer dan het oude doel; lage fps schaalt verder terug (`scaledTarget`). | `streekat.js` (`simStreekAt`, cache per cel van 60 m), `worldplaces.js komSoortAt`, `simlagen.js streekVoor/autoStreekFactor`, `trafficrhythm.js`, `pedestrians.js`, `vehicle.js`, `main.js` | `streekat_test` (ook op de echte plaatsen: Grote Markt stad, Warffum dorp, polder open land) |
| Luisteraar (in beeld gevonden) | De kroegmuziek klonk nooit: `audio.js` had sinds #497 een eigen kopie van de luisteraar die altijd in de oorsprong stond. De kroeg werd rond die oorsprong gekozen (in beeld: een stem op 265 m met volume 0, naast een open kroeg). Hetzelfde gold voor de fietsspeakers (#401) en de Doppler van sirenes. Nu één luisteraar (`audio/spatial.js`). | `audio/spatial.js`, `audio.js` | `audio_luisteraar_test` |
| Melktijd (in beeld gevonden) | De kudde kwam in een minuut melktijd 3 m dichterbij: bij een schuin kavel ligt de hoek van de graasrechthoek (het hek) vaak in de sloot, dan vielen alle pogingen af. Nu schuift het doel over de lijn hek-midden naar binnen. | `countryside.js animalTarget` | `milking_test` (geblokkeerd hek) |
| Poster (in beeld gevonden) | De poster op de Grote Markt stond eerst met zijn zijkant naar het plein (een bord met ry = 90 graden kijkt langs de stoep, goed aan een straat, niet op een plein). Nu kiest het plein de open kant voor de beeldkant en draait het bord daarnaar. | `citydressing3d.js openFacing, plazaAngle, FACE_OFFSET` | `citydressing_test` |
| Verkeer na een sprong | Na een sprong naar de polder vulde `vehicle.js` het verkeer met de stadsdichtheid (16 auto's binnen 260 m); nu met de streek van de plek. | `vehicle.js` | `streekat_test` |

## Performance

- Dressing bij de gast: een paar bytes per 1,5 s (bitmasker), de bouw zoals bij de gastheer (eens per seconde, alleen binnen 160 m).
- Streek: één antwoord per cel van 60 m, bewaard; de dure vragen (kom, wijkgrens) alleen bij een nieuwe cel.
- Dorp en platteland: minder wandelaars en auto's dan voorheen (polder: van stadsdichtheid naar 1 wandelaar en een paar auto's), dus goedkoper. Doelen blijven via `scaledTarget`.
- Luisteraar: geen nieuwe kosten; de kroegmuziek speelt nu echt (één stem, zoals G44 bedoelde).

## In beeld (Electron, `node scripts/qa/levendig_beeld.mjs --page=levendig2_beeld.page.js --audio-graph`)

Drie runs (beeld3 tot beeld6) op een verse stage met de wereld van fase4-camerapunten; de laatste: 8 van 8 controles goed, geen fouten.

| Controle | Gezien | Beeld |
|---|---|---|
| Poster van het Ontzet op de Grote Markt | gebouwd, beeldkant naar het plein (eerst met de zijkant naar de mensen, daarna met de achterkant: hersteld) | ![poster](poster-grotemarkt.jpg) |
| Kroegmuziek | vrijdag 23.30 bij een open kroeg: speelt, op 6 m, niveau 0,06 tot 0,17 (eerst: op 265 m met niveau 0, de luisteraarfout); 14.00: geen | (audiograaf, niet gehoord) |
| Polder (53,300; 6,456) | streek platteland, 1 wandelaar binnen 150 m, 2 auto's binnen 260 m (eerst 16 voertuigen na de sprong) | ![polder](polder-dichtheid.jpg) |
| Ezinge | streek dorp, 14 tot 17 wandelaars, 3 tot 5 auto's | |
| Zondag 10.30 bij de kerk van Ezinge | een groepje van 3 of 4 | ![kerk](kerk-ezinge-zondag.jpg) |
| Melktijd (12.00 tot 17.45 in een minuut) | 3 koeien met een hek; gemiddeld van 15 naar 2 m van het hek (eerst 16 naar 13 m) | ![koeien](melktijd-koeien-hek.jpg) |

Coöp-testbank (`node scripts/coop/gastkant_dressing.mjs --stage=desktop/build/game`): gescripte gastheer met de volle dressing, een Electron-gast sluit later aan.
De gast bouwt bankje, bloembakken en buurtfeest bij de flat (16 items in zijn stand) en ruimt alles op als de gastheer een save zonder dressing laadt. ALLES OK.
Het beeld van de gast (![gast](gast-dressing-d46a.jpg)) kijkt langs een gevel: de props zelf staan er niet goed in beeld; de telling komt uit de gast zelf.

Niet gezien: de kroegmuziek door een mens gehoord; koeien die bij het hek een rij vormen (alleen de afstand); de dressing bij de gast in beeld; fps-meting (geen exclusieve meting gedaan; de doelen zijn alleen lager of gelijk).

## Samen spelen

- **Stadsdressing:** van de wereld van de gastheer (zijn verhaal). Bitmasker in het EXTRA-bericht, de gast bouwt zelf. Later aansluiten: in zijn eerste
  bericht. Een verloren bericht laat de props staan; een save zonder dressing ruimt op met een leeg stukje. Zijn eigen stand blijft zijn dagboek (#429).
  Een oudere gast slaat de tag over. Geen beloning.
- **Dorp en platteland:** voetgangers en verkeer zijn van de wereld; een gast ziet ze via de snapshot.
- **Kroegmuziek, koeien:** lokaal per speler (zoals G44).

## Tests

`multiplayerdressing_test`, `streekat_test`, `audio_luisteraar_test`, `milking_test`, `citydressing_test`, plus coopextra, coopgastlokaal,
multiplayerbussen, coopgaten, simlagen, simambient, trafficrhythm, venuelife, traffic_capacity, hamlet_traffic, dailyrhythm, districtat, ankerpunten,
corpus_label, popstagger, motortraffic_spawn, pedsites, audio_budget/mix/paramwrite/ketenaudit, bikespeaker, radio_graph.
