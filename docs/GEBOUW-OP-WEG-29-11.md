# Gebouw op de weg (29-11)

Melding van de eigenaar: "Op de Dierenriemstraat staat er een gebouw over de weg." Dit document legt vast wat de kaartdata zegt, welke audit erbij hoort en wat nog niet in beeld is gezien.

## Uitkomst in het kort

- **De Dierenriemstraat (Paddepoel) heeft in de kaartdata geen gebouw op de rijbaan.** Acht wegstukken (zeven autowegen van 6,5 en 8 m en een voetpad van 1,8 m) lopen van (-1088, -785) tot (-1342, -1299). De twee dichtstbijzijnde gebouwen (flats, gid 7858 en 7851, rand 2,5 en 2,9 m van het voetpad) liggen buiten alle rijbanen; geen gebouw komt binnen 2,5 m van een rijbaanrand.
- **De enige echte overkluizing bij de straat is de parkeergarage onder het Huis van Groningen** (OSM 749915414, 70 m hoog, hier h 22,8 in de footprint, hm 70,5). De dienstwegen vanaf de Dierenriemstraat (OSM 1036788155 en buren, Pleiadenlaan 4) lopen door de garage; `passages.js` knipt daar vier doorgangen (breedte 1,8 en 1,1 m, 39 m langste). Het is het hoogste gebouw van de stad boven een autoweg (de rest is hooguit 16 m). Als de eigenaar dit bedoelt, is het een bedoelde overkluizing (de garage heeft een inrit aan de Dierenriemstraat), geen fout in de footprint.
- **Geen correctie gedaan.** De data bevat geen duidelijke fout bij de Dierenriemstraat; een patch op `game/mapextras.json` zou raden zijn. Wat de eigenaar precies zag moet in beeld worden bevestigd (zie "Niet gezien").
- **In de hele stad (79.285 gebouwen, 18.469 wegen) is er één zwaar geval:** een hoek van 12 m2 van een gebouw aan de Boumaboulevard (OSM 220623674, living_street van 5 m; 2,3 m in de halve rijbaan). Te klein om een gebouw of een weg voor aan te passen; staat als bekend in de test.

## De audit

```
node scripts/world/building_on_road_audit.mjs [--world <map>] [--min 6] [--overkluizingen] [--json] [--strict]
```

De wereldmap komt uit `--world` of `GAME_WORLD` of `desktop/build/game/world` (`scripts/lib/worldlocator.mjs`). Alleen lezen. De meting zelf (`scripts/lib/building_road_overlap.mjs`) is puur en staat los van de wereld.

Werking: het grondvlak van elk gebouw wordt per 1 m geraster; een punt telt als "op de weg" als het binnen de halve breedte van een autoweg (major, normal, minor) op maaiveld ligt. Niet meegeteld:

- punten in een doorgang die het spel zelf openknipt (`passagesOf` en `nearestCorridor` uit `game/js/passages.js`, plus 1,2 m speling) of binnen 5 m van een gemapte doorgang;
- wegen op een brug of in een tunnel, voetpaden en fietspaden, luifels (building=roof).

"Zwaar" is: minstens 3 m2 binnen 0,75 m van de wegas, of een punt dat 2 m of dieper in de halve rijbaan zit. De opschoonregel van `building_clearance.mjs` laat gevels op 1,5 m van de as staan; ondiepe randen (1,4 tot 1,8 m diep) zijn daarvan het gevolg en tellen niet als zwaar.

Op de gebouwde wereld van 28-11 (gemeten 29-11): 405 meldingen vanaf 6 m2, waarvan 1 zwaar. De 404 randgevallen zijn bijna allemaal oude binnenstadsstraatjes (Butjesstraat, Lutkenieuwstraat, Haddingedwarsstraat, Lissabonstraat, Bleekersgang, Pluimerstraat) met een gevel op 1,5 tot 2 m van de as; dat is de bewuste opschoonmarge, geen fout. De volledige lijst geeft het commando (`--json` voor de rest).

## Overkluizingen (legitiem)

`--overkluizingen` toont de 77 gebouwen waar een autoweg door een doorgang loopt, met de lengte van de doorgang. De langste:

| Lengte | Plek | Weg | Gebouw |
| --- | --- | --- | --- |
| 142 m | (-1042, 2995) | dienstweg | Martini Ziekenhuis medewerkers |
| 65 m | (-207, 906) | dienstweg | KPN-gebouw (Borg) |
| 60 m | (1872, 746) | dienstweg | laag gebouw (type yes) |
| 42 m | (1569, 251) | dienstweg | EIKEA |
| 39 m | (-1987, -2337) | Nijenborgh | Bernoulliborg |
| 39 m | (-1320, -1082) | dienstweg Pleiadenlaan | **Huis van Groningen (garage)** |
| 28 m | (-1764, -2383) | Nijenborgh | Linnaeusborg |
| 23 m | (-250, 853) | Professor H.C. van Hallstraat | Cascade |

De rest is korter dan 25 m: poortjes en gangen in de oude binnenstad en onder flats.

## Test

`node scripts/building_on_road_test.mjs`: de pure regels (gebouw op de as is zwaar, rand niet, brug, tunnel, voetpad, luifel en opening zijn legitiem) draaien altijd; met een gebouwde wereld bewijst de test ook dat geen gebouw de Dierenriemstraat raakt, dat de garage van het Huis van Groningen doorgangen heeft en dat de stad geen nieuwe zware gevallen heeft buiten de bekende Boumaboulevard-hoek. Zonder wereld SKIPt de wereldstap.

## Raakvlak met agent `stadskanaal-huis-29-11`

De audit leest alleen de stadslaag (`index.json`, 58 tegels van Groningen), niet de provincielaag. Het vierkante huis midden op de weg in Stadskanaal ligt in de provincielaag en valt daarbuiten; geen bestand van die agent is aangeraakt. Als zijn oplossing een gedeelde regel voor provinciegebouwen oplevert, kan `loadCityMap` met `index-provincie.json` worden uitgebreid.

## Niet gezien

- Er is **geen beeld** van de Dierenriemstraat of het Huis van Groningen gemaakt: de Electron-run via `scripts/qa/brug_beeld.mjs` (plekkenmodus) liep in deze omgeving niet door (het proces stopte zonder uitvoer). Of het model van de garage de doorgang goed laat zien, en of de eigenaar dit gebouw bedoelt, is dus nog niet bekeken.
- De wereld is de gebouwde wereld van 28-11 (`doorspeel-28-11`); is `mapextras.json` of de kaartdata sindsdien gewijzigd, dan klopt het cijfer pas na een nieuwe bouw. Er is geen wereld herbouwd.
- Alleen autowegen op maaiveld zijn getoetst; een gebouw op een fietspad of voetpad valt buiten de meting.
- Gebouwmodellen die buiten hun footprint uitsteken (overstek, balkons, luifels van een eigen model) zijn niet gemeten: de audit gebruikt de footprint.
