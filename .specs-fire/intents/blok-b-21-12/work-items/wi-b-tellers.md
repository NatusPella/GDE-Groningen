---
id: wi-b-tellers
title: Tellerpoort en huisdiercache aanscherpen
intent: blok-b-21-12
complexity: low
mode: autopilot
status: completed
depends_on: []
created: 2026-12-21
run_id: run-gde-blok-b-21-12-001
completed_at: 2026-12-21T17:17:02.069Z
---

# Work item: Tellerpoort en huisdiercache aanscherpen

## Beschrijving

Refs #1758, #1591, #1766. Bewaak de totale framebudgetsom en voorkom periodieke opslagopvragen voor huisdieren.

## Acceptatiecriteria

- Een verhoogde budgetsom overschrijdt de baseline.
- Opslaan en wisselen van opslag vernieuwen de huisdiercache.
- Gerichte tests en syntaxiscontrole slagen.

## Technische notities

Gebruik de bestaande tellerpoort en opslagfuncties. Wijzigingen uit een ander venster maken de cache via het storage-event ongeldig.

## Afhankelijkheden

Geen.
