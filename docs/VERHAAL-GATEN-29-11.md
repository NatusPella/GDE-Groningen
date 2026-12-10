# Verhaalgaten: het nieuwe verhaal tegen wat er echt in het spel zit (29-11, #1392)

Melding van de eigenaar: "Ik mis ook nog veel dingen uit ons nieuwe verhaal." Dit is een audit van de bijbel (`docs/verhaal/bijbel-28-11/`), de scripts (`docs/verhaal/nieuw/09-script-*.md`) en `docs/SPEELDUUR-29-11.md` tegen de code en data van branch `verhaal-gaten-29-11` (vanaf origin/main 805d749e0). **Niets is gespeeld of in beeld gezien**; alles hieronder komt uit data, tests en audits. Wat de speler echt mist weet alleen een playtest.

## Methode en wat er gemeten is

1. **Personages:** de cast uit bijbel 01 (par. 2.1 en 2.2) en de 119 dossiers (`characterdossiers*.js`) tegen de sprekers en regels van `game/storydata/script.json` en het NPC-register (`missionstory.js` `NPC`).
2. **Stappen en scènes:** `STEPS` (storyarc, 217 live) en `STORY_STEPS` (storysteps, 219 in het plan) tegen de 405 scènes van script.json en de 255 regiescènes van `cutpreview.buildCatalog`.
3. **Bijbelbeats:** 88 benoemde beats uit bijbel 4.3, 4.5, 4.6, 5.2 en 5.3 (een grap, een voorwerp, een vertrouwenstaak, een bijna) als zoekopdracht op de scènetekst en de code. Per gevonden beat geldt alleen: de tekst of het voorwerp bestaat. Niet: dat het op het goede moment, met het goede beeld of de goede stem speelt.
4. **Loopbanen:** rangmomenten per vak (`rankmoments.js` register na het laden van alle modules), ketens (`career_chains_data.js`), `loopbaan.js` (19 vakken).
5. **Ritme:** de duurtabel (`scripts/lib/playtime_table.json`, `node scripts/playtime_build.mjs`).
6. **Bestaande audits en tests** (stand voor mijn werk): `storydata_test` rood (script.json was achter op de opnamen), `story_npc_zaden_test` rood (vijf gedeelde gezichten), `verhaal_props_audit` een fout (prop `map` is een klembord), `verhaal_props_test` rood (PROPS-STAND achter), `storyregie_test` rood (testregex volgde een refactor niet), `verhaal_systemen_audit` 5 FOUT (zie gat 12). Alles daarvan is hieronder hersteld behalve de laatste.

### Wat klopt (de inventaris in cijfers)

| Onderdeel | Stand |
|---|---|
| Sprekende personages uit de bijbel (hoofd- en bijfiguren, ca. 45; oude namen uit deel 2 die het namenregister verving niet meegeteld) | alle met regels in script.json op **twee na, zonder regel en zonder NPC: Joost Ensing en Tjeerd Bolhuis** |
| Dossiers | 119 (2 hoofd, 24 ondersteunend, 28 klein, 58 cameo, 2 groepen, 5 genoemd); 17 cameo's komen niet in script.json voor (dorpsuitjes, rangmomenten, navigatiestem: horen bij andere systemen) |
| Nieuwe figuur per stap (plan) | 62 stappen noemen er een; 55 staan in hun eigen stap op het scherm; N9 (Tjeerd), M06 (Joost) en twee niet-live plansstappen (h5-notaris, h6-invaller: de inhoud zit in N5.2 en V1.x) niet; twee schijnbare missers (Mem, Gea) zijn korte namen in het zoekfilter |
| Stappen | 217 live; 162 hebben een scène; 55 niet: 50 zijn bewuste bijbaanblokken, verkenningen en eierballen (`h3x-`, `h4y-`, `h5y-`, `h9y-` tot `h16y-`), de rest zijn de activiteiten A1 en A2 |
| Scènes | 405 in script.json; elke scène met regie bestaat in de catalogus (`cutscene_regie_audit`: 247 scènes, 0 ernstig, 1 lichte vondst); de rest is radio, appjes, banter, brug, reisbeats |
| Bijbelbeats (88) | 83 gevonden, 5 niet: twee daarvan zijn schijnmissers (Beppe's "Jullie zijn vrienden" staat in `beppe_boog_texts.js`, "Warffum in beheer" staat als "in beheer genomen"), drie zijn echt (Joost H5, Joost H12, Tjeerd H16). Vier ontbrekende beats zijn in deze ronde toegevoegd (zie onder) |
| Rangmomenten | 8 vakken (bus, taxi, trein, lucht, water, landbouw, horeca, voetbal) hebben momenten voor rang 2 tot en met 6; 12 vakken niet (zie gat 10) |
| Stem | 3286 regels, 2672 met opname, **614 alleen tekst (19 procent)**; 360 daarvan in akte 2, 122 van Tammo en 108 van Tessa; plus de 74 regels van `TTS-DEKKING-29-11.md` |
| Mijlpalen | stonden alleen als tekst in de bijbel; nu als data (`game/js/chaptermilestones.js`) met een test |

## De top 15: wat de speler het meest zou missen

De volgorde is mijn inschatting van hoe hard de speler het merkt (breekt het verhaal, voelt hij het, cosmetisch), niet een meting. Kosten: S is dagen, M een week, L meerdere weken.

| # | Gat | Ernst | Kosten | Stand |
|---|---|---|---|---|
| 1 | **H1 en H2 zijn dun en H3 is te dik.** H1 0,8 uur, H2 0,6 uur (doel 2,5 elk); H3 7,6 uur met 36 stappen (25 kennismakingsstappen `h3x-*`). Het eerste uur beslist of de speler blijft, en dat uur is korter dan de bijbel eist | speler merkt het | M | open (gat 2 van SPEELDUUR) |
| 2 | **614 regels zonder stem (19 procent)**, vooral de nieuwe bijfiguren van akte 2 (Tante Aaltje 23, Hettie 21, Albert 19, Annemarie 16, Eppo 15, Mem 18) en 230 nieuwe regels van Tammo en Tessa zelf. Een speler die de rest ingesproken hoort, merkt de stilte meteen | speler merkt het | M (opnamerondes) | open, coordinator: `TTS-NIEUW-29-11-*.md` |
| 3 | **De politiekomedie ontbreekt half:** Joost Ensing (H5 duif op de helm, H12 drie minuten te laat) en Wijkagent Tjeerd Bolhuis (H10 "twee Stadjers in het zwart", H16 houdt de route vrij) hebben geen NPC, geen regel en geen scène, terwijl `storysteps.js` en de dossiers ze beloven. Hilda doet H2 en H16; de bijbel geeft haar ook H12 niet, het dossier wel | speler merkt het | M | open |
| 4 | **Beppe verdwijnt van H5 tot H10.** Hint 4 (H7 of H8, "Beppe in de keuken", Tessa bij de duiven) ontbreekt; Beppe heeft geen scène tussen `h5-mand` en `J6`. De vrije bezoekjes (`beppe_boog.js`) vullen dat deels, maar de verplichte boog (bijbel 4.6) heeft een gat van vijf hoofdstukken | speler merkt het | M | open |
| 5 | **H3: een grote dag zonder mijlpaal.** Er zit 7,6 uur tussen de mijlpaal van H2 en N8. H10 (4,9), H12 (5,0) en H14 (4,7) zijn ook lang. Nu bewaakt een test het ritme; H3 staat als bekende uitzondering | voelbaar | S | **gedaan als data en test**; het oplossen (tussenmijlpaal of splitsing van H3) staat open |
| 6 | **Wiebe is in H3 niet hoorbaar** (bijbel: hoorbaar H3, dan pas H8). Zijn val in H8 komt uit het niets; zijn regels staan alleen in Z1 en `h8x-rondvaart` | cosmetisch tot voelbaar | S | open (er is geen megafoonkanaal in de bouw; telefoon is een benadering) |
| 7 | **Stappen die het plan belooft maar niet live zijn:** `h5-notaris` en `h6-invaller` staan in `storysteps.js` en niet in `STEPS`; de inhoud zit in N5.2 en V1.1 tot V1.3. Het plan liegt dus over de stapvolgorde (de duurtabel raamt ze ruw) | cosmetisch | S | open |
| 8 | **Vertrouwenstaak 2 (H7: rooster met haar nummer als noodnummer)** was alleen een idee; er is nu een gesproken beat, maar geen echte taak. Taken 1, 3, 4, 5 bestaan | voelbaar | S | **regels gedaan** (alleen tekst), de speelbare taak open |
| 9 | **Tessa's rood-blauwe touwtje, het koe-kaartje, het horloge en de koeienbel** bestaan als regels en props; of ze op het feest en in de stille scène echt in beeld zijn (de bijbel eist het touwtje om haar pols op het feest) is niet gezien | onbekend | S | niet gezien |
| 10 | **12 van 19 vakken hebben geen rangmomenten:** vracht, bezorg, handhaving, kantoor, podium, kermis, klus, padel, golf, hengelen, race, buiten. Bijbel 03: de grote loopbanen krijgen een boog, de rest blijft bijbaan; maar vracht (melk, bieten), bezorging, handhaving, kantoor en podium staan als loopbaan van de stad | voelbaar | M per vak | open |
| 11 | **Jelle in de boerenlijn:** de brief per seizoen over "het bedrijfsmatig houden van een varken" en Hindriks foto met Tjitske (Tessa vindt hem en laat hem niet zien) komen nergens voor | cosmetisch | S | open (`farmrankscenes.js`) |
| 12 | **De verhaalsysteem-audit is uit de pas** (`verhaal_systemen_audit`: A3 N12, C5, E7, H6, H7). De migratietests zijn groen (`storymigratie_test`, `save_migration_test`, `compat_saves_test`), dus het zijn verouderde aannames van 22-11 over de aktevolgorde en de toegevoegde stappen, geen kapotte saves | testschuld | S | open |
| 13 | **70 keten- en loopbaanstappen (22,7 uur) staan achter de loopbaankeuze** (`career_chains.js`, `chainHeld`): wie geen loopbaan kiest, speelt 23,7 uur hoofdlijn en mist de rest. Dat kan precies het "ik mis veel" zijn, maar het is bewust (docs/LOOPBAAN-KEUZE.md) en valt buiten mijn opdracht | mogelijke oorzaak | n.v.t. | niet aangeraakt |
| 14 | **Plekken op de kaart niet gecontroleerd:** de wereld ontbrak in de worktree (`regie_plekken_test` slaat zich over). Huize Waddenzicht, Zeldenrust, De Hoekers, Garage Knalpot en Beppe's huis bestaan in code (percelen, boerderij, voetbalclubs, facilities, beppe_*), maar niet dat ze op de kaart staan en een figuur erbij staat | onbekend | S | niet gezien |
| 15 | **Dubbele naamgeving in de cast:** Lammert Veenstra (`schipper_lammert`) en Lammert Visser (`lammert`) zijn twee personages met bijna dezelfde sleutel (`schipperlammert` en `lammert` in script.json); Klaas woont in de bijbel in Zoutkamp en in het dossier in Noorderhaven. Gevaar voor verkeerde stem of verkeerde plek | cosmetisch | S | open |

## Wat is gerepareerd (kleine veilige stukken)

| Wat | Bestanden | Test |
|---|---|---|
| `script.json` opnieuw gebouwd: 27 regels hadden een opname maar stonden als alleen tekst | `game/storydata/script.json` | `storydata_test` (32176 controles) |
| Vier beats uit de bijbel als regels (alleen tekst, TTS genoteerd): Rikus "Het is een dubbele friet." bij Femke (H10, J4); Hindriks brief "De koeien weten het al." (H5, N5.2); "regelaar achter de spits" (H6, V1.3); noodnummer op het rooster (H7, `h7x-dienstrooster`) | `docs/verhaal/nieuw/09-script-akte4.md`, `-akte2.md`, `-voetbal.md`, `-u40-loopbanen.md`; `docs/verhaal/TTS-NIEUW-29-11-verhaalgaten.md` | `storydata_test`, regie-tests (`regie_sleutelscenes`, `cutscene_regieregels`, `regie_u40`, `loopbaandienst_regie`, `akte1_regie`, `regie_h7h10`) |
| Vijf NPC's deelden een gezicht (Koos, Hidde, Floris, Boelens, Wiersma met Hettie tot Egbert): eigen zaden 6170 tot 6174 | `game/js/missionstory.js` | `story_npc_zaden_test` |
| Prop-id `map` in `h3-borrel` was een klembord: nu `klembord` | `game/js/cutscenes_h1h3.js`, `docs/PROPS-STAND-22-11.md` | `verhaal_props_audit`, `verhaal_props_test` |
| `storyregie_test` zocht `playStoryIntro` waar de wrapper `playStoryIntroNow` is gaan heten | `scripts/storyregie_test.mjs` | `storyregie_test` |
| Mijlpalen per hoofdstuk als data met een ritmetest (grens 6 uur; H3 als bekende uitzondering tot 8 uur) | `game/js/chaptermilestones.js`, `scripts/chaptermilestones_test.mjs`, `scripts/coop_coverage.json` | `chaptermilestones_test` |

## Per gat: voorstel (bestanden en test)

1. **H1 en H2 dikker.** Geen stappen verplaatsen (saves): voeg nieuwe stappen toe vóór M01 tot en met M03 met `ADDED_STEPS`/`passedFrom`, uit de bijbel 4.2 (de eerste wandeling, een gewone ochtend, het kaartje van de Kiezelweek, de eerste winkel) en haal de kennismakingsdagen `h3x-*` op termijn uit H3 door ze als keuzeblok (zoals de ketens) aan te bieden. Bestanden: `game/js/storyarc_nieuw.js`, `u40_kennismaking_data.js`, `storysteps.js`; tests `storymigratie_eerste_uur_test`, `storysteps_test`, `playtime_table_test`, `chaptermilestones_test`. Eerst met de eigenaar bespreken: dit raakt de vroege-loopbaan en de kennismakingsagent.
2. **Stemmen.** Alleen de coordinator: de lijsten `docs/verhaal/TTS-NIEUW-29-11-*.md` (nu ook `-verhaalgaten`) en `scripts/audio/spraakdekking_lijst.mjs`. Daarna `node scripts/build_story_data.mjs` en `spraakdekking_test`.
3. **Joost en Tjeerd.** Voeg `joost` en `tjeerd` toe aan het NPC-register (`missionstory.js`, eigen zaad, uniform uit `characterdossiers_bible.js`), spreker JOOST en TJEERD aan `SPEAKER_TABLE` in `scripts/build_story_data.mjs`, en regels: Joost met de duif op zijn helm in `h5-mand` (Veldkamp), Joost "Ik meen het alarm gehoord te hebben" als telefoonregel in M06.3, Tjeerd (thermosfles, "Ik heb niks gezien. Ik zag het wel.") in N9 (`cutscenes_akte3.js`) en "route vrij" in M23. Regie: `cutscenes_akte1.js`/`akte3` spec met een actor en een positie op de dijk. Tests: `story_npc_zaden_test`, `verhaal_props_audit`, `cutscene_regie_audit`, `storydata_test`, `regie_sleutelscenes_test`. Samen spelen: scène lokaal, per speler gezien (zoals de rest van het verhaal).
4. **Beppe hint 4.** Een scène `h7-beppe` of `h8-beppe` met `beppe_binnen.js` en `beppe_garden.js` (Tessa buiten bij de duiven, Tammo binnen), `player: 'T'`, in `09-script-h7h10.md`, als toegevoegde stap (`ADDED_STEPS`) tussen H7 en H8; test `storymigratie_h7h10_test` en `regie_h7h10_test`; geen beloning.
5. **H3-mijlpaal.** Zet een tussenmijlpaal na `h3x-verkencentrum` (de stad is open) in `chaptermilestones.js` of splits H3; verwijder dan `GAP_EXCEPTIONS[3]` (de test dwingt dat af).
6. **Wiebe in H3.** Eén regel in `h3-omroeper` (`09-script-akte1.md`) via een nieuw kanaal `megafoon` in `build_story_data.mjs` (CHANNEL) en `storytalk.js`, of Wiebe als figurant op de Diepenring in `h3-borrel`.
7. **Plan en live gelijk.** Markeer `h5-notaris` en `h6-invaller` in `storysteps.js` als "inhoud in N5.2 en V1" (of haal ze weg) en laat `storysteps_test` dat bewaken.
8. **Rooster als taak.** Een kleine stap in `storyarc_u40_h4h11h12.js` stijl: Tammo kiest in de dienst zijn noodnummer (een keuze in `stagechoice.js`, vlag `romantiek:rooster-tessa`, alleen kleur); test `storyromance_test`. Vervallen (eigenaar 10-12): het verhaal heeft geen keuzes.
9. **Voorwerpen in beeld.** Eén beeldrun (`.scr/` met `screenshot_scan`) van H8-feest en F5: touwtje, koeienbel, handschoen, horloge. Alleen kijken; pas bouwen als iets ontbreekt.
10. **Rangmomenten voor vracht, bezorg, handhaving, kantoor, podium.** Per vak vijf talk-momenten (zoals `vervoer.js` ze registreert) met een bijfiguur uit `characterdossiers_bible.js`; test `rankmoments_test` en een nieuwe teltest "elk vak met een loopbaan in de bijbel heeft rang 2 tot 6". Let op: loopbaankeuze en -ketens (`career_choice*`, `career_chains*`) horen een andere agent.
11. **Jelle en Tjitske in de boerenlijn.** Twee `farmrankscenes.js`-regels (varkensformulier rang 3 en 5), een foto-prop in de hoeve-scène; test `boerrang_test`.
12. **Systemenaudit bijwerken.** Pas A3, C5, E7, H6 en H7 in `scripts/verhaal_systemen_audit.mjs` aan op de hoofdstuklijn (nu `CHAPTER_LINE_FLAG`); de migratietests blijven de poort.
13. **Loopbaankeuze.** Niet aanraken. Wel: zeg in de playtestvragen expliciet "welke loopbaan koos je" zodat de melding "ik mis veel" te herleiden is.
14. **Kaartplekken.** Zet `data/cache/province` via een junction voor een lokale run van `regie_plekken_test`, `regie_plekken_wereld.mjs` en `scripts/world/prop_conflict_audit.mjs`; geen wereldkopie nodig.
15. **Naamverwarring.** Hernoem `schipperlammert` naar `lammert_veenstra` in `missionstory.js` en het script, met migratie van opnamenamen alleen als het manifest dat toelaat (bestaande opnamen niet wijzigen); Klaas' woonplaats in het dossier gelijk met de bijbel.

## Wat niet is gezien of getest

- Niets is gespeeld; geen beeld, geen geluid. De bijbelbeats zijn gezocht als tekst; of ze op het goede moment spelen is niet vastgesteld.
- De wereld ontbrak: plaatsing van NPC's, POI's en gebouwen op de kaart is niet getoetst.
- Niet gecontroleerd: de ketens (`career_chains_data.js`) per loopbaan op volledigheid, de gesproken kwaliteit, Samen spelen in beeld.
- De 614 stille regels zijn geteld, niet beluisterd; of een opname klopt met de tekst is aan de coordinator.

## Samen spelen

De audit voegt niets spelerzichtbaars toe. De vier nieuwe regels zijn gewone scènetekst: wie de scène speelt ziet haar lokaal; voortgang en beloning zijn per speler (#429); er verandert niets aan de stapvolgorde of saves. De mijlpaaldata gaat niet over het net.
