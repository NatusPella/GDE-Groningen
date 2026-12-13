# golf10-inbreken: stand (#1401, #1692)

## GEDAAN
1. #1692 (bug): een gast kan een bellende getuige sussen. `game/js/multiplayersorry.js` (pure regels), `witnessSorryGast` in `pedestrians.js`, berichten `sorry` en `sorryant` in `coopnet.js`, gast-flow in `praatteruglive.js` (toets 0 bij iemand in de buurt: eerst de host vragen, geen telefoontje of geen antwoord = gewoon praten). De host rekent met plek, geld en sterren van de gast en betaalt niets; de gast betaalt pas bij `ok`. Test: `scripts/coop/sorry_gast_test.mjs` (pure, over het net, bronscan). Closes #1692.
2. #1401 stap 1: uitkijk. `game/js/inbraakuitkijk.js` (pure), `inbraakuitkijklive.js` (toets H, Shift+H waarschuwt), `uitkijk`/`uitkijkant` in `coopnet.js`, effect in `inbraak.js` (afgeleide bewoner ziet je niet, 5 s; te laat als hij al belt). De host onthoudt wie welke woning opende (`world.inbraakDoor`). Test: `scripts/coop/inbraakuitkijk_test.mjs`.
3. #1401 stap 3: ongemakkelijke bewoners: typeVan (gewoon, schuchter, buurtapp) in `inbraakgesprek.js`, eigen leges, regels en deuk in je naam. Test: `scripts/inbraakgesprek_test.mjs`.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Beloning delen: buit eerlijk verdeeld bij twee inbrekers in dezelfde woning (nu pakt wie bij de plek staat; `inbraakBuitNeem` in `inbraak.js`, mogelijk een gedeelde `genomen`-Set via MISC_INBRAAK). Test in `scripts/coop/`.
2. Reputatie en sterren per speler bij een ontdekte inbraak uitbreiden: buren die je herkennen, kleinere winkelkorting via `reputationlive.js`.
3. Uitkijk: een beloning voor de uitkijk (een deel van de buit), en een bewonersmelding naar de uitkijk ("de bewoner is wakker") in plaats van alleen naar de inbreker. Gedeelde buit eerst (stap 1).
4. Flats: inbreken bij buren (#1401 aanvulling), wacht op #1402/#1185.
5. Gesproken regels (TTS) voor de bewoner: bewust niet gedaan; `scripts/tts_jobs_golf10-inbreken.json` ontbreekt daarom.
6. Beeldscene voor de melding van het gesprek en de uitkijk (prefix `inbr-`), later in Electron.

## BESLUITEN EN VALKUILEN
- Sorry door een gast is een host-doorgifte, geen hostrecht: elke speler kan het, de host rekent alleen met de gegevens van de gast. Het bericht `sorry` draagt het geld van de gast (`g`); een nagemaakt bericht kost de gast hoogstens wat hij heeft.
- `sorryant` met `w: 'geen'` laat de gast lokaal praten; een oude host antwoordt niet en na `SORRY_WACHT_S` (1,5 s) praat de gast toch.
- De uitkijk zoekt de inbreker via de positie van zijn lichaam (figuur) bij de host binnen 25 m: of dat klopt als de inbreker binnen een interieur zit, is niet in het echte spel bekeken (de interieurruimte kan een andere positie geven). Valt dit tegen, dan in `kiesInbrekers` de deurplek van het pandzaad gebruiken.
- Toets H is te voet vrij (in voertuigen blijft H toeteren); `controls_test` meldt al "no two actions share a default key" vóór deze wijzigingen (0 is dubbel); niet aangeraakt.
- De regelverwijzing in `.specs-fire/standards/multiplayer.md` naar `coopnet.js:125-129` schuift mee met toegevoegde importregels boven FIGUUR_BAND: `node scripts/spec_check.mjs` controleert dat.

## NIET IN BEELD GEZIEN
Alles: de melding van het sorry van een gast, het uitkijkseintje, de bewonerstypes en het gesprek zijn alleen pure-, netwerk- (memtransport) en bronscantests. Geen Electron gedraaid; geen beeldscene toegevoegd.
