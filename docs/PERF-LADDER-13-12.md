# Kwaliteitsladder, meting 13-12 (golf3-f3-perf)

Plan: [PLAN-13-12-golf3-f3-perf.md](PLAN-13-12-golf3-f3-perf.md). Tabel en budgetten: `game/js/qualityladder.js`. Meting:
`node scripts/perf/ladder.mjs <tag>` (alle standen in één Electron-proces, afwisselend, route r46). Gemeten op de bouwmachine
(RTX 3060, venster 1920x1080, klok 14:00), die de hele dag op ongeveer 100% processor draaide.

## Wat dit document wel en niet zegt

- De **tellingen** (calls, driehoeken, texturen, textuurgeheugen, voertuigen, voetgangers) hangen niet af van hoe druk de machine is.
  De budgetten in `qualityladder.js` zijn daarop gezet (hoogste venster van de runs, naar boven afgerond) en zijn harde grenzen.
- De **tijden** (beeld, cpu, gpu) zijn hier NIET betrouwbaar: de machine was belast, alle standen draaiden op 13 tot 18 fps. De
  tijdbudgetten in de tabel zijn doelen, geen metingen. De checker telt ze alleen op een rustige machine.
- **Steam Deck en Ingebouwde videokaart** zijn nooit op eigen hardware gemeten (`ownHardware: false`). Hun rij hieronder is dezelfde
  bouwmachine met het venster of de schaal van dat profiel.

## Gemeten per stand (run `na1`, mediaan van de rondes, tellingen = hoogste venster)

| stand | fps | calls | driehoeken | texturen | tex MB | voertuigen | voetgangers | pixels |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Laag | 18,3 | 343 | 952.062 | 277 | 63,1 | 49 | 47 | 1428x744 |
| Midden | 13,5 | 491 | 1.234.356 | 285 | 64,8 | 56 | 55 | 1904x993 |
| Hoog | 13,9 | 454 | 1.341.449 | 287 | 64,7 | 62 | 63 | 1904x993 |
| Ultra | 13,8 | 544 | 1.577.580 | 291 | 69,8 | 61 | 60 | 1904x993 |
| Ingebouwde videokaart (niet op eigen hardware) | 18,3 | 368 | 1.190.450 | 266 | 66,3 | 46 | 45 | 1142x595 |
| Steam Deck (niet op eigen hardware) | 13,5 | 546 | 1.377.683 | 275 | 66,6 | 53 | 54 | 1618x844 |

De fps zegt hier alleen iets over de volgorde (Laag is lichter dan de rest), niet over de snelheid op een rustige machine.

## Wat de metingen bewezen

- **Drukte op straat** (run `drukte1`, voor en na per stand, lange wachttijd): Laag met rustige straat haalt 43 voertuigen en 47
  voetgangers tegen 64 en 61 met de volle straat, en wint 2,2 fps (16,2 naar 18,4) en 7,5 ms beeldtijd. Midden met normale straat:
  54 voertuigen en 53 voetgangers tegen 61 en 60, beeldtijd gelijk (67 ms, ruis). De winst zit dus vooral op Laag.
- **Regelaar van de renderschaal** (run `regelaar1`, 60 s-vensters): bewezen stappen 14,9 fps tegen 13,8 fps voor de oude regel (elke
  schaalstap blijft), 1%-low 6,7 tegen 2,5 fps. Eén run, belaste machine: richting, geen getal om op te bouwen.
- Tellingen verschillen per stand zoals bedoeld (Laag 343 calls, Ultra 544; driehoeken 0,95 tot 1,58 miljoen). Textuurgeheugen
  ligt tussen 63 en 70 MB op alle standen: de standen sparen geen textuurgeheugen, alleen calls, driehoeken en de straat.

## Niet gemeten

- Tijden op een rustige machine (alle standen).
- Steam Deck en iGPU op eigen hardware; de eerste start laat de meting de rechter.
- Instellingen > Beeld (één keuze Beeldkwaliteit, Geavanceerd, profielknoppen) en de beeldscenes `f3-*` zijn niet in beeld bekeken.
- Een 40 Hz-cap, GC-vlaggen, haperingenmeter (p27) en shader-opwarming (#1052) vallen buiten dit plan.
- De ruwe runs staan in `.scr/perf/ladder/` (niet in git); herdraaien met `node scripts/perf/ladder.mjs --table=<json>`.
