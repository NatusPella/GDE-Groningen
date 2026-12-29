# 0118 - De herkenningspunten van de Godot-wereld staan bevroren in git

- **Status:** vervangen door [0116](0116-modelbouwers-in-csharp.md) (bevroren blijft alleen de terugval per model)
- **Datum:** 2026-12-28
- **Spec:** `godot/tools/Gde.Baker/Heroes.cs`, `godot/tools/Gde.Baker/Framing.cs`, `godot/tools/Gde.Baker/hero_export.mjs`
- **Gerelateerd:** [0112](0112-bake-zonder-javascript.md) (dit is een uitzondering op de regel over wereldafhankelijke uitvoer)

## Context

Vóór 0.75.0 mag de Godot-bouw niet van `game/js` afhangen. De herkenningspunten gebruiken de modelbouwers van het spel
(ruim 300 modules, ongeveer 60.000 regels met de importgraaf). Ze in C# overdoen is veel werk. De uitvoer is
deterministisch (twee runs: dezelfde hash). Een deel hangt niet van de wereld af (provincie, stations, kunst, vaste
voetafdruk), de rest van de voetafdrukken van panden in de brondata.

## Besluit

- `hero_export.mjs` is een verversgereedschap, geen stap van de bake. Het schrijft `godot/data-src/landmarks/landmarks.bin`
  (5,3 MB; ongecomprimeerd was de oude uitvoer 365 MB).
- Kozijnen, deuren en omgekeerde vlakken worden niet bevroren: `Framing.cs` maakt ze in de bake.
- Positie en toekenning horen bij de eerste punten van de panden. Vindt de bake minder dan 99% van de bevroren panden,
  dan stopt hij met de vraag het bestand te verversen: veroudering is niet stil.

## Afgewezen

- Alle modelbouwers nu in C# overdoen: niet haalbaar vóór 0.75.0 en twee bronnen voor dezelfde modellen.
- Alleen de wereldonafhankelijke modellen bevriezen: de bake zou voor de rest van `game/js` blijven afhangen.

## Gevolgen

- Een gewijzigd model of nieuwe brondata komt pas in de Godot-wereld na `node godot/tools/Gde.Baker/hero_export.mjs
  <gebouwde wereld>` en een commit; elke keer komt er ongeveer 5 MB geschiedenis bij.
- Zodra `game/js` weg is, is het bestand de bron; dan moet een nieuw model in C# of als los meshbestand komen.
