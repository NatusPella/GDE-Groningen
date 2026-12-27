# 0102 - Commando's erin, events eruit, vaste tijdstap van 30 Hz

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/src/Gde.Core/Simulation.cs`, `Messages.cs`

## Context

Alleen spelen en samen spelen mogen geen twee codepaden zijn, en systemen mogen niet aan elkaar geknoopt raken.

## Besluit

Invoer wordt een `ICommand` met een `PlayerId`; dat is de enige weg waarop invoer het spel verandert. `Simulation.Step` (1/30 s) verwerkt de commando's van verbonden spelers, tikt alle systemen in de volgorde van toevoegen en levert dan de `IEvent`s af; een event dat tijdens het afleveren ontstaat, komt de volgende tick. Toeval komt uit een geseede `DeterministicRandom` waarvan de stand in de save zit. Er is geen "de speler": toestand hangt aan een `PlayerId`, en alleen spelen is een sessie van één.

De simulatie draait nu op de hoofdthread, vanuit `Main.Simulate` met een accumulator; het beeld interpoleert tussen twee ticks. Achtergrondwerk (tegels, navigatie, kaart) gaat via `Task.Run`.

## Afgewezen

- **Directe aanroepen tussen systemen:** kort, maar een gast, een test en een save zien dan niet wat er gebeurde.
- **Godot-signals:** vragen Godot onder de gamelaag (0101).
- **Simulatie op een eigen thread** (plan § 3): niet gebouwd. Het beeld leest de staat nu rechtstreeks; eerst meten of een tick dat waard is.
- **Variabele tijdstap:** niet herhaalbaar en anders per machine.

## Gevolgen

- Wat niets met een commando of event te maken heeft, mag niets kosten (`BudgetTests.OthersBusinessCostsNothing`).
- Een nieuw commando of event gaat vanzelf als JSON over de lijn (0105).
