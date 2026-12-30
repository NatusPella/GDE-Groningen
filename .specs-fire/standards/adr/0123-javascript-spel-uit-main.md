# 0122 - Het JavaScript-spel gaat uit main; de wereldbouw leest het uit een vaste commit

- **Status:** voorgesteld (eigenaar, 29-12: vóór 0.75.0 blijft alleen de Godot-versie in main)
- **Datum:** 2026-12-29
- **Spec:** `godot/scripts/remove_js_game.mjs`, `godot/scripts/legacy_js.mjs`
- **Gerelateerd:** [0112](0112-bake-zonder-javascript.md), [0114](0114-releaselijn-is-godot.md), [0119](0119-wereldbouwer-in-csharp.md)

## Context

De releaselijn is de Godot-game (ADR 0114). De bake en de wereldbouwer in C# zijn nog niet los van `game/js`
(ADR 0112, 0119): de bronwereld en een deel van de gebakken borden, meubels en details komen uit dat spel.

## Besluit

- `remove_js_game.mjs` haalt het JavaScript-spel, Electron, Android (Capacitor), de webbouw, de JavaScript-server,
  de Rust-rekenkernen en de bijbehorende tests, scripts en workflows uit main. Het script werkt op de boom zoals die
  op dat moment is en is opnieuw te draaien.
- De gedeelde assets blijven in `game/`: pakketten, launcher en geïnstalleerde gegevens gebruiken die naam, en een
  verhuizing van ruim 18.000 bestanden levert niets op.
- De wereldbouw leest het JavaScript-spel uit de commit in `godot/legacy-js.ref` (`legacy_js.mjs`), met de huidige
  bakscripts en gegevens eroverheen. Dat vervalt als de wereldbouwer en de bake helemaal in C# zijn.
- De oude webversie op Pages komt uit de nieuwste tag `v0.74.x` (`pages-deploy.yml`).
- De versie staat in `godot/VERSION`.

## Afgewezen

- Wachten met verwijderen tot de wereldbouwer af is: de eigenaar wil het vóór 0.75.0.
- De gebouwde wereld bevriezen in git of alleen uit een oude release halen: veroudert bij nieuwe brondata (ADR 0119).
- De benodigde modules naar `godot/` kopiëren: twee bronnen voor dezelfde regels (ADR 0112).
- De assets naar `godot/assets` verplaatsen: breekt paden in pakketten, launcher, tests en lopende branches.

## Gevolgen

- De commit in `legacy-js.ref` moet bereikbaar blijven: geen squash van de verwijdering, of een tag erop.
- Een wijziging in de regels van het JavaScript-spel kan niet meer; de bake verandert alleen in C# of in
  `godot/tools/*.mjs`.
- De exporters in `godot/data-src` en de tests die tegen `game/js` vergelijken zijn bevroren: de tabellen in git zijn
  de bron, de tests worden overgeslagen.
