# GDE Groningen in Godot (experiment)

Godot 4.8 stable, .NET-editie, C#, .NET SDK 10. De Three.js-versie in `game/` blijft het spel; dit is een proef naast het spel.
Code en comments in het Engels, alles wat een speler ziet in het Nederlands (AGENTS.md).

## Starten

Vanuit de hoofdmap van de repo, met een gebouwde wereld in `desktop/build/game/world` (`cd desktop && npm run stage`):

```
node godot/tools/export.mjs
dotnet build godot/GdeGroningen.csproj
<godot> --path godot
```

`<godot>` is het programma van de .NET-editie (macOS: `Godot_mono.app/Contents/MacOS/Godot`).
Vindt de build `Godot.NET.Sdk` niet, voeg dan de map `GodotSharp/Tools/nupkgs` van je Godot toe als NuGet-bron (niet committen).

Na `--`: `--shot=<png>` (beeld opslaan en stoppen), `--above` (van bovenaf), `--gas` (rijproef).

## Stand

Grond, groen, water, wegen, geëxtrudeerde panden met botsing, bomen, één arcade-auto met volgcamera en een HUD.
Nog niets van: hoogte, daken, bruggen, verkeer, voetgangers, missies, geluid, Samen spelen.
Sturen is niet getest; de rijproef liep na ongeveer 14 m vast. Niet op macOS geprobeerd.

## Open vragen

- Webversie: Godot exporteert C# officieel niet naar het web (godotengine/godot#106125).
- Een echte overstap vraagt een ADR die ADR 0023 (JavaScript blijft de taal) vervangt.
