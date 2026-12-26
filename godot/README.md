# GDE Groningen in Godot (C#)

De port van het spel naar Godot. Nog in opbouw; de JavaScript-game blijft de functionele specificatie.

## Nodig

- macOS met Godot 4.8 (.NET-versie) in `/Applications/Godot_mono.app` (anders: zet `GODOT` op het programmabestand).
- .NET 10 SDK (`DOTNET_ROOT` als hij niet vanzelf wordt gevonden).
- Een gebouwde wereld (een map met `index.json`). Gezocht in deze volgorde: `GDE_WORLD`, `godot/data/world`,
  `desktop/build/game/world`.

Is er geen wereld, dan bouwt `play.sh` hem met `node desktop/build.mjs`. Daarvoor zijn de OSM-gegevens in
`data/cache/province` nodig (zie `scripts/world/extract_province.py`), of `GDE_PREBUILT_WORLD` met een al
gebouwde wereld. De eerste keer haalt die bouw ook three.js en lettertypen op.

## Starten

```bash
godot/scripts/play.sh
```

Het script bakt de stad als dat nodig is, bouwt de C#-code en start het spel. `--rebake` bakt opnieuw,
`--dry-run` toont alleen wat er zou gebeuren. Alleen bakken: `godot/scripts/bake.sh [wereldmap]`.

## Besturing

| Toets | Actie |
| --- | --- |
| W A S D | lopen of rijden |
| Muis | rondkijken |
| Shift | rennen |
| Spatie | remmen |
| E | in- of uitstappen |
| H | claxon |
| Q / R | radiozender (in de auto) |
| M | kaart |
| T | telefoon |
| F | missie of activiteit starten (op de plek) |
| Tab / G / O | bij een activiteit: andere keuze, moeilijkheid, optie |
| J / N | uitnodiging aannemen of weigeren |
| Backspace | activiteit stoppen |
| 1 t/m 4 | keuze maken |
| Enter | gesproken tekst overslaan |
| Esc | menu (doorgaan, opslaan, laden, stoppen) |

Activiteiten hebben daarnaast eigen toetsen; die staan in beeld.

## Testen

```bash
godot/scripts/test.sh            # alles
godot/scripts/test.sh Traffic    # alleen namen met "Traffic"
```

Zonder gebouwde wereld worden de wereldtests overgeslagen. GitHub Actions (`.github/workflows/godot.yml`)
bouwt en test `godot/main` en pull requests daarheen, ook zonder wereld.

Regels voor wie meebouwt: [AGENTS.md](AGENTS.md).
