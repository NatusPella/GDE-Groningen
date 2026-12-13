# Golf 7, pakket wens-17: stand

Branch `golf7-wens-17` (van integratie-0.73). Per issue: status, commit, test, wat niet gezien is.

| Issue | Status | Commit | Test | Niet gezien |
|---|---|---|---|---|
| #1654 | gedeeltelijk (seededRandom verhuisd) | zie git log | scripts/seededrandom_test.mjs | geen laadtijd of heap gemeten |
| #1670 | gedeeltelijk (verkeer, voetgangers en dieren schalen al mee in integratie-0.73 via worldDensity, simload en TOTAL_BUDGET; nu ook rook, vonken en losse lichamen per stand) | zie git log | scripts/fx_laag_test.mjs | geen meting op een zwakke pc; kleine allocaties per beeld niet gedaan |
| #1656 | gedeeltelijk (voorinstellingen Rechterhand en Linkerhand in Besturing; bug gevonden: Snelheid vasthouden en Praat terug stonden allebei op 0, waardoor herbinden nooit werkte, nu het minteken) | zie git log | scripts/onehandpresets_test.mjs, controls_test, controls_dekking_test, snelheidhouden_test | niet in beeld; muisknoppen herbinden, geluidsrichting, schermnarratie, aanraakvariabelen, middenstip nog open |
| #1672 | gedeeltelijk (4 speellijsten met omroeper en eenmalige beloning, gekoppeld aan prestaties; geen scherm, geen records, geen evenementuitdaging, geen sprongen, geen gemengde tocht) | zie git log | scripts/speellijsten_test.mjs | niet in beeld |
| #1662 | gedeeltelijk (LEVEL_HEIGHT op een plek, levelheight.js) | zie git log | scripts/levelheight_test.mjs | gazon, tint(), borden, navigatiegeel, interieurs: wacht op beeld; opschriften FCG en Vera: eigenaar (constitution 2) |
