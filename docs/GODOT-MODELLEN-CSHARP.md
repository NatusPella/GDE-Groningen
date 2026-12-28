# Modelbouwers van JavaScript naar C#

Besluit: [ADR 0116](../.specs-fire/standards/adr/0116-modelbouwers-in-csharp.md). De bouwers van herkenningspunten en
regio-kits gaan per sleutel naar `godot/tools/Gde.Baker/Models`. Wat nog niet om is, komt uit het bevroren
`landmarks.bin`; `game/js` blijft staan.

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

### In C#, gelijk bewezen (7342 modellen, 2.729.319 driehoeken)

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

Stad 2, stad 3 en de lijst van vijfduizend hebben eigen gegevens als ingebouwd `*.json.gz`; het `export.mjs` in dezelfde map
maakt ze opnieuw. Bij de lijst van vijfduizend staat alleen de bouwer van het silhouet in C#: wat `buildDetailGeometry` over
elk pand beslist (hoofdgevel, deur, dak, lagen, hoogte, kleuren) legt `Models/Top5000/export.mjs <wereld>` uit het spel vast.
Dat nog in C# uitrekenen is open; `models` bewijst het dus niet.

Niet meegenomen, omdat de bake ze niet vraagt: het skylineniveau van de kits, de lagere niveaus van de kunst, de
draaiende delen van kinetische kunst en de soort `opvang` (vraagt een capsulevorm).

### Nog uit het bevroren bestand (1017 modellen)

Onafhankelijke pakketten die naast elkaar kunnen (elk een eigen map onder `Models/`):

| Nr | Pakket | Bron | Regels | Sleutels | Modellen | Let op |
|---|---|---|---|---|---|---|
| P1 | Stadshart | `martinitoren`, `martinichurch`, `goudkantoor`, `townhall`, `railterminal`, `euroborg`, `museum`, `forum`, `academiegebouw`, `deraachurch`, `prinsenhof`, `provincehouse`, `peperbus`, `warehouse`, `theatre`, `herooutline` en de tabel in `heroregistry` | ~1700 | `hero:<18 id's>` | 38 | handwerk per gebouw; `fitPlan` uit `herooutline.js` |
| P2 | Erfgoed | `landmarks/heroerfgoed_*.js` | ~1400 | `hero:<254 id's>` | 508 | eerst `heroerfgoed_lib` en de gegevenstabel |
| P3 | Steden buiten de stad | `landmarks/herosteden_*.js` | ~1260 | `hero:steden-*` | 428 | gegevensgedreven |
| P6 | Kerken op kaartpanden | `churchplan.js`, `churchParams` | ~350 | `landmark3d:kit:church`, `landmark3d:kit:chapel` | 25 | de meetkunde staat er al (`Churches.cs`); alleen de parameters uit de omtrek |
| P7 | Losse grote modellen | `landmarks3d.js`, `paddepoel3d.js`, `museum3d.js`, `landmarkmodels.js` | ~2000 | `landmark3d:<naam>` | 18 | handwerk per gebouw |
