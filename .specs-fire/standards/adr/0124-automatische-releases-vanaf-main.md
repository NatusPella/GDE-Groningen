# 0124 - Automatische releases vanaf main

- **Status:** besloten (eigenaar, 30-12: elke nieuwe versie van main door GitHub laten testen en bouwen en alleen bij geen
  problemen publiceren; publiceren als alle controles groen zijn, open bugissues houden niets tegen; de eigenaar wil geen
  onderdeel van het releaseproces zijn). De uitwerking is nog niet met een echte publicatie beproefd.
- **Datum:** 2026-12-30
- **Spec:** `.github/workflows/godot-release.yml`, `.github/workflows/godot-pakket.yml`, `scripts/release/auto_release.mjs`
- **Gerelateerd:** [0034](0034-ai-releasegate-met-bewijs.md) en [0114](0114-releaselijn-is-godot.md) (beide aangevuld)

## Context

Een release vroeg een versiebump, een lokaal gate-bewijs, een pull request en een tag. De run duurde ruim anderhalf uur.
Op main mag niet rechtstreeks gepusht worden en Actions mag geen pull requests maken.

## Beslissing

1. Elke push naar `main` met nieuwe regels onder `[Unreleased]` sinds de laatste releasetag levert een release. Andere
   pushes draaien alleen de controles en tests. `godot.yml` start niet meer los op `main`. (`test.yml` is met het
   JavaScript-spel vervallen, ADR 0123.)
2. De versie komt uit de laatste tag: patch, en minor als een nieuwe regel onder `### Nieuw` of `### Toegevoegd` staat of
   met `Nieuw:` begint. De run zet versie en changelogsectie alleen in zijn eigen checkout; er komt geen commit op main.
   De tag wijst naar de commit van main.
3. Wat al uit is: alles in de changelog op de tagcommit. Had die commit een eigen sectie `## [X.Y.Z]` (release met de
   hand), dan telt wat daar nog onder `[Unreleased]` stond niet als uit.
4. Blokkerend is wat GitHub zelf kan: regels, specs, teksten, geheimen en workflowtests; de Godot-tests op
   de gebakken wereld; de rookproeven van de pakketten en een opname van het titelscherm van het Linux-pakket.
5. Niet blokkerend, want niet op GitHub te doen: de haperingsmeting (geen grafische kaart) en de AI-review (de sleutel
   blijft lokaal). Ze gebeuren achteraf, op de pc van de coördinator; wat ze vinden wordt een issue. De volledige
   beeldenset (ruim 100 minuten) blijft los (`godot-beelden.yml`). De releasenotities zeggen dat dit niet gedaan is.
6. Publiceren gebeurt alleen met de repovariabele `GDE_AUTO_RELEASE=true`; anders doet de run alles behalve publiceren.
7. De tagregelset laat alleen de eigenaar tags maken. Daarvoor is het geheim `GDE_RELEASE_TOKEN` in environment `release`
   (fijnmazig token van de eigenaar, alleen deze repo, Contents en Workflows schrijven).
8. De tegels komen uit de Actions-cache als de wereld en alles wat de baker leest gelijk zijn; het macOS-pakket is een
   eigen taak, zodat de installer er niet op wacht. De Godot-tests op de gebakken wereld draaien in vier delen
   (`GDE_TEST_SHARD`); op één runner duurden ze 36 minuten.
9. De route met de hand (tag plus `release/gate-bewijs.json`) blijft bestaan. Kies daar een versie boven de laatste tag:
   `godot/VERSION` op main loopt na automatische releases achter.

## Afgewezen alternatieven

- **Een versiebump-commit of release-PR door Actions:** de regelset en de repo-instellingen verbieden beide.
- **Alles op de tag laten en de tag door een workflow laten zetten:** een tag van `GITHUB_TOKEN` start niets.
- **Elke push naar main uitbrengen:** ook interne wijzigingen zouden versies maken.
- **De regelset voor tags versoepelen:** dan kan iedere schrijver en iedere workflow een release taggen.
- **De AI-review in Actions:** de sleutel mag daar niet (constitutie 5).
- **De JavaScript-versiebestanden als versiebron voor de automatische route:** die staan stil zonder commit, en het
  JavaScript-spel verdwijnt uit main.

## Gevolgen

- `update/latest.json` wordt niet bijgewerkt (geen pull request mogelijk); de run waarschuwt. De updatemelding in het spel
  en de downloadpagina zien een automatische versie dus niet; de launcher wel. Open besluit: het bestand met de hand
  bijwerken, de stap ook `GDE_RELEASE_TOKEN` laten gebruiken (dan met Pull requests schrijven), of de melding de releases
  zelf laten lezen (wijzigt constitutie 4e).
- De uitgebrachte regels blijven in `CHANGELOG.md` onder `[Unreleased]` staan; de releasenotities zijn het overzicht. Het
  nieuws in het spel toont alleen de regels van die ene versie.
- Elke automatische release meldt de testers op #116.
- Een wispelturige test houdt de release tegen tot de mislukte taak opnieuw draait of de volgende push.
