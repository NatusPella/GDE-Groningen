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

## GEDAAN (vervolg)

5. B058 inlooptijd op J/N (,  400,  voor tests). Test: ; zeven coop-tests die direct na het openen antwoorden roepen  aan (groep, hostwissel, overname_hard, loopbaanhandel_net, vrachtkonvooinet, coopmissie, loopbaansamen).
6. Taalfouten en jargon (audit2 14, 15, 17 deels): coopnet (word je), Leest (Schermnarratie), [gespetter], startplek binnen, passieve stand, Het beeld wordt klaargezet, Draagbare spelcomputer, Gezocht-sterren, beletselteken in de vliegles.
7. Leestijd voor verhaalregels zonder stem (bevinding 6): . Test: .
8. Landingsregel heli volgt de kleurenstand (bevinding 18): . Test: .
9. Contrast ondertitels naar de ondertitelgroep (bevinding 13): .
10. Mono-geluid (bevinding 11): , ,  (monoGeluid), , . Test: , . : attackbuffer en monoaudio als niet-coop-relevant.

## BEZIG

Niets.

## VOLGENDE STAPPEN

1. Bevinding 17: regel in  voor '...' in UI-teksten (met de 17 gesproken regels op de allowlist).
2. Bevinding 19: middenstip als schakelaar onder Toegankelijkheid (, , ; test: bronscan plus settingsrules).
3. Bevinding 8:  met {J} en {N} (M: 22 regels in 13 bestanden), daarna  uitbreiden.
4. Meer tijd voor de bijbanen die hun klok uit een eigen simulatie afleiden (, ) en voor de races met een tijdslimiet.
5. Bevinding 10 (bijbaan tegenover klus) en 'Quicktime-events' hernoemen: raakt veel plekken en zoektermen, eerst besluit over de woorden.
6. Beeldscenes voor de nieuwe plek van Contrast ondertitels en de Mono-schakelaar in  (nog niet toegevoegd).

## BESLUITEN EN VALKUILEN

- Niet gemeten en niet in beeld gezien: alle tekst, de klok van de bijbanen, de muis. Het gevoel van de aanvalsbuffer (150 ms) en van de rauwe muis moet iemand spelen.
- Meer tijd voor de bijbanen werkt via de aftelling in `sidejobs.js` (dt gedeeld door de factor) en de afnamesnelheid van de bezorger. De bijbanen die hun `timeLeft` elk frame uit een eigen simulatie afleiden (`sidejob_binnenvaart.js`, `sidejob_zeeschip.js`) nemen de factor nog niet mee: dat is een eigen stap. De 28 bestanden uit de audit zijn dus niet allemaal gedekt.
- De gast: de host rekent een bijbaan van een gast met de factor die die gast stuurde (`n.helptijd[slot]`), niet met die van wie het spel opende.
- `scripts/coop/loopbaanhandel_net_test.mjs` had vóór en na mijn wijziging een rode stap ("een gast verkoopt aan een andere gast", kas 0 !== -80); de tekstwijziging in `loopbaanhandelnet.js` (J en N als token) raakt dat niet. Niet onderzocht (valt buiten dit pakket).
-  faalt op "proxy.dive ontbreekt en player.js leest hem": komt van de duikwijziging van p30/zwemcamera op , niet van dit pakket (niet onderzocht).
-  heeft nu een inlooptijd van 400 ms: nieuwe tests die een vraag openen en meteen J sturen moeten  aanroepen.
- Niet gedaan en uitgezocht: A023/A009/A089/A053/A037/A034 waren deels al door anderen gedaan (zie boven); A089 en A053 hoefden niet. Bevinding 14 "Een pallet teveel" () is niet aangeraakt omdat de regel mogelijk is ingesproken (eigenaar-akkoord nodig voor een nieuwe opname).
- Gewijzigde bestaande regels in de CHANGELOG ([Unreleased]) kunnen conflicteren met andere squads; houd de woorden, niet de zinsvolgorde.
