# Plan 13-12, squad golf3-f3-perf: performance op elk kwaliteitsniveau

Tak `golf3-f3-perf` vanaf `integratie-0.73`. Geen push, merge of release. De audit-fixes van p27 (autosave, batchers, spawnlus,
parcelfield3d, railchunks, en op hun tak ook `hitchprobe.js` en de vlaggen in `desktop/main.js`) blijven van p27; dit plan werkt op de
laag eromheen. Uitkomst en cijfers: [PERF-LADDER-13-12.md](PERF-LADDER-13-12.md).

## Wat er al was (en dus niet opnieuw gebouwd wordt)

Vier voorinstellingen (`gfxprofile.js`), een automatische keuze bij de eerste start, een adaptieve renderschaal met `cpuLevel`
(minder geveldetail, schaduwkaart om het beeld, dunnere stad via `simload.js`), een framecap (Zuinige modus) en een ruim meetharnas
(`scripts/perf/run.mjs`, de route `r46` die varianten in één proces afwisselt).

## Wat ontbrak (de hefbomen)

1. **Eén tabel.** De standen stonden in `gfxprofile.js`, de schaduwmaten in `scene3d.js`, de zichtafstanden in `viewdist.js`, en
   nergens stond wat een stand mag kosten of voor welke computer hij bedoeld is. Er was geen profiel voor de Steam Deck of een iGPU.
2. **De stand schaalde de processor niet.** Laag zette schaduwen uit en de resolutie omlaag (videokaart), maar verkeer en voetgangers
   bleven gelijk; alleen de reactieve `cpuLevel` dunde uit, na 45 s en drie trage seconden.
3. **De renderschaal zakte ook als dat niets opleverde.** Een processor net over een vsync-grens (17 tot 21 ms werk, dus 33 ms per
   beeld met een "gat" van 12 tot 16 ms) las als videokaart-gebonden: de schaal ging naar 50% zonder één beeld winst.
4. **Geen meting per stand.** `zwak.mjs` gaf `--preset=laag` door, maar `?preset=` wil `sleutel:waarde`: die scenario's draaiden
   allemaal op de standaard. Er was geen run die de standen naast elkaar zet op een machine die nooit stil is.

## Volgorde (impact eerst, dan kosten)

| # | Stap | Bewijs |
|---|---|---|
| 1 | `game/js/qualityladder.js`: standen, profielen (Steam Deck, ingebouwde videokaart), budget per stand, toets | `scripts/qualityladder_test.mjs` |
| 2 | Drukte op straat (`worldDensity`) als deel van de stand en als eigen knop; `simload.js` vermenigvuldigt | test + gepaarde meting (`ladder.mjs --drukte`) |
| 3 | Bewezen stappen van de renderschaal: een reeks die niets wint gaat terug, de schaal op slot, trage seconden naar `cpuLevel` | test met nagespeelde machines, oud tegen nieuw |
| 4 | `scripts/perf/ladder.mjs`: alle standen in één proces, afwisselend, tegen hun budget | de tabel in PERF-LADDER-13-12.md |
| 5 | Instellingen > Beeld: één keuze (Beeldkwaliteit), de losse knoppen onder Geavanceerd, profielknoppen | bestaande menutests + beeldscene |
| 6 | `zwak.mjs`: de standen echt doorgeven | de run zelf |

## Samen spelen

Alle beeldinstellingen zijn per apparaat en per speler. Drukte op straat werkt waar de wereld gesimuleerd wordt (de computer die
host); een gast ziet de snapshot, dus zijn eigen drukte doet niets zolang hij gast is. Dat is geen hostrecht (niemand stelt het voor
een ander in), het volgt uit wie simuleert, zoals de bestaande uitdunning bij lage fps. Voortgang en beloningen worden niet geraakt.

## Niet in dit plan

Echte metingen op een Steam Deck of een iGPU (geen hardware: de profielen zijn als "niet gemeten" gemarkeerd en de eerste start
laat de meting de rechter), een 40 Hz-cap, GC-vlaggen en de haperingenmeter (p27), shader-opwarming (#1052).
