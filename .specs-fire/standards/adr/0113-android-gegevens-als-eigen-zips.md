# 0113 - Android: de kleine gegevens in de APK, wereld en geluid als zips die de speler kiest

- **Status:** besloten (28-12, bij het bouwen van de Android-versie van de port)
- **Datum:** 2026-12-28
- **Spec:** `godot/src/Gde.Game/Mobile/`, `godot/scripts/package.sh`, `godot/tests/Gde.Tests/MobileTests.cs`
- **Gerelateerd:** [0111](0111-een-wereld.md); [0125](0125-spel-haalt-eigen-gegevens-op.md) vervangt "de speler downloadt ze zelf" (zelf kiezen blijft de terugval)

## Context

De gebakken wereld is 2,5 GB en het geluid 0,6 GB. Een APK kan geen losse map naast zich hebben en C# leest niet
binnen de APK.

## Besluit

- `data-src`, `text`, modellen, lettertypen en licenties gaan als `apk/base.zip` in de APK en worden bij de eerste
  start (en na een update) in de eigen opslag uitgepakt.
- De wereld is dezelfde `data-N.zip` als voor de computer, het geluid een `android-audio.zip`. De speler downloadt ze
  zelf en kiest ze in het spel (systeemkiezer, geen opslagrechten); het spel pakt ze uit.
- Zelfde pakketnaam en sleutel als de JavaScript-app (`nl.natuspella.gde.groningen`), met hetzelfde versienummer,
  zodat de APK die app vervangt. Alleen arm64.

## Afgewezen

- **Alles in de APK:** ruim 3 GB; te groot voor een APK en bij elke update opnieuw.
- **Het spel downloadt zelf:** het spel haalt geen spelbestanden op (constitutie 4); dat vraagt een besluit van de
  eigenaar.
- **Play Asset Delivery of OBB:** vraagt de Play Store.
- **Een kleinere telefoonwereld:** verliest inhoud (eis 1 in `godot/AGENTS.md`) en vraagt een tweede bake (ADR 0111).

## Gevolgen

De speler heeft tijdens het installeren ruim 6 GB nodig. Voortgang uit de oude app neemt de nieuwe niet zelf over:
eerst daar exporteren, dan hier importeren.
