# Release 0.71.0: stand en gate-checklist

Stand van 13-12 (squad golf2-p25), gemeten op `integratie-0.73` (tip `745b73532`). De tips van de golf-branches
bewegen nog: ververs de tabel met

```
git fetch origin
for b in $(git branch --list 'golf*' --format='%(refname:short)'); do echo "$b $(git rev-parse --short $b) +$(git rev-list --count --no-merges integratie-0.73..$b) -$(git rev-list --count $b..integratie-0.73)"; done
```

`+n` is werk dat nog niet in `integratie-0.73` zit. De vorige tag is `v0.70.0`; `integratie-0.73` staat 167 commits voor op `origin/main`
(`origin/main` zit er volledig in) en wijkt 856 bestanden af van de tag. De versie in `desktop/package.json` is nog 0.70.0 (de bump doet `release.sh`).

## De changelog

`CHANGELOG.md` heeft nu een `## [0.71.0] - 2026-12-13`-sectie (datum aanpassen op de releasedag) en een lege `[Unreleased]`. De sectie bevat alleen wat
al in `integratie-0.73` zit: 26 regels per thema (verhaal en scènes, vakken en bijbanen, voertuigen, mensen en bewegen, camera en bediening,
gebouwen en wereld, prestaties), zonder de dubbele regels uit de merges en zonder interne termen. De changelogregels van de nog niet gemergde branches
staan **niet** in de sectie; ze komen mee met hun merge onder `[Unreleased]` en gaan vlak voor de release naar 0.71.0. `changelog_section_test`: 10/10.

## Per pakket

"Gemerged" = de tip van de branch zit in `integratie-0.73`. Bij "niet" staat in de kolom Open hoeveel commits ontbreken (en hoeveel de branch achterloopt).
Dubbele reeksen (dezelfde commits onder twee namen) staan bij elkaar: merge er één van.

| Pakket (branch) | Tip | Gemerged | Open (commits / achter) | Issues | Blokkades en opmerkingen | Scenes klaar voor beeld |
|---|---|---|---|---|---|---|
| golf1-p14 | f9a24c42f | ja | 0 / 164 | #989 | niets te doen | Even pinnen (drie plaatjes) |
| golf1-p15 | 1b1bbbe12 | ja | 0 / 179 | beroving Samen spelen | niets te doen | |
| golf2-p23, golf2-p25 | 745b73532 | ja | 0 / 0 | | p25 is deze voorbereiding | |
| golf1-p01 = golf2-p01b | 4bbe3762a / 0d8658cd0 | niet | 12 / 60 en 14 / 0 | #985 #1010 #1043 #1288 #1297 #1526 #1541 #1545 #1547 #1551 #1553 | p01b is p01 plus de merge van integratie: kies p01b; één niet-gecommitte wijziging | Spel-scenes, besturing in de rail |
| golf1-p02 | 560a00c82 | niet | 10 / 40 | #944 #959 #1309 #1310 #1311 #1400 #1515 #1533 | de worktree had 10 niet-gecommitte wijzigingen (activities, coopgast, coopnet, changelog): eerst laten committen | fietser omver, klimmen, gezicht en mond, instappen |
| golf1-p03 | bd657266f | niet | 12 / 36 | #1146 #1201 #1327 #1507 #1514 #1515 #1522 #1524 | | openingsdelen (stillreeks), opening-limo, #1514 en #1507 |
| golf1-p04 | fe45fb4fb | niet | 12 / 50 | #962 #1062 #1366 #1372 #1387 #1559 | TTS-lijst pakket 4 (90 regels, M18.8 en M18.9) wacht op de TTS-ronde | figuren per regel, Thuis groeit mee (vier scenes) |
| golf1-p05 | 2cde47569 | deels | 2 / 36 | #1388 #1389 | de loopbaanzinnen zelf zitten erin; deze twee commits zijn de niveaumeting en de afspeelhaak | |
| golf1-p06 = golf2-p06b | e1207e2a4 / 28ac6b781 | niet | 10 / 50 en 11 / 0 | #846 #1152 #1375 #1376 #1377 #1378 #1379 #1482 | p06b is p06 plus integratie: kies p06b; één niet-gecommitte wijziging | snackwagen, loopbanen, veroverd |
| golf1-p07 | b49c0ecde | niet | 7 / 22 | #1286 #1401 #1529 | | deurprompt, bewoner wakker en neergeslagen, eindkaart en dienstkaart |
| golf1-p08 | e30f46565 | niet | 16 / 36 | #429 #1005 #1098 #1100 #1101 #1102 #1103 #1184 #1373 #1409 #1438 #1476 | boerenrangen: stemlijst wacht op TTS (#1373) | Bezit, gevulde keten, melkvee, landelijkheid en akker |
| golf1-p09 | 52961bbcf | niet | 7 / 36 | #1113 #1114 #1115 #1117 #1118 #1157 #1179 #1374 #1567 | TTS-opdrachten voor de voetbaluitzending (Terpzender Sport) | Euroborg, voetbalveld, Club-scherm |
| golf1-p10 | f0ac1c544 | niet | 11 / 36 | #429 #1076 #1185 #1343 #1424 #1554 | | ingangen, hal, nepinterieurs, zomerse vloeren |
| golf1-p11 | bba572a6c | niet | 8 / 36 | #833 #837 #1155 #1420 #1501 #1533 | | eerste persoon in meerdere voertuigfamilies, werkplaats |
| golf1-p12 | a6ad1439a | niet | 8 / 36 | #922 #985 #1037 #1085 #1313 #1493 #1558 #1584 | 2 niet-gecommitte wijzigingen; raakt trein en vaarlijn: wereld- en vaarnettests nodig | |
| golf1-p16 | ea93026c8 | niet | 16 / 50 | #1048 #1072 #1074 #1534 | meetwerk (`metingen_alles.txt`), weinig spelcode | |
| golf1-p17 | 9d15f928f | niet | 6 / 50 | #917 #1168 #1319 #1320 #1423 #1548 | horizon-impostors en gebakken licht (achter `GDE_BAKE_AO`): wereld- en perf-gate nodig | scenes per kwaliteit en zicht, horizon, parkeer-fade |
| golf1-p18 | d7f33f906 | niet | 3 / 31 | #1304 #1511 | meetmachine, geen spelcode | |
| golf2-p04b | 499b1ce39 | niet | 4 / 36 | #1128 #1129 #1368 | muziekaanvraag C19 staat open (docs/MUZIEKBRIEF-AKTE4-C19.md) | elf scenes van het eerste uur (M01 tot en met N8) |
| golf2-p07b | d0c4c41e1 | niet | 7 / 36 | #1081 #1503 | G47 (wapens) | eindkaart met impact |
| golf2-p08b | b0929f6a2 | niet | 6 / 36 | #1438 | | platteland per streek |
| golf2-p10-bag | 0aa603bde | niet | 4 / 24 | #1504 | ADR heet daar 0070 (0069 is "geen hostrechten", geen botsing). Nieuwe externe databron (PDOK): constitution 4 nalopen | vergelijkpagina per testplek |
| golf2-p13 | bdf7a1290 | niet | 20 / 40 | #1180 #1181 #1221 #1291 #1314 #1316 #1353 #1381 #1382 #1383 #1384 #1483 | het herstel van de dubbele import in `coopextra3d.js` (#1316) is niet nodig op integratie (daar staat de import maar één keer); verwacht een kleine mergeconflict op dat bestand | Wereld levend, Bourtange, straatscenes |
| golf2-p14 | 026b6c294 | niet | 11 / 50 | #989 #993 #995 #997 #999 #1001 #1013 #1064 #1213 #1260 #1492 #1497 #1557 | docs en beeldscenes, weinig spelcode | HUD, pashokje, kapper, pauzemenu, widgets |
| golf2-p15 = p22a = p22b | 77f7fdcc0 / afc238438 / baaf89b54 | niet | 13 / 50, 14 / 0, 14 / 0 | #1061 #1159 #1380 #1460 #1502 #1559 #1560 #1566 #1581 #1586 | drie namen voor dezelfde reeks (p22a en p22b zijn p15 plus integratie): kies p22b; p22a had niet-gecommitte wijzigingen (`kermis.js`, `kermis_gast_tcp_test.mjs`). Nieuwe workflow `samen-vensters.yml` | samen-ping-kaart, samen-ping-wereld, figuurkeuze |
| golf2-p19 | e5700b708 | niet | 13 / 36 | #1570 #1571 #1572 #1573 #1574 #1575 #1576 #1577 | vrachtloopbaan; TTS-lijst (dry-run) wacht op de TTS-ronde; 6 niet-gecommitte wijzigingen in de worktree | |
| golf2-p20 | 6ecb646be | niet | 8 / 36 | #59 #60 #62 #63 #64 #65 #72 #83 | alleen docs voor de 1.0-track (Steam, YouTube, publicatiechecklist) | |
| golf2-p21 | 9e70dfcfb | niet | 6 / 36 | #1578 #1579 #1580 | vrij duiken en zwembadwater, een gast zwemt en duikt | duik, kanaal, zwembad |
| golf2-p24 | cdb8a9844 | niet | 4 / 0 | #1560 #1562 #1566 | audit niets-alleen-voor-de-host, laden voorstellen en overdracht aanbieden door een gast; nog bezig (3 niet-gecommitte wijzigingen) | |

Wel in `integratie-0.73`, geen golf-branch: `spec-hostrechten` (ADR 0069), `spec-kickstemming`, `docs-actions-limieten`, `tts-1508`, `kijkvenster`, `integratie-fix`.

## Bugs die openstaan (label `bug`, 40 open op 13-12)

Niet vanzelf dicht bij deze release: #1534, #1548, #1552, #1529, #1514, #1511 (zes wereldtests rood bij 0.70.0: opnieuw draaien in de wereldfase),
#1509, #1507, #1076, #1016, #1015, #1008, #1039, #1040, #1046, #1065, #917 en de Samen-spelen-lijst #1559 tot en met #1568 en #1581 tot en met #1586.
Veel daarvan lost een nog niet gemergde branch op (#1567 golf1-p09, #1560 en #1566 golf2-p22 en p24, #1578 golf2-p21, #1558 golf1-p12). Sluit pas na merge
en met bewijs.

## Rode punten uit de gerichte controles (op `integratie-0.73`)

1. **Blokkerend (regelaudit):** `game/js/loopbaanbarks_data.js:2129`, "Frisdrank zonder ijs vergeet ik niet meer." Het woord "ijs" valt onder de
   winterwoorden (constitution 3). Van: golf1-p05 (#1389, loopbaanzinnen). Niet aangepast: dataregel van een andere squad, `scripts/loopbaanbarks_test.mjs` moet meedraaien.
2. **Belangrijk (regelaudit):** nieuwe Nederlandse bestandsnamen `game/js/instapketen.js` (#1533, golf1-p02), `loopbaanbarks.js`, `loopbaanbarks_data.js`
   (#1389, golf1-p05) en `uitlegkaarten.js` (ADR 0027: hernoemen met imports en tests). Verder een merkenregister-treffer: "Escapade" in
   `game/storydata/script.json:10047` buiten `game/js/vehiclenames.js`. Volledig rapport: `%TEMP%/gde-rules-audit/2026-12-13T14-47-25/findings/auto-rules.json`.
3. **Voice-dekking:** 5641 van 5642 regels ingesproken. De ene zonder stem staat in "Bijbaantjes (baas)": Schipper Lubbert, "Moi, ik ben Lubbert. Mijn rug
   doet het niet meer, dus jij bent vandaag de gids." (hernoeming #1362); voor de TTS-ronde van de coördinator. De loopbaanzinnen (3648) zijn bewust alleen
   ondertitel en 71 nieuwe verhaalregels zijn als alleen tekst vrijgesteld.
4. **Hostrechten (ADR 0069):** AGENTS.md en de ADR zeggen dat kicken een stemming van de andere spelers is. In `game/` en `scripts/` is daar **nog geen
   uitvoering voor** (geen kickvoorstel, geen stem, geen tijdsgrens); alleen de spec is gemerged (`spec-kickstemming`). Besluit nodig: bouwen voor
   0.71.0, of de changelog eerlijk laten zeggen dat dit volgt. golf2-p24 (audit "niets alleen de host", laden voorstellen) is gedeeltelijk gerelateerd maar bouwt de stemming niet.
5. **EXTRA-kanaal dubbel (na merge):** golf1-p02 zet `MISC_GORE = 21` en golf1-p07 `MISC_INBRAAK = 21` in `game/js/coopextra.js` (integratie heeft `MISC_INSTAP = 20` als laatste). Samen mergen geeft een botsing in het netwerkprotocol zonder mergeconflict als de regels niet naast elkaar staan. Laat één van beide naar 22 gaan.
6. **Gate-bewijs ontbreekt:** `node scripts/release_gate.mjs --verify` meldt NIET GROEN: het rapport is van een oudere commit (`f81851c55`), geen enkele fase gedraaid
   op HEAD en `beeldregressie-bekeken.json` ontbreekt.

Groen: `spec_check` (77 verwijzingen en 24 tellers, 0 fouten; `--write` had niets te doen), `docs_index_test` (40 controles), `changelog_section_test` (10/10),
`undef_check` (5023 modules, 0 problemen), `node --check` op `main.js`, `coopextra.js`, `coopextra3d.js` en `loopbaanbarks_data.js`. **Niet gedraaid** (pc op 100% CPU): de volledige
suite, `run_tests`, wereld, perf, visual, de story-test en elke Electron-run.

## Gate-checklist

Volgorde en commando's: [RELEASEGATE.md](RELEASEGATE.md) (draaiboek), [RELEASEN.md](RELEASEN.md) en [ACTIONS.md](ACTIONS.md) voor de builds. Status op 13-12.

| Stap | Commando of actie | Status |
|---|---|---|
| 0. Open golf-branches mergen in `integratie-0.73` (per dubbele reeks één), changelogregels meenemen, daarna `node scripts/spec_check.mjs` | zie tabel | niet gedaan (28 branches met open werk) |
| 1. Rode punten 1 tot en met 5 oplossen of bewust accepteren | | open |
| 2. TTS-ronde (Schipper Lubbert, pakket 4, boerenrangen, voetbaluitzending, vrachtloopbaan) | coördinator | open |
| 3. Changelog: datum en laatste regels; de versiebump doet `release.sh` | `## [0.71.0]` bestaat | grotendeels klaar |
| 4. Is de wereld veranderd (BAG in golf2-p10-bag, platteland in golf2-p08b, impostors in golf1-p17)? Dan eerst `vaarnet_na_wereld.mjs` | `node scripts/test_all.mjs --fase=zwaar` | niet gedraaid |
| 5. static | `node scripts/release_gate.mjs --stage=auto --from=v0.70.0` | niet gedraaid |
| 6. world | in `--stage=auto` als wereld of tegels geraakt zijn | niet gedraaid |
| 7. perf (exclusief, geen andere Electron erbij) | idem | niet gedraaid |
| 8. visual en `camerapunten` (`beelden/camerapunten/afwijkingen.html`) | idem | niet gedraaid |
| 9. AI-code-review | `--stage=review`, plan in [RELEASE-0.71-REVIEWPLAN.md](RELEASE-0.71-REVIEWPLAN.md), dan `--finalize` | plan klaar, review niet gedraaid |
| 10. Electron-verhaaltest | `--story-test=<dir>`; NaN-waarschuwingen laten hem falen | niet gedraaid |
| 11. Beeldronde met de scenes uit de tabel; daarna `release/beeldregressie-bekeken.json` schrijven | `node scripts/kwaliteit/beeldregressie.mjs --run --out=<map>` | niet gedraaid |
| 12. Proefversie met een **kopie** van het savegame van de eigenaar (eigen profiel onder `.scr`, nooit het echte `gde-save-v1` of poort 9000): laden, doorspelen, opslaan en opnieuw laden; nieuwe sleutels `gde-flat-v1` en `gde-haperingen` mogen niets in de save veranderen | coördinator | niet gedraaid |
| 13. `--verify` groen op HEAD | `node scripts/release_gate.mjs --verify` | nu NIET GROEN |
| 14. Release lokaal (exe en wereld) | `cd desktop && npm run release -- minor --world` | wacht op 13 |
| 15. Builds in Actions (macOS, Linux, Android) | `node scripts/release_builds.mjs` | wacht op 14 |
| 16. Pages | `pages-deploy.yml` na een groene release, dan de gedeployde versie controleren | wacht op 14 |
| 17. Comment op #116 en issues en bord bijwerken | het releasescript doet #116 | wacht op 14 |
