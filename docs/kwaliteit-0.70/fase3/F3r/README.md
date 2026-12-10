# F3r: M23 De colonne op tempo

Onder #1460. Vervolg op F3n: M23 was uit te spelen, maar de eerste etappe duurde 13 tot 18 minuten en bij 1 op 6 zaden langer dan
25 minuten. Besluit coördinator: een etappe in ongeveer 4 tot 6 minuten op Normaal, de colonne op het tempo van de speler.

## Wat er veranderd is

| wat | waar | waarom |
|---|---|---|
| afstanden per schakel (elk lid tot zijn voorganger langs het spoor van de leider, nooit langer dan de rechte afstand), waarschuwing 100 m, uiteen 160 m (12 s) | `convoyrules.js` convoyChain, lagStep | de regel tot de leider maakte een rij van 6 (110 tot 145 m) altijd "achterop": de leider kroop |
| rubber-band per voorganger: tempo voorganger + 0,3 m/s per meter boven 24 m; buiten beeld (verder dan 35 m) mag een lid tot het tempo van de leider + 5 (max. 20 m/s) | memberCruise, memberTop | de colonne sluit aan op jouw tempo, vlak achter de snackwagen rijdt ieder zijn eigen top |
| wachten achter een stilstaande leider (0,5 m/s), achter een ander lid nooit (minstens 3 m/s) | memberCruise | de rij kroop om de stilstaande snackwagen heen en zette hem klem; twee wachtende leden stonden voorgoed stil |
| vast (10 s) of verdwaald (6 s ver achter een ander lid) buiten beeld: terug op het spoor achter zijn voorganger, tot 50 m naast het spoor als de straat te smal is | regroupStep, `convoy.js` regroupMember | trekker op een erfpad, fiets tegen de stoeprand, bus die keerde, smalle straat (3,2 m) in de stad |
| het nieuwste passeerpunt van het spoor telt | trailAlong | keerde de leider (Aduard), dan telde een lid vlak achter hem als honderden meters achter |
| "raakt achterop" hooguit eens per 20 s per lid | lagStep | een schakel rond 100 m gaf er een om de paar seconden |
| Tinus' trekker en de e-fatbike van Durk en Douwe 12 m/s (43 km/u) | `convoy.js` | de traagste leden (9,9 en 11 m/s) |
| tussenpunt Hoogkerk op de beweegbare brug in de Zuiderweg over het Hoendiep, aan de route | `missions_akte5.js` | het oude punt lag 1,2 km naast de route: etappes 6,4 en 6,1 km in plaats van 7,6 en 7,2 km (GPS) |
| fiets, scooter, motor en bus van een missie vallen niet onder het verkeersbeheer | `vehicle.js`, `vehicle/buspop.js` | **bug in het spel**: Wubbo's bus verdween zodra hij 63 m van je af reed bij een buslijn, Geesjes scooter en de fatbike verder dan 220 m; de teller zakte naar 4/6 (de simulatie draait geen verkeersbeheer en zag het niet) |
| spelbot leest de schakels | `botlogic.js` convoyLinks, convoyPace; `bot.page.js` | vol tempo tot 85 m, 3 m/s bij 105 m, stilstaan vanaf 120 m |

Staptekst en gesproken regels zijn niet veranderd. Samen spelen: ongewijzigd, de colonne hoort bij wie het spel opende en volgt
wie in de missieauto rijdt.

## Gemeten: simulatie op de echte kaart

`GDE_PREBUILT_WORLD=<doorspeel-28-11>/desktop/build/game/world node scripts/aiopts_sim_test.mjs` (alle drie de etappes, zes zaden
achter elkaar). De speler rijdt langs de GPS zoals de spelbot (`rijGps`: sturen op de lijn, convoyPace, rustiger in een bocht).

| zaad | etappe 1 (Aduard, 4,6 km) | etappe 2 (Hoogkerk, 6,4 km) | etappe 3 (Grote Markt, 6,0 km) | uiteen |
|---|---|---|---|---|
| 41 | 8,9 min | 10,9 min | 14,4 min | nee |
| 42 | 10,3 | 10,6 | 14,5 | nee |
| 43 | 10,3 | 11,2 | 15,4 | nee |
| 44 | 10,4 | 11,3 | 15,0 | nee |
| 45 | 10,5 | 11,5 | 15,2 | nee |
| 46 | 10,1 | 11,4 | 15,6 | nee |

Voor F3r: etappe 1 13 tot 18 minuten (881 s bij zaad 41), etappe 2 en 3 niet getest; met de verkeers-AI als speler stond etappe 3
voorgoed vast. aiopts_sim 8/8 ok, convoy_test 40/40, botlogic_test 384/384.

**Het doel van 4 tot 6 minuten is niet gehaald.** Over de echte wegen is dat 13 tot 27 m/s gemiddeld; met een trekker van 12 m/s,
bochten, dorpen en de stad haalt een colonne die bij elkaar blijft 7 tot 9 m/s (etappe 1 en 2) en rond 6,5 m/s in de stad. De test
eist daarom gemiddeld minstens 6 m/s over de GPS-lengte per etappe (etappe 1 binnen 13 minuten) en niemand die uitvalt. Wie het
korter wil, moet de etappes korter maken (een tussenstop tussen Hoogkerk en de Grote Markt) of de leden sneller dan geloofwaardig
laten rijden; dat is een keuze voor de coördinator.

Ook gezien: een fatbike reed bij zaad 44 0,9 s tot 3 m naast de weg langs het Hoendiep (boven de kade), en de kruising Hoendiep,
Kerkstraat en Zuiderweg in Hoogkerk ligt in de kaart deels in het water. De test telt water nu pas verder dan een berm (4 m) van de
weg en langer dan 1/3 s.

## Gemeten: in het spel (Electron)

Gestagede build (`scripts/coop/restage.mjs` op de build van doorspeel-28-11), `--no-sandbox --in-process-gpu`, eigen paginascript
(sprong naar M23, de keuze 1, de snackwagen langs de GPS met `carControls` en `convoyPace`, zoals de spelbot). Uittreksels:
[m23-electron.txt](m23-electron.txt) en [m14-electron.txt](m14-electron.txt).

**M23 etappe 1 (Zuidhorn naar Aduard, GPS 4,9 km): klaar na 881 s speltijd (14,7 min)**, niemand weg, de stap ging door naar
"Durk en Douwe lopen over". De speler stond een kwart van de tijd te wachten (convoyPace onder 3 m/s); de teller stond 40% van de
tijd op 6/6. Het begin op het parkeerterrein bij het station en de bebouwing van Zuidhorn kosten de eerste 3 minuten (500 m).
Daarbuiten rijdt de rij met 11 tot 14 m/s bij elkaar.

In beeld gevonden en opgelost (de simulatie zag ze niet):

1. Wubbo's bus en Geesjes scooter verdwenen door het verkeersbeheer (`buspop.js`: een bus zonder lijn op 63 m van je bij een
   buslijn; fietsen, scooters en motoren verder dan 220 m). De teller zakte naar 4/6. Nu tellen missievoertuigen daar niet mee.
2. Een lid dat in de prak lag of omviel (Durk en Douwe, Kapitein Klaas) lag daar voorgoed; met 4/6 kom je onder de 70% om de etappe
   af te ronden, een vastloper. Nu komt zo'n lid na 6 s buiten beeld terug achter in de rij.

De run hierboven is na beide fixes. Ervoor: zie de commits.

**M14 De dijk, speler doet niets:** de racer rijdt 21,7 m/s weg en komt op 2,4 km van de speler (de rand van wat er rond de speler
geladen is) niet verder: vanaf 204 s rijdt hij heen en weer op een stukje van 50 m rond (19850, -17030), 6,35 km voor de sluis,
5 minuten lang (de meting stopte daar). Hij stopt dus niet, maar komt ook niet aan: wie niets doet, verliest niet. Niet opgelost
(geen opdracht van F3r); voorstel: een racer die verder dan de geladen tegels is, rijdt virtueel langs de GPS-lijn door (zonder
verkeers-AI) en komt op tijd bij de sluis.

## Nog niet bekeken

- Etappe 2 en 3 in het spel (alleen in de simulatie); de limo (snijdt af) niet bekeken in beeld.
- Waarom de colonne in het spel trager is dan in de simulatie (14,7 tegen 9 tot 10,5 min voor etappe 1): de start op het parkeerterrein en Zuidhorn; niet verder uitgezocht.
- De spelbot (`--mode=missions --only=M23 --skip-stages=M23:3`) bleef op de keuze "Wie neemt Jelles limo" drukken nadat de keuze met de cheat was overgeslagen; niet uitgezocht (alleen met de cheat).
- Zaden lijken in de simulatie op elkaar: de leden hangen weinig af van het toeval.
