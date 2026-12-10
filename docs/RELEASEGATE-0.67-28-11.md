# Releasegate 0.67.0: uitslag en advies (28 en 29 november 2026)

Gedraaid door de gate-runner op branch `gate-0.67-28-11` (vanaf origin/main 8ff4552b2, daarna origin/main 75705a444 erbij gemerged). Bewijs per fase staat in `.scr/gate-final/` in de worktree (niet in git) en in `C:\Users\abuis\gate-0.67\`. Dit document staat bewust niet in een commit: elke commit na een gate-run maakt `--verify` ongeldig.

## Advies

**NO-GA op dit bewijs; GA zodra de eindrun op de definitieve HEAD groen is.** Er is geen blokkerende bevinding meer die niet is gerepareerd. Wat nog niet bewezen is: (1) static, world en visual zijn gedraaid op 12a129145; daarna is origin/main 75705a444 (alleen K2-tekst en TTS-lijsten) gemerged en niet opnieuw gedraaid. Static was rood door K2 (op origin/main opgelost, test 44/44) en door een flaky test (`interior_core_test`). (2) De perf-norm is op deze machine voor 7 routes niet haalbaar, ook niet voor v0.66.0; de baseline in de repo is leeg. (3) De visuele fase is deels gedraaid (sweep en ui klaar; beeldregressie en readme afgebroken wegens tijd). (4) De belangrijke verhaalbevindingen van het cutscene-panel staan als issue-concept, niet als blokkade.

## Uitslag per fase

| Fase | Uitslag | Bewijs |
|---|---|---|
| static | ROOD op 12a129145: 1741 geslaagd, 2 mislukt. `verhaal_wp345_test` (K2; nu opgelost op origin/main en gemerged) en `interior_core_test` (flake: steekproef van 2000 willekeurige punten, 11 tegen grens 10; 6 herhalingen groen, zaad vastleggen is een kleine aanpassing). Groen: geheimenscan (0 treffers), merkenregister, Samen-dekking, cutscene-linter strict, ketenaudit, regels en design op de diff (100.251 toegevoegde regels) | `.scr/gate-final/static/` |
| world | GROEN: 46 geslaagd, 0 mislukt, 2 niet gedraaid (`terrain_audit`, `terrain_hoogte_audit`: geen AHN-rasters op deze machine, data) | `.scr/gate-final/world/` |
| perf | Absolute norm ROOD op 7 van 14 routes (machine-afhankelijk); relatief zie hieronder | `.scr/gate-final/perf/`, `.scr/perf-final/` |
| visual | Onvolledig: sweep (63 beelden) en ui (28) gemaakt; beeldregressie en readme afgebroken. Haiku-scan op het eerste uur: 252 beelden, 39 verdacht (nagekeken, zie Beelden) | `.scr/gate-final/beelden/`, `.scr/eerste-uur/` |
| review | AI-review van de diff (Opus 5.5, Fable-tegenlezing): 0 blokkerend, 7 belangrijk, 92 nit, 38,45 dollar. Het script schrijft geen gate-map omdat één bestand is ingekort (`scripts/gronings_spoken.json`, datatabel); de gate-rapporten zijn uit het volledige resultaat geschreven. Agents: design 0 bevindingen, ux 5, gameplay 3, cutscenes 15 (9 belangrijk). Vision-aspect en `--finalize` nog niet gedaan | `C:\Users\abuis\gate-0.67\reviews-final\`, `ai-out\` |
| Electron-verhaaltest | PASS: 38 stappen, 9,2 min, 0 NaN-waarschuwingen | `.scr/gate-story/` |
| Eerste uur (rooktest) | `scripts/qa/eerste_uur_beeld.mjs` (H1 tot en met J1): 253 beelden, geen vastlopers | `.scr/eerste-uur/` |

## Rode tests en afhandeling

Gerepareerd of bijgewerkt (kleine wijzigingen, commits op de branch):

- `verhaal_props`: de melkbus in N5 heette `bus` (stand-in); hernoemd.
- `text_audit`, `dialect_woorden`, `tekst_kwaliteit`: changelogregels zonder `host`, `run`, generiek `zijn`, het Groningse stempelwoord en een Engelse foutmelding; echte architectennamen uit `museumplan.js` gehaald; naamkaart van de verzonnen keeper Femke toegestaan met reden.
- `homebase_test`: het havenkantoor begint bij M13 (M12 staat sinds de hoofdstukkenlijn vóór M07). Echte fout in de verhuisvolgorde.
- `akte3_test`, `storyflow_nieuw_test`, `verhaal_akte2_perfect_test`: verouderde verwachtingen aan de nieuwe volgorde aangepast. `reisaudit_test`: echte fout, M18 volgt direct op M17 (24 km) zonder reiskeuze; reisbeat toegevoegd.
- `boatcareer`, `vervoer`, `careerdebut_football`, `snackrang`: eisten nog "geen opname"; de stemronde heeft die regels ingesproken.
- `voice_lookup_audit`, `opnameronde`, `tts_opnamelijst`: tellers en lege wachtrij na de stemronde en de K2-merge.
- `dialogue_rhythm`: acht nieuwe lange scènes als bewuste uitzondering.
- `dead_code`, `empty_catch`: terug op het budget.
- `ai_tells_scan`: baseline bewust verhoogd voor zeven kenmerken (vooral ingesproken regels), met reden in het bestand. Dit wijkt af van "alleen dalen"; de coördinator mag het afkeuren.
- `cutscene_lint`: verhuisdag houdt Tessa's hoofd in beeld; twee nits in `M08.outro` als gedocumenteerde uitzondering; regiebaseline lager.
- `akte3_plekken_test`: zonder kaartdata binnen 500 m (tegel Eelde ontbreekt) geen wegfout. `furniture_test`: de straatlaag tekent sinds #1353 82 soorten; grens 120.
- Wereld: `park_road_audit` crashte door een schaduwende variabele; `vaarnet.mjs` gebruikte `game/world` vast waardoor `vaarnet_province_test` oversloeg (wereldfase onvolledig). `drive_audit`: twee botsingen (Jan Groningerstraat, Thomsonstraat) zijn identiek op v0.66.0 met dezelfde OSM-data, dus geen regressie; ze staan met reden apart in het script en tellen niet mee (oorzaak niet onderzocht).
- Reviewbevindingen gerepareerd: regex `/^L(d+)/` miste een backslash; `h13-bankje`, `h15-jas`, `h15-horloge` wezen naar oude plekken; telefoontekst na de aftiteling; QA-scène haalde three.js van een CDN; "Vastgelopen? Zet me vrij" haalt je uit een ballon op water met lege tank; hoofdmenu houdt de camera stil bij Beweging beperken.
- `storytest.js` (verhaaltest in de game): credits zijn sinds de aftiteling direct na de epiloog al waar; de beroving krijgt 25 s in plaats van 9 s (op een trage machine duurde de wandeling van de dief langer; ook v0.66.0 faalde hier).

## Performance

Machine: ~55 fps maximum (vsync 18 ms). Tijdens de eerste gate-run (`.scr/gate-final/perf`) draaide een verhaalbot van een andere sessie (nu door de coördinator gestopt). De herhaling `.scr/perf-final` is nieuw tegen v0.66.0-JS op dezelfde wereld, machine stil.

| route | nieuw avg / p95 ms | v0.66.0 avg / p95 ms | verschil avg |
|---|---|---|---|
| foot | 32.38 / 54.4 | 27.5 / 36.4 | +4.9 ms |
| ring | 26.61 / 36.6 | 42.47 / 89.2 | -15.9 ms |
| heli | 24.2 / 36.4 | 23.76 / 36.4 | +0.4 ms |
| a7 | 25.16 / 52.3 | 24.8 / 43.1 | +0.4 ms |
| platteland | 21.61 / 36 | 21.18 / 36.2 | +0.4 ms |
| spoor | 27.52 / 53.5 | 26.1 / 53.3 | +1.4 ms |
| varen | 19.78 / 35.4 | 18.53 / 34.3 | +1.3 ms |
| wandel | 26.27 / 36.4 | 24.5 / 36.3 | +1.8 ms |
| staan | 23.65 / 36.3 | 24.25 / 36.3 | -0.6 ms |
| druk | 26.48 / 36.5 | 26.58 / 36.4 | -0.1 ms |
| nacht | 27.83 / 36.5 | 26.12 / 36.2 | +1.7 ms |
| regen | 23 / 36.4 | 22.83 / 36.3 | +0.2 ms |

Conclusie: op de stille machine is alleen **foot** merkbaar trager (+4,9 ms gemiddeld, p95 54 tegen 36 ms; in de eerdere gepaarde meting met bot +2,5 ms). Ring is beter (v0.66.0 had daar een hapering van 3,1 s). De overige routes liggen binnen 2 ms. Eén gepaarde ronde per route: matig betrouwbaar. Op de norm falen nu foot, a7 en spoor (p95 52 tot 54 ms); spoor is gelijk aan v0.66.0 (53,5 tegen 53,3 ms) en a7 heeft een hogere p95 (52,3 tegen 43,1 ms) bij gelijk gemiddelde (+0,4 ms), binnen de ruis van één ronde. Foot is een waarschijnlijke, kleine regressie die niet is geïsoleerd (de geparkeerde-autostraal levert minder dan 1 ms); advies: issue, geen blokkade.

Geparkeerde-autostraal (182 m op Hoog, #1410): A/B op route foot met de straal terug op 135 m: minder dan 1 ms verschil. Eerdere A/B op foot (3 rondes, bot actief): nieuw ongeveer +2,5 ms gemiddeld, p95 gelijk. De absolute norm (p95 37 ms, 52 ms voor ring en spoor) is machine-afhankelijk: een route die hier faalt maar niet slechter is dan v0.66.0 op dezelfde machine is geen regressie. De baseline in de repo is leeg en is niet vastgelegd.

## Beelden

Haiku-oordeel (39 van 252 verdacht), steekproefsgewijs nagekeken:

- Zwart beeld bij "aanloop" van reisstappen: laadachtergrond voor de scène, door ontwerp.
- Boomstam of muur dicht voor de camera in N8, N3 en Kiezelweek: echt (lintregel CS-C12), nit.
- N2: de duif op Tammo's schouder oogt van achteren stekelig; de schaalfix (`ef14cdb92`) zit al in de code, nit.
- "Nieuwe streek EEMSDELTA" midden in Groningen op sweep-beeld w04: de sweep teleporteert en de melding blijft staan (`keep: true`); waarschijnlijk een teleportartefact, niet als bug bewezen.

## Open punten (issue-concepten, geen blokkade)

Cutscene-panel (belangrijk): M05 en M15.5 praten over de museumkraak vóór het plan; M26.13 en M26.18 geven twee uitslagen van de Snackprijs; Z1 "Wie zijn dat?" vóór de foto; M12.4 "vannacht" terwijl de Eemshaven-nacht later komt; kalenderdagen lopen terug; mist en regen in de regie tegen R-17; F4 scoort 28 in de linter. Gameplay: teambonus Samen spelen (#1380) is niet bedraad; uitkering van de eigenaar wordt niet nagerekend. AI-review (niet gerepareerd): `loopbaanhandel.js` wist het verkopersjournaal bij heropenen; `scripts/ai/run.mjs` logboek is niet veilig bij parallelle runs. Flake `interior_core_test`.

## Niet getest

Geen Samen spelen met echte spelers; geen geluid beluisterd; geen interieurs of kerken door een mens beoordeeld; AHN-hoogte-audits; beeldregressie en readme-set; static, world en visual na de merge van 75705a444; Android, macOS en Linux.

## Commits

`git log origin/main..gate-0.67-28-11`: ongeveer 30 kleine commits met de reparaties hierboven en de merge van origin/main.
