# F4k: M14 De dijk winnen (dijkrace tegen de trekker-limo, Normaal)

Onder #1460. Branch `fase4-m14win`. Doel: een gewonnen M14 in Electron, en één keer "speler doet niets: verloren".

## Uitkomst in Electron

| Run | Bot | Uitkomst | Racetijd (spel) | Gereden | Gemiddeld | Limo bij aankomst |
|---|---|---|---|---|---|---|
| run3 | stevig rijden, `--chase-top=16` | **gewonnen** (`MISSIE GESLAAGD` bij de sluis) | 836 s | 10.656 m | 12,7 m/s (GPS-afstand 12,9 m/s) | 307 m van de sluis |
| run6 | `--chase-stil` (staat stil in de auto) | **verloren** ("Jelles deurwaarder was eerder bij de sluis") | limo 817 s | 0 m | 0 m/s | limo bij de sluis |

- run3: voorsprong vanaf ongeveer t = 300 s tussen 200 en 330 m; de elastiek houdt de limo op 15 tot 23 m/s. De eerste ~220 s door de dorpen
  (Bierum en verder) gaan traag (~6 m/s): obstakels voor de bot waren 28x een voertuig, 10x een fiets, 5x een voetganger, 3x water. 25 van de 304 logregels < 5 m/s.
- run6: de limo stond eerst ~200 s achter een geparkeerde auto bij de start (Bredeweg, 6 m breed, `waarom: queue`), kroop er daarna langs en reed
  op papier met 15 tot 20 m/s naar de sluis. Zonder dat wachten is het ~620 s.
- Beeld: `m14-gewonnen.jpg` (melding bij de sluis), `m14-niets-verloren.jpg` (scène na het verlies). Logs: `m14-gewonnen-log.txt`, `m14-niets-log.txt`.
- De elastiekwaarden zijn **niet** veranderd: 12,7 tot 12,9 m/s wint met een paar honderd meter, in lijn met `aiopts_sim` m14stevig/m14traag (beide groen).

## Waarom de bot kroop en de race niet te winnen leek

1. **Spelfout `GameMap.nearestRoadPoint`** (`game/js/mapdata.js`): de eerste zoekring was 30 m, ook bij een zoekstraal kleiner dan 30 m.
   Elke zoektocht onder 30 m gaf daardoor altijd `null`. Gevolg: de limo die op papier rijdt (`offstagerun.js`, landen met 25 m) kwam
   nooit meer op de weg, ook niet vlak bij de speler: geen botsing, geen verkeer, hij reed door alles heen. Zelfde fout in de overdracht van
   Ommeland-verkeer aan de stadsrand (`countrylife.js`, 25 m), het straatkaartje van de GPS (`hud_panel.js`, 25 m), de roeicoach (22 m) en de
   parkeerstroken (`parkinglots.js`, 6 m; de vakbreedte volgt nu de echte weg: **nog niet in beeld bekeken**). Test: `nearestroad_test`.
2. **Spelfout racer achter een stilstaand obstakel** (`game/js/vehicle/traffic.js`): een voertuig van een missie (`chase`) sloeg
   `resolveDeadlocks` en het terugsteken na vastlopen over, dus stond de limo voor altijd achter een achtergelaten auto (run4 en run5: >300 s
   op 200 m van de speler, nooit verloren). Nu ook voor een chase, behalve als de speler de voorligger is (die mag hem tegenhouden).
   Test: `aiopts_sim` m14blok (faalt zonder de fix).
3. **Bot** (`game/js/botlogic.js` `passAim`, `scripts/bot/bot.page.js`): de bot bleef achter trager verkeer en de limo hangen (de
   ontwijking remt op afstand). Nu haalt hij in aan de linkerkant als er geen tegenligger binnen 110 m is en er geen water naast ligt;
   eerste plan zonder route ('recht') wordt na 1 s opnieuw gepland; `--chase-top=<m/s>` en `--chase-stil` voor deze metingen.
   De log toont per regel de rivaal (afstand, doel, snelheid, cruise, op papier, en dichtbij waarom hij staat en wat ervoor staat).

## Open

- De limo kan bij de start tot ~3 min achter een geparkeerde auto op de Bredeweg staan voordat hij erlangs kruipt (run6). Een speler die
  meteen wegrijdt merkt dat niet (de limo rijdt dan op papier verder), maar het hoort sneller. In de sim (zelfde auto, 1,5 tot 2 m opzij) is hij
  er in 8 tot 20 s langs: het verschil met Electron (voetgangers, de speler op 25 m) is niet gevonden.
- run2 (bot met topsnelheid 26 m/s): de auto vloog in brand op de brug van de Kustweg (23380, -13761) en de bot liep vast bij (23305, -13833).
  Niet verder onderzocht; met 16 m/s gebeurde het niet.

## Samen spelen

De race hoort bij wie het spel opende (de wereld). "Bij een speler" (de limo stapt op ~300 m van een speler van papier op de weg) telt
voor iedere speler van de sessie; gasten zien de limo via de snapshot, er gaat niets nieuws over het net. `nearestRoadPoint` is een lokale vraag.
Geen nieuwe regel voor `docs/COOP-GAST.md`.

## Nog niet bekeken

- Parkeerstroken na de `nearestRoadPoint`-fix (breedte van de vakken) in beeld.
- De roeicoach en het GPS-straatkaartje na de fix in Electron.
- M14 op Makkelijk en Moeilijk, en met een traag rijdende bot in Electron (alleen in de sim).
