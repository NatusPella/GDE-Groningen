# 0101 - Lagen: Core, World, Simulation, Net zonder Godot; Game erbovenop

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/AGENTS.md`, `godot/README.md`

## Context

Regels, verkeer en netwerk moeten snel en zonder venster te testen zijn, met meer spelers, en later eventueel zonder desktop-API's draaien.

## Besluit

Projectverwijzingen dwingen de richting af: `Gde.Core` (niets), `Gde.World` en `Gde.Net` (alleen Core), `Gde.Simulation` (Core en World), `Gde.Game` (alles, `Godot.NET.Sdk`). `tools/Gde.Baker` gebruikt alleen World. Systemen implementeren `ISystem` en kennen elkaar niet: wat ze delen staat als interface in Core, en de bedrading staat in `GameSession` in `Gde.Game`. `RulesCodeTests.NoGodotBelowTheGame` bewaakt de grens ook in de tekst.

De delen van `Gde.Game` die Godot niet raken (`GameSession`, replicatie, stukken UI, kaart en invoer) worden door `Gde.Tests.csproj` als bron meegecompileerd, met `Gde.Game` hernoemd tot `Gde.Linked`.

## Afgewezen

- **Alles in één Godot-project:** tests vragen dan de engine en niets houdt Godot uit de regels.
- **Nodes en signals als simulatiemodel (native):** bindt de spelstaat aan de scènetree; opslaan, later aansluiten en hostwissel worden dan lastig.
- **Een zesde project voor de bedrading:** schoner dan bronnen linken, nog niet gedaan.

## Gevolgen

- Een nieuw bestand in `Gde.Game` dat de tests moeten zien, moet in `Gde.Tests.csproj` worden toegevoegd.
- De bedrading en de replicatie zitten in de gamelaag; de dedicated server is het spel zelf, headless ([0110](0110-dedicated-server-is-het-spel-headless.md)).
