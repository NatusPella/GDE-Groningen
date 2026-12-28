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

8359 bevroren modellen. Regels zijn JavaScript-regels onder `game/js`.

| Pakket | Bron | Regels | Sleutels | Modellen | Stand |
|---|---|---|---|---|---|
| Provincie (16 families) | `landmarks/heroprovincie_*.js` | ~900 | `hero:fam:*` | 326 | in C#, gelijk bewezen (205.244 driehoeken) |

Onafhankelijke pakketten die naast elkaar kunnen (elk een eigen map onder `Models/`):

| Nr | Pakket | Bron | Regels | Sleutels | Modellen | Let op |
|---|---|---|---|---|---|---|
| P1 | Stadshart | `martinitoren`, `martinichurch`, `goudkantoor`, `townhall`, `railterminal`, `euroborg`, `museum`, `forum`, `academiegebouw`, `deraachurch`, `prinsenhof`, `provincehouse`, `peperbus`, `warehouse`, `theatre`, `herooutline`, `heroregistry` (`farTower`) | ~1700 | `hero:<18 id's>` | 38 | handwerk per gebouw; `fitPlan` uit `herooutline.js` |
| P2 | Erfgoed | `heroerfgoed_*.js` | ~1400 | `hero:<254 id's>` | 508 | eerst `heroerfgoed_lib` en de gegevenstabel |
| P3 | Steden buiten de stad | `herosteden_*.js` | ~1260 | `hero:steden-*` | 428 | gegevensgedreven |
| P4 | Stad 2 | `herocity2_*.js` | ~1030 | `hero:s2_*` | 438 | gegevensgedreven |
| P5 | Stad 3 en stations | `stad3*.js`, `herostations_*.js`, `stationkit.js` | ~1350 | `hero:stn-*`, stad3 | ~48 | |
| P6 | Regio-kits: kerken | `landmarkkit.js`, `churchplan.js` | ~1300 | `kit:church`, `kit:chapel`, `kit:tower` | 700 | `p` in de invoer is al voorbereid; let op `setKitList` (buren) |
| P7 | Regio-kits: overig | `landmarkkit.js`, `provincekits.js` | ~1000 | `kit:<mill, farm, castle, ...>` | 584 | na het gedeelde deel van P6 |
| P8 | Oudere modellen | `landmarks3d.js`, `paddepoel3d.js`, `museum3d.js`, `landmarkmodels.js` | ~2800 | `landmark3d:*` | 1046 | industrie en scholen (695) zijn generiek: begin daar; `endWindows` van `hero_export.mjs` voor de flat van het verhaal |
| P9 | Markten | `marktgebouwen.js` | ~970 | `markt:*` | 139 | `ring` en `b` in de invoer; randen volgens `edgesOf` in `hero_export.mjs` |
| P10 | Lijst van vijfduizend | `models3d_buildings.js`, `top5000*.js` | ~3100 | `top5000:*` | 4004 | grootste en meest verweven; alleen de tak `top5000Basis` is nodig |
| P11 | Kunstroute | `kunst/kunstmodels.js`, `kunstdata.js` | ~600 | `art:*` | 100 | eigen zaad (`hash`, `Math.imul`); `Quaternion.setFromUnitVectors` moet erbij |

De regelaantallen van P1 en P6 tot en met P11 tellen gedeelde code mee en zijn schattingen.
