# Releasegate 0.73.0: eerlijke gatenlijst

Gedraaid op 25-12 met `node scripts/release_gate.mjs --stage=auto --from=v0.72.0` op `c58c6134b` (verse wereld, ongeveer 3,5 uur).
**Uitkomst: niet groen.**

## Per fase

| Fase | Uitslag | Stand |
|---|---|---|
| static | rood | CI is groen. Lokaal met wereld: 251 geslaagd, 2 rood, 1 over de tijdslimiet (`train_mission_claim`, 120 s onder volle belasting). De beeldencontrole keurde af omdat geen commit een beeld noemde. |
| world | rood | 50 geslaagd, 2 rood: `terrain_audit` (24 provincietegels zonder AHN-raster op deze machine) en `terrain_hoogte_audit` (zie hieronder). |
| perf | rood | p95 50 tot 83 ms, norm 37 ms. Bij 0.67 was dat 67 tot 100 ms: niet slechter, wel nog ver van de norm. Ook pop-in te voet en op de A7. |
| visual | rood | Alle 60 camerabeelden en de menubeelden wijken af van de referenties (die zijn oud). Vier camerabeelden bekeken (binnenstad twee keer, Uithuizen, loket): geen kapot beeld. De rest en de menu's zijn niet bekeken. |
| review | zelf gedaan | De coördinator las de spel-, wereldbouw- en releasescriptregels van de diff; geen onafhankelijke reviewers, tests niet regel voor regel. Eén punt gevonden en gerepareerd (kopgevelkolommen). |

Electron-verhaaltest: geslaagd (45 stappen, 0 mislukte controles), met `--no-sandbox` na toestemming van de eigenaar.

## Bekende fouten in deze release

- **Europaweg bij RD-spelcoördinaat 4330,1492:** een hoogtesprong van 6,3 m over 3 m en een helling van 79%. In de wereld van 18-12 zat hij niet; de hoogtecode is sindsdien nauwelijks gewijzigd, dus vermoedelijk komt hij uit nieuwere brondata (niet bewezen). Waarschijnlijk zit hij ook al in de wereld van 0.72.0.
- **Smalle straten:** AI-auto's schaven 7 keer langs een gevel in de testrit (grens 6), in de Stalstraat en de Weeshuisgang; op de wereld van 18-12 was het 3. Refs #1846.
- **Weeshuisgang:** `road_streetspace` was bij 0.72.0 al rood.
- Spraakdekking: nieuwe gesproken regels zonder opname.
