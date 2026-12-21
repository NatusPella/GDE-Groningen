---
id: blok-b-21-12
title: Prestaties van blok B
status: in_progress
created: 2026-12-21
---

# Intent: Prestaties van blok B

## Doel

De prestatiepunten uit #1766 gericht uitvoeren en de bestaande resultaten controleren.

## Gebruikers

Spelers op het referentieprofiel en ontwikkelaars die regressies bewaken.

## Probleem

De hoofdthread en renderketen missen het doel van stabiel 60 fps. Een deel van de snelle maatregelen staat al in de basis.

## Succescriteria

- De tellerpoort bewaakt ook de som van de framebudgetten.
- Huisdieren lezen opslag alleen na wijzigingen en behouden hun bestaande gedrag.
- Open meet- en structuurwerk blijft herkenbaar op de betreffende issues.

## Beperkingen

- Alleen gerichte pure tests in de werkboom. Beeld- en tijdmetingen blijven bij de coördinator.
- Samen spelen behoudt lokale kwaliteitsinstellingen en het bestaande wereldgedrag.
