---
id: wi-b-volledige-tellingen
title: Ontbrekende tellingen bij de kwaliteitstrap melden
intent: blok-b-21-12
complexity: low
mode: autopilot
status: completed
depends_on: []
created: 2026-12-21
run_id: run-gde-blok-b-21-12-003
completed_at: 2026-12-21T17:23:15.448Z
---

# Work item: Ontbrekende tellingen bij de kwaliteitstrap melden

## Beschrijving

Refs #1758. Een meetrapport mag niet slagen als een vereiste telling ontbreekt.

## Acceptatiecriteria

- De laddercontrole meldt ontbrekende aantallen als harde fout.
- Bestaande gedeeltelijke aanroepen blijven werken.
- De pure budgettest controleert beide gevallen.

## Technische notities

De strikte controle geldt alleen bij een volledig meetrapport.

## Afhankelijkheden

Geen.
