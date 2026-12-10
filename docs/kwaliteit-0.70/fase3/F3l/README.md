# F3l: de achtervolger (M22, M10)

Branch `fase3-achtervolger`, hoort bij #1460.

## Oorzaak

`main.js` geeft sinds #804 elk voertuig `{ budget }` mee aan `updateTrafficAI`. Daardoor las de AI `v.aiOpts` niet meer.
Dat gold voor de limo van M22 en M10, maar ook voor vluchtauto's, konvooien en hulpdiensten met een eigen doel. Ze reden als
gewoon verkeer: 7,5 m/s, zonder doel, en bij een kruising sloegen ze willekeurig af. Dat verklaart wat F3i in beeld mat
(7,5 m/s, en wegrijden na 39 m). Het weghalen van de rem voor het eind van de route kon dat dus niet oplossen.

## Simulatie op de echte kaart

`scripts/pursuer_sim_test.mjs` gebruikt de echte verkeers-AI en roept die aan zoals `main.js` dat doet. Stand Standaard.

| speler | op de bumper | ingehaald |
| --- | --- | --- |
| stilstaan | 7,1 s | 12,1 s |
| langzaam (6 m/s) | 8,1 s | 13,1 s |
| vol gas | 29,5 s (even) | niet |
| langzaam op Ontspannen | 9,8 s | 16,8 s |

## In Electron (`scripts/qa/achtervolger.mjs`)

De speler rijdt in deze runs kinematisch, omdat synthetische toetsen de auto hier niet bewegen.

| run | wat er gebeurde |
| --- | --- |
| M22, stilstaan | De limo komt recht op je af (vanaf 43 m) en staat na 7 s op je bumper. Na 11 s: "Durk en Douwe staan naast de Escapade", opnieuw. Beeld: `m22-stil-limo-op-je-bumper.jpg`. |
| M10, stilstaan | Op je bumper na 4,8 s, ingehaald na 7,2 s (dat was nog met de oude bumpertijd van 3 s, nu 5 s). Beeld: `m10-stil-ingehaald.jpg`. |
| M10, 16 m/s rechtdoor over het land | De limo (cruise 15) raakt je kwijt na ongeveer 7 s. |
| M22, hard | Niet te bewijzen. De kinematische Escapade liep vast tegen een huis (`m22-kinematisch-vast-tegen-huis.jpg`), waarna de limo hem terecht inhaalde. Vol gas is alleen in de simulatie getoetst. |

**Nog niet bekeken:** een echte speler met echte toetsen, en Samen spelen.
