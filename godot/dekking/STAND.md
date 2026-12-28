# Stand van de dekking

Gemaakt uit het register: 3877 regels in deel-1 t/m deel-5 en overig.tsv. "Staat in de code" is niet hetzelfde als "in beeld gezien". Tellingen en lijst zijn na samenvoegronde 15 opnieuw uit het register gemaakt.

| Status | Regels | Aandeel | waarvan modules | waarvan overig |
| --- | --- | --- | --- | --- |
| csharp | 3555 | 91,7% | 2437 | 1118 |
| godot | 136 | 3,5% | 125 | 11 |
| niet-overgenomen | 183 | 4,7% | 154 | 29 |
| ontbreekt | 3 | 0,1% | 0 | 3 |
| totaal | 3877 | 100% | 2716 | 1161 |

Vragen over "niet-overgenomen": zie [VRAGEN.md](VRAGEN.md).

## Wat ontbreekt

- saveveld postgame (overnemen uit de JavaScript-save) (game/js/savegame.js): Alleen onverwerkt bewaard in de import (Unmodelled); geen systeem leest het.
- Bouwstap zonder game/js (godot/tools): Eigenaar 28-12 (vraag 11): de baker en de andere bouwers mogen niet op game/js blijven draaien; omzetten naar C# of vaste databestanden.
- Beeldronde langs de vervallen vangnetten en visuele correcties (godot/dekking/VRAGEN.md): Eigenaar 28-12 (vraag 9): vervallen mag, met een beeldronde; wat fout oogt wordt een bug.
