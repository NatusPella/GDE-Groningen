# 0104 - De wereld wordt vooraf gebakken tot `.gtl`-tegels; spelregels lezen de `.gdt`-wereld

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/src/Gde.World/BakedTile.cs`, `godot/tools/Gde.Baker/`
- **Gerelateerd:** [0001](0001-rd-new-als-projectie.md), [0002](0002-wereld-als-tegels.md)

## Context

Meshes bouwen tijdens het spelen geeft haperingen.

## Besluit

`Gde.Baker` leest een gebouwde wereld (`index.json`, `.gdt`-pakken) en schrijft per tegel van 1 km cellen van 250 m met geïndexeerde meshes, instantielijsten en borden: posities en UV's in 16 bit, normalen octaëdrisch, Brotli, kenmerk `GTL3`. Daarnaast een grove laag (`far`) en een horizon per 8x8 tegels, en een `manifest.json`. `TileStreamer` leest op werkdraden en zet de uitkomst zonder nodes in `RenderingServer` en `PhysicsServer3D`, met een tijdsbudget per beeld. De zwevende oorsprong verschuift na 500 m.

De spelregels (ondergrond, muren, wegennet, hoogte) lezen dezelfde `.gdt`-wereld als de JavaScript-game. Herkenningspunten, borden en winkelnamen komen uit de JavaScript-code zelf (`hero_export.mjs`, `scenery_export.mjs`), dus de baker vraagt daarvoor Node en de meegeleverde three.js.

## Afgewezen

- **Tijdens het spelen bouwen, zoals nu in JavaScript:** precies de oorzaak van de haperingen.
- **Godot-scènes of `.res` per tegel:** duizenden importbestanden en nodes, en de tests zouden de engine nodig hebben.
- **Dubbele precisie:** vraagt een eigen engine-build.

## Gevolgen

- De wereld staat niet in git; na een wijziging in de baker bakt `play.sh` opnieuw.
- Een nieuwe indeling krijgt een nieuw kenmerk; oude tegels worden geweigerd, niet gemigreerd (ze zijn herbouwbaar).
- Zolang de baker JavaScript-modules aanroept, kan die code niet weg.
