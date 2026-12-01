# Softlock-vrij (01-12)

Eis van de eigenaar: geen enkele missie kan ooit softlocken. Dit document zegt wat dat betekent, welk vangnet erbij hoort, wat de test bewijst en wat nog niet gedekt is. Code: `game/js/softlock.js` (pure regels), `game/js/story.js` (softlockTick, storyRescue, forceFinish), `game/js/safety.js` (releaseAll, bringToGoal), `game/js/storyskip.js` (overslaan), test: `node scripts/softlock_net_test.mjs`.

## Invarianten

1. Elke verhaalstap (283 stappen: 30 missies, 253 activiteiten in 12 doeltypen) heeft een herstelplan dat op een terminale actie eindigt: overslaan aanbieden, of, voor de vier stappen zonder overslag (M00, h16-oudwoude, F6, E), gedwongen afronden.
2. Elk risico van elke stap heeft een genezer in het plan (`HEALS`), met de terminale actie als laatste redmiddel.
3. Een speler die niets doet komt zonder knop binnen 35 minuten uit elke fouttoestand (zonder vastzittende minigame binnen 16 minuten; de aanbieding om over te slaan komt na 4 minuten). De test loopt elke stap tegen elke fout en elk paar fouten.
4. De knop Esc, Spel, Overzicht, Vastgelopen werkt altijd, zonder wachttijd: ook in een voertuig, in een minigame, bijbaan, uitdaging, helikopterrun, padelwedstrijd, bij een open winkelmenu, een film of een lopend gesprek.
5. Het vangnet raakt nooit voortgang, geld of savegame; alleen de plek van de speler, wat hem vasthoudt en (alleen na overslaan of bij een gedwongen stap) de stapstand.

## De risicoklassen (inventaris)

| Klasse | Voorbeeld | Genezer |
|---|---|---|
| target-gone | doelplek in het water of een gebouw, geen eierbal meer te vinden | bring, rescue-goal, de eierbalstap is dan meteen af |
| wrong-state | in een boot, heli of trein, ander personage, in een gebouw | unblock, bring |
| one-shot | de opening of een afscheidsscène die niet start of eindigt | unblock, daarna gedwongen na 15 minuten |
| time-window | wachten op de nacht, winkel dicht | bring (naar huis of de winkel), de thuisscène zet de klok |
| cost | M03 kost 150 euro, een wapen of voertuig voor een missie | voorschot (bestaand), overslaan na 90 s |
| order | een eerder overgeslagen of verplaatste stap | bestaande migraties (storymigratie-tests), overslaan |
| minigame | vast in padel, heli, kermis, bijbaan | unblock (releaseAll), na 15 min stilstand automatisch |
| save-load | bewaren of laden midden in een stap | de stapteller begint bij laden opnieuw (`enter`/`begin`), zie hieronder |
| travel | doel ver weg of over water | bring |
| coop | gast valt weg of sluit later aan | zie Samen spelen |

Doeltypen per risico staan in `GOAL_RISKS`; de test faalt als een nieuw doeltype niet geclassificeerd is.

## Het vangnet

De stilstandsteller (`stepStall`) telt alleen als de speler niet beweegt (minder dan 12 m), het scherm niet bezet is (menu, film, minigame, missie, bijbaan, respawn, duif, winkel) en de stap gelijk blijft.

- 120 s stil: een melding die de knop noemt.
- 240 s stil, daarna elke 120 s: `decideAssist` kiest: eerst `unblock`; dan `bring` (speler op een vrije plek bij het doel, auto en fiets gaan mee, boot, heli en trein niet); bij het doel en nog stil: overslaan wordt verdiend en aangeboden (O, of het menu); een stap zonder overslag wacht en wordt na 900 s gedwongen afgerond als het rustig is.
- Een film, gesprek of telefoontje dat 180 s niet eindigt, of een minigame waarin de speler 15 minuten niet beweegt, wordt weggehaald (`releaseAll`). De film heeft bovendien zijn eigen limiet in `safety.js watchCinematic` (bestond al).
- De knop `Vastgelopen? Breng me bij het doel` doet hetzelfde als `bring`. Helpt dat niet, dan is overslaan na 60 s verdiend (`SKIP_RESCUED_S`).
- `Vastgelopen? Zet me vrij` (`unstuck`) ruimt nu eerst alles op (`releaseAll`), daarna zet hij je op straat.
- Een eis die niet gehaald wordt (wapen, fiets, auto, boot, nacht, of een kost zoals M03) wordt door het spel haalbaar gemaakt (`lend`): bij het doel en nog stil, dan leent het spel het ontbrekende of vult het geld aan, in plaats van alleen overslaan aan te bieden.
- Een lopende missie waarin de speler een kwartier niet beweegt (een fase die nooit eindigt) wordt gestopt (geen mislukking; opnieuw beginnen kan bij de startplek). "Missie stoppen" werkt daarnaast altijd, ook met een film erbovenop (live getest).
- De eierbalstappen zijn af zodra er geen eierbal meer te vinden is (een speler die ze al allemaal vond zat vast tot het overslaan).

## Wat er al was en hier wordt gebruikt

Overslaan (`storyskip.js`, na een mislukking, 90 s eis of 5 minuten), `failActiveMission` en het missievoertuig-vangnet (`missionvehicleguard.js`), de film- en respawn-wachters in `safety.js`, voorschotten in `story.js`, `reisaudit`, `missiongoals_audit` en `story_chain_test` voor de statische keten.

## Testdekking

`scripts/softlock_coop_test.mjs`: Samen spelen (gast met de knop, hostwissel, gast valt weg of sluit later aan, geen netwerk in het vangnet, geen savewijziging).

`scripts/softlock_net_test.mjs`: inventaris en plan per stap (283), de stilstandsteller (lopen, bezet, stapwissel, NaN, hapering, film en gesprek), de beslisregels, elke stap tegen 10 fouten en alle paren (55 toestanden), en bronchecks op de bedrading. De fouttoestanden zijn een model: de test bewijst dat de beslisregels elke fout oplossen, niet dat de wereld de actie correct uitvoert.

## Samen spelen

Het vangnet werkt op het eigen lichaam en het eigen verhaal van wie het doet (voortgang per speler, #429). Een gast kan zichzelf bij het doel zetten of een eigen stap overslaan; in de missie van de gastheer stapt hij eerst uit (bestaande regel). De wereld van de gastheer verandert niet. Valt een gast weg of sluit hij later aan, dan raakt dat zijn stapstand niet (savestructuur ongewijzigd). Niets van dit is hostrecht.

## Live in het echte spel (01-12)

Harnas: `scripts/qa/softlock_live.sh <wereld> <naam> '<opts>'` (stagen met een gebouwde wereld, slot, wegwerpprofiel, `tester_bugs.mjs --check=softlock`; paginascript `scripts/qa/tester_softlock.page.js`). Het script springt per stap met `__story.jump`, zet de speler 3 km weg, laat het echte `softlockTick` stilstand doorlopen (`__story.softlockSim`) en meet.

- Akte 1 volledig plus een steekproef uit elke andere akte en elk doeltype: 109 stappen (opening 1, reis 49, missie 8, bijbaan 23, herkenningspunten 11, thuis 4, padel 1, eierbal 2, dienst 5, winkel 2, kermis 1, afscheid 1, epiloog 1). 107 van 109 hielden stand: hint, in elk geval bij het doel gebracht (binnen 6 tot 16 m), overslaan aangeboden en echt overslaan (het verhaal ging door naar de volgende stap). De twee die niet slaagden zijn de stappen zonder overslag M00 en F6: de opening en de aankomstscene spelen in echte tijd en blokkeren de gedwongen afronding terwijl de simulatie sneller loopt; ze eindigen in het echte spel vanzelf. Het gedwongen afrondpad zelf is live gezien op de epiloog-stap (`softlockForce`).
- Gevonden bij het live testen: een doel dat in een gebouw ligt (alle herkenningspunten en veel reisdoelen) werd bij elke ingreep opnieuw "hersteld" en kwam nooit bij overslaan. 15 van 109 stappen bleven zo hangen. Opgelost: het herstel loopt een keer, daarna overslaan of gedwongen; nu ook in de pure test (`rescued`).
- Scenario's: een film die nooit eindigt wordt weggehaald; "Missie stoppen" werkt in een lopende missie, ook met een film erbovenop; een missie waarin je een kwartier stilstaat wordt gestopt met de melding; doodgaan midden in een stap laat de stap staan; "Breng me bij het doel" werkt 4 km weg en met geld op 0 (6 m van het doel); "Zet me vrij" haalt een lopende minigame weg; bewaren en laden midden in een bijbaanstap houdt dezelfde stap en het vangnet brengt de speler (6 m) bij het doel; de eis "nacht" bij M06 wordt overdag door het spel geleend (geen overslag).

## Volledige livesweep (01-12, tweede ronde)

`scripts/qa/softlock_sweep.sh` loopt alle 283 stappen in batches van 50 (een slot tegelijk, gedeelde gebouwde wereld) en daarna de scenario's; `scripts/qa/softlock_samenvatting.mjs` voegt de batches samen.

| | Aantal | Welke |
|---|---|---|
| live ok in de sweep | 281 | alle behalve E en F6 |
| live ok in een aparte run (noSkip in echte tijd) | M00, F6, E, h16-oudwoude | de scene eindigt echt (watchdog haalt de film weg of de stap rondt zichzelf af); E bereikt via het afscheid |
| alleen model | 0 | |
| open | 4 | M26, F3, F4, M27: slaagden in de sweep, maar faalden in een herhaling van batch 262 tot 283 (de stilstandsteller telde niet op); oorzaak niet uitgezocht, de diagnoserun werd stopgezet |

Scenario's in de sweep: film-hangt, missie-stoppen, missie-fase-vast, doodgaan, knop-bring, zet-me-vrij, bewaar-laad, m03-kost (geld 175 na de voorschot), savegame-vol (volledige saveGame en loadLatestSave: dezelfde stap, geld terug, vangnet werkt daarna), beeld-knop (de knop in het menu echt aangeklikt: van 2994 m naar 6 m), geldtekort-eis ok. Eisen lenen (wapen, fiets, racecar, incognito, boot, nacht) ok in een herhaling; de eis car wordt door geen missie gevraagd en is uit de test gehaald. De eis boot is live geleend.

Beeld: het menu toont onder Overzicht "Vastgelopen? Naar huis, Zet me vrij, Breng me bij het doel". De hint-melding stond in de screenshot niet in beeld (een andere melding bezette de wachtrij); ze is daarna als tip met eigen sleutel verstuurd en niet opnieuw bekeken.

Harnasles: een speler 3 km weg in de leegte zetten laat hem vallen en safety.js zet hem terug; de simulatie moet synchroon met het wegzetten lopen (zo staat het nu in tester_softlock.page.js).

## Niet gedekt (eerlijk)

- Niet live gezien: de gedwongen afronding van de opening (M00) en F6 in echte tijd, elke stap buiten de steekproef (174 van 283 stappen zijn alleen door het model en de bronchecks gedekt), de eis boat (de eisen nacht en bike zijn live geleend), bewaren via de volledige savegame (alleen de verhaalstand), en alle Samen-spelen-gedrag (alleen puur getest).
- Een missie die zelf in een fase vastzit wordt na een kwartier zonder beweging gestopt (live gezien); een missie waarin de speler wel beweegt maar niets vordert wordt alleen opgevangen door Missie stoppen en de bestaande overslag na 5 minuten.
- Een geldtekort bij een missie-eis wordt door het spel geleend (live gezien voor de nacht-eis); het bedrag van een kost zonder voorschot (M03) is alleen in de code, niet live gezien.
- Een stap met een doelplek die niet in de kaart ligt wordt alleen door `bring` naar de dichtstbijzijnde vrije plek bij de gids opgelost; de gids zelf wordt niet verplaatst.
- Statische audits van doelplekken tegen de echte kaart blijven bij `missiongoals_audit` en `reisaudit_test` (vereisen een gebouwde wereld).
