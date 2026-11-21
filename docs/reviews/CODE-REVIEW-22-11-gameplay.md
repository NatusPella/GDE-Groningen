# Code-review 22-11: gameplay en verhaal

Reviewer: Claude (alleen lezen, geen gamecode aangepast). Snapshot: `origin/main` = `3a1fa5b615788e05410c21f5ef2f3ceb1d16f02e`, diff `v0.64.0..origin/main`.

Aspect: missies, storyflow, savemigratie (compat), unlockgate, cutscenes, beloningen en economie, Bezit en snackwagen, voetbalcarrière, interieurs, kleding en tuning.

## Aanpak en dekking

De diff is groot (2022 bestanden). Gelezen en gecontroleerd: `unlockgate.js`, `bezitgate.js`, `voetbalpoort.js`, het gate- en savedeel van `story.js` en `storyarc.js`, `savegame.js` (terugvallading, #1073), `loadrollback.js`, `bezit.js`, `bezitlive.js` (koop, verkoop, dagtik), `snackvan.js`, `snacklive.js`, `voetbalcarriere.js` (speelronde, seizoen, normalisatie, clubaandelen), `voetbalagenda.js`, `clothing.js` (opslag en migratie), `karakterbonus.js`, `tuningdraft.js` (prijsregels), het beloningsdeel van `missions.js`, en alle `while`-lussen in de nieuwe interieur-, bezit-, snack-, voetbal- en kledingmodules (geen oneindige lus gevonden; knock-out, strafschoppen, naamgeneratie en padlopen eindigen).

Met een eigen fuzz-script (3000 gemuteerde invoeren per normalizer, daarna verwijderd) zijn `normalizeSnack`, `normalizeBezit`, `migrateGate`/`worldOpen` en `applyClothingSave` (nieuw formaat en oude `ownedOutfits`) getest met null, NaN, Infinity, verkeerde types en `__proto__`: geen exceptie en geen niet-eindig getal in de uitvoer. Bestaande tests, allemaal groen: `compat_saves`, `storymigratie` (+ `_jelle`, `_k`), `storysave`, `unlockgate`, `storyjump`, `storydata`, `missionids`, `missiongates`, `shops`, `clothing`, `bezit`, `snackvan`, `savemigrate_copy`. `voetbal_carriere`, `mission_chain` en `storyflow_nieuw` gaven alleen waarschuwingen of een SKIP (geen provinciedata).

Niet bekeken (tijd): `interiorlayout.js` en `interiorbuild3d.js` geometrie, de inhoud van `cutscenes_akte*.js`, `voetbalmatch.js` en `voetbalai.js`, `bezitevents.js`, `bezitnews.js`, de UI-bestanden. Niets hiervan is in beeld gezien of gedraaid (geen Electron).

## Bevindingen

### 1. Belangrijk: vergunningen verlengen over meerdere speldagen met een vast geldbedrag (geld ontstaat uit niets)

`game/js/bezitlive.js:562` (aanroep) en `game/js/snackvan.js:343-360` (`settleDays`), met `pitch.js:159` (`settlePermits`).

Oorzaak: `tickSnack` geeft de dag-context `money` (het saldo bij het begin van de tik) voor elke dag van de reeks mee. `settleDays` trekt tussen de dagen niets af van `ctx.money`, terwijl `settlePermits` per dag `left = ctx.money` neemt. Elke dag kan dus opnieuw het hele saldo uitgeven. Het zusterstuk voor de boerderij (`holdingsmodel.js:276-299`, `money += net`) loopt het saldo wel mee. Aan het eind staat `bezitlive.js:530`: `w.money = Math.max(0, w.money + net)`, dus het tekort verdwijnt in plaats van dat de vergunning vervalt.

Falend scenario (reproductie met node, zuiver, zonder DOM): drie vergunningen met `until` 1, 2 en 3, `money` = 4968, verlenging ca. 4140 per stuk, `SN.settleDays(S, 0, 6, d => ({ day: d, money: 4968, ownWagon: false }))`. Uitkomst: `sum.fixed` = 10255 (meer dan 2x het saldo) en alle drie de vergunningen zijn verlengd. In het spel: slapen of een lange rit met meerdere aflopende vergunningen en weinig geld geeft verlengingen ter waarde van meer dan het saldo; het saldo gaat naar 0 en de rest wordt kwijtgescholden.

Fix (kort): in `settleDays` na elke dag `ctx.money -= r.fixed` (en optioneel `+ ownNet + fleetNet`, zodat verdiende dagen meetellen) en dat saldo als `money` in de volgende `ctxFor` meegeven; of in `tickSnack` een lopend saldo bijhouden in de ctxFor-sluiting. Voeg een test toe die bovenstaand scenario vastlegt (verwacht: hoogstens een vergunning verlengd, de rest verlopen).

### 2. Nit (ontwerp): een oude save opent de snackwagen en de voetbalcarrière meteen

`game/js/unlockgate.js:124-128` (`migrateGate`) en `:81` (`worldOpen`: een save zonder nieuwe poort geeft overal `true`), samen met `bezitgate.js:13-15`.

Oorzaak: de migratieregel is "alles wat al open was blijft open", maar hij implementeert "alles open", ook voor werelden die in een oude save nooit bestonden: `snackwagen` (akte 5) en `voetbal` (akte 4). De stubpoort `makeActGate` in `bezitgate.js` zegt zelf dat een bestaand profiel de snackwagen niet al heeft (`b.feature !== 'bezit-snack'`); de echte poort doet dat wel.

Scenario: een save van v0.64.0 die in akte 1 staat, laadt, en `storyWorldOpen('snackwagen')` en `voetbalOpen(...)` zijn `true`: het Snackimperium en de voetbalcarrière staan open, tegen de verhaalopzet (snackwagen pas laat). Geen dataverlies; wel een spoiler- en balansprobleem.

Fix (kort): `migrateGate` laat alleen werelden open die vóór de poort bestonden (loopbanen, `farm`, `bezit`) en laat `snackwagen` en `voetbal` aan het verhaal over. Eigenaarsbesluit nodig als de huidige keuze bedoeld is; leg het dan vast in `unlockgate.js` en de test.

### 3. Nit: een oude save die nog bij de opening staat krijgt alsnog een dichte poort

`game/js/story.js:309`.

Oorzaak: `enter()` zet bij `step.id === 'M00' && !state.gate && state.done.size === 0` een nieuwe, dichte poort. Een pre-poort-save heeft ook `state.gate === undefined` (`applyStorySave`, regel 1348); de test kan een nieuw spel dus niet onderscheiden van een oude save die nog niets afrondde.

Scenario: een v0.64.0-save met geld, kleding of een wagen, bewaard voordat de eerste stap klaar was: na laden is `state.gate = { v: 1, open: [] }` en zijn alle niet-gestarte loopbanen en werelden weer dicht. Raakt geld en voortgang niet; wel strijdig met de migratieregel in de kop van `unlockgate.js`.

Fix (kort): zet in `applyStorySave` een vlag (bijvoorbeeld `state.legacy = true`) zodra `d` een opgeslagen story-object is, en maak de `newGate()`-regel alleen geldig als er geen opgeslagen story was (echt nieuw spel).

### 4. Nit (latent): `schenkMobiel` is een geldbron zodra hij aan het verhaal gekoppeld wordt

`game/js/bezitlive.js:440-448`, met `business.js:211-217`.

Oorzaak: het cadeau zet `p: d.price` (7500) en `sellMobile` betaalt 75% van `p` uit (5625), dus een geschonken wagen is meteen te verkopen voor 5625. Nu wordt `schenkMobiel` alleen in tests aangeroepen, dus geen speler raakt het.

Fix (kort): zet bij een cadeau `p: 0` (met de schaalprijs apart) of markeer de wagen `gift: true` en geef 0 terug bij verkoop.

### 5. Nit: een bod van Usmem aannemen na het vervallen van de vergunning telt als weigeren

`game/js/snackvan.js:226` (`answerEvent`, tak `bod`).

Oorzaak: `if (choiceId === 'verkoop' && S.permits[p.spot]) ... else { refused++, rep + 1, 'Je weigert het bod' }`. Is de vergunning tussen aanbod en antwoord vervallen (het aanbod loopt 3 dagen), dan krijgt de speler die "verkoop" koos de tekst "Je weigert", +1 naam en geen geld. `snacklive.answerEvent` stuurt bovendien toch `release` voor de plek.

Fix (kort): bij `verkoop` zonder vergunning `{ ok: false, why: 'onbekend' }` teruggeven en het aanbod laten staan of laten verlopen.

## Geen bevinding (gecontroleerd)

- Kledingmigratie (`clothing.js` `migrateLegacy`): oude kapselstijlen en kleuren zijn een deelverzameling van de nieuwe (`clothinghair.js`), niets valt stil weg. Het opslagformaat is versie-vast met reparatie van wat je aanhebt.
- Terugvallading (`savegame.js` `applySave`, `loadrollback.js`): de timers en de schrijfplek worden teruggezet; bij een kapotte terugval staat bewaren uit. Bezit, snackvan en voetbalcarrière staan per ontwerp (#429) buiten de savegame en worden niet teruggedraaid; dat is gedocumenteerd gedrag.
- Voetbalcalender: alle dagen < 200 en 15 events, past binnen `normalize` (`cal`-filter, `slice(0, 40)`).
- Interieur- en voetballussen: de `while`-conditie wordt overal door de lus zelf kleiner of eindigt op een guard; NaN in een pad beëindigt de lus (`left` wordt NaN).
