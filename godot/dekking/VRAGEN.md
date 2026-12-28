# Vragen over wat niet is overgenomen

Uit het register: 197 regels "niet-overgenomen", samengevat tot 22 ja/nee-vragen. Wat spelers merken staat eerst. Antwoorden kan kort, bijvoorbeeld "1 ja, 2 ja, 12 nee". Vraag 11 komt niet uit zulke regels maar uit de bouwstap.

**Beantwoord door de eigenaar op 28-12.** Bij vraag 1 tot en met 15 staat het antwoord; vraag 16 tot en met 29 zijn op 28-12 beantwoord, met de stand van de bouw erbij. Bevestigde regels staan in het register met "Bevestigd door de eigenaar op 28-12"; wat is afgewezen staat op "ontbreekt".

## 1. Mag de webversie (spelen in de browser) vervallen?

- **Antwoord eigenaar (28-12):** Ja, de webversie vervalt TIJDELIJK; de webversie wijst binnenkort naar de nieuwste downloads.
- **Gaat over** (12 registerregels): Spelen via GitHub Pages, offline spelen, "op het beginscherm zetten", de downloadlink, de webteller en de losse projectwebsite. Godot met C# kan niet naar het web.
- **Voorbeelden:** Tip op telefoon om de webversie beeldvullend te zetten; Downloadlink in de webversie; Anonieme teller voor de webversie; speelbare webversie op GitHub Pages.
- **Modules:** beginschermwenk.js, downloadlink.js, game/manifest.webmanifest, web/build.mjs, web/retire-sw.js, web/seo.mjs, web/start/index.html, web/sw.js, web/web.js, webcount.js, website.
- **Aanbeveling:** Ja, de webversie vervalt voor de Godot-versie; de JavaScript-webversie mag bevroren online blijven staan en de projectwebsite blijft.
- **Bij ja:** Er komt geen browserversie van de Godot-port. Wie wil spelen downloadt de app. Webteller en downloadlink kunnen weg.
- **Bij nee:** Dan blijft de JavaScript-game naast Godot bestaan en onderhouden. Nieuwe functies komen daar niet vanzelf in, en "100% overgenomen" geldt dan niet voor het web.

## 2. Mag de Android-app voorlopig wachten?

 - **Antwoord eigenaar (28-12):** Nee, de Android-app mag niet wachten: Android wordt nu gebouwd (ADR 0113).
- **Gaat over** (geen "niet-overgenomen"-regels): APK bouwen, volledig scherm, terugknop, save als bestand. Er is nog geen Android-exportpreset. Dit staat nu als "ontbreekt", niet als "niet overgenomen". Aanraakbediening en schermtoetsenbord zijn er deels al.

- **Gaat over** (4 registerregels): APK bouwen, volledig scherm, terugknop, save als bestand. Er is nog geen Android-exportpreset. Aanraakbediening en schermtoetsenbord zijn er deels al.
- **Aanbeveling:** Ja, eerst de desktopversie af; Android daarna als eigen pakket (omvang L).
- **Bij ja:** De volgende Godot-release heeft geen APK. De huidige Android-gebruikers houden de oude versie.
- **Bij nee:** Android wordt een eigen pakket voor de release: exportpreset, toestelintegratie, aanraakbediening en prestaties op een echte telefoon testen.

## 3. Mag lokaal samen spelen op één scherm en toetsenbord vervallen?

- **Antwoord eigenaar (28-12):** Ja, lokaal samen spelen op één scherm vervalt.
- **Gaat over** (1 registerregels): Speler 2 op hetzelfde toetsenbord. Godot speelt samen over het netwerk.
- **Voorbeelden:** Speler 2 lokaal op hetzelfde toetsenbord.
- **Modules:** coop.js.
- **Aanbeveling:** Ja, vervallen: het netwerkspel dekt samen spelen.
- **Bij ja:** Twee spelers hebben elk een eigen computer nodig. Spelers die samen op de bank speelden verliezen dat.
- **Bij nee:** Er moet een tweede lokale speler met eigen camera (gedeeld of gesplitst beeld) en toetsen komen (omvang L), met eigen tests.

## 4. Is verbinden met adres plus kamercode genoeg?

- **Antwoord eigenaar (28-12):** Ja.
- **Gaat over** (4 registerregels): Vervangt WebRTC, de lange GDE2-koppelcode en het aparte startscherm "Alleen of Samen". Verbinden gaat via ENet met STUN; "Samen spelen" staat op het titelscherm.
- **Voorbeelden:** Startkeuze Alleen of Samen; Scherm Hoe wil je spelen; Koppelcode GDE2 met sleutel; WebRTC-kamer.
- **Modules:** launchchoice.js, launchchoiceui.js, net/pairing.js, net/rtcroom.js.
- **Aanbeveling:** Ja.
- **Bij ja:** Oude koppelcodes en de JavaScript-versie kunnen niet met de Godot-versie meespelen.
- **Bij nee:** De lange code of het startscherm moet alsnog gebouwd worden (S tot M). Meespelen met de oude webversie vraagt ook WebRTC (L).

## 5. Is het genoeg dat oude saves alleen geïmporteerd worden, zonder exportknop?

- **Antwoord eigenaar (28-12):** Nee: er moet een exportknop komen.
- **Gaat over** (5 registerregels): Browseropslag (localStorage en IndexedDB), oude sleutelnamen en "alles exporteren". Godot bewaart gewone bestanden en leest de JavaScript-export in.
- **Voorbeelden:** Alles exporteren naar een JSON-bestand; Werksleutels van de browser activeren bij boot; IndexedDB-opslag; IndexedDB-slotopslag.
- **Modules:** exportalles.js, savescopeactivate.js, savestoreidb.js, slotstore.js, storagekeys.js.
- **Aanbeveling:** Ja; kopiëren van de savemap is de back-up.
- **Bij ja:** Er is geen knop "alles exporteren". Wie nog in de oude versie zit, moet daar eerst exporteren voordat hij overstapt. Let op: een paar savevelden (buren, vracht, streken) worden nu alleen bewaard en nog niet gebruikt.
- **Bij nee:** Er komt een exportknop in Godot (omvang S).

## 6. Mogen oude of verborgen verhaalonderdelen vervallen?

- **Antwoord eigenaar (28-12):** Ja, vervallen.
- **Gaat over** (4 registerregels): Het oude contactsysteem (Jelle en Durk), de oude EIKEA-stap, de reisbeats achter ?reizen (standaard uit) en de regeling voor missies buiten volgorde.
- **Voorbeelden:** Missies buiten volgorde met z'n tweeen; Contactmomenten van Jelle en Durk (telefoon, livestream, kaart); Flat inrichten via EIKEA-laadperron (oude stap k-eikea); Reisbeats onderweg (achter ?reizen, standaard uit).
- **Modules:** missionduo.js, storycontact.js, storyeikea.js, storytravel.js.
- **Aanbeveling:** Ja; de huidige verhaallijn gebruikt ze niet.
- **Bij ja:** Geen zichtbaar verlies in het normale verhaal. Oude saves die nog op de oude stap staan lopen via de nieuwe missie M01.
- **Bij nee:** Elk onderdeel moet alsnog gebouwd en ingesproken of getest worden (S tot M per stuk).

## 7. Mag de automatische doorspeeltest van het hele verhaal later komen?

- **Antwoord eigenaar (28-12):** Nee, niet later: de automatische doorspeeltest wordt vóór de release gebouwd.
- **Gaat over** (2 registerregels): De verhaaltest en ketentest van de webversie. Godot heeft nu eigen tests per onderdeel.
- **Voorbeelden:** Geautomatiseerde verhaaltest.
- **Modules:** storyketentest.js, storytest.js.
- **Aanbeveling:** Nee: bouw hem vóór de release, want een vastloper in het verhaal raakt elke speler.
- **Bij ja:** Vastlopers komen pas bij spelers of handmatig spelen aan het licht.
- **Bij nee:** Er komt een automatische doorspeeltest in Godot (omvang M) voor de release.

## 8. Mag de benchmark voor spelers vervallen?

- **Antwoord eigenaar (28-12):** Ja, de benchmark voor spelers vervalt.
- **Gaat over** (5 registerregels): De benchmarkschermen, vaste route, rapport en kwaliteitsadvies. Godot stelt de resolutie zelf bij.
- **Voorbeelden:** Benchmark-keuzes en rapportmodel; Benchmark raakt je opslag niet; Benchmarkschermen; Benchmark start pas als de wereld geladen is.
- **Modules:** benchmarkmodel.js, benchmarkreturn.js, benchmarkui.js, benchsettle.js, benchstats.js.
- **Aanbeveling:** Ja.
- **Bij ja:** Spelers kunnen hun pc niet meer laten doormeten; ze kiezen zelf een kwaliteitsstand of vertrouwen op automatisch.
- **Bij nee:** De benchmark wordt nagebouwd (omvang M); handig bij klachten over haperen.

## 9. Mogen kleine vangnetten en visuele correcties van de oude versie vervallen tot iemand het in beeld mist?

- **Antwoord eigenaar (28-12):** Ja, met een beeldronde.
- **Gaat over** (11 registerregels): Boot in de opening op het water, doorsteken in interieurs, gebaren die een keer spelen, golficonen, rompvorm, geluidsniveaus per muziekstuk, dubbel water, opruimen van dubbele voertuigen en kapotte posities. Een deel is nog niet in beeld bekeken.
- **Voorbeelden:** Dubbele voertuigen periodiek opruimen; Grens op diermodelschaal uit netwerkberichten; Verre eigen voertuigen laten inslapen; NaN-posities uit lijsten opruimen.
- **Modules:** dedupeguard.js, dierschaal.js, eigenslaap.js, finitesweep.js, gestureonce.js, golficons.js, interiorcutshader.js, introwater.js, scenariolevels.js, torsoshape.js, waterdupes.js.
- **Aanbeveling:** Ja, met een beeldronde: wat dan fout oogt wordt een bug.
- **Bij ja:** Er kunnen kleine zichtbare of hoorbare foutjes zijn die pas bij het spelen opvallen.
- **Bij nee:** Alles eerst een voor een nakijken en waar nodig nabouwen voor de release (samen omvang M).

## 10. Mag de eis van een LOD-register per model vervallen?

- **Antwoord eigenaar (28-12):** Ja, het LOD-register vervalt.
- **Gaat over** (1 registerregels): Het register met 2 tot 3 detailniveaus per model. Godot en de baker regelen detail op afstand zelf.
- **Voorbeelden:** Register van LOD-niveaus per model.
- **Modules:** lodregistry.js.
- **Aanbeveling:** Ja, zolang de prestatiedoelen gehaald worden.
- **Bij ja:** Geen controle meer dat elk model lichtere versies heeft; zware modellen vallen pas op in de fps-meting.
- **Bij nee:** Register en niveaus worden overgenomen en gecontroleerd in de baker (omvang M); mogelijk betere fps op zwakke pc's.

## 11. Mag de baker voorlopig JavaScript uit game/js blijven draaien?

- **Antwoord eigenaar (28-12):** Nee: de bouwstap wordt omgezet, weg van game/js.
- **Gaat over** (geen "niet-overgenomen"-regels): De bouwstap die de Godot-wereld, voertuigen, kleding, interieurs, verhaal en iconen maakt, laadt modules uit game/js via Node. Dit is geen registerregel maar geldt voor het bouwen (scenery_export, hero_export, kit_export, godot/tools/*-bake, story). De speler merkt er niets van.
- **Aanbeveling:** Ja, voorlopig; game/js niet verwijderen. Later per exporter omzetten of de uitvoer als vaste data bewaren.
- **Bij ja:** Node en game/js blijven nodig om te bouwen. Een wijziging in game/js kan de Godot-wereld veranderen.
- **Bij nee:** De bouwers moeten naar C# of naar bevroren databestanden voordat game/js weg kan (omvang L).

## 12. Trailermontage (beantwoord)

- **Antwoord eigenaar (28-12):** Nee: de trailertooling wordt nu gebouwd.
De eigenaar heeft besloten het opnamegereedschap in Godot te bouwen (`godot/scripts/trailer.sh`). Wat van de oude montage
nog niet is overgezet staat in het register bij trailer.js, trailerplan.js en trailerprops.js.

## 13. Mag techniek die alleen bij de browser of de JavaScript-code hoort vervallen?

- **Antwoord eigenaar (28-12):** Ja.
- **Gaat over** (70 registerregels): Prestatietrucs voor three.js, workers, WebGL, HTML en DOM, browsercaches en interne hulpcode. Godot en C# regelen dit zelf.
- **Voorbeelden:** Ongebruikte gemeenschappelijke statemachinevorm; Wachtrij voor tegeldecodering als de webworker wegvalt; Teller van contextverlies; Wanneer de routegraaf opnieuw gebouwd mag worden.
- **Modules:** bewegingmachines.js, decodequeue.js, gpuherstelinfo.js, graphgate.js, htmlescape.js, hudcache.js, interiorportals.js, itemthumbblank.js, jsoncache.js, latehooks.js, lifecycle.js, lightpatch.js, linkpoll.js, lodkit3d.js, lodsimplify.js, lookseed.js, loopbaanhandelnet.js, lrucache.js, mapcache.js, minimapcadence.js, missiestart.js, missionplace.js, missionquery.js, multiplayervoorspel.js, net/ipctransport.js, opslaglezen.js, overlayhold.js, paneuv.js, parkedfade.js, parkedprebuild.js, parkedsyncguard.js, pathribbonwatch.js, pedconst.js, pedgeom.js, pghost.js, placementurgency.js, popstagger.js, programwatch.js, prompttick.js, pubstatic.js, railbudget.js, readysensors.js, rebuildgate.js, ritwarm.js, roadbudget.js, savecheck.js, scene/raychunks.js, scene3d/statichold3d.js, scene3d/variantcatalog3d.js, scenerest.js, setlights.js, sim/transfer.js, sim/worker.js, sim/workerhost.js, simambient.js, simbridge.js, simcontract.js, simhandover.js, simhost.js, simkernel.js, simkernelbridge.js, simworker.js, simworld.js, statemachine.js, stopconventie.js, tegelsplit.js, tickbudget.js, ttlcache.js, util.js, worldscale.js.
- **Aanbeveling:** Ja.
- **Bij ja:** Niets zichtbaars; blijkt iets toch nodig (bijvoorbeeld bij haperen), dan wordt het een gewone bug.
- **Bij nee:** Per module uitzoeken of er een Godot-tegenhanger nodig is; veel werk zonder winst voor de speler.

## 14. Mogen de onderdelen van de oude desktopschil (Electron) vervallen?

- **Antwoord eigenaar (28-12):** Ja.
- **Gaat over** (10 registerregels): Beveiligingsbeleid van de webpagina, app-server, cache, berichtenbewaking en opstartschakelaars.
- **Voorbeelden:** beveiligingsbeleid voor de webpagina (CSP); bewaking van berichten tussen pagina en app; cache van de app-server; foutmeldingen van de app-server.
- **Modules:** desktop/args.cjs, desktop/csp.cjs, desktop/externurl.cjs, desktop/gpuevents.cjs, desktop/gpuflags.cjs, desktop/httpcache.cjs, desktop/ipcguard.cjs, desktop/preload.js, desktop/servefout.cjs, desktop/steamflags.cjs.
- **Aanbeveling:** Ja.
- **Bij ja:** Geen verlies voor spelers; opstartschakelaars van de oude app werken niet meer.
- **Bij nee:** Gewenste schakelaars of meldingen moeten per stuk in Godot worden nagebouwd (S per stuk).

## 15. Mag ontwikkel- en controlegereedschap van de JavaScript-versie achterblijven?

- **Antwoord eigenaar (28-12):** Ja, het oude gereedschap mag achterblijven, maar een bot die het hele spel speelt en problemen zoekt is verplicht.
- **Gaat over** (48 registerregels): Spelbot, audits, meet- en diagnosepanelen, testmenu, previews en designgalerij.
- **Voorbeelden:** Register van ruisgeluiden; Geluidsdiagnose voor foutmeldingen; Testcontrole op zwarte beelden; Geluidsmeting voor de spelbot.
- **Modules:** audio/ruisbronnen.js, audiodiag.js, blackframe.js, botaudio.js, botlogic.js, camjumplog.js, coopstatus.js, cutpreview.js, cutpreviewui.js, desktop/devtools.js, desktop/testvisible.cjs, ds-galerij.js, entrancecheck.js, game/cutpreview.html, game/ds-galerij.html, interioraudit.js, interiorcensus.js, interiorminimum.js, invariantpanel.js, invariants.js, invariantslive.js, invariantswatch.js, leakwatch.js, losbudget.js, memwatch.js, missioncurve.js, modelquality.js, multiplayerlaunchtiming.js, padscreens.js, passagecheck.js, pathbudget.js, playerapi.js, profileoverlay.js, randaudit.js, ringcheck.js, runsummary.js, scene3d/census3d.js, sfx/sfxlist.js, sfx/sfxtest.js, spotcheck.js, stappenklok.js, storydev.js, storyjump.js, streekaudit.js, terrainaudit.js, testmenu.js, testmenulogic.js, underpasswatch.js.
- **Aanbeveling:** Ja; de Godot-port heeft eigen tests en opdrachtregelopties.
- **Bij ja:** Sommige controles (invarianten, ingangen, hoogte) draaien alleen nog op de JavaScript-wereld; fouten in de Godot-versie vangen ze niet.
- **Bij nee:** De gewenste controles worden in C# herbouwd (M tot L).

## 16. Mag de mijlpalentabel van de speelduurtest vervallen?

- **Antwoord eigenaar (28-12):** Blijft als registerregel staan; niets gebouwd.
- **Gaat over** (1 registerregel): data per hoofdstuk die alleen een test van de speelduur gebruikt.
- **Modules:** chaptermilestones.js.
- **Aanbeveling:** Ja; de speler merkt er niets van.
- **Bij ja:** Niets verandert in het spel.
- **Bij nee:** De tabel en de test komen in C# (S).

## 17. Mag het wachtscherm bij wegvallen vervallen?

- **Antwoord eigenaar (28-12):** Nee: er is een wachtscherm met een groepskeuze om te pauzeren. Gebouwd.
- **Gaat over** (2 registerregels): het scherm en de pauze als een medespeler wegvalt.
- **Modules:** coophold.js, coopoverlay.js.
- **Aanbeveling:** Ja; een gast verbindt vanzelf opnieuw en de wereld loopt door.
- **Bij ja:** Niemand wacht op een scherm als iemand wegvalt.
- **Bij nee:** Er komt een wachtscherm met een groepskeuze om te pauzeren (M).

## 18. Mogen de zenderrij bij Instellingen en de open/dicht-stand van de herinneringskaart vervallen? (deel 4)

- **Antwoord eigenaar (28-12):** "Radiozender wil ik altijd kunnen kiezen in de game zelf." Gebouwd: in het wiel (ook te voet) en bij Instellingen > Geluid. De stand van de herinneringskaart blijft zoals hij is.
- **Gaat over** (2 registerregels): de zenderkiezer bij Instellingen > Geluid en de stand die menu en telefoon opvragen terwijl de kaart "Waar waren we?" openstaat.
- **Modules:** radiokeuze.js, recapstate.js.
- **Aanbeveling:** Ja; de zender kies je in het voertuig (toetsen, wiel, zenderkaart) en de kaart laat de wereld doorlopen.
- **Bij ja:** Buiten een voertuig kun je geen zender vooraf kiezen.
- **Bij nee:** Een zenderrij bij Instellingen en een kaart die de wereld pauzeert worden gebouwd (S).

## 19. Mag op bezoek in het safehuis van een medespeler vervallen?

- **Antwoord eigenaar (28-12):** Nee: safehuizen krijgen een kamer en je kunt er op bezoek. Gebouwd.
- **Gaat over** (1 registerregel): Samen spelen, langsgaan in het veilige huis van een ander.
- **Modules:** coophuizen.js.
- **Aanbeveling:** Ja; safehuizen hebben in de Godot-versie geen binnenkant.
- **Bij ja:** Spelers zien elkaar buiten en in de gedeelde plekken; er is geen huisbezoek.
- **Bij nee:** Safehuizen krijgen eerst een eigen kamer, daarna bezoek (M).

## 20. Komt de vrachtketen over water later?

- **Antwoord eigenaar (28-12):** Nu: de vrachtketen met het vervoeren van elkaars lading, ook over water. Gebouwd.
- **Gaat over** (1 registerregel): een lading van een medespeler zelf over water varen.
- **Modules:** binnenvaartketen.js.
- **Aanbeveling:** Ja, later, als de vrachtketen tussen spelers er is.
- **Bij ja:** Eerst de keten over de weg en het water (M).
- **Bij nee:** Handel tussen spelers blijft beperkt tot oogst en snacks.

## 21. Mag de teller van ontdekte voertuigen in de garage vervallen?

- **Antwoord eigenaar (28-12):** Nee: de teller "x van y ontdekt" komt er. Gebouwd.
- **Gaat over** (1 registerregel): de garage die in JavaScript alleen bekende voertuigen toont, met "x van y ontdekt".
- **Modules:** garageknown.js.
- **Aanbeveling:** Ja; de Godot-garage toont alleen eigen voertuigen, dus er lekt niets vooraf.
- **Bij ja:** Er is geen verzameldoel voor voertuigen.
- **Bij nee:** Een ontdektlijst per speler met teller wordt gebouwd (S).

## 22. Mag de vervallen rondvaartachtervolging van missie 8 achterblijven? (deel 4)

- **Antwoord eigenaar (28-12):** Blijft als registerregel staan; niets gebouwd.
- **Gaat over** (1 registerregel): de oude missie "Alles klopt, behalve de papieren", die in de JavaScript-versie zelf al uit het verhaal is gehaald.
- **Modules:** rondvaartchase.js.
- **Aanbeveling:** Ja; de missie is niet meer te spelen en de rondvaartklus bestaat als bijbaan.
- **Bij ja:** Geen verlies voor spelers.
- **Bij nee:** De achtervolging wordt als losse activiteit gebouwd (M).

## 23. Mag de voorselectie op de startkaart en bij Samen spelen vervallen?

- **Antwoord eigenaar (28-12):** Ja, de voorselectie vervalt.
- **Gaat over** (2 registerregels): Onthouden of je de vorige keer Alleen of Samen koos, en als wat.
- **Aanbeveling:** Ja.
- **Bij ja:** Je kiest elke keer zelf; het titelscherm toont beide knoppen.
- **Bij nee:** De laatste keuze krijgt de focus op het titelscherm (S).

## 24. Mogen kleine onderdelen van een oude save achterblijven?

- **Antwoord eigenaar (28-12):** Nee: alle kleine onderdelen van een oude save gaan mee. Gebouwd.
- **Gaat over** (7 registerregels): Plaatsnaam van een opslagplek, context en binnenvlag, volgorde in de garage, duifrecords, gehoorde dagfragmenten, ids van oude netwerkbeloningen, de gezien-vlag van de kaart Nieuw verhaal.
- **Aanbeveling:** Ja. Geld, bezit, voortgang en stad gaan wel mee.
- **Bij ja:** Een dagfragment kan een keer terugkomen; duifrecords beginnen op nul.
- **Bij nee:** Per onderdeel een opslagplek en een import (S per stuk).

## 25. Mag de schakelaar voor de lichtproef vervallen?

- **Antwoord eigenaar (28-12):** Blijft als registerregel staan; niets gebouwd.
- **Gaat over** (1 registerregels): Gebakken licht aan of uit; in de oude versie een proef die standaard uit stond.
- **Aanbeveling:** Ja, Godot bakt de grondschaduw altijd.
- **Bij ja:** De schaduw in de grond staat altijd aan.
- **Bij nee:** De baker schrijft de schaduw apart en de tegel kan hem uitzetten (M).

## 26. Mag de eigen Windows-installer vervallen?

- **Antwoord eigenaar (28-12):** De Windows-installer blijft (eis voor 0.75.0); hij komt uit de releasepijplijn.
- **Gaat over** (1 registerregels): De installer (NSIS) naast de zip en de losse exe.
- **Aanbeveling:** Ja; de map uitpakken of via Steam installeren.
- **Bij ja:** Geen snelkoppeling in het startmenu buiten Steam.
- **Bij nee:** Er komt een installerscript (S) en een download van het installerprogramma.

## 27. Mag de uitnodigingslink gde:// vervallen?

- **Antwoord eigenaar (28-12):** Nee: de link komt er. Gebouwd voor Windows, Linux en macOS; Android wacht op een gradle-build. Nog niet op een toestel geprobeerd.
- **Gaat over** (1 registerregels): Op een link klikken opent het spel en doet mee.
- **Aanbeveling:** Ja.
- **Bij ja:** Je plakt de code bij Samen spelen.
- **Bij nee:** Het spel leest de link en registreert gde:// in het besturingssysteem (S tot M).

## 28. Blijven de Steam-bestanden bij het bestaande script?

- **Antwoord eigenaar (28-12):** Steam later.
- **Gaat over** (3 registerregels): De vdf-bestanden voor uploaden, Steam Input en de prestatietabel.
- **Aanbeveling:** Ja, tot er een Steam-id is.
- **Bij ja:** Geen Steamworks in het spel; de controller werkt wel.
- **Bij nee:** Er komt een Steamworks-koppeling in C# (M), met een externe bibliotheek.

## 29. Mogen de aparte trekkerknoppen vervallen?

- **Antwoord eigenaar (28-12):** Nee: aftakas, hef en tanken krijgen eigen knoppen en beweging. Gebouwd.
- **Gaat over** (1 registerregels): Aftakas, hef en tanken op de trekker.
- **Aanbeveling:** Ja.
- **Bij ja:** Koppelen gaat via het actiewiel; het land bewerken gaat via het boerderijmenu.
- **Bij nee:** De handelingen en hun knoppen moeten gebouwd worden (M).

## Keuzes bij samenvoegronde 15 (ter controle)

- **Buitenspel:** er was twee keer een buitenspelregel gebouwd. Er is er nu een, die aanstaat via de moeilijkheid of via de eigen carriere.
- **Kanaalsprint:** iedereen vertrekt op het startschot; er is daar geen tijdstraf voor een valse start.
- **Werktuigen:** achter de trekker en op de boerderijschermen staan alleen de echte modellen (#1885), niet meer de blokjes.
- **Shirtpatronen:** een patroon zit alleen op de romp van het sportshirt.
