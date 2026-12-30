# 0123 - Het JavaScript-spel gaat uit main; de wereldbouw leest het uit een vaste commit

- **Status:** voorgesteld (eigenaar, 29-12: vóór 0.75.0 blijft alleen de Godot-versie in main)
- **Datum:** 2026-12-29
- **Spec:** `godot/scripts/remove_js_game.mjs`
- **Gerelateerd:** [0112](0112-bake-zonder-javascript.md), [0114](0114-releaselijn-is-godot.md), [0119](0119-wereldbouwer-in-csharp.md)

## Context

De releaselijn is de Godot-game (ADR 0114). De wereldbouw en de bake zijn C# en lezen `game/js` niet meer
(ADR 0112, 0119, #1919).

## Besluit

- `remove_js_game.mjs` haalt het JavaScript-spel, Electron, Android (Capacitor), de webbouw, de JavaScript-server,
  de Rust-rekenkernen en de bijbehorende tests, scripts en workflows uit main. Het script werkt op de boom zoals die
  op dat moment is en is opnieuw te draaien.
- Geluid, modellen, lettertypen en plaatjes blijven in `game/`: pakketten, launcher en geïnstalleerde gegevens
  gebruiken die naam. De JSON-gegevens (`game/*.json`, `game/data`, `game/storydata`) verhuizen naar
  `godot/data-src/shared/`; het script doet de verhuizing, de lezers kennen beide plekken. Een pakket houdt de
  indeling `game/`, zodat installer, launcher en bestaande installaties gelijk blijven.
- De oude webversie op Pages komt uit de nieuwste tag `v0.74.x` (`pages-deploy.yml`).
- De versie staat in `godot/VERSION`.

## Afgewezen

- Het JavaScript-spel uit een vastgezette commit halen voor de wereldbouw: niet meer nodig sinds #1919.
- De gebouwde wereld bevriezen in git of alleen uit een oude release halen: veroudert bij nieuwe brondata (ADR 0119).
- De assets naar `godot/assets` verplaatsen: breekt paden in pakketten, launcher, tests en lopende branches.

## Gevolgen

- De exporters in `godot/data-src` en de tests die tegen `game/js` vergelijken zijn bevroren: de tabellen in git zijn
  de bron, de tests worden overgeslagen.
