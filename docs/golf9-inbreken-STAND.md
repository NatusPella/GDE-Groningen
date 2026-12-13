# golf9-inbreken: stand (#1401)

## GEDAAN
1. Geweldloze uitweg bij inbreken: G terwijl de bewoner belt = je praat je eruit en betaalt leges (`game/js/inbraakgesprek.js`, glue in `inbraak.js`). Boete 30 tot 60 euro uit het pandzaad plus de helft van de buit die je al nam; geen ster; reputatie -1 (per speler, `changeReputation`); bewoner fase 'gesust'; de resterende buit blijft liggen. Te weinig geld: hij belt toch. Gênante bureaucratieregels (5 varianten). Test: `scripts/inbraakgesprek_test.mjs`. Samen spelen: per speler (eigen geld en naam), in coop_coverage, COOP-GAST.md en INBREKEN.md.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Uitkijk voor een gast: een tweede speler buiten bij de open deur kan de bewoner afleiden (zietT omlaag) of waarschuwen; nodig: event 'uitkijk' in coopnet.js en MISC_INBRAAK-uitbreiding (`multiplayerinbraak.js`), test in `scripts/coop/`.
2. Beloning delen: buit eerlijk verdeeld bij twee inbrekers (nu pakt wie bij de plek staat).
3. Ongemakkelijke bewoners: meer bewonerstypes uit het pandzaad (de schuchtere, de buurtapp-beheerder) met eigen gesprekken en een gêne-ontknoping (`inbraakgesprek.js`).
4. Reputatie en sterren per speler bij een ontdekte inbraak uitbreiden (buren die je herkennen: kleinere winkelkorting via `reputationlive.js`).
5. Flats: inbreken bij buren (#1401 aanvulling), wacht op #1402/#1185.
6. Gesproken regels (TTS) voor de bewoner: bewust niet gedaan, de regels zijn berichten (`scripts/tts_jobs_golf9-inbreken.json` ontbreekt daarom).

## BESLUITEN EN VALKUILEN
- Eigen module `inbraakgesprek.js` om merge-conflicten met golf7-wens-1 (schone klus, #1625 in `inbraakregels.js`/`inbraak.js`) klein te houden; enige wijziging in `inbraakregels.js` is één regel in `bewonerTik` ('gesust').
- Toets G is alleen actief binnen, terwijl de bewoner belt (fase 'belt', of wakker en hij ziet je); botst niet met machines/boerderij (andere contexten).
- Het bestaande getoonde geweld tegen een bewoner (ADR 0068, constitution 6) is niet aangeraakt.

## NIET IN BEELD GEZIEN
Alles: de melding, de G-toets in het echte spel en de reputatiekaart zijn alleen pure- en bronscantests. Geen Electron gedraaid; geen beeldscene toegevoegd.
