# Godot-port: regels voor agents (vullen de AGENTS.md in de root aan; de constitution daar geldt)

- Branch: `godot/main`. Een agent werkt in een eigen worktree en branch `godot/<systeem>`, commit klein,
  pusht en merget niet.
- Raak alleen de mappen van je eigen systeem aan. Wijzig `Gde.Core` niet; heb je er iets nodig, meld het
  in je eindrapport. Eigen commando's en events staan in je eigen map.
- Code, namen en comments in het Engels. Spelertekst alleen als `TextKey`, met het Nederlands in
  `text/<systeem>.nl.json`. Zeg "multiplayer", nooit "coop".
- Namespace `Gde.<Onderdeel>`, nooit `Gde.Simulation.*`: die verbergt de klasse `Gde.Core.Simulation`.
- Geen "de speler": elke toestand die van een speler is, hangt aan een `PlayerId`. Alles werkt met nul,
  een of meer spelers, ook bij later aansluiten en wegvallen.
- Systemen praten via `IEvent` en de interfaces in `Gde.Core`, niet via verwijzingen naar elkaar.
- Geen Godot in `Core`, `World`, `Simulation` of `Net`. Geen NuGet-pakketten of andere downloads.
- Geen allocaties per tick in het vaste pad; test dat met `Check.Allocated`.
- Toestand die bewaard moet blijven, gaat in `Save` en `Load`, met een test.
- De JavaScript-game is de functionele specificatie: lees de spec in `.specs-fire/standards/` en de
  modules in `game/js`. Neem regels en getallen over, niet de structuur.
- Meld eerlijk wat nog ontbreekt ten opzichte van de JavaScript-game.

## Bouwen en testen

```bash
export DOTNET_ROOT=/opt/homebrew/opt/dotnet@10/libexec
export GDE_WORLD=<map met index.json van een gebouwde wereld>
$DOTNET_ROOT/dotnet run --project tests/Gde.Tests -- <filter>
```
