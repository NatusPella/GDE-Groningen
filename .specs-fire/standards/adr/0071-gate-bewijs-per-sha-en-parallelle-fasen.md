# 0071 - Een snellere releasegate: bewijs per SHA, parallelle fasen en review per merge

- **Status:** besloten
- **Datum:** 2026-12-14
- **Spec:** [testing-standards.md](../testing-standards.md), [publicatie.md](../publicatie.md); bouwt voort op [0034](0034-ai-releasegate-met-bewijs.md) en [0014](0014-release-lokaal-builds-in-actions.md)
- **Gevraagd door:** de coördinator voor 0.72.0 (doel: een release in grofweg een uur, zonder iets over te slaan of te verzwakken)

## Context

De gate van 0.71.0 mat: static 54 minuten, world 89 minuten, daarna perf, beeld en review, alles achter elkaar. Intussen draaide
CI (`Tests`, vier delen, en op `main` ook Windows) dezelfde suite al op dezelfde commit, en de AI-review keek bij de release in
één keer naar een diff van twee megabyte. De fasen static en world delen geen Electron of exclusieve hulpbron en konden dus
naast elkaar; ze liepen toch sequentieel omdat de gate synchroon (`spawnSync`) was.

## Besluit

1. **Static gebruikt een groene CI-run op dezelfde SHA als bewijs.** De gate vraagt `gh run list --commit <sha>` en eist: dezelfde
   volledige `headSha` (ook in de detailopvraag), workflow `Tests`, afgerond en geslaagd, alle vier Linux-delen groen en voor een
   release ook alle vier Windows-delen. Lokaal draait alleen wat CI niet dekt: de regels- en designaudit sinds de vorige tag, het
   merkenregister, de dekking van Samen spelen, de strenge cutscene-linter, het audiomeetpunt, de verhaalketen en de **lokale rest** van
   de tests (wat CI oversloeg volgens het artifact `testrapport`, wat `scripts/test_behoeften.json` als wereldafhankelijk kent en wat in
   zijn bron naar de wereld verwijst, met `run_tests.mjs --gate --tests=<namen>`). Zonder bewijs (geen run, rood, lopend, andere SHA,
   geen `gh`, vuile werkboom, `--no-ci-bewijs`) valt static terug op de volledige lokale suite en zegt het rapport waarom.
2. **Static en world draaien parallel; perf, visual en de verhaaltest blijven exclusief.** `runStep` is asynchroon; `draaiFasen`
   (`scripts/release/fasen_run.mjs`) start de niet-exclusieve fasen tegelijk, daarna één voor één de exclusieve (nooit naast een andere
   fase: ze meten fps of starten Electron), daarna de review. Logs en uitvoer zijn per fase gelabeld (`[static]`, `[world]`).
3. **`--stage=ci` voor continue bewijsvoering.** Op `ci/integratie`, na een groene merge, draait de niet-exclusieve set (static, en world
   als de wereld sinds de tag geraakt is) en bewaart het bewijs per SHA buiten de repo (`<GDE_RELEASE_DIR>/ci-bewijs/<sha>.json`). Een
   release op dezelfde SHA neemt die uitslagen over. Het bewijs is geldig voor precies één commit: de bestandsnaam is de SHA, de inhoud
   noemt hem ook, een fase met `bewijs` van een andere commit dan het rapport maakt `--verify` rood, de statische fase telt alleen bij
   dezelfde `--from` en, voor een release, alleen als de CI-run erachter Windows groen had.
4. **Review per merge op alleen die diff, de releasereview blijft.** `--stage=ci` zet het reviewpakket van `vorige..HEAD` klaar en
   `--stage=ci --finalize` trieert het (zelfde aspecten en schema). De verplichte AI-review op de releasecommit via `--finalize` (ADR 0034)
   blijft ongewijzigd; haar pakket noemt welke merges al een groene review hadden zodat de reviewers op samenspel en gaten letten.

## Gevolgen

- Verwachte winst (geschat, nog niet gemeten): static van 54 min naar de lokale rest en de audits (ruwweg 10 tot 20 min); static en world
  tegelijk; wat `--stage=ci` al bewees kost bij de release 0 min. Over blijft perf, beeld, de verhaaltest en de review van de delta:
  grofweg een uur.
- De coördinator pusht de releasecommit naar `main` en wacht op de groene `Tests`-run met Windows voor hij de gate draait.
- Het bewijs is per SHA, dus elke commit na de gate (behalve de gate-neutrale, `GATE_NEUTRAL`) maakt het ongeldig; dat is bedoeld.
- Een test die de wereld alleen indirect gebruikt (via een helper die de heuristiek niet herkent) draait in CI zonder wereld; daarom
  blijft `--no-ci-bewijs` bestaan en meldt het rapport elke lokale rest. Wie zo'n test vindt, zet hem in `scripts/test_behoeften.json`.
- De uitvoering is parallel: static en world nemen samen meer CPU en schijf dan achter elkaar. De eigenaar speelt niet op dezelfde machine
  tijdens een gate (perf blijft exclusief).

## Afgewezen

- **Bewijs overnemen van een eerdere commit als de gewijzigde bestanden buiten de fase vallen (padhash of delta).** Sneller bij een
  release na een kleine fix, maar dan geldt bewijs voor een andere SHA en is de regel "bewijs per commit" weg; een gate-neutrale
  uitzondering bestaat al (`GATE_NEUTRAL`) en blijft de enige. Mogelijk later, met een eigen ADR en een bewezen padafhankelijkheid.
- **De volledige lokale suite laten staan en alleen CI sneller maken.** CI was niet de bottleneck; de lokale herhaling van dezelfde suite op
  dezelfde commit wel.
- **CI de wereldfase laten draaien.** De wereld (`data/cache/province`) staat niet in git en past niet in de minuten van ADR 0014;
  `--stage=ci` draait world lokaal, op de machine met de data, in de achtergrond.
- **Perf en beeld naast static en world.** Een fps-meting naast een testrun meet de testrun; beeld start Electron. Exclusief blijft exclusief.
- **Zonder `--tests` de hele suite lokaal laten draaien en alleen de uitslag vergelijken.** Dat is wat we nu doen en wat 54 minuten kost.
- **De releasereview vervangen door de som van de per-merge-reviews.** Geen enkele reviewer ziet dan het samenspel van de merges, en
  ADR 0034 eist de review op de releasecommit. De per-merge-review is een extra, geen vervanging.
- **Het bewijs in de repo committen.** Een commit verandert de SHA; het bewijs zou dan zichzelf ongeldig maken. Het blijft buiten git.
