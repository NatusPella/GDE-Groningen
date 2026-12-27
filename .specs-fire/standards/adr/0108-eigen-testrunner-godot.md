# 0108 - Eigen testrunner zonder pakketten

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/tests/Gde.Tests/Harness.cs`, `godot/scripts/test.sh`
- **Gerelateerd:** [0013](0013-een-testrunner-met-fasen.md), [0006](0006-geen-bundler.md)

## Context

De port gebruikt geen NuGet-pakketten of andere downloads buiten Godot zelf.

## Besluit

`Gde.Tests` is een consoleprogramma: statische methodes met `[Test]`, een naamfilter als argument, `Check` voor asserts en allocatiemeting, `Skip` als `GDE_WORLD` ontbreekt. Ook de poorten (taal in code, merken, winter, "de Grunn", tekstsleutels, tickbudget) zijn gewone tests.

## Afgewezen

- **xUnit, NUnit of `dotnet test` met adapters:** pakketten van buiten voor wat in enkele tientallen regels kan.
- **GdUnit of GUT in de engine:** vraagt Godot in CI; de regels draaien zonder engine (0101).

## Gevolgen

- Geen IDE-testverkenner, parallelle uitvoering of dekkingsmeting.
- CI heeft geen gebouwde wereld: wereld-, duur- en budgettests slaan daar over, en er is geen fps-meting in CI. De prestatiepoort uit het plan bestaat dus alleen lokaal, voor de tick.
- Beeld en netwerk over echte sockets worden apart en met de hand getest (`visual_test.sh`, `Multiplayer/Test/`).
