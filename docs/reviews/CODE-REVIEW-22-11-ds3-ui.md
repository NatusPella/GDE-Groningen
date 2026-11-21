# Code-review 22-11: UI en Designsysteem 3

Snapshot: origin/main = 3a1fa5b615788e05410c21f5ef2f3ceb1d16f02e, diff v0.64.0..origin/main. Reviewer-run (alleen lezen, geen gamecode aangepast, geen Electron).

Gelezen: keycap.js, listnav.js, melding.js, loopbaanui.js (met de toetsafhandeling in pausemenu.js), clothingpanel.js, bezitui.js, achievementsui.js, achievementunlock.js, launchchoiceui.js, difficultyui.js, fouttoast.js, hudstack.js, spullenraster.js (en spullenNavigeer), a11y.js en a11ylogic.js, de nieuwe instellingen (Schermschudden, Vormen bij kleur, Dichtheid ondertitelvak) en shopui.js (listnav-gebruik).

Gedraaid: de ds3_*-scripts en ca. 45 UI-tests (a11y, achievements, bezitui, careermodel, clothing, hud*, keycap_maat, loopbaan*, menu*, prestaties, spullen*, tekstdieet, text_audit, enz.).

Niet gedaan: geen beeld bekeken, geen runtime in Electron; alles hieronder komt uit code lezen en pure node-runs. Wat hier niet staat is niet bewezen goed, alleen niet fout gevonden.

## Bevindingen

### 1. belangrijk: ds3_dekkinglijst_test is rood op main
- Bestand: docs/DESIGN-AUDIT-UI-21-11.md:92 (blok tussen ds3-dekkinglijst:begin en :eind), test scripts/ds3_dekkinglijst_test.mjs.
- Oorzaak: de lijst in het document is achtergebleven bij de bron (scripts/lib/ds3_telling.mjs).
- Falend scenario: node scripts/ds3_dekkinglijst_test.mjs geeft "FAIL de dekkinglijst in het document is gelijk aan de bron", exit 1. Het document zegt "kleur 84, glas 123, oud 57 in 73 bestanden"; de bron telt "kleur 66, glas 117, oud 51 in 70 bestanden". ds3_ratel_test geeft dezelfde 66/117/51 en is groen.
- Fix: node scripts/ds3_dekkinglijst_test.mjs --write en committen (lokaal geprobeerd en teruggedraaid: alleen de blok verandert).

### 2. belangrijk: Schermschudden "Uit" en Beweging beperken laten de camerabeweging in verhaalscènes staan
- Bestand: game/js/missionstory.js:1192-1195 (met r.shake op :913, :1535, :2276; bestond al in v0.64.0, maar valt nu onder de nieuwe belofte van de instelling).
- Oorzaak: de nieuwe instelling screenShake (a11ylogic.js SHAKE_STANDEN, a11y.js:71, scene3d.js:3368 en :3375, main.js:1163) filtert alleen cutscript.js, scene3d (klap en aardbeving) en de dip van gamefeel. De handheld-zwaai in missionstory-scènes (standaard shake 0.03, mislukscène 0.07) gaat rechtstreeks in position zonder shakeAmount, dus ook niet via reducedMotion().
- Scenario: speler zet Schermschudden op Uit of zet Beweging beperken aan (pausemenu.js:846 belooft dat het dan uit staat), start een missiescène of de mislukscène (play(w, mission-fail, ...)): de camera blijft met sin(t*1.7)*0.07 bewegen. De a11ylogic-commentaar noemt expliciet "en in scènes".
- Fix: in die tak j = shakeAmount(r.shake, { reduceMotion: reducedMotion(), shake: getSettings().screenShake }) gebruiken en de tak overslaan bij 0.

### 3. belangrijk (buiten mijn aspect, maar rood): loopbaanstart_test faalt op de tussenstappen-migratie
- Bestand: scripts/loopbaanstart_test.mjs:182-215 tegen game/js/storyarc.js (passedBetweenSteps, BETWEEN_STEPS).
- Feit: in de huidige arc staat "... M19 J6 V1 V2 V3 T4 M20". passedBetweenSteps(voor(T4)) geeft nu [A1, A2, V1, V2]; de test verwacht [A1, A2] en daarna dat de volgende stap V1 is. De volgorde van de arc is dus veranderd; de test of de migratie is niet meegegaan.
- Scenario: een oude v:1-save die op T4 stond krijgt V1 en V2 als gedaan gemarkeerd; of dat bedoeld is moet de verhaal-eigenaar beslissen. Zonder beslissing is de test rood en dat blokkeert de volledige suite bij de release.
- Fix: bepaal wat de bedoeling is; pas test of passedBetweenSteps aan. Niet verder onderzocht (verhaalaspect).

### 4. nit: hud_kleuren_test is rood door een verouderde controle
- Bestand: scripts/hud_kleuren_test.mjs:149.
- Oorzaak: de test eist class="mg-stand" in klimtoren.js, maar de online stand komt sinds de laatste commit uit standTabel(...) (klimtoren.js:285; de tabelklasse staat in minigamekit.js:181-183).
- Scenario: node scripts/hud_kleuren_test.mjs geeft "FAIL klimtoren: de online stand is een tabel (#620)", exit 1.
- Fix: de controle op standTabel( in klimtoren.js zetten.

### 5. nit: outfit-melding "maar 1 stuk ontbreken"
- Bestand: game/js/clothingpanel.js (buy() van de outfit-items in wardrobeSections, melding na wearPreset).
- Oorzaak: "maar N stuk(ken) ontbreken" vervoegt het werkwoord niet mee.
- Scenario: een outfit met een stuk dat je niet meer hebt geeft "Outfit 2 aan, maar 1 stuk ontbreken" (moet "ontbreekt").
- Fix: bij n === 1 het woord ontbreekt gebruiken, anders ontbreken.

### 6. nit: aria-modal-kaarten zonder Tab-val (inconsistent met de naamkaart)
- Bestanden: game/js/launchchoiceui.js (openLaunchChoice.onKey: Tab blijft gewoon werken, en openToestemming) en game/js/difficultyui.js (onKey). Ter vergelijking houdt onlineconsentui.js:92-98 Tab binnen de kaart.
- Oorzaak: dezelfde overlay (#online-start, role dialog, aria-modal true) laat Tab buiten de kaart lopen; de rest van de pagina is niet inert.
- Scenario: op de startkeuze of toestemmingskaart Tab voorbij de laatste knop: de focus verlaat de modale kaart naar wat eronder zit, waarna Enter of spatie daar iets kan activeren. Niet in beeld bewezen; hangt af van wat onder de overlay focusbaar is.
- Fix: dezelfde Tab-val als in onlineconsentui (of inert op de rest zolang #online-start bestaat), bijvoorbeeld met navIndex(n, i, Tab, { wrap: true, shift }).

### 7. nit: settings.js valideert met de in-operator, dus overgeërfde sleutels slagen
- Bestand: game/js/settings.js:225-226 (screenShake, subtitleVlak; zelfde patroon als textSize en drawDistance).
- Oorzaak: out.screenShake in SHAKE_STANDEN is ook waar voor "constructor" of "toString".
- Scenario: een met de hand bewerkte gde-settings met screenShake toString blijft bewaard; a11ylogic.schoneShake gebruikt wel hasOwnProperty en valt terug op aan, dus het effect is klein (de picker toont geen actieve optie).
- Fix: Object.prototype.hasOwnProperty.call(...) zoals in a11ylogic.

## Bekeken en in orde bevonden (geen actie)
- listnav.navIndex en rijCijfer: wrap, randgedrag en -1 voor een niet-navigatietoets kloppen; gebruikt door mapview, pausemenu (tijdlijn), shopui en tuningworkshopui op dezelfde manier.
- spullenraster.focusStep en kolommenUitTops (pijlen, Home/End, korte laatste rij): geen randgeval gevonden.
- Loopbaan-wissel: T in het pauzemenu (pausemenu.js:1399) werkt alleen als er een knop met aria-pressed false is, de focus gaat na wisselen naar de actieve knop; met controller verbergt glyphs.js het T-hint (geen padslot), de knoppen blijven met D-pad en A bereikbaar.
- bezitui.renderBezitPanels: de eenmalige binding (bound === world) is veilig, want het paneel is statisch en er is een wereld per pagina.
- achievementunlock (planPrestatie, listPlan, queueStep): geen foute uitkomst gevonden voor totaal 0, rustig en kort.
- hudstack.stapel: houdt de kaart met hoogste prio; kaarten met nodig false vallen weg.
- Tekstcontrole op nieuwe UI-strings: geen "de Grunn", geen merknamen, geen Engelse knoplabels gevonden met een gerichte zoekopdracht.
- Overweging, geen bevinding: TEXT_KEY_RE in keycap.js maakt van (A), (I), (C) en "dan U" in lopende tekst een keycap. In de speltekst die nu in de repo staat vond ik geen verkeerde treffer (de labels in sfx/fxbank.js gaan niet door keyTextHtml), maar een nieuwe zin met (C) of "dan U" wordt stilletjes een toets.

## Wat ik niet gecontroleerd heb
Beeld en overlap van de nieuwe schermen (loopbaan, kleding, spullen, bezit, prestaties), focus met een echte gamepad, tekstdieet per scherm in de browser, i18n van alle ruim 298 nieuwe modules, hud_panel.js en coopspelersui.js (grote diffs, alleen via hun tests).
