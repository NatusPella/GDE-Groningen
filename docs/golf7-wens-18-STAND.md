# golf7-wens-18: stand

Branch `golf7-wens-18` (vanaf `integratie-0.73`). Geen push, merge of release. Geen Electron, geen beeld, geen meting; alles is met pure node-tests gedekt of alleen uit de code gelezen.

| Issue | Status | Commit | Test | Niet gezien |
|---|---|---|---|---|
| #1635 | gedeeltelijk: zes landingsuitdagingen op de landingskaart; vijf heli-varianten, landingskaart, windfix, hoogte/snelheid, vlieginstelling en autorotatie-melding stonden al (golf4-g4) | zie git log | `landingchallenges_test` | kaart in beeld |
| #1663 | gedeeltelijk: laadpaal en parkeerautomaat als straatdetail (brievenbus bestond al); rest (perceelkleur uit de lucht, platte daken, boomkroon, ruit, kenteken, interieurs) open | zie git log | `streetdetail_test`, `propregister_test` | palen in beeld |
| #1663 | gedeeltelijk: laadpaal en parkeerautomaat (prop, register, plaatsing, LOD); brievenbus stond al. Open: platteland uit de lucht, platte daken, boomkroon, gras door bestrating, bouwhek, interieurminimum, brekende etalageruit, kenteken zonder tekens, ANWB-paddenstoel (echt merk: als 'wegwijzer-paddenstoel' zonder merk). Overlapt #1353, #1424, #1555 | zie git log | `streetdetail_test` (7 nieuwe controles), `propregister_test` | beeld van de props |
