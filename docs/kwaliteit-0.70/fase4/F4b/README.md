# F4b: zwart begin van cutscenes (#1460)

Branch `fase4-cutzwart`. Vraag: hoe lang is het beeld zwart (of stil) als een cutscene begint, en hoe krijgen we dat onder 0,3 s bij een
voorgeladen scène, zonder harde zwarte flits?

## Wat er gemeten is

1. **Puur, alle 280 scènes van de catalogus** (`node scripts/cutzwart_test.mjs --rapport=...`, uitslag in [meting-puur.md](meting-puur.md)).
   De echte laadwacht (`cutsceneready.js`) rekent per scène vier toestanden door: voorgeladen, voorgeladen met een detailring die verderop nog
   bouwt, een kamerset zonder voorbereide shaders, en koud. Telkens de poort van vóór F4b ("oud") tegenover de nieuwe.
2. **Electron, zeven representatieve scènes** (`node scripts/qa/cutzwart.mjs --tag=voor|na --shots`; tabel en tijdreeksen in
   [meting-electron.md](meting-electron.md), ruwe reeksen in `cutzwart-voor.json` en `cutzwart-na.json`): Bourtange (kruitkelder M20.3 en
   ophaalbrug M30.3), de keuken van de opening (kamerset), het kantoor van Wiebelwerk (M18.intro), een straatscène (M01.intro), Oma's keuken
   (M25.intro) en de treinrit. Koud = net gesprongen, 2 s gewacht; voorgeladen = gewacht tot de buurt rustig is, plus (na) de voorbereiding
   die het spel in de stap ervoor doet.

## Oorzaak

Niet de scène zelf, maar wat de poort meetelde:

- **De hele detailring.** De poort wachtte op alle gebouwen en wegen in de ring (`streamStat.b/r`), ook ver buiten beeld. In Bourtange zijn
  dat tientallen zware wegen (de wallen) die buiten een laadscherm maar één per 0,25 s mochten komen. Voorgeladen M20.3: 2,5 tot 7,5 s zwart.
- **De eigen vooruit-warm.** De poort vroeg zelf 200 m rond elk punt van het shotpad gebouwen voor (277 voor de keuken van de opening) en
  wachtte tot die er stonden, ook voor een kamer waar je niet uit kijkt. Voorgeladen keuken: 3,6 tot 7,6 s zwart (tot de time-out van 8 s).
- **Shaders van de set.** Een kamerset of cast die nog nooit getekend was, gaf 14 tot 20 nieuwe programma's (1 tot 3 s zwart).
- **Een programma dat nooit klaar meldt** hield de poort tot de time-out vast.
- **Flits:** werd de wereld klaar terwijl de duik naar zwart nog liep, dan keerde de duik halverwege om (een knipper).

## Wat er veranderd is

- `cutsceneready.js` `gateCounts`: de geometrie telt alleen in de buurt (gebouwen en wegen binnen 150 m van het focus, de vooruit-warm binnen de
  nabije straal); een gebouwde kamerset telt alleen de kaart en de shaders (geen straat, verre laag of bevolking).
- `cutsceneready.js` `START`: mist bij de eerste meting de kaart zelf, dan begint de duik meteen uit het laatste beeld van het spel (240 ms);
  eenmaal zwart blijft het minstens de uitduik plus 120 ms zwart, daarna 260 ms terug. Nergens een duik van 0 ms.
- `cinematics.js`: een kamerset warmt geen gebouwen vooruit; programma's die langer dan 2,5 s niet linken tellen niet (`programwarm.js maxAgeMs`).
- `cutscenehost.js prepareScript` + `missionstory.js prepareStagedScene` + `missions.js prepareNextScene`: begint de stap die naar een scène
  leidt, dan bouwt het spel de set en de cast van die scène buiten beeld en linkt het hun shaders (`scene3d.js warmProgramsOf`). Het voorbeeld
  blijft tot de scène voorbij is (of 120 s).
- `scene3d.js`: onder het zwart van een cutscenepoort ook geen rust tussen zware wegen (zoals al achter een laadscherm).

## Uitslag

Electron, voorgeladen (ms; voor = vóór F4b, na = met F4b):

| scène | zwart voor | zwart na | stil na |
|---|---|---|---|
| Bourtange, kruitkelder (M20.3) | 2517 | 203 | 794 |
| Bourtange, ophaalbrug (M30.3) | 0 | 0 | 242 |
| Opening, keuken (kamerset) | 3643 | 0 | 502 |
| Wiebelwerk, kantoor (M18.intro) | 1548 | 0 | 279 |
| Straat (M01.intro) | 0 | 0 | 487 |
| Oma's keuken (M25.intro) | 190 | 0 | 293 |
| Treinrit | 0 | 0 | 244 |

Doel < 0,3 s zwart bij voorgeladen scènes: gehaald (hoogste 203 ms, de kruitkelder). "Stil" is de tijd tot de scèneklok loopt; daarin zit
ook de bouw van de set in het eerste beeld (tot ~350 ms) en de vaste wacht van de poort (150 ms plus vier rustige metingen). In die tijd staat
het laatste beeld van het spel of het eerste beeld van de scène, niet zwart (zie `na-story-opening-keuken-voor-a-100ms.jpg`).

Puur (meting-puur.md): voorgeladen blijft elke scène 160 ms stil zonder zwart; met een ring die verderop nog bouwt was dat 8 s stil en 7,5 s
zwart (oud) en is het nu 160 ms zonder zwart; de oude poort keerde bij een kamerset zonder voorbereide shaders een halve duik om (20 van 20
scènes met een set), de nieuwe niet.

## Open

- **Koude starts** (net gesprongen, de plek nooit gezien) blijven lang zwart: Bourtange 7,4 s (111 nieuwe programma's van een hele vesting),
  het kantoor 4,3 s. Dat is de echte laadtijd van een nieuwe plek onder zwart; in een missie loop of rijd je erheen en geldt de voorgeladen
  rij. Een koude sprong vlak voor een scène (snelreizen) kan sneller met een kortere `startMaxMs` of door shaders van de buurt te delen; niet gedaan.
- Een lange frame (tot 0,6 s bij een koude start) laat de CSS-duik in de meting als een sprong zien (`harde stap` 0,6 tot 0,94 koud); voorgeladen 0 tot 0,39.
- In de kruitkelder blijven twee nieuwe `MeshBasicMaterial`-programma's (niet van de set); daardoor 203 ms zwart.
- `stagesets.js fadeIntoSet` (de kamer van een missiestap, niet een cutscene) springt nog hard naar zwart en vervaagt dan; niet aangeraakt.
- De wachtpoort van een sprong binnen een scène (`cutscenewarm.js`, de opening) telt in de diepe check nog de hele ring; niet aangeraakt.
- Een prestatiemelding ("Instappen, deuren sluiten") stond in de kruitkelderscène in beeld (`na-M20.3-voor-b-loopt.jpg`): melding tijdens een cutscene, voor S6.

## Samen spelen

Alleen beeld, lokaal per speler; er gaat niets over het net. De voorbereiding (`prepareNextScene`) draait waar de missie draait (wie het spel
opende); een gast speelt de scène als kopie en wacht nooit zelf (`startReadyGate` annuleert zijn poort, zijn klok volgt de gastheer). Test:
`cutsceneready_test` en `cutzwart_test` (puur); geen Samen-spelen-run in Electron.
