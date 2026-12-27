# Verliesanalyse deel career_business (36 modules)

Statisch nagegaan in de code; niets gebouwd of gestart. Paden onder godot/src tenzij anders vermeld.

## 1. Per module

module | oordeel | godot-tegenhanger | wat ontbreekt
---|---|---|---
business.css | NVT | Gde.Game/Business/SheetScreen.cs | alleen web-opmaak (let op: de tegels met plaatjes zijn tekstregels geworden)
business.js | VEREENVOUDIGD | Gde.Simulation/Business/PremisesSystem.cs, DailyIncomeSystem.cs, data-src/business/premises.json, BusinessPages.cs (aangesloten) | 17/17 winkeltypen, prijzen, tarieven en 7 omzetfactoren aanwezig. Ontbreekt: tevredenheidsfactor, dag-events (dicht, omzetfactor, kosten, notitie), terugval op startwaarde bij dicht, voorspelling (forecast), uitverkocht-uur en plaatsnaam in de dagreden, moeilijkheidsfactor op de prijs. Frietwagen en plekken lopen via SnackWagonSystem (ander deel)
businessexclusion.js | AFWEZIG | geen | hele uitsluitlijst: 9 pandsoorten, 8 voorzieningsoorten, 3 verhaalnamen, missiedoelen (28 m), verhaalplekken (20 m), eigen huis (12 m), monumenten, 8 "Niet te koop"-redenen. PremisesSystem.Buy verkoopt ziekenhuis, politie, brandweer, station, kerk en museum als type "beheer"
businesssatisfaction.js | AFWEZIG | geen | score 0-100 (start 80, stap 0,12, +6%/-15% omzet, dicht -4, feestbonus 0,5-1), 5 redenen met gewichten en 5 tips, trend over 7 dagen, 3 oordeelwoorden, scherm
businesssheet.js | NVT | Gde.Game/Business/Sheet.cs | HTML-bouwstenen (tegel, kaart, terugknop); afstandstekst niet relevant
businessstaff.js | VEREENVOUDIGD | PremisesSystem.cs, data-src/business/staff.json | 20/20 namen, loon, factor, aannemen/ontslaan, max 12, 3 sollicitanten aanwezig. Ontbreekt: rol kassier/medewerker en "bestaande" kracht, zichtbare klanten (max 6 per winkel, 60 totaal)
busy.js | VEREENVOUDIGD | losse checks (ActivitySystem.IsBusy, JobSystem.ShiftOf) | centrale poort met 14 bezet-redenen; activiteit starten kijkt niet naar dienst, missie, film, heli, trein, respawn; geen "beëindig lopende activiteit" bij overnemende modus
carbid.js | VEREENVOUDIGD | Gde.Simulation/Activities/Rules/CarbidRun.cs, Gde.Game/Activities/Pictures.cs, ActivityProps.cs | kern aanwezig (5 schoten, 11/11 doelen, ballistiek, wind, medailles, dagpremie). Ontbreekt: landingsring (voorspelling), windaanduiding voor de speler (nergens getoond), "te laat"-uitslag, "Te veel water!", wachten tot schemer (19.2 u), omvallende doelen, stroman-model, camera achter het deksel, boer Roelf en Hilje met 19 regels (alleen nog in dialect.json), knal als verhaalmoment
carbidintro.js | AFWEZIG | geen | intro van 11 s: 4 shots, 3 castleden, 3 regels, deksel-vlucht, gouden uur
carbidprops3d.js | AFWEZIG | ActivityProps.cs tekent gekleurde blokken | 9 props: melkbus, deksel, bok, carbidspul, lontstok, gehoorkap, koffietafel, hooibaal, weidehek
carbidrules.js | VOL | CarbidRun.cs, data-src/activities/activities.json | peakFor, gasAt en medailles 45/80/120 gelijk (schaling via ActivityDefinition.MedalFor)
carbidset.js | AFWEZIG | geen | het erf: rij bussen, emmers, 4 hekken, koffietafel, trekker, balen, loods, boerderij, 10 bomen, 4 toeschouwers, botsvormen
cardlines.js | AFWEZIG | geen | 0/16 gesproken reacties op HUD-kaarten; 6/46 partnerzinnen komen elders in tekst/data voor (40 ontbreken)
cardlog.js | VOL | Gde.Game/Ui/Logic/Notices.cs, Ui/Pages.cs | log van 50 (was 40)
cardtime.js | VEREENVOUDIGD | Notices.cs SecondsFor | leesstanden "ruim" (x1,7) en "geen" (kaart blijft tot klik) ontbreken
career_chains.js | VEREENVOUDIGD | StorySystem.cs (Optional), Gde.Game/Story/ErrandPages.cs | ketenstappen zijn los kiesbare "optionele stappen"; geen keuze "Dieper" per loopbaan, geen voortgang per keten, keten komt niet in volgorde in de hoofdlijn terug
career_chains_data.js | VEREENVOUDIGD | tools/story/convert.mjs -> "optional" in data-src/story/act*.json | van 112 rijen alleen de vlag; 10 loopbaan/rubriekgroepen, redenen, streefrangen weg
career_choice.js | AFWEZIG | geen | keuzemomenten, rustige intro-melding, partnerhint met plek en eerste klus, "later", uitgestelde keuzes
career_choice_data.js | AFWEZIG | geen | 0/11 keuzemomenten, 5 ketenduren (min/typ/max)
career_choice_save.js | AFWEZIG | geen | per speler: keuzes, laterBeslissen, ketens, vroeg; geen import van oude waarden gevonden
career_choice_ui.js | AFWEZIG | geen | keuzekaart met 2 opties, titels per intro/rang/hoofdstuk, toetsen 1/2
career_early.js | AFWEZIG | geen | 2 aanbiedingen (boer, voetbal) vanaf M03, 8 partnerberichten, loon 75% tot de akte opent
career_hub.js | VEREENVOUDIGD | Gde.Game/Menu/WorkPages.cs (tab werk) | wel 19 vakken en bijbanen; geen 6 loopbaanrijen met volgende stap, Verdiep/Later, bedrijven met omzet per dag, "Bezig" (max 4), "Nu al beginnen"
careerbeats.js | VEREENVOUDIGD | Gde.Simulation/Economy/CareerMomentSystem.cs, Gde.Game/Economy/CareerFilms.cs, data-src/economy/moments.json | 46/76 regels; 12/19 vakken. Ontbreekt: padel, buiten, hengelen, handhaving, kermis, podium, golf, plus de landbouwvraag. Koppelmoment speelt bij elk niveau opnieuw (was alleen het eerste)
careercrewround.js | AFWEZIG | geen | teambonus per wedstrijddag/oogst, oogstwedstrijd (prijzen 60/35/20/10), competitieronde (50/30/15/10), eenmalig boeken
careerdebut.js | VEREENVOUDIGD | data-src/cutscenes/export.mjs, Gde.Game/Story/CareerFilms.cs (aangesloten) | 59/59 regels (27 voetbal + 32 boerderij) en regie geëxporteerd. Film heeft geen plaats: speelt waar de speler staat, niet bij het clubpark of perceel; clubtenue per club niet. Boerderijtekst staat ook in eco.career.debut.landbouw (kan dubbel spelen)
careerdebut_football.js | VEREENVOUDIGD | verhaalstap V1 (data-src/story/act2.json, scènes V1.1-V1.3) | 27/27 regels aanwezig; de eigen trigger (carrière start bij De Hoekers, vóór de eerste training) en de terugblik voor een gast zijn er niet
careerdebutrun.js | VEREENVOUDIGD | Gde.Game/Story/CareerFilms.cs | geen wachten op rust (2,5 s, blokkadelijst), geen vlag in de save: "al gezien" is alleen een HashSet in het geheugen, geen 3 pogingen
careermodel.js | VEREENVOUDIGD | WorkPages.cs | niveau, titel en xp/drempel aanwezig; geen voortgangsbalk, volgende beloning (+% loon), knop Doorgaan/Nu starten, telling begonnen vakken
careertimeline.js | AFWEZIG | geen | tijdlijn van 19 stops met 4 staten, tourvolgorde uit het verhaal
careertour.js | AFWEZIG | geen | 19 vakken met wie goed is/samen/waarom (19 zinnen), 3 prestaties tour-5/10/alles (0/3 in achievements.json)
carillon.js | VEREENVOUDIGD | ActivitiesView*.cs, Pictures.Carillon, Audio/Pure/AudioCues.cs | alle klokken klinken als "church_bell_0" (geen 8 toonhoogtes); foute of gemiste klok stil; oplichtende volgende klok en notennamen C-C' weg; beiaardierpraat niet gezien
carillonrules.js | VOL | Rules/CarillonRun.cs | 3/3 deuntjes, vensters, punten, combo, medailles en telt-grens gelijk (toonhoogte zie carillon.js)
carjackvictim.js | VEREENVOUDIGD | Gde.Game/Street/StreetView.cs, text/street.nl.json | alleen zwaaien en weglopen, 3/14 zinnen. Ontbreekt: achtervolgen, op het raam kloppen, politie bellen (melding!), agent aanwijzen, auto terughalen, instap-/uittrekplan (personages/voertuigen: ander deel)
churchplan.js | VOL ? | tools/Gde.Baker/hero_export.mjs (via landmarkkit.js bij het bakken) | alleen voor modellen die de export meeneemt; door gebouwenagent na te gaan
personagedossier.js | AFWEZIG | Story/JournalPages.cs heeft alleen "nu" en "eerder" | dossier per personage: kop, portret, bio, citaat, feiten, "Samen in" per akte, Meer, onbekend-kaart, Nieuws & meldingen

## 2. Tellingen
Modules: VOL 4 (waarvan 1 met ?), VEREENVOUDIGD 15, AFWEZIG 15, NVT 2 = 36.

Data (port / JS): winkeltypen 17/17; personeelsnamen 20/20; uitsluitregels 0 van 9 pandsoorten + 8 voorzieningen + 3 namen; tevredenheidsredenen 0/5; bezet-redenen geen centrale lijst (14 in JS); carbiddoelen 11/11; carbidregels van de boeren 0/19 gesproken (18/19 staan in dialect.json); carbid-intro 0/4 shots, 0/3 regels; erfprops 0/9; deuntjes 3/3; klokgeluiden 1/8; keuzemomenten 0/11; vroeg-aanbiedingen 0/2; ketenrijen 112 -> alleen vlag "optional"; loopbaanmoment-regels 46/76 (12/19 vakken); debutfilmregels 59/59; invalbeurt 27/27; tour-fit 0/19; tourprestaties 0/3; HUD-reacties 0/16; partnerzinnen 6/46; slachtofferzinnen 3/14.

## 3. Grootste verliezen
1. Uitsluitlijst Bezit weg: ziekenhuis, politie, brandweer, stations, monumenten, missie- en verhaalpanden en eigen huis zijn koopbaar (spelbreker).
2. Loopbaankeuzes weg: 11 momenten, keuzekaart, partnerhint, later-lijst, opslag per speler (4 modules).
3. Carbidschieten kaal: geen erf, boeren, 19 regels, intro (4 shots), 9 props; blokken op een 2D-bord.
4. Carbid-spelbaarheid: geen landingsring, geen windaanduiding, geen "te laat"/"te veel water", geen schemer.
5. Klanttevredenheid (score, 5 redenen, omzet -15%/+6%) en zichtbare klanten weg.
6. Loopbaanoverzicht: hub, tijdlijn, tour (19 fit-teksten, 3 prestaties) en "Nu al beginnen" met 75% loon weg of teruggebracht tot een tekstlijst.
7. Gesproken partnerreacties: 16/16 HUD-reacties en 40/46 partnerzinnen weg.
8. Personagedossiers afwezig.
9. Autodiefstal: 11/14 zinnen en 5+ gedragsfasen weg, inclusief aangifte bij de politie.
10. Loopbaanmomenten 30/76 regels weg (7 vakken); carillon heeft 1 van 8 klokklanken.

Ook: samen-loopbaanbonus en oogst/competitieprijzen (careercrewround) afwezig.

## 4. Herstelpakketten
1. Bezit-regels (M): businessexclusion.js, businesssatisfaction.js, businessstaff.js (klanten) -> Gde.Simulation/Business (nieuw NotForSale.cs, Satisfaction.cs; PremisesSystem.cs), Gde.Game/Business, text/business*.nl.json.
2. Carbid compleet (L): carbid.js, carbidintro.js, carbidset.js, carbidprops3d.js, funlines.js -> Gde.Game/Activities (nieuw CarbidField.cs; Pictures.cs), CarbidRun.cs, data-src/cutscenes. Props afstemmen met gebouwen/propagent.
3. Loopbaankeuzes en overzicht (L): career_choice*.js, career_early.js, career_chains*.js, career_hub.js, careermodel.js, careertimeline.js, careertour.js -> Gde.Simulation/Economy (nieuw CareerChoiceSystem.cs), Gde.Game/Menu/WorkPages.cs, data-src/economy.
4. Loopbaanmomenten en debuut (S): careerbeats.js, careerdebut*.js -> CareerMomentSystem.cs, moments.json, text/eco.nl.json, Story/CareerFilms.cs, cutscenes/export.mjs (plaats, gezien-vlag in save).
5. Stem en straat (M): cardlines.js, carjackvictim.js -> Gde.Game/Street/StreetView.cs, nieuwe CardVoice.cs, Pedestrians/politie, text/street.nl.json.
6. Personagedossiers (M): personagedossier.js (+ characterdossiers.js) -> Gde.Game/Story (nieuw CharacterPages.cs), data-src/story.
7. Klein (S): carillon-toonhoogtes (AudioCues.cs), leesstanden (Notices.cs, SettingsPage.cs), bezet-poort (ActivitySystem.cs).
8. Gezelschapsbonus en wedstrijdprijzen (M): careercrewround.js -> samen met het multiplayerdeel oppakken.
