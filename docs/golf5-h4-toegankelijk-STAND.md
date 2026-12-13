# golf5-h4-toegankelijk: stand

Pakket: toegankelijkheid en taal (audit2-toegankelijkheid-taal, aspecten A en B). Branch `golf5-h4-toegankelijk`, vertakt van `integratie-0.73` (bf627278e).
Alles hieronder is alleen met node-tests en bronscans gecontroleerd: niets in beeld gezien, geen Electron, geen fps- of GPU-meting (nog niet gemeten).

## GEDAAN (bestand, test, commit)

1. Taalbewakers groen (audit2 bevinding 2, 16).
   - `key_literals_test` (was 14 treffers): `snelladenregels.js` ({F5}, {F9}), `player.js` ({CTRL}, {SPACE}), `coopgast.js`, `coopgastlokaal.js`, `coopgroep.js` ({SPACE}); `cutregister.js` (gegenereerde scene-id's `story-F1`) staat in `KEY_SKIP_FILES` (`scripts/release/design_rules.mjs`).
   - `text_audit_test` (was 29): spelertekst herschreven (`clubui.js`, `coopgast.js`, `coopstatus.js`, `heliringwedstrijd.js`, `streetevents.js`, `treindienststart.js`, `truckcareer.js`); de CHANGELOG-regels onder [Unreleased] herschreven; drie toegestane gevallen met reden in `scripts/text_audit_allow.json` (twee ingesproken "jongens", rolnaam "Stuurman": sleutel in bewaarde bemanningen).
   - `hud_text_audit`: drie teksten onder het woordbudget (`safehuizen.js`, `coopgastlokaal.js`, `loopbaanhandelnet.js`).
   - Test: `key_literals_test`, `text_audit_test`, `snelladen_test`, `key_tokens_test`. Commit 5183a87ad.
2. Meer tijd voor de bijbaanklok en solo-minigames (bevinding 1, deels): `game/js/bijbaanklok.js` (nieuw), `difficulty.js` (`scaleTimeLimitHelp`), `sidejobs.js`, `sidejob_bezorger.js`, `coopbijbaan.js`, `hengelen.js`, `kermis.js`, `pannenkoek.js`, `skatetricks.js`, `skatefietsrules.js`, `skatefiets.js`, `skatepark.js`. Wedstrijden en PvP houden dezelfde klok. Test: `scripts/meertijd_test.mjs`, `difficulty_activiteiten_test`, `difficulty_activiteiten2_test`.
3. Aanvalsbuffer (A023): `game/js/attackbuffer.js`, `combat.js`. Test: `scripts/attackbuffer_test.mjs`.
4. Muis rauw (A009): `game/js/input.js` (`unadjustedMovement`, terugval bij NotSupportedError). Test: `scripts/muisrauw_test.mjs`.
5. B058 inlooptijd op J/N: `game/js/jnvraag.js` (`INLOOP_MS` 400, `zetInloop` voor tests). Test: `scripts/coop/jnvraag_test.mjs`; zeven coop-tests die direct na het openen antwoorden roepen `zetInloop(0)` aan (groep, hostwissel, overname_hard, loopbaanhandel_net, vrachtkonvooinet, coopmissie, loopbaansamen).
6. Taalfouten en jargon (bevinding 14, 15, 17 deels): "word je teruggezet", "Leest statuswijzigingen voor", [gespetter], startplek binnen, passieve stand, "Het beeld wordt klaargezet", Draagbare spelcomputer, Gezocht-sterren, beletselteken in de vliegles.
7. Leestijd voor verhaalregels zonder stem (bevinding 6): `story.js`. Test: `scripts/leestijd_verhaal_test.mjs`.
8. Landingsregel van de heli volgt de kleurenstand (bevinding 18): `heliflight.js`. Test: `scripts/heli_kleurstatus_test.mjs`.
9. Contrast ondertitels naar de ondertitelgroep (bevinding 13): `pausemenu.js`.
10. Mono-geluid (bevinding 11): `monoaudio.js`, `audio.js`, `settings.js` (monoGeluid), `settingsrules.js`, `pausemenu.js`. Test: `scripts/monoaudio_test.mjs`, `spelmenu_test`. `coop_coverage.json`: attackbuffer en monoaudio als niet-coop-relevant met reden.

## Al gedaan door anderen (geverifieerd in de code, niets te doen)

- A053 controller valt weg: `gamepad.js` `gamepaddisconnected` roept `hooks.padLost` (P28), test `pad_wegval_test`.
- A089 vibratie pass en fail: `cinematics.js` `showBanner` roept `hapticEvent('pass'|'fail')`.
- A037 een druk een vraag: `jnvraag.js` (`jnAntwoord`) verbruikt de druk.
- A034 pad-kant: `controls.js` `vraagOverlay` en `VRAAG_INLOOP_MS` (P28), test `vraag_voertuig_test`.

## BEZIG

Niets.

## VOLGENDE STAPPEN

1. Bevinding 17: regel in `scripts/text_audit.mjs` voor '...' in UI-teksten (de gesproken regels op de allowlist).
2. Bevinding 19: middenstip als schakelaar onder Toegankelijkheid (`settings.js`, `a11y.css`, `pausemenu.js`; test: bronscan plus settingsrules).
3. Bevinding 8: `jaNeeTekst()` met {J} en {N} (M: 22 regels in 13 bestanden), daarna `KEY_WORD_RE` uitbreiden.
4. Meer tijd voor de bijbanen die hun klok uit een eigen simulatie afleiden (`sidejob_binnenvaart.js`, `sidejob_zeeschip.js`) en voor races met een tijdslimiet.
5. Bevinding 10 (bijbaan tegenover klus) en "Quicktime-events" hernoemen: raakt veel plekken en zoektermen; eerst een besluit over de woorden.
6. Beeldscenes voor de nieuwe plek van Contrast ondertitels en de Mono-schakelaar in `scripts/beeld/scenes.json` (nog niet toegevoegd).

## BESLUITEN EN VALKUILEN

- Niet gemeten en niet in beeld gezien: alle tekst, de bijbaanklok, de muis, de aanvalsbuffer (150 ms), mono-geluid (niet beluisterd). Het gevoel moet iemand spelen.
- Meer tijd voor de bijbanen werkt via de aftelling in `sidejobs.js` (dt gedeeld door de factor) en de afnamesnelheid van de bezorger. Bijbanen die hun `timeLeft` elk frame uit een eigen simulatie afleiden (`sidejob_binnenvaart.js`, `sidejob_zeeschip.js`) nemen de factor nog niet mee. De 28 bestanden uit de audit zijn dus niet allemaal gedekt.
- De gast: de host rekent een bijbaan van een gast met de factor die die gast stuurde (`n.helptijd[slot]`), niet met die van wie het spel opende.
- `scripts/coop/loopbaanhandel_net_test.mjs` heeft een rode stap ("een gast verkoopt aan een andere gast", kas 0 !== -80) die er ook was voor de wijzigingen aan de tekst; niet onderzocht.
- `scripts/coopbestuur_proxy_pariteit_test.mjs` faalt op "proxy.dive ontbreekt en player.js leest hem": komt van de duikwijziging op `integratie-0.73`, niet van dit pakket; niet onderzocht.
- `jnAntwoord` heeft een inlooptijd van 400 ms: nieuwe tests die een vraag openen en meteen J sturen moeten `zetInloop(0)` aanroepen.
- "Een pallet teveel" (`loopbaanbarks_data.js`) is niet aangeraakt: de regel is mogelijk ingesproken (nieuwe opname vraagt akkoord van de eigenaar).
- Gewijzigde bestaande regels in de CHANGELOG ([Unreleased]) kunnen conflicteren met andere squads; houd de woorden, niet de zinsvolgorde.
- Geen nieuwe gesproken tekst, dus geen `scripts/tts_jobs_golf5-h4-toegankelijk.json`.
