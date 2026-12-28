# 0112 - De wereldbouw van Godot gaat stap voor stap van JavaScript naar C#

- **Status:** besloten (eigenaar, 28-12: de Godot-wereldbouw mag niet meer van JavaScript uit `game/js` afhangen)
- **Datum:** 2026-12-28
- **Spec:** `godot/tools/Gde.Baker/WorldExport.cs`, `godot/tools/Gde.Baker/GroundColourBake.cs`, `docs/GODOT-BAKE-ZONDER-JS.md`
- **Gerelateerd:** [0104](0104-gebakken-tegels-gtl.md), [0111](0111-een-wereld.md)

## Context

De bake start Node voor het samenvoegen van de wereld, en de exporters draaien de regels en modelbouwers van de
JavaScript-game om borden, straatmeubilair, herkenningspunten, details en interieurs te maken.

## Besluit

- Elke stap wordt in C# in de Baker herschreven, één exporter per commit, met bewijs dat de uitvoer gelijk is aan die van
  het script (hash van de inhoud, of een vergelijking van de meshes) vóór het script verdwijnt.
- Uitvoer die niet van de gebouwde wereld afhangt, mag in plaats daarvan als bevroren bestand in git, als het klein is en
  de licentie het toelaat.
- Uitvoer die van de wereld afhangt, wordt niet bevroren: grote data blijft buiten git.
- Voor de eerste stap (wereld samenvoegen en grondkleur) is de inhoud van elke tegel byte voor byte gelijk. De
  compressie van de pakketten is die van .NET: bestandsnaam, `off`, `len` en `size` van een herschreven pakket verschillen.

## Afgewezen

- De uitvoer van de exporters bevriezen: hij hoort bij één bepaalde bouw van de wereld, veroudert stil bij een nieuwe en
  is te groot voor git.
- Node blijven gebruiken met een kopie van de `game/js`-modules onder `godot/`: dezelfde afhankelijkheid met twee bronnen.

## Gevolgen

- `scripts/world/groundcolor_bake.mjs` (bouw van de JavaScript-game) en `GroundColourBake.cs` hebben dezelfde regels;
  wijzigt de afleiding, dan wijzigen beide en gaat `Version` omhoog.
- Zolang niet alle exporters om zijn, blijven Node en `desktop/vendor-cache` nodig voor de bake.
