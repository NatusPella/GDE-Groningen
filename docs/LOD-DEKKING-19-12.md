# LOD-dekking per modelsoort (19-12, #1460)

> Bron: `LOD_COVERAGE`, `LOD_EXCEPTIONS` en `LOD_RULE` in `game/js/lodregistry.js`; `scripts/lod_audit_test.mjs` (blok 5) houdt deze
> tabel en de code gelijk. Gebouwen in detail: [LOD-GEBOUWEN.md](LOD-GEBOUWEN.md).

## De regel

Elke massale modelsoort en elk object boven ca. 300 driehoeken (`LOD_RULE.heavyTris`) heeft minstens 3 niveaus (`LOD_RULE.minLevels`).
Een klein object (onder de 300) mag één niveau minder hebben als het met `weg` verdwijnt; "weg" telt dan als niveau. Een soort die
de regel nog niet haalt, staat in `LOD_EXCEPTIONS` met kosten (S/M/L) en reden. `lod_audit_test` is rood als een soort onder de
regel valt zonder uitzondering, als een uitzondering de regel al haalt, of als de lijst langer wordt dan 13 (de lijst mag alleen korter).

## Tabel

| Soort | Registersoort | Niveaus | Weg | Driehoeken (N0) | Massaal | Haalt de regel |
|---|---|---|---|---|---|---|
| gebouw | building | 4 | nee | 600 | ja | ja |
| landmark | landmark | 3 | nee | 3.000 | nee | ja |
| hero | hero | 4 | nee | 15.000 | nee | ja |
| kit (provinciekits) | kit | 3 | nee | 1.500 | ja | ja |
| straatmeubilair | prop | 3 | ja | 380 | ja | ja |
| fiets-zwart | prop | 3 (nieuw) | ja | 762 | ja | ja |
| verkeersdrempel | prop | 2 | ja | 36 | nee | ja (klein) |
| hectometerpaal | prop | 1 | ja | 24 | ja | ja (klein) |
| vangrail, scherm, portaal | propfar | 1 | ja | 24 | ja | ja (klein) |
| boom (stad) | tree | 3 | nee | 184 | ja | ja |
| boomkroon (bos) | treecrown | 3 | ja | 80 | ja | ja |
| boot | boat | 3 | ja | 1.200 | nee | ja |
| kano | boat | 3 (nieuw) | ja | 946 | nee | ja |
| acht, skiff | boat | 2 | ja | 992 | nee | uitzondering S |
| trein | train | 3 | ja | 3.000 | nee | ja |
| voertuig (rijdend) | vehicle | 3 | ja | 3.000 | ja | ja |
| persoon | person | 3 | ja | 2.000 | ja | ja |
| dier (wild) | animal | 3 | ja | 400 | ja | ja |
| interieurprop | interior | 3 | ja | 300 | ja | ja |
| verhaalprop | | 3 | ja | 500 | nee | ja |
| vee (kudde) | | 3 | ja | 860 | ja | ja |
| platteland-props | | 1 | ja | 262 | ja | uitzondering M |
| boerderij (platteland) | | 1 | ja | 534 | ja | uitzondering M |
| windmolen, hoogspanning | | 1 | ja | 268 | ja | uitzondering M |
| geparkeerde auto | | 1 | ja | 3.000 | ja | uitzondering M |
| verkeerslicht | | 1 | nee | 200 | ja | uitzondering M |
| lantaarnpaal | | 1 | ja | 120 | ja | uitzondering S |
| straatrommel (cel) | | 1 | ja | 200 | ja | uitzondering L |
| spoor | | 1 | ja | 400 | ja | uitzondering M |
| overweg, perron, sein | | 1 | ja | 300 | nee | ja (klein, niet massaal) |
| brug, viaduct, tunnelmond | | 1 | ja | 800 | ja | uitzondering M |
| beweegbare brug | | 1 | ja | 800 | nee | uitzondering S |
| kademuur, kade | | 1 | ja | 400 | ja | uitzondering L |
| steiger, boei | | 1 | ja | 24 | nee | ja (klein) |
| struik, heg, gras | | 1 | ja | 60 | ja | uitzondering S |
| reclame, straatnaambord | | 1 | ja | 40 | nee | ja (klein) |
| luifel | | 1 | nee | 60 | nee | ja (klein) |

De driehoeken zijn een orde van grootte per exemplaar van het zwaarste model van die soort (de inventaris van 19-12), geen meting
per model; de audit van het register meet de echte modellen.

## Uitzonderingen (alleen korter)

| Soort | Kosten | Wat er moet gebeuren |
|---|---|---|
| lantaarnpaal | S | `makeLodInstanced('prop')` op paal en arm (`nightlights3d.js`); de weg op 150 m bestaat al |
| acht, skiff | S | een eigen eenvoudige romp (`userData.lodRomp`): de clusterstap na LOD1 verliest het silhouet van de lange smalle romp |
| struik, heg, gras | S | 18 tot 60 driehoeken met een eigen uitdoof op 25-68 m (`grass.js`); een lichter niveau wint hoogstens 40 driehoeken |
| beweegbare brug | S | `makeLodObject('propfar')` op het dek en de bomen (`movablebridges3d.js`) |
| platteland-props | M | een niveau per 2x2-tegelblok in `countryside.js` (de mid-trap bestaat al maar wordt nergens gezet) |
| boerderij (platteland) | M | zelfde pad als platteland-props |
| windmolen, hoogspanning | M | `farprops.js` splitsen per afstand (nu één instanced laag tot 5,2 km) |
| geparkeerde auto | M | een tweede bakset met LOD1/LOD2 van `vehiclelod3d.js` in `parked3d.js` |
| verkeerslicht | M | eerst afstandsculling in `trafficlights.js`, dan `makeLodInstanced` per onderdeel |
| spoor | M | een ver niveau zonder dwarsliggers in `railway3d.js` |
| brug, viaduct, tunnelmond | M | een ver niveau zonder leuningen en pijlers in `roadstructures3d.js` |
| straatrommel (cel) | L | getextureerde cellen met een atlas (`cityprops.js`): de vereenvoudiging moet UV's houden |
| kademuur, kade | L | getextureerd en per 256 m samengevoegd (`quaywalls.js`) |

## Wat deze ronde veranderde

- Gebouwen 2 -> 4 niveaus (N0 detail, N1 massa met dak, N2 blok, N3 HLOD); zie [LOD-GEBOUWEN.md](LOD-GEBOUWEN.md).
- Landmarks, hero, kits en `building5000` staan in het register (voorheen alleen in hun eigen modules).
- fiets-zwart (762 / 354 / 231) en kano (946 / 647 / 361) krijgen een derde niveau via de terugval van `lodkit3d.js`
  (de gretige keten of `simplifyToTarget`); acht en skiff blijven op 2 (uitzondering S).
