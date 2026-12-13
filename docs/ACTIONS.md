# GitHub Actions: wat er draait, wanneer en wat het kost

> **Naslag** (#1505). De regels voor releasen staan in [`.specs-fire/standards/publicatie.md`](../.specs-fire/standards/publicatie.md) en [RELEASEN.md](RELEASEN.md); dit document zegt welke workflows er zijn en hoe je ze start.

De repo is publiek, dus Actions-minuten zijn gratis en onbeperkt (besluit eigenaar, 12-12). Het uitgangspunt: wat de pc tijd, schijf of tokens kost, draait in Actions. Elke job heeft een tijdslimiet (maximaal 6 uur), een `concurrency`-groep die een oudere run van dezelfde branch annuleert, en npm-caching (`actions/setup-node` met `cache: npm`).

`gh` staat op Windows op `"/c/Program Files/GitHub CLI/gh.exe"`. Een nieuwe workflow is pas met `gh workflow run` te starten als hij op `main` staat; daarvoor hebben `world-build` en `smoke-windows` een push-trigger op de proefbranch `ci/actions` (`git push origin <branch>:refs/heads/ci/actions`; die branch blijft staan).

## Overzicht

| Workflow | Start | Doet | Duur (gemeten) |
|---|---|---|---|
| `test.yml` (Tests) | elke push naar elke branch, fork-PR's, met de hand | de volledige testsuite in 4 delen + rapport | zie onder |
| `world-build.yml` | met de hand; push naar `main` die de wereldbouw raakt | ruwe OSM-data, wereld bouwen, wereldtests, `gde-world.tgz` | zie onder |
| `smoke-windows.yml` | met de hand | gestagede build met een wereld starten in Electron op Windows (`GDE_DEV=1`, wegwerpprofiel) | ca. 2,5 min |
| `beeld.yml` | met de hand; push naar `ci/**` | scenes uit `scripts/beeld/scenes.json` in Electron onder Xvfb naar screenshots, artifact `beeld` (zie Beeldservice) | nog niet gemeten |
| `windows-release.yml`, `mac-release.yml`, `linux-release.yml`, `android-release.yml`, `pages-deploy.yml`, `pages.yml`, `android-branch.yml` | met de hand, via `scripts/release_builds.mjs` | bestaande release- en publicatieworkflows, zie [RELEASEN.md](RELEASEN.md) | zie RELEASEN.md |

## Tests (`test.yml`)

- Draait `node scripts/run_tests.mjs --shard=<i>/4` in een matrix van vier delen. Deel 1 doet de statische poorten (syntaxcheck van alle JS, `voice_coverage`, `spec_check`, `rules_audit`, ...), de geheimenscan en de Python-tests; de ruim 2100 `*_test.mjs` zijn om de beurt verdeeld, de trage eerst. Zonder `--shard` doet `run_tests` alles, zoals lokaal en in `release.sh`.
- Linux bij elke push. Windows (zelfde vier delen) alleen op `main`, bij fork-PR's en met `workflow_dispatch`.
- Stage zonder wereld (`npm run stage -- --no-world`): de wereldtests slaan zichzelf over (`SKIP needs-world`); die draaien in `world-build.yml`.
- Rapport: elk deel schrijft een JSON (`--json`) en een Markdown-samenvatting in de job-summary (`scripts/ci/test_summary.mjs`: totalen, mislukte tests met uittreksel, flaky, traagste). De job `Rapport` voegt alle delen samen (summary en artifact `testrapport`, 30 dagen) en is rood als een deel rood is.
- Handmatig: `gh workflow run test.yml --ref <branch> -R NatusPella/GDE-Groningen`.

## Wereld bouwen (`world-build.yml`)

De wereld (`game/world`, niet in git) komt uit `data/cache/province` en `data/cache/province-drenthe`, de pakketten van `scripts/world/extract_province.py` uit de Geofabrik-extracten van Groningen en Drenthe (ODbL, openbare leesbare data; docs/PROVINCIE-PLAN.md). Drie jobs:

1. **Ruwe data.** Bron in deze volgorde: de Actions-cache `province-cache-<ruwe_sleutel>`; een vastgepind release-asset `gde-province-cache.tgz` (invoer `ruwe_release` = tag); anders vers uit Geofabrik (alleen bij een koude cache; `-latest` verandert per dag). De afgeleide pakketten staan daarna als artifact `gde-province-cache` (met sha256), zodat een bouw te herhalen is.
2. **Bouwen.** Dezelfde stap als lokaal, `npm run stage` (zonder `--no-world`), daarna `gde-world.tgz` met `tar czf -C desktop/build/game world` (zoals `release.sh --world`), `SHA256SUMS-wereld.txt` en `SHA256SUMS-bestanden.txt` (sha256 per tegelbestand, om twee bouwen bit-voor-bit te vergelijken). Artifact `gde-world` (30 dagen).
3. **Testen** (invoer `testen`, standaard aan): `province_test`, `world_eigenaar` + `prop_conflict_audit --strict` + `prop_conflict_audit_test`, `ring_probe` en de wereldtests van `run_tests.mjs` (3 delen), elk als eigen job tegen de gebouwde wereld, met `GDE_PROVINCE_SRC`.

Starten: `gh workflow run world-build.yml --ref main -R NatusPella/GDE-Groningen [-f ruwe_sleutel=v2] [-f ruwe_release=<tag>] [-f testen=false]`. Een nieuwe `ruwe_sleutel` haalt de extracten opnieuw op. Een gebouwde wereld hergebruiken: `gh run download <run-id> -n gde-world`.

**Vastpinnen van de ruwe data (eigenaar).** De cache vervalt na 7 dagen zonder gebruik. Wil je dat een bouw altijd uit dezelfde data komt: download de artifact `gde-province-cache` van een run en hang hem aan een release: `gh release upload <tag> gde-province-cache.tgz` (een upload buiten de repo: akkoord van de eigenaar, AGENTS.md constitutie 8). Daarna `-f ruwe_release=<tag>`.

**Publiceren.** `-f publiceer_tag=<tag>` hangt `gde-world.tgz` en `SHA256SUMS-wereld.txt` aan een bestaande release, alleen als de eigenaar de workflow start en het environment `release` het goedkeurt (zoals de release-workflows). Agents publiceren niet.

## Rooktest (`smoke-windows.yml`)

Windows-runner: haalt `gde-world.tgz` (nieuwste release, invoer `tag`, of de artifact van een world-build-run via `wereld_run`), `npm ci`, `npm run stage`, en start Electron uit `desktop/` met `GDE_DEV=1`, een wegwerpprofiel in `$RUNNER_TEMP` (`GDE_TEST_PROFILE`) en `--smoke-test` (devtools.js): wacht tot het laadscherm weg is ("Klaar, Grunn staat te wachten"), controleert `window.__debug`, canvas en `started`, bewaart `smoke.png` en het log (artifact `rooktest-windows`) en sluit af. Geen installer: op de runner staat niets dat de geïnstalleerde app of poort 9000 raakt. De installer en de portable (electron-builder) zitten in `windows-release.yml`.

Starten: `gh workflow run smoke-windows.yml --ref main -R NatusPella/GDE-Groningen [-f tag=v0.70.0] [-f wereld_run=<run-id>]`.

## Beeldservice (`beeld.yml`, #1300, #1301, #1505)

Een gedeelde machine die beelden maakt, zodat geen squad zelf een Electron hoeft te starten (één Electron tegelijk, schijf en slot). De workflow draait Electron onder Xvfb op een Linux-runner (`GDE_DEV=1`, wegwerpprofiel in de uitvoermap, `--no-sandbox --in-process-gpu`, software-GL), speelt de scenes uit [`scripts/beeld/scenes.json`](../scripts/beeld/scenes.json) af en bewaart per scene een screenshot, `overzicht.html` (één raster met titel en eventuele fout per beeld) en `uitslag.json` als artifact `beeld` (14 dagen), plus `beeld-logs` (run.log, electron.log).

**Gebruik door een agent** (een agent pusht niet: de coördinator zet je branch als `ci/<naam>` op de remote; een push naar `ci/**` start de workflow vanzelf met alle scenes):

```
node scripts/beeld/run.mjs --lijst                                   # welke scenes zijn er
node scripts/beeld/run.mjs --ref=ci/<naam> --scenes=appartement,winkeldeur   # start, wacht, download naar .scr/beeld/<tijd>
node scripts/beeld/run.mjs --run=<id>                                # alleen wachten op en downloaden van een bestaande run
```

De CLI start `gh workflow run beeld.yml`, wacht (elke 30 s, standaard hooguit 90 min; `--wacht-min=`) en zet de beelden in `.scr/beeld/<tijd>/` (of `--out=`); open daar `overzicht.html`. Exit 0: alle scenes in beeld; 1: een scene faalde of ontbreekt (de beelden die er zijn staan er wel); 3: de run mislukte of kwam niet op. `--wereld-run=<id>` of `--wereld-tag=<tag>` kiest een andere wereld dan het asset `gde-world.tgz` van de nieuwste release (de wereld hoort bij de JS: zit je wijziging in de wereldbouw, geef dan de artifact van een eigen world-build-run).

**Handmatig:** `gh workflow run beeld.yml --ref ci/<naam> -f scenes=appartement,hud-rijden [-f wereld_run=<id>] -R NatusPella/GDE-Groningen`. Lokaal (met een eigen slot en een gestagede game): `node scripts/beeld/run_scenes.mjs --out=<map in je worktree> --scenes=alles --game-dir=<gestagede game>`.

**Een scene toevoegen** is een object in `scripts/beeld/scenes.json`, zonder code: `id` (bestandsnaam), `titel`, `soort` (`wereld`, `menu`, `rijden`, `winkel`, `cutscene`), `plek` (`thuis`, `{landmark:"Grote Markt"}` of `{x,y}` in spelmeters), `cam` en `kijk` als `[dx,dy,dz]` ten opzichte van de plek, en `acties`: `{toets:"e"}`, `{wacht:30}` (beelden), `{klok:20}`, `{weer:"regen"}`, `{eval:"..."}` (alleen in dev-runs; de hulpfuncties staan op `window.__clip`). `node scripts/beeld_test.mjs` keurt de lijst; de workflow draait die test eerst. Voor een eigen soort scene: `scripts/beeld/scenes.page.js` (gebouwd op `scripts/trailer/lib/clip.page.js`, dezelfde helpers als de beeldregressie).

**Wat het wel en niet is.** Software-GL op een runner: de beelden laten zien wat er staat (plek, camera, HUD, menu, auto, winkeldeur), maar zijn niet bruikbaar voor pixelvergelijking met beelden van een echte GPU, en fps is er niet te meten. Een scene die omvalt houdt de rest niet tegen; zijn fout staat in het overzicht. De openingsfilm en de lange cutscenes zitten er niet in (`cutscene` toont de missie-intro); de beeldregressie op vaste camerapunten (`scripts/kwaliteit/beeldregressie.mjs`) blijft de plek voor vergelijken met referenties.

## Meetmachine (`meetmachine.yml`, #1300, #1301, #1302, #1284)

De kwaliteitsmachine van [KWALITEITSMACHINE.md](KWALITEITSMACHINE.md) op een Linux-runner, Electron onder Xvfb, elk onderdeel als eigen leg van een matrix en elk met een eigen artifact (`meetmachine-<onderdeel>`, 14 dagen). Alleen met de hand te starten door de eigenaar: `gh workflow run meetmachine.yml --ref <branch> -f onderdelen=fps,regressie [-f wereld_run=<id>] -R NatusPella/GDE-Groningen`.

| Onderdeel | Script | Uitvoer |
|---|---|---|
| `fps` | `scripts/perf/stille_meting.mjs` (`--profiel=software`) | `stille-meting.json` en `.md`: per fase fps, p5, p1, frametijden, draw calls en de laadtijd; exit 1 onder de drempels van `stille_meting_drempels.json`, 3 als niets gemeten is. De samenvatting staat in de job-summary. Lokaal met `--profiel=gpu` en `--basislijn=<eerdere json>` voor een daling van meer dan 20% |
| `regressie` | `scripts/kwaliteit/beeldregressie.mjs` | `rapport.html`, `afwijkingen.html`, beelden en diffs. Referenties van een eerdere run (`-f referentie_run=<id>`); een eerste referentie maak je met `-f ververs=true` (artifact `meetmachine-referentie`, 90 dagen). `GDE_BEELDMANIFEST=geen` zorgt dat de goedgekeurde hashes van de GPU-machine hier niet meetellen |
| `videoqa` | `scripts/videoqa/run.mjs --minuten=10` | `rapport.html`, `samenvatting.json`, contactvellen (de video's zelf gaan niet mee: de runner heeft weinig schijf) |
| `jacht` | `scripts/screenshotjacht.mjs --seed=1` | `galerij.html`, `index.json`, de beelden, `crashes.md`: de galerij staat zo buiten een worktree die verdwijnt (#1284) |

**Wat het niet bewijst.** Software-GL: fps van de runner zeggen iets over "loopt het en niet instorten", niet over de snelheid op een echte GPU; pixelvergelijking is alleen zinvol tegen een referentie van dezelfde runner. De fps-meting blijft exclusief op de eigen machine voor echte cijfers (AGENTS.md). Of dit in Actions groen draait is bewezen zodra de workflow op een `ci/*`-branch of `main` staat en gestart is; tot dan is alleen de statische test (`scripts/beeld_test.mjs`) en de pure kern (`scripts/stille_meting_test.mjs`) gedraaid.

## Minuten

Zie "Gemeten" onderaan; op een publieke repo tellen ze niet mee voor een limiet.

## Niet gedaan

- De Electron-verhaaltest (Xvfb) en de zware audits (`drive_audit`, `network_drive_test`) staan nog niet in Actions.
- Bit-voor-bit gelijkheid met de lokale wereld is niet bewezen: de lokale bouw gebruikte een Geofabrik-extract van een andere datum. Vergelijk met `SHA256SUMS-bestanden.txt` zodra de ruwe data is vastgepind.

## Gemeten (12-12, eerste proefruns op ci/actions)

| Onderdeel | Duur | Opmerking |
|---|---|---|
| Tests, Linux, deel 2 tot 4 | 3,5 tot 4,5 min | per deel; deel 1 (statische poorten, geheimenscan, Python) ca. 9 min |
| Tests, totaal per run | ca. 9,5 min | vier delen parallel, ca. 25 runner-minuten (groen: run 49038310199) |
| Ruwe data, koud (Geofabrik-download plus `extract_province.py`, Groningen en Drenthe) | 4 min 13 s | 54,5 MB afgeleide pakketten; met een cachehit 32 s |
| `npm run stage` met wereld (bouwen) | 43 tot 55 min | de enige lange stap (eerste run 55 min, tweede 43 min); past ruim in de 6 uur, geen opdeling per tegelgebied nodig |
| `gde-world.tgz` | 66,6 MB | de lokale bouw van v0.70.0 is 66,3 MB: bijna gelijk, maar niet bit-voor-bit (andere Geofabrik-datum) |
| `province_test` | 56 tot 57 min | groen (twee keer) |
| `ring_probe` | 12 min | groen |
| `world_eigenaar` + `prop_conflict_audit --strict` | 1 min | groen |
| Wereldtests (`run_tests`, 5 delen, 2 tegelijk) | 15 tot 20 min per deel | met stadscache-opwarming geen time-outs meer (de eerste run zonder opwarming gaf 69); 11 dataafhankelijke FAIL, zie onder |
| Rooktest Windows | 2 tot 2,5 min | groen (run 49038310164) |

Eén volledige `world-build`-run is ca. 1 uur 55 min klokduur (groen: run 49038310127) en ca. 6 runner-uur. Op een publieke repo is dat gratis.

### Bekende afwijkingen van de lokale bouw

De wereldtests (`zacht: true` in `world-build.yml`) melden zonder de run rood te maken: op de verse Geofabrik-extract wijken 11 dataafhankelijke controles af (`wiebelwerk_test`, `bridge_fixes_test`, `roadclosures_test`, `interieur_r8_test`, `underpass_audit_test`, `taxirit_clipping_test`, `route_quality_test`, `akte2_doelen_test`, `road_seams_test`, `country_vehicles_test`, `storyflow_nieuw_test`). Het zijn dezelfde plekken die in de lokale bouw (extract van 15 oktober) wel bestaan; vastpinnen van de ruwe data maakt dit herhaalbaar. Beoordeeld is nog niet of een van deze een echte fout is.
