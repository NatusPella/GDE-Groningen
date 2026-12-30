# Godot-wereldbouw zonder JavaScript

Doel (eigenaar, 28-12): `godot/scripts/bake.sh` hangt niet meer af van JavaScript uit `game/js`. Besluit en
afgewezen alternatieven: [ADR 0112](../.specs-fire/standards/adr/0112-bake-zonder-javascript.md).

## Inventaris

### Tijdens de bake

| Stap | Script | Gebruikt uit de JavaScript-kant | Uitvoer | Stand |
|---|---|---|---|---|
| Wereld samenvoegen | `tools/Gde.Baker/world_export.mjs` | `gdt.js` | `index.json`, pakketten | om: `WorldExport.cs` |
| Grondkleur, wegdek, hekken (gepinde tegels) | `scripts/world/groundcolor_bake.mjs` via de stap hierboven | `gdt.js`, `groundcolor.js`, `bakedao.js`, `polygon.js`, `rdnew.js` | in de tegels | om: `GroundColourBake.cs`, `TileBlob.cs`, `Jpeg.cs` |
| Herkenningspunten | `Heroes.cs`, `Framing.cs` | per sleutel in C# (`Models/`, ADR 0116), de rest bevroren gegevens (`godot/data-src/landmarks/`) | driehoeken per pand | om; verversen met `hero_export.mjs` en `kit_export.mjs` (niet in de bake) |
| Winkels, winkeltypen, wegwijzers, jachthavens, bordenvlakken | stap "scenery" van de baker | alleen gegevens (`data-src/scenery/`, `facilities.json`, `shopplaces.json`, `marinas.json`, `wegwijzers.json.gz`) | in het scenerybestand | om: `SceneryExport.cs`, `Shops.cs`, `SignBoards.cs`, `Earcut.cs`, `RdNew.cs` |
| Verkeersborden (plaatsing), plaatsnaamborden, vestingdecor | stap "scenery" van de baker | alleen gegevens (`data-src/scenery/signs.json`, `game/data/mapillary_borden.json.gz`, `facilities.json`) | in het scenerybestand | om: `SignExport.cs`, `SignRules.cs`, `SignRoads.cs`, `SpeedLimit.cs`, `Mapillary.cs`, `MonumentDecor.cs` |
| Straatmeubilair (detail, rommel, wegwerken, straatbeeld) | stap "scenery" van de baker | alleen gegevens (`game/data/`, `facilities.json`) | straatsoorten, wegwerken en een binair straatbestand | om: `StreetExport.cs`, `StreetFurniture.cs`, `StreetDetail.cs`, `StreetClutter.cs`, `StreetClutterRoads.cs`, `Hedges.cs` |
| Details | `Detail*.cs` (was `detail_export.mjs`) | niets; vaste vormen staan bevroren in `models/` | driehoeken, `rotors.json`, `flats.json` | om: helemaal C# |
| Interieurs | `scripts/bake_interiors.sh` | niets meer; de tabellen van de herkenningspunten staan in `own_models.json` | `interiors/` (hangt van de wereld af) | om: `Gde.Baker interiors`, zie [GODOT-INTERIEUR-CSHARP.md](GODOT-INTERIEUR-CSHARP.md) |

De baker zelf (C#) leest uit `game/` alleen gegevensbestanden (`data/`, `facilities.json`), geen code.

### Verkeersborden uitdunnen

Na de regels en de straatbeelden voegt `SignThinning.cs` borden samen: per richting één bord van een soort binnen 25 m
(12 m voor B- en C-borden), één paal per 5 m met de borden onder elkaar en hooguit drie borden per paal. Spoor-,
hectometer- en snelwegborden blijven staan. Gemeten op 30-12 op de hele kaart: 46.499 borden op 45.603 palen werd
41.327 op 35.584; palen met meer dan tien palen binnen 25 m: 3.959 werd 228; drukste plek: 53 werd 18. Met
`signs ... --unthinned` (zoals `signs_equivalence_test.sh`) blijft het uitdunnen weg.

## Straatmeubilair

Sinds 29-12 in C#; `scenery_export.mjs` en `street_export.mjs` zijn weg. De regels hebben elk een vergelijking met de
module van de game op dezelfde rijen uit echte tegels (`bash godot/scripts/street_equivalence_test.sh <JS-wereld>`),
zonder toleranties: straatdetail over de hele provincie (1.647.727 stukken), de meubilairregels (429.539) en de losse
rommel op 73 steekproeftegels (61.993), alle met 0 verschillen.

Het hele straatbestand is niet gelijk aan dat van het script. Gemeten op 29-12 (script / C#): 1.995.784 / 1.994.359
stukken, 8.015 alleen in het script en 6.590 alleen in C#; wegwerken 169.040 / 169.076 (ongeveer 1.300 vangrailstukken
anders, meest 1 tot 7 cm verschoven). Twee runs van het script zelf verschillen ongeveer 600 stukken. Oorzaken, op
drie tegels nagegaan (invoer van beide kanten naast elkaar):

- **BGT-hekken.** Die rijen hebben geen gid. Het spel houdt rijen op gid bij (`tileworld.js`), dus van alle hekken
  zonder gid komt er maar een in de kaart. C# houdt ze allemaal, en laat daarom het verzonnen tuinhek of de tuinhaag
  weg waar al een echt hek staat (de bake tekent die hekken uit de tegels). Vandaar minder `GardenHedge` (-462),
  `PicketFence` (-154), `IndustrialFence` (-105) en `SiteFence` (-48). Bewuste afwijking.
- **Volgorde.** Wegen, water, gebouwen en bomen zijn gelijk, maar komen in een andere volgorde dan uit het raster van
  het spel. De rommel trekt zijn toevalsgetallen in die volgorde, dus peuken, blikjes, containers en banken staan deels
  op een andere plek, in vrijwel dezelfde aantallen.
- Op een van de drie tegels had C# een fietspad als brug met hoogteprofiel en het spel niet. Niet uitgezocht; `Railing`
  wijkt 232 stuks (0,2%) af.

Nog niet in beeld bekeken.

### Buiten de bake: uitvoer staat al bevroren in git

Deze scripts draaien alleen als de maker de gegevens wil verversen; de bake en het spel lezen alleen het resultaat:
`tools/{story,life,province,ui,flat-bake,vehicle-bake,wardrobe-bake}/`, `data-src/scenery/export.mjs` (bordencatalogus en winkeltypen), `tools/js-export-fixture.mjs` en
`data-src/*/{export,extract,*}.mjs`. Ze gaan weg als de JavaScript-game niet langer de bron van die inhoud is.

### Alles wat de Godot-bouw, -bake, -test en -release nog van `game/js` nodig heeft (29-12)

Nagegaan met de importgraaf van elk script uit `bake.sh`, `play.sh`, `package.sh` en de `godot-*`-workflows, en door
de C#-tests te draaien met `game/js` tijdelijk weggehaald (1550 geslaagd, 0 mislukt).

| Waar | Wat | Gevolg zonder `game/js` | Nodig om het los te maken |
|---|---|---|---|
| De bronwereld (`desktop/build.mjs` + `scripts/world/`, ook via `play.sh` en de wereld-artifact van CI) | ongeveer 2100 modules | geen nieuwe wereld | C#-wereldbouwer P10 tot en met P13 ([GODOT-WERELDBOUW-CSHARP.md](GODOT-WERELDBOUW-CSHARP.md)) |
| `scripts/spec_check.mjs`, `scripts/text_audit.mjs`, `scripts/lib/ds3_regels.mjs` (CI-poorten, ook `godot.yml`) | lezen bronbestanden van de game voor tellers en teksten | poorten falen of tellen niets | de specs en controles opschonen bij het verwijderen |
| Verversgereedschap (niet in de bake): `hero_export.mjs`, `kit_export.mjs`, `models_export.mjs`, `model_data_export.mjs`, `tools/*/`, `data-src/*/*.mjs`, `godot/scripts/menu_icons.mjs` | de modelbouwers en gegevens van de game | de bevroren uitvoer is dan de bron | niets, of het gereedschap weghalen |

Los sinds 29-12: de C#-tests (vergelijkingen met de game slaan zich over als `game/js` weg is) en
`scripts/world/aerialphoto.mjs` (eigen kopie van het tegelraster, bewaakt door `scripts/aerialphoto_test.mjs`) en
`scripts/update_manifest.mjs` (`scripts/lib/releaseversion.mjs`, bewaakt door `scripts/releaseversion_test.mjs`).

### Borden vergelijken

`bash godot/scripts/signs_equivalence_test.sh <JS-wereld>` draait het script van voor de port en de C#-regels op dezelfde
wereld en vergelijkt ze (`Gde.Baker compare-signs`, tolerantie 5 cm en 0,02 rad). Alleen een verschil dat niet in
`tools/Gde.Baker/signs-known-differences.txt` staat, laat de test falen. Met de hand: `Gde.Baker signs <JS-wereld> <uit.json>`.

Gemeten op 29-12 op de provinciewereld (script / C#): borden 26.789 / 26.784, plaatsnaamborden 7.688 / 7.686,
vestingdecor 71 / 71, straatbeeldtellers gelijk. Verschillen: 22 borden weg en 17 erbij (overwegen: een andere weg bij de
kruising bepaalt de limiet en dus J10 met of zonder bakens; B6, B1, J32 en L8 bij knooppunten), 14 plaatsnaamborden weg en
12 erbij (een andere van twee wegen binnen 30 m krijgt het bord) en 1 vaandel 1,3 m verschoven. Vermoedelijke oorzaak is de
volgorde waarin het spel tegels laadt en vasthoudt; dat is niet per geval nagegaan. Het script verschilt tussen twee eigen
runs ook (13 verschillen, onder meer bij overwegen).

Straatmeubilair na het uitkleden van het script: 1.995.720 stukken in het oude, 1.995.727 in het nieuwe, 760 records anders,
wegwerken gelijk (169.040). Twee runs van het oude script: 1.995.720 en 1.995.776, 768 records anders.

Het oude script bouwde de knooppunten uit de wegen van het eerste blok, zodat de borden van de knooppuntregels daarbuiten
ontbraken. De C#-bouw doet dat sinds 29-12 per blok: 46.325 borden in plaats van 26.784 (19.578 erbij, 37 weg), vooral B1,
B6, snelheidsborden, C2/C3, L8 en D1; plaatsnaamborden, vestingdecor en echte borden uit straatbeelden gelijk, geen nieuwe
dubbele borden. Nog niet in beeld bekeken. De vergelijking met het script gebruikt `--first-block-junctions`.

Wat uit `game/` zelf gelezen blijft worden zijn gegevens en bestanden (`data/`, `facilities.json`, `shopplaces.json`,
`marinas.json`, `stad.json`, `audio/`, `fonts/`, `models/`, `img/laad`). Die map mag dus niet in zijn geheel weg.

Bij `package.sh` draait alleen `audio_diet.mjs` (en `zip.mjs`, `data_parts.mjs` voor Android): los van `game/js`.

## Volgorde

1. Wereld samenvoegen en grondkleur (gedaan).
2. Winkels, wegwijzers, jachthavens, bordenvlakken, verkeersborden en straatmeubilair (gedaan).
3. `detail_export.mjs`, per systeem: eerst het systeem in C#, dan uit de `.mjs` halen (gedaan, het script is weg).
4. Herkenningspunten (gedaan, ADR 0118): bevroren, met kozijnen en deuren in C#. De modelbouwers gaan daarna per sleutel naar C# (ADR 0116, [GODOT-MODELLEN-CSHARP.md](GODOT-MODELLEN-CSHARP.md)).
5. Interieurs.

Stap 3, eerste deel (byte-gelijk met `--only=pitches,squares,sea` op de provinciewereld, ook `flats.json`): `DetailPitches.cs`,
`DetailSea.cs` en het plein in `DetailParts.cs`. Vergelijken kan met `Gde.Baker detail-parts <JS-wereld> <bestand>`.

Stap 3, tweede deel (byte-gelijk met `--only=barriers,farprops,horeca,waterspots`, ook `rotors.json`):
`DetailKits.cs`, `DetailSpots.cs`, `DetailFarProps.cs` en `DetailData.cs` (namen en afzettingen overgenomen uit
`horecanamen.js` en `roadclosuresdata.js`). `DetailMap.cs` beantwoordt de kaartvragen zoals het spel dat doet: het
rooster van `spatialgrid.js`, droge kruisingen (`markDryRoad`), dubbel ingetekend water (`waterdupes.js`) en gerepareerde
slootlinten. Een volgend systeem vraagt de kaart daar.

Stap 2 tot en met 5 is veel werk: de importgraaf van elke exporter loopt door honderden modules van `game/js`.

## Bewijs per stap

Script en C#-stap draaien op dezelfde gebouwde wereld, elk in een eigen map onder `.scr`, en de uitvoer wordt
vergeleken: bestanden op hash; tegels op de uitgepakte inhoud (`raw`, `hash` in `index.json`), omdat Node en .NET
anders comprimeren; meshes op hoekpunten en kleuren. Pas daarna gaat het script weg.

Stap 3, derde deel. Vergeleken met de delen uit een hele run van het script (per deel weggeschreven), alle byte-gelijk:
landplekken en perrons (`DetailPlatforms.cs`; de perrons van de landhaltes, die `stationtravel.js` aan de kaart
toevoegt, maakt `DetailStations.cs`), parkeerterreinen (`DetailParking.cs`, met de oorknipper van three.js in
`Earcut.cs` en `facilities.json` in `DetailFacilities.cs`), garages (`DetailGarages.cs`), sluizen
(`DetailSluices.cs`), vliegvelden (`DetailAirfields.cs`), en de scheepswerf en het skatepark als bevroren model
(`DetailModels.cs`, `models/*.gdc.gz`: ze kijken niet naar de kaart). De spoordekken gaven geen driehoeken en zijn
uit het script.

Straatnaambordjes (`DetailStreetNames.cs`): welk van twee nabije einden het bord krijgt, hangt van de volgorde van de
wegen af. Het spel houdt ze in één raster: eerst de vaste stad op id, dan de overlayrijen, dan wat binnenstroomt. Met de
volgorde die het script zelf had, is de C#-uitvoer byte-gelijk. De eigen volgorde van C# komt daar niet helemaal op
uit, omdat die van het script ook afhing van wat zijn tegelcache nog vasthield (twee runs verschillen ongeveer 20
bordjes): 8741 tegen 8755 bordjes, ongeveer 230 op een andere hoek van dezelfde straat (eerder ongeveer 640).

Stap 3, vierde deel: het dak van Paddepoel, de boerenerven, de weegbrug, het carbidveld, de padelbanen en discgolf.
De vaste vormen staan per onderdeel in `models/*.gdm.gz` (een keer met de bouwers van het spel gemaakt); welke
onderdelen er staan en waar, beslist C# op de kaart (`DetailPlaces.cs`, `DetailSport.cs`). Gelijk aan een hele run van
het script (hoekpunten op twee decimalen en kleuren).

Stap 3, laatste deel. `detail_export.mjs` is weg.

- Reclameborden, plaquette en Peerd (`DetailFlavour.cs`): gelijk aan het script.
- Kaartautomaten en seinpalen (`DetailRail.cs`): gelijk, behalve 26 palen die het script op de dubbele reliëfhoogte
  zette (0,1 tot 1,5 m).
- Sfeerlaag (`DetailAtmosphere.cs`, `DetailModelBuilder.cs`): alle driehoeken van het script, plus de blauwe
  voetbrug (H.N. Werkmanbrug), die het script wel plande maar nooit wegschreef.
- Kades (`DetailQuays.cs`): kademeubilair, riet en woonboten. Ongeveer 1 tot 2% van de driehoeken wijkt af: bij water
  dat zowel vast als gestreamd in de kaart staat, kiest C# op een paar plekken een andere oeverindeling. Muren,
  oevervlakken en brugdekken zaten niet in de uitvoer van het script.
- Snackautomaten: nu op de eigen plekken van het spel (de snackrijen van `data-src/places/points.json` en de
  stadsstations), 99 in plaats van de 10 van het script.

Nog niet bekeken in beeld. Het Godot-spel tekent snack- en kaartautomaten ook zelf (`VendingView.cs`,
`FolkView.cs`); of de gebakken exemplaren blijven, is nog te beslissen.

De vaste vormen in `models/` maak je opnieuw met `node tools/Gde.Baker/models_export.mjs <gebouwde wereld>`.

## Bewijs per stap

Script en C#-stap draaien op dezelfde gebouwde wereld, elk in een eigen map onder `.scr`, en de uitvoer wordt
vergeleken: bestanden op hash; tegels op de uitgepakte inhoud (`raw`, `hash` in `index.json`), omdat Node en .NET
anders comprimeren; meshes op hoekpunten en kleuren. Pas daarna gaat het script weg.
