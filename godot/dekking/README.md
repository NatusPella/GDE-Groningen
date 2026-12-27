# Dekking van de Godot-port

Eis van de eigenaar: 100% van de functies, via C#, via Godot zelf, of in dit register als niet overgenomen
met een reden en een vraag ter controle.

| Bestand | Inhoud |
| --- | --- |
| `modules.txt` | bevroren lijst van modules onder `game/js` |
| `deel-1.tsv` t/m `deel-5.tsv` | die modules, ingedeeld |
| `overig.tsv` | wat de speler merkt, ook van buiten `game/js`: schermen, instellingen, toetsen, data, inhoud, saves, app, server |

Kolommen (tabs): `module`, `feature`, `status`, `bewijs`, `reden`, `vraag`.

| Status | Betekenis | Verplicht |
| --- | --- | --- |
| `csharp` | zit in C#-code (ook data die de C#-code leest) | `bewijs`: bestaand bestand |
| `godot` | geregeld met een Godot-functie | `bewijs`: bestaand bestand |
| `niet-overgenomen` | bewust niet | `reden` en `vraag` |
| `ontbreekt` | nog niet gevonden of gebouwd | niets; `reden` helpt |

`bewijs` wijst een bestand aan, geen test: "staat in de code" is niet hetzelfde als "in beeld gezien".

```bash
node scripts/godot_dekking_check.mjs          # tellingen en dekking; --partial zolang een deel ontbreekt
node scripts/godot_dekking_test.mjs           # faalt als het register niet klopt
```
