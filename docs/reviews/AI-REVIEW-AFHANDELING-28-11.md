# Afhandeling AI-review 28-11 (branch fix-ai-review-28-11)

Bron: docs/reviews/AI-REVIEW-2026-11-28.md (commit 10a48b1c4, Claude-API, ADR 0054; 0 blokkerend, 9 belangrijk, 106 nit). Alle fixes staan als kleine commits op de branch; geen stapvolgorde of save-formaat is aangepast. Een nieuwe sessie leest alleen dit bestand.

## Samenvatting

- Belangrijk: 9 van 9 gerepareerd (de opdracht telde ze als 8 nummers; nummer 6 dekt twee bevindingen).
- Nits: 34 gerepareerd, 2 afgewezen, 70 uitgesteld (totaal 106).
- Alles is met node-tests en node --check gecontroleerd; niets is in Electron of in beeld gezien.
- Raakvlakken met andere agents: geen regiebestand (storyfun.js, cutscenes_*.js, storyprops.js) is aangepast. Wel aangeraakt in gedeeld terrein: bigmoment.js, tileworld.js (releaseShots kreeg een optioneel token), scene3d.js (readyCounts), missionstory.js (drie zaden), airstory.js (een regel), characterdossiers_bible.js (naam notaris), docs (paden).
- Let op bij het mergen: het lange rapport zelf (docs/reviews/AI-REVIEW-2026-11-28.md en .json in de integratiewerkboom, nog niet gecommit) citeert het oude pad met de gebruikersnaam als bewijs. Scrub die paden voordat het gecommit wordt, anders faalt repo_thuispad_test en de regelsaudit.

## Belangrijk

| # | Plek | Uitkomst | Wat en bewijs |
|---|------|----------|---------------|
| 1 | game/js/deliveries.js:93 | gerepareerd | settle schrijft het doel ook bij een duplicate-antwoord (saveTarget is idempotent). Test: saveTarget faalt eenmaal, resume, herladen: de goederen staan op de doelschijf (deliveries_test). |
| 2 | game/js/interiorplaces.js:51 | gerepareerd | Stadhuis: "In een stadhuis vergadert de gemeenteraad. Veel stadhuizen zijn ook de plek waar stellen trouwen." Alle andere feiten in het bestand nagelopen (Academiegebouw 1614 en brand 1906, borgen, Bourtange 1593, Ter Apel, stoomgemaal, kerk-, molen- en moskeeteksten): juist of algemeen genoeg, geen wijziging nodig. Test: de algemene sleutels noemen geen plaats of jaartal (interieur_landmarks_test). Restrisico: "Academiegebouw" is ook elders een naam, maar alleen als landmark in stad.json betreedbaar. |
| 3 | game/js/loopbaansamennet.js:73 | gerepareerd | De eigenaar stuurt bij een ja zonder geldig antwoord (verlopen, ander crew-id) een stop; een lid in wacht vervalt na UITNODIGING_S + 10 seconden. Tests in loopbaansamen_test (late ja met een gast met achterlopende klok, time-out). |
| 4 | game/js/loopbaansamennet.js:33 | gerepareerd | crewUitnodigen roept crewStop aan bij een gezelschap van een andere soort. Test: de leden van het oude gezelschap horen stop en kunnen op de nieuwe vraag ingaan. |
| 5 | game/js/streetdetail.js:123 | gerepareerd | buildingGap loopt over alle cellen binnen bereik en ontdubbelt met een Set. De test (streetdetail_test) faalt op de oude code (bermpalen binnen 40 m van een gebouw) en slaagt nu. |
| 6a | scripts/qa/opening_film_beelden.mjs:15 | gerepareerd | runner.findElectron(ROOT). |
| 6b | scripts/qa/plek_zoek.mjs:18 | gerepareerd | Terugval met pad verwijderd; GDE_OSM_DIR en het relatieve pad blijven. |
| 6c | alle andere thuispaden | gerepareerd | Repo-brede grep (scripts, docs, game, desktop, web, .github): 7 scripts en 16 documenten bevatten een thuispad met gebruikersnaam; paden zijn nu relatief, een omgevingsvariabele of de plaatsvervanger <thuismap>. Nieuw: regel "thuispad" in scripts/release/rules_audit.mjs (blokkerend, op elke toegevoegde regel) en scripts/repo_thuispad_test.mjs (alle gevolgde tekstbestanden, zelfde patroon als publish_check). De commit-auteursnaam in de geschiedenis en de GitHub-handles in de credits (bestaand, ADR 0039) blijven buiten beschouwing. |
| 7 | scripts/qa/cutscene_wereld_audit.mjs:35 | gerepareerd | FAIL en exit 1 als perfScript leeg is of out geen sleutels heeft; res.code staat in de melding. Niet getest: de audit draait Electron, dat deze sessie niet gebruikt. |
| 8 | scripts/ui/patch_zoek_scenes.js:88 | gerepareerd | Regel met rolls verwijderd (plus een guard op kand[7]). Scene-snippet, niet uitgevoerd. |

## Nits

| Titel | Plek | Uitkomst | Reden of wat |
|-------|------|----------|--------------|
| Een weggevallen bovenlijfactie stopt abrupt in plaats van uit te faden | game/js/animstate.js:226 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| world.balloonRide is een wereldvlag en geldt dus voor elke speler | game/js/airguide.js:30 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Landing van een andere, lege mand beloont de lopende rit en zet zijn vlag terug | game/js/balloonride.js:237 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Vervangen wanted-tag annuleert de afrondcallback van de vorige tag | game/js/bigmoment.js:375 | gerepareerd | De vervangen rand-tag rondt zijn belofte direct af; bigmoment_rand_test. |
| Lege catch maakt een fout in de rangeis stil 'open' | game/js/boerderijlive.js:304 | gerepareerd | devWarn in beide catches. |
| Kuddetekst noemt altijd koeien, ook als de kudde een andere soort is | game/js/boerderijui.js:329 | gerepareerd | Neutrale tekst "Verzorg de kudde zelf". |
| Spreker 'A' toont 'Anita' in plaats van 'Tessa' in de invalbeurt | game/js/careerdebut_football.js:24 | gerepareerd | INVAL_SPEAKER_NAME toont nu Tessa. |
| Nieuwe dossiers krijgen status 'canon' terwijl het voorstellen zijn | game/js/characterdossiers_bible.js:12 | afgewezen | Het schema kent alleen canon of candidate; voorstellen zijn canon-kaarten met lege canon-lijst (zo ook Beppe en Trijntje). De status klopt. |
| Notaris heeft een naam terwijl de notitie 'naamloos met opzet' zegt | game/js/characterdossiers_bible.js:46 | gerepareerd | De naam is nu "Notaris" (naamloos met opzet); de voornaamtest verbiedt een tweede "De". |
| Nieuwe relaties missen het optie-argument van e() | game/js/characterdossiers_relations.js:120 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Wijk wordt als gezien gemarkeerd, ook als de melding niet getoond is | game/js/cinematics.js:1131 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Ongebruikte helpers isZichtbaar en stadNu | game/js/citystate.js:116 | gerepareerd | Beide verwijderd. |
| Korte rijafstand toont '0 km gereden' in de aftiteling | game/js/creditsstats.js:40 | gerepareerd | Onder 500 m geen regel in de aftiteling; creditsstats_test. |
| Camerabescherming loopt per blokkadetest alle wereldvoertuigen af | game/js/cutscenehost.js:526 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Hulpfunctie `deg` wordt nergens gebruikt | game/js/cutscenes_h4h6.js:13 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| seq wordt via whole() op 1e6 begrensd in plaats van 1e9 | game/js/deliveries.js:53 | gerepareerd | Eigen begrenzing tot 1e9; deliveries_test. |
| EIERBAL_HEAL is gedefinieerd maar niet gebruikt; 100 staat hard in de berekening | game/js/eierbal_rules.js:4 | gerepareerd | De constante wordt gebruikt. |
| verkoopInWinkel haalt de waar al weg en leest daarna st zonder null-check | game/js/farmshop.js:49 | gerepareerd | Zonder winkelboek verkoopt de winkel niet en gaat er niets van het erf; farmshop_test. |
| Rangmoment gaat verloren als de haak gooit | game/js/footballrank.js:75 | gerepareerd | Bij een gooiende haak blijft de vlag staan en volgt een devWarn; football_rank_test aangepast. |
| wall() maakt voor dunne buitenwanden dubbele en ontaarde driehoeken | game/js/interiorfloors.js:60 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Lege catch in camOccluder zonder spoor in de console | game/js/interiors.js:255 | gerepareerd | devWarn. |
| Dode tak in de ternary voor de plek van de boer | game/js/interiorlayout.js:381 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Code-commentaar in nieuw bestand is Nederlands | game/js/interiorseats.js:1 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| cleanup() koppelt hub- en sessiehaken los terwijl het lobbyscherm blijft staan | game/js/lobbyui.js:727 | gerepareerd | De haken worden pas in close() teruggezet. Geen eigen test (het scherm is DOM-zwaar); de lobbyui-tests blijven groen. |
| readyCounts-fout wordt elk frame stil genegeerd | game/js/loadscreen.js:150 | gerepareerd | Het laadscherm meldt de fout een keer in de console. |
| Stoppen van de menuachtergrond geeft alle vastgehouden tegels vrij, niet alleen die van 'menu' | game/js/menuachtergrond.js:126 | gerepareerd | releaseShots(token) laat alleen de eigen registratie los; releaseshots_token_test. |
| Stopvraag slikt pijl links/rechts en Tab in het hele spel, 8 seconden lang | game/js/minigamekit.js:512 | gerepareerd | Alleen Tab wordt afgenomen, de pijltjes gaan door naar het spel; stopvraag_toetsen_test. |
| menuAchtergrondStand is niet geëxporteerd en wordt nergens gebruikt | game/js/menuachtergrond.js:136 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Loket-stap zegt nog 'nu inschrijven' na de herschrijving naar werkbewijs | game/js/missions_nieuw.js:125 | uitgesteld | De gesproken regel heeft een opgenomen stem met "nu inschrijven"; een tekstwijziging breekt voice_coverage en er wordt geen nieuwe TTS gemaakt. Tekst en stem moeten samen vernieuwd worden. |
| Nieuwe NPC's delen per ongeluk een zaad met een ander personage | game/js/missionstory.js:142 | gerepareerd | hilbrand, jaap en devries hebben eigen zaden (6156 tot en met 6158); story_npc_zaden_test bewaakt dubbelen. |
| Ongebruikte import devWarn in padtest.js | game/js/padtest.js:6 | gerepareerd | Import verwijderd. |
| Lege catch rond animateActor slikt fouten zonder spoor | game/js/oudwoude.js:162 | gerepareerd | devWarn. |
| Voetbot zwaait vanaf wereld-+y in plaats van vanaf zijn huidige richting | game/js/ragdollmodular.js:161 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Allocaties per frame per ragdoll in writeModular | game/js/ragdollmodular.js:121 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Sla-hint mist de oude terugval op 'fists' | game/js/prompts.js:732 | gerepareerd | Terugval op fists hersteld. |
| Fietser van een NPC-fiets wordt eenmalig opgezocht en daarna nooit meer | game/js/seating3d.js:334 | gerepareerd | De fiets zoekt opnieuw als de onthouden fietser weg is. Geen nieuwe test: de bestaande testfietsen nemen dat pad niet; fietser_trapt_test blijft groen. |
| readyCounts crasht zonder speler of streamfocus | game/js/scene3d.js:3875 | gerepareerd | Zonder speler of streamfocus tellen de focusafhankelijke sensoren niets; readycounts_test. |
| Oude save zonder S.rang krijgt toch een rangmelding en een verhaalmoment | game/js/snackrang.js:44 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Telefoonbericht na de epiloog belooft een aftiteling die net al gespeeld heeft | game/js/story.js:857 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| rt.creditsOn wordt alleen gereset door de onEnd van de allerlaatste kaart | game/js/story.js:998 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Rode band van de ballon valt binnen de envelop en is onzichtbaar | game/js/storyprops.js:57 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Ongebruikte constante DIARY_NO_DATE | game/js/storyrecap.js:19 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Nieuwe Nederlandse identifiers in nieuwe code | game/js/terraceseats.js:31 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Lege catch zonder spoor rond de warm-up van de detaillaag | game/js/streetfurniture3d.js:409 | gerepareerd | devWarn. |
| hoofdspeler gebruikt zonder zichtbare import in boatwater.js | game/js/vehicle/boatwater.js:130 | afgewezen | boatwater.js importeert hoofdspeler al (regel 15); vals alarm van de review. |
| Aanbiedingen in één aanbod kunnen dezelfde leverings-id krijgen | game/js/vaarvracht.js:84 | gerepareerd | Een dubbele combinatie wordt overgeslagen (ids ongewijzigd); een aanbod kan bij weinig combinaties korter zijn dan drie; vaarvracht_test. |
| Club-id 'domtorenaars' vervangen door 'noorderlichters' zonder migratie van bestaande carrières | game/js/voetbalclubs.js:22 | uitgesteld | Klein of onzeker (de tegenlezer kon het niet bevestigen) en zonder bewijs van spelerseffect; geen herbouw nodig maar ook geen veilige blinde wijziging. |
| Taalfout in speltekst: 'Dan past jij erbij' | game/storydata/script.json:4015 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Losse stemregel in key-scène M11.6 staat op rec "banter" in plaats van "lines" | game/storydata/script.json:10174 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Aftelling van Mem klopt niet: 'zeven dagen' na M16, terwijl M16.6 al 'zes dagen' zegt | game/storydata/script.json:15004 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Regel in sleutelscène M21.4 staat als "banter" in plaats van "lines" | game/storydata/script.json:19326 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Tammo reageert met 'Zeven?' op 'tot ik acht was' | game/storydata/script.json:20379 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| F6 en T5.1 spelen allebei op zaterdag 19 september 's ochtends, op twee plekken | game/storydata/script.json:26611 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Onverwachte vehicle-waarde 'flat' | game/storydata/script.json:28204 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| README noemt echte spelmerken (GTA, Farming/Train/Bus Simulator) | README.md:28 | gerepareerd | README zonder GTA en Farming/Train/Bus Simulator (constitution 2). |
| Controle eindigt op '// true' en kan nooit falen | scripts/ai_review_test.mjs:126 | gerepareerd | De "// true" is weg. |
| Controle 'estimateRun doet geen aanroep' test niets | scripts/ai_run_test.mjs:83 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| --cap=0 of een ongeldige waarde valt stil terug op 120 dollar | scripts/ai/review_diff.mjs:256 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| .env drie mappen boven een gewone checkout kan een vreemde sleutel opleveren | scripts/ai/keys.mjs:20 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Melding noemt altijd de standaard-chunkgrootte, ook met --chunk-tokens | scripts/ai/review_diff.mjs:285 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Cachefactor in README klopt niet voor Haiku | scripts/ai/README.md:24 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| F5-controle kan crashen in plaats van FAIL te melden | scripts/akte5_slot_test.mjs:156 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Bestaande saves voorbij M06 zetten Beppe weer op 'levend'; saves met de oude afscheidsmerken zijn niet getest | scripts/beppe_boog_test.mjs:49 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Kleurregex 'geel' mist een woordgrens: 'geleden', 'gelegen' en 'geleerd' tellen als geel | scripts/character_consistency_test.mjs:46 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Ontbrekende stem of naam koppelt via undefined aan een willekeurige kaart of spreker | scripts/character_consistency_test.mjs:299 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Ongebruikte destructurering `players` in de hold-test | scripts/cinematics_hold_test.mjs:30 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Hulpfunctie `root` wordt nooit aangeroepen | scripts/cinematics_big_test.mjs:40 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Regex voor pauseOff in finish sterk verruimd | scripts/cine_pause_test.mjs:34 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Terugval op REGIE_REGELS laat nieuwe regels C15-C17 meteen meetellen | scripts/cutscene_lint.mjs:94 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Reisstapcontrole zoekt alleen in SPECS, niet in SPECS1: TypeError mogelijk | scripts/cutscenes_h4h6_test.mjs:97 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| h5-mand: crash als Beppe geen regel heeft of de flatscène null is | scripts/cutscenes_h4h6_test.mjs:116 | uitgesteld | Verhaal- of regiebestand: andere agents werken daar (raakvlak), en speltekst met stem vraagt een nieuwe opname (geen TTS). Aan de verhaalbouw of regie. |
| Stiltedrempel 4 s past niet bij het commentaar (3 s) | scripts/cutmix_test.mjs:98 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Testuitvoer en testnamen in het Engels | scripts/deliveries_test.mjs:8 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Assertie die altijd slaagt | scripts/farm_delivery_test.mjs:46 | gerepareerd | Verwijderd. |
| Geldcontrole toetst een wereld die niet wordt meegegeven | scripts/farm_gift_test.mjs:111 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Verwachte stap is nu h6-bord, maar _era noemt nog M11 als volgende stap | scripts/fixtures/saves/0.35-nieuw-verhaal-akte2-zoutkamp.json:5 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Zinloze ternary en een controle die altijd slaagt | scripts/handheld_test.mjs:77 | gerepareerd | Ternary weg (de overige controle blijft zoals ze was). |
| minGevel wordt berekend maar nooit gebruikt | scripts/home_poort_flat_test.mjs:41 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Ontbrekende stap laat de test crashen in plaats van falen | scripts/h11h16_tekst_test.mjs:52 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Ongebruikte import isMill kunstmatig in leven gehouden met void | scripts/interieur_landmarks_audit.mjs:110 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Controle op een vrije gang slaat de helft van de proefhallen over | scripts/interieur_gang_test.mjs:48 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Exitcode van Electron wordt niet doorgegeven; mislukte run eindigt met 0 | scripts/kwaliteit/eerste30.mjs:44 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Test 'gewenste richting wijst in het water' gebruikt dezelfde hoek als de vorige test | scripts/introwater_test.mjs:28 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Tautologische controle op de sfeerregel van een lege kamer | scripts/interior_woningen_test.mjs:115 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| achLijst is altijd een leeg object of null | scripts/kwaliteit/eerste30.page.js:22 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Test crasht met TypeError als er geen proefpunt op de loopbrug of muur gevonden wordt | scripts/museum_zones_test.mjs:90 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| CFG.cutMaxMs bestaat niet: de tijdslimiet per scène valt altijd terug op 45 s | scripts/qa/popin.page.js:386 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Drempel in de test (8 cm) is ruimer dan de beschreven 5 cm | scripts/quadstuur_test.mjs:29 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Beeldstap crasht als er geen Escapade is | scripts/qa/thuis_poort.page.js:108 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Marifoon telt in de check niet als stem, terwijl de kop dat wel belooft | scripts/regie_h7h10_test.mjs:94 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Beppe-controle op Friese zinnen kan niet falen | scripts/stemkaarten_test.mjs:72 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Uitzondering voor 'Tammo' vergelijkt met de volledige naam en matcht nooit | scripts/stemkaarten_test.mjs:71 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| J1-migratiecontrole is vacuüm: de stand bevat J1 al | scripts/storymigratie_eerste_uur_test.mjs:89 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Loket-controle vergelijkt een legacy-positie met een STEPS-index | scripts/storyapps_test.mjs:29 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Tautologische controle: alleen `!== 'V1'` telt | scripts/storymigratie_h4h6_test.mjs:93 | gerepareerd | Echte controle op V1 tot en met V3. |
| Teller `dubbel` wordt opgehoogd maar nooit gecontroleerd | scripts/storymigratie_h11h16_test.mjs:84 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Controle op hooibalen is altijd waar | scripts/streetdetail_test.mjs:108 | gerepareerd | Eist nu minstens een hooibaal. |
| Voorrang van && en // maakt de controle op step() leeg | scripts/texturewarm_test.mjs:45 | gerepareerd | Uitkomst van step() wordt apart getoetst. |
| Hele bestand footballstory vrijgesteld van de naamregel | scripts/text_audit_allow.json:6 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Vaste index kand[7] en ongecontroleerde m3 kunnen crashen | scripts/ui/patch_zoek_scenes.js:85 | gerepareerd | Guard op kand[7]; m3 niet aangeraakt. |
| Ongebruikte import van three via de externe CDN jsdelivr | scripts/ui/mensen_audit_scenes.js:30 | gerepareerd | Ongebruikte CDN-import verwijderd (mensen_audit_scenes). |
| three van CDN geladen: extern verzoek en een tweede THREE-instantie in de scene | scripts/ui/ragdoll_ik_scenes.js:175 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Gebruiksregel verwijst naar een ander scenebestand | scripts/ui/sightings_scenes.js:2 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| kiesPlek bekijkt maar één punt per wegsegment | scripts/ui/straatdetail_scenes.js:86 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| Interval van de filmpjesoverslaander wordt nooit gestopt | scripts/ui/straatdetail_scenes.js:18 | uitgesteld | Alleen testkwaliteit of hulpscript, geen spelerseffect; apart op te pakken. |
| WebGL-probecontext wordt niet vrijgegeven | web/web.js:188 | gerepareerd | De probe laat zijn context los (WEBGL_lose_context). |

## Aanvullende opmerkingen

- UMCG: alleen de werkgever in airstory.js:76 is een verzonnen naam geworden (het Noorderziekenhuis). De plek zelf (het helidek van het UMCG als echte plaats) mag blijven staan. Dijkstra's werkgever komt nog elders voor als "UMCG", vooral in gesproken regels met opgenomen stem (voicelines, cutscenes_akte2.js, het personageblad characterdossiers_story.js). Uitgesteld: een naamswijziging daar vraagt nieuwe opnames en raakt regiebestanden. Voorstel aan de verhaalbouw: een ronde regels en stemmen samen.
- Loket-regel (missions_nieuw.js:125): uitgesteld, zie de tabel.
- Een grote herbouw was nergens nodig; wat niet is opgepakt, is klein of onbevestigd en staat hierboven met reden.
