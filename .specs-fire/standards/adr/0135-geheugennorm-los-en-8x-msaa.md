# 0135 - Geheugennorm van 2 GB los; 8x MSAA standaard vanaf licht Middel

- **Status:** besloten (eigenaar, 02-01-2027: "Ja, standaard aan. Zeker vanaf medium en hoger" en "Norm versoepelen").
- **Datum:** 2027-01-02
- **Spec:** `godot/src/Gde.Game/Atmosphere/EdgeSmoothing.cs`, `docs/GODOT-PORT-PLAN.md`

## Context

De norm van 2 GB procesgeheugen (#1919, "Gebakken wereld en streaming") is niet gehaald: het spel gebruikt 3,4 tot
5,6 GB, en eronder komen vraagt een korter zicht of andere dataopslag. 8x MSAA kost op de pc van de eigenaar 4 tot 6%
beeldtijd.

## Besluit

- De norm van 2 GB vervalt. Nu: hooguit 6,5 GB procesgeheugen (de gemeten 5,6 GB met marge). De zichtafstand blijft, de
  norm van geen beeld boven 50 ms blijft, en de zuinige stand bij weinig geheugen (`MemoryGuard.Less`) blijft. Geen
  poortscript bewaakt dit getal; de meting staat in het perfrapport.
- Instelling "Gladste randen (8×)", standaard aan, ook voor bestaande instellingenbestanden. Alleen het hoofdbeeld, vanaf
  licht Middel en bij Kartelranden Extra (de keuze bij een eigen videokaart).
- Niet op telefoons en tablets, niet met de OpenGL-terugval, niet bij `MemoryGuard.Less` (dan blijft het 4x), niet samen
  met scherp (temporeel) opschalen of temporeel gladstrijken.
- Een kaart zonder 8 samples krijgt van Godot het hoogste aantal dat hij heeft.

## Afgewezen

- **Een vijfde stand bij Kartelranden:** elk bestaand instellingenbestand bewaart de keuze al, dus die zou niemand
  vanzelf krijgen.
- **Ook bij Zacht en Scherp:** dat is de keuze voor een geïntegreerde videokaart of een lichter beeld; 8x kost daar het meest.
- **Korter zicht om onder 2 GB te komen:** de eigenaar houdt de zichtafstand.
