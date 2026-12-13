# Golf 7, pakket wens-17: stand

Branch `golf7-wens-17` (van integratie-0.73). Per issue: status, commit, test, wat niet gezien is.

| Issue | Status | Commit | Test | Niet gezien |
|---|---|---|---|---|
| #1654 | gedeeltelijk (seededRandom verhuisd) | zie git log | scripts/seededrandom_test.mjs | geen laadtijd of heap gemeten |
| #1670 | gedeeltelijk (verkeer, voetgangers en dieren schalen al mee in integratie-0.73 via worldDensity, simload en TOTAL_BUDGET; nu ook rook, vonken en losse lichamen per stand) | zie git log | scripts/fx_laag_test.mjs | geen meting op een zwakke pc; kleine allocaties per beeld niet gedaan |
| #1656 | gedeeltelijk (voorinstellingen Rechterhand en Linkerhand in Besturing; bug gevonden: Snelheid vasthouden en Praat terug stonden allebei op 0, waardoor herbinden nooit werkte, nu het minteken) | zie git log | scripts/onehandpresets_test.mjs, controls_test, controls_dekking_test, snelheidhouden_test | niet in beeld; muisknoppen herbinden, geluidsrichting, schermnarratie, aanraakvariabelen, middenstip nog open |
| #1672 | gedeeltelijk (4 speellijsten met omroeper en eenmalige beloning, gekoppeld aan prestaties; geen scherm, geen records, geen evenementuitdaging, geen sprongen, geen gemengde tocht) | zie git log | scripts/speellijsten_test.mjs | niet in beeld |
| #1662 | gedeeltelijk (LEVEL_HEIGHT op een plek, levelheight.js) | zie git log | scripts/levelheight_test.mjs | gazon, tint(), borden, navigatiegeel, interieurs: wacht op beeld; opschriften FCG en Vera: eigenaar (constitution 2) |
| #1641 | gedeeltelijk (bewegingsbonus adem en loop per trede; de andere sessie in deze branch deed het lokgeluid) | zie git log | scripts/bewegingsbonus_test.mjs | niet gevoeld; hoge plekken, klimtoren zonder klok, frase per streek, bankjesboek, #959 niet gedaan |
| #1636 | gedeeltelijk (helling en omslaan in de romprol, doelstreep op de trimbalk) | zie git log | scripts/zeilbeeld_test.mjs | niet in beeld: richting van de helling onbevestigd; schoot hoorbaar, wimpel, windstrepen, tuig-vraag (6) niet gedaan |
| #1669 | gedeeltelijk (pure kern voorspelling en snapshotrem, niet gekoppeld) | zie git log | scripts/net_voorspelling_test.mjs | niet gemeten; vervolg in #1697 |
| #1665 | al gebouwd grotendeels (padelprofielen, balgevoel met hit-stop en trilling, lob en smash uit de situatie, maatje dat dekt en roept, per plek een paar); open: gast voorspelt zijn poppetje (zie #1697), clubavond | golf4-g3-balsport in integratie-0.73 | bestaande padel_*-tests | niets gespeeld |
| #1639 | wacht op: 'Kleding: wat je koopt zie je' en besluit eigenaar B13 (een of twee kasten); snelwissel (toets 6 in het actiewiel) en outfitnamen staan er al | - | - | - |
