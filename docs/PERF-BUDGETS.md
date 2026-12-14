# Framebudgetten per systeem (#1321)

Dit bestand wordt gemaakt uit `scripts/perf/frame_budget.json` met `node scripts/perf/frame_budget_doc.mjs --write`; `node scripts/perf_budgets_doc_test.mjs` faalt als de twee uit elkaar lopen. Pas de getallen dus in de data aan, niet hier.

## Doel en stand

Het doel is 60 beelden per seconde: 16,6 ms per frame. Het budget in de data is wat een route nu mag kosten voordat de waakhond (`scripts/perf/frame_budget.mjs`, ook in `norm_check`) faalt. Dat is nog **niet** het doel: de getallen zijn gemeten op een belaste machine en naar boven afgerond (zie [PERF-BUDGET-29-11.md](<PERF-BUDGET-29-11.md>)). Op een stille machine moeten ze omlaag.

| Groep | Doel (ms) | Budget nu (ms, som van gemiddelden) | Kloof (ms) |
|---|---:|---:|---:|
| Tekenen en streamen | 10 | 52 | 42 |
| Wereld en botsingen | 2 | 7 | 5 |
| Verkeer en voetgangers | 2 | 13 | 11 |
| Geluid | 1 | 0,3 | -0,7 |
| Overig | 1 | 11,6 | 10,6 |
| **Totaal** | **16,6** | **83,9** | **67,3** |

De groepen zijn grof: een systeem hoort bij de groep waar het grootste deel van zijn kosten naartoe gaat. De som van de gemiddelden is een bovengrens (de systemen zijn niet allemaal tegelijk op hun duurst).

## Budget per systeem

De tolerantie is 1,25: de waakhond faalt bij een gemiddelde boven `avgMs` maal de tolerantie of een enkel frame boven `maxMs`. Een sectie die in geen systeem past wordt gemeld.

| Systeem | Groep | Gemiddeld (ms) | Langste frame (ms) | Secties (probe.mark) |
|---|---|---:|---:|---|
| render | Tekenen en streamen | 30 | 120 | `3d:render*` |
| traffic | Verkeer en voetgangers | 10 | 200 | `traffic`, `pop-*`, `t-verkeer*` |
| peds | Verkeer en voetgangers | 3 | 60 | `peds`, `t-voetgangers*` |
| world | Wereld en botsingen | 7 | 250 | `wildlife`, `systems`, `police+collide`, `combat`, `t-dieren*`, `t-spoor*` |
| hud | Overig | 7 | 80 | `hud*`, `mapfollow`, `phone+save` |
| streaming | Tekenen en streamen | 12 | 1200 | `3d:buildings`, `3d:farlod`, `3d:grass`, `3d:velden`, `3d:roads:*`, `3d:water`, `3d:rail+country`, `3d:trees`, `3d:props+wildlife`, `3d:prewarm` |
| actors3d | Tekenen en streamen | 10 | 120 | `3d:vehicles`, `3d:vehfx`, `3d:peds`, `3d:players`, `3d:markers+combat`, `3d:lights`, `3d:camera`, `3d:tod+weather`, `3d:env` |
| props | Overig | 4 | 60 | `cp-*`, `br-*`, `cityprops`, `road-*`, `roads-*`, `roadnet-*`, `populate-pre*`, `player`, `story`, `audio`, `fx+gore`, `t-voor`, `t-audio*` |
| ambience | Geluid | 0,3 | 100 | `parcelambience`, `ambientaircraft` |
| stadium | Overig | 0,6 | 12 | `arenacrowd` |

## Hoe je het meet

- `node scripts/perf/frame_budget.mjs <run.json> --table` op een run met `--hitch` op een stille machine (geen andere agents, geen release-build).
- Een run op een belaste machine of een deelrun geeft alleen LET OP; overschrijdingen zijn dan geen bewijs.
- Meten in de releasegate (CI): de workflow `perf-metingen.yml` (onderdeel haperen) kalibreert de getallen op de runner. Software-GL op een runner geeft bruikbare verlopen en A/B, geen absolute fps.

## Samen spelen

Dezelfde budgetten gelden voor een gast. Elke speler draait zijn eigen frame lokaal; het budget is per speler en niet iets van wie het spel opende.

## Wat er nog niet is

Gegarandeerde 60 fps is niet aangetoond. Zolang de kloof hierboven positief is, is dit document de afspraak en de data de maat; de kloof dichten vraagt een stille meetmachine.
