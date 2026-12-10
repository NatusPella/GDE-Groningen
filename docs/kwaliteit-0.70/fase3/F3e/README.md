# F3e: Samen spelen polish (bewijs, 10-12)

Stage: `restage.mjs` op de build van doorspeel-28-11 met de JS van deze branch; Electron headless, `--no-sandbox --in-process-gpu`, wegwerpprofielen onder `.scr`.

| Run | Uitslag | Wat het laat zien |
|---|---|---|
| meerijden1 (host + 1 headless gast) | ALLES OK | gast in, 22,5 m gereden, naast de deur uit; geen NaN |
| rijden1 (2 Electron) | 1 fout | `hostWaarom: getuigeDiefstal`: de host kreeg een ster bij het instappen in zijn "eigen" auto (zie hieronder) |
| rijden2 (na de fix) | 1 fout, niet van F3e | eigenauto: 0 sterren, gast 19,4 m op zijn eigen stick; fout: gastrit, de gast stapte niet weer in (de host reed 8,9 m achteruit) |
| langweg1 | ALLES OK | klok van de gast loopt na terugkeer (31,1 -> 81,8 s) |
| uitelkaar1 (host + 3 headless) | ALLES OK | fps 21,9 / 19,7 / 20,3 zonder, met drie foci, na |
| overdracht1 (1 Electron-gast, route kamer) | 4 fouten | na J van de gast valt de sessie aan beide kanten weg (rol null); de wissel lukt met 2 spelers niet |

Oorzaak ster van de host (taak 4): de testfase zette een geparkeerde auto neer; ongeveer 8% heeft iemand achter het stuur
(`occupants.js` WAITING_CHANCE, vast per id). Instappen is dan een kaping (`pedestrians.js` hadDriver, ook met `petty`) en een getuige belt.
Geen spelfout. De fase zet zijn auto's nu leeg en de keuring faalt op een ster in de eigen auto (`eigenauto_leeg_test.mjs`).

Beelden:
- `meerijden-in-host.jpg`, `meerijden-uit-host.jpg`: de gast (Rik, eigen figuur: donker haar, rood shirt) naast Tammo; geen kloon.
- `rijden1-gast-rijdt-ster-van-host-geen-meerijtip.jpg`: de gast rijdt zelf, de meerijtip staat niet in beeld (taak 3). De ster linksboven is die van de host (vóór de fix).
