# Testing standards

## Overzicht

Sinds ADR [0123](adr/0123-javascript-spel-uit-main.md) staat alleen de Godot-game in main. Haar tests zijn C#
(`godot/tests/Gde.Tests`, `bash godot/scripts/test.sh`; de wereld- en enginetests met `GDE_BAKED` en `GDE_GODOT`). De
releasegate is `scripts/release/godot_gate.mjs`. Wat hieronder over Electron, `test_all`, `run_tests` en `game/js` staat,
hoort bij het JavaScript-spel (tags `v0.74.x` en ouder).

Geen testframework. Tests zijn gewone Node-scripts die met `node` draaien en met
exitcode 0 of 1 antwoorden. Dat houdt de game dependency-vrij en de tests leesbaar.
De volledige gids staat in [docs/TESTEN.md](../../docs/TESTEN.md).

## Frameworks en runners

| Soort | Gereedschap | Locatie | Wanneer |
| --- | --- | --- | --- |
| Unittest (pure modules) | `node <script>.mjs` | `scripts/*_test.mjs` | bij elke wijziging aan die module |
| Syntax/modulecheck | `node --check`, `import_check`, `undef_check` | `scripts/test_all.mjs --fase=licht` | vóór elke merge |
| Wereld-audits | eigen scripts | `scripts/world/`, `scripts/*_audit.mjs` | bij wereld-, weg-, water- of propwijzigingen |
| Electron-verhaaltest | `--story-test=<dir>` via `desktop/devtools.js` | `desktop/` | vóór een release |
| Visuele sweep | `scripts/qa/sweep.mjs`, `scripts/qa/cutscene_shots.mjs` | `scripts/qa/` | vóór een release, 's nachts |

Alles in één keer: `node scripts/test_all.mjs --fase=licht|zwaar|electron|alles`
(default `licht`), met een Nederlands rapport en per item de echte duur.

## Wie draait wat

- **Een agent** draait alleen wat bij zijn wijziging hoort: `node --check` op de
  gewijzigde JS plus de paar `*_test.mjs` die die code dekken.
- **De coördinator** draait bij een release de volledige suite, `province_test`,
  de zware audits en de Electron-verhaaltest. Geen agent doet dat zelf, en er
  draait nooit meer dan één Electron-instantie tegelijk.
- Wat niet gedraaid is, heet **niet getest** — nooit "geslaagd".

## Releasegate (elke release)

Sinds ADR [0034](adr/0034-ai-releasegate-met-bewijs.md) bundelt
`node scripts/release_gate.mjs` de releasepoorten in vijf fasen:

| Fase | Wat |
|---|---|
| `static` | `run_tests`, `secrets_scan`, `merkenregister_check` en regels/design op de diff (`release/rules_audit.mjs`) |
| `world` | `test_all --fase=zwaar`, alleen als wereld, tegels, wegen of water geraakt zijn |
| `perf` | de harde norm (geen dip onder 30 fps, geen freeze) op de mediane Steam-pc, met als doel stabiel 60 fps als rapport (ADR [0095](adr/0095-stabiel-60-fps-doel.md), `norm.doel60`) (ADR [0079](adr/0079-dertig-fps-op-de-mediane-steam-pc.md): `perf/norm30.mjs` met CPU-throttle 1,32x, GPU geëxtrapoleerd, kijkafstanden en pop-in; blokkerend) plus de oude norm en de gecommitte baseline als regressiewacht (`release/perf_gate.mjs`) |
| `visual` | de QA-beeldronde, de beeldbaseline en het compacte AI-beeldreviewpakket (`release/visual_gate.mjs`) |
| `review` | verplichte AI-code-review op de diff sinds de vorige tag, met per aspect een reviewer en de triage in `release/findings.mjs` |

De gate kiest de fasen uit de diff sinds de vorige tag; `--all` dwingt alles af.
Een fase die niet gedraaid is (geen wereld, geen Electron, geen beelden) heet
**onvolledig** (exit 3), nooit geslaagd. `desktop/release.sh` verifieert het
bewaarde rapport met `--verify` en bouwt zonder groen bewijs niet. Het
draaiboek, de reviewlus en de baselines staan in
[docs/RELEASEGATE.md](../../docs/RELEASEGATE.md).

## Verplichte poorten per wijziging

1. `node --check` op elk gewijzigd JS-bestand.
2. De tests die de gemaakte code dekken (pure regelmodule → eigen `*_test.mjs`).
3. `node scripts/voice_coverage.mjs --quiet` bij nieuwe of gewijzigde spelertekst.
4. `node scripts/text_audit.mjs` bij nieuwe spelertekst (allowlist in
   `scripts/text_audit_allow.json`).
5. `node scripts/import_cycles_test.mjs` als je imports toevoegt of verplaatst.

## Namen en vorm

- Bestandsnaam: `<onderwerp>_test.mjs`, in `scripts/` of naast de bron in
  `scripts/<domein>/`.
- Eén script test één onderwerp, print bij falen de oorzaak en eindigt met een
  niet-nul exitcode.
- Pure modules (geen THREE, geen DOM, geen klok) worden direct geïmporteerd; is er
  THREE of DOM nodig, test dan de pure kern en laat de glue aan de verhaaltest.
- Testdata staat in `scripts/fixtures/` (bijvoorbeeld oude saves per versie).

## Harde regels

- **Nooit naar echte opslag schrijven.** Blokkeer `localStorage` voor
  `gde-save-v1`, `gde-settings` en `gde-prestaties-v1` in elke test.
- **Een synthetische `keydown` krijgt altijd een `keyup`**, anders blijft de invoer
  hangen.
- **Geen echte persoonsgegevens** in fixtures of testdata.
- **Geen netwerk** in tests, behalve de bestaande brokers-/STUN-tests die daarvoor
  zijn bedoeld.
- **NaN-waarschuwingen in geometrie laten de verhaaltest falen**; dat is geen ruis.

## Dekking

Er is geen procentueel doel. Wat dekking moet hebben:

- saves en migraties (`save_migration_test`, `storage_migration_test`),
- het multiplayer-protocol (`protocol`, `Reliable`, sessie- en brokerherstel),
- plaatsing in de wereld (spots, passages, stoelen, vaarnet),
- spelertekst en stemmen (`text_audit`, `voice_coverage`),
- de importgraaf (cycli 0, dode code bekend).

## Nieuwe testpaden uit de kwaliteitsronde 0.70 (09-12, #1460)

De squads van fase 2 leverden deze tests en checks aan; ze staan op main.

| Test of check | Wat | Squad |
| --- | --- | --- |
| `node scripts/qa/openingfilm_echt.mjs` | het testpad voor de openingsfilm: Nieuw spel uit het hoofdmenu zoals een speler, de hele film gekeurd (`scripts/lib/openingfilm_oordeel.mjs`); `--belast=<ms>` houdt de hoofdthread bezig voor een trage start | S8, S8b (#1480, #1484) |
| `openingfilm_oordeel_test`, `sprongkaart_test`, `reis_gesprek_test`, `bakkierit_tekst_test`, `m01_hud_test` | het oordeel over de filmrun, de plaatsnaamkaart bij een sprong onder zwart, een reisstap die op zijn gesprek wacht, de bakkierit-tekst en de M01-HUD | S8 (#1480) |
| `node scripts/qa/tester_bugs.mjs --check=audio` | openingsfilm en M01 in Electron: elke ondertitel met stem, niets geweigerd of afgekapt | S8, S8b |
| `lens_wereld_test` | de lens vrij van de wereld in een film (`cinelens.js`, straatnamen op het wegdek) | S8b (#1484) |
| `scripts/coop/boeren_check_test.mjs` | de keuring van de testbank-suite `boeren` (`scripts/coop/testbank.mjs --suite=boeren`): een stille run faalt | S2b (#1476) |
| `pets_test`, `achievementsmilestones_test` | huisdieren (volgen, verzorging, oude dieren) en kleding als prestatiemijlpaal | S12 (#1482) |
| `voetbal_wedstrijdbalans_test` | wedstrijdbalans voetbal: schoten per wedstrijd, vormingen, maatjes, loon zelf spelen tegen uitrekenen | S5 (#1485) |
| `m01_eindkaart_test`, `missiestart_test` | de M01-eindkaart past bij de outro en de volgende stap; een missiestart stopt een oud gesprek en elke `--hud`-variabele van het stuntpaneel wordt ergens gezet | S8c (#1484) |
| `tester_audio_koppeling_test` | de koppeling van stem en ondertitel in `tester_bugs --check=audio` (venster vanaf de vorige regel, `ended` en `pause` op het element zelf) | S8c (#1484) |
| `node scripts/qa/tester_bugs.mjs --check=m01beeld` | M01 in beeld: uitlegkaart onder zone B, geen melding of gesprek tijdens de stunt, de eindkaart | S8c (#1484) |

## CI

`.github/workflows/godot.yml` draait op een pull request, op een push van `godot/main` en met de hand
(`workflow_dispatch`): geheimenscan, spec_check, workflowtests, `dotnet build` en de tests. Een push naar `main` loopt
via `godot-release.yml` (ADR 0124), die ook de regels- en designcontrole en de tekstcontrole doet en de tests zo nodig op
de gebakken wereld draait.
