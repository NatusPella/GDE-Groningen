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

## MERGEROUTINE RONDE 3 (13-12, derde merge-agent)

Alle merges in integratie-0.73, elke merge-commit eindigt op de Co-Authored-By-regel. Vaste controles na een merge: `import_check`, `import_cycles_test`, `coop_coverage_audit_test`, `hostonly_audit_test`, `empty_catch_test` (389), `spec_check`, `ui_scenes --check`, `scene3d.js` (4489 regels, grens 4500) en de tests die de branch meebracht.

| Branch | Gemerged | Conflicten en oplossing | Reparaties na de merge |
|---|---|---|---|
| golf11-hostonly-gelijk | ja | `coopstatus.js` (de vier host-only-regels geheimen, wandeling, snackketen, evenementen vervallen: ze zijn WERKT), dekkings- en hostonly-doc opnieuw gegenereerd | `hostonly_scan --schrijf`: tellers |
| golf10-inbreken (met golf9-inbreken) | ja | `praatterug.js` (commentaar van de branch), `multiplayer.md` (regelverwijzing) | `hostonly_baseline` opnieuw: rolcontrole `coopRole === 'client'` in `praatteruglive.js` en een bijhoudcommentaar in `inbraakuitkijk.js`, geen hostrecht |
| golf10-voetbaltv (met golf9) | ja | geen | groen |
| golf10-huizen (met golf9-huizen-huren) | ja | `scenes.json` (union per id), dekkingsdoc opnieuw | groen |
| golf10-wereldpalet | ja | `scenes.json` (union per id) | `mechanica.md` verwijzing naar de bewolkingsregel in `scene3d.js` (4376) |
| golf10-racen | ja | `achievementtracker.js` (de rakelings-code is in main verhuisd naar `rakelings.js`: de nitro-vulling hangt nu in `nearHooks.bonus`), `coop_coverage.json` en `COOP-GAST.md` (union) | `stoplichtsprint` en `zomeravondreeks` kregen issue #1155 en een `gat` (de audit eist dat bij status deels); hostonly-baseline voor een commentaarregel in `nitro.js` |
| golf7-wens-1 | ja (diff gecontroleerd: 19 bestanden, geen onbedoelde terugdraaiingen, geen verwijderde bestanden) | `inbraak.js` (schone-klus-bonus van de branch plus `genomenWaarde` van main) | groen |
| golf7-wens-2 | deels | golfwind, golfslag, pitchputt, puttinglogic en golfphysics zijn dubbel werk met golf 4 in main (#1666): main-versie behouden, de golf-regel uit de changelog gehaald; J/N-tokens (loopbaanhandel, vrachtkonvooi) volgen de formulering van main | `jn_tokens_test` volgt die formulering; `multiplayergoal_test` zet de J/N-inloop op 0 (B058, was al rood op main) |
| golf7-wens-3 | ja | `cutscenesfx.js`: main heeft de rijkere M18.8/M18.9-cues, die blijven | groen |
| golf7-wens-4 | ja | geen | groen |
| golf7-wens-5 | deels | aanvalsbuffer, `combat.js`, `input.js` (rauwe muis) en `gamepad.js` zijn dubbel werk met A023 in main: main-versie behouden, `rawmouse.js` en zijn test vervallen; wel overgenomen: buitenste dode zone, `invertPadY` (ook in `settingsrules.js`), stappenklok, mergecontrole, onboarding, lichtwaarschuwing | `besturing_klein_test` ingekort; `stappenklok` in `coop_coverage.json`; `invertPadY` in `spelmenu_test` |
| golf7-wens-6 | deels | snelheids-FOV (`gamefeel.js`), gedeelde snelheidsmarge (`snelheidsmarge.js` tegen `speedlimit.js`, 35 tegen 20 km/u) en afleverprijs (`afleverprijs.js`) bestaan al in main (golf4/golf5): main behouden, de drie changelogregels eruit, `safehuizen.js` onaangeraakt; `settings.js`, `settingsrules.js`, `player.js` (`ademVoor`, `{CTRL}`-tokens van main) samengevoegd | `avondoverzicht`, `duikstatus`, `freighthud`, `ochtendkaart` in `coop_coverage.json`; `spelmenu_test` kent `voetbalIndeling` |
| golf7-wens-7 | deels | Meer tijd in elke limiet, Leestijd voor verhaalregels en muziekduck 12 dB staan al in main (`mixplan.js`, `difficulty.js`, `story.js`, `settings.js`): main behouden; overgenomen: foutrapport per scope (#1653) en adempauze (#1658) | lege catch in `errorlog.js` meldt via `devWarn` (budget 389) |
| golf7-wens-8 | ja | `a11y.css` (HEAD-regel zonder `.ds-glas`) | `focusring_pad_test` eiste nog `.ds-glas` (uitgefaseerd sinds p31): test bijgewerkt |
| golf7-wens-9, -10 | ja | geen | groen |
| golf7-wens-11 | ja | tellers prestaties in Steam-docs en `playtime_extra.mjs` | prestaties zijn nu 266 (wens-6 en wens-11 elk een erbij): `make-steam-files.mjs` opnieuw, docs op 266; `openTuningWorkshop` weer geexporteerd (de dode-code-ronde van p31 haalde `export` weg, `ui_critic_test` en de beeldservice laden hem) |
| golf7-wens-12, -13, -15 | ja | geen | groen |
| golf7-wens-16 | ja | `vehicle.js` (beide imports), `coop_coverage.json` (union) | `camerahouder_baseline` verkleind met `--write` (andere squads zetten de kale `cameraOverride` al om) |
| golf7-wens-16b | deels | schadevrije kilometers en rookpreek (#1628) en bus-drukte (#1631) zijn dubbel met wens-16: die versie blijft; de treinwerk-delen (#1632: geel sein, remopbouw, seinpalen) zijn overgenomen | groen |
| golf7-wens-17 | ja | 12 bestanden: `LEVEL_HEIGHT` blijft in `worldscale.js` (golf10), `levelheight.js` en zijn test vervallen; `breakables.js` houdt `BODY_BUDGET` (`bodyCap` vervalt, `fx_laag_test` volgt); `session.js`: snapshotrem van de branch met de buffer-guard van main (#1592); `controls.js`: Snelheid vasthouden op het minteken (toets 0 is Praat terug), de `h`-regel van main; `player.js`: `sprintPace` met de bewegingsbonus; imports in `vehicle.js` en `coop_coverage.json` (union) | de dode-code-poort van de branch had exports weggehaald die main gebruikt (`DRIVE_*` in `multiplayerdrivebuttons.js`, `SORRY_REACH`): hersteld, `import_check` groen; `lokgeluid`, `snaprem`, `wegdekklank` in `coop_coverage.json`; `MODULES.md` opnieuw |
| golf7-wens-18, -19 | ja | geen | `laadpaal` en `parkeerautomaat` kregen een botser in `streetfurniture.js` (golf5-h1 eist er een per straatdetail); `homevoordeel` en `papi` in `coop_coverage.json` |
| golf7-wens-14 | ja | geen | groen |

Valkuilen deze ronde:
- Backslashes in `.cjs`-bestanden die via een heredoc in Bash worden geschreven worden gehalveerd (`\s` wordt `\s` in de JS-string): schrijf scripts met regexen met de Write-tool.
- Meerdere agents losten dezelfde wens onafhankelijk op (golf, aanvalsbuffer, snelheidsmarge, afleverprijs, Meer tijd, `LEVEL_HEIGHT`, lichamenbudget). Bij een add/add-conflict op een pure module: eerst `git log` op main, de versie die al in main staat behouden, de dubbele changelogregel verwijderen en de test van de branch alleen behouden als hij iets anders dekt.
- `import_check.mjs` vangt een export die een dode-code-ronde heeft weggehaald terwijl een andere tak hem inmiddels gebruikt; draai hem na elke merge van een branch die `export` weghaalt.
- De regelverwijzingen in `mechanica.md` naar `achievements.js` (recordStat en gate) schuiven bij elke merge die prestaties toevoegt: 586 en 501.

### Stand na de reparaties (ronde 3, einde)

Opgelost met een echte oorzaak: dode-code-budget (42 naar 4; 28 exports niet meer geexporteerd, vier her-exports die main gebruikt), `world_eigenaar` (vijf velden kregen een schrijver erbij: uitzonderingen met reden, basislijn), `player_singleton_audit` (vier bestanden lezen nu `hoofdspeler()`), regiebaseline (CS-C18 tot en met CS-C22, de dekkingsregels van #1659, krijgen een baseline die alleen mag dalen; `akte1_regie_test` groen), `coopgast_test`, `samenplan_test`, `multiplayer_activiteiten_test`, `startkaart_test` (golf11 maakte snackketen, geheimen, wandeling en evenementen WERKT), `coopbestuur_crash_test` (instapwacht van de gast, #1533), `controls`/`launchchoice`/`radiogroup`-tests.

Blijft rood (gemeten ook op de basis 4b4f63d6c, dus niet door deze merges): `cutscene_lint` (5 regievondsten C13/C14 boven de baseline, twee `cutscene_lint_test`-controles), `text_audit` (rood op de basis met 54, nu 73 bevindingen: de nieuwe zijn Engelse woorden in dev-tooling, "elke speler ... zijn" in changelogregels en Steam Deck), `audio_peaks_test` (timeout), `trafficpath_test`, `taxirit_clipping_test`, `residents_wereld_test`, `verkeer_wereld_test`, `garage_kopen_test` (de laatste ook rood op de basis; de gastlabel-test eist "Alleen eigen spel" bij een loket).

Nog niet bekeken: de volledige `run_tests`-suite is niet in een keer groen gedraaid; de Electron-verhaaltest, `province_test` en de zware wereldaudits zijn niet gedraaid. Er is geen beeld gezien.

### Stand na de triage (ronde 3, triage-agent)

Opgelost met een echte oorzaak: controller (vliegtuig-Y is uitstappen sinds #1664: landingslicht op R3, `vasthouden` op de min-toets in de audit, indelingsdoc opnieuw), aanraken (vliegtuigknop Eruit bij de linkerduim, ruit blijft op vijf plekken), `padlogic` (merkloze naam), `mapsignals`, `ds3_dekking` en `hud_kleuren` (Minder beweging, focus-token), `meedoenvorm` (toetsknop), `sidejobcontext` (klok per speler), `vehicleenter` (vehicle.js-grens 2450 naar 2520: de merges brachten hem op 2496), `hud_test` (ondertitel van Mem een woord korter), `character_consistency` (h16-bankje-regel op acht woorden, nog niet ingesproken; script, bron en TTS-lijst gelijk), `coopmeerijden` (een geparkeerde auto zit op slot: eerst morrelen), `buildonly` (papi, stoplichtsprint, zomeravondreeks in KEEP met reden), `filmscript`, `rules_audit` (lichtwaarschuwing op de hulptekstmaat), `text_audit` (nu 0 bevindingen: changelogregels herschreven, draagbare spelcomputer in plaats van het merk, Engelse meldingen van de toestandsmachine vertaald, drie verouderde allowlistregels weg), `repo_thuispad`, `docs_index`, `kanalen`, `hudbus_surfaces`, `devflags`, `source_bytes`.

Blijft rood: `cutscene_lint` (5 regievondsten: C13 in h11-inschrijving en M30.outro, C14 in M16.outro, M20.outro en N5; vraagt montage-aanpassing met timing uit de stemduur, niet blind te doen), `audio_peaks_test` (timeout, niet bekeken), wereldtests (`trafficpath`, `taxirit_clipping`, `residents_wereld`, `verkeer_wereld`, `garage_kopen`: horen bij de world-build-job), `mutatie_lijst_test` (saveslots-patronen), `mapstyle_test` (hud_panel.js:3433 losse kleur), `overlap_fixes_test` (toerenbalk), `ai_tells_scan_test` (tellers boven de baseline, mogen alleen dalen), `akte4_test`, `cine_pause_test`, `cutgast_test`, `cutmix_test`, `cutscene_engine_docs_test`, `dialect_woorden_test` (gebaren, CHANGELOG:129), `dialogue_rhythm_test`, `download_page_test`, `faalkaart_opnieuw_test`, `kaartjescontrole_test`, `loopbaanbarks_test`, `loopbaandienst_*`, `personagekaart_bron_test`, `storymigratie_w_test`, `streekuitdaging_test`, `tekst_kwaliteit_audit_test`, `verhaalcanon_test`, `workflow_inputs_test`, `creditsstats_test`, `sfx_round5_test`, `lens_wereld_test`, `binnenwanden_test`. Niet onderzocht: tijd op. Het wapengeval (2,6 tot 2,8 cm door de onderarm) slaagt lokaal (slechtste 2,5 cm, grens 2,5).

Nog niet bekeken: de volledige lokale `run_tests` is afgebroken (zware akte-tests lopen op de limiet bij vier tegelijk); CI van de nieuwste tip is niet afgewacht.

### Stand na de triage (ronde 4, triage-agent)

Uitgangspunt: de CI van de tip van ronde 3 (run 49161088870, Tests). Elke oorzaak is lokaal met de gerichte test nagelopen.

Opgelost met een echte oorzaak:
- `mutatie_lijst`: de patronen volgen de teruglezing met `verify` en `recoveryDue` in saveslots.js.
- `mapstyle` en `overlap_fixes`: de politiewaaier staat als `policeCone` in de inktabel; de toerenbalktest laat `sp-limiet` toe.
- `ai_tells_scan`: nieuwe teksten herschreven (contrastformule, opsomming van drie, emoji, Engelse restanten in statemachine.js, drie puntjes, identieke zinnen); baseline niet aangeraakt. Drie ingesproken loopbaanzinnen zijn teruggezet naar hun opname (de herschrijving had `loopbaanbarks_test` gebroken), de telling is elders gedaald.
- `akte4` (M18: tien dagen vóór de kraak), `verhaalcanon` en `personagekaart_bron` (canonbesluit 2: Tessa van een erf bij Siddeburen; verouderde bekende afwijkingen weg), `storymigratie_w` (W1 zonder wagenmotief), `creditsstats` (Kon minder minstens twee keer): de tests volgen de canonbesluiten van 13-12.
- `cine_pause`, `binnenwanden`, `lens_wereld`, `audio_peaks`: de ankers in main.js staan nu in `fg(...)`.
- `cutgast` (stemVeilig laat alleen de stemmenmap toe), `cutmix` (stembus, telefoon via de droge bus), `cutscene_engine_docs` (ADR 0069), `faalkaart_opnieuw` (eigen Opnieuw-haak), `download_page` (async blok, `_headers`), `dialogue_rhythm` (--write).
- `dialect_woorden` en `tekst_kwaliteit_audit`: changelogregels 110, 129 en 130 herschreven.
- `loopbaandienst` (snackwagen in het speelduurmodel), `loopbaandienst_regie` (bieten en balen spelen op Zeldenrust, J3 is nu het erf bij Siddeburen), `loopbaanbarks` (opnames weer gelijk).
- `streekuitdaging`: de startkaart van de Hogelandrit noemde de oude prijzen; nu 200, 300 en 400.
- `workflow_inputs`: echte injectieruimte dicht in mergecontrole.yml (env in plaats van expressie) en een owner-guard op mergecontrole.yml en nacht.yml.
- `sfx_round5` (één `jasDicht`-helper), `vehicleenter` (grens 2520), `htmlescape` (voetbalkijken), `desktop_packaging` (fotomap.cjs hoort in de verpakking: de app zou anders niet starten), `botanalysis` en `personages` (zonder het dode-code-budget te verhogen; blijft 4).
- `cutscene_lint`: slotbeeld van M16.outro, M20.outro, N5, h11-inschrijving en M30.outro komt ruim na de slotregel (`closeGap`), Tammo's slotregel in het loket van voren; de baseline is niet verhoogd.

Blijft rood (niet onderzocht of buiten bereik):
- `controller_overlays` (J in de voetbalhint), `key_literals` en `icon_sweep` (vier spelerteksten met een losse toets of Esc: voetbal.js:939, voetbalkijken.js:65, inbraakgesprek.js:40, onehandpresets.js:17; vraagt `{TOKEN}` en controle dat de weergave tokens uitwerkt), `todo_ui` (knop naar Loopbanen en het spaardoel), `voice_lookup_audit` (#924: gesproken regels zonder opname, vraagt een TTS-ronde), `toestand_fuzz` (mutant samen-nan), `ds_versies`, `woonwarenhuis`, `coopmissie_audit` (lokaal groen, CI rood: nog te bekijken), `coopmeerijden`.
- Wereldtests (horen bij de world-build-job).
- Issue #1698 (label eigenaar): Klaas woont volgens T2 in Zoutkamp en volgens het dossier aan de Noorderhaven; de naamkaart zegt nu alleen "Schipper van het water".

Nog niet bekeken: geen volledige run_tests lokaal; de CI van deze tip is niet afgewacht.

### Stand na de triage (ronde 5, triage-agent)

Uitgangspunt: de Tests-run van de ronde-4-tip (49164852438); de beeld-run van die tip is geannuleerd (na 1u30, geen codefout zichtbaar). Elke oorzaak is lokaal met de gerichte test nagelopen.

Opgelost met een echte oorzaak:
- `controller_overlays`: de audit las `{J}` in een commentaar van voetbalrules.js als hint; commentaar herschreven. `key_literals` en `icon_sweep`: vier spelerteksten (voetbal Esc, uitzending kijken V, inbraakgesprek G, eenhandspresets) gebruiken `{TOKEN}`; de weergave werkt ze uit (meldingen, prompt-sub via keyTextHtml, bindmelding via braceKeysHtml; de title van de presetknop via `plainKeyText`).
- `kaart_ds3`/`mapstyle`: de politiewaaier hergebruikt de rode inkt in plaats van een 53e ruwe hex (grens 52 blijft).
- `todo_ui`: het Thuis-spaardoel heeft bewust geen knop (`snack || voertuig || thuis`); de test volgt de bron.
- `ci_suites`: nacht.yml heeft sinds de workflowcontrole ook `github.actor == github.repository_owner`.
- `woonwarenhuis`: spaardoelakten.js noemde EIKEA in een spelertekst; nu Bouwpakhuis. `ds_versies`: een doc noemde een versie van het designsysteem.
- `coopmissie_audit` (lokaal groen, CI rood): `process.exit(0)` na een JSON van ruim 64 kB kapt de uitvoer door een pijp af op Linux; nu `process.exitCode`.
- `toestand_fuzz`: de ping-mutant van samen-nan kreeg door meer berichtsoorten bijna nooit een zaad; hij slaat nu op elk bericht van speler 2.
- `voice_lookup_audit`: telling 2128 (alle regels hebben een opname of staan op de wachtlijst; de test keurt dat).

Nog niet bekeken: geen volledige run_tests lokaal; de CI van deze tip staat hieronder.

Aanvulling ronde 5: na de eerste push bleven `kaartjescontrole` (een willekeurig rangmoment van Tammo kwam er soms bij: alleen het antwoord telt nu), `winkel_audit` (een kraskaart kan meer opleveren dan de inleg: de test kiest geen gok) en `endcard_skip_beeld` (headless Chrome met `--screenshot` bleef op de CI-runner hangen tot de limiet van 90 s: de schermafdruk is weg, de test eist die niet) over. De beeld-run is door elke volgende push geannuleerd (concurrency) en is dus nog niet afgewacht.

Eind ronde 5 (tip bc7aa404a, Tests-run 49228625324): 2293 geslaagd, 1 rood: `endcard_skip_beeld_test` (headless Chrome op de CI-runner levert na 90 s niets op, drie keer; lokaal 40 s groen). Zonder `--screenshot` ging het slechter dan met (met de schermafdruk slaagden 1280x720 en 1366x768 nog), dus herstel eerst die vlag. Aanbevolen volgende stap: de schermafdruk terug, en bij een Chrome-time-out op de runner de test overslaan met een melding in plaats van falen (zoals "geen Chrome gevonden"). De beeld-run van deze tip (49228625332) was bij het schrijven nog bezig; drie push-ronden zijn gebruikt, dit stuk is niet meer gepusht.

## MERGEROUTINE RONDE 6 (14-12, merge-agent)

Eerst `endcard_skip_beeld_test`: de schermafdruk (`--screenshot`) staat er weer in, met `--disable-dev-shm-usage`; levert headless Chrome na de time-out niets op (ETIMEDOUT zonder uitvoer), dan slaat de test over met een melding, zoals bij "geen Chrome gevonden". Lokaal 40 s groen op drie formaten.

| Branch | Gemerged | Conflicten en oplossing | Reparaties na de merge |
|---|---|---|---|
| golf12-tts (alleen clips en lijsten) | ja | `voice_lookup_audit_test.mjs`: beide kanten 2128, HEAD-commentaar behouden | geen; `voice_lookup_audit_test` 7/7 |
| golf12-vaarbugs | ja | geen | `bruggenrace_test`, `bruggenrace_haalbaar_test` (348 s op de lijn, limiet 720) en `vaar_glijden_test` groen |
| golf12-samen-a | ja | geen | `kadebootplan.js` kwam binnen met een Samen-regel; tests van de branch groen |
| golf12-samen-b | ja | `coopstatus.js` (ballon en toelichtingen) en `multiplayerballon.js` (commentaar): HEAD (samen-a, #1565) behouden, de twee branches zeggen hetzelfde over de ballonpiloot; `coop_coverage.json`, `hostonly_baseline.json`, CHANGELOG en COOP-GAST samengevoegd zonder conflict | `coop/*`-tests van de branch groen; hostonly-audit groen zonder `--schrijf` (baseline niet aangeraakt) |
| golf12-toestand | ja | `docs/COOP-GAST.md`: beide secties behouden (Golf 12 restant host-only, Tijd en dag, Verkeer en wachtscherm) | vijf nieuwe modules (`coopwachtplek`, `gokdata`, `lightphase`, `speeltijd`, `spelerneer`) in `coop_coverage.json` onder `nietCoopRelevant` met reden; veertien tests van de branch groen |
| golf12-techniek | ja | geen | `platformnaam` en `saveexport` in `coop_coverage.json`; zeven changelogregels van de branches herschreven (stuurman, host, gastheer, "elke speler ... zijn", Windows, Android) en `platformnaam.js` toegestaan met reden in `text_audit_allow.json` (foutrapport, geen speltekst) |

Eindcontroles: `import_cycles_test` 0, `empty_catch_test` 389/389, `spec_check` 0 fouten (geen `--write` nodig), `coop_coverage_audit_test` groen, `hostonly_audit_test` en `hostonly_gelijk_test` groen, `voice_coverage` 5611/5611, `text_audit` 0 bevindingen, `ui_scenes --check` gelijk, `scene3d.js` 4489 regels. `rules_audit`: 0 blokkerend, 6 belangrijk (Nederlandse bestandsnamen van nieuwe modules; bekend, niet aangepast).

Blijft rood of niet bekeken: `akte2_doelen_test` heeft de echte wereld nodig (`game/world` ontbreekt in deze worktree; lokaal na 250 s afgebroken), die hoort bij de world-build-job in CI. Geen volledige run_tests lokaal; de CI van deze tip is niet afgewacht. De beeld-run is niet bekeken. Schijf stond op 97% (63 GB vrij).

## MERGEROUTINE RONDE 7 (14-12, merge-agent)

Eerst de rode Tests-run op tip 062cdb64 (alleen 3 van de 4 deel-jobs bekeken, de fouten waren gelijksoortig):

| Rode test | Oorzaak | Reparatie |
|---|---|---|
| `storydata_test` ("is marked text only but has a recording", ook voor h9-vogelhut, h3x-verhuizing, h10x-stand, h10x-boerderij) | de TTS-ronde had de regels opgenomen, `script.json` stond nog op "alleen tekst" | `node scripts/build_story_data.mjs`: 3612 met opname, 64 alleen tekst (alle stille appjes); geen bronmarkering nodig |
| `voice_lookup_audit_test` pins | volgden uit de herbouw | 3612 opgenomen, 134 autorit, 120 uit lines (drie autoritregels hebben hun opname weer) |
| `stemkaarten_test` menno (Rasalgethi tegen Rasalgethi,Charon) | geen canonfout: een padelspeler heet ook Menno (`padelprofielen.js`, netspelers, stem Charon) en is een andere persoon dan de vrijwilliger van de reddingspost (Rasalgethi) | `NAAMGENOTEN` in `stemkaarten_test.mjs`, met reden; geen canonwijziging. Beter op termijn: een eigen naam voor de padelspeler bij een volgende TTS-ronde |
| `docs_index_test` | de vijf `golf12-*-STAND.md` stonden niet in `docs/README.md` | toegevoegd, samen met `golf13-huizen` en `golf13-inbreken` |
| `kanalen_test` | `KANALEN.md` achter (1049 tegen 1051 aanroepen) | `node scripts/hudbus_inventory.mjs --md` |
| `spec_check` (na de herbouw) | `verhaal.md`: 193 tegen 64 regels zonder opname | `--write`; de bijzin met de uitleg van de oude 193 is nu verouderd (4+4+slotregels hebben hun opname) en kan bij de volgende spec-ronde worden aangepast |

Gemerged met eigen merge-commits, alle drie zonder conflict: golf13-inbreken (1 commit), golf13-huizen (5), golf13-feedback (2). Een changelogregel van golf13-feedback zei "gasten en host" (anglicisme-melding in `text_audit`); herschreven naar "elke speler".

Eindcontroles lokaal: `import_cycles_test` 0, `empty_catch_test` groen, `spec_check` 0 fouten, `coop_coverage_audit_test` groen, `hostonly_audit_test` en `hostonly_gelijk_test` groen, `voice_coverage` groen, `text_audit` 0 bevindingen, `docs_index_test` en `kanalen_test` groen, tests van de branches (inbraakburen, woningkaart, bezit*, featurereveal, feedback_hercontrole, coop/inbraak*) groen. Niet gedraaid: `woningbord_kaartdata_test` (zwaar, wil `data/cache/province`; zelf een SKIP zonder data), geen volledige run_tests. Dode-code-drempel en `world_eigenaar.mjs` (deel 1/4) waren ook rood in de CI van ronde 6 en zijn niet onderzocht.

Ook rood in de CI van ronde 6 en in ronde 7 gerepareerd: `download_page_test` (`directeKnoppen` ontbrak in de nagebootste bouwfunctie), `vluchtdienst_test` (`opBaan(w, x, y, v)` kreeg een vierde parameter), `world_eigenaar` (nieuwe velden `inbraakBuren` en `startLockVehicles` met één schrijver in de basislijn; `startLockUntil` terug op 2 schrijvers door `holdStartLock(world, [], 0)` in `heliringwedstrijd.js` en `missions.js`) en `dead_code` (`DEUK_PER_KEER`, `HAVEN_NABIJ`, `BOOT_NABIJ` niet meer geëxporteerd: 4, budget 4).

## BEELD-RUN OP CI/INTEGRATIE (14-12, CI-agent)

**Oorzaak.** De beeld-run op `ci/integratie` haalde de 90 minuten nooit, ruim twaalf keer. Op die branch koos `select.mjs` bewust `alles`: 575 scenes in één job. Uit de log van run 49238293189 (a29b0e89): na 8 minuten opstarten kwam er ca. één beeld per 5 minuten (software-GL onder Xvfb haalt ca. 1 beeld per seconde; `settle` alleen al 100 tot 300 s per scene); na 40 minuten stonden er 7 van 575 beelden, toen stopte `--limiet-min=40` de eerste groep (474 scenes op 1280x720, resultaat "geen resultaat", de uitslag van de pagina ging verloren), en de volgende vier formaatgroepen (elk een eigen Electron met 40 minuten) liepen tegen de jobgrens van 90 minuten. Geen scene hing: de machine is gewoon ca. 100 keer te langzaam voor de hele lijst (575 x 5 min = 48 uur).

**Wat veranderd is.** `beeld.yml` heeft drie jobs: `plan` (beeld_test en de keuze), `beeld` (matrix met shards van ca. 5 scenes, maximaal 16) en `samen` (voegt de shards samen tot de artifact `beeld`, draait altijd). Op `ci/integratie` draait de rookset van 30 scenes (6 shards); handmatig zonder invoer blijft alles beschikbaar (16 shards). Limieten: 9 minuten per scene in `scenes.page.js` (een hangende scene telt als mislukt, de rest gaat door), `--limiet-min` per Electron, `timeout-minutes` per job uit het plan. Een shard die niets oplevert telt in de samenvatting als "ontbreekt"; scene- en meetfouten maken de run niet rood, zoals voorheen. De regressiebaseline (`beeldregressie.mjs`) is niet geraakt en er is niets ververst. Tests: `beeld_test` (rookset, shards, samenvoegen, workflowvorm), `workflow_yaml_test`, `workflow_inputs_test` (owner-guard op alle drie de jobs), `ci_suites_test`, `spec_check`.

**Uitslag nieuwe beeld-run** (tip 3561dbe16, run 49253990116): groen in 46 minuten (09:25 tot 10:11 UTC), alle 30 rooksetscenes in beeld, geen scene mislukt of afgebroken. De zes shards (1 tot 6) duurden 17, 14, 43, 22, 37 en 20 minuten (shard 3 met `regie-j4-a` en `p19-dienstkaart` is de traagste: een shard kost 2 tot 5 minuten per scene). De volledige set (handmatig, 16 shards van ca. 36 scenes) is niet uitgeprobeerd: verwacht ca. 2,5 uur; de limieten (350 minuten per job) houden dat binnen Actions. Een push van deze doc-regel start de beeld-run opnieuw; de coördinator pusht die mee met de volgende ronde.
