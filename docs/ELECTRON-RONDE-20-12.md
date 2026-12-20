# Electron-ronde 20-12: wereldbouw en rooktest van integratie-0.75 (main op 9904cf42a)

Nachtrun van 19 op 20-12 op een stille pc (i7-11700KF, RTX 3060). Uitvoer staat in `.scr/` van de worktree (niet in git).

## 1. Wereldbouw (volgens WERELDBOUW-DRAAIBOEK-19-12 en TERREIN-STANDAARD)

De gegevens staan als junctions/kopieën uit `integratie-0.74` (`data/cache/*`, `data/world/ahn`, `data/world/ahn_chm` 2.980 bestanden); het OSM-extract is het nieuwe (`_neu`, 19-12) voor `province` en `province-drenthe`. De oude map in 0.74 is niet aangeraakt.
`GDE_BAKE_AO=1 npm run stage`: groen, ca. 100 minuten. 91 packs, 3.330 kaarttegels, grondkleur 2.794 van 3.021 tegels met foto, 0 NaN-regels, offline check 2.561 bestanden schoon.

| Controle | Uitslag |
|---|---|
| `terrain_hoogte_audit` | OK, "met reliëf", 3.205 tegels, 2.951 rasters, geen harde fouten |
| `network_drive_test --terrain` | 2.566 ritten: de ritten-check is groen; de waterovergangen-check FAALT: 2 van 412, beide op de Beneluxweg (N46) rijrichting tegen, rijstrook 2,5, bij (2963,-1051): botsing met een boom (1,9 m van de strook). Standaard is 0 van 412. Vermoedelijk een nieuwe boom (kroonmodel) naast de weg, geen reliëffout. |
| `world_tiles_test` | 49/49 |
| `gebouwlod_test` | 89 controles groen (4 niveaus) |
| `tileworld_test` | 65/71. Zes rood: vier (rails, groundHeightAt, groundHeightRing, spawnZ) verschillen alleen mét AHN-data (de test vergelijkt de tegels met de platte JSON-kaart; zonder `data/world/ahn` zijn ze groen); twee blijven rood ook zonder AHN (`3 MB-budget: 22 evictions, still none late (74)` en `HttpRangeSource ... (205 requests)`). Niet uitgezocht: testaannames, geen spelfout gezien. |

## 2. Samen spelen (echte Electron-instanties, wegwerpprofielen, loopback)

- `opening --hoofdmenu --gemengd --gasten=2` (3 instanties, serverlijst, code en lijst): opening loopt gelijk bij host en gast (mediaan 0,29 s, max 0,4 s), gast kan zijn eigen opening overslaan. Geen FOUT-stap.
- `opening --hoofdmenu --gasten=3` (4 spelers): geen FOUT-stap, openingsregels 28 = 28.
- `vier --gasten=3 --hoofdmenu`: ROOD, twee keer gelijk. Host en gast 1 zien elkaar, gast 2 en 3 komen niet in de lijst ("alle 4 spelers in de lijst" time-out, host ziet max 2 medespelers, host-RTC "failed" na 240 s). Omdat `opening` met 3 gasten wel werkt, wijst dit op de suite `vier` (late aansluiter, wachtkamer na het hoofdmenu) in combinatie met `--hoofdmenu`, of op een echte fout bij laat aansluiten; niet onderscheiden. De gast-wachtkamerstap van gast 2 zag `game-started` in plaats van de wachtkamer. Dit is #1719-gebied (host-RTC "failed"/lost na Spel starten): het #1719-symptoom is niet vastgesteld als opgelost.
- `vier --gasten=3 --route=direct` (zonder hoofdmenu): ROOD door de suite zelf: het oude startscherm "Samen spelen (keuze)" bestaat niet meer (testbank verouderd).
- Veel regels "null" onder PROBLEMEN (toestemmingsscherm, tekstveld Ctrl+V, wachtkamertekst) zijn controles van `testbank_check.mjs` die geen waarde kregen: de hoofdmenuflow en de checks lopen uit de pas. Niet beoordeeld per regel. #1729 (invariant pauze-zonder-houder) is niet apart bekeken.

## 3. Gemengde ronde (electron_ronde, smoke en beeld)

- smoke: PASS 4 van 4 (smoke 15 s, wereldpoort 34 s, geocheck 80 s, verhaaltest 616 s; geen NaN in de log).
- beeld/ui-shots: PASS, maar de run toonde in de Kaart-opname de foutdialoog "Er ging iets mis". Oorzaak: `handprops.js earLocal` riep `applyBoneTransform` aan op een oorpunt met een bot die niet in het skelet zit, TypeError per beeld via `animateModular` (telefoon aan het oor). Opgelost in 579c2338a: na de fix 0 console-fouten in alle drie de resoluties (was 4). De oorzaak aan de modelkant (welk lichaamsmodel mist de bot) is niet uitgezocht.
- beeld/camerapunten: FAIL, omdat de referentiebeelden op deze machine niet de goedgekeurde zijn (sha256 wijkt af van referenties.json); geen beoordeling van de beelden mogelijk. beeld/visueel: FAIL, het script leest `game/world/index-provincie.json` en die map bestaat in deze worktree niet (alleen `desktop/build/game/world`); omgeving, geen spelfout.
- Gezien in beeld: Kaart (menu-map) met wijken en route, en de ringweg met wegmarkeringen, bomen, auto's en HUD: wereld gevuld, geen lege kaart of zwarte wereld.

## 4. Fps en hitches (`norm30 --stil=20 --regelaar`, vlot, referentieprofiel met CPU-throttle 1,5x)

| route | p50 / p99 / max (ms) | frames > 50 / > 100 ms | status |
|---|---|---|---|
| ring | 83,3 / 516,6 / 633,3 | 332 / 128 | rood |
| a7 | 100,0 / 633,4 / 849,9 | 366 / 208 | rood |
| foot (info) | 99,9 / 466,7 / 650,0 | 334 / 132 | rood |
| spoor | onvolledig (275 frames < 300) | - | - |

De norm (geen freezes > 100 ms, geen dips < 20 fps) is dus niet gehaald; de kwaliteitsregelaar zakte naar niveau 18 (schaal 0,6). Metingen op de ring: GPU gemiddeld 44 ms/frame, 982k driehoeken, 14,6 renders per frame, 501 programma's, hoofdthread 103 ms/frame.
Hitches >= 100 ms: 120 in de vier routes. Grootste bronnen (som over de hitches): `3d:roads:meubilair` 26,7 s in 83 hitches (max 475 ms), `3d:render:hoofdpas+post` 9,2 s (max 1.041 ms), `3d:vehicles` 4,0 s, `3d:roads:reliëf` 3,1 s, `3d:peds` 3,0 s, `mapfollow` 2,0 s. `watch.hitch.onderdoor`: 0 passes, 0 hitches (op deze routes geen onderdoorgang, dus niet getoetst).
Machine tijdens de run: 2% CPU voor, geen andere electron.

## 5. Niet gefixt (lijst voor de pre-release-gaten)

1. Freezes: `3d:roads:meubilair` (`updateStreetFurniture3D`, borden/MSI/tegelbouw) tot 475 ms per beeld; de fix hoort bij een perf-agent met een profiel van updateRoadSigns3D, updateMsi3D en de tegeltaken.
2. 982k driehoeken en 14,6 renders per frame, GPU 44 ms: de 30-fps-norm blijft rood.
3. Beneluxweg (N46) bij (2963,-1051): boom op 1,9 m van de rijstrook, 2 van 412 waterovergangen.
4. `vier --gasten=3 --hoofdmenu`: gast 2 en 3 sluiten niet aan (zie sectie 2); testbankstappen en controles voor de hoofdmenuflow bijwerken en #1719/#1729 heropenen of controleren.
5. `tileworld_test` met AHN-reliëf (4 vergelijkingen met de platte kaart) en twee aannames (budget, range-requests).
6. Camerapuntenreferenties niet goedgekeurd op deze machine; `ui_shots`/`visueel` leunen op `game/world`.

## 6. Niet bekeken

Karaktermaker en kleding, voertuigruiten, reliëf op een dijk of wierde, mist met wegen en water, parkeren (niet vereist), enkelspeler nieuw spel rijden met de bot (bot-onderdelen niet gedraaid), de onderdoorgang, en alle beelden behalve de twee hierboven. Alleen 1 poging per Samen-suite; geen fps-meting met stap B (hoog) apart gerapporteerd.

## 7. Samen spelen vervolg (20-12, branch v077-n-samenvier)

Oorzaak van de rode `vier --gasten=3 --hoofdmenu`: **testbank, geen spelfout.** In de hoofdmenuflow start de host het spel zodra de eerste gast er is; gast 2 en 3 sluiten daarna aan midden in het lopende spel (late aansluiters) en krijgen terecht geen wachtkamer meer. De testbank wachtte op een wachtkamerpaneel dat er voor hen niet is, waardoor hun `verbonden`-melding uitbleef, gast 3 pas na 240 s startte en gast 1 na 150 s op "alle 4 spelers in de lijst" afbrak. De gasten zelf stonden al in de sessie (slot 1, 2, 3, status ok, elkaar in de lijst). Het "failed" van de host-RTC na 240 s was de bedoelde `uitval` van gast 2 uit het draaiboek.

Gefixt (commit 45e3aa6f9): `coop.page.js` herkent een late aansluiter (sessie ok, spel gestart, geen voorlobby), slaat zijn opening over en meldt `verbonden`; de eerste gasten wachten 400 s op de volle lijst (`joinWaitS`); de keuring eist in de hoofdmenuflow de naamkaart in plaats van het oude toestemmingsscherm (`ctx.hoofdmenu`) en neemt de laatste host-stand mét gast op plek 1; test in `testbank_check_test.mjs` (14/14).

Uitslag, wegwerpprofielen, stage van de eigen JS met de wereld van integratie-0.75:
- GROEN: `vier --gasten=3 --hoofdmenu` ("ALLES OK", gasten één voor één, 4 spelers in de lijst, gast ziet alle 3 medespelers, gelijke figuren en eigen personages, uitval van gast 2 en terugkeer, bijbaan door een gast, opslagcheck). `kickstem_test` en `stopstem_test` (node) groen: kicken als stem.
- ROOD (niet opgelost): `rijden --gasten=2 --hoofdmenu`. De host blijft ca. 200 s gepauzeerd met `uiPaused` zonder filmpje of scène in beeld (de testbank staat na `Spel starten` 90 s te skippen), waardoor E en het rijden in het draaiboek niet doorgaan ("De groep is het niet eens; het filmpje loopt door" bij de gast). Niet bepaald of dit een testbankfout is (de opening in de hoofdmenuflow duurt langer dan het skipvenster en het skippen is een groepsstem) of een echte hangende pauze op de host; vermoedelijk verwant aan #1729/#1719. Een proef om de gast tot 420 s te laten skippen haalde de gast uit de pauze maar niet de host; niet gecommit.
- #1729 (`pauze-zonder-houder`): in de vier-run (4 instanties, hoofdmenu, opening, late aansluiters) niet gezien (0 keer); in de eerdere `vier`-runs ook niet. Wel `[invariant] twee-schermen: pauzemenu, ui (pauze: film, ...)` 12 keer en `samen, wachtscherm` 2 keer: de testbank opent het pauzemenu tijdens een filmpje. Niet bevestigd als speler-zichtbaar en niet opgelost; het issue blijft open met deze stand.
- Niet bekeken: de beelden van de late aansluiters (alleen `shots-fout.png` van een tussenrun gezien), "gelijke NPC-kleding" en "gedeelde wereld" door een beeld, de suites `meerijdengast`, `overname`, `net` met het hoofdmenu, `vier` met `--tegelijk` (die faalt op een bijbaan terwijl de opening nog loopt, testbankvolgorde).

### 7b. Vervolg rijden (20-12): echte fout gevonden en gefixt

De host bleef ca. 150 s gepauzeerd (`film`, uiHard) in de opening na Spel starten. Oorzaak: **echte fout**, ook zonder testbank. Het overslaan van een filmpje met meer spelers is een groepsstem (#1565); `main.js` gaf aan `groepAkkoord(world, 'overslaan', ...)` een lege `naAkkoord` (`() => {}`), dus na een ja van de groep stopte het filmpje niet. De gast (die zijn eigen kopie vasthoudend overslaat) liep wel door; de host niet. Fix: `skipCinematicNaAkkoord` in `cinematics.js`, door `main.js` doorgegeven; test in `scripts/coop/samenstem_test.mjs` (16 ok).
Testbank (`coop.page.js`): de gast stemt ja op een overslaan-vraag en slaat zijn eigen opening over (hoofdmenu), de host-skiplus kijkt ook naar `uiHard` en de body-klassen van het filmpje, het sample heeft nu `houders` (pauzereden: laden, zacht, film, samen, pauzemenu, hek).
Uitslag: `rijden --gasten=2 --hoofdmenu` GROEN ("ALLES OK"; host pauzeert nu 5 s in plaats van 200 s). Niet bekeken: de beelden; het effect bij 3 of 4 spelers; of gasten bij een host-skip hun eigen kopie ook zien stoppen (dat doen zij zelf).
