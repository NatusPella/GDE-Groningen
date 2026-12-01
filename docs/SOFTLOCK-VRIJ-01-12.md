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

## Niet gedekt (eerlijk)

- Niet in het echte spel gezien: geen Electron-run en geen beeld; de acties `bring`, `releaseAll` en `forceFinish` zijn alleen met `node --check`, de pure test en brontests gecontroleerd. Nog niet bekeken.
- Geen spelbot-run met opzettelijk verwijderde doelen en geen Samen-spelen-test van de nieuwe knop.
- Een missie die zelf in een toestand vastzit (een fase die nooit eindigt) wordt alleen opgevangen door Missie stoppen, de bestaande overslag na 5 minuten en de missiewachters; het stilstandvangnet telt niet mee tijdens een actieve missie.
- Het geldtekort bij een missie-eis (wapen, auto, boot) heeft geen automatische schenking; de weg is overslaan na 90 s (half loon).
- Een stap met een doelplek die niet in de kaart ligt wordt alleen door `bring` naar de dichtstbijzijnde vrije plek bij de gids opgelost; de gids zelf wordt niet verplaatst.
- Statische audits van doelplekken tegen de echte kaart blijven bij `missiongoals_audit` en `reisaudit_test` (vereisen een gebouwde wereld).
