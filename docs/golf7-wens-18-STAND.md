# golf7-wens-18: stand

Branch `golf7-wens-18` (vanaf `integratie-0.73`). Geen push, merge of release. Geen Electron, geen beeld, geen meting; alles is met pure node-tests gedekt of alleen uit de code gelezen.

| Issue | Status | Commit | Test | Niet gezien |
|---|---|---|---|---|
| #1635 | gedeeltelijk: zes landingsuitdagingen op de landingskaart; vijf heli-varianten, landingskaart, windfix, hoogte/snelheid, vlieginstelling en autorotatie-melding stonden al (golf4-g4) | zie git log | `landingchallenges_test` | kaart in beeld |
| #1663 | gedeeltelijk: laadpaal en parkeerautomaat als straatdetail (brievenbus bestond al); rest (perceelkleur uit de lucht, platte daken, boomkroon, ruit, kenteken, interieurs) open | zie git log | `streetdetail_test`, `propregister_test` | palen in beeld |
| #1663 | gedeeltelijk: laadpaal en parkeerautomaat (prop, register, plaatsing, LOD); brievenbus stond al. Open: platteland uit de lucht, platte daken, boomkroon, gras door bestrating, bouwhek, interieurminimum, brekende etalageruit, kenteken zonder tekens, ANWB-paddenstoel (echt merk: als 'wegwijzer-paddenstoel' zonder merk). Overlapt #1353, #1424, #1555 | zie git log | `streetdetail_test` (7 nieuwe controles), `propregister_test` | beeld van de props |
| #1635 (vervolg) | gedeeltelijk: PAPI-logica (`papi.js`, zuiver, nog niet in beeld); baan met lampen in 3D, thermiekbellen, tocht langs velden en examenvlucht open | zie git log | `papi_test` | lampen in beeld |
| #1115, #1221, #1376, #1381-#1384, #1580, #1589, #1644 | wacht op: beeld, meting, Electron of canon; niet gebouwd in deze sessie (zie comments) | | | |

## Nieuwe issues
- Rest van #1635: https://github.com/NatusPella/GDE-Groningen/issues/1693
- Rest van #1663: https://github.com/NatusPella/GDE-Groningen/issues/1694

## Alleen commentaar (niet bouwbaar zonder beeld, meting, hardware of eigenaarsbesluit)
#1115, #1221, #1376, #1381, #1382, #1383, #1384 (al grotendeels gebouwd, wacht op beeld), #1580 (wacht op beeld), #1589 (wacht op meting), #1644 (wacht op hardware, luistertest en eigenaarsbesluit).
