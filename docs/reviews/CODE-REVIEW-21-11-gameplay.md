# Code review 21-11: gameplay en UX (v0.64.0 tot origin/main 828ec9f57)

Aspect: missies (akte 1 tot 6), bereikbaarheid, falen en herstarten, balans, QTE, penaltyserie, binnensets, bijbanen, reizen, eerste-persoonshanden, camera, grens.
Basis: `git diff v0.64.0..origin/main` (399 commits, 984 bestanden). Gelezen: AGENTS.md, fatbikedodge.js, missionlanes.js, qte.js, stagetiming.js, heist.js (diff), penalty.js en penaltyrules.js, akte34_beats.js, bijbaanbeats.js, sidejobs.js (diff), binnenset.js, stagesets.js (diff), missions.js (diff, retry, set, duif en holdpaden), containerplan.js, missionplace.js, pigeonguide.js en logic, helirun.js (diff), worldedge.js en edgescene.js (diff), firstpersonhands.js en cameranear.js (diff), airguide.js, gpuherstel.js, ovopties.js en reiskaart.js (diff), pausemenu.js (retry), loopbaan Duizendpoot (diff).
Gedraaid: `node scripts/` akte34_beats_test, fatbikedodge_test, penalty_test, qte_story_test, pigeonguide_test, binnenmissies_test: alle groen. Kleine node-controles op qte.js en fatbikedodge.js (zie bevindingen). Geen Electron, geen wereldbouw, niets in beeld gezien.

Status per bevinding: BEVESTIGD = in de code (en waar mogelijk met een node-controle) aangetoond; PLAUSIBEL = het mechanisme klopt in de code, maar het faalpad is niet gedraaid of hangt van wereldgegevens af.

## Samenvatting

| Ernst | Aantal |
|---|---|
| Blokkerend | 0 |
| Belangrijk | 5 |
| Nit | 6 |

Geen blokkerende fout gevonden. De nieuwe missielagen (akte34_beats, bijbaanbeats, fatbikedodge, penaltyserie, pigeonguide) zijn afgeschermd met try/catch en puur getest. De zwakke plekken zijn de randen: herstart vanuit Overzicht, de verschoven binnenkamer en Samen spelen bij de nieuwe lagen.

## Bevindingen

| # | Ernst | Status | Plek | Kort |
|---|---|---|---|---|
| 1 | Belangrijk | BEVESTIGD | missions.js:1779, missioncheckpoint.js:82, CHANGELOG.md:98 | "Opnieuw beginnen" in Overzicht verdwijnt na dezelfde 40 s als de Enter-hint |
| 2 | Belangrijk | PLAUSIBEL | stagesets.js:90, missions.js:3265, binnenset.js findSetSpot | Een verschoven kamer kan buiten de straal van de hold-stap vallen: de klok loopt niet |
| 3 | Belangrijk | PLAUSIBEL | missions.js:1783 tegenover 1812 | De Overzicht-herstart slaat de bewakers van de Enter-route over |
| 4 | Belangrijk | PLAUSIBEL | missionlanes.js:255 | M08 in Samen spelen: een gast die omvalt wordt niet teruggezet |
| 5 | Belangrijk | PLAUSIBEL (vraag) | cameranear.js:11 en 35 | Near 0,08 m in eerste persoon met een verre far-plane: dieptemarge klein |
| 6 | Nit | BEVESTIGD | qte.js:29 | Makkelijk laat een ronde weg maar verlaagt goodAt niet: de goede tag wordt strenger |
| 7 | Nit | BEVESTIGD | sidejobs.js:512 | Klantpraatje en reeksmelding van de baan van een gast komen op het scherm van de host |
| 8 | Nit | PLAUSIBEL | heist.js:1078, 1114, 1293 en 870 | De QTE-stand geldt niet voor de kluis van een gast (Samen spelen) |
| 9 | Nit | BEVESTIGD | binnenset.js binnenHerstel, missions.js:2434 | `binnenHerstel` en `chain.binnen` zijn dode code; de beloofde herstelactie bestaat niet |
| 10 | Nit | BEVESTIGD | missions.js:3672 en 3677 | Duif: teller deelt door alle doelen, de eindcheck door alleen de opgeloste; nul doelen is meteen klaar |
| 11 | Nit | PLAUSIBEL (vraag) | missionplace.js nearestClearSpot, containerplan.js shiftM13Plan | Zoektocht bij missiestart kan een haperend frame geven als het plan niet past |

### 1. Opnieuw beginnen in Overzicht verloopt na 40 seconden (belangrijk, BEVESTIGD)

- Plek: `game/js/missions.js:1779` (`retryBeschikbaar`), `:1807` (updateRetry), `game/js/missioncheckpoint.js:82-86`, `CHANGELOG.md:98`.
- Wat: #985 punt 16 moest oplossen dat de Enter-hint na 40 s weg is en alleen de startmarker overbleef. `retryBeschikbaar()` roept dezelfde `retryOfferLive(st.retry, tijd)` aan, en `updateRetry` zet `chainState().retry = null` zodra het aanbod (`RETRY_OFFER_S = 40`) verloopt. Overzicht toont de rij dus alleen binnen dezelfde 40 s. De wereldklok staat stil in het pauzemenu, dus de 40 s loopt alleen tijdens het spelen.
- Faalscenario: missie mislukt, speler loopt 50 s rond, opent Overzicht: geen "Opnieuw beginnen", alleen de startmarker. De changelog belooft het tegendeel ("het aanbod met Enter verloopt na 40 seconden, maar bij Overzicht staat nu een rij Mislukt met Opnieuw beginnen").
- Controle: `RETRY_OFFER_S` en `retryOfferLive` zijn niet gewijzigd sinds v0.64.0 (`git diff` van missioncheckpoint.js is leeg).
- Oplossing: laat het Overzicht-aanbod niet verlopen zolang `phase === 'idle'` en `missionIndex === index` (aparte vlag naast de 40 s van de hint), of corrigeer de changelogregel.

### 2. Verschoven binnenkamer kan de hold-klok stilzetten (belangrijk, PLAUSIBEL)

- Plek: `game/js/stagesets.js:90-96` (nieuw: `findSetSpot` verschuift de kamer tot 48 m), `game/js/missions.js:3265-3267` (de speler wordt elk beeld op `S.set.hold` gezet), `:3329` (`doelStand` meet tegen `S.target` met `st.radius`).
- Wat: past een kamer niet op de speler (gebouw in de voetafdruk; de woonkamer is niet `gebouwOk`), dan komt hij op ring 6, 12, 20, 32 of 48 m en wordt de speler daarheen gezet. De hold-stap meet de afstand van de speler tot het oorspronkelijke doel, niet tot de kamer.
- Faalscenario: M27 Inpakken heeft drie hold-stappen met radius 16 en een doel in het huis in Loppersum. Staat de woonkamer op ring 12 of verder terwijl de speler al een paar meter van het doel begon, dan is `doelStand` altijd `buiten`: `S.hold` zakt met `dt*0.5` en de stap blijft eeuwig staan. De speler zit vast op de hold-plek; alleen Missie stoppen helpt. Niet gedraaid: of de woonkamer in Loppersum werkelijk ver verschuift hangt van de tegels af.
- Dekking: `binnenset_test` toetst `findSetSpot` abstract en `binnenmissies_test` de bereikbaarheid van de defs; geen van beide combineert verschuiving met straal.
- Oplossing: na een verschuiving `S.target` en `S.place` meeverplaatsen, of in `case 'hold'` de afstand tot `S.set.hold` meten zolang `S.set` bestaat. Voeg een testcase toe met een verschuiving groter dan de straal.

### 3. Overzicht-herstart slaat de bewakers van Enter over (belangrijk, PLAUSIBEL)

- Plek: `game/js/missions.js:1783-1789` (`herstartMissie`) tegenover `:1812` (Enter-route).
- Wat: Enter wacht tot er geen cutscene, respawn, bijbaan, challenge, padel of activityGame loopt. `herstartMissie` controleert alleen `phase === 'idle'` en zet `fade`; `updateRetry` voert de fade-tak daarna zonder die controles uit en roept `placeParty` aan.
- Faalscenario: missie mislukt, speler start binnen 40 s een bijbaan (taxi) of penaltyserie, opent Overzicht en kiest "Opnieuw beginnen": groep en voertuig gaan midden in de activiteit naar de missiestart; de bijbaan houdt zijn eigen staat en voertuig.
- Oplossing: dezelfde voorwaarde (`isCinematicActive`, `pendingRespawn`, `sideJob.active`, `playerBusy`) in `herstartMissie`, en de knop met een reden uitgrijzen.

### 4. M08 in Samen spelen: de gast wordt niet teruggezet (belangrijk, PLAUSIBEL)

- Plek: `game/js/missionlanes.js:252-262`, kop van `game/js/fatbikedodge.js` ("een gast ziet de melding en zet zichzelf terug").
- Wat: bij de tweede treffer telt `noteHit` de herstart voor de gast, maar het terugzetten gebeurt alleen voor `!p.gast`. Voor een gast is er geen code die hem terugzet (zoektocht in game/js op `fat-raak` en op de tekst van de melding: alleen missionlanes.js). De melding gaat via `world.addMessage` op het apparaat van de host.
- Faalscenario: een gast wordt twee keer geraakt: de teller springt naar herstart 1 en "Het stuk begint opnieuw" verschijnt bij de host, maar de gast loopt gewoon door. Mogelijk worden berichten wel doorgezet via een coop-haak die ik niet gevonden heb, vandaar PLAUSIBEL.
- Oplossing: een gast-EXTRA-bericht dat zijn lichaam naar `segmentStart` zet, of de kop corrigeren en de gast alleen de teller geven.

### 5. Near 0,08 m in eerste persoon (belangrijk, PLAUSIBEL, vraag)

- Plek: `game/js/cameranear.js:11` en `:35`, `game/js/scene3d.js:869` en `:1083` (far is `DRAW_DIST * 1.4` of meer; geen `logarithmicDepthBuffer` of omgekeerde diepte in de repo).
- Wat: #1024 verlaagt near van 0,5 naar 0,08 m, ook in voertuigen en de heli, voor handen en dashboard. Met een 24-bit dieptebuffer is de resolutie ongeveer z^2 / (near * 2^24): bij 0,08 m ruim 6 keer slechter dan bij 0,5 m.
- Faalscenario: eerste persoon op de ringweg of in het open land: wegen, spoor en water dicht op het maaiveld flikkeren (z-fighting) vanaf enkele honderden meter. Niet in beeld gezien. De handen gebruiken al `depthTest: false`, dus de handen vragen zelf geen lage near meer.
- Vraag: is dit in beeld bekeken op 300 m of meer? Zo nodig near 0,15 tot 0,2 m, of near laten oplopen met de snelheid zoals bij de gewone camera.

### 6. Makkelijk maakt de goede tag strenger (nit, BEVESTIGD)

- Plek: `game/js/qte.js:29` (`goodAt`).
- Wat: bij `r.weg` (Makkelijk, drie of meer rondes) vervalt een ronde, maar `goodAt` blijft staan en wordt alleen begrensd door `rondes.length`.
- Controle (node, `qtePas`): drie rondes met goodAt 2 geeft Normaal 2 van 3 en Makkelijk 2 van 2. Vier rondes met goodAt 3 geeft Normaal 3 van 4 en Makkelijk 3 van 3. Overslaan trekt `weg` wel af. Hoeveel rondes elke echte timingstap heeft heb ik niet kunnen vaststellen (vijf stappen met goodAt 2 of 3).
- Faalscenario: een Makkelijk-speler met een misser krijgt de lage tag (`tagLow`), een Normaal-speler met dezelfde score de goede. Het kost nooit de missie (`qteKanFalen`), alleen de keuzetag.
- Oplossing: `goodAt` met 1 verlagen als er een ronde is weggelaten, en dat vastleggen in `qte_story_test`.

### 7. Klantpraatje en reeksmelding op het scherm van de host (nit, BEVESTIGD)

- Plek: `game/js/sidejobs.js:512` (niet bewaakt), tegenover `:413` (opening wel `owner === 0`).
- Wat: de kop van bijbaanbeats.js zegt "lokaal beeld bij de speler die de dienst doet". `completeRound` draait ook op de host voor de baan van een gast (`owner !== 0`) en `c.world.addMessage` schrijft naar de host.
- Faalscenario: een gast doet een taxidienst: op het scherm van de host verschijnt "Klant: ..." en "Reeks 5: de volgende klus betaalt 30% extra" terwijl hij zelf iets anders doet. (De bestaande regel met loon en reeks deed dit al.)
- Oplossing: bewaak met `owner === 0` zoals bij de opening, of stuur het als EXTRA-bericht naar de gast.

### 8. QTE-stand geldt niet voor de kluis van een gast (nit, PLAUSIBEL)

- Plek: `game/js/heist.js:870-883` (gastdraaischijf), tegenover `:1293` (host: `overslaan` zet `C.cur`) en de zekering en het slot op `:1078` en `:1114`.
- Wat: Overslaan en Makkelijk worden alleen in de host-paden `updateFuse`, `updateLock` en `updateCrack` gelezen. De gastkant draait `draaiKluis` rechtstreeks. De stand is per apparaat bedoeld (qte.js, kop).
- Faalscenario: een gast met Overslaan moet de kluis toch draaien. Het verhaal blijft haalbaar (hint na twee missers of 12 s), dus nit.
- Oplossing: `qteStandVan(getSettings())` in het gastpad, of de keuze in de COOP-GAST-regel vastleggen.

### 9. Dode code rond `binnenHerstel` (nit, BEVESTIGD)

- Plek: `game/js/binnenset.js` (`binnenHerstel`, `binnenStaat`), `game/js/missions.js:2434` en `:2717`.
- Wat: de kop belooft "de plek 'binnen' wordt onthouden (chain.binnen) en hersteld na laden, herstart of een checkpoint". `chain.binnen` wordt gezet en gewist maar nergens gelezen of opgeslagen; `binnenHerstel` heeft geen aanroeper (grep over game/js en scripts: alleen de definitie). Een missie wordt bij laden niet hervat, dus er is geen speler-effect, maar de documentatie klopt niet.
- Oplossing: aanroepen op de herstart- of checkpointplek, of verwijderen en de kop en docs/BINNENSETS-21-11.md aanpassen.

### 10. Duif: tellers lopen niet gelijk (nit, BEVESTIGD)

- Plek: `game/js/missions.js:3672` (`/${S.targets.length}`) en `:3677` (`S.targets.filter(Boolean).length`).
- Wat: een niet-opgelost doel (null) telt wel mee in "(1/6)" maar niet in de eindcheck en in `spotProgress`. Zijn alle doelen null (landmark ontbreekt), dan is `0 >= 0` waar en slaagt de stap zonder foto's.
- Oplossing: een teller (`filter(Boolean).length`) en bij nul doelen `fail` of een duidelijke melding.

### 11. Plaatszoektocht bij missiestart (nit, PLAUSIBEL, vraag)

- Plek: `game/js/containerplan.js` (`shiftM13Plan`), `game/js/missionplace.js` (`nearestClearSpot`), aangeroepen vanuit `missions.js:1506` bij de start.
- Wat: tot 20 ringen x tot 125 punten x ongeveer 30 voetafdrukken x 9 controlepunten, elk met vier kaartvragen, synchroon in een frame, als het plan niet past. Past het plan wel, dan kost het niets.
- Vraag: is dat op de echte wereld gemeten? Alleen relevant als de oostkade van de Eemshaven niet past; de missieprop-audit zegt van niet.

## Wat ik controleerde en goed vond

- fatbikedodge.js: deterministisch, `wavesDue` eenmalig, `tempoTick` spawnt niets op de speler (`spawnLaneBike` weigert binnen 12 m). Mijn eerste verdenking, dat een tempogolf bij s=0 de speler zou raken, is hiermee weerlegd en niet opgenomen.
- penalty.js en penaltyrules.js: schot, keeper en medailles kloppen; stoppen, sterven en verbinding weg leiden tot `end()` met teruggezette speler; Samen spelen via `registreerWedstrijd`.
- akte34_beats.js: alle stap- en missielabels bestaan (nagelopen in missions_akte4/5/6); de toetsen in de beats ({SPACE}, {CTRL}, {SHIFT}) kloppen met planecontrol.js.
- bijbaanbeats.js: teksten voldoen aan de constitutie (Nederlands, verzonnen namen, zomer, geen leed); de bonusformule (6%, maximaal 10) komt overeen met `basisFor`.
- worldedge.js (#988): de pseudo-normaal bij hoekpunten en de vrije uiteinden zijn consistent; `chooseBackSpot` heeft een eindige lus (maxM 3000, stap 60).
- helirun.js: een fout in een frame ruimt de run op en zet de vlaggen terug; `balloonGoneM` is bij de aanroep gedefinieerd.
- Taxi (#882): de optie staat er altijd, `taxiBlokkade` en de kaartactie tonen de reden; de cache-sleutel bevat `wanted`.
- Duizendpoot: een constante (2000), een keer per profiel uitbetaald (`markeerDuizendpoot`); geen migratie nodig.
- gpuherstel.js: fases en sluier kloppen; het herstel van de context vraagt three.js zelf mogelijk te maken (preventDefault in de renderer).

## Dekking: wat ik niet heb kunnen reviewen

- Niets in beeld bekeken, geen Electron, geen wereld opgebouwd: de bereikbaarheid van stappen op de echte tegels (vooral punt 2, 5 en 11) is niet getest.
- Niet gelezen of alleen op diff-niveau overgevlogen: scene3d.js en scene3d/*.js (cull, prewarm, airline3d, vaarlijn3d, routeribbon3d), grass.js, traffic.js, tilestream.js, roadindex.js, spullen.js, de coop-bestanden, pausemenu.js (behalve de herstart), startscreen.js, hudstapel.js en audio.
- Missielijsten zelf (missions_akte1/2/3, missionstory_*, cutscenes_*, missiedecor.js, wachtprops.js, stagesets-rekwisieten) alleen steekproefsgewijs. Balans van de bijbaanreeks en de loopbaaneconomie alleen als formule; docs/BALANS-21-11.md niet nagerekend.
- Tessa-wissel (karakterbonus.js, story.js) en Beppe's huis (beppe_binnen.js): sinds v0.64.0 niet of nauwelijks gewijzigd (alleen een toetsplaatje en een sideJobPlek-aanroep in story.js), dus niet beoordeeld.
- Opslaan en laden midden in een missie: `homeSaveContext` ('busy') en `laadtOpOpslagplek` gelezen; een lopende missie wordt niet hervat, de speler komt op de opslagplek terug. Niet gedraaid.
- Spoilers: in de nieuwe nasleepregels (NASLEEP) en beats niets gevonden dat vooruitloopt op een latere akte; niet alle speltekst gelezen.
- Stem- en TTS-regels (#735) vallen buiten dit aspect.
