# Stand golf 12, samen-b (Samen spelen voor elke speler speelbaar)

Branch `golf12-samen-b` vanaf integratie-0.73. Geen push, merge of release.

## GEDAAN (met bestand en test)
- Meegenomen uit golf6-bugs-2 (cherry-pick): `startlock.js` (aftellen houdt alleen de deelnemers stil, #1607 K4; `scripts/coop/startlock_test.mjs`) en de audit-doc gelijk aan het register (#1643 B15; `doc_register_gelijk_test.mjs`).
- #1609 B3 en naam: een ronde bijbaan bij een ander telt in het eigen baanniveau, de rondes en de reputatie van de gast (`sidejobs.js boekGastRonde`, `coopbijbaan.js`, `coopnet.js` 'beloning' met `job`); `scripts/coop/bijbaan_voortgang_test.mjs`.
- #1609 K1: de beloningskaart toont de host alleen als hij J zei (`coopbijbaan.js`); zelfde test.
- #1607 B7: elk lesvliegtuig draagt zijn eigen baan (`v.lesStrip`), twee lessen tegelijk wisselen elkaar niet uit (`planeflight.js`, `vliegschool.js`); `scripts/coop/vliegles_tegelijk_test.mjs`.
- #1608 B8: de prijs van drift en Jelle-uitdagingen (`postgame.js`, `driftzone.js`) gaat met `deel: false` niet naar andere spelers; `scripts/coop/beloning_lek_test.mjs`.
- #1643 K10, B12: ballon op werkt (de eerste in een lege mand is piloot, ook een gast), teksten bus en lijn 3 zonder hostrecht, kop van `multiplayerballon.js`, COOP-GAST, spec mechanica; `scripts/coop/register_teksten_test.mjs`. COOP-GAST voetbal-rij: uitvoering bij de machine die host, geen recht.
- Al in integratie-0.73 (alleen gecontroleerd): kermis, drift, waterski, hogelandrit (#1581), racers (#1582), fierljeppen en koe (#1583), skutsje (#1585), B1/B4/B5/B6 (gastreset.js, verzoek_gelijk_test).

## BEZIG
- Niets.

## VOLGENDE STAPPEN
1. #1609: gepakt worden voor een gast (buit en bekendheid per gast, coopgastneer.js) en de bestwaarden (bestStreak, dienstrecord) per gast.
2. #1608 B9 (M06 verplichte rol hangt aan plek 1, `coopmeedoen.js verplichtVoor`), K3, K5, K6: vragen een ontwerpkeuze of twee vensters.
3. #1643 K9 winkels jacht, spuit en garagebox: tests (`coopgast_test`, `wapens_g47_test`) leggen nu juist vast dat een gast daar niet koopt; eerst besluit, `boxShut` leest `world.wanted` van de host.
4. #1643 K2 (vaste teksten) en B18 (drie plekken over wat een gast met een voertuig mag): nog niet uitgezocht.
5. #1559 punt 3 en 4 (tekst 'van: wereld', bruggen en overgangsscenes): twee instanties nodig.
6. #1584 en #1586: wachten op beeld (gast-cabine, gast in vliegschooltoestel).

## BESLUITEN EN VALKUILEN
- Kickregel bij een afwezige host (#1607 B10/K8) en gelijkspel in een verhaalkeuze (#1608 B14) zijn eigenaarsbesluiten; niet aangeraakt.
- De ballon staat op werkt omdat `multiplayerballon_test` een gast als piloot dekt; `bestuurflow_test` dekt alleen het voertuigpad (weigert) en blijft groen.
- `hostonly_scan.mjs --schrijf` gedraaid na het register-wijzigen (baseline en document).
- Geen nieuwe gesproken tekst, dus geen tts_jobs-bestand.

## Samen spelen
Alles per speler: wat een gast bij een ander werkt boekt hij in zijn eigen save (eenmalig per gebeurtenis-id); geen hostrecht erbij.

## Niet in beeld gezien
Alles met een zichtbaar resultaat: het niveau-bericht bij een gast, de beloningskaart zonder host, lesvliegtuigen van twee gasten naast elkaar, de ballon met een gast als piloot. Geen Electron gedraaid.
