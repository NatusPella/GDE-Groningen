# Integratiestand 13-12 (branch integratie-0.73)

Overdrachtsdocument voor wie de reparatie na de merges van golf3-p26, golf3-p28 en golf3-p27 overneemt.
Werkmap: `.claude/worktrees/integratie-0.67`. Geen push, merge of tag door de agent.

## GEDAAN

- `scripts/coop/gaststartscene_test.mjs`: de test stuurde het verzonnen scène-id `gast-scene`. Sinds p26 (#1598) speelt een host alleen een
  gedeelde scène waarvan het id in `game/js/cutregister.js` staat. De code klopt; de test gebruikt nu het echte id `A1.1`. Groen (8 ok).
- `scripts/coop/hostwissel_test.mjs` ('overdracht klaar: client,host,eigen'): ECHTE oorzaak was een latente race in `coopnet.js`:
  `session.onevent` riep `handleEvent(world, ...)` aan zonder te kijken of de sessie nog de huidige was. Na een hostwissel kwam het
  `weg`-bericht (spel gestopt) van de OUDE host nog binnen op de oude sessie van een niet-nieuwe gast, terwijl diens nieuwe sessie al
  stond; `handleEvent` paste dat toe op `world.coopNet` (de nieuwe) en stopte die. Het hing af van de volgorde van eerdere tests (de jitter
  van de geheugenlink), daarom faalde alleen de laatste test in de volledige run. Fix: `session.onevent` negeert een gebeurtenis als
  `world.coopNet.session !== session`. Geen verband met `erfGezocht` (p26) of `helptijd` (p28). `hostwissel_test`: 29/28 ok.
- `scripts/coop/hostonly_audit_test.mjs`: geen nieuw hostrecht. De ene extra zin "alleen de host" in `coopnet.js` is het commentaar bij
  `case 'helptijd'` (p28): een gast meldt zijn Meer tijd-factor en de host luistert, zoals bij de andere gast-naar-host-berichten; de keuzetijd
  volgt de langzaamste speler. Baseline en blok in `docs/COOP-HOSTONLY-AUDIT.md` opnieuw gegenereerd (`hostonly_scan.mjs --schrijf`). 4/4 ok.
- `scripts/empty_catch_test.mjs`: geen ESM-fout maar een assert: 392 lege catch-blokken tegen budget 389. De drie nieuwe zaten in
  `framesafe.js`, `pausemenu.js` en `settings.js` (p28) en melden nu via `devWarn`. Budget niet verhoogd (389/389).
- `node scripts/spec_check.mjs --write`: `verhaal.md` regels zonder opname 85 naar 64. Dat volgt de bron: `voice_coverage.mjs` meldt
  64 alleen-tekst-regels na de TTS-ronde van 13-12. Daarna 0 fouten.
- Hertest groen: alle `scripts/coop/*_test.mjs` (74), `beeld_test`, `import_cycles_test` (0 cycli), `coop_coverage_audit_test`, `savegame_test`,
  `cutregister_test`, `gfx_budget_test`, `workflow_yaml_test`, `framebody_guard_test`, `compat_settings_test`, `a11y_test`.
  Niet bekeken: de volledige suite, `province_test`, zware audits en de Electron-verhaaltest (coördinator).

## BEZIG

- Niets.

## VOLGENDE STAPPEN

- De coördinator draait `test_all --fase=licht|zwaar` en de releasegate.

## BESLUITEN EN VALKUILEN

- Een test of baseline alleen aanpassen als de nieuwe waarde aantoonbaar klopt; anders de code repareren.
- `git add` alleen op eigen bestanden, nooit `git add -A`.
- `git show` per bestand over heel `game/js` is te traag (ruim 2 minuten per revisie); gebruik `git diff <basis> HEAD -- game/js` en zoek op `catch`.
- Een test die alleen in de volledige run faalt maar los slaagt: bisecteer met een kopie van de test waarvan `t()` filtert op titel; de gedeelde toestand is vaak de jitter van `createLink` (zelfde seed, ander aantal berichten).
- Vergelijken met de basis: sparse worktree van `1c7ef73d5` (`git worktree add --no-checkout`, sparse op `game/js`, `scripts`).

## MERGEROUTINE GOLF 3 EN GOLF 4 (13-12, tweede ronde)

Volgorde en uitkomst per branch (alle in integratie-0.73, elke merge-commit eindigt op de Co-Authored-By-regel):

| Branch | Gemerged | Conflicten en oplossing | Controles na de merge |
|---|---|---|---|
| golf3-p29 (canon/verhaal) | ja | `verhaal.md`, `COOP-HOSTONLY-AUDIT.md`, `hostonly_baseline.json`: tellers; HEAD-kant gekozen en daarna `hostonly_scan.mjs --schrijf` en `spec_check.mjs --write` | groen; `todo.js` kreeg een lege catch erbij, vervangen door een echte terugval (budget 389) |
| golf3-f1-ux | ja | `scenes.json`: union per id (3 scenes erbij) | groen |
| golf3-f2-qa | ja | `scenes.json`: union per id | `invariantpanel.js` en `runsummary.js` hadden lege catches (nu een echte terugval); `ci_suites_test` faalde op CRLF in de werkkopie van `klein.yml` (test leest nu CRLF-tolerant) |
| golf3-f3-perf | ja | `scenes.json`: union per id | groen |
| golf3-f4-visuals | ja | `scenes.json`: union per id | groen |
| golf3-f5-fun | ja | `coopstatus.js`: politie-zin van HEAD, trein-zin samengevoegd (machinist starten plus passagier); `COOP-DEKKING-21-11.md` opnieuw gegenereerd | `coopstatus_test` gebruikte de rondvaart (`missie/boat`, sinds #1565 "deels") als nee-voorbeeld: nu een onbekende bijbaan; regelverwijzing in `multiplayer.md` bijgewerkt |
| golf3-f6-schermen | ja | `index.html`, `a11y.css`, `main.js`: de P28-kant (HEAD) behouden; `scenes.json`: union, ui-scenes achteraan en `ui_scenes.mjs` opnieuw geschreven | `schermen_review_1312_test` (U2, U4) volgt de P28-oplossing (`ds-z-knop`, `--ds-focus-pad`) |
| golf3-f7-streaming | ja | geen | drie lege catches in `tileparts.js` en `tilestore.js` tellen nu het weggevallen-worker-geval |
| golf3-f8-echteplekken | ja | geen | `sportplekken.js` stond niet in `coop_coverage.json`: nietCoopRelevant (pure kaartdata) |
| golf4-g1-voertuigen | ja | `coopnet.js` (`endCoop`: beide lijsten samengevoegd, `coopVerkeersboete` erbij), `coop_coverage.json` (camerastand erbij), `scenes.json`, dekkingsdoc | lege catch in `player.js` meldt via `devWarn` |
| golf4-g2-npc | ja | `sidejobs.js` (beide imports: werkkleding en `currentStep`), dekkingsdoc | drie lege catches melden via `devWarn` |
| golf4-g3-balsport | ja | `scenes.json`: union | `padel.js` importeerde `reducedMotion` uit `a11y.js` dat het niet exporteert: nu uit `motion.js` (brak elke test die padel laadt, o.a. `gastreset_test`) |
| golf4-g4-vliegen-samen | ja (worktree schoon, laatste commit 26 min oud) | `scenes.json`: union | groen |
| golf3-p30 | overgeslagen (nog niet klaar, de coördinator merget later) | | |

Valkuil voor een volgende merge: `scripts/beeld/ui_scenes.mjs` herschrijft alles vanaf de eerste `ui-`-scene; zet nieuwe scenes dus vóór de ui-scenes
(of union per id en dan de ui-scenes achteraan) voordat je het script draait, anders verdwijnen scenes. `scene3d.js` staat op 4487 regels (grens 4500).
Niet bekeken: de volledige suite, `province_test`, zware audits, Electron.

## MERGEROUTINE RONDE 2 (13-12, tweede merge-agent)

Alle merges in integratie-0.73, elke merge-commit eindigt op de Co-Authored-By-regel. Na elke merge: `node --input-type=module --check` op geraakte JS, import_cycles, coop_coverage_audit, beeld, spec_check, streamsoepel_wiring, empty_catch (budget 389) en de tests die de branch meebracht.

| Branch | Gemerged | Conflicten en oplossing | Reparaties na de merge |
|---|---|---|---|
| golf3-p30 (state-machines, houders) | ja | `coopnet.js` (import `runReset` erbij), `hostwissel_test.mjs` (dynamische imports van HEAD plus `HW`), dekkingsdoc opnieuw gegenereerd | lege catch in `lifecycle.js` meldt via `console.warn` (de module is bewust zonder imports); verwijzing in `multiplayer.md` naar `coopnet.js:124-128`; `invariantpanel.js` en `scripts/qa/fuzz/kern_solo.mjs` laden nu de betekenisregels van p30 (`createInvariantChecker`, `brokenNow`) naast `invariantswatch.js` (kern_samen deed dat al); nieuwe `invariantslive_test.mjs` (testdekking-ratel eiste een test) |
| golf3-p31 (CI-triage) | ja | `scene3d.js` (p31-kant: `swimFloorAt` met `dive = 0`; blijft 4487 regels), `bezitinterior_test.mjs` (p31-kant) | `script.json` opnieuw gebouwd (`build_story_data.mjs`) omdat p29 (canon) en de TTS-ronde van p31 elkaar kruisten; pins in `voice_lookup_audit_test` (3483 opgenomen, 131 autorit, 117 uit lines) en drie Kiezelweek-regels in `voice_wacht.json`; `sportplekken.js` in `BUILD_ONLY`; `threemock.mjs` kreeg `ShaderLib` (atmosphere3d.js uit golf3-f4 liep het door bij het laden: `bezit3d_mock_test` was rood) |
| golf8-besluiten-tekst | ja | geen | groen |
| golf5-h1-wereldfysica | ja | `COOP-GAST.md` (beide secties), `scenes.json` (union per id, ui-scenes achteraan) | groen |
| golf5-h2-audiomix | ja | `cutscenesfx.js` (h2-cues voor M18.8 en M18.9) | `voiceprewarm.js`: lege catches melden via `devWarn`; nietCoopRelevant in `coop_coverage.json` |
| golf5-h3-racen | ja | `flitspaal.js` (beide imports) | importkring garages, tuningworkshopui en routing: `routing.js` wordt lazy geladen (precedent `bezitui.js`); `flitsrecord`, `grotegarage`, `herkansing`, `sterren` in `coop_coverage.json` |
| golf5-h4-toegankelijk | ja | 13 bestanden: teksten (h4-formulering waar h4 de tekst herschreef, HEAD waar HEAD de tekst bewust wijzigde), `settingsrules.js` (HEAD-lijsten plus `monoGeluid`), `coop_coverage.json` en `spelmenu_test.mjs` (union) | `subtitleContrast` staat in Instellingen op het tabblad Geluid (de rij stond er al in h4, `TAB_KEYS` niet); `vliegstand` in `spelmenu_test`; lege catch in `input.js`; `closeRadial` in `main.js` via `fg('radial.sluit', ...)` (framebody_guard_test) |
| golf5-h5-politie-gevaar | ja | `pedestrians.js` (imports van beide kanten), `scenes.json` (union) | `gevaarlijst` in `coop_coverage.json` |
| golf8-besluiten-regels | ja (worktree schoon, 13 min oud) | `clothingpanel.js` (`pieceDisguises` van HEAD met `woreLater` van de branch), `coopgast.js`, `coopgastlokaal.js` (h4-formulering, voorstel `verhaalstap` van de branch), `coopglue.js`, `coopgroep.js`, `coopmissie.js` en `multiplayerwedstrijd.js` (`verzoekBlok(world, van)`: `wantedVan` van de gast; `van === null` slaat de sterrencheck over), `controller_ingame_audit.mjs` | `coopcheck434_test`: een politieauto mag elke speler sturen (besluit 11); `hostStartVooruit` korter dan 140 tekens; `purchaseundo.js` lege catches via `devWarn`; `padcombo` en `voertuigwissel` in `coop_coverage.json` |

Valkuilen deze ronde:
- `git checkout --theirs <bestand>` neemt het hele bestand van de andere kant en gooit de automatisch samengevoegde stukken van HEAD weg; gebruik `git checkout -m -- <bestand>` om het conflict terug te halen (markers heten dan `ours`/`theirs`) en los per stuk op.
- `scenes.json`: union per id door beide kanten te parsen (basis, HEAD, branch), de nieuwe scenes van de branch vóór de eerste `ui-`-scene te zetten en met 2 spaties terug te schrijven; daarna `node scripts/beeld/ui_scenes.mjs --check`.
- Een module die een nieuwe `game/js/*.js` meebrengt heeft een regel nodig in `scripts/coop_coverage.json` (`nietCoopRelevant` met reden), anders is `coop_coverage_audit_test` rood.
- `rules_audit` meldt drie 'belangrijk' (bestandsnaam `bijbaanklok.js`; 'Xbox'/'Switch' als sleutel in de padindeling-picker van h4): niet blokkerend, niet aangepast.
- B058 (J en N tellen pas 400 ms na het openen van een vraag, `jnvraag.js`): testbank en tests die direct antwoorden moeten `zetInloop(0)` aanroepen; `scripts/coop/netsessie.mjs` en `viersp_hostwissel_test.mjs` doen dat nu (`muggings_net_test`, `figuur_net_test` en `viersp_hostwissel_test` waren rood sinds de merge van golf5-h4).
- `hostonly_baseline.json` en `COOP-HOSTONLY-AUDIT.md` opnieuw geschreven: de vijf nieuwe meldingen zijn rolcontroles voor een gast (invariants, ringrace, streekuitdaginglive, voertuigwissel) en een commentaarregel ("niets host-only") in bijbaanklok.js, geen nieuw hostrecht. Let op: `voertuigwissel.js` (LT + Y) doet niets voor een gast ("een gast stapt via de haken van de host"): of dat past bij "elke speler gelijk" is aan de coördinator.
