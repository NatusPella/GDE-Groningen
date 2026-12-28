# Modelbouwers van JavaScript naar C#

Besluit: [ADR 0116](../.specs-fire/standards/adr/0116-modelbouwers-in-csharp.md). De bouwers van herkenningspunten en
regio-kits gaan per sleutel naar `godot/tools/Gde.Baker/Models`. Alle modellen worden in C# gebouwd; wat verder
nog uit `landmarks.bin` en `game/js` komt staat onderaan. `game/js` blijft staan.

## Fundament

| Bestand | Wat |
|---|---|
| `Jm.cs`, `FdLibm.cs` | wiskunde als in V8: `Sin`, `Cos`, `Atan2`, `Round`, `Hypot`, `Hash2`, `Mulberry32` |
| `Colour.cs` | wereldpalet (sterkte 0,4), sRGB naar lineair en terug, oppervlaktecode per materiaalgroep |
| `Vectors.cs` | `V3`, `V2`, `Matrix4` (compose, vermenigvuldigen, determinant) |
| `Kits/KitBuilder.cs` | de helpers van de kits (dak, raam, kegel, gedraaide vormen) |
| `Shapes.cs` | three.js r160: box, vlak, cirkel, cilinder, kegel, bol, torus, icosaëder |
| `GeoBuilder.cs` | `GeoBuilder` van `pixelart3d.js` zonder uv |
| `HeroBuilder.cs`, `HeroKit.cs` | `herokit.js` volledig: massieven, raamwanden, gevels, daken, torens, `RectBox`, `FarBlock` |
| `ModelRegistry.cs`, `ModelCheck.cs` | registratie per sleutel, invoer lezen, vergelijken |

## Werkwijze voor een pakket

1. Maak een eigen map onder `Models/` met een klasse die `IModelPackage` implementeert. Die wordt vanzelf gevonden;
   er is geen gedeelde lijst.
2. De invoer van een model staat in `godot/data-src/landmarks/inputs.json.gz`, per modelnummer. Een hero-model geeft
   `id`, `far`, `level` en `P` (`len`, `wid`, `h`, `rects`, `rk`, `passage`); registreer met `models.Hero(...)`.
3. Staan gegevens van een bouwer in JavaScript-tabellen (erfgoed, steden, stad2), zet die dan over als C#-gegevens,
   of laat `hero_export.mjs` ze in de invoer meeschrijven.
4. Registreer een sleutel pas als deze opdracht voor die sleutel niets meer meldt:

       dotnet run --project godot/tools/Gde.Baker -c Release -- models --only=hero:martinitoren

   `models --list` geeft per sleutel het aantal modellen, driehoeken en of hij uit C# of uit het bestand komt.
5. Volgorde van de aanroepen is uitvoer: driehoeken worden in volgorde vergeleken (per materiaalgroep). `yield` in de
   JavaScript heeft geen betekenis. `Array.sort` is stabiel: gebruik `OrderBy`. Bij verschil in het laatste bit:
   controleer of er nergens `Math.Sin`, `Math.Cos` of `Math.Round` staat.

`hero_export.mjs` opnieuw draaien kan alleen met de wereld waaruit het bestand kwam, wil het byte voor byte gelijk
blijven: de releasebouw (`desktop/build/game/world`) gaf op 28-12 exact het vastgelegde bestand.

## Inventaris

8359 bevroren modellen. Regels zijn JavaScript-regels onder `game/js`, inclusief gegevenstabellen.

### In C#, gelijk bewezen (8359 modellen)

| Onderdeel | Map | Bron | Modellen |
|---|---|---|---|
| Provinciefamilies (16) | `Models/Province` | `landmarks/heroprovincie_*.js` | 326 |
| Regio-kits, alle soorten in de wereld | `Models/Kits` | `landmarkkit.js`, `provincekits.js` | 1284 |
| Kitgebouwen op kaartpanden (school, fabriek, flat, boerderij, silo, museum, kroeg, gemaal, sporthal) | `Models/Kits` (`TileKits`, `LandmarkParams`) | `landmarks3d.js` (`kitBuilder`), `landmarkParams` | 1003 |
| Kunstroute | `Models/Art` | `kunst/kunstmodels.js` | 100 |
| Stad 2 | `Models/City2` | `landmarks/herocity2_*.js` | 438 |
| Stations | `Models/Stations` | `landmarks/herostations_*.js`, `stationkit.js` | 38 |
| Stad 3 (vijf kantoorgebouwen) | `Models/Stad3` | `landmarks/stad3*.js` | 10 |
| Markten | `Models/Markets` | `marktgebouwen.js` | 139 |
| Lijst van vijfduizend (silhouet) | `Models/Top5000` | `top5000.js` (laag `basis`) | 4004 |
| Stadshart (P1) | `Models/City` | Martinitoren, stadhuis, station, Forum en de rest, met `herooutline.js` | 38 |
| Kerken en kapellen op kaartpanden (P6) | `Models/Kits` (`ChurchPlan`, `LandmarkParams.Church`) | `churchplan.js`, `churchParams` | 25 |
| Losse grote modellen (P7): Paddepoel en Bouwpakhuis | `Models/City` (`CityShops`) | `paddepoel3d.js`, `landmarks3d.js` | 18 |
| Erfgoed (254 sleutels) | `Models/Heritage` | `landmarks/heroerfgoed_*.js` | 508 |
| Steden buiten de stad (211 sleutels) | `Models/Towns` | `landmarks/herosteden_*.js` | 428 |

Stad 2, stad 3 en de lijst van vijfduizend hebben eigen gegevens als ingebouwd `*.json.gz`; het `export.mjs` in dezelfde map
maakt ze opnieuw uit `game/js`.

De gegevenstabellen van erfgoed en steden schrijft `model_data_export.mjs` als C# (`HeritageData.cs`, `TownData.cs`).

Niet meegenomen, omdat de bake ze niet vraagt: het skylineniveau van de kits, de lagere niveaus van de kunst, de
draaiende delen van kinetische kunst en de soort `opvang` (vraagt een capsulevorm).

`models` op 28-12: 8359 van 8359 gelijk (3855546 driehoeken, 809 sleutels, `loadedFromCode` 8359).

## Wat nog JavaScript of het bevroren bestand vraagt

De driehoeken van elk model komen uit C#. De bouw van de wereld is daarmee nog niet vrij van JavaScript.

### `landmarks.bin` en `inputs.json.gz` (uit `hero_export.mjs`)

`Heroes.Load` leest uit `landmarks.bin` nog: het aantal modellen, per model de vlaggen (kozijnen en deuren, tweezijdig),
de plaatsingen (plek, hoogte, hoek, model dichtbij en ver), de vervangen panden (`skipped`) en wat de lijst van
vijfduizend aan een pand verandert (`listed`: kleuren, lagen, hoogte, nok, dak, ritme). De driehoeken erin worden
overschreven en dienen alleen als referentie voor `models`. `inputs.json.gz` geeft elke C#-bouwer zijn invoer (maten `P`,
kitparameters, pand en omtrek).

Overzetten betekent `hero_export.mjs` en `kit_export.mjs` in C#: de registers van de hero-modellen, `footprintOf`,
`sanitizeFootprint`, `capBuilding`, `reshapeHomeTowerRow`, de kitlijst van het land (`ommelandlandmarks.js`,
`countryfield.js`, `provincekits.js`), de kunstroute en de koppeling van de top-5000-lijst aan panden.

### Het besluit van de pandgenerator (`top5000.json.gz`, uit `Models/Top5000/export.mjs`)

Per pand legt de export vast: diepte, nok, hoogste punt, plat of niet, midden en maten, muur- en dakkleur,
verdiepingshoogte en -aantal, hoofdgevel, deurplek en dakframe. Dat beslist `buildDetailGeometry` in
`models3d_buildings.js`, en het hangt af van de hele kaart: buurpanden (gemene muren), straten (voorgevel), winkel- en
poiplekken, dakvormen, monumentgebieden en verhaalgevels. De importketen van dat bestand is 308 modules en ongeveer
59.500 regels (met gegevens, inclusief takken die het silhouet niet raken). Niet overgezet: een deelport die niet op
4004 panden gelijk uitkomt, is niet te bewijzen. `BuildingRules.cs` en `RoofPlan.cs` van de bake doen iets vergelijkbaars,
maar geven niet dezelfde uitkomst als eis. Wie dit oppakt: eerst `top5000For` en `top5000Depth`, dan `outwardEdges` en
`markPartyWalls`, `facadefront.js`, en als laatste het dakframe (`roofwings.js`, `addPitchedRoof`); vergelijk per veld
met de vastgelegde plannen.

### De rest van de bake (`bake.sh`)

| Stap | JavaScript |
|---|---|
| `--js-world` | de gebouwde wereld van het JavaScript-spel (`desktop/build.mjs`) |
| `Program.cs` → `scenery_export.mjs` (met `street_export.mjs`, `sign_faces.mjs`) | straatmeubilair, borden, winkelnamen, jachthavens |
| `Program.cs` → `detail_export.mjs` | perrons, horeca, parkeren, zee en de overige wereld |
| `BuildingRules` (`--game`) | gegevens uit de map `game` |
| `scripts/bake_interiors.sh` → `tools/interior-bake/bake.mjs` | interieurs |

Alle stappen vragen Node; de modelbouwers zelf niet. De gegevensexports (`model_data_export.mjs` en de `export.mjs` onder
`Models/`) draai je alleen opnieuw als de tabellen in `game/js` wijzigen.
