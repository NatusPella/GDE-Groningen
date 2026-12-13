# golf5-h4-toegankelijk: stand

Pakket: toegankelijkheid en taal (audit2-toegankelijkheid-taal, aspecten A en B). Branch `golf5-h4-toegankelijk`, vertakt van `integratie-0.73` (bf627278e).
Alles hieronder is alleen met node-tests en bronscans gecontroleerd: niets in beeld gezien, geen Electron, geen fps- of GPU-meting (nog niet gemeten).

## GEDAAN (bestand, test, commit)

1. Taalbewakers groen (audit2 bevinding 2, 16).
   - `key_literals_test` (was 14 treffers): `snelladenregels.js` ({F5}, {F9}), `player.js` ({CTRL}, {SPACE}), `coopgast.js`, `coopgastlokaal.js`, `coopgroep.js` ({SPACE}); `cutregister.js` (gegenereerde scene-id's `story-F1`) staat nu in `KEY_SKIP_FILES` (`scripts/release/design_rules.mjs`).
   - `text_audit_test` (was 29): spelertekst herschreven (`clubui.js`, `coopgast.js`, `coopstatus.js`, `heliringwedstrijd.js`, `streetevents.js`, `treindienststart.js`, `truckcareer.js`); de CHANGELOG-regels onder [Unreleased] (host, gastheer, dooien, "zijn" als algemeen) herschreven; drie toegestane gevallen met reden in `scripts/text_audit_allow.json` (twee ingesproken "jongens", rolnaam "Stuurman" omdat die de sleutel is in bewaarde bemanningen).
   - `hud_text_audit`: de drie teksten boven het woordbudget zijn korter (`safehuizen.js`, `coopgastlokaal.js`, `loopbaanhandelnet.js`, die laatste met {J} en {N} als token).
   - Test: `key_literals_test`, `text_audit_test`, `snelladen_test`, `key_tokens_test`. Commit 5183a87ad.
2. Meer tijd voor de bijbaanklok en solo-minigames (audit2 bevinding 1, deels).
   - `game/js/bijbaanklok.js` (nieuw), `difficulty.js` (`scaleTimeLimitHelp`), `sidejobs.js` (aftelling), `sidejob_bezorger.js` (warme maaltijd), `coopbijbaan.js` (klok die de gast toont), `hengelen.js`, `kermis.js`, `pannenkoek.js`, `skatetricks.js`, `skatefietsrules.js`, `skatefiets.js`, `skatepark.js`. Wedstrijden tegen anderen en PvP houden dezelfde klok.
   - Test: `scripts/meertijd_test.mjs` (nieuw), `difficulty_activiteiten_test`, `difficulty_activiteiten2_test` (patroon bijgewerkt).
3. Aanvalsbuffer (A023): `game/js/attackbuffer.js`, `combat.js`. Test: `scripts/attackbuffer_test.mjs`.
4. Muis rauw (A009): `game/js/input.js` (`unadjustedMovement`, terugval bij NotSupportedError). Test: `scripts/muisrauw_test.mjs`.

## Al gedaan door anderen (geverifieerd in de code, niets te doen)

- A053 controller valt weg: `gamepad.js` `gamepaddisconnected` roept `hooks.padLost` (P28), test `pad_wegval_test`.
- A089 vibratie pass en fail: `cinematics.js` `showBanner` roept `hapticEvent('pass'|'fail')`.
- A037 één druk één vraag: `jnvraag.js` (`jnAntwoord`) met verbruik van de druk.
- A034 pad-kant: `controls.js` `vraagOverlay` en `VRAAG_INLOOP_MS` (P28), test `vraag_voertuig_test`.

## BEZIG

- B058 inlooptijd van het toetsenbord-antwoord (J/N) in `jnvraag.js` (`INLOOP_MS`): nog te controleren tegen de coop-tests die direct na het verschijnen een J sturen.

## VOLGENDE STAPPEN

1. B058 afronden: `scripts/coop/jnvraag_test.mjs` uitbreiden (antwoord binnen 400 ms telt niet, daarna wel; de druk blijft staan) en de coop-tests die J direct sturen laten de tijd vooruit lopen.
2. Audit2 bevinding 14 en 15 (taalfouten en jargon): `coopnet.js:901,937` "word je", `pausemenu.js:924`, `soundcaptions.js:15`, `coopstatus.js:189`, `unlockrule.js:45`, `loadlogic.js:116`, `benchstats.js:234`, `pausemenu.js:904,854-856,915`. Test: bronscan.
3. Bevinding 17 (drie puntjes): `vliegschool.js:835`; regel in `text_audit`.
4. Bevinding 6: Leestijd ook voor verhaalregels (`story.js:729,770,1126`).
5. Bevinding 8: `jaNeeTekst()` met {J} en {N} (M, groot: 22 regels in 13 bestanden).
6. Bevinding 13 (ondertitelopties bij elkaar), 18 (`markerColors` in `heliflight.js`), 19 (middenstip).

## BESLUITEN EN VALKUILEN

- Niet gemeten en niet in beeld gezien: alle tekst, de klok van de bijbanen, de muis. Het gevoel van de aanvalsbuffer (150 ms) en van de rauwe muis moet iemand spelen.
- Meer tijd voor de bijbanen werkt via de aftelling in `sidejobs.js` (dt gedeeld door de factor) en de afnamesnelheid van de bezorger. De bijbanen die hun `timeLeft` elk frame uit een eigen simulatie afleiden (`sidejob_binnenvaart.js`, `sidejob_zeeschip.js`) nemen de factor nog niet mee: dat is een eigen stap. De 28 bestanden uit de audit zijn dus niet allemaal gedekt.
- De gast: de host rekent een bijbaan van een gast met de factor die die gast stuurde (`n.helptijd[slot]`), niet met die van wie het spel opende.
- `scripts/coop/loopbaanhandel_net_test.mjs` had vóór en na mijn wijziging een rode stap ("een gast verkoopt aan een andere gast", kas 0 !== -80); de tekstwijziging in `loopbaanhandelnet.js` (J en N als token) raakt dat niet. Niet onderzocht (valt buiten dit pakket).
- Gewijzigde bestaande regels in de CHANGELOG ([Unreleased]) kunnen conflicteren met andere squads; houd de woorden, niet de zinsvolgorde.
