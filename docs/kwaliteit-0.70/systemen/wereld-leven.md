# Systeemaudit 0.70: wereld en leven (09-12)

Onderdeel van #1460 (kwaliteitsronde 0.70, feature freeze). Pakket: dag en nacht, weer, kalender, slapen, levende stad
(voetgangers, dagritme, simlagen), verkeer dat reageert, straatgebeurtenissen, open-wereldevents, leven per streek,
straatpraat, groeten en toeteren, interieurs, horeca en terrassen, dieren, schaapontvoering, vrijgezellen, reclametaxi,
scheepswerf, achtergrondverkeer (schepen, treinen, vliegtuigen) en wegafsluitingen. Ik keek als game designer: werkt het
als spel, en voelt de stad levend?

**Hoe gemeten.** Code gelezen, 37 unittests van het pakket gedraaid (allemaal groen), `levendestad_wereld_test` op de
echte tegels (wereld van een stage van 09-12, via een koppeling in de worktree) en een eigen meting
(`.scr/ped_probe.mjs`, niet gecommit): voetgangers rond de speler in het centrum, elke seconde bemonsterd. **Niets in
Electron bekeken:** alle drie de slots waren de hele sessie bezet. Alles hieronder is dus "nog niet bekeken (alleen
code/test)", ook mijn fix.

## Waarom de stad leeg voelt (de vraag van de personages-scorekaart)

De bovenlijflagen bellen, drinken, eten, praten en tas bestaan (`animstate.js` UPPER_ACTIONS, met de poses in
`modularpeople.js` applyUpperAction) en mogen op lopen. Maar **geen enkele voetganger vroeg ze aan.** Alleen zwaaien,
richten en dragen werden aangevraagd. Bellen en praten kwamen er alleen als houding (`setPedPose`), en die houding
krijgt een wandelaar alleen **bij aankomst** op zijn bestemming (`pedroutes.js` arrive -> `dailyrhythm.js` arrivalPlan).
Een houding zet hem bovendien stil (`models3d_people.js` modularPosed: snelheid 0).

Aankomsten zie je bijna nooit: een bestemming ligt 150 tot 600 m verderop (`pedroutes.js` DEST_MIN/DEST_MAX).
Gemeten in het centrum (Grote Markt, zaterdag):

| moment | mensen binnen 70 m | met een houding | lopend | resterende route (mediaan) | aankomsten in de meting | praatjes |
|---|---|---|---|---|---|---|
| 08.30, 200 s | 12 | 0% (2x boos) | 99% | 306 m | 1 | 0 |
| 13.30, 300 s | 11 | 0% | 99% | 307 m | 5 | 1 |
| 23.00, 150 s | 18 | 0% | 57% | 329 m | 0 | 0 |

`levendestad_wereld_test` bevestigt het: in 150 s per dagdeel 0 tot 1 aankomst, 0 praatjes en 0 op een bank.
Om 23.00 stond de helft van de mensen in een uitgaansgroepje (`spawnNightGroup`), zonder gebaar of glas.
Wie samen loopt (30 tot 43%, `COMPANION_CHANCE` plus de volger) praat onderweg niet.

**Gefixt in deze branch (2 commits, zie onder):** `walkingUpper` in `dailyrhythm.js` (puur, getest) kiest per
wandelaar en per venster van 30 s een bovenlijfactie uit zijn zaad. Alleen: ca. 30% belt, drinkt of eet. Een volger
praat vaak (gebaren). Een staand groepje praat en drinkt. `scene3d.js` vraagt de actie aan als lease, alleen dichtbij
(LOD 0, waar de laag ook getekend wordt). Dat kost per mens één aanroep zonder allocatie.

Wat nog ontbreekt om het "af" te laten voelen staat bij Levende stad hieronder: stilstaan onderweg, kortere routes,
groepjes overdag en meer drukte.

## Scorekaart

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen (S). Ambient systemen hebben geen eigen doel of
beloning; daar telt of ze de wereld geloofwaardig maken.

| systeem | doel | lus | feedback | beloning | samenhang | S | oordeel |
|---|---|---|---|---|---|---|---|
| Dag en nacht (`daynight.js`, `sunrules.js`) | 4 | 4 | 4 | - | 5 | 5 | AF |
| Weer (`weatherstate.js`, `weerdag.js`, `summerday.js`) | 4 | 4 | 4 | - | 4 | 5 | AF |
| Kalender en zomerdagen (`calendar.js`) | 4 | 4 | 4 | 3 | 4 | 4 | AF |
| Slapen en tijd overslaan (`home.js`, `safehuizen.js`) | 4 | 3 | 4 | 4 | 4 | 4 | POLISH |
| Levende stad: voetgangers en dagritme (`pedestrians.js`, `pedroutes.js`, `dailyrhythm.js`, `simlagen.js`) | 3 | 2 | 2 | - | 3 | 3 | HALF |
| Verkeer dat reageert (`trafficreact.js`, `hornreact.js`) | 4 | 4 | 4 | - | 4 | 4 | AF |
| Groeten en toeteren (`pedgreet.js`, `pedhorn.js`) | 4 | 4 | 4 | - | 4 | 4 | AF |
| Straatgebeurtenissen (`streetevents.js`, `streeteventlive.js`) | 2 | 3 | 3 | 1 | 2 | 4 | POLISH |
| Open-wereldevents (`worldevents.js`, `eventrules.js`) | 3 | 4 | 3 | 1 | 3 | 3 | POLISH |
| Leven per streek (`regioleven.js`, `regiolevenrt.js`, `stadsleven.js`) | 3 | 3 | 3 | 3 | 4 | 3 | POLISH |
| Straatpraat en gebabbel (`straatpraat.js`, `gebabbel.js`) | 3 | 3 | 3 | - | 3 | 3 | POLISH |
| Interieurs (`interiors.js`, `interioractivity.js`, `interiorscene.js`) | 3 | 3 | 3 | 2 | 3 | 4 | POLISH |
| Horeca en terrassen (`horeca.js`, `terraceseats.js`) | 3 | 2 | 3 | 2 | 3 | 3 | POLISH |
| Dieren en aaien (`wildlife.js`, `aaien.js`) | 3 | 4 | 4 | 3 | 3 | 2 | POLISH |
| Schaapontvoering (`schaapontvoering*.js`) | 3 | 4 | 4 | 1 | 2 | 3 | AF |
| Vrijgezellen (`vrijgezellen.js`) | 3 | 4 | 4 | - | 3 | 4 | AF |
| Reclametaxi (`reklametaxi.js`) | 3 | 4 | 4 | - | 3 | 3 | AF |
| Scheepswerf (`werf.js`, `werflive.js`) | 3 | 4 | 4 | 1 | 3 | 3 | POLISH |
| Achtergrondverkeer: treinen, vliegtuigen, schepen (`ambienttrains.js`, `ambientaircraft.js`, `zeeschepen.js`, `manageBoatPopulation`) | 4 | 4 | 4 | - | 4 | 5 | AF |
| Wegafsluitingen (`roadclosures.js`) | 4 | 4 | 4 | - | 4 | 5 | AF |

Telling: **AF 10, POLISH 9, HALF 1, KAPOT 0.**

Toelichting bij Samen spelen: dag, nacht, weer en kalender volgen de klok van de groep (`coopweer.js`,
`speelklok.js`); slapen is een groepskeuze (J/N, `coopgroep.js`). Treinen en vliegtuigen zijn deterministisch, zonder
netwerk. Straatgebeurtenissen, vrijgezellen en de werf zijn van de wereld; een gast ziet ze via de snapshot. Aaien
doet een gast niet ("hij draait geen dierenwereld", `aaien.js`); dat is een gat, geen terechte N. Mijn bovenlijffix
rekent ook bij een gast lokaal uit het zaad. Bij een gast is het venster van 30 s niet hetzelfde, dus de keuze kan
verschillen. Dat is sfeer zonder voortgang en mag; nog niet met een tweede client gezien.

## Taken per systeem

### Levende stad (HALF)

1. **Onderweg stilstaan** (M, #1314): korte stops halverwege de route: telefoon pakken, etalage kijken, naar elkaar
   draaien en praten. Gebruik de bestaande `nav.idleUntil` en `arrivalPlan` op een tussenpunt van de route
   (`pedroutes.js` walkRoute), met een kans per 60 tot 90 s. Nu staat 99% van de mensen nooit stil.
2. **Bestemmingen dichterbij** (S/M, #1314): een deel van de wandelaars (30%) een bestemming op 40 tot 150 m geven
   (`pedroutes.js` DEST_MIN = 150). Dan zie je ook aankomsten: naar binnen, op het terras, de fiets op slot. Meet
   het met `levendestad_wereld_test` (nu 0 tot 1 aankomst per 150 s) en `updatePedestrians` ms/beeld.
3. **Groepjes overdag** (M, nieuw issue of #1314): een dagversie van `spawnNightGroup` voor pleinen, het station, de
   bibliotheek en scholen (2 tot 4 mensen met een anker, praten en drinken). Nu ontstaan staande groepjes alleen
   's nachts bij een uitgaanskern of bij een evenement.
4. **Drukte op pleinen** (M, scorekaart personages punt 1): 11 tot 12 mensen binnen 70 m op de Grote Markt om 13.30.
   `simlagen.js` DICHTHEID centrum (600/km²) geeft samen met het plafond `PLAFOND_VOL` ca. 42 in de hele kring van 150 m.
   Ophogen alleen met een exclusieve fps-meting.
5. **Bovenlijflagen in beeld controleren** (S): mijn fix is niet in Electron gezien. Te bekijken: de telefoon bij het
   oor bij het lopen, het glas bij een groepje, of niemand flikkert op de grens van LOD 0, en de kosten van de arm-IK
   bij 20 mensen dichtbij.
6. **De tas** (S): `Pedestrian.hasBag` (30%) wordt gezet en als `V_TAS` naar de gast gestuurd, maar nergens getekend.
   De bovenlijflaag `bag` bestaat. Koppel hem of haal de vlag weg.

### Straatgebeurtenissen (POLISH)

- Kijken zonder meedoen: geen enkele scène heeft een prompt of beloning (`streetevents.js`: "Geen beloning en geen
  voortgang"). Geef twee of drie scènes een kleine handeling: de toeristen de weg wijzen, de hond terugbrengen, de
  fietser met de lekke band helpen. Een fooi of een stempel (M, nieuw issue).
- Zeldzaam: gemiddeld bijna 5 minuten wachten, één scène tegelijk (`EVENT.chance` 0.07 per 20 s). Na punt 1 en 3
  hierboven opnieuw beoordelen (S).
- Parkeerruzie en lekke band vinden in Node geen plek (zonder cityprops). In het spel nog niet bekeken (S).

### Open-wereldevents, werf, schaapontvoering (POLISH)

- Alleen tekst, geen beloning of prestatie voor wie erbij is (de tewaterlating, het vuurwerk van Gronings Ontzet, de
  schotel). Een prestatie "erbij geweest" per zeldzaam event maakt ze tot iets om naartoe te gaan (S, `achievements.js`).
- De werf: vind je de tewaterlating als speler? Alleen via de agenda. Een kaartmarker of een Te doen-regel op de dag
  zelf (S).

### Leven per streek, straatpraat (POLISH)

- Straatpraat: een tekstbel boven twee wandelaars die dicht bij elkaar lopen. Met de praat-bovenlijflaag uit de fix
  past het gebaar er nu bij; zorg dat het gekozen paar de laag 'talk' krijgt zolang de bel staat (S, `straatpraat.js`
  plus `scene3d.js`).
- `stadsleven.js` draait alleen via `ommelandfun.js`; dat is goed, maar het leven in de profieldorpen heb ik niet gezien.

### Interieurs, horeca en terrassen (POLISH)

- `interiorscene.js` (ankerpunten en camera voor een scène binnen) wordt door niets geïmporteerd. Of een missie gaat
  hem gebruiken, of hij hoort bij de doc van #1150 als "klaar voor gebruik" (S).
- Terrasstoelen vullen alleen bij een aankomst bij horeca (gemeten: 0 terraszitters in 5 minuten). De vaste
  terrasfiguren van `cityprops.js` dekken het beeld, maar het dagritme van `terraceShare` werkt pas na punt 2 (S).

### Slapen (POLISH)

- Om 14.00 naar bed gaan geeft "Middagdutje tot de volgende ochtend": je verliest de rest van de dag. "Slaap tot de
  avond" bestaat alleen bij sommige meubels (`useFurniture`). Een keuze op het bed zelf, ochtend of avond (S, `home.js`
  sleepNu).

### Dieren en aaien (POLISH)

- Een gast kan niet aaien (geen dierenwereld). Aaien is lokaal en zonder gevolg voor de wereld: laat de gast het lokaal
  doen op de dieren die hij uit de snapshot ziet, met de beloning in zijn eigen spel (M).

## Gefixt in deze branch

- `e525f4615` Wandelaars bellen, drinken, eten of praten ook onderweg (bovenlijflaag), niet alleen bij aankomst.
- `27501694f` Staande groepjes (uitgaan, evenement) praten en drinken.

Test: `scripts/dailyrhythm_test.mjs` (verdeling per rol, geen flikkeren, onzin in geeft geen fout), `node --check` op
`scene3d.js` en `dailyrhythm.js`. Alle 37 pakkettests groen, `levendestad_wereld_test` 34/34.

## Nog niet bekeken

Alles in het echte spel (geen Electron-slot vrij): de fix, de straatgebeurtenissen, de werf, de schaapontvoering, de
reclametaxi, het weer en de nacht in beeld, interieurs en dieren. Samen spelen niet met een tweede client.
