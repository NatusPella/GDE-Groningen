# 0100 - De port: Godot 4.8 met C# op een eigen branch

- **Status:** besloten (eigenaar, 26-12-2026)
- **Datum:** 2026-12-27
- **Spec:** `godot/AGENTS.md`, `docs/GODOT-PORT-PLAN.md`
- **Gebied:** `godot/` op de branch `godot/main`
- **Vervangt, alleen voor de Godot-code:** [0023](0023-javascript-blijft-de-taal.md) en de afwijzing van Godot in [0076](0076-rust-wasm-voor-zware-rekenkernen.md)

## Context

In de JavaScript-game doet de hoofdthread simulatie, streaming, modelbouw en tekenen samen (metingen in het plan, § 2). C# alleen lost dat niet op; de winst moet uit het ontwerp komen (bakken, instancing, geen rommel per tick).

## Besluit

De port gaat naar Godot (.NET) met C#, in `godot/` op `godot/main`. `main` en de JavaScript-game blijven onaangeroerd en krijgen alleen bugfixes; die worden in `godot/main` gemerged, nooit andersom. De webversie blijft JavaScript tot Godot C# naar web kan exporteren. Samenvoegen met `main` vraagt een apart besluit van de eigenaar.

Eisen van de eigenaar voor de port:

1. **Geen systeem of data verliezen:** alles wat de JavaScript-game kan, komt terug; bestaande voortgang gaat mee.
2. **Multiplayer first, performance first:** elk systeem werkt vanaf het begin met meer spelers, en prestaties gaan voor.
3. **Native Godot waar dat kan.** Eigen code alleen met een reden (getest zonder engine, gedrag van de JavaScript-game, of gemeten winst).

## Afgewezen

- **Doorgaan met JavaScript en rekenkernen in WASM (0076):** houdt web en saves, maar laat modelbouw en tekenen op de hoofdthread.
- **Een andere engine:** niet onderzocht in deze repo; wie dit opnieuw voorstelt, komt met een meting tegen proef 1 (`godot/FASE0.md`).
- **In `main` porten, stap voor stap:** teruggaan kan dan niet meer.

## Gevolgen

- Risico's uit 0076 blijven en hebben elk een eigen ADR: saves (0103), protocol en samen spelen (0105, 0106), wereld (0104). Web is geaccepteerd als later.
- Spelers van de JavaScript-game en de Godot-game spelen niet samen: eigen protocol en eigen topics.
- De eisen 1 en 3 zijn nog niet overal gehaald; wat ontbreekt staat in het issue of eindrapport van het systeem.
