# 0119 - De wereldbouwer wordt C#; de JavaScript-generator bevriest met de webversie

- **Status:** besloten (eigenaar, 28-12: vóór 0.75.0 gaat de bronwereld zelf naar C#)
- **Datum:** 2026-12-28
- **Spec:** `docs/GODOT-WERELDBOUW-CSHARP.md`, `godot/tools/Gde.WorldBuilder`
- **Gerelateerd:** [0111](0111-een-wereld.md), [0112](0112-bake-zonder-javascript.md), [0023](0023-javascript-blijft-de-taal.md)

## Context

ADR 0112 haalt JavaScript uit de bake, maar de invoer van de bake (de gebouwde wereld) komt nog van `desktop/build.mjs`
met `game/js/worldbuilder.js` en `scripts/world/`. De regel in AGENTS.md is "één generator, `worldbuilder.js`".

## Besluit

- De generator van de Godot-versie is `godot/tools/Gde.WorldBuilder` (C#). Dit vervangt voor de port de regel dat
  `worldbuilder.js` de ene generator is; `game/js` en `scripts/world` blijven staan en zijn van de bevroren webversie.
- Een onderdeel is pas om als het harnas gelijke uitvoer meet: per tegel en per laag, byte voor byte op de uitgepakte
  inhoud. Een tolerantie mag alleen waar hij in het plan staat met de reden.
- Waar .NET anders rekent dan V8 (`Math.sin`, `cos`, `atan2`, `hypot`, `round`, getallen als tekst) rekent C# zoals V8.

## Afgewezen

- De wereld opnieuw ontwerpen in C# zonder gelijkheid: elke plek in missies, saves (parcel-id's, gid's) en
  routes hangt aan de huidige wereld.
- De JavaScript-generator blijven gebruiken voor Godot: de bouw blijft dan Node en three.js nodig hebben.
- De gebouwde wereld bevriezen in git: te groot en veroudert bij nieuwe brondata.
- Toleranties per coördinaat: afrondingen op centimeters en hashes op coördinaten maken van 1 ulp een andere boom.

## Gevolgen

- Een wijziging in de regels van `game/js` komt niet vanzelf in Godot; tot de port klaar is moet hij aan beide kanten.
- De opslagvolgorde (kolommen, strings, gid's) van JavaScript is onderdeel van het gedrag en wordt nagedaan.
- Sinds P13 (30-12) bouwen ook `desktop/build.mjs` en `world-build.yml` de wereld met de C#-bouwer. Die wereld heeft
  geen proefstrooklaag (`index-corridor.json`) en geen gebakken licht `ao1`: de Godot-versie leest die niet, en het
  JavaScript-spel doet het zonder tot het verdwijnt.
