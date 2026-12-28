# 0111 - Er is één wereld: de provincie; de stad is een plek daarin

- **Status:** besloten (eigenaar, 27-12: "Er is 1 wereld, de provincie")
- **Datum:** 2026-12-27
- **Spec:** `godot/tools/Gde.Baker/WorldExport.cs`, `godot/src/Gde.World/NavStreaming.cs`,
  `godot/src/Gde.World/WorldData.cs`, `godot/tests/Gde.Tests/OneWorldTests.cs`
- **Gerelateerd:** [0104](0104-gebakken-tegels-gtl.md), [0110](0110-dedicated-server-is-het-spel-headless.md)

## Context

De port had één baker en één streamer, maar ook twee uitvoermappen (`data/city`, `data/provincie`) waarvan het spel er
een koos, een stadsstand in de bake en de exporters, twee indices die elk systeem zelf samenvoegde (soms maar half: het
platteland miste de stadstegels, kamers van de provincie werden onder een andere naam gezocht dan gebakken) en
stadstegels zonder grondkleur uit de luchtfoto.

## Besluit

- De bake schrijft altijd alles naar `godot/data/wereld`: de wereld met één `index.json`, de gebakken tegels en de
  interieurs. Het spel, de server, de tests, het pakket en CI lezen alleen die map.
- De eerste bakstap (`WorldExport.cs`, zie [0112](0112-bake-zonder-javascript.md)) voegt de twee indices van de JavaScript-bouw samen en geeft de tegels zonder
  grondkleur dezelfde afleiding als alle andere, op de kopie. De bronwereld wordt alleen gelezen.
- Tegels hebben geen soort. Wat bij het begin in het geheugen staat (wegennet, kaart, panden, water) is een afstand tot
  de Grote Markt (`WorldIndex.CoreM`), geen lijst stadstegels.
- Een ontwikkelaar mag een proefgebied bakken (`bake.sh --proefgebied=`): dezelfde code en map, minder tegels, gemerkt
  in `manifest.json`; `package.sh` weigert het. Er is geen andere deelverzameling.
- Is de wereld niet compleet, dan zegt het spel dat in gewoon Nederlands; er is geen terugval.
- Plekregels blijven (in de binnenstad meer klinkers, scènes en geluiden van de stad, kademuren langs het water van de
  bebouwde tegels van de JavaScript-bouw): dat is inhoud over een plek, geen tweede systeem.

## Afgewezen

- **De twee indices houden en overal samen lezen:** elk systeem doet het dan opnieuw, en liep al uiteen.
- **De stadstegels in de JavaScript-bouw veranderen:** die houdt ze klein voor de start van het spel en de webversie.
- **Terugvallen op alleen de stad** als de provincie ontbreekt: een ander spel zonder dat iemand het merkt.

## Gevolgen

- Een bake duurt voor iedereen zo lang als de hele provincie, en vraagt Node, three.js en de luchtfotocache
  (`data/cache/luchtfoto` of `GDE_AERIAL_DIR`; CI haalt de ontbrekende foto's bij PDOK op, constitutie 4j).
- Bij het begin staan meer tegels in het geheugen dan de oude vastgepinde set.
