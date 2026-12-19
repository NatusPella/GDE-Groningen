# Bomen op hun echte plek (#1460)

Opdracht van de eigenaar: "ook de bomen op de plekken waar die in het echt staan". Spec: `.specs-fire/standards/wereld.md`
(sectie "Bomen op hun echte plek"). Dit doc is de naslag: bronnen, regels, meting en wat de coördinator in de wereldbouw draait.

## Bronnen, in volgorde van zekerheid

| Bron | Wat | Status |
| --- | --- | --- |
| OSM `natural=tree` | losse bomen met `species`, `genus`, `leaf_type`, `height`, `denotation` | lokaal (Geofabrik-extract, `data/cache/province`): 10.303 bomen in de provinciepakketten; de stad heeft daarnaast zijn eigen OSM-laag |
| OSM `natural=tree_row` | rijen (lanen, dijkbeplanting): een boom per 6 m, één soort per rij | lokaal: 731 rijen |
| OSM `landuse=forest`, `natural=wood` | bossen met echte omtrek, met `leaf_type` (naald, gemengd) | lokaal: 20.807 bospolygonen (8.277 ha), 390 natuurbossen (248 ha). `natural=wood` werd niet getekend en niet gevuld; nu is het bos |
| OSM `natural=scrub`, `landuse=orchard`, `landuse=farmyard`, `landuse=residential`, `leisure=park`/`garden`, `landuse=cemetery` | gebieden zonder losse bomen | lokaal: 585 struweel (334 ha), 127 boomgaarden (100 ha), 455 erven (545 ha), 1.639 woongebieden (20.427 ha), 150 parken (2.314 ha) |
| AHN-kroonhoogtemodel (DSM min DTM) | echte boomposities, hoogte en kroonbreedte | **niet lokaal**: `data/world/ahn` heeft alleen de DTM (maaiveld, 25 m per cel, int16). Het DSM kan worden gehaald met `fetch_ahn.py --chm` (zie onder); de code gebruikt het zodra het er is |
| BGT begroeid terreindeel (PDOK) | vlakken van bos, struweel, groen | niet lokaal en niet gehaald: OSM dekt de bossen en het kroonhoogtemodel de losse bomen beter; kan later als extra bron |

De `species`/`genus`-tags van een gemapte boom zaten niet in het extract (`fetch_corridor.py KEEP`); `extract_province.py`
houdt ze nu (`EXTRA_KEEP`). Ze komen pas in de pakketten bij een nieuwe extractie (zie "Wat de coördinator draait").

## De regels

`game/js/builderhooks.js greeneryHook` (bouw-only), met de regels in `game/js/treeplacement.js` en de soorten in
`game/js/greenery.js`. Per tegel, deterministisch (een hash van de positie, nooit `Math.random`): elke bouw en elke speler
heeft dezelfde bomen.

1. **Gemapte bomen** krijgen een soort uit hun tags (OSM-geslacht naar soort, ook els, appel en peer), anders uit de
   omgeving, en een hoogte uit `height`, anders uit het kroonhoogtemodel (de kroon binnen max(2,5 m; 0,6 x de kroonstraal)),
   anders uit de soort.
2. **AHN-kronen** (`scripts/world/canopy_trees.mjs`): lokale maxima van het gladgestreken kroonhoogtemodel boven 3 m, in
   een venster dat met de hoogte groeit (1,2 + 0,06 x h m, 1,5 tot 4 m); kroonstraal uit acht stralen (tot de helft van de
   piek of de volgende kroon); een plat dak (de meeste stralen lopen door, of het meeste rond de piek is even hoog) is geen
   boom. Een kroon die al een gemapte boom is geeft die zijn hoogte; de rest wordt een boom met vlag `ahn` (4), met de gemeten
   hoogte en een soort uit de plek (hoog en smal, kroonstraal < 0,18 x hoogte boven 14 m: populier). Waar een tegel het model
   heeft, gelden de gebiedsregels daar niet: het model heeft de echte bomen.
3. **Gebiedsregels** (zonder model), in deze volgorde:

| Klasse | Regel | Dichtheid (band in de audit) |
| --- | --- | --- |
| bos (`forest`, `natural=wood`) | raster 9 m met verspringing, soort uit `leaf_type` (naald: den), anders beuk, eik, berk, es | 35-135 per ha |
| kerkhof | 18 m met open plekken | 6-40 |
| boomgaard | rijen langs de lange zijde van de hele omtrek, 9 x 6 m, fruitboom 3,5-5,5 m (zomerloof, geen bloesem) | 60-200 |
| erfsingel (`farmyard`) | elke 7 m, 3 m binnen de erfrand, niet langs de weg (erftoegang) en niet langs een tegelsnede; es, eik, esdoorn, els, knotwilg | (langs de rand) |
| struweel | 11 m met open plekken, laag (3,5-7,5 m): els, wilg, berk | 12-90 |
| park, tuin | 22 m en 16 m met open plekken | 1-30, 1-45 |
| achtertuin (`residential`) | raster 18 m, minstens 9 m van een weg (achter het huis), een op de drie plekken | 0,5-12 |

   Nooit op een rijbaan (de halve breedte + 2 m; een AHN-kroon mag tot 0,8 m van de rand, zoals `treeclear.js` een
   straatboom zet), in of binnen 2,5 m van een gebouw (ook een gebouw van de buurtegel dat over de rand reikt: `edgeBuildings`),
   in water of op de oever (1,5 m), binnen 4 m van het spoor, op een andere boom (4 m), in een minigamebaan of op een plek van
   de kaart (`greenery.mjs gameplayClearings`).
4. **Soort per omgeving** (`greenery.js speciesFor`, alleen met de nieuwe velden; de stad houdt zijn oude keuzes): open land
   (minder dan 18 gebouwen in 240 x 240 m) aan een sloot: knotwilg, els, wilg; langs een landweg: populier, es, eik; op en
   bij een erf: es, eik, esdoorn, els, knotwilg; een dorpskerk houdt zijn linden. Altijd zomer: elke soort heeft zomerloof.
5. **De stad** (de stadslaag van `stad_laag.mjs` en de overlaytegels, `FLAG.OVERLAY`): bos en kerkhof gevuld zoals voor
   #1460, parken, tuinen, boomgaarden en achtertuinen alleen met hun gemapte bomen (de minigames, missies en verborgen
   dingen liggen om de bomen die er staan), en uit het kroonhoogtemodel alleen de hoogtes van de gemapte bomen. Zo groeit
   niet wat een eerste bezoek van de webversie laadt: de extra bomen staan in gestreamde tegels.

Nieuwe soorten staan achteraan in `SPECIES` (els 12, knotwilg 13, fruitboom 14), zodat oudere tegels hun soortindex houden.

## Prestatie

- Dezelfde boominstancing (`scene3d.js syncTrees`, `treeDims`, kleur per instantie): een nieuwe soort is alleen data,
  geen nieuwe geometrie, materiaal of draw call. Bomen van een gebied (vlag `fill`) en AHN-bomen in een gebied krijgen de
  verre kroon en de billboard van een bos (`treelodplan.js`).
- Tegelbudget: hoogstens 4095 nieuwe bomen per tegel (de ids van `FILL_GID0`); een volle bostegel stopte al daarop. Geen
  regel staat dichter dan 200 per ha (`MAX_DENSITY_HA`; een bos op 9 m is ~123/ha). Getest in `scripts/treeplacement_test.mjs`.
- Een boom in de tegel: positie in cm (delta-varint), soortindex, hoogte in dm, vlaggen; ~6 bytes per boom na deflate
  (gemeten: 141.020 bomen erbij gaven 0,9 MB). Geheugen in het spel: een boom is `[x, y, s, h, f]`, ~80 bytes per boom; per
  tegel gemiddeld +48 bomen, ~4 kB.

## Meting (19-12, zonder kroonhoogtemodel)

`node scripts/world/boomrealisme_audit.mjs --alle-packs` met `GDE_PROVINCE_SRC` op de pakketten van integratie-0.74
(dezelfde tegelbouw als de provincie, zonder de afleiding van `derive_tiles.mjs`; oude haak tegen nieuwe op dezelfde tegels):

| | voor | na |
| --- | --- | --- |
| bomen (88 pakketten, 2.945 tegels) | 1.010.502 | 1.151.522 (+14%) |
| bytes per tegel (deflate), gemiddeld | 15,2 kB | 15,5 kB (+2,4% totaal) |
| bytes per tegel, max | 213,2 kB | 213,8 kB |
| decodeertijd per tegel in node, mediaan / max | 0,28 / 15,3 ms | 0,27 / 10,8 ms (ruis: geen verschil) |
| tegels op het tegelbudget | | 26 |

De stadspakketten als stadslaag (`--stad`, 237 tegels): 36,8 kB per tegel voor en na (+0,0%), 8 bomen minder (bosbomen die
in een gebouw van de buurtegel stonden). De bestaande wereld (`integratie-0.74/desktop/build/game/world`): 79,5 MB op
schijf, 3.036 tegels, gemiddeld 21,8 kB en max 328,2 kB per tegel, decodeertijd mediaan 0,45 ms, 1.012.674 bomen. Verwacht
na de wereldbouw zonder model: ~1,1 MB meer, ~80,6 MB (+1,4%).

Dichtheid na (bomen die de regels zetten, per ha van de klasse): bos 118,5 over 7.418 ha, kerkhof 19,9, struweel 54,6,
boomgaard 178,6, park 4,6, tuin 21,2, achtertuin 3,8. Bossen gevuld: 99,1% van de steekproefpunten (vrij van weg, water en
huis) heeft een boom binnen 10 m. Nieuwe bomen in een gebouw, in water of op een rijbaan: 0/0/0.

**Met het kroonhoogtemodel (schatting, niet gemeten):** in bos ongeveer even veel bomen als nu, daarbuiten veel meer
(erven, tuinen, lanen die OSM niet heeft). Bij 1.000 tot 1.500 kronen per tegel gemiddeld wordt het 3 tot 4,5 mln bomen en
+11 tot +20 MB (+15 tot +25% wereld; ~6 bytes per boom), binnen de ruimte die de eigenaar gaf (+30 tot +50%); het tegelbudget (4095) begrenst
het. Meet het met de audit op een steekproef voordat de hele provincie wordt gehaald (zie onder).

## Bewijs zonder beeld

- `node scripts/treeplacement_test.mjs`: de regels (dichtheid, determinisme, boomgaard over een tegelrand, erfsingel binnen
  de rand), de kronen op een synthetisch kroonhoogtemodel (drie bomen, geen dak, geen struik; hoogte, kroon, populier), de
  samenvoeging met gemapte bomen, de haak met en zonder model, stad en overlay, het tegelbudget.
- `node scripts/world/boomrealisme_audit.mjs [--packs=6 | --alle-packs | --stad] [--world=<map>]`: deel 1 op de
  OSM-pakketten (de harde regels, de dichtheid per klasse binnen de band, de bosomtrek en -vulling, het aantal bomen tegen
  het aantal AHN-kronen per tegel (band 0,6-1,05, alleen met model), bytes en decodeertijd oud tegen nieuw); deel 2 op een
  gebouwde wereld (aantallen per vlag en soort, de harde regels, de wereldgrootte, bytes per tegel en decodeertijd).
  De bestaande wereld heeft één bosboom in een gebouw (stadstegel 231_584, van voor #1460); de nieuwe bouw zou 0 moeten geven.
- `python scripts/world/fetch_ahn_test.py`: het kroonhoogtemodel in bytes.
- Blijven 0: `tegel_afstand_audit.mjs`, `prop_conflict_audit.mjs --strict`, `hedge_audit.mjs` (draait de coördinator op de
  nieuwe wereld).

## Wat de coördinator draait

1. **Extract opnieuw** (de soorttags van losse bomen), ~10 tot 20 min:
   `python scripts/world/extract_province.py` (pyosmium; daarna dezelfde `--near`-stroken voor de buren als bij de vorige
   extractie). Overslaan mag: dan komt de soort uit de omgeving.
2. **Kroonhoogtemodel (optioneel, eerst een steekproef)**: `python scripts/world/fetch_ahn.py --chm --tiles 234_581,240_590 --fetch`
   (2 aanvragen per tegel bij PDOK, openbare AHN, CC0; geen spelergegevens), dan
   `node scripts/world/canopy_trees.mjs` (kronen per tegel) en `node scripts/world/boomrealisme_audit.mjs --alle-packs`
   (de AHN-band). Klopt het: `python scripts/world/fetch_ahn.py --chm --province --fetch` (ca. 3.000 tegels, 6.000 aanvragen,
   een paar GB GeoTIFF in `data/cache/ahn`, 750 MB rasters in `data/world/ahn_chm`; het TIFF-decoderen in Python duurt enkele
   seconden per raster: reken op 5 tot 10 uur, hervatbaar). Alles gitignored, alleen bouwdata.
3. **Wereldbouw**: de gewone stage (`cd desktop && node build.mjs`, of `world-build.yml`, ca. 45 tot 60 min): `build_province.mjs`
   pakt het model vanzelf op (`--zonder-ahn-bomen` laat het weg, `--bomen-oud` bouwt de bomen als voor #1460).
4. **Daarna**: `node scripts/world/boomrealisme_audit.mjs --world=desktop/build/game/world`, `tegel_afstand_audit.mjs`,
   `prop_conflict_audit.mjs --strict`, `greenery_test.mjs` en `province_test.mjs`; beeld (bos, boomgaard, erf, laan) is nog
   niet bekeken.

## Samen spelen

De bomen zitten in de wereldtegels en komen deterministisch uit de bron: elke speler laadt dezelfde tegels en ziet dezelfde
bomen. Geen bericht, geen hostrecht, niets per speler. `treeplacement.js` staat als bouw-only onder `nietCoopRelevant` in
`scripts/coop_coverage.json`.

## Open

- BGT begroeid terreindeel als extra bron voor bosranden en struweel.
- De straatdetaillaag (`streetdetail.js`, #1353) zet bij een afgelegen erf een windhaag 9 m van de muren; de erfsingel van
  #1460 staat langs de rand van het erf. Waar het erf klein is kan een boom in de haag staan (een echte singel is zo); nog niet
  in beeld bekeken.
- Kroonbreedte uit AHN wordt nu alleen voor de soortkeuze gebruikt; de getekende kroon volgt uit soort en hoogte
  (`treeDims`). Een eigen kolom kost ~1 byte per boom.
