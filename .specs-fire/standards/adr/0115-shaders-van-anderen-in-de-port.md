# 0115 - Elf shaderbestanden van anderen in de Godot-port

- **Status:** besloten (eigenaar, 28-12-2026: de elf bestanden uit de tabel van
  [GODOT-ASSETS-ONDERZOEK.md](../../../docs/GODOT-ASSETS-ONDERZOEK.md), CC0 en MIT)
- **Datum:** 2026-12-28
- **Spec:** `godot/src/Gde.Game/addons/`, [NOTICE.md](../../../NOTICE.md), `licenses/`

## Context

`godot/AGENTS.md` staat geen pakketten of andere downloads toe. Overgangen, vuur en ontploffing waren eenvoudig
(zwart faden, blokjes en een bol) en het onderzoek vond bruikbare shaders onder CC0 en MIT.

## Beslissing

1. Precies elf shaderbestanden en de licentietekst van hun drie repo's staan in `godot/src/Gde.Game/addons/`,
   **ongewijzigd** en op de oorspronkelijke paden (daardoor kloppen de `#include`-regels). Herkomst:

   | Repo | Commit | Licentie |
   | --- | --- | --- |
   | `cashew-olddew/Universal-Transition-Shader` | `c4e3e659e1338894fc0818f96e69e422a54d67ed` | CC0 |
   | `profesorshader/shader-wind-driven-falling-leaves-petals-feathers` | `4b71810048bd86a9292b5b44b2cad0c7dd5d7956` | MIT |
   | `kai777123/godot-4-free-vfx` (PYROLUX en BLASTLUX van gennai) | `30d1276a625a9ae07cb57c1d2183b6c9cc69b8ae` | MIT |

2. Alleen shaders: geen GDScript, textures of andere bestanden. De nodes zijn onze eigen C# (`Effects/`, `Ui/`).
3. Aanpassingen komen in een eigen bestand met de herkomst in de kop (`Effects/breeze.gdshader`), niet in `addons/`.
4. Dit is geen vrijbrief: een volgend bestand van buiten vraagt opnieuw toestemming van de eigenaar.

## Gevolgen

De credits en NOTICE noemen de makers bij hun handle. PYROLUX en BLASTLUX zijn volgens de maker met AI geschreven;
de winkelpagina noemt een andere licentie dan de repo, en we namen uitsluitend uit de repo, met zijn LICENSE.

## Afgewezen

- Zelf schrijven: meer werk voor een minder resultaat bij deze drie onderdelen.
- De winkelversies van Vefects en Ovani: hun licentie verbiedt herverspreiden in een publieke repo.
- De GDScript-nodes meenemen: een tweede taal en een tweede eigenaar naast onze pools.
