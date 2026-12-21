---
id: wi-b-raster
title: Tijdelijke bereikobjecten uit rastervragen halen
intent: blok-b-21-12
complexity: low
mode: autopilot
status: completed
depends_on: []
created: 2026-12-21
run_id: run-gde-blok-b-21-12-002
completed_at: 2026-12-21T17:20:33.220Z
---

# Work item: Tijdelijke bereikobjecten uit rastervragen halen

## Beschrijving

Refs #1759, #1591. Bereken celgrenzen in de veelgebruikte queryInto zonder een tijdelijk bereikobject.

## Acceptatiecriteria

- De hergebruikte uitvoerlijst bevat dezelfde objecten in dezelfde volgorde als query.
- Tests dekken negatieve coördinaten, lege gebieden en objecten over meerdere cellen.

## Technische notities

De bestaande deduplicatie en celindeling blijven behouden.

## Afhankelijkheden

Geen.
