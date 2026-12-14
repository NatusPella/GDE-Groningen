# Audit toestandsmachines 13-12: wat is gerepareerd

Pakket 30 (branch `golf3-p30`). De audit gaf 40 bevindingen; elke bevinding is in de code nagelezen. Hieronder per nummer:
de bevinding, de fix en de test. Niets hiervan is in beeld (Electron) bekeken: alle controles zijn pure tests, gedragstests
met een nepwereld en bedradingsregels.

## De gedeelde laag

| Module | Wat | Test |
| --- | --- | --- |
| `game/js/statemachine.js` | Tabel-gedreven machine. Elke toestand heeft een uitweg: `maxS` met `onTimeout`, of `waitsForPlayer`. `validateMachine` keurt onbekende toestanden, dubbele regels, onbereikbare toestanden en toestanden zonder pad terug naar rust af. `track: true` zet de machine in `trackedMachines()` voor de checker. | `scripts/statemachine_test.mjs` |
| `game/js/lifecycle.js` | `onReset('load' \| 'respawn' \| 'sessionEnd' \| 'stuck', naam, fn)` en `runReset(soort, world)`. `applySaveRaw`, `respawnPlayer`, `endCoop` en `releaseAll` roepen het aan; een fout in één module houdt de rest niet tegen. | `scripts/statemachine_test.mjs`, `scripts/statemachine_wiring_test.mjs` |
| `game/js/holds.js` | Benoemde houders voor `world.coopHold` (`setCoopHold(world, bron, aan)`), `modalOpen` (wat als menu telt) en `pauseHolders` (wie de wereld stilhoudt). | `scripts/statemachine_test.mjs` |
| `game/js/camerahouder.js` (van P28) | Uitgerold over 26 modules (53 plekken): minigames en ritten zetten de camera met `claimCamera(w, bron, stand)` en laten los met `releaseCamera(w, bron)`. Modules die alleen een camera beëindigen laten los zonder bron. Rechtstreeks schrijven mogen alleen de beheerders (cinematics, safety, savegame, missions, startscherm, menu-achtergrond, Beppe binnen, trailer). | regel in `scripts/statemachine_wiring_test.mjs`, `scripts/camerahouder_test.mjs` |
| `game/js/invariants.js` en `invariantslive.js` | 15 regels over onmogelijke toestanden; in dev-modus per beeld gecontroleerd, een waarschuwing per regel per seconde. Zie `docs/INVARIANTEN-FUZZ-13-12.md`. | `scripts/statemachine_test.mjs` |

De eerste machine op `statemachine.js` is de beroving (`muggings.js`: rust, approach, chase).

## Per bevinding

| Nr | Bevinding | Fix | Test |
| --- | --- | --- | --- |
| 1 | Geld dupliceren door te laden tijdens een beroving | `muggings.js` meldt `resetMuggings` aan voor een lading: dief weg, geen geld onderweg. De jacht is een machine met een limiet. | `state_reset_behavior_test` (faalt zonder `runReset('load')`) |
| 2 | Mislukte lading bij het opstarten start een nieuw spel op de plek van je save | `savegame.js loadBootSave`: bij een mislukte lading staat bewaren uit, met een melding; de save blijft heel. Een nieuw spel op een eigen plek heft dat op. `startscreen.js` is niet aangeraakt. | `state_reset_behavior_test`, `laadterugval_test`, `savegame_test` |
| 3 | Stemming blijft hangen als de laatste gast vertrekt | `coopnet.js`: de host tikt een lopende stemming ook zonder gasten. | `coop/kickstem_test` (faalt zonder de fix voor een gewone stemming; voor de kickstemming is de test een regressietest, die hing in de test niet) |
| 4 | Host weggestemd: wie niet stemde valt uit de sessie | Een gast die laadt of in een scène zit onthoudt de stemming en krijgt de uitslag, dus ook de overname. | `coop/kickstem_test` |
| 5 | Afgekapte overgangsscène blijft "bezig" | `storytalk.js stopTalk` roept `onDone({ aborted: true })` aan; `storybridgerun.js` en `boerstoryrun.js` laten "bezig" los zonder de scène als gezien te boeken. | `state_reset_behavior_test`, `talkhold_test`, wiring |
| 6 | Voortgang van dienst- en bijbaanstappen weg bij laden | `storybase.js`: de verhaalsave krijgt een optioneel veld `bases` (afstand sinds het begin van de stap, fase, rang). Formaat blijft `v: 2`; een save zonder het veld laadt als altijd. | `storybase_test`, `storysave_test` |
| 7 | Fotomodus pauzeert maar één beeld | De fotomodus is een benoemde houder (`setLoadHold`), stopt bij laden, respawn en Vastgelopen, en zet zijn camera vóór het tekenen. | `fotomodus_test`, wiring |
| 8 | Overdrachtsmachines staan stil als de sessie wegvalt | `coophostwisselnet.js zonderSessie`: zonder sessie breekt een lopend aanbod af; de pauze van een aanbod heeft een eindtijd. | `coop/hostwissel_test` (faalt zonder de fix) |
| 9 | `world.coopWissel` gelezen als "overdracht bezig" | `coophostwissel.js wisselBezig(w)`; `main.js`, `coopsolo.js` en `sessionboot.js` vragen dat. | `coop/hostwissel_test`, `sessionboot_test`, wiring |
| 10 | Wachtscherm telt niet als menu | `main.js menuOpen` loopt via `modalOpen`: de muis komt vrij en Escape opent geen pauzemenu erbovenop. | `statemachine_test`, wiring |
| 11 | Te water rijden met weinig gezondheid: dood zonder dood | `vehicle.js`: na de klap vraagt gezondheid 0 een respawn aan. | wiring |
| 13 | Zeven minigames stoppen niet als je neergaat | `activities.js updateActivityGame` stopt de lopende activiteit bij `pendingRespawn`. | wiring |
| 14 | Laden tijdens een ballonvaart | `balloonride.js` meldt zich aan voor een lading. | `state_reset_behavior_test`, `balloonride_test` |
| 15 | Laden in een keuze- of timingstap | `setMissionProgress` sluit gesprek, keuze en timingbalk; `storytalk.js` stopt bij elke lading. | `state_reset_behavior_test`, wiring |
| 18 | Dood of opgepakt neemt de besturing niet af | `main.js`: tijdens `pendingRespawn` krijgt `player.update` geen invoer. | wiring |
| 21 | Radiowiel blijft open onder menu of kaart | `main.js` sluit een open wiel zodra een scherm eroverheen opent (`holds.js radialMoetDicht`). | `statemachine_test`, wiring |
| 24 | Bellende getuige blijft in `call` | `pedestrians.js`: een vervallen melding zet de getuige terug op `wander`; de toestand heeft zelf een limiet. | wiring |
| 28 | Kaart "Wachten op X" na het einde van de sessie | `endCoop` wist `coopWachtOp`, `coopGastVraag`, `coopStemSoort`, `coopStemDoel` en roept `runReset('sessionEnd')` aan. | `coop/kickstem_test` |
| 34 | Duikstand overleeft laden en Vastgelopen | `savegame.js placeAt` en `safety.js resetWalker` verlaten het water via `leaveWater()`. | `state_reset_behavior_test`, wiring |
| 35 | BINNENIN-camera zet eerste persoon blijvend aan | `cinematics.js`: de filmcamera gaat uit bij laden, respawn en Vastgelopen. | wiring |
| 37 | Gedeelde velden met meerdere eigenaren | Deels: `coopHold` en `cameraOverride` hebben houders. `uiPaused` en `inVehicle`/`driver`: zie #1606. | `statemachine_test`, wiring |
| 38 | Wolf bijt door in een stilstaande auto | `provinceanimals.js`: in een voertuig valt de aanval terug naar loeren. | `provinciedieren_test` |
| 39 | Sessietoestand die een lading overleeft | Deels: de geluidsdetectoren beginnen opnieuw na een lading, `missionSaveIn` wordt gewist. Spraak, banter, radio: zie #1604. | wiring |

## Niet gerepareerd

| Nr | Issue |
| --- | --- |
| 16, 17, 26, 27, 29 | #1603 (Samen spelen) |
| 12, 19 | #1604: bewuste keuzes, zie "Bewust gedrag" hieronder |
| 20, 39 (rest) | #1604: gedaan in golf14 (bindSlot, reset bij laden) |
| 23, 25, 33, 36 | #1605 (wereld en figuren) |
| 22, 30, 31, 32, 37 (rest), 40 | #1606 (invoer, UI en audio) |

## Bewust gedrag (besluit 0.72, #1604)

| Nr | Gedrag | Waarom | Test |
| --- | --- | --- | --- |
| 12 | Het loopbaanprofiel staat per speler buiten de save; `getStorySave` leidt er stappen uit af (#431). | Een speler begint een loopbaan zelf; de voortgang is van de speler en niet van een opslagplek (#429). | `loopbaan_test`, `guestsave_behavior_test` |
| 19 | Gezocht wordt nooit bewaard: elke lading begint rustig. | Ontwerp "niet te snel politie": een lading mag geen vlucht herstarten of een aanhouding laten wachten. | `gezocht_laden_test` |

## Samen spelen

De nieuwe modules zijn puur en per speler: iedereen draait zijn eigen machines, houders en invarianten in zijn eigen spel. Er komt
geen netwerkbericht bij en geen hostrecht. De stemming, de overdracht en het sessie-einde ruimen voor host en gast op dezelfde
manier op. Het veld `bases` in de verhaalsave is voortgang per speler.

## Bekend en niet van dit pakket

Na het mergen van `golf3-p28` falen drie tests die ook op `golf3-p28` zelf falen: `coop/hostwissel_test` (overdracht klaar:
client,host,eigen), `binnenwanden_test` (zoekt de aanroep van `activityCamera` zonder de frameGuard-omhulling) en `realsets_test`
(M25.outro).
