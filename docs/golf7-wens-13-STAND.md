# golf7-wens-13: stand

Branch golf7-wens-13, gebaseerd op integratie-0.73 (7a478e9d1). Alle twaalf issues zijn onderzocht aan de hand van hun comments en de code in integratie-0.73. Er is geen nieuwe code gebouwd: wat bouwbaar zonder Electron, beeld, meting of besluit was, staat er al. Niets in beeld bekeken, geen Electron, geen metingen.

| Issue | Status | Wat er al staat (commit/test) | Wat nodig is |
|---|---|---|---|
| #1377 | al gebouwd, wacht op beeld | ballonvlucht, ballonrit, gastmand via EXTRA (multiplayerballon.js, `scripts/multiplayerballon_test.mjs`, G19 #1460), heli- en vliegwaypoints | beeld: landen en opstijgen zonder pop-in, HUD, camera; meevliegen met een echte gast |
| #1378 | al gebouwd (S1 tot S7), wacht op beeld | rangen, recept, voorraad, horeca als pand, catering, bakronde, handel, kermis (snackcatering_test, snackhandel_net_test) | beeld van wagenscherm, Feesten en kermis; stemopname; punten voor een meewerkende gast |
| #1379 | gedeeltelijk gebouwd, wacht op beeld | deliveries, farmdelivery, freightchain/freightlive/freightui, evenementtaken, handel over loopbaanhandel | contractscherm in de wateroopdracht en koppeling van de boerderij-UI aan de keten (erf naar wagen naar aanbod bestaat al als losse stappen, maar zonder eigen knop); twee-instantie-test; beeld |
| #1380 | gedeeltelijk gebouwd | loopbaansamen, loopbaanhandel, loopbaanhandelnet (k handel) | plek in de wereld (clubhuis, erf, handelOpslag), eigen scherm, crew-API aan wedstrijd- en oogstkant, wedstrijden tegen elkaar: hangt af van de loopbaan- en boerderijpakketten; beeld |
| #1387 | gebouwd, wacht op coordinator en beeld | h11h16_tekst_test, storymigratie_h11h16_test; M18.8 en M18.9 staan al in `scripts/tts_jobs_verhaal_p04.json` (90 regels) | TTS-ronde door de coordinator, contactvel van de set Oudwoude, koude-lezertoets; beeld en gehoor |
| #1389 | gebouwd (tekst), wacht op eigenaar | 3648 zinnen, loopbanenbarks_test | besluit over pakketgewicht en kosten van opnemen (7296 clips, ca. 166 MB, ca. 4,25 dollar; 6 per set 31 MB); lookup in lines-manifest en playLineVoice pas na het besluit |
| #1392 | gedeeltelijk gebouwd | speelduurtabel, mijlpalen als data (chaptermilestones_test), verdiepingsstappen, loopbaandiensten | echte metingen (spelbot-doorloop, menselijke playtest), inspreken van de nieuwe regels, beloningen meeschalen |
| #1401 | gebouwd, wacht op beeld | inbraak_test, coop/inbraak_coop_test, ADR 0068/0069, docs/INBREKEN.md | beeld: deurprompt, lockpickbalk, bewoner, gezocht-melding; kaartlaag Betreedbaar |
| #1402 | gedeeltelijk gebouwd | flatbuilding_test, flatnav_test, interior_budget_test, binnen_gast_test | beeld van trappenhuis en liften; gangen in grote gebouwen; andere huizen dan de Paddepoel-flat |
| #1408 | gedeeltelijk gebouwd | zelfde als #1402 | beeld van de flat; leakwatch-bewijs bij verdiepingswissel in het echte spel |
| #1424 | gedeeltelijk gebouwd | winkelpalet (interior_look_test) | beeldrun; vloeren en meubels nog beige/bruin |
| #1428 | gedeeltelijk gebouwd | instellingenregel, `tester_bugs.mjs --check=shaders`, strip, esbuild per bestand, service-worker-range (web_sw_range_test) | (B) voorverwarming van depth-varianten en custom-sleutels: vraagt een programWatch-meting in Electron; menu eerst (kosten L); tweede bezoek op Pages meten |

Samen spelen: geen nieuwe regel (geen code gewijzigd).
Niet gezien: alles in beeld.
