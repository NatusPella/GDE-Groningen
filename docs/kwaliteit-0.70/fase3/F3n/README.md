# F3n: voertuigen met een eigen doel (aiOpts)

Branch `fase3-aiopts`, hoort bij #1460. Vervolg op F3l: sinds F3l lezen de verkeers-AI en de spellus `v.aiOpts` weer
(van #804 tot F3l negeerde de spellus ze). Gedrag dat lang niet gespeeld is, komt terug. Hier per geval wat dat doet.

Bewijs: `scripts/aiopts_sim_test.mjs`. Dat is een simulatie op de echte kaart (wereld van doorspeel-28-11, alleen lezen), met
de echte spawn van de missie en de echte AI, aangeroepen zoals `main.js` dat doet: `{ budget }`, gebouw- en voertuigbotsing.
Ook het wegennet van de provincie is geladen, zoals `main.js` dat doet. Per geval meet de test: komt hij bij zijn doel, rijdt
hij niet door een gebouw of het water, blijft hij niet hangen, en eindigt de stap ook als de speler niets doet.

## Inventaris (wie zet aiOpts)

| plek | wat | geraakt door #804? |
| --- | --- | --- |
| `missions.js` spawnChaseVehicle | vluchtauto van een chase-stap: M07 tankwagen, H16 Escapade, H18 trekker-limo, M14 racer | ja |
| `missions.js` pursuer | M10/M22-limo | ja, F3l |
| `convoy.js` | M23-colonne (zes vrienden) en Jelles limo | ja |
| `emergency.js` | ambulance met een melding | ja |
| `roeicoach.js` | coach op de fiets naast de acht | ja (alleen doel) |
| `policemounts.js` | bereden politie | nee: police.js stuurt zelf, zonder budget |
| busroutes / busRun | lijnbus | nee: de bus zet zijn eigen opts |
| `fjordtrain.js`, `flavour.js` | wissen of lezen alleen | nee |

## Per geval

| geval | bekeken | uitkomst vóór F3n | fix | test |
| --- | --- | --- | --- | --- |
| M07 tankwagen, speler doet niets | sim | ok: vlucht, na 46 s "ontsnapt" | geen | aiopts_sim m07 |
| M07 tankwagen, speler erachter | sim | ok: in te halen | geen | aiopts_sim m07 |
| H18 trekker-limo (route om de Martini) | sim | ok: vijf meldpunten (12, 24, 38, 48, 57 s), dan de duiven | geen | aiopts_sim h18 |
| M14 De dijk (racer naar de sluis van Delfzijl, 8 km) | sim | **bug**: de racer vond geen route (doel buiten de geladen tegels of te ver voor de zoektocht), koos per kruising en reed eindeloos rondjes op de Bredeweg. Wie niets deed, kon niet verliezen | tussendoel over het provinciale wegennet (`traffic.js` farGoalVia/viaAlong) | aiopts_sim m14: racer bij de sluis na 569 s; speler op 85% van zijn top na 482 s |
| Ambulance-melding | sim, 6 ritten in de stad | **bug**: 3 van 6 niet aangekomen. (a) Het doel lag aan een weg die te smal is voor de ambulance: geen route, rondjes. (b) Het routeeind lag 54 m van de melding: daar 70 s stil met de sirene aan | doel op een bruikbare weg (`usableRoadPoint`), aankomst ook stilstaand binnen 80 m (`callArrived`) | aiopts_sim amb: 5 van 6 binnen 120 s (de zesde heeft een lange omweg om het water) |
| M23 colonne naar Aduard | sim, zes zaden | **bug**, de colonne viel uiteen of stond voorgoed stil: (1) leden in willekeurige rijrichting gespawnd, eerst 100 m de verkeerde kant op; (2) Kapitein Klaas op een erfpad van 4 m: rondjes op de plaats; (3) Wubbo's bus mocht alleen op het busnet; (4) Durk en Douwe op een gewone fiets (5,5 m/s); (5) de laatste plek (96 m) lag voorbij de waarschuwing (90 m); (6) met chase lossen de leden geen patstelling op: bus, Berend en de fiets stonden elkaar voorgoed in de weg; (7) de rem voor het routeeind keek naar een hoekpunt, soms 80 m voor het doel; (8) de limo en een lid stonden naast elkaar en wachtten op elkaar | (1) spawn in de rijrichting; (2) spawn op een bruikbare weg; (3) missiebus mag elke weg waar hij past; (4) e-fatbike, 11 m/s; (5) warnGap 120; (6) leden zonder chase, met eigen tempo; (7) rem op het doelpunt zelf; (8) limo en lid laten elkaar na 4 s even voor | aiopts_sim m23 (zaad 41: klaar na 881 s, niemand weg); convoy_test 15/15 |
| H16 Escapade naar de trein | code gelezen | ok: na `time` (50 s) staat hij hoe dan ook op de trein, de stap gaat door naar de overweg. Geen softlock | geen | niet gesimuleerd (laadpunt van de trein nodig) |
| Roeicoach | code gelezen | ok: fiets met een doel vlak voor de boot; valt weg op 60 m | geen | roeicoach_test (puur) |

## Wat nog open staat

- M23 is nu uit te spelen, maar traag. Met het tempo van de spelbot (`convoyPace`) duurt het eerste stuk (3,5 km) 15 tot 18
  minuten, en bij 1 van de 6 zaden meer dan 25 minuten. De rij is 110 tot 145 m lang. De trekker (9,9 m/s) is de
  langzaamste, en de limo remt de leden af. Voorstel: Tinus' trekker sneller maken, of de bot sneller laten rijden. Dat is een
  ontwerpkeuze voor het missieteam.
- M14: in het spel laden de tegels rond de speler. Een racer die ver vooruit rijdt, komt daar voorbij en stopt aan de rand van
  de geladen wereld. Wie niets doet, wint dan niet en verliest ook niet. Dat is geen softlock: je kunt nog rijden. Nog niet bekeken.
- Electron: niets in beeld gezien. Alleen de simulatie.
