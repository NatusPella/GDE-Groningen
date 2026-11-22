# Hertest-run 22-11: uitkomst van de eerste echte run

Eerste echte Electron-run van de scenes uit [HERTEST-22-11.md](HERTEST-22-11.md). Alles is bewijs uit het draaiende spel; geen mens heeft de beelden bekeken: **nog niet bekeken**.

## Waar het bewijs staat

Uitvoermap (buiten de repo, niet in git): `C:\Users\abuis\gde-hertest-22-11\hertest-run\`

| Pad | Inhoud |
|---|---|
| `index.json` | per issue: titel, wat te controleren, verwacht resultaat, status, bestanden, meting, notities, vragen |
| `beelden/<issue>_<scene>_<n>.png` | alle 93 beelden, plat, vaste namen (1280x720 of 1920x1080, de maat staat in `index.json`) |
| `bewijs/<maat>/` | ruwe uitvoer van `ui_shots`: png's per maat en `_log-<maat>.txt` |
| `hertest.html` | de ene pagina (beelden als relatieve verwijzing naar `bewijs/`); niet geopend |

Opnieuw maken uit bestaand bewijs: `node scripts/hertest_pack.mjs --bewijs=<map>/bewijs --uit=<map> --beelden=verwijs` en `node scripts/hertest_index.mjs --bewijs=<map>/bewijs --uit=<map>`.

## Uitslag

- 94 issues: 55 beeldscenes, 4 metingen, 35 vragen voor een mens.
- Alle 59 scenes gaven bewijs, status `ok`, geen fout of time-out; elk beeldscene leverde precies de beelden die zijn definitie vraagt (93 beelden, geen leeg of afwijkend beeld).
- Metingen (eerste puntmeting, geen norm): #1008 langste frame 484 ms; #1019 taxi-opties kort/midden `auto, taxi`, ver `auto, bus, taxi`; #1040 heap 978 MB in de stad en 1035 MB na een sprong; #1052 frametijd 30,2 ms.
- #1038: de scene noteert dat vliegen alleen een mens kan beoordelen.
- Duur: wereldbouw 37 min (verse stage met `data/cache` uit de hoofdmap), run 20 min (twee maten, een Electron tegelijk).

## Wat er mis ging en is hersteld

1. Eerste poging: Electron schrijft in deze omgeving alleen binnen de worktree (profiel en uitvoer); met de uitvoermap erbuiten startte het spel niet (0 beelden). Uitvoer en `TEMP` stonden daarna in `desktop/build/`; de map is erna gekopieerd.
2. Tweede poging: de `[hertest] {json}`-regels stonden op `console.log`, dat niet in de Electron-uitvoer komt; alle scenes leken "niet gedraaid" en de metingen ontbraken. De scenes loggen het bewijs nu met `console.error` en `parseLog` accepteert het achtervoegsel ` (js/errorlog.js:142)`.

## Grenzen

- Elk beeld is een momentopname van een scene; "beeld aanwezig" is niet "issue opgelost". De eerste run van de beeldregressie is er niet bij.
- Geluid, humor en spelgevoel blijven vragen; Samen spelen-scenes zijn lokaal (zie het draaiboek).
