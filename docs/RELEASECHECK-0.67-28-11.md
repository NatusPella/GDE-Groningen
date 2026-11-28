# Releasecheck 0.67.0 (28-11)

Gedaan op branch `releasecheck-28-11` vanaf origin/main (e78f58489), in een schone worktree zonder `game/world` en zonder `data/cache`. Geen Electron, geen push. Vergeleken met `v0.66.0`.

## Uitkomst in een oogopslag

| | Voor | Na |
|---|---|---|
| Lichte fase (`test_all --fase=licht`) | 1604 geslaagd, 43 mislukt, 129 niet gedraaid | zie de CI-selectie hieronder |
| CI-selectie (`run_tests.mjs`, op een tussenstand van de boom) | n.v.t. | 1638 geslaagd, 11 mislukt, 129 overgeslagen (wereld); daarna 5 daarvan gerepareerd en los groen (dead_code, character_consistency, filmscript, hud_kleuren, ds_versies); **6 blijven rood**: cutscene_lint (+ test), ai_tells_scan, dialogue_rhythm, homebase, verhaal_wp345 |
| `rules_audit --from=v0.66.0` | 1 blokkerend, 76 belangrijk | 0 blokkerend, 76 belangrijk |
| `secrets_scan` | 0 treffers | 0 treffers |
| `spec_check` | 0 fouten | 0 fouten |
| `import_cycles_test` | rood (programwarm.js en scene3d.js) | groen, 0 cyclusgroepen |
| `node --check` op de 538 JS-bestanden die sinds v0.66.0 veranderden | 0 fout (module-check in de lichte fase: 4355 bestanden) | idem; de 14 "fouten" van een kale `--check` zijn CDP-snippets onder `scripts/qa`, `scripts/ui` en `docs/ontwerp`, geen modules |

Eerlijk over de meting: de tweede volledige lichte run is na ruim een uur afgebroken omdat de machine zwaar belast was (andere processen met Electron). Daarvoor in de plaats draaide de CI-selectie één keer volledig (ruim een uur); wat daarin rood was is gerepareerd en los opnieuw gedraaid, en de eerder rode tests plus die bij aangeraakte modules zijn los opnieuw gedraaid. Een volledige groene run na de laatste commit is dus niet gezien; de coördinator draait die bij de releasegate.

## Alle rode tests, met oorzaak en uitkomst

Soort: **echt** = raakt spelers, **verouderd** = de test of data liep achter op bewuste nieuwe code, **data** = vraagt de wereld.

| Test | Oorzaak | Soort | Uitkomst |
|---|---|---|---|
| text_audit (19 in je lijst, 52 in feite) | verzonnen namen niet op de toestemmingslijst, "host", "save", "gastheer" en "zijn eigen" in changelog en speltekst, "Host je?" in het hoofdmenu, "autoplay-run" | echt (hoofdmenu, speltekst) | gerepareerd: teksten herschreven, namen met reden toegestaan |
| coop_coverage_audit (+ test) | 21 nieuwe modules in geen systeem ingedeeld, matrix niet gelijk | verouderd | gerepareerd, matrix herschreven |
| world_eigenaar | menuachtergrond.js schrijft klok, weer, camera en menuCam; `__startEnv` nieuw | verouderd (bewust ontwerp, zet alles terug) | register en basislijn met reden bijgewerkt |
| cutscene_lint (+ test) | M10.intro (15x camera door de limo), M03.outro (as-sprong), F5 (shot van 1,0 s), M26.outro (achterhoofd) | echt (regie) | eerste drie gerepareerd; **M26.outro blijft rood** |
| dead_code (drempel) | 113 ongebruikte exports tegen drempel 99 | verouderd (nieuwe modules) | 22 interne constanten en dode hulpfuncties niet meer geëxporteerd; drempel naar 91 |
| character_consistency | de nieuwe NPC-figuren Eppo (68) en De Vries-Jansen (52) kregen eerst een verkeerde leeftijd | echt (klein, eigen fout) | leeftijden volgen het personageblad |
| filmscript, hud_kleuren, ds_versies | filmscript niet opnieuw geëxporteerd; balloonride3d.js niet in de HUD-kleurenaudit; een verwijzing naar een oude versie viel onder het ui-patroon | verouderd | opnieuw geëxporteerd, geregistreerd, tekst aangepast |
| ai_tells_scan | tellers boven de baseline (zeven kenmerken, bv. "niet X maar Y" 24 tegen 19, drietal 86 tegen 77) door de vele nieuwe verhaaltekst | echt (stijl), geen speler-blokkade | **open**: tekst moet herschreven of baseline met akkoord van de eigenaar |
| akte1_regie | M03.outro vierde spreker, M04.outro ondertitel over de spreker (2x) | echt (regie) | gerepareerd (uitzondering met reden, shots verder weg) |
| akte1_sets | regex zag de deurlamp `M.lampOn` als zwevend lampvlak | verouderd | test aangescherpt, gerepareerd |
| akte3_beats | beat "Plakje vijf" begint niet meer een regel (koude lezer) | verouderd | beat volgt de nieuwe regel |
| verhaal_akte2_perfect | beat "Die zijn we kwijt" idem | verouderd | beat volgt de nieuwe regel |
| alleenspelen | broncheck zocht `if (solo)`, code is `solo \|\| nieuwEerst` | verouderd | regex bijgewerkt |
| buildonly | storysteps.js, storyareas.js, storyrecap.js, loopbaanhandel.js worden door het spel niet geladen | verouderd (bewust, "koppeling volgt") | op de KEEP-lijst met reden |
| cine_pause | `finish()` heeft een regel meer vóór `pauseOff()` | verouderd | regex ruimer, gedrag onveranderd |
| cutscript | stilstaand shot van 11,8 s in de opening (story-opening-verhuisdag); daarna reed de Escapade te kort | **echt (opening)** | shot is een trage dolly, staart van de laatste akte +1 s |
| openingfilm | de film (`openingfilm.js`, de standaard opening) en het script weken af; de filmregel zei niets over wat of waar het werkbewijs is | **echt (opening)** | film, script en filmscript zeggen nu hetzelfde, regel in 22 woorden |
| openingtempo | hint-test zocht "Houd SPATIE", het is nu een losse druk | verouderd | test bijgewerkt |
| devflags | `?vooruitbouw` en drie `window.__`-haken stonden niet in ONTWIKKELEN.md | verouderd | docs en FLAG_DOCS aangevuld |
| dialect_woorden | negen gewone Nederlandse woorden (oom, hectare, akker ...) | verouderd | in `nl_ok` |
| ds_versies, farlod, modularpeople | alleen rood onder belasting (2 processen tegelijk, bekend) | flake | los groen |
| empty_catch | 404 tegen budget 399 | echt (klein) | vijf lege catches in cutsceneready.js via `devWarn` |
| hud | ballontip van 26 woorden tegen budget 14 | **echt (speler leest dit)** | tip van 12 woorden |
| hudbus_surfaces, kanalen | balloonride3d.js zonder rij in SURFACES; KANALEN.md achter | echt (klein) | rij toegevoegd, KANALEN.md herschreven |
| icon_sweep | "druk op E" en "Klik om te slaan" als losse letter en woord | echt (speler) | `{E}` en `{LMB}` |
| import_cycles | programwarm.js ⇄ scene3d.js | zie "Importcyclus" | opgelost |
| introduction | Albert Teuben, Hilbrand, Jaap Roorda niet aangekondigd | **echt (begrijpelijkheid)** | naamkaart in de regie; uitzonderingenlijst korter |
| kaart_ds3 | sj-binnenvaart niet in de bootfamilie | verouderd | familie aangevuld |
| meshloopscan | 61 tegen grens 58: eenmalige bouwlussen in oudwoude.js en stationtravel.js | verouderd | grens 61 met reden |
| perf_code2 | nepshader in de test had geen vertexShader | verouderd (testfout) | test gerepareerd |
| spawnbinnen | `loadPending(..., binnen, extra)` | verouderd | regex bijgewerkt |
| stepdoel | H11 tot en met H16: geen kort doel (tien stappen), drie doelen te lang | **echt (doelbalk)** | tien doelen toegevoegd, drie ingekort |
| tekst_kwaliteit_audit | "Foot" (botnaam) en "Kus! wordt" in storysteps.js | verouderd / klein | allow met reden; zin herschreven |
| terugkeer | `terugkeerFase('M11')` verwachtte nog de aktevolgorde | verouderd | test volgt de hoofdstukkenvolgorde |
| verhaal_onthulling | C00.3 had drie nieuwe namen en een onuitgelegd "Loket"; M01.6 noemt een complimentenladder | **echt (begrijpelijkheid, eerste minuten)** | "stadsloket", ladder weg uit Tessa's regel |
| verhaal_props | vier sprekers (Hilbrand, Eppo, De Vries, Jaap) zonder figuur in de NPC-tabel | echt | figuren toegevoegd, PROPS-STAND bijgewerkt |
| verhaal_wp345 | M08.3 vier beurten van Oma achter elkaar; K1 en V1 tot en met V3 staan anders dan de oude aktevolgorde | echt (M08.3) / verouderd (volgorde) | M08.3 kreeg een korte reactie van Tammo; volgorde-eisen bijgewerkt; **K2 blijft rood** |
| voetbal_beats | V1 tot en met V3 staan in H6 (deel romp), niet tussen M19 en T4 | verouderd | test bijgewerkt |
| voice_lookup_audit | vaste tellingen (2057, 134, 120) liepen achter: herschreven regels hebben geen opname meer | verouderd | tellingen 2006, 133, 119 met uitleg |
| dialogue_rhythm | tien scènes te lang of drie beurten van één spreker; M03.4 stond ten onrechte op de lijst | echt (stijl) | M03.4 en C00.3 opgelost; **acht blijven open** |
| homebase | thuisplekken (Oma, havenkantoor, schuur) volgen de oude aktevolgorde, in de nieuwe volgorde staat M12 vóór M07 | verouderd; niet live (alleen `DEFAULT_HOME` wordt gebruikt) | **open** |
| holdingcards (wereld) | vraagt `game/world` | data | hier groen zonder wereld; niet te beoordelen |
| 115 tests met "needs-world" | geen wereld | data | overgeslagen, geen uitspraak |

## Wat gerepareerd is

Zie `git log v0.66.0..releasecheck-28-11` voor de commits (elk klein, met Refs). Samengevat:

- Spelers zien: opening (stadsloket, geen ladder, Escapade rijdt zichtbaar weg, geen bewegingsloos shot van bijna 12 s), M10-scène zonder camera door de limo, hoofdmenu zonder "host", korte ballontip, toetsen als pictogram, doelbalk voor H11 tot en met H16, gezichten voor vier nieuwe sprekers.
- Bewaking: lijsten en tellers die achterliepen (coop, buildonly, text, eigenaar) zijn bijgewerkt met reden, niet losgelaten. Geen drempel is verhoogd zonder uitleg ter plekke; de baseline van de regie-linter is alleen gedaald waar dat kon, nergens verhoogd.
- Samen spelen bij nieuwe code: de nieuwe changelogregel zegt dat het alleen beeld en tekst is, zonder voortgang of beloning.

## Importcyclus programwarm.js en scene3d.js

Geen echt probleem voor de webbouw: beide bestanden gebruiken de import alleen binnen functies, dus de live bindings zijn bij de eerste aanroep gevuld. Wel onnodig: `programwarm.js` haalde de renderer met `getRenderer()` op uit scene3d.js. Nu krijgt `programsPending(renderer)` en `programsTotal(renderer)` de renderer als argument (scene3d.js geeft `renderer`, main.js geeft `getRenderer()`). Gedrag identiek; bij een ontbrekende renderer blijft het antwoord 0 (de bestaande try/catch). `import_cycles_test`: 0 cyclusgroepen.

## Wat open staat (met advies)

1. **K2 "De kade in de ochtend" speelt vóór de sterrennacht (M11).** Tammo en Tessa praten over "gisteren op de zandplaat", maar in de nieuwe hoofdstukkenlijn staat K2 in H8 en M11 in H13. Dit is een echte continuïteitsfout in het verhaal en raakt elke nieuwe speler die dit pad volgt. `verhaal_wp345` blijft er terecht rood op. Keuze voor de verhaal-lead: K2 achter M11 plaatsen (raakt de stappenvolgorde en saves, dus niet vandaag zonder migratietest) of de tekst van K2 zelfstandig maken.
2. **M26.outro, CS-C13 (achterhoofd bij Oma Trijntje en Jelle).** De regiebaseline staat op 1 en is nu 2. Acteurs staan in de scène met hun rug naar de camera tijdens hun regel; een `face`-beat, een `open`-regel en een andere ots-bron hadden geen effect, dus dit vraagt iemand die de scène in beeld ziet. `cutscene_lint` en `cutscene_lint_test` blijven daardoor rood. Niet in beeld bekeken.
3. **dialogue_rhythm, acht scènes** (J1, N5, M26.17, F3, h12-hoving, h6-bord, h7-wijziging, h8-rubberboot): te lange scènes of een eenspreker-scène. Redactiewerk; de uitzonderingenlijst is niet verruimd.
4. **ai_tells_scan, zeven kenmerken boven de baseline** (nieuw verhaal): stijlwerk of een besluit van de eigenaar om de baseline te herijken.
5. **homebase_test**: de thuisplekken per stap volgen nog de aktevolgorde. Niet live (alleen de standaardflat wordt gebruikt), dus geen spelersgevolg, maar de bijbel zegt dat het huis in de stad blijft; de lijst moet herzien of geschrapt worden.
6. **Stemmen**: sinds v0.66.0 zijn 2064 naar 2006 opgenomen regels gegaan (58 regels herschreven, nu tekst met ondertitel tot de volgende opnameronde). Dat is het afgesproken verval, maar speelt een speler zal horen dat minder regels gesproken zijn.
7. **Merkenregister**: "Escapade" (klankgelijkenis) geeft 66 meldingen "belangrijk" in `rules_audit`; niet nieuw, wel te beoordelen.
8. **Niet in beeld gezien**: alle regie-aanpassingen (M10.intro, M03.outro, M04.outro, F5, de opening-dolly), de nieuwe gezichten en de hoofdmenu-teksten. Alles is alleen met node-tests gecontroleerd.

## Zo opnieuw draaien

```
node scripts/run_tests.mjs                       # CI-selectie
node scripts/test_all.mjs --fase=licht           # ruim een uur op een drukke machine
node scripts/release/rules_audit.mjs --from=v0.66.0
node scripts/secrets_scan.mjs && node scripts/spec_check.mjs
```
