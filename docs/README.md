- [CHANGELOG-0.72-concept.md](CHANGELOG-0.72-concept.md): changelogregels voor 0.72.0 per agent, voor de coördinator naar CHANGELOG.md overgenomen
- [BEELD-QA-29-11-ui.md](BEELD-QA-29-11-ui.md): beeldcontrole van menu's, HUD, winkel en telefoon in het echte spel (29-11)
# Documentatie: begin hier

Welkom in de documentatie van GDE Groningen. Deze pagina is de ingang: per map één regel en
daaronder een alfabetische lijst van alle losse documenten. **De regels staan in de specs, niet
in de losse docs** (`.specs-fire/standards/`); een doc hier is uitleg, naslag of geschiedenis en
verwijst bovenaan naar zijn spec. Wijkt een doc af van de code, dan is de doc de fout.

## Begin hier

| Wil je... | Lees |
|---|---|
| weten wat je in het spel kunt doen (voor spelers) | [SPELERSGIDS.md](SPELERSGIDS.md) |
| weten hoe je het spel bouwt en draait | [../godot/README.md](../godot/README.md) (de oude versie: [ONTWIKKELEN.md](ONTWIKKELEN.md)) |
| weten hoe je test | [TESTEN.md](TESTEN.md) en [AGENTS.md](../AGENTS.md#testen) |
| een release maken | [RELEASEN.md](RELEASEN.md), [PUBLICATIECHECKLIST.md](PUBLICATIECHECKLIST.md) |
| de publicatie of 1.0 voorbereiden | [1.0-TRACK.md](1.0-TRACK.md), de actuele checklist van de eigenaar in [PUBLICEREN.md](PUBLICEREN.md#checklist-10-wat-de-eigenaar-nog-zelf-doet-stand-13-12-2026-0700) |
| een scene laten fotograferen in Actions (zonder eigen Electron) | [ACTIONS.md](ACTIONS.md) (Beeldservice) |
| de canonieke regels van een systeem | [.specs-fire/standards/](../.specs-fire/standards/) (wereld, mechanica, verhaal, multiplayer, ui-taal, publicatie) |
| het verhaal, de personages en de scripts | [verhaal/README.md](verhaal/README.md) |
| de architectuur in één kaart | [../ARCHITECTURE.md](../ARCHITECTURE.md) |
| iets uit het verleden terugzoeken | [archief/](archief/) (met archiefkop en "vervangen door") |

De werkafspraken en de constitutie staan in [../AGENTS.md](../AGENTS.md); die wint bij twijfel.

**Het JavaScript-spel is uit main** ([ADR 0123](../.specs-fire/standards/adr/0123-javascript-spel-uit-main.md)); het spel
staat in [../godot/](../godot/README.md). Documenten over `game/js`, `desktop/`, `android/`, Electron of de oude
webversie zijn geschiedenis; de code daarvan staat in de git-geschiedenis.

## Mappen

| Map | Wat erin staat |
|---|---|
| [verhaal/](verhaal/) | het verhaal, de scripts, de stijlgids, de TTS- en vertaaldocumenten (zie de eigen ingang) |
| [missies/](missies/) | het AAA-upgradeplan voor alle missies: rubriek, scores, bouwstenen en uitvoeringsplan ([AAA-UPGRADEPLAN.md](missies/AAA-UPGRADEPLAN.md)) en de bouwstenen voor de missie-agents ([BOUWSTENEN.md](missies/BOUWSTENEN.md)) |
| [steam/](steam/) | winkelpagina, trailer-cut en beelden voor Steam |
| [youtube/](youtube/) | kanaalteksten, trailerscripts, thumbnails en beelden |
| [showcase/](showcase/) | beelden en tekst voor presentatie en portfolio |
| [screenshots/](screenshots/) | schermafbeeldingen (geen documentatie) |
| [archief/](archief/) | oude plannen en reviewverslagen, met datum en "vervangen door …" |

## Alle losse documenten

| Document | Waar het over gaat |
|---|---|
| [FILMBIJBEL.md](<FILMBIJBEL.md>) | Naslag. Algemene vakbijbel voor film en verhaal: scène, dialoog, humor, romantiek, beeld, pacing en kaarten, met bronnen. Projectregels staan in de verhaalbijbel en de regiedocumenten. |
| [GODOT-ASSETS-ONDERZOEK.md](<GODOT-ASSETS-ONDERZOEK.md>) | Naslag. Zeventien assets uit de Godot Asset Store beoordeeld (28-12): nut, licentie, wat we al hebben, plan op volgorde en open vragen. |
| [GODOT-AUDIO-RUIS.md](<GODOT-AUDIO-RUIS.md>) | Naslag. Welke opnamen ruis hadden, hoe ze zijn hersteld en welke opnieuw zijn ingesproken. |
| [GODOT-BAKE-ZONDER-JS.md](<GODOT-BAKE-ZONDER-JS.md>) | Naslag. De wereldbouw van Godot stap voor stap van JavaScript naar C#: inventaris en volgorde (ADR 0112). |
| [GODOT-DOORLICHTING.md](<GODOT-DOORLICHTING.md>) | Naslag. Automatische beeldcontrole van een speelbeurt in de Godot-versie: opnemen, controles, verslag en beeldbladen. |
| [issue-stand-0.75.md](<issue-stand-0.75.md>) | Stand per open issue op 29-12: klaar met bewijs, beeld ontbreekt, of nog werk. |
| [EINDREVIEW-075.md](<EINDREVIEW-075.md>) | Eindreview voor 0.75.0 (29-12): elk open issue en de gesloten bugs tegen de Godot-code, met het resterende werk in pakketten. |
| [GODOT-DEKKING-REST.md](<GODOT-DEKKING-REST.md>) | Naslag. De laatste onderdelen van de functie-inventaris en waar ze in de Godot-port zitten. |
| [GODOT-METING.md](<GODOT-METING.md>) | Naslag. De nulmeting van de Godot-versie en de beeldregressie op vaste camerapunten (#1613, #1301). |
| [GODOT-PORT-PLAN.md](<GODOT-PORT-PLAN.md>) | Concept 26-12: plan om het spel naar Godot (C#) te porten; na akkoord gaan de besluiten naar ADR's en de fasen naar GitHub. |
| [GODOT-REGRESSIE.md](<GODOT-REGRESSIE.md>) | Regressiecontrole van de Godot-port: per gesloten bug en speeltestrisico ok, hersteld of hier niet te controleren. |
| [GODOT-SERVER.md](<GODOT-SERVER.md>) | Naslag. Zelf een dedicated server hosten voor de Godot-versie: starten, instellingen en beheer. |
| [GODOT-WERKELIJKHEID.md](<GODOT-WERKELIJKHEID.md>) | Naslag. De Godot-wereld naast zomerse straatfoto's: wat is aangepast en wat nog afwijkt. |
| [GODOT-CONTROLLER-TEST.md](<GODOT-CONTROLLER-TEST.md>) | Checklist. De Godot-versie met een echte Xbox-controller nalopen, ongeveer tien minuten. |
| [GODOT-INTERIEUR-CSHARP.md](<GODOT-INTERIEUR-CSHARP.md>) | Naslag. De interieurs van de Godot-versie in C#: opbouw en wat van JavaScript is overgenomen. |
| [GODOT-MODELLEN-CSHARP.md](<GODOT-MODELLEN-CSHARP.md>) | Naslag. De modellen van de Godot-versie in C#: opbouw en wat van JavaScript is overgenomen. |
| [GODOT-KAARTICONEN.md](<GODOT-KAARTICONEN.md>) | Naslag. De beeldtaal van de iconen op de kaart en minikaart van de Godot-versie. |
| [GODOT-MODELLEN.md](<GODOT-MODELLEN.md>) | Naslag. Een bron per model: welke plekken zelf iets tekenen en wat ervoor in de plaats kwam. |
| [GODOT-WEBBUILD.md](<GODOT-WEBBUILD.md>) | Naslag. Onderzoek en proef voor een webversie van de Godot-port. |
| [GODOT-WERELDBOUW-CSHARP.md](<GODOT-WERELDBOUW-CSHARP.md>) | Naslag. De wereldbouw van de Godot-versie in C#. |
| [FLATS-ONTWERP.md](<FLATS-ONTWERP.md>) | Ontwerp. Woontorens (#1556): trappenhuis, lift, bezoeken en de eigen woning, met de voetafdruk van House of Groningen. |
| [SIM-CADANS-21-12.md](<SIM-CADANS-21-12.md>) | Naslag. Trage systemen op eigen cadans met een vaste 60-Hz-klok (#1760): tabel per systeem en wat bewust niet is omgezet |
| [ACTIONS.md](<ACTIONS.md>) | Naslag. GitHub Actions: welke workflows er zijn (release op een tag, tests in delen, wereldbouw, zware audits, rooktest op Windows), wanneer ze draaien, hoe je een release proeft en wat ze kosten (#1505) |
| [1.0-TRACK.md](<1.0-TRACK.md>) | Deze pagina bundelt wat er voor de publicatie en 1.0 lokaal is gedaan en wat alleen de eigenaar |
| [3d-model-prompts.md](<3d-model-prompts.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/ui-taal.md`](../.specs-fire/standards/… |
| [AAA-JUICE-23-11.md](<AAA-JUICE-23-11.md>) | Game feel 23-11: wat er al was en wat er bij kwam (landingen met stof, camerazakking en haptiek, voertuigdreun, snelheidsstrepen). |
| [AAA-OBJECTEN-23-11.md](<AAA-OBJECTEN-23-11.md>) | AAA-objecten 23-11: voertuigen (deurnaden, interieur, trekker-limo, auto's naar de vormtaal van een CC0-pakket), helikopter, straatmeubilair en één propregister, met voor- en nabeelden. |
| [AUDIT-SPEELBAARHEID-23-11.md](<AUDIT-SPEELBAARHEID-23-11.md>) | Audit speelbaarheid 23-11 als speler: doelbalk per stap, warps in Samen spelen, lange ritten en balans, met wat is doorgevoerd en wat open staat. |
| [AUDIT-UITERLIJK-23-11.md](<AUDIT-UITERLIJK-23-11.md>) | Audit uiterlijk 23-11 (art director): wat goedkoop of leeg oogt, en wat is opgepakt (boomkronen, gevels, daken). |
| [AUDIT-UXUI-23-11.md](<AUDIT-UXUI-23-11.md>) | UX/UI-audit 23-11: bevindingen per scherm, wat in twee rondes is doorgevoerd (componenten, inkt-tokens, laadschermen) en wat nog open is. |
| [AUDIT-VERHAAL-23-11.md](<AUDIT-VERHAAL-23-11.md>) | Redactie-audit van de speltekst 23-11: continuïteit, tics en uitleg, met meetscript en de herschreven regels. |
| [AAA-WERELD-23-11.md](<AAA-WERELD-23-11.md>) | AAA-oppimp van de wereld 23-11: bevindingen en stand, met de wolken in de hemelshader en de weerspiegeling in het water. |
| [AI-TELLS-23-11.md](<AI-TELLS-23-11.md>) | Waar lezers en publishers AI-tekst aan herkennen (met bronnen), hoe scripts/ai_tells_scan.mjs dat in de speltekst telt, de stand voor en na en wat bewust blijft. Regels: [`ui-taal.md`](../.specs-fire/standards/ui-taal.md). |
| [CUTSCENE-ISSUES-23-11.md](<CUTSCENE-ISSUES-23-11.md>) | Visuele en regievondsten in de cutscenes (23-11, twee rondes): wat er mis was in beeld, wat is opgelost en wat nog open staat. |
| [BEELD-QA-29-11-mensen.md](<BEELD-QA-29-11-mensen.md>) | Beeld-QA van de mensen in het draaiende spel (29-11): Tammo en Tessa, koptelefoon van Rikus (gerepareerd), cutscenes zonder T-pose, zwemmen, hardlopen, wat niet is bekeken. |
| [AI-TELLS-BEELD-23-11.md](<AI-TELLS-BEELD-23-11.md>) | Beeld-audit op AI-kenmerken (23-11): gevel, deur, markies, bord, bomen, straatgroen en schaal, met de meting en wat is aangepast. |
| [ART-DIRECTION.md](<ART-DIRECTION.md>) | Canonieke stijlgids voor de 3D-wereld: kleurpaletten, licht, materialen, vormen en kwaliteitsnormen, met scripts/artdirection_audit.mjs als controle. |
| [ANDROID-GODOT.md](<ANDROID-GODOT.md>) | Naslag. Testversie van de Godot-port op telefoon en Quest 3: welke bestanden en hoe je ze installeert. |
| [ANDROID.md](<ANDROID.md>) | Lokaal bouwbare debug-APK van het spel (Capacitor-WebView rond de webversie). Alleen voor testen: niets upl… |
| [ARCHITECTUUR-STAD-NAAR-TEGELS.md](<ARCHITECTUUR-STAD-NAAR-TEGELS.md>) | *Migratieplan voor issue #90, 17 oktober 2026 (stand 0.34 + Unreleased). Historisch: de migratie is |
| [BAG-LOD22.md](<BAG-LOD22.md>) | Besluit van de eigenaar: de 3D BAG-modellen (LoD 2.2: echte daken met dakkapellen, overstekken en schoorste… |
| [BOERDERIJ.md](<BOERDERIJ.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/mechanica.md`](../.specs-fire/standard… |
| [BEZIT-21-11.md](<BEZIT-21-11.md>) | Werkdocument. Onderzoek, data-audit en ontwerp van de epic Bezit: koopbare percelen en panden in de hele provincie (13.883 percelen, 370.144 panden), prijsmodel, bezit-opslag, productieketen, AI-personeel, Samen spelen en het stappenplan met werkpakketten. Gemeten met `scripts/world/percelen_audit.mjs`. |
| [BEZIT-VERIFICATIE-21-11.md](<BEZIT-VERIFICATIE-21-11.md>) | Werkdocument. Per pakket van de epic Bezit wat gebouwd en getest is en wat nog in beeld (Electron) te controleren valt. |
| [BEZIT-STAND-22-11.md](<BEZIT-STAND-22-11.md>) | Audit van de epic Bezit (#1095 tot en met #1105): matrix gedaan, gebouwd en open per pakket, Samen-regels, exploit-audit en prestaties in node. |
| [KUNST-ONTWERP.md](<KUNST-ONTWERP.md>) | Top 100 kunstwerken in de provincie (v077): selectie uit OSM en Wikidata, foto-aanpak, bouwbibliotheek met twaalf soorten en drie niveaus van detail, Kunstroute, budget, Samen spelen en wat niet is gedaan. |
| [KWALITEIT-22-11.md](<KWALITEIT-22-11.md>) | Kwaliteit en QA 22-11: fuzz- en mutatiecontrole op de kern, gevonden gaten, testsnelheid, flake-kandidaten en de zwakste dekking die overblijft. |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint 22-11, gebied kwaliteit en QA: voor en na en wat nog gecontroleerd moet worden. |
| [BOERDERIJ-VISUEEL-22-11.md](<BOERDERIJ-VISUEEL-22-11.md>) | De boerderijschermen beeld-eerst: 3D-previews, tekstmassa voor en na per scherm, wat alleen in beeld te controleren is. |
| [CHANGELOG-0.72-concept.md](<CHANGELOG-0.72-concept.md>) | Concept-regels voor de changelog van 0.72.0 (door de coördinator over te nemen), nu de vrachtwagenschakelaar. |
| [VERFIJNING-22-11-BEZIT.md](<VERFIJNING-22-11-BEZIT.md>) | Verfijnronde Bezit, boerderij, snackwagen en economie: tabel wrijving, oplossing en bewijs, wat bewust niet, wat nog in beeld bekeken moet worden. |
| [COOP-GAST.md](<COOP-GAST.md>) | Canonieke regels: [.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md). Dit docu… |
| [COOP-LOBBY-FLOW.md](<COOP-LOBBY-FLOW.md>) | De stroom van het hoofdmenu tot in de wereld bij Samen spelen: Serverbrowser, savegame-keuze, wachtkamer, kicken als stem. |
| [VERHAALBIJBEL.md](<VERHAALBIJBEL.md>) | De ene ingang tot het verhaal (#1357): kern, structuur voor 40 tot 80 uur met de stand per hoofdstuk, het eerste uur, de loopbanen, het slot in drie delen en Samen spelen. |
| [ZIJVERHAAL-SJABLOON.md](<ZIJVERHAAL-SJABLOON.md>) | Sjabloon voor een zijverhaal (#1621): omkering, hart, ding in je verzameling en een bericht van de bijfiguur. |
| [COOP-DEKKING-21-11.md](<COOP-DEKKING-21-11.md>) | Werkdocument. Audit-matrix: per systeem van de hele game de zes vragen over Samen spelen (bezit, gast, beloning, wegvallen en hostwissel, enkelspeler-aanname, dekking), gegenereerd uit scripts/coop_coverage.json. |
| [COOP-HOSTONLY-AUDIT.md](<COOP-HOSTONLY-AUDIT.md>) | Audit 13-12 (besluit eigenaar: niets alleen voor de host): wat nog alleen de host kan, per bevinding met issue; de test scripts/coop/hostonly_audit_test.mjs meldt nieuwe host-only paden. |
| [SAMEN-SWEEP-22-11.md](<SAMEN-SWEEP-22-11.md>) | Werkdocument. Samen-sweep van alles sinds v0.64.0: wat de sweep vond en herstelde, de controles en het draaiboek voor de 3-instantie-run (testbank-stappen en verwachte uitkomst), bron: sectie sweep22 in scripts/coop_coverage.json. |
| [SAMEN-VERBINDING-MEETNOTITIE.md](<SAMEN-VERBINDING-MEETNOTITIE.md>) | Werkdocument. Meetnotitie voor de verbindingsniveaus Goed, Matig, Slecht en Weg: de voorlopige drempels in samensignaal.js en wat er met een echte sessie over internet gemeten moet worden. |
| [COOP-SWEEP-21-11.md](<COOP-SWEEP-21-11.md>) | Werkdocument. Draaiboek voor de sweep: welke testbank-suites, hoeveel Electron-instanties, hoe lang. |
| [COOP-OPSLAAN.md](<COOP-OPSLAAN.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/multiplayer.md`](../.specs-fire/standa… |
| [COOP-OVERDRAGEN.md](<COOP-OVERDRAGEN.md>) | Canonieke regels: [.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md). Dit docu… |
| [COOP-TESTBANK.md](<COOP-TESTBANK.md>) | Canonieke regels: [.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md). Dit docu… |
| [CREDITS.md](<CREDITS.md>) | Iedereen die meehielp, op volgorde van bijdrage, met de meetmethode en wat de eigenaar nog moet goedkeuren. |
| [CUTSCENE-AUDIT-21-11.md](<CUTSCENE-AUDIT-21-11.md>) | Uitkomsten van de statische cutscene-linter (laag 2 van het cutscene-kwaliteitssysteem) op alle 204 cutscenes: aantallen per regel, de elf blokkerende vondsten, de 20 slechtste en wat de verhaal-lead (WP15 regie #1138, WP11 dialoogvorm #1134) moet fixen. |
| [CUTSCENE-FAALLIJST-21-11.md](<CUTSCENE-FAALLIJST-21-11.md>) | De faallijst van de cutscene-linter: wat bestaande cutscenes nu laat falen (blokkerend per regel en de belangrijke vondsten per cutscene); de release is pas groen als hij leeg of uitgezonderd is. Gemaakt met `node scripts/cutscene_lint.mjs --lijst`. |
| [CUTSCENE-ANIMATIE-20-11.md](<CUTSCENE-ANIMATIE-20-11.md>) | Werkdocument bij het idee van de eigenaar: audit van de animatie in cutscenes (bibliotheek, opbouw, tellingen per animatie, stilste scènes), het pose-clipsysteem met 47 gebaren en 11 kat-clips, de regiesjablonen, waar het is toegepast en wat niet is gezien (#955, #956). |
| [CUTSCENE-AUDIT-OPUS-21-11.md](<CUTSCENE-AUDIT-OPUS-21-11.md>) | Kwalitatieve audit van 28 cutscenes (zonder Electron): wat werkt, wat niet, top-10 verbeterpunten, humor-structuur (grappenbank), prioriteitenlijst voor verhaal-epic (#1138, #1134, #1125). Code-lezing door Opus 5.5. |
| [CUTSCENE-REGIE-21-11.md](<CUTSCENE-REGIE-21-11.md>) | Canon. De regie-bijbel van dit spel: shot-taal, toon, ondertitels, introducties, emotie-camera, continuïteit, open-wereld regels, anti-patronen, 30 toetsbare regels (R-xx), panel-werkwijze voor humor, rol van de eigenaar. Voor makers, reviewers en eigenaar. |
| [DESIGN-AUDIT-CSS.md](<DESIGN-AUDIT-CSS.md>) | Naslag (#980, fase 1). Telling van wat de acht UI-CSS-bestanden feitelijk gebruiken (kleuren, radii, lettergroottes, ruimte) tegen [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md)… |
| [DESIGN-BEDIENING.md](<DESIGN-BEDIENING.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/ui-taal.md`](../.specs-fire/standards/… |
| [DESIGN-COMPONENTEN.md](<DESIGN-COMPONENTEN.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/ui-taal.md`](../.specs-fire/standards/… |
| [DESIGN-SAMEN-SPELEN.md](<DESIGN-SAMEN-SPELEN.md>) | How the UI of Samen spelen (multiplayer) looks and behaves, and what every new screen has to answer about i… |
| [DESIGN-SCHULD.md](<DESIGN-SCHULD.md>) | Where the code differs from [DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md) and its detail pages, found by reading… |
| [DESIGN-AUDIT-UI-21-11.md](<DESIGN-AUDIT-UI-21-11.md>) | Inventaris van alle UI die nog niet via het designsysteem loopt (issue #1064): aantallen voor en na, wat is omgezet, wat bewust blijft en wat een beeldverificatie vraagt. |
| [DESIGN-STAND-21-11.md](<DESIGN-STAND-21-11.md>) | Stand per issue van het designsysteem-epic (#991 tot #1006) op 21-11: gedaan met bewijs, open en volgende stap. |
| [HUD-TYPO-21-11.md](<HUD-TYPO-21-11.md>) | Typografische schaal van de HUD-kaarten: vijf rollen, audit van alle kaarten en wat de test bewaakt. |
| [DIALECT-CONTROLE.md](<DIALECT-CONTROLE.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/ui-taal.md`](../.specs-fire/standards/… |
| [EIGENAAR-ACTIELIJST.md](<EIGENAAR-ACTIELIJST.md>) | Eén blok per eigenaar-issue: wat de eigenaar doet, wat er in de repo klaarstaat en wat een agent niet mag of kan. |
| [ELECTRON-RONDE-19-12.md](<ELECTRON-RONDE-19-12.md>) | Draaiboek voor de grote Electron-ronde aan het eind van de bouwgolf v0.77: staging, sloten, smoke en verhaaltest, spelbot, Samen spelen, perf-A/B, beelden, releasegate-volgorde en de afvinklijst van de squads (#1460). |
| [ELECTRON-RONDE-20-12.md](<ELECTRON-RONDE-20-12.md>) | Rapport van de Electron-ronde van 20-12: wereldbouw, Samen spelen, rooktest en fps-meting van integratie-0.75. |
| [PERF-METING-20-12.md](<PERF-METING-20-12.md>) | Prestatiemeting 20-12: hitches, roadsigns-generator, bloom als eerste noodtrede en het voetgangersplan. |
| [PERF-ANALYSE-21-12.md](<PERF-ANALYSE-21-12.md>) | Analyse 21-12: waarom de 30-fps-norm niet gehaald wordt, de ijking van de throttle (1,32x) en een plan in drie lagen. |
| [PERF-RENDER-21-12.md](<PERF-RENDER-21-12.md>) | Renderkant voor 60 fps (21-12, #1759): goedkoop Lambert-materiaal voor verre gebouwen op Midden en Laag, wat bewust niet is gebouwd en de punten voor een beeldcheck. |
| [PERF-WORKER-HAALBAARHEID-17-12.md](<PERF-WORKER-HAALBAARHEID-17-12.md>) | Haalbaarheid van tegelstreaming in een Web Worker (#1460), met de metingen van drop- en rebuildredenen. |
| [FARMING-AUDIT-20-11.md](<FARMING-AUDIT-20-11.md>) | Werkdocument bij de feedback van de eigenaar: audit van de boerderij (schermen, HUD, kaart, wereld), het ontwerp van de lus en de veldstanden, wat er is gebouwd en wat niet (#985, #980). |
| [FARMING-SAMEN.md](<FARMING-SAMEN.md>) | Farming samen: audit van wat een speler alleen en samen kan op het erf, de maatschap, samen werken aan één veld per vak, machines delen, een gast die zelf start (B13), zomerkalender en wat in Electron nog bekeken moet worden (#1476, #1005, #1438). |
| [FARMING-SPEELRONDE-20-11.md](<FARMING-SPEELRONDE-20-11.md>) | Verslag van een speelronde over de hele boerderijlus (beeldbank, 1280x720): wat is gefixt (water op de rijen, dubbele kaart, HUD-overlap, toestand per veld, pin ver uitgezoomd), wat niet en wat niet gezien is (#985, #980). |
| [KEYS-AUDIT-20-11.md](<KEYS-AUDIT-20-11.md>) | Naslag (#1003, #985). Telling van toets-iconen, tekstkeycaps en zinnen met toetsnamen per scène, met toetsenbord en controller, en wat is omgezet. |
| [KEYCAP-MAAT-21-11.md](<KEYCAP-MAAT-21-11.md>) | Naslag en ontwerpbesluit (#1075). Toetsplaatjes als inline zetwerk: maat als factor van de tekst, uitlijning uit de fontmetrics, nowrap-eenheden, voor/na per context en de beeldchecks die nog nodig zijn. |
| [KAART-POPUPS-21-11.md](<KAART-POPUPS-21-11.md>) | Ontwerp en onderzoek van de kaartpopups: de flow van kaartklik tot reis, de vervoerswijzen met kosten, duur en redenen, de toets IN de knop, de invoerkaart per apparaat, het navigatiepatroon en de beelden die nog te controleren zijn. Spec: ui-taal.md. |
| [KAART-DECLUTTER-21-11.md](<KAART-DECLUTTER-21-11.md>) | Declutter van kaartplekken per zoom: regels voor groepen, minimale afstand, maxima per beeld en prioriteit (horeca op zoom 6). Spec: ui-taal.md. |
| [LIGHT-SIMS-AUDIT-20-11.md](<LIGHT-SIMS-AUDIT-20-11.md>) | Werkdocument bij de feedback van de eigenaar over de light sims: inventaris en keuze van vijf (hengelen eerst), per sim de audit, wat er is gebouwd (gedeelde HUD-strook, wereldfeedback, uitleg) en wat niet (#985, #980). |
| [GEBIEDEN.md](<GEBIEDEN.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/wereld.md`](../.specs-fire/standards/w… |
| [GELUID.md](<GELUID.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/mechanica.md`](../.specs-fire/standard… |
| [IARC-ANTWOORDEN.md](<IARC-ANTWOORDEN.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standar… |
| [AUDIT-FIXES-13-12.md](<AUDIT-FIXES-13-12.md>) | Naslag. Audit-fixes 13-12 (golf 3, p26): wat gerepareerd is na de veiligheids- en robuustheidsaudit. |
| [INTEGRATIE-STAND-13-12.md](<INTEGRATIE-STAND-13-12.md>) | Overdracht. Integratiestand 13-12 van branch integratie-0.73: wat erin zit, wat getest is en wat open staat. |
| [PERF-AUDIT-FIXES-13-12.md](<PERF-AUDIT-FIXES-13-12.md>) | Naslag. Prestatie-audit 13-12 (golf 3, p27): reparaties, de tellingen en de ruis van de Electron-meting. |
| [INBREKEN.md](<INBREKEN.md>) | Ontwerp en naslag. Inbreken in woningen (#1401, ADR 0068): een woning op slot openen met een lockpickbalkje, de regels en de koppeling met interieurs. |
| [MERGE-NOTITIES-13-12.md](<MERGE-NOTITIES-13-12.md>) | Naslag. Wat de merge-agent bij het samenvoegen van de squadbranches in integratie-0.73 besloot of liet staan (13-12). |
| [MERGELOG-19-12.md](<MERGELOG-19-12.md>) | Naslag. De tweede merge-ronde van v077 in integratie-0.74 (19-12): keuze per conflictbestand, wat na de merges rood werd en hoe het is opgelost, aandachtspunten voor de derde ronde. |
| [ONGEBRUIKT-19-12.md](<ONGEBRUIKT-19-12.md>) | Naslag. Wat gebouwd is maar niet gebruikt wordt (19-12): cijfers van `scripts/ongebruikt_audit.mjs`, per systeem het besluit (aansluiten, weggooien of uitgesteld) en het uitvoeringsplan voor de nog niet gemerged branches. |
| [MUZIEKBRIEF-AKTE4-C19.md](<MUZIEKBRIEF-AKTE4-C19.md>) | Muziekaanvraag C19 voor de eigenaar: de Elf Bruggen, één maat, elf slagen (akte 4, M17, #1128). |
| [golf3-p31-STAND.md](<golf3-p31-STAND.md>) | Overdracht. Stand van de CI-triage van de rode Tests-run op ci/integratie (pakket 31): wat gerepareerd is en wat nog rood staat. |
| [golf12-samen-a-STAND.md](<golf12-samen-a-STAND.md>) | Overdracht. Stand van golf 12, samen-a: Samen spelen, niets alleen voor de host (14-12). |
| [golf12-samen-b-STAND.md](<golf12-samen-b-STAND.md>) | Overdracht. Stand van golf 12, samen-b: Samen spelen voor elke speler speelbaar (14-12). |
| [golf12-techniek-STAND.md](<golf12-techniek-STAND.md>) | Overdracht. Stand van golf 12, techniek: platformnaam, saveexport en de overige techniekissues (14-12). |
| [golf14-restant-STAND.md](<golf14-restant-STAND.md>) | Overdracht. Stand van golf 14, restant: dagwissel, loonstapel, inbraakquotum, laden en normdekking (14-12). |
| [golf15-verificatie-STAND.md](<golf15-verificatie-STAND.md>) | Overdracht. Verificatieronde golf 15 (14-12): zware wereldchecks, Electron-verhaaltest, beeldscenes, elfbruggenrace en woonboten echt gevaren. |
| [golf12-toestand-STAND.md](<golf12-toestand-STAND.md>) | Overdracht. Stand van golf 12, toestand: tijd, dag, verkeer en wachtscherm voor elke speler (14-12). |
| [golf12-vaarbugs-STAND.md](<golf12-vaarbugs-STAND.md>) | Overdracht. Stand van golf 12, vaarbugs: de elfbruggenrace (#1699) en de woonboot (#1700). |
| [golf13-huizen-STAND.md](<golf13-huizen-STAND.md>) | Overdracht. Stand van golf 13, huizen: woningkaart en woningbord (#1409), vervolg op golf 10. |
| [golf13-inbreken-STAND.md](<golf13-inbreken-STAND.md>) | Overdracht. Stand van golf 13, inbreken (#1401): buurtreactie en Samen spelen. |
| [golf14-ui-wereld-STAND.md](<golf14-ui-wereld-STAND.md>) | Overdracht. Stand van golf 14, ui en wereld (#1552, #1554, #1509, #1201, #1076, #917): wat er al staat, wat beeld vraagt. |
| [INPUT-LATENTIE.md](<INPUT-LATENTIE.md>) | Meetmethode en budget voor input-latentie (toets tot eerste frame met positieverandering), met de gemeten p50/p95. |
| [INCLUSIEVE-TAAL.md](<INCLUSIEVE-TAAL.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/ui-taal.md`](../.specs-fire/standards/… |
| [INVULBLAD-EIGENAAR.md](<INVULBLAD-EIGENAAR.md>) | Stand: 19 oktober 2026. Niets is verstuurd, geüpload of ingesteld. Dit blad |
| [INTOCHT.md](<INTOCHT.md>) | De intocht na een verovering: wachtrij, acht scènes, terugkijken en de host-only-regel (#704). |
| [ISSUES-STAND-22-11.md](<ISSUES-STAND-22-11.md>) | Werkdocument. Stand van de issues op 22-11: aantallen per label en bordkolom, de 12 milestones, de epics en wat op de eigenaar wacht. |
| [ISSUES-OPSCHONING-21-11.md](<ISSUES-OPSCHONING-21-11.md>) | Werkdocument. Wat de issue-opschoning van 21-11 sloot, labelde en open liet, met sluitkandidaten, top-10 bugs en wensen en de eigenaar-lijst. |
| [ISSUES-SLUITEN-21-11.md](<ISSUES-SLUITEN-21-11.md>) | Werkdocument. Per issue het besluit en het bewijs van de controle van de 105 sluitkandidaten van 21-11: gesloten, hertest, wacht-beeld of nog niet af. |
| [KAART-GEBIEDEN-20-11.md](<KAART-GEBIEDEN-20-11.md>) | Kaart en minikaart: kleuren uit de ds-tokens (`kaartkleuren.js`) en de vier gebiedstoestanden (onzichtbaar, zichtbaar, bezig, veroverd). Naslag; de kaartregels staan in de specs wereld en ui-taal. |
| [KANALEN.md](<KANALEN.md>) | Input voor #92 (minder ruis, meer visuele communicatie), uit #104 (één planner). Dit bestand wordt gemaakt… |
| [MELDINGEN-21-11.md](<MELDINGEN-21-11.md>) | Meldingen: inventaris van alle tijdelijke meldingen, de vier duurklassen (4, 6, 9, 10 s), het aflopende balkje, pauze en hover, en het besluit voor Beweging beperken. Naslag bij DESIGN_SYSTEM.md en ui-taal.md. |
| [LEEFTIJD.md](<LEEFTIJD.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standar… |
| [LEGAL-AI-ASSETS.md](<LEGAL-AI-ASSETS.md>) | Dit is geen juridisch advies. Het is een leesverslag door een AI-assistent |
| [LICENTIES.md](<LICENTIES.md>) | Stand van 3 oktober 2026. Dit is een inventaris en een advies, geen |
| [LOOPBAAN.md](<LOOPBAAN.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/mechanica.md`](../.specs-fire/standard… |
| [RANKMOMENTS.md](<RANKMOMENTS.md>) | Gedeelde haak voor een verhaalmoment bij een rangstijging van een loopbaan: hoe loopbaantaken een moment aanmelden (id, loopbaan, rang, scène, voorwaarde), wanneer het speelt en wat het per speler onthoudt (R1, B1). |
| [MERKENCHECK.md](<MERKENCHECK.md>) | Datum: 17 oktober 2026. Geen juridisch advies. |
| [MERKENREGISTER.md](<MERKENREGISTER.md>) | Stand: 18 oktober 2026. Dit register hoort bij de constitution in |
| [MOBIEL-RAPPORT.md](<MOBIEL-RAPPORT.md>) | Gemeten en bekeken in Electron met Chromium-apparaatemulatie (`--emulate-mobile`, touchbediening geforceerd… |
| [MISSIEFEEDBACK.md](<MISSIEFEEDBACK.md>) | Het ene missiefeedback-component (doel, voortgang, wat nu, waarom wachten, de maat) voor missies, bijbanen en minigames, hoe je je sim aansluit, de voorbeelden padel (cooldown mag een stap niet blokkeren) en de soepkoerier, en wat open staat (#1544, #1546). |
| [MISSIEBALANS.md](<MISSIEBALANS.md>) | Branch-aware missiecurve, uitschieters en de ontwerpregel voor lange/korte missies (#829). |
| [MULTIPLAYER-VISIE.md](<MULTIPLAYER-VISIE.md>) | De visie van de eigenaar (besluiten van 23-10, 24-10 en 6-11), op één plek. In gesprekken zeggen we multipl… |
| [MUZIEK.md](<MUZIEK.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/mechanica.md`](../.specs-fire/standard… |
| [MUZIEK-FLOW-30-11.md](<MUZIEK-FLOW-30-11.md>) | Muziek uit Google Flow Music (30-11): nieuwe themesong, naadloze menu-loop, trailermuziek en acht radionummers, per zender, met niveaumeting en repo-groei; niets beluisterd. Geen Binnenkort-zenders meer. |
| [MUZIEK-GEBRUIK-20-11.md](<MUZIEK-GEBRUIK-20-11.md>) | Alle muziekbestanden van de eigenaar en waar ze in het spel spelen (20-11). |
| [MUZIEK-VOETBAL-22-11.md](<MUZIEK-VOETBAL-22-11.md>) | Voetbalmuziek (22-11): de set, teksten en stijlprompts, wat gemaakt is en wat alleen als prompt klaarstaat, en hoe de fasekeuze werkt. |
| [MUZIEK-TE-VRAGEN.md](<MUZIEK-TE-VRAGEN.md>) | Wat aan muziek gekoppeld is (alles) en wat de eigenaar nog moet leveren; uitkomst van de audiograafcontrole (#986, #988). |
| [MUZIEK-OPDRACHT-GEMINI.md](<MUZIEK-OPDRACHT-GEMINI.md>) | Negen missiesferen met een kant-en-klare Gemini-prompt, de missies waarvoor ze zijn en hoe je een bestand toevoegt (#988). |
| [STORYRECAP.md](<STORYRECAP.md>) | Verhaalrecap, dagboek en ankerzin bij te vroege aankomst uit de eigen verhaalstand, zonder spoilers (#1363, #1393): wat de pure module doet, de Samen-regel en de koppelnotitie. |
| [RADIOWIEL-30-11.md](<RADIOWIEL-30-11.md>) | Het radiowiel zoals in GTA: een cirkel met alle zenders, Uit, het midden met wat er draait (Praatje, Reclame), kiezen met muis, stick, pijlen en aanraking, loslaten bevestigt, en de HUD-hint per apparaat. |
| [RADIO-BEDIENING-22-11.md](<RADIO-BEDIENING-22-11.md>) | De radio bedienen met alleen een controller of toetsenbord: de knop per situatie, het zenderwiel, N kort en lang, de Samen-regel en de herbinding. |
| [LUCHTVERKEERSLEIDING-29-11.md](<LUCHTVERKEERSLEIDING-29-11.md>) | Naslag van de torenmeldingen tijdens het vliegen: twee stemmen, 156 regels, triggers, wachtrij, uitzetter en de Samen-regel (lokaal per speler). |
| [RADIOZENDERS-21-11.md](<RADIOZENDERS-21-11.md>) | Ontwerp en naslag van de radiokeuze: zenders met eigen pool, anti-herhaling, de geheime zender en de Samen-regel voor een gedeeld voertuig (ADR 0046). |
| [MUZIEK-NOORDKUST-22-11.md](<MUZIEK-NOORDKUST-22-11.md>) | Muziekronde voor Radio Noordkust en Nachtjazz Radio: twaalf kustteksten en zes jazzprompts die klaarstaan voor Gemini, met de koppelstappen. |
| [MUZIEK-METAL-22-11.md](<MUZIEK-METAL-22-11.md>) | Metalzender Veenvuur FM: zendergezicht, DJ-regels, voertuigen, Samen spelen en dertien nummerprompts voor Gemini, met de stand van wat gemaakt is. |
| [ONBOARDING.md](<ONBOARDING.md>) | Doel: zien of iemand die de game niet kent in de eerste dertig minuten begrijpt wie hij is, |
| [OPSCHONEN-20-11.md](<OPSCHONEN-20-11.md>) | Opschonen van scene3d.js, missions.js en main.js (#497): wat verplaatst is naar welke module, wat bewust is overgeslagen en waarom. |
| [ONTWIKKELEN.md](<ONTWIKKELEN.md>) | Developer notes (in English, like ARCHITECTURE.md): test switches, |
| [PERF-LAADHANG-0.56.1.md](<PERF-LAADHANG-0.56.1.md>) | Onderzoek naar de melding dat 0.56.1 op sommige machines in het laadscherm bleef |
| [RENDER-STREAMING.md](<RENDER-STREAMING.md>) | Naslag bij ADR 0081: het render- en streamingbudget per laag (culling, occlusie, portalen, HLOD, streaming, regelaar), de schakelaars, de nodemeting en wat de coördinator in Electron meet. |
| [LAAD-STREAMING-LOD.md](<LAAD-STREAMING-LOD.md>) | Wat er tijdens laadschermen en daarbuiten gebeurt: fasen, streaming, LOD-ringen, vergelijking met 0.54.0 en bevindingen. |
| [LAADSCHERM-LAYOUT-22-11.md](<LAADSCHERM-LAYOUT-22-11.md>) | Het laadscherm en bootscherm zonder overlap: oorzaak, de vaste kolomstructuur, voor-en-nametingen in een echte browser en de tests. |
| [PERF-TREND-0.54-NAAR-NU.md](<PERF-TREND-0.54-NAAR-NU.md>) | Prestatietrend sinds 0.54.0: tijdlijn per tag, statische maten en vaste opwarmbudgetten. |
| [UI-FIXES-22-11-GEBIED.md](<UI-FIXES-22-11-GEBIED.md>) | Uitvoering van de UI-kritiek op het pauzemenu en de instellingen (#1257 tot #1282): per issue de oplossing en het bewijs, en wat bewust is overgeslagen. |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint fun en gameplay 22-11: rakelings-reeks, prestatie en sprongbonus, voor en na, Samen-regel en wat in beeld bekeken moet worden. |
| [UI-INVENTARIS-OUD-20-11.md](<UI-INVENTARIS-OUD-20-11.md>) | Naslag (#985, 20-11). Welke schermen buiten het menu nog donker glas en oude lettertypen droegen, wat is omgezet naar de zeefdruk en wat bewust blijft. |
| [UI-VOORSTEL-21-12.md](<UI-VOORSTEL-21-12.md>) | Voorstel met klikbaar prototype voor hoofdmenu, escape-menu en HUD: tekens en ringen in plaats van tekst en percentages, waar elke functie blijft en de bouwvolgorde. |
| [UI-REVIEW-23-12.md](<UI-REVIEW-23-12.md>) | Review 23-12: de gebouwde schermen naast het ontwerp van UI versie 2, oordeel per scherm en de zes eisen voor de bouwers |
| [UI-FIXES-22-11-winkels.md](<UI-FIXES-22-11-winkels.md>) | Per issue de oplossing en het bewijs voor de UI-kritiek op winkels, garage en Land en bedrijf (#1232 tot en met #1261). |
| [UI-KRITIEK-HARNAS-22-11.md](<UI-KRITIEK-HARNAS-22-11.md>) | Het UI-kritiekharnas: alle spelersschermen met nepdata renderen op 720p, 1080p en ui-schaal 1,5, met automatische tripwires (overlap, afkapping, contrast, focus) in index.json. |
| [UI-KRITIEK-22-11-menu.md](<UI-KRITIEK-22-11-menu.md>) | UI-kritiek op het pauzemenu (Spel, Verhaal, Loopbanen, Spullen, Garage, Boerderij, Prestaties, Instellingen, Besturing, Cheats): bevindingen per patroon P1 tot P12, top-10 en de aangemaakte issues. |
| [UI-KRITIEK-22-11-winkels.md](<UI-KRITIEK-22-11-winkels.md>) | Beoordeling van de harnasbeelden voor winkels, Spullen, Garage en Land en bedrijf: 29 bevindingen per patroon P1 tot en met P12, tripwires en top-10. |
| [UI-FIXES-22-11-GEBIED.md](<UI-FIXES-22-11-GEBIED.md>) | Gameplay- en inhoudsbugs uit de beeldrondes van 22-11 (#1187 tot #1214): per issue de oplossing, het bewijs en wat is overgeslagen. |
| [SIM-KERN-API.md](<SIM-KERN-API.md>) | De API en geheugenindeling van de sim-kern (typed arrays, volgafstand, lopers, dieren, botsing, hoogte, matrices) waar de Rust-kern op aansluit. |
| [ECHTE-DATA-STAD.md](<ECHTE-DATA-STAD.md>) | Echte data voor de stad (0.77): stadsmeubilair en bomen van de gemeente Groningen, CBS-buurtprofielen (buurtMix) en echte OSM-openingstijden; bronnen, methodes, audit en wereldbouw-commando's. |
| [WASM-KERNEN.md](<WASM-KERNEN.md>) | Rust-rekenkernen naar WASM (ADR 0076): indeling, kernen, geheugenmodel, determinisme voor Samen spelen, benchmarkwinst en wat nog niet is aangesloten. |
| [ZFIGHT-METING.md](<ZFIGHT-METING.md>) | Meting van z-fighting (#917, #919): dieptestap per afstand en near, positieve controle, wisselpixels per plek bij near 0,5, 1,5 en 2,5, en het besluit over het dynamische near. |
| [PERF-NULMETING-PRESTATIEDOEL-16-12.md](<PERF-NULMETING-PRESTATIEDOEL-16-12.md>) | Nulmeting prestatiedoel gemiddelde Steam-pc (16-12), bij ADR 0074: gemeten met perfdoel.mjs. |
| [PERF-PLEISTERS.md](<PERF-PLEISTERS.md>) | Inventaris van prestatie-pleisters sinds 0.54.0 (schadelijk, maskerend, legitiem) met oorzaken en een schrapvolgorde. |
| [PERF-CODE-21-11.md](<PERF-CODE-21-11.md>) | Code-ronde prestaties (#1015 benchmarkadvies, #1016 vooruitkijken, #1039 losse meshes): wijzigingen en meetpunten voor de eindsweep. |
| [PERF-CODE2-22-11.md](<PERF-CODE2-22-11.md>) | Code-ronde prestaties 22-11 (#1039, #1046, #1067, #1074): wat er is gedaan, wat al op main stond en de meetpunten voor de Electron-run. |
| [PERF-HAPERINGEN-12-12.md](<PERF-HAPERINGEN-12-12.md>) | Haperingen bij rijden en lopen (#1534, #1548): oorzaken (gras, meubilair, sites, interieur, geparkeerde auto's), meting voor en na en wat open staat. |
| [PERF-CODE3-22-11.md](<PERF-CODE3-22-11.md>) | Code-ronde snelheid 22-11 (#1184, #1040, #1046): kaartvragen zonder afval, bewaarde rasterlijst, benchmark-advies met proefmetingen en de meetpunten voor de Electron-run. |
| [SPRINT-22-11-SNELHEID-RENDER.md](<SPRINT-22-11-SNELHEID-RENDER.md>) | Sprint 22-11 snelheid: voor en na, en wat in beeld bekeken moet worden. |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint 22-11, snelheid van de spellogica: buslijnen, minimapsporen en wegroutes sneller met microbenchmarks, en wat in beeld bekeken moet worden. |
| [BENCHMARK-STERKE-PC-21-11.md](<BENCHMARK-STERKE-PC-21-11.md>) | Waarom de benchmark op een sterke pc (RX 9070 XT) laag uitkomt: hypotheses, wat bewezen is, wat niet, en een checklist voor de speler. |
| [OPENING-TRAILER-BENCHMARK-21-11.md](<OPENING-TRAILER-BENCHMARK-21-11.md>) | Herbouw van de opening, de verhaaltrailer (cut ontdek) en de benchmark voor DS3 en het nieuwe verhaal: besluiten, wat er is, wat niet is bekeken. |
| [OPENING-TRAILER-BENCHMARK-VERIFICATIE-21-11.md](<OPENING-TRAILER-BENCHMARK-VERIFICATIE-21-11.md>) | Draaiboek voor de Electron-sweep: wat in beeld en gehoor te controleren bij opening, trailer en benchmark. |
| [PERF-METING-2026-10-19.md](<PERF-METING-2026-10-19.md>) | Dit is de actuele meetbron voor prestaties (zie `.specs-fire/standards/mechanica.md`, |
| [PERF-BESLUITEN.md](<PERF-BESLUITEN.md>) | Bewuste prestatiebesluiten en de onderbouwing per punt. |
| [BESLUITEN-0.72.md](<BESLUITEN-0.72.md>) | De besluiten die voor release 0.72.0 zijn genomen, per issue met de reden en wat is afgewezen (pakket Sport, water en lucht: voordeelregel, ademmeter, klapperend zeil, thermiek) |
| [CHANGELOG-0.72-concept.md](<CHANGELOG-0.72-concept.md>) | De Nederlandse changelogregels voor release 0.72.0, per pakket, voordat ze onder `[Unreleased]` komen. |
| [PERF-STREAM-SOEPEL-21-11.md](<PERF-STREAM-SOEPEL-21-11.md>) | Soepeler streamen: één framebudget, bewegingsgericht vooruitladen en stabiele LOD-overgangen (#1016, #1052, #1008). |
| [VERFIJNING-22-11-VERHAAL.md](<VERFIJNING-22-11-VERHAAL.md>) | Verfijnronde 22-11 voor het verhaal en de missies: wrijving, oplossing en bewijs per verbetering, Samen-regel, wat bewust niet en wat nog in beeld moet. |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint graphics en materialen 22-11: wat voor en na is, welke test erbij hoort en wat nog in beeld bekeken moet worden (brugonderkant, anisotropie). |
| [ISSUESTAND-18-12.md](<ISSUESTAND-18-12.md>) | Issuestand 18-12: alle open issues getoetst op integratie-0.74, bouwsquads en dichtzetlijst. |
| [VERHAAL-DOORSPEELBAAR-22-11.md](<VERHAAL-DOORSPEELBAAR-22-11.md>) | Is het hele verhaal doorspeelbaar (22-11, #1121): ketenaudit en doorspeeltest per stap van de opening tot de aftitels, gevonden en gefixte blokkades, minuten per akte, Samen spelen en wat nog niet bekeken is. |
| [PERF-MEETPUNTEN-21-11.md](<PERF-MEETPUNTEN-21-11.md>) | Meetpunten voor de eindsweep over laden, opwarmen, pop-in en haperingen (#1008, #1016, #1046, #1052): commando, A-schakelaar, maat en voorgestelde grens, met een test die de verwijzingen bewaakt. |
| [GEBOUW-OP-WEG-29-11.md](<GEBOUW-OP-WEG-29-11.md>) | Gebouwen die een rijbaan overlappen (melding Dierenriemstraat): audit `scripts/world/building_on_road_audit.mjs`, uitkomst, de overkluizingen en wat niet in beeld is gezien. |
| [BUGTRIAGE-29-11-prestaties-laden.md](<BUGTRIAGE-29-11-prestaties-laden.md>) | Triage 29-11 van 16 open bugs rond prestaties en laden: per issue bewijs, wat open staat en de webcheck van de simulatiewerker (#1429). |
| [BUGTRIAGE-30-11-mensen.md](<BUGTRIAGE-30-11-mensen.md>) | Triage 30-11 (ronde 4) van de mensen-bugs: fadestap voorbijgangers, aanhanger bij een gast, Berend-slagboom, sprekercontrole, wat open staat. |
| [BUGTRIAGE-29-11-mensen.md](<BUGTRIAGE-29-11-mensen.md>) | Triage 29-11 van 9 open bugs rond mensen (handen, ragdoll, animaties, spraakbubbels, klimmen, audio, nepinterieurs, z-fighting): bewijs en wat open staat. |
| [BUGTRIAGE-30-11-logica.md](<BUGTRIAGE-30-11-logica.md>) | Triage 30-11 (ronde 4) van de logicabugs: boetes, heli-stap, gedragstests in plaats van bronregex, contextverlies, laadsysteem. |
| [BUGTRIAGE-29-11-prestaties-laden-2.md](<BUGTRIAGE-29-11-prestaties-laden-2.md>) | Tweede triageronde 29-11 van 13 prestatie- en laadbugs: wat sinds de eerste ronde veranderde, #1073 bewezen met de echte applySave, reparaties en wat een meting vraagt. |
| [BUGTRIAGE-30-11-aireview.md](<BUGTRIAGE-30-11-aireview.md>) | Triage 30-11 van de 25 belangrijke bevindingen van de AI-review van 0.67.0: wat echt was, wat weerlegd, wat nog open staat (Grunn in M09.3, dubbele namen in het horecaregister). |
| [BUGTRIAGE-30-11-wereld.md](<BUGTRIAGE-30-11-wereld.md>) | Triage 30-11 (ronde 4) van de wereldbugs: stations, routelijn en taxi door gebouwen, z-fighting, AI-auto's bij hoeken, duivenspot en Kist Kees op de baan van Eelde. |
| [PERF-0.67-28-11.md](<PERF-0.67-28-11.md>) | Perf 0.67: de voetroute tegen v0.66.0, oorzaken in calendarday en streetdetail, reparatie en uitkomst (#1428). |
| [PERF-BUDGET-29-11.md](<PERF-BUDGET-29-11.md>) | Framebudget per systeem (data, waakhond, test), kosten per systeem, top CPU-hotspots en wat nog niet gehaald wordt (#1321, #1317). |
| [PERF-FRAMEBUDGET-16-12.md](<PERF-FRAMEBUDGET-16-12.md>) | Naslag. Het ontwerpbudget van 14 ms per frame over tien deelsystemen (ADR 0075): tabel, meting op a7 en spoor, wat gekoppeld is en wat volgt. |
| [PERF-GATE-NORM30.md](<PERF-GATE-NORM30.md>) | Draaiboek: de 30-fps-norm op deze pc draaien en lezen (ADR 0079): dry-run, gate, kandidaat-standen, rapport. |
| [REFERENTIEHARDWARE.md](<REFERENTIEHARDWARE.md>) | De mediane Steam-pc en het zwakke profiel (Steam-enquête november 2026, PassMark), de factoren en de onzekerheid (ADR 0079). |
| [PERF-BUDGETS.md](<PERF-BUDGETS.md>) | Naslag. Framebudgetten per systeem naast het doel van 60 beelden per seconde, gemaakt uit `scripts/perf/frame_budget.json` (#1321). |
| [PERF-BASISMETING.md](<PERF-BASISMETING.md>) | Draaiboek. Stille basismeting van fps, haperingen, laadtijd en heap: voorwaarden, stappen en wat nog niet gemeten is (#1613). |
| [HERTEST-STAND-21-12.md](<HERTEST-STAND-21-12.md>) | Gegenereerd. Hertest-stand 21-12: gesloten bugs en onafgevinkte checklistpunten per dekking (test, beeld, commit), uit `scripts/hertest_stand.mjs` (#1595, #1668). |
| [HERTEST-NALOOP-24-12.md](<HERTEST-NALOOP-24-12.md>) | Naloop van de hertest op 24-12: gedragstests voor de klok op tegels en de start van de skûtsjesilen (#1668). |
| [TRIAGE-22-12.md](<TRIAGE-22-12.md>) | Overdracht. Alle open issues op 22-12 ingedeeld: klaar, alleen beeld, meting, besluit of nog bouwen, met de vragen aan de eigenaar. |
| [CHANGELOG-0.72-concept.md](<CHANGELOG-0.72-concept.md>) | Concept van de changelogregels voor 0.72.0, per werkstroom een eigen kopje. |
| [BESLUITEN-0.72.md](<BESLUITEN-0.72.md>) | Besluiten voor release 0.72.0 per werkstroom, met afgewezen alternatieven; elk pakket heeft een eigen kopje. |
| [LOD-TEMPO-29-11.md](<LOD-TEMPO-29-11.md>) | Waarom het goede detailniveau op Ultra te laat kwam: voorbouwpoort, bouwtempo per stand, kijkrichting; simulatie met voor/na-cijfers en wat niet in het spel is gemeten (#1016, #1354). |
| [RELEASEGATE-0.67-28-11.md](<RELEASEGATE-0.67-28-11.md>) | Uitslag per fase van de releasegate op de definitieve HEAD van 0.67.0, met bewijs en GA/NO-GA-advies. |
| [RELEASEGATE-0.67-30-11.md](<RELEASEGATE-0.67-30-11.md>) | Wat er voor 0.67.0 is gedraaid en wat niet (static, verhaaltest, AI-review; perf, world en visual overgeslagen), met de open lijst. |
| [RELEASEGATE-0.68-30-11.md](<RELEASEGATE-0.68-30-11.md>) | Wat er voor 0.68.0 (radiowiel, Flow-muziek, zenders) is gedraaid en wat niet. |
| [RELEASEGATE-0.69-01-12.md](<RELEASEGATE-0.69-01-12.md>) | Wat er voor 0.69.0 (eerste uren, softlock-vrij, geluid, versiemelding) is gedraaid en wat niet, met wat nog open staat. |
| [RELEASEGATE-0.70-11-12.md](<RELEASEGATE-0.70-11-12.md>) | Wat er voor 0.70.0 (kwaliteitsronde: verhaaleinde, bijbanen, politie, levende wereld, fietsen en snelreizen) is gedraaid en wat niet, met wat nog op een eigen branch staat. |
| [RELEASE-0.71-STAND.md](<RELEASE-0.71-STAND.md>) | Stand van de voorbereiding van 0.71.0 (13-12): per pakket de branch, wat gemerged is en wat blokkeert, de rode punten uit de gerichte controles en de gate-checklist met status. |
| [RELEASE-0.71-REVIEWPLAN.md](<RELEASE-0.71-REVIEWPLAN.md>) | Plan voor de AI-code-review van 0.71.0: per gebied (netwerk, saves, hostrechten, releaseketen, wereld, speltekst, audio) de bestanden en wat de reviewer naloopt.
| [TRAILER-GODOT-28-12.md](<TRAILER-GODOT-28-12.md>) | Trailer van de Godot-versie (72 s): wat beter moest, script met shots, muziek en titels, en hoe je hem opnieuw maakt. |
| [TRAILER-GAMEPLAY-30-11.md](<TRAILER-GAMEPLAY-30-11.md>) | De nieuwe gameplaytrailer voor YouTube (30-11): shotlijst op de Flow-trailertrack, dekking van loopbanen, voertuigen en plekken, wat ontbreekt en de gevonden spelfouten. |
| [VERFIJNING-22-11-UI-DS3.md](<VERFIJNING-22-11-UI-DS3.md>) | Verfijnronde UI en DS3: wrijving, oplossing en bewijs per verbetering, wat bewust niet en wat nog in beeld bekeken moet worden. |
| [VERFIJNING-22-11-STABILITEIT.md](<VERFIJNING-22-11-STABILITEIT.md>) | Verfijnronde 22-11 over stabiliteit, opslag en QA: 20 verbeteringen met wrijving, oplossing en bewijs, wat bewust niet is gedaan en wat nog in beeld bekeken moet worden. |
| [VERFIJNING-22-11-SPULLEN-WAPENS.md](<VERFIJNING-22-11-SPULLEN-WAPENS.md>) | Verfijnronde spullen, wapens, inventaris en winkels: wrijving, oplossing en bewijs per punt, wat bewust niet en wat nog in beeld bekeken moet worden. |
| [UI-KRITIEK-22-11-kaarten.md](<UI-KRITIEK-22-11-kaarten.md>) | UI-kritiek op kaarten, overlays en de Samen-flow uit het kritiekharnas: tabel van 26 bevindingen per patroon P1-P12, de beperkingen van het harnas en een top 10. |
| [MAIN-GEZOND-22-11.md](<MAIN-GEZOND-22-11.md>) | QA van de samengestelde main op 22-11: uitslag per controle, gevonden samenvoegschade en fixes, flaky lijst, wat niet gedraaid kon worden. |
| [PROPS-STAND-22-11.md](<PROPS-STAND-22-11.md>) | Props, sets en figuranten van het verhaal (#1121): per model driehoeken, materialen en afmetingen, gegenereerd door `scripts/verhaal_props_audit.mjs`. |
| [VERFIJNING-22-11-LOOPBAAN-PRESTATIES.md](<VERFIJNING-22-11-LOOPBAAN-PRESTATIES.md>) | Verfijnronde 22-11 voor Loopbaan, Prestaties, Veroverd en Foto's: wrijving, oplossing en bewijs per verbetering, wat bewust niet is gedaan en wat nog in beeld bekeken moet worden. |
| [HUD-LINKS-21-11.md](<HUD-LINKS-21-11.md>) | De locatiekaart en de politiechip links in de HUD (#1079): regel, meting en chip. |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint beleving en juice 22-11: passanten die groeten, mopperen en schrikken, en een sputterende motor; voor en na en wat nog in beeld bekeken moet worden. |
| [STEMMETING-29-11.md](<STEMMETING-29-11.md>) | Stemmeting 29-11: meting van de ca. 1700 nieuwe TTS-clips (duur, stilte, loudness, true peak, grondtoon), lijst verdachte clips en de loudness-reparatie (#1370). |
| [WITTE-RUIS-21-11.md](<WITTE-RUIS-21-11.md>) | Witte ruis in het spel: bronnen, oorzaken en maatregelen (#1084). |
| [PERCEELRANDEN-21-11.md](<PERCEELRANDEN-21-11.md>) | Perceelranden: klassen en hoogten van randen rond percelen. |
| [WEILAND-LEVEN-29-11.md](<WEILAND-LEVEN-29-11.md>) | Landelijkheid op niet-gekochte percelen: meting, ontwerp, AI-boeren, gewassen, budget en Samen spelen (#1438). |
| [PLATTELAND-VELD-13-12.md](<PLATTELAND-VELD-13-12.md>) | Platteland, golf 2: sloten, hekken, palen, schuilhutten, silo, kapschuur, geiten, liggend vee, vogels en gewassen per streek; budget en verdeling per streek (#1438). |
| [RANDEN-HERKOMST-22-11.md](<RANDEN-HERKOMST-22-11.md>) | Herkomst van elke rand, sloot, heg, hek en boomrij: kaartdata of verzonnen, met bestand:regel, aantallen voor en na en wat blijft (#1092). |
| [TREINEN-LIVE-21-11.md](<TREINEN-LIVE-21-11.md>) | Live treinvertragingen op de vertrekborden (#1085). |
| [KEUZESCHERMEN-21-11.md](<KEUZESCHERMEN-21-11.md>) | Keuzeschermen die de speler onderbreken (#1091). |
| [SPULLEN-3D-21-11.md](<SPULLEN-3D-21-11.md>) | Spullen in 3D in het pauzemenu (#1086). |
| [KLEDING-21-11.md](<KLEDING-21-11.md>) | Kleding als eigen systeem: stukken, kast per personage, winkel, NPC-outfits, Samen spelen (epic Kleding). |
| [KLEDING-TEKSTEN-21-11.md](<KLEDING-TEKSTEN-21-11.md>) | Teksten die kleding noemen: wat is aangepast en wat blijft. |
| [KLEDING-VERIFICATIE-21-11.md](<KLEDING-VERIFICATIE-21-11.md>) | Wat van de kleding nog in beeld bekeken moet worden. |
| [KLEDING-CLIPPING-22-11.md](<KLEDING-CLIPPING-22-11.md>) | Kleding en clipping: waarom de pet van Tammo door zijn hoofd stak, de audit van 6.100 combinaties, de reparaties en de test. |
| [VOETBALKLEDING-22-11.md](<VOETBALKLEDING-22-11.md>) | Voetbalkleding als echte kledingstukken: 25 stukken, de niveau-tabel van amateur tot topniveau, het clubtenue als tijdelijke override, promotie en degradatie, Samen spelen en de tests. |
| [KLEDING-PREVIEW-22-11.md](<KLEDING-PREVIEW-22-11.md>) | Kledingvoorbeelden: elk stuk los (op een neutrale etalagevorm), een set als rek, het kapsel op een neutrale kop; per plek wat de lijst toont en wat nog in beeld bekeken moet worden. |
| [KLEDING-BASISMODEL.md](<KLEDING-BASISMODEL.md>) | Het basismodel is onderkleding en alle kleding een eigen laag met volume (19-12): audit, driehoeken per figuur, animatietest, wat nog niet gedaan is. Alles bekijken in de poppetjesmaker `docs/kleding-poppetje.html` (de 3D-galerij is vervallen). |
| [KLEDING-DETAIL-19-12.md](<KLEDING-DETAIL-19-12.md>) | Kleding met meer detail en herkenbare outfits (supporter, politie, hulpdiensten, beroepen): wat er is en wat nog niet. |
| [KLEDING-STUDENTEN.md](<KLEDING-STUDENTEN.md>) | De studentenset en bejaardenset naar de referentiebeelden van de eigenaar: looks, stofstructuren en accessoires. |
| [KLEDING-POPPETJE.md](<KLEDING-POPPETJE.md>) | De poppetjesmaker (19-12): één HTML-bestand waarin je alle kleding en bijna alle animaties van het spel op een poppetje zet, met voertuigen en in- en uitstappen. Per animatie de bron in de code. Pagina: `docs/kleding-poppetje.html`. |
| [LEEFTIJDEN.md](<LEEFTIJDEN.md>) | Vier leeftijdscategorieën (kind/tiener, student, volwassen, bejaard): schema, proporties, verdeling per plek en tijd, kwetsbare voetgangers (nooit slachtoffer, verkeer remt), kind-guard voor kleding, tests en Electron-controlelijst (19-12). Pagina met 3D-figuren en feedbackknoppen: `docs/leeftijden.html`. |
| [KARAKTERMAKER.md](<KARAKTERMAKER.md>) | De karaktermaker (19-12): het uiterlijk van Tammo en Tessa aan het begin, in de kast en in het pashokje; alles voor beide personages, de save, Samen spelen (`avatar.ui`) en wat nog niet getekend wordt. |
| [KLEDING-BASISMODEL.md](<KLEDING-BASISMODEL.md>) | Het basismodel is onderkleding en alle kleding een eigen laag met volume (19-12): audit, driehoeken per figuur, animatietest, wat nog niet gedaan is. 3D-galerij: `docs/kleding-3d.html`. |
| [MINIMAP-PIJLEN-21-11.md](<MINIMAP-PIJLEN-21-11.md>) | Pijlen op de minikaart naar het doel. |
| [KAART-HEADING-21-11.md](<KAART-HEADING-21-11.md>) | Wie ben jij op de kaart: plek en kijkrichting per besturingsmodus (#1141). |
| [VERFIJNING-22-11-MINIGAMES.md](<VERFIJNING-22-11-MINIGAMES.md>) | Verfijnronde 22-11 voor minigames en bijbanen: wrijving, oplossing en bewijs per punt, Samen-regel en wat bewust niet of alleen in beeld. |
| [KAART-DS3-AUDIT-22-11.md](<KAART-DS3-AUDIT-22-11.md>) | Audit van alle kaartmarkers en lagen: icoon, vorm, kleurtoken, legenda (#1009). |
| [KAART-PALETTEN-22-11.md](<KAART-PALETTEN-22-11.md>) | Drie kandidaatpaletten voor de zeefdruk-kaart en de keuze (#1009). |
| [KAART-MARKERSTIJL-22-11.md](<KAART-MARKERSTIJL-22-11.md>) | Markerstijlgids: badge, vormen, maten, regels (#1009). |
| [VOETBAL-SIM-21-11.md](<VOETBAL-SIM-21-11.md>) | Voetbal Sim Light in de Euroborg (#981). |
| [VERFIJNING-22-11-VOETBAL.md](<VERFIJNING-22-11-VOETBAL.md>) | Verfijnronde voetbal: wrijving, oplossing en bewijs. |
| [VOETBAL-VISUEEL-29-11.md](<VOETBAL-VISUEEL-29-11.md>) | Voetbal visueel (29-11): oude en nieuwe staat, Tammo en Tessa altijd in de opstelling, houdingen, bal, veld, effecten, caps per kwaliteitsstand, Samen spelen en wat nog niet bekeken is. |
| [VOETBAL-UITZENDING-21-11.md](<VOETBAL-UITZENDING-21-11.md>) | Voetbal als uitzending: de hele wedstrijd voorop, tv-regie, herhaling, commentaar, kaarten, blessures, wissels en strafschoppen. |
| [VERFIJNING-22-11-WERELD.md](<VERFIJNING-22-11-WERELD.md>) | Verfijnronde wereld, verkeer, NPC-leven en navigatie: 21 kleine verbeteringen met bewijs, de Samen-regel, wat bewust niet en wat in beeld bekeken moet worden. |
| [VERHAAL-SYNOPSIS-21-11.md](<VERHAAL-SYNOPSIS-21-11.md>) | Synopsis van het nieuwe volledige verhaal (pitch, vijf akten en Deel 4), de matrix van alles wat in de game bestaat en waar het in het verhaal terugkomt, en hoe je het samen en solo beleeft; met open punten en voorstellen. |
| [ROMANTIEK-TEMPO-29-11.md](<ROMANTIEK-TEMPO-29-11.md>) | Tempo van de romantiek tussen Tammo en Tessa: inventaris van kus-, knuffel- en handmomenten per stap, de tabel `vanafStap` (romancepace.js), de hoge vijf vóór de kus in M16 en wat de eigenaar nog moet beslissen. |
| [VERHAAL-ANALYSE-21-11.md](<VERHAAL-ANALYSE-21-11.md>) | Verhaalanalyse: kan een speler met nul context het verhaal volgen? Top-20 problemen, ruggengraat per akte, introductie- en dialoogregels, tussenscènes, recap-kaart, ontgrendeling per akte en uitvoeringsplan.
| [VELDEN-HORECA-29-11.md](<VELDEN-HORECA-29-11.md>) | Voetbalvelden met lijnen en doelen en horecazaken met bord en terras in de hele provincie: bestanden, audits, voor en na.
| [VOETBAL-CARRIERE-21-11.md](<VOETBAL-CARRIERE-21-11.md>) | Ontwerp van de voetbalcarrière (epic #1106): boog, seizoenen, ontwikkeling, manager, economie, clubbezit, UI, Samen spelen en stappenplan. |
| [VOETBAL-CARRIERE-VERIFICATIE-21-11.md](<VOETBAL-CARRIERE-VERIFICATIE-21-11.md>) | Voetbalcarrière: wat gebouwd en getest is, de sim-testbank en de lijst wat nog in beeld te controleren valt.
| [BOOT-SPAWN-21-11.md](<BOOT-SPAWN-21-11.md>) | Boten alleen waar dat logisch is: regel, audit en meting (boot-spawn). |
| [TTS-ACHTERSTAND-21-11.md](<TTS-ACHTERSTAND-21-11.md>) | TTS-achterstand: stand van de opnameronde. |
| [TTS-VERDACHT-22-11.md](<TTS-VERDACHT-22-11.md>) | Korte luisterlijst van de nieuwe stemclips: methode, drempels, uitslag (`scripts/tts_verdacht.mjs`). |
| [TTS-ROND3-22-11.md](<TTS-ROND3-22-11.md>) | TTS-ronde 3: opdrachten per spreker, de stemkeuze voor Veldkamp, Daan, Anneke, Stien en Lieke, en wat nog niet is beluisterd. |
| [GATE-VOORBEREIDING-21-11.md](<GATE-VOORBEREIDING-21-11.md>) | Gate-voorbereiding 0.65.0: afvinklijst, testlijst en plan voor de eigenaar-review. |
| [ISSUES-SORTEREN-22-11.md](<ISSUES-SORTEREN-22-11.md>) | Issues sorteren: labels, impact en kosten. |
| [SCREENSHOTJACHT-22-11.md](<SCREENSHOTJACHT-22-11.md>) | Screenshotjacht: opnames voor de eigenaar-review. |
| [PERF-60-NORMAAL-22-11.md](<PERF-60-NORMAAL-22-11.md>) | Perf op een normale pc: gridItems en nearestOnRoadList, met benches. |
| [CARRIERESCENES-22-11.md](<CARRIERESCENES-22-11.md>) | Begincutscenes van de voetbal- en landbouwcarrière (#1106, #1095). |
| [JACHT-OORDEEL-22-11.md](<JACHT-OORDEEL-22-11.md>) | Oordeel over de screenshotjacht van 22-11. |
| [UI-KRITIEK-22-11-hud.md](<UI-KRITIEK-22-11-hud.md>) | UI-kritiek 22-11: HUD en in-wereld-UI. |
| [GATE-RAPPORT-22-11.md](<GATE-RAPPORT-22-11.md>) | Gate-rapport 0.65.0 (22-11): uitslag per stap, perf-regressie, fixes, open punten en de eigenaar-reviewpagina. |
| [GATE-0.71.0.md](<GATE-0.71.0.md>) | Eerlijke gatenlijst van de releasegate voor 0.71.0 (rood: static, world, perf), fixes tijdens de gate en het releasecommando. |
| [GATE-0.72.0.md](<GATE-0.72.0.md>) | Eerlijke gatenlijst van de releasegate voor 0.72.0: wat gerepareerd is, wat rood bleef en wat niet is bekeken. |
| [GATE-0.73.0.md](<GATE-0.73.0.md>) | Eerlijke gatenlijst van de releasegate voor 0.73.0: wat rood bleef, de bekende fouten en wat niet is bekeken. |
| [PERF-METING-2026-11-05.md](<PERF-METING-2026-11-05.md>) | Dit is een nieuwe, gedateerde meetbron naast `docs/PERF-METING-2026-10-19.md`. |
| [PERF-METING-2026-11-09.md](<PERF-METING-2026-11-09.md>) | Prestatiemeting 9-11-2026: verificatie na de merge (#804/#806), top-5 hitchbronnen en de eerlijke norm-uitslag. |
| [PERF-RONDE-20-11.md](<PERF-RONDE-20-11.md>) | Prestatieronde 20-11 (#985, #937, #921): statische audit van de per-frame-paden, microbenchmarks, kleine fixes, Samen-spelen-kosten per speler en wat open staat. |
| [PERF-RONDE-21-11.md](<PERF-RONDE-21-11.md>) | Prestatieronde 21-11 (#804, #937, #921): lui decoderen van de SFX, rust tussen zware wegen, layoutlezing van kaartjes, simhud en boerderij; voor/na en wat niet gemeten kon worden. |
| [PERF-RENDER-21-11.md](<PERF-RENDER-21-11.md>) | Renderprestaties over de breedte 21-11: drawcalls en triangles per preset en scene, wat de belaste machine wel en niet liet meten, en het voorstel voor gepaarde metingen. |
| [PERF-GPU-21-11.md](<PERF-GPU-21-11.md>) | GPU- en renderprestaties 21-11 (#1039): drawcalls voor en na per plek, eigenaarsverdeling, budget per preset, AMD-tips en wat niet gemeten is. |
| [PERF-PROFIEL-21-11.md](<PERF-PROFIEL-21-11.md>) | CPU-profiel van de hoofdthread in vier scenes (21-11): hitch-bronnen, top-10 hotspots, heap levend tegenover gebruikt, drie fixes met tellers en wat open staat. |
| [PERF-HEAP-21-11.md](<PERF-HEAP-21-11.md>) | Heap en geheugen (21-11, #1040): wat de JS-heap vult, losgelaten klanken en tegels, geheugenblok in de technische info, voor/na-run en wat niet gemeten is. |
| [LEKKEN-21-11.md](<LEKKEN-21-11.md>) | Geheugenlekken en stabiliteit (21-11, #1065): wat is gevonden en gefixt (padel, Fierljep, minigolf, politiehelikopter, markers, gebouwdelen), wat geen lek bleek, de lekbewaking in de technische info, wat open staat en welke Electron-soak nog nodig is. |
| [ROUTEREGELS.md](<ROUTEREGELS.md>) | Waarom de 3D-routelijn door een gebouw liep (gemeten), de regel "snelste route" per vervoerswijze en de bewaking (route_gebouw_audit, route_regels_test). |
| [PERF-WEGINDEX-21-11.md](<PERF-WEGINDEX-21-11.md>) | Gedeelde incrementele wegenindex (#1042): een hoekpuntindex per kaart in plaats van vijf herbouwen per tegelwissel, voor/na in node (tijd, geheugen, allocaties) en wat niet gemeten is. |
| [PERF-HITCHES-21-11.md](<PERF-HITCHES-21-11.md>) | De laatste haperingen (#1008, #1046, #1015): programma-sleutelinspectie (compile tegen draw), setlichten bij het voorcompileren, graafopbouw in porties, minikaart-POI-cache, budgettabel per preset (Laag) en de Electron-metingen die nog nodig zijn. |
| [POPIN-21-11.md](<POPIN-21-11.md>) | Pop-in (#1016): meting per categorie met `scripts/qa/popin.mjs`, oorzaken (tekenstraal tegen mist, de detailring die krimpt, harde randen), fixes voor bomen, voertuigen, grasvlakken en voorladen, voor/na en wat niet bewezen is. |
| [CUTSCENE-POPIN-22-11.md](<CUTSCENE-POPIN-22-11.md>) | Pop-in bij cutscenes die van plek wisselen (#1016, #1008): inventaris van de locatiewissels, audit `scripts/cutscene_locaties_audit.mjs`, vooruit-warm en wachtpoort (`cutscenewarm.js`), meetpunten voor de Electron-run en de hertest-scènes. |
| [DUIF-MODELLEN-22-11.md](<DUIF-MODELLEN-22-11.md>) | Eén glad duivenmodel met drie niveaus (hi 600-1200, mid 200-400, far 80-120 driehoeken) voor alle duiven en meeuwen; inventaris voor en na, andere dieren, geen handen bij een duif in eerste persoon, contactbladen in `beeld-22-11/duif/`. |
| [VERFIJNING-22-11-CUTSCENES.md](<VERFIJNING-22-11-CUTSCENES.md>) | Verfijnronde 22-11 op cutscenes en regie: ondertitelvak zonder knipperen, overslaan-ring direct, vangnetten tegen kapotte scènespecs (duur, timeScale, pose, regels), fuzztest op de cinematics-machine; wat bewust niet en wat nog in beeld moet. |
| [CUTSCENE-INTERIEURS-22-11.md](<CUTSCENE-INTERIEURS-22-11.md>) | Cutscenes en binnenmissies in echte panden (#1022, #1161, #1150): inventaris van alle binnensets (`scripts/cutscene_sets_audit.mjs`), de tabel `REAL_SETS`, deterministische pandkeuze met vaste verhaalplekken, de scène in de hal met camera- en acteursgrenzen, terugval op de kit, Samen spelen, tests en wat nog in beeld bekeken moet worden. |
| [BRUG-HELLINGEN-29-11.md](<BRUG-HELLINGEN-29-11.md>) | Brughellingen (29-11): het correctiebestand `game/bridge_fixes.json`, de hefbrug bij Wiebelwerk op straatniveau, `bridge_grade_audit.mjs` en wat open blijft. |
| [TERREIN-STANDAARD.md](<TERREIN-STANDAARD.md>) | Terreinreliëf als standaard (#269): het masker in de tegels (vlak onder en rond kunstwerken en langs het water), metingen, wat nog in beeld moet. |
| [WIEBELWERK-29-11.md](<WIEBELWERK-29-11.md>) | Wiebelwerk (29-11): het echte pand met eigen gevel, het gras op de vloer van het kantoor, de brug erbij, `scripts/wiebelwerk_audit.mjs` en wat nog open staat. |
| [ZOMERVARIATIE-21-11.md](<ZOMERVARIATIE-21-11.md>) | Zomervariatie per kalenderdag: hitte, bewolkt, bui met onweer, mist, regenboog, kustbries, warme avond; pure functie van dag en klok, gelijk bij Samen spelen, met budget en constitutiebewaking. |
| [WERELD-LEVEN-21-11.md](<WERELD-LEVEN-21-11.md>) | Wereld levend (epic #1181): dagelijkse evenementen en dierenleven per kalenderdag (markt, artiesten, studentenfeest, kermis, wandelaars, hardlopers, toeristen, eenden, schapen, duiven), pure functie van dag en klok, drie draw calls, korte bubbels |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint 22-11, gebied Beleving: zon-praat, nachtpraat en wandelaars die op een weerwisseling reageren, met voor en na en wat in beeld bekeken moet worden |
| [WEER-LICHT-AUDIT-20-11.md](<WEER-LICHT-AUDIT-20-11.md>) | Audit van weer, licht en dag-nacht (#985): wat er staat, wat springt of veel kost, welke zachte overgangen er zijn bijgekomen en wat nog niet in beeld is gezien. |
| [PERSKIT.md](<PERSKIT.md>) | Perskit voor de openbare playtest: pitch, quote-waardige regels, feiten, beeld en een concept-persbericht (nog niet verstuurd). |
| [PLAYTESTPLAN.md](<PLAYTESTPLAN.md>) | Doel: zien of een speler die de game niet kent het verhaal volgt, steeds weet wat het doel is en tot het ei… |
| [PROEFSPELER.md](<PROEFSPELER.md>) | De proefspeler: de Spelbot met een menselijk profiel (`--mens`) en een playtestbundel per missie (beelden, samenvatting, reviewbrief) voor een vision-reviewer. |
| [PROEFSPELER-DOORLOOP-20-11.md](<PROEFSPELER-DOORLOOP-20-11.md>) | Doorloop van het hele verhaal (M01 t/m M30) door de proefspeler op 20-11: per missie gehaald, geskipt of niet bereikt, de gefixte blokkades (M20, M18, M30, M13) en wat een mens handmatig moet controleren. |
| [PRIVACY-EN-CREDITS.md](<PRIVACY-EN-CREDITS.md>) | Stand: 18 oktober 2026; bijgewerkt op 7 november 2026 voor de altijd-online start (#554, #583, #395, #690).… |
| [BOMEN-REALISME.md](<BOMEN-REALISME.md>) | Naslag bij de spec [`.specs-fire/standards/wereld.md`](../.specs-fire/standards/wereld.md): bomen op hun echte plek (#1460), bronnen (OSM, AHN-kroonhoogtemodel), regels per gebied, meting van tegelgrootte en decodeertijd, en wat de coördinator in de wereldbouw draait. |
| [PROVINCIE-PLAN.md](<PROVINCIE-PLAN.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/wereld.md`](../.specs-fire/standards/w… |
| [PROVINCIE-VERHAAL.md](<PROVINCIE-VERHAAL.md>) | Ontwerpdocument, oktober 2026, bij [PROVINCIE-PLAN.md](PROVINCIE-PLAN.md). |
| [PUBLICATIECHECKLIST.md](<PUBLICATIECHECKLIST.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standar… |
| [PUBLICEREN.md](<PUBLICEREN.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standar… |
| [QA-AUDIT-2026-11-16.md](<QA-AUDIT-2026-11-16.md>) | Onafhankelijke QA-audit van 0.65.0: scorekaart, de bevindingen en hun fixes, de open risico's (Samen spelen, M02, TTS) en wat niet is getest. De bewijsbeelden staan in een worktree en niet in git. |
| [QA-START-VAN-MENU-AF.md](<QA-START-VAN-MENU-AF.md>) | Het oude startscherm (`runMenuScreen`, `#start-screen`) is alleen nog de |
| [RELEASE-CHECKLIST-VANMIDDAG.md](<RELEASE-CHECKLIST-VANMIDDAG.md>) | Naslag. Releasechecklist van 20-11 voor de speeltest met vier: de commando's in volgorde (releasegate, release.sh, Actions-builds, installatie- en Samen-spelen-rooktest) met de valkuilen uit eerdere releases. |
| [RELEASEGATE.md](<RELEASEGATE.md>) | Het releasegate-rapport en draaiboek: elke release bewijsbaar zonder regressie (ADR 0034). |
| [CHANGELOG-0.72-concept.md](<CHANGELOG-0.72-concept.md>) | Concept van de changelogregels voor 0.72.0 per werkstroom, nog niet in `CHANGELOG.md`; de coördinator voegt ze samen bij de release. |
| [RELEASECHECK-0.67-28-11.md](<RELEASECHECK-0.67-28-11.md>) | Releasecheck van 0.67.0: alle rode tests met oorzaak, wat gerepareerd is en wat open staat (K2-continuïteit, M26.outro, ritme, AI-tells). |
| [KWALITEITSMACHINE.md](<KWALITEITSMACHINE.md>) | De kwaliteitsmachine: één Electron-runnerbibliotheek (slot, hartslag, stille machine), beeldregressie op vaste camerapunten, video-QA als één hervatbaar commando en een eindrapport. |
| [MAPILLARY-QA.md](<MAPILLARY-QA.md>) | Mapillary-wereldcontrole: objecten tegen de kaartdata (node) en beeld-voor-beeld (steekproef, Electron-opname, goedkope metrieken), commando's voor de nachtronde, limieten en wat nog niet is gedaan. |
| [MAPILLARY-OBJECTEN-19-12.md](<MAPILLARY-OBJECTEN-19-12.md>) | Eerste uitkomst van de objectcontrole (19-12): dekking en precisie per klasse en gebied, grootste afwijkingen en voorstellen. |
| [QA-BEELDMACHINE-29-11.md](<QA-BEELDMACHINE-29-11.md>) | QA-beeldmachine van het eerste halfuur (#1301, #1302): vaste camerapunten per shot en de route in echte tijd, automatische beeldanalyse, regressie tegen gouden vingerafdrukken, lichte variant met exitcode voor de coördinator. |
| [BEELD-QA-29-11-voetbal.md](<BEELD-QA-29-11-voetbal.md>) | Beeldcontrole voetbal 29-11: startflow (ook telefoon), stadion, nacht, spelers, camera's, doelpunt, training en penalty, met bewijsbeelden en reparaties. |
| [VIDEO-QA-23-11.md](<VIDEO-QA-23-11.md>) | Video-QA van 23-11: de eerste minuten van een nieuw spel opgenomen met de Spelbot, met bevindingen en een beeldenpagina. |
| [QA-SAVES-20-11.md](<QA-SAVES-20-11.md>) | QA van opslaan en laden voor de release van 20-11 (#983, #429): oude en beschadigde saves, opslag per speler, ritten en instellingen; de compat-suite. |
| [REVIEW-20-11.md](<REVIEW-20-11.md>) | AI-codereview van de wijzigingen van 20-11 voor de releasegate (ADR 0034): bevindingen op ernst en testgaten. |
| [RELEASEN.md](<RELEASEN.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standar… |
| [QA-SWEEP-20-11.md](<QA-SWEEP-20-11.md>) | Meetronde van de schermen op vijf vensterformaten zonder menselijk oog (buiten beeld, afgekapte tekst, bedekte doelen, contrast, focus), met bevindingen en wat niet gemeten is. |
| [OVERLAP-AUDIT-20-11.md](<OVERLAP-AUDIT-20-11.md>) | Overlap-audit van de HUD in het draaiende spel (detector `scripts/qa/overlap.mjs`): per scène de overlap, oorzaak, fix en status, wat niet is opgelost en wat niet is gezien. |
| [MENSEN-ANIMATIE-AUDIT-20-11.md](<MENSEN-ANIMATIE-AUDIT-20-11.md>) | Doorlichting van hoe mensen bewegen (loop-, idle-, bochtgedrag, blik, publiek, stapgeluid, Samen spelen), de top-verbeteringen op impact en kosten, wat gebouwd is (voetcontact, bochthelling, blik, wachtclips, klappen) en wat niet gezien is. |
| [CONTROLLER-TEKSTINVOER-22-11.md](<CONTROLLER-TEKSTINVOER-22-11.md>) | Het schermtoetsenbord voor een controllerspeler (#1011, #495): inventaris van alle tekstvelden, ontwerp, toetsindeling, suggesties en wat met een echte controller te testen is. |
| [QA-CONTROLLER-20-11.md](<QA-CONTROLLER-20-11.md>) | Meetronde van het bedienen met een controller (nagebootste gamepad): bereik, A/B, bumpers, scroll, hints per scherm, de fix voor de kaartknoppen (L3), de focusvolgorde per vlak en wat nog niet gezien is. |
| [CONTROLLER-INDELING-22-11.md](<CONTROLLER-INDELING-22-11.md>) | De volledige controllerindeling in het spel als tabellen per situatie en per actie, het acties-wiel en de regels (gegenereerd uit controls.js met scripts/controller_ingame_doc.mjs). |
| [CONTROLLER-CHEATSHEET-22-11.html](<CONTROLLER-CHEATSHEET-22-11.html>) | Printbare cheatsheet van de controllerindeling in DS3-stijl, een kaart per situatie (gegenereerd). |
| [CONTROLLER-REVIEW-22-11-ingame.md](<CONTROLLER-REVIEW-22-11-ingame.md>) | Controller-review van de besturing in het spel: inventaris van alle acties, voor en na, het acties-wiel, open punten en de lijst voor de Electron-ronde. |
| [CONTROLLER-REVIEW-22-11-menu.md](<CONTROLLER-REVIEW-22-11-menu.md>) | Controller-review van het pauzemenu en alle pagina's (14 schermen): audit en test, per scherm voor en na, keuzelijsten met A, B uit een tekstveld, wachtwoord op het schermtoetsenbord, focus na herrender, open punten en de lijst voor de Electron-ronde (#1011, #495). |
| [CONTROLLER-REVIEW-22-11-overlays.md](<CONTROLLER-REVIEW-22-11-overlays.md>) | Controllerreview van alle kaarten, popups en korte overlays (47 schermen): audit in een nep-DOM, bevindingen voor en na (D-pad naar uitklappers, focus terug, LB/RB in de winkel, toets in de Samen-overlayknoppen, tweede pagina in het voetbal-keuzescherm, tikstand in de klimtoren) en de lijst voor de Electron-ronde. |
| [ESCAPEMENU-UX-21-11.md](<ESCAPEMENU-UX-21-11.md>) | UX-audit van het pauzemenu per taak en per scherm, de rangorde op impact en kosten, en wat er in de ronde van 21-11 is gebouwd (Doorgaan bovenaan, zoeken met /, Opslaan in het Overzicht, Spullen en Boerderij rustiger). |
| [OV-MISSIES-20-11.md](<OV-MISSIES-20-11.md>) | Een bus- of treindienst starten bij elke halte en elk station: wat er was, wat er nu is (haltepalen, kaartpictogram, menu, regelkaart), de Samen-spelen-regel en wat nog niet gezien is. |
| [REISRIT-POLISH-20-11.md](<REISRIT-POLISH-20-11.md>) | Audit van de taxi- en treinrit (#882, #926) per onderdeel: cabine-licht, kijkhoek, stuur en chauffeur, camera-sway, geluid, begin en einde, de trein; wat gedaan is en wat open staat (glas, regen, perronreizigers). |
| [VERFIJNING-22-11-OV-REIZEN.md](<VERFIJNING-22-11-OV-REIZEN.md>) | Verfijnronde OV, reizen en vertrekbord (22-11): wrijving, oplossing en bewijs per punt, wat bewust niet is gedaan en wat nog in beeld bekeken moet worden. |
| [UI-FIXES-22-11-KAARTEN.md](<UI-FIXES-22-11-KAARTEN.md>) | UI-fixes van kaarten en overlays (#1204 t/m #1231): oorzaak, oplossing en bewijs per issue, wat bewust is overgeslagen en wat nog in beeld bekeken moet worden. |
| [EERSTE-30-MINUTEN-20-11.md](<EERSTE-30-MINUTEN-20-11.md>) | De eerste 30 minuten van een nieuw spel beoordeeld als nieuwe speler zonder voorkennis (progressive disclosure, doel, bediening, overslaan, Samen-spelen-kaarten): wat goed is, wat verwarrend is, verbeteringen op impact en kosten, en wat nog niet in beeld bekeken is. |
| [VERFIJNING-22-11-ONBOARDING.md](<VERFIJNING-22-11-ONBOARDING.md>) | Verfijnronde 22-11 voor onboarding, moeilijkheid en progressie: 22 verbeteringen met bewijs, wat bewust niet en wat alleen in beeld bekeken moet worden. |
| [BINNENSETS-21-11.md](<BINNENSETS-21-11.md>) | Binnenmissies spelen echt binnen (#956): hoe een binnenset werd gebouwd en wat misging (wereld erdoorheen, camera buiten, soms geen kamer), het generieke mechanisme (clearzone, kamercamera, plek zoeken, binnenplek), de spawnregels, het pan-budget van cutscenes, Samen spelen (lokaal bij wie de stap draait) en wat niet bewezen is. |
| [BIJBANENPAKKET-22-11.md](<BIJBANENPAKKET-22-11.md>) | Het bijbanenpakket van 22-11: vier korte bijbaantjes in Grunn (vismarktkoerier, studentenfeest, boerenmarktkraam, toeristengids), de inventaris van de bestaande bijbanen, beloning per speler, de Samen-regel, de ontgrendelpoort en de humorregels als voorstel. |
| [BEPPE-HUIS-21-11.md](<BEPPE-HUIS-21-11.md>) | Beppes huis en de Beppe-verhaalboog (#1063): open na M01, de eerste ontmoeting met Tessa, bezoeken terwijl ze leeft, het overlijden na M06 (terugval M08), de herinnering, canon-afweging, afgeleid uit de verhaalstand (geen migratie), echt binnen (vaste kamercamera), Samen spelen (lokaal per speler) en wat niet in beeld bekeken is. |
| [GEVELKLEUR-BRONNEN.md](<GEVELKLEUR-BRONNEN.md>) | Gevelkleur van de top 1000 herkenbare gebouwen uit foto's (Commons), Wikipedia- en registertekst en OSM: selectie, methode, nagekeken foutenquote, buurtprior, licenties en het werkplan voor Mapillary (zonder code). |
| [GEVELKLEUR-STRAATBEELD.md](<GEVELKLEUR-STRAATBEELD.md>) | Gevelkleur uit Mapillary-straatbeeld: voorrang van de bronnen, kwaliteit en dekking (naslag bij streetviewfacade.js) |
| [DATA-BRONNEN-PARKEREN.md](<DATA-BRONNEN-PARKEREN.md>) | Bronnen en licenties van de parkeerdata (gemeente Groningen, OSM, BGT) |
| [ECHTE-DATA-PARKEREN.md](<ECHTE-DATA-PARKEREN.md>) | Echte parkeerplekken, bezetting naar dag en uur, beleid en de Parkeerpaal |
| [ECHTE-DATA-STRAATBEELD.md](<ECHTE-DATA-STRAATBEELD.md>) | Echte data uit straatbeeld (Mapillary): borden, meubilair en gevelkleur, methode en limieten |
| [GEVELKLEUR-FOTOLOG.md](<GEVELKLEUR-FOTOLOG.md>) | Log van de foto's en bronnen achter de gevelkleur van herkenbare gebouwen |
| [GEBOUWEN-BAG.md](<GEBOUWEN-BAG.md>) | Gebouwsoort en gevelstijl uit BAG en RCE (#1504, ADR 0070): bronnen, regels, audit per wijk, vergelijkpagina en hoe je de data ververst. |
| [GEBOUWEN-BAG-HAALBAARHEID.md](<GEBOUWEN-BAG-HAALBAARHEID.md>) | Korte haalbaarheidsnotitie gebouwen uit BAG-data (#1504): wat de ingangsaudit laat zien, wat BAG kan toevoegen en wat niet, constitution en kosten. |
| [GEBOUWREGISTER-INVENTARIS.md](<GEBOUWREGISTER-INVENTARIS.md>) | Inventaris van alle plekken die een gebouw zijn model, LOD, kleur of rol geven (main en de v077-branches), de botsingen, de gevaren en het migratieplan naar één gebouwregister (ADR 0090, `.specs-fire/standards/wereld.md`). Rapport op de echte wereld: gebouwregister-rapport.html. |
| [INTERIEURS-21-11.md](<INTERIEURS-21-11.md>) | Interieurs (epic #1150): panden echt te betreden in het pand zelf, te voet door de voordeur (ADR 0044): architectuur, soorten, indeling, lopen, camera, openingstijden, Samen spelen, politie, bereikbaarheidsaudit (370.144 panden, ca. 39% betreedbaar) en dekkingsplan. |
| [SPAWN-BINNEN-22-11.md](<SPAWN-BINNEN-22-11.md>) | Binnenspawn (#1022, #1161): thuis verschijnen binnen in de woning (flat in Paddepoel, andere huizen): de spawnmatrix per situatie, laadwacht en terugval, save, Samen spelen, wat in beeld bekeken moet worden. |
| [INTERIEURS-STAND-22-11.md](<INTERIEURS-STAND-22-11.md>) | Interieurs: de matrix gedaan en ontbreekt per pakket (#1161 t/m #1165) en per variant, wat de audit van 22-11 liet zien (42,6% betreedbaar) en het prestatiebudget in de tests. |
| [LANDMARKS-PROVINCIE.md](<LANDMARKS-PROVINCIE.md>) | Landmarks van de provincie met meer polygonen (kerktypen, molens, borgen, Bourtange, sluizen, gemalen, centrale) en het gebouwdetailpakket voor woningen en winkels: ontwerp, budgetten, tests, wat in Electron gemeten moet worden. |
| [INTERIEURS-KERKEN-LANDMARKS-28-11.md](<INTERIEURS-KERKEN-LANDMARKS-28-11.md>) | Interieurs: alle kerken en belangrijke gebouwen betreedbaar (#1150, #1162): wat de kaartdata kent, kerken 148 naar 307 van 310, het register (aula, raadhuis, borg, museum, molen) met infobordjes, de gangen in scholen, ziekenhuizen en kantoren, wat nog moet en wat niet in beeld is gezien. |
| [LANDMARKS-HERO.md](<LANDMARKS-HERO.md>) | Hero-landmarks (ADR 0077, epic #1460): vier niveaus met een heroniveau van 15.000 tot 60.000 driehoeken voor de Martinitoren, Martinikerk, Stadhuis en de rest van de stad, procedureel op de echte voetafdruk; afstanden, budgetten, bouwen in plakken, echte maten, wat nog niet is gedaan en wat in Electron gemeten moet worden. De cijfers en silhouetten staan in [landmarks-galerij.html](<landmarks-galerij.html>). |
| [GEVELKLEUR-FOTOLOG.md](<GEVELKLEUR-FOTOLOG.md>) | Fotolog van de gevelkleur (gegenereerd door `scripts/world/gevel_bouw.mjs`): per straat welke foto de kleur gaf. |
| [LANDMARKS-GEHEUGEN.md](<LANDMARKS-GEHEUGEN.md>) | Hero-landmarks: het geheugen: één harde grens van 40 MB resident via de bouwcache (evictByBytes), regels en toets. |
| [LANDMARKS-HERO-PROVINCIE.md](<LANDMARKS-HERO-PROVINCIE.md>) | Hero-landmarks provincie: haven, industrie, energie en kust (families op de echte omtrek). |
| [LANDMARKS-HERO-STAD2-OVERDRACHT.md](<LANDMARKS-HERO-STAD2-OVERDRACHT.md>) | Hero-landmarks stad 2: overdracht van waarnemingen aan de andere hero-agents. |
| [LANDMARKS-HERO-STEDEN.md](<LANDMARKS-HERO-STEDEN.md>) | Hero-steden: grote gebouwen buiten de stad Groningen (data, register, dekking). |
| [LANDMARKS-STAD-3.md](<LANDMARKS-STAD-3.md>) | Hero-landmarks stad 3: iconische kantoren van de stad op hun echte omtrek. |
| [MODELGATEN-19-12.md](<MODELGATEN-19-12.md>) | Modelgaten 19-12: open zijkanten dicht, het Forum op zijn echte vorm, de open-lijst. |
| [TOP5000-GEBOUWEN.md](<TOP5000-GEBOUWEN.md>) | Top 5000 herkenbare gebouwen: typologie, gevel, dak en voorrang (gameplay > hero > kit > top 5000 > profiel). |
| [HERO-VERGELIJK-19-12.md](<HERO-VERGELIJK-19-12.md>) | De herogebouwen vergeleken met Mapillary-straatbeelden en vrije Commons-foto's (19-12): per gebouw de beelden, de afwijkingen (ernst en zekerheid), wat hersteld is en wat niet te beoordelen was; rapport zonder foto's met feedbackknoppen: [hero-vergelijk.html](<hero-vergelijk.html>). |
| [KERKEN-VERGELIJK.md](<KERKEN-VERGELIJK.md>) | De kerken van het spel vergeleken met foto's (steekproef van 27): per type wat de beelden laten zien en wat de generator doet, het plan uit de BAG-omtrek, de afgestelde parameters, de telling per type. |
| [GEBOUW-BEELDVERGELIJK-19-12.md](<GEBOUW-BEELDVERGELIJK-19-12.md>) | De goedkope, herbruikbare beeldvergelijking voor elk custom gebouw (`scripts/world/gebouw_beeldvergelijk.mjs`): bronnen, metrieken, drempels, uitvoer, hoe de merge-agent hem draait; rapport zonder foto's: [gebouw-beeldvergelijk.html](<gebouw-beeldvergelijk.html>). |
| [LANDMARKS-HERO-ERFGOED.md](<LANDMARKS-HERO-ERFGOED.md>) | Erfgoed-hero's (#1744, epic #1460): 402 kerken, borgen, landhuizen, gasthuizen, molens, boerderijen, poorten en een watertoren van de provincie als hero-model op de echte omtrek (OSM/BAG) en hoogte (3D BAG), met inventaris, cijfers per gebouw, bronnen (Mapillary als beschrijving), wat niet gedaan is en wat in Electron beoordeeld moet worden; galerij: [hero-erfgoed.html](<hero-erfgoed.html>) |
| [LANDMARKS-HERO-STAD2.md](<LANDMARKS-HERO-STAD2.md>) | Hero-landmarks stad 2 (#1746, epic #1460): 222 gebouwen van de stad (onderwijs, zorg, cultuur, sport, hoogbouw) op de echte omtrek en hoogte uit OSM en 3D BAG; bouwer, bronnen, Mapillary-waarnemingen als data, meting per gebouw, wat geschat is en wat in Electron beoordeeld moet worden. Galerij met feedbackknoppen: [hero-stad2.html](<hero-stad2.html>). |
| [STATIONS-HERO.md](<STATIONS-HERO.md>) | Stations als hero (epic #1460): typenbibliotheek en 40 stukken bij 23 stations (streekstation, stationsgebouw, perronhalte, perrondak, busoverkapping, fietsenstalling) op de OSM-omtrek, inventaris van alle 29 stations, uiterlijk uit Mapillary als data, wat nog ontbreekt. Galerij met plattegrond, 3D en feedbackknoppen: [stations-hero.html](<stations-hero.html>). |
| [NEPINTERIEUR-22-11.md](<NEPINTERIEUR-22-11.md>) | Nepinterieur in de ramen (#1076): oorzaak (nulnormalen in de gevelbatch), de CPU-referentie van de interior-mapping, de testmatrix, de afstandsregel en wat in beeld te controleren is. |
| [INTERIEURS-VERIFICATIE-21-11.md](<INTERIEURS-VERIFICATIE-21-11.md>) | Interieurs: de lijst van wat in beeld en in het spel nog gecontroleerd moet worden (deur, gevel, licht, camera, mensen, kosten). |
| [PAGES-BUILD-21-11.md](<PAGES-BUILD-21-11.md>) | Proefbouw van de webversie voor GitHub Pages (lokaal, 21-11): bouwen, subpad, grootte (599 MB), wat getest is en wat niet, livebussen (CORS). |
| [PAGES-WORKFLOW-21-11.md](<PAGES-WORKFLOW-21-11.md>) | De handmatige Pages-workflow voor spel en marketing (#1090, ADR 0048): wereld uit de release, alleen Opus, spel onder /play/, hoe de coördinator deployt, wat er in web niet werkt, privacy. |
| [WEB-LADEN-29-11.md](<WEB-LADEN-29-11.md>) | Eerste start van de webversie gemeten en verkleind (#1428, #1427): wat de speler downloadt tot het menu, wat de modules (commentaar eruit) opleverden, wat niet kan (tegels zijn al gecomprimeerd, geen bundelaar), tweede bezoek, de melding zonder Opus. |
| [TELLING-29-11.md](<TELLING-29-11.md>) | Anonieme paginatelling van alleen de webversie (ADR 0055): wat wel en niet geteld wordt, uitzetten, en de stappen voor de eigenaar (GoatCounter-account, variabele GDE_COUNTER_CODE). |
| [TELEMETRIE.md](<TELEMETRIE.md>) | Wat spel en launcher na toestemming naar PostHog en Sentry sturen (ADR 0132): gebeurtenissen, velden, grenzen en wat de eigenaar moet instellen. |
| [DOWNLOADPAGINA-29-11.md](<DOWNLOADPAGINA-29-11.md>) | De keuzepagina op de Pages-root (Speel nu, Verder spelen, downloads), het spel onder /play/, vindbaarheid (meta, sitemap, robots), de opruim-worker voor de oude root en de downloadknoppen in de webbouw. |
| [LOD-SYSTEEM-23-11.md](<LOD-SYSTEEM-23-11.md>) | Het centrale LOD-systeem (23-11): lodlevels, lodregistry, lodkit3d en lod3d, de afstanden per soort en stand, de dither-overgang en de LOD-audit. |
| [LOD-GEBOUWEN.md](<LOD-GEBOUWEN.md>) | Gebouwen met vier LOD-niveaus (detail, massa met dak, blok, HLOD per blok): grenzen per stand, de dither in de verre laag, metingen en wat de TOP-5000-agent moet registreren (#1460). |
| [LOD-DEKKING-19-12.md](<LOD-DEKKING-19-12.md>) | De regel minstens 3 LOD-niveaus per massale of zware modelsoort: dekking per soort en de uitzonderingen met kosten S/M/L (#1460). |
| [REGIE-RONDE-24-11.md](<REGIE-RONDE-24-11.md>) | De regieronde van 24-11 (#1323, #1325): shotlicht, coverage over de schouder, de nieuwe regieregels in de cutscene-lint met baseline en de contactvellen voor en na. |
| [LETTERTYPE-LICENTIES.md](<LETTERTYPE-LICENTIES.md>) | Lettertypen met herkomst en licentie; Overpass voor alle borden in de wereld van de Godot-versie. |
| [MODEL-LICENTIES.md](<MODEL-LICENTIES.md>) | Licenties van 3D-modellen van derden die (omgezet) in de repo staan: bron, licentie (CC0), auteurshandle en waar ze in het spel zitten. |
| [MEUBEL-LICENTIES.md](<MEUBEL-LICENTIES.md>) | Licenties van de meubels in de flat en de keuken van akte 1 (omgezette CC0-modellen): bron, auteurshandle en waar ze staan. |
| [MISSIE-AAA-AKTE1-2.md](<MISSIE-AAA-AKTE1-2.md>) | AAA voor akte 1 en 2 (#955, #963): auditkaart per missie (nu, mist, AAA-versie, kosten, stand), de tussen-beats en nasleep, de aankleding bij start en doel, wachten met een tweede wachtende, wat niet is gedaan of bekeken. |
| [MISSIE-AAA-AKTE3-4.md](<MISSIE-AAA-AKTE3-4.md>) | AAA-auditkaarten voor de missies van akte 3 en 4 (M12 tot M21): wat er was, wat er bij kwam (openingsbeeld, tussenbeats, nasleep, aankleding, wachtspullen), de zes grensgevallen van de missieprop-audit en wat nog niet in beeld is bekeken. |
| [MISSIE-AAA-AKTE5-6-BIJBANEN.md](<MISSIE-AAA-AKTE5-6-BIJBANEN.md>) | AAA-auditkaarten voor akte 5 en 6, de bijbanen en Na het verhaal (#955, #956, #963). |
| [QTE-AUDIT-21-11.md](<QTE-AUDIT-21-11.md>) | Audit van de quicktime-events (#962): wat bleef, wat vervalt en de instelling Makkelijk, Normaal of Overslaan. |
| [SAMEN-SPELEN-HANDLEIDING.md](<SAMEN-SPELEN-HANDLEIDING.md>) | Canonieke regels: [.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md). Dit docu… |
| [SFX-GAPS.md](<SFX-GAPS.md>) | Inventaris van spelgebeurtenissen zonder eigen geluid of met een te algemeen geluid (UI, beloning, wereld-foley, omgeving per streek), met wat is gebouwd en wat nog open staat. |
| [SFX-DEKKING-21-11.md](<SFX-DEKKING-21-11.md>) | SFX ronde 5: audit van de geluidsdekking per gebied, de centrale geluidstabel `sfxmap.js`, de 221 nieuwe opnames, wat is gekoppeld en de sleutels voor de leads van de epics. Luisterpaneel: [SFX-LUISTER.html](<SFX-LUISTER.html>). |
| [SFX-KOPPELING-21-11.md](<SFX-KOPPELING-21-11.md>) | SFX ronde 6: van 39 naar 76 van de 100 gebeurtenissen gekoppeld aan echte spelacties, per koppelpunt met Samen-spelen-beleid, en de 24 die nog niet kunnen met de reden. |
| [SFX-LUISTERLIJST.md](<SFX-LUISTERLIJST.md>) | Wat een mens moet beluisteren van de nieuwe geluiden: waar je ze in het spel hoort, wat er niet goed mag klinken en hoe je het meldt. |
| [AUDIO-LICENTIES.md](<AUDIO-LICENTIES.md>) | Alle geluidsopnames met bron-URL, Freesound-id, titel, auteurshandle, licentie (CC0 of CC BY), bewerking, sha256 en datum; gegenereerd uit het manifest (ADR 0039). |
| [ANIMATIE-OBJECTEN.md](<ANIMATIE-OBJECTEN.md>) | Inventaris van alle animaties met voorwerpen (eten, drinken, bellen, tas, dragen, wapens, werktuigen, instrumenten, loophulpen), de meting zonder GPU (greep, boog, doorsteek, inhoud, timing, lichamen), de greeptabel `propgrips.js`, de galerij `animatie-objecten.html` en de controlelijst voor Electron (#1460). |
| [ANIMATIE-LICENTIES.md](<ANIMATIE-LICENTIES.md>) | Modellen en animatiesets van de mensen (Quaternius Ultimate Modular Men/Women en Universal Animation Library, CC0): bron, licentie, wat in de repo staat en hoe het is omgezet (ADR 0050). |
| [ANIMATIE-ONTWERP-1520-1533.md](<ANIMATIE-ONTWERP-1520-1533.md>) | Ontwerpnotitie: animatiestatemachine (prioriteiten, one-shots, opstaan na een val) en het deurpunten- en instapmodel per voertuigtype. |
| [ANIMATIE-LAGEN.md](<ANIMATIE-LAGEN.md>) | Bovenlijflagen op de modulaire mensen (lopen + telefoneren, rennen + richten, staan + zwaaien, dragen, drinken): acties, voorrang, mengtijden, voorwerpen in handen, hoe je een combinatie toevoegt en hoe de laag over Samen spelen reist (#1403). |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint 22-11 graphics (mensen, voertuigen, dieren): echte kippen, kudde-poses, vier schaapsoorten, bestuurder met hysterese, kleurrijker verkeer; voor en na en wat nog in beeld bekeken moet worden. |
| [SFEER-ONTWERP.md](<SFEER-ONTWERP.md>) | Wereldsfeer en detail (v077): lichtsnoeren, neon, Witte Paard, fietsenstalling, schepen, duiven, concertlicht, blauwe uur: opbouw, budget, Samen spelen en wat niet is gedaan. |
| [STADION-SFEER-29-11.md](<STADION-SFEER-29-11.md>) | Het publiek, scorebord, licht, vuurwerk en geluid van de Euroborg: modules, dichtheid per gelegenheid en kwaliteit, plafonds, Samen spelen en wat niet is gedaan. |
| [golf3-p29-STAND.md](<golf3-p29-STAND.md>) | Stand en overdracht van pakket 29 (verhaalsquad): per canonbesluit wat is herschreven, de volgende stappen, de stem en de valkuilen. |
| [golf7-wens-16-STAND.md](<golf7-wens-16-STAND.md>) | Stand van wensenpakket 16 (perf, camerahouder, lettertypen, knal, rookpreek, schadevrij, buspunten): per issue wat gebouwd is, de test en wat niet gezien is. |
| [BESLUITEN-0.72.md](<BESLUITEN-0.72.md>) | De besluiten die voor release 0.72.0 zijn genomen, per issue en per pakket met de reden, wat is afgewezen en de test (Samen spelen, sport, economie, bijbanen, HUD, techniek en meer). |
| [CHANGELOG-0.72-concept.md](<CHANGELOG-0.72-concept.md>) | Concept van de changelogregels voor 0.72.0, per werkstroom een eigen kopje; de coördinator neemt ze bij de release over in CHANGELOG.md. |
| [CANON-BESLUITEN-13-12.md](<CANON-BESLUITEN-13-12.md>) | De vijftien canonbesluiten van de eigenaar van 13-12 (kraak op stap 222, Tessa van het erf, Mem als oma, Jelle eerlijke concurrent, de eindes, verzonnen namen) en waar ze zijn doorgevoerd. |
| [AUDIO-GLITCHES-21-11.md](<AUDIO-GLITCHES-21-11.md>) | Melding van Nikky over glitches en ruis: hypotheses, wat bewezen is, de limiter en de diagnose, en een checklist voor het apparaat. |
| [AVOND-ARTEFACTEN-29-11.md](<AVOND-ARTEFACTEN-29-11.md>) | Melding "rare dingen in beeld bij snel rijden in de avond": drie gevonden oorzaken (streepjes-spoken van HDR-lampen, springende nachtrig-lichten, lampen die op de rand verschijnen), wat niet gereproduceerd is en de vraag om een screenshot. |
| [KWALITEIT-MODELLEN-29-11.md](<KWALITEIT-MODELLEN-29-11.md>) | Norm voor modellen dichtbij en de stand voor en na: treinreizigers als echte mensen, koe en paard uit het dierenpakket, terrasstel en marktwaren van de Grote Markt, en de schuld die nog openstaat. |
| [AUDIO-CUTSCENEMIX-28-11.md](<AUDIO-CUTSCENEMIX-28-11.md>) | De muziek onder spraak in cutscenes: meting van de eerste 30 minuten, de regels (ducking, stand per scène, stings in de stilte), de test en wat niet beluisterd is. |
| [GELUID-UX-01-12.md](<GELUID-UX-01-12.md>) | Geluid in de eerste uren (UX-audit 01-12): radioniveaus, einde en begin van nummers, menu-lus, gelijkgetrokken alledaagse opnames, live meting en wat beluisterd moet worden. |
| [GELUID-EERSTE-HALFUUR-29-11.md](<GELUID-EERSTE-HALFUUR-29-11.md>) | Meting van het geluid van het eerste halfuur (319 stemregels, cutscenemix, ambient): luidheid nieuw tegenover oud, duren, bevindingen en wat niet beluisterd is. |
| [GEWONE-DAGEN-29-11.md](<GEWONE-DAGEN-29-11.md>) | Gewone dagen, flashbacks en stadsreacties (#1370, #1371): wat er is, de regels die de test bewaakt, Samen spelen en wat nog niet af is. |
| [LOOPBAAN-KEUZE.md](<LOOPBAAN-KEUZE.md>) | Loopbaan-keuzemomenten: ontwerp, data-laag en keuzekaart (verder, dieper of later), met wat nog niet is aangesloten. |
| [LOOPBAAN-KEUZE-EINDRAPPORT-29-11.md](<LOOPBAAN-KEUZE-EINDRAPPORT-29-11.md>) | Eindrapport van de eerste bouwronde van de loopbaan-keuzemomenten. |
| [LOOPBAAN-KEUZE-STATUS-29-11.md](<LOOPBAAN-KEUZE-STATUS-29-11.md>) | Stand en vervolgstappen voor de koppeling van de keuzemomenten aan story.js en het Overzicht. |
| [LOOPBAAN-VROEG-29-11.md](<LOOPBAAN-VROEG-29-11.md>) | Vroege loopbaanstart: vanaf welk punt boeren en voetballen nu kunnen, en de vrije keuze vanaf het Loket (M03) met regels, economie en Samen spelen. |
| [LOOPBAAN-TRIGGER-RAPPORT-29-11.md](<LOOPBAAN-TRIGGER-RAPPORT-29-11.md>) | Rapport van de trigger van de loopbaankeuze in story.js: wat er gekoppeld is en wat nog volgt (bedrijfsmomenten). |
| [OPENING-DRAAIBOEK-31-12.md](<OPENING-DRAAIBOEK-31-12.md>) | Draaiboek van de nieuwe opening: de vraag van de eigenaar, de shots en de beweging, muziek en dialoog. |
| [OPENING-DUBBEL-29-11.md](<OPENING-DUBBEL-29-11.md>) | Waarom de opening dubbel speelde en de stem werd afgekapt: tijdlijn voor en na, oorzaken, reparaties en wat niet beluisterd is. |
| [AUDIO-BUDGET-28-11.md](<AUDIO-BUDGET-28-11.md>) | Audio-opslag en laadbudget: gemeten stand (299 MB, 4.896 stemclips), doorrekening naar 40 en 80 uur, budgetten voor web, installatie en laadlast, en de uitkomst (mp3-terugval op het web tot ca. 53 uur). |
| [VERFIJNING-22-11-AUDIO.md](<VERFIJNING-22-11-AUDIO.md>) | Verfijnronde geluid, muziek en radio: de randgevallen in de zuivere audiomodules, wat er is vastgezet en wat bewust niet. |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint 22-11, flow en bediening: stappen per speler-flow (nieuw spel, doorgaan, reizen, Samen aansluiten) voor en na, de meting met flow_stappen_test, en wat in beeld bekeken moet worden. |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint 22-11, gebied verhaal: schrijfkwaliteit akte 1 tot en met 5, voor en na, tests en wat in beeld bekeken moet worden. |
| [VERFIJNING-22-11-TOEGANKELIJKHEID.md](<VERFIJNING-22-11-TOEGANKELIJKHEID.md>) | Verfijnronde 22-11 op Toegankelijkheid en Instellingen: wrijving, oplossing, bewijs, wat bewust niet en wat in beeld bekeken moet worden. |
| [ICONEN-LICENTIE.md](<ICONEN-LICENTIE.md>) | De Phosphor-iconenset (MIT): licentietekst, naamsvermelding en hoe je een icoon toevoegt (ADR 0041). |
| [MERK-INVENTARIS-21-11.md](<MERK-INVENTARIS-21-11.md>) | Waar het logo, het icoon en het marketingbeeld staan in zeefdruk (website, Steam, socialkaart, app-iconen) en wat nog beeld vraagt. |
| [ICONEN-INVENTARIS-20-11.md](<ICONEN-INVENTARIS-20-11.md>) | Waar het spel iconen tekent (inline SVG, emoji, unicode) en wat al naar de Phosphor-iconenmodule is overgezet. |
| [AUDIO-STAPPEN-WEER.md](<AUDIO-STAPPEN-WEER.md>) | Voetstappen, regen, wind, onweer, zomerambiance en de auto-lussen (drift en motor) met opnames: de koppeling, de ondergronden, de afstandsregels, het meten en wat niet is gelukt. |
| [VOERTUIGEN-AUDIT-28-11.md](<VOERTUIGEN-AUDIT-28-11.md>) | Voertuigaudit 28-11: contactvellen van alle typen, 20 bevindingen met stand, de reparaties (gele platen, velg op LOD 1), #1410 (pop-in van geparkeerde auto's en late LOD's) en het geordende plan voor de grote upgrades. |
| [VOERTUIGEN-KOOP-29-11.md](<VOERTUIGEN-KOOP-29-11.md>) | Voertuigen kopen en huren (29-11): waarom je bij de garage en de landdealers niets kon kopen, het loket bij elke Garage Knalpot, trekker huren, gevelborden op de echte muur en `scripts/garage_kopen_test.mjs`. |
| [BIJBEL-CONFORMITEIT-29-11.md](<BIJBEL-CONFORMITEIT-29-11.md>) | Bijbel-conformiteit buiten de verhaalscènes: zijn alle voertuigen er (tabel met geschiedenis), plekken, loopbanen, specsystemen, top 10 afwijkingen. |
| [VOERTUIGEN-AUDIT-29-11.md](<VOERTUIGEN-AUDIT-29-11.md>) | Voertuigaudit 29-11: alle 55 winkelvoertuigen en 30 families (aanwezig, te krijgen, bewaarbaar, gast), waarom de Raket in de garage ontbrak, de limo-vrijspeelregel en `scripts/vehicles_complete_test.mjs`. |
| [VLOOT-VERDELING.md](<VLOOT-VERDELING.md>) | Eigen voertuigmodellen per echte klasse en de vlootverdeling (#1460, 19-12): de audit van de 24 modellen, de 25 catalogusmodellen en twee vrachtwagenvormen (GTA-aanpak, verzonnen namen), de verdeling per wijk, kleur en leeftijd, de modelcode in de snapshot en de tests; de galerij staat in `voertuigen-galerij.html`. |
| [AUDIO-VOERTUIGEN.md](<AUDIO-VOERTUIGEN.md>) | Helikopter, vliegtuig en motorboot met CC0-opnames: de bronnenlijst (Freesound-id, auteur, licentie), de koppeling van toeren, gas en snelheid aan toonhoogte en niveau en wat niet is beluisterd. |
| [golf13-feedback-STAND.md](<golf13-feedback-STAND.md>) | Hercontrole van de gesloten hertest-issues en checklistpunten (#1668): gedaan, volgende stappen, wat niet in beeld is gezien. |
| [golf13-feedback-TABEL.md](<golf13-feedback-TABEL.md>) | Tabel per hertest-issue: bewijs in commits, tests en changelog en of het nog op beeld wacht. |
| [DEDICATED-SERVER.md](<DEDICATED-SERVER.md>) | Een server hosten (#1460): de handleiding bij het serverpakket van de release: downloaden, starten, configureren, poorten, achtergronddienst, updaten, veiligheid en problemen. |
| [SERVER-HOSTING.md](<SERVER-HOSTING.md>) | Dedicated server (#450): beheerdersrunbook, CLI en de bewuste eigenaarsbeslissingen. |
| [TESTGATEN-799.md](<TESTGATEN-799.md>) | Welke boot-/streamingpaden nu gedragstests hebben en welke een browser of Electron vragen. |
| [SOCIAL-EN-WEBSITE.md](<SOCIAL-EN-WEBSITE.md>) | Stand: 20 oktober 2026. Het plaatje is gemaakt (`docs/social-preview.png`, hieronder) en de About-tekst en… |
| [SPECS-FIRE.md](<SPECS-FIRE.md>) | Twee systemen die elkaar aanvullen, zolang de rolverdeling vastligt. Dit bestand |
| [VERFIJNING-22-11-KLEDING-TUNING.md](<VERFIJNING-22-11-KLEDING-TUNING.md>) | Verfijnronde 22-11: kleding, kapper, tuning en interieurs. Wrijving, oplossing en bewijs per onderdeel, wat bewust niet en wat nog in beeld bekeken moet worden. |
| [SPRINT-22-11-LEESBAARHEID.md](<SPRINT-22-11-LEESBAARHEID.md>) | Sprint leesbaarheid en taal 22-11: wat `scripts/tekst_kwaliteit_audit.mjs` bewaakt, voor en na (routepunt, duizendtallen, halo op de HUD-melding) en wat nog in beeld bekeken moet worden. |
| [SPELERSMENU-UX-21-11.md](<SPELERSMENU-UX-21-11.md>) | Canonieke regels: [.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md). UX-audit en ontwerp van het spelersmenu van Samen spelen (21-11). |
| [SAMEN-FLOW-UX-22-11.md](<SAMEN-FLOW-UX-22-11.md>) | Canonieke regels: [.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md) en [ui-taal.md](../.specs-fire/standards/ui-taal.md). De Samen-spelen-flow als wizard (#1011): voor en na, stapkaart, wie wat ziet, metingen. |
| [BEKENDE-BEPERKINGEN-0.64.0.md](<BEKENDE-BEPERKINGEN-0.64.0.md>) | Naslag. Wat in 0.64.0 niet getest of niet af is (Samen spelen, nog niet gespeelde onderdelen, visuele puntjes, verkorte releasegate). |
| [BEKENDE-BEPERKINGEN-0.65.md](<BEKENDE-BEPERKINGEN-0.65.md>) | Naslag (concept). Wat in 0.65 niet getest of niet af is: Samen spelen, niet in beeld bekeken, prestaties en de gate. |
| [BUSSEN-LIVE-21-11.md](<BUSSEN-LIVE-21-11.md>) | Naslag bij #395 en #922: live buslocaties als USP, de bron en de kaartlaag (stand 21-11). |
| [PERF-START-21-11.md](<PERF-START-21-11.md>) | Spel starten: stilstand in de opening (#1046), meting en aanpak. |
| [PERF-STIL-21-11.md](<PERF-STIL-21-11.md>) | Stille meting 0.44 tegen 0.64 tegen main op Laag, Hoog en Ultra, start van een nieuw spel en Electron 45.3.3 (#1008, #1015). |
| [PERF-BISECT-21-11.md](<PERF-BISECT-21-11.md>) | Naslag. Bisect van de opwarmregressie 0.44 naar 0.64: waar ze zit, de tegelpinning sinds #314 en de proeffixes zonder effect (#1052). |
| [INEFFICIENTIE-21-11.md](<INEFFICIENTIE-21-11.md>) | Audit van inefficiënties in data, pakket, opstart en hot paths (#1066): top-20 met winst, wat gefixt is en welke Electron-metingen nog nodig zijn. |
| [PERF-TEGELSTREAM-21-11.md](<PERF-TEGELSTREAM-21-11.md>) | Tegelstroom zonder uitbarstingen (#1052): de plaatsingsvensters waren de bron, achtergrondwerk en vasthouding, meting Hoog en Ultra. |
| [PERF-REGRESSIE-22-11.md](<PERF-REGRESSIE-22-11.md>) | Naslag. Perf-regressie ring, foot en spoor sinds v0.64.0: bisect naar `c5b375720` (#1052), de afvoer van de plaatsingstegels, de fix en wat open blijft. |
| [PERF-NORM-HERIJKING-22-11.md](<PERF-NORM-HERIJKING-22-11.md>) | Tijdelijke herijking van de p95-norm van ring en spoor (52 ms, gate-set `release`, #1184): meetreeks, afweging, opheffingsvoorwaarde en vervolg-epic. |
| [QOL-STAND-21-11.md](<QOL-STAND-21-11.md>) | QoL-stand van epic #985: de 52 bevindingen van 17-11 en wat ervan af is. |
| [BALANS-21-11.md](<BALANS-21-11.md>) | Naslag. Economiebalans met een sim van 10 uur: verdienste per uur, de Duizendpoot (#1050) en de voor/na-tabel. |
| [MOEILIJKHEID-21-11.md](<MOEILIJKHEID-21-11.md>) | Naslag. Moeilijkheid per save (#1169): niveau en opties, de kaart bij een nieuw spel, de tabel van alle opties met bereik en standaard, de Samen-regel en de migratie. |
| [VERKEER-AUDIT-21-11.md](<VERKEER-AUDIT-21-11.md>) | Verkeers- en wereldleven-audit (#1047 tot #1049, bochtbogen 22-11): AI-verkeer, parkeren, voetgangers, fietsers. |
| [WEGEN-DICHT-29-11.md](<WEGEN-DICHT-29-11.md>) | Dichtgezette wegen (#1049): de lijst, de herkenning op het knooppuntpaar, de slagbomen en de veiligheidstoets. |
| [WERELD-AUDIT-21-11.md](<WERELD-AUDIT-21-11.md>) | Wereldaudit: props en gebouwen op verkeerde plekken over de hele provincie (#1044, #1045). |
| [SAMEN-MISSIES-20-11.md](<SAMEN-MISSIES-20-11.md>) | Audit en voorstel. Wat een gast nu doet in elke missie, bijbaan en wedstrijd, welke onderdelen van nature gezamenlijk zijn en per onderdeel een rol per speler, beloning per speler, wegvallen en later aansluiten en schaal van 1 tot 4 spelers; plus wat in ronde #983 is gebouwd (M30 bolwerken, pannenkoekenwedstrijd, bezorgen met verdeelde adressen) en wat niet is gezien. Regels: [`.specs-fire/standards/multiplayer.md`](../.specs-fire/standards/multiplayer.md). |
| [SLOGAN-23-11.md](<SLOGAN-23-11.md>) | Nieuwe slogan en ondertitel van de titelkaart (23-11): zes kandidaten per zin, de scores van een panel (marketeer, Groninger, recensent), de winnaars en waar ze staan. |
| [SPELERSGIDS.md](<SPELERSGIDS.md>) | Voor spelers. Kort en feitelijk wat 0.65.0 kan: moeilijkheid, instellingen en toegankelijkheid, radiozenders, Bezit en snackwagen, voetbal, kleding en tuning, panden, bijbanen en Samen spelen. |
| [SPEELGIDS-4-SPELERS.md](<SPEELGIDS-4-SPELERS.md>) | Naslag. Speelgids voor de eigenaar en drie vrienden (18+): installeren, Samen spelen, passive mode en PvP, opnieuw verbinden, overslaan, bugs melden en bekende beperkingen. Verwijst voor de verbinding naar SPEELGIDS-VIER-SPELERS.md. |
| [SPEELGIDS-VIER-SPELERS.md](<SPEELGIDS-VIER-SPELERS.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/multiplayer.md`](../.specs-fire/standards/multiplayer.md). Korte gids voor vier spelers over internet: hosten, meedoen, wat is getest (#983) en wat niet (NAT, STUN), met de eerste stappen als het niet lukt. |
| [SAMEN-SPELEN-RONDE-20-11.md](<SAMEN-SPELEN-RONDE-20-11.md>) | Naslag. Ronde van 20-11 voor Samen spelen met vier: de HUD-bewaking van gastbijbanen, de spookvelden, wat de echte Electron-runs bewezen en wat open staat. |
| [VERFIJNING-22-11-SAMEN.md](<VERFIJNING-22-11-SAMEN.md>) | Naslag. Verfijnronde Samen spelen van 22-11: twintig verbeteringen met bewijs, wat bewust niet is gedaan en wat nog in beeld of met een echte speler bekeken moet worden. |
| [SPEELTEST.md](<SPEELTEST.md>) | Voor mensen die de game nog niet kennen. Speel ongeveer 45 tot 60 minuten; zonder save begint het verhaal m… |
| [SPEELTEST-0.75.0.md](<SPEELTEST-0.75.0.md>) | Speeltestgids voor de eigenaar bij 0.75.0: Meld dit (F10), drie blokken, wat nog niet in beeld is bekeken en de meldingen bundelen. |
| [STEAM-CHECKLIST.md](<STEAM-CHECKLIST.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standar… |
| [STEAM-KLAAR.md](<STEAM-KLAAR.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standar… |
| [VERHAAL-VERIFICATIE-21-11.md](<VERHAAL-VERIFICATIE-21-11.md>) | Verificatie van de verhaal-epic: wat getest is, wat nog in beeld en gehoor te controleren is, de stemmenlijst en wat nog niet is gebouwd. |
| [VERHAAL-TEMPO-21-11.md](<VERHAAL-TEMPO-21-11.md>) | Lengte- en tempoplan: speeltijd per akte (ontwerpraming), tempocurve, regels tegen filler, rustpunten en versnellers, de speler bepaalt het tempo. |
| [SPEELDUUR-29-11.md](<SPEELDUUR-29-11.md>) | Speelduurmeting (#1392, #1391): minuten per verhaalstap en hoofdstuk (minimum, typisch, maximum), losse inhoud, geldcurve en gatenlijst tegen het doel van 40 tot 80 uur; model, geen speelmeting. |
| [VERHAAL-GATEN-29-11.md](<VERHAAL-GATEN-29-11.md>) | Verhaalgaten (#1392): de bijbel en de scripts tegen wat er in het spel zit, top 15 van wat de speler mist, wat gerepareerd is en per gat bestanden, test en kosten |
| [SPEELDUUR-IJKING-29-11.md](<SPEELDUUR-IJKING-29-11.md>) | Ijking van het speelduurmodel (29-11): correctiefactoren per soort stap met bron en zekerheid, nieuwe totalen (hoofdlijn 22,4, alles samen 45,0 uur typisch), streef hoofdlijn 30 uur en wat niet gemeten is. |
| [VERHAAL-DIEPTE-PLAN-29-11.md](<VERHAAL-DIEPTE-PLAN-29-11.md>) | Plan voor een diepere verhaallijn (29-11): per hoofdstuk het gat tot 30 en 40 uur hoofdlijn en de aanbevolen speelbare inhoud, loopbanen, gebieden, personages en motieven. |
| [VERHAAL-THUIS-21-11.md](<VERHAAL-THUIS-21-11.md>) | Thuis per verhaalstap: vier verhuizingen over de aktes, het homebase-model, migratie, Bezit-pand als thuis en wat nog te koppelen is. |
| [VERHAAL-WEGHALEN-21-11.md](<VERHAAL-WEGHALEN-21-11.md>) | Wat uit het verhaal verdwijnt (gaswinning en aardbevingen): per plek oud, nieuw en wat dat voor de stemmen betekent. |
| [VERHAAL-RELATIE-21-11.md](<VERHAAL-RELATIE-21-11.md>) | Relatie-bijbel van Tammo en Tessa: waarom ze vrienden zijn, hun taal, de carrière-matrix, 14 bewijsmomenten, hoe dit de romantiek draagt en de personagekaarten. |
| [VERHAAL-INSPIRATIEPLAN-21-11.md](<VERHAAL-INSPIRATIEPLAN-21-11.md>) | Doseringstabel van de goedgekeurde inspiratie-ideeën over akte 1 tot en met Deel 4: wat er nu in de scripts staat, wat alleen een plan is (en waarom), nieuwe personages, humorbeats en de regel voor Samen spelen. |
| [VERHAAL-INSPIRATIE-21-11.md](<VERHAAL-INSPIRATIE-21-11.md>) | Inspiratie uit Moffel en Piertje, Dharma & Greg en Melissa & Joey (Kit & Mouse niet te verifiëren): archetypes, mechanieken en 30 onderdelen met vragenlijst voor de eigenaar. |
| [VERHAALCANON-21-11.md](<VERHAALCANON-21-11.md>) | Canonblad en audit: Tammo en Tessa zijn net afgestudeerd (24), kennen elkaar uit de studie; wat er in docs en speltekst veranderde en welke 4 gesproken regels opnieuw moeten. |
| [TESSA-CIJFERS.md](<TESSA-CIJFERS.md>) | Gecontroleerd op 17 oktober 2026 met publieke CBS-pagina's. Het feitenblok |
| [TAAL-VAN-DOCUMENTATIE.md](<TAAL-VAN-DOCUMENTATIE.md>) | Besluit voor de eigenaar: Nederlands of Engels in de docs, met de meting en twee opties. |
| [TAALREGEL-STAD-OMMELAND-22-11.md](<TAALREGEL-STAD-OMMELAND-22-11.md>) | De Stad, het Ommeland en Grunn: wanneer zeg je welk woord, de gebiedslabels en wat er is aangepast. |
| [STAD-GRUNN-AUDIT-22-11.md](<STAD-GRUNN-AUDIT-22-11.md>) | Gegenereerde audit (`scripts/stad_grunn_audit.mjs`): per voorkomen van Grunn A (Stad), B (blijft) of C (twijfel). |
| [TUNING-21-11.md](<TUNING-21-11.md>) | Autotuning (Pimp my Ride, #1155): besluiten, bestanden, grenzen voor de wereld (hoogstens 5%), snackwagen, koppelingen. |
| [TUNING-VERIFICATIE-21-11.md](<TUNING-VERIFICATIE-21-11.md>) | Autotuning: wat getest en gezien is (headless) en wat de sweep nog moet bekijken. |
| [TUNING-KLEDING-STAND-22-11.md](<TUNING-KLEDING-STAND-22-11.md>) | Tuning en kleding: matrix per wens (gedaan, ontbreekt) voor de epics #1155 en #1151. |
| [UITLEG-MET-ICONEN.md](<UITLEG-MET-ICONEN.md>) | De regelwidget: uitleg met iconen en animaties in plaats van tekst, naar het voorbeeld van de eierrit, en de lijst van plekken waar de speler nu iets moet raden. |
| [TESTEN.md](<TESTEN.md>) | `node scripts/test_all.mjs` draait de tests in fasen en schrijft een rapport met een korte Nederlandse same… |
| [TRAILER-CONTROLE.md](<TRAILER-CONTROLE.md>) | Drie trailers uit het echte spel (geen nagebouwde beelden): een gameplaytrailer (78,0 s), een verhaaltraile… |
| [VLIEGSCHOOL.md](<VLIEGSCHOOL.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/mechanica.md`](../.specs-fire/standard… |
| [WOORDENLIJST.md](<WOORDENLIJST.md>) | Naslag. De regels staan in de canonieke spec [`.specs-fire/standards/ui-taal.md`](../.specs-fire/standards/… |
| [groningen-memes-onderzoek.md](<groningen-memes-onderzoek.md>) | Aanvulling op `docs/groningen-memes.md`. Webonderzoek van oktober 2026 (RTV Noord, |
| [groningen-memes.md](<groningen-memes.md>) | Gebaseerd op een onderzoek (via Copilot, september 2026), samengevat en gefilterd |
| [markt-gebouwen.md](<markt-gebouwen.md>) | Research notes behind `game/js/marktgebouwen.js` and the Stadhuis and |
| [personages.md](<personages.md>) | Deze personagebijbel houdt de personages consistent: in dialogen, telefoontjes, gesprekjes in de auto, TTS-… |
| [PERSONAGES-DOSSIERS-21-11.md](<PERSONAGES-DOSSIERS-21-11.md>) | Personagedossiers: 82 castingkaarten (wonen per akte, achtergrond, relaties, canon of voorstel), de kaart "Wie is dit?" in Verhaal › Personages, werkwijze voor nieuwe personages en de gevonden inconsistenties. |

## Een document toevoegen

1. Hoort de regel in een spec? Zet hem daar (en houd de doc kort als uitleg).
2. Zet bovenaan de doc een "Naslag"-blok met de spec waarnaar hij verwijst.
3. Zet de doc in de tabel hierboven (alfabetisch) met één regel uitleg.
4. Is het een verslag of plan dat niet meer actueel is? Zet het in `archief/<jaar-maand>/`
   met een kop "Gearchiveerd op …; vervangen door …" en relatieve links die blijven werken.


| [ACTIVITEITEN-TWEEDE-LAAG.md](<ACTIVITEITEN-TWEEDE-LAAG.md>) | Per activiteit wat er na de medaille nog te halen is, met de bewuste uitzonderingen (#800, punt 14). |
| [HERKENNINGSPUNTEN.md](<HERKENNINGSPUNTEN.md>) | Album van de kerken, molens en borgen in de provincie: data, telling en de route naar het dichtstbijzijnde open punt (#820). |
| [BUGS-OPEN-20-11.md](<BUGS-OPEN-20-11.md>) | Stand van de open bugs en wensen op 20-11 voor 0.64.0 (Samen spelen, Bourtange, bruggen, missies): wat in code zit, wat niemand zag en wat te groot is, met schatting. |
| [BUGTRIAGE-29-11-missies-logica.md](<BUGTRIAGE-29-11-missies-logica.md>) | Triage 29-11 van 15 open bugissues (missies, opslag, geld, heli): per issue opgelost-bewezen of open, met test en reden. |
| [HERTEST-TRIAGE.md](<HERTEST-TRIAGE.md>) | Triage van de 485 issues met label hertest: per categorie wat in code bewezen is, wat beeldbewijs nodig heeft en een werklijst van 30. |
| [BOURTANGE-MONUMENT-22-11.md](<BOURTANGE-MONUMENT-22-11.md>) | Bourtange als monument: onderzoek naar de echte vesting, wat het spel modern toonde, de monumentgebied-regel (heritagearea.js) en de plekken voor de screenshotjacht (#953) |
| [HERTEST-22-11.md](<HERTEST-22-11.md>) | Draaiboek van de hertest-ronde van 22-11: scenes per issue, de ene bewijspagina met Opgelost / Nog niet / Nieuw punt en het sluiten met gh (dry-run standaard). |
| [ONDERZOEK-REFERENTIEGAMES.md](<ONDERZOEK-REFERENTIEGAMES.md>) | Onderzoek naar wat bekende open-wereldgames leuk maakt, en wat GDE daarvan heeft overgenomen (#811–#821). |
| [VERKENNING-PROVINCIE.md](<VERKENNING-PROVINCIE.md>) | Klein plan voor de verkenlaag buiten de stad (A15-A20) op bestaande infrastructuur. |
| [WERELDKLEUREN-21-11.md](<WERELDKLEUREN-21-11.md>) | Werkdocument bij de vraag van de eigenaar: inventaris van de kleurbronnen van de 3D-wereld, de subtiele stap naar het designsysteem (`worldpalette.js`, `WERELD_DS_MENG`, `?dswereld`), kleurplaat, voor-en-na en wat niet is gezien. 
| [WERELDKLEUR-21-11.md](<WERELDKLEUR-21-11.md>) | Wereldkleur: een subtiele DS3-kleurtaal voor de 3D-wereld (`worldgrade.js`, stand Uit/Subtiel/Drukwerk): kleurkaart, grading per dagdeel en weer, metingen zonder Electron en besluiten.
| [WERELDKLEUR-VERIFICATIE-21-11.md](<WERELDKLEUR-VERIFICATIE-21-11.md>) | Draaiboek voor de Electron-sweep van de wereldkleur: schermen, tijden en weer, schakelaar-vergelijking en perf A/B. ||
| [HERTEST-NIEUWE-PROBLEMEN-22-11.md](<HERTEST-NIEUWE-PROBLEMEN-22-11.md>) | Hertest 22-11: nieuwe visuele problemen uit de beoordeling, geclusterd, met issue (#1187 t/m #1203 en comments op bestaande issues) en beeldverwijzing. |
| [SPRINT-22-11-GEBIED.md](<SPRINT-22-11-GEBIED.md>) | Sprint 22-11 licht en kleur: mist en torens, zachte schaduwen bij lage zon, grasvariatie, gouden wolken, voor en na en wat in beeld bekeken moet worden. |
| [WERELDKLEUR-VERIFICATIE-21-11.md](<WERELDKLEUR-VERIFICATIE-21-11.md>) | Draaiboek voor de Electron-sweep van de wereldkleur: schermen, tijden en weer, schakelaar-vergelijking en perf A/B. ||
| [ANTIGRAVITY-AFSTEMMING-28-11.md](<ANTIGRAVITY-AFSTEMMING-28-11.md>) | Afstemming met Antigravity: welke gebieden wij bouwen, waar zij kunnen helpen en hoe we branches en tests delen. |
| [KAART-PERF-22-11.md](<KAART-PERF-22-11.md>) | Kaart-perf: bitmap-schalen tijdens pan/zoom, vaste laag op eigen doek en breedtecache voor labels, met microbench. |
| [MENU-ONTHULLING-22-11.md](<MENU-ONTHULLING-22-11.md>) | Menu-onthulling: Land en bedrijf, Voetbal, Visboek, percelen en snackwagen verschijnen pas via het verhaal (featurereveal.js). |
| [OPSLAG-SAVE-VS-GLOBAAL-22-11.md](<OPSLAG-SAVE-VS-GLOBAAL-22-11.md>) | Opslag: welke voortgang bij een save hoort en welke globaal is (savescope.js), met migratie. |
| [verhaal/TTS-DEKKING-29-11.md](<verhaal/TTS-DEKKING-29-11.md>) | TTS-dekking 29-11: audit van alle gesproken bronnen (`scripts/audio/spraakdekking.mjs`), bevindingen over de stille Jelle- en Rikus-regels en de lijst nog in te spreken ([TTS-ONTBREKEND-29-11.md](<verhaal/TTS-ONTBREKEND-29-11.md>), 74 regels). |
| [verhaal/TTS-HEROPNAME-29-11.md](<verhaal/TTS-HEROPNAME-29-11.md>) | Clips die na de stemmeting opnieuw moeten of eerst beluisterd moeten worden (id, regel, reden). |
| [BUGTRIAGE-29-11-wereld-spoor-verkeer.md](<BUGTRIAGE-29-11-wereld-spoor-verkeer.md>) | Bugtriage 29-11, cluster wereld, spoor en verkeer: per issue opgelost-bewezen, open of niet gezien. |
| [BUGTRIAGE-29-11-voertuigen-personages.md](<BUGTRIAGE-29-11-voertuigen-personages.md>) | Bugtriage 29-11, cluster voertuigen en personages: per issue opgelost-bewezen, gerepareerd of open, met testbewijs. |
| [BUGTRIAGE-29-11-voertuigen-2.md](<BUGTRIAGE-29-11-voertuigen-2.md>) | Bugtriage 29-11 (tweede ronde), cluster voertuigen: #1418, #1416, #1410, #1348, #1033, #1025, #1020, #1018, #926 en #1178, met testbewijs en wat open blijft. |
| [BUGTRIAGE-29-11-ui-thuis.md](<BUGTRIAGE-29-11-ui-thuis.md>) | Bugtriage 29-11, cluster ui-thuis: per issue (#1425, #1412, #1407, #1405, #1228, #1189, #1178, #1075, #1141, #1344, #1343, #1060, #1068) opgelost-bewezen, open of niet te beoordelen, met het testbewijs. |
| [BUGTRIAGE-29-11-verhaal.md](<BUGTRIAGE-29-11-verhaal.md>) | Bugtriage 29-11, cluster verhaal (#1437, #1436, #1430, #1426, #1406, #1404, #1343, #1342, #1338, #1331, #1299, #1201, #1145, #1144): per issue bewijs, open punten en een gerepareerde rode test. |
| [BUGTRIAGE-29-11-ui.md](<BUGTRIAGE-29-11-ui.md>) | Bugtriage 29-11, cluster ui (instellingen, radio, hoofdmenu, jachtissues, toetsplaatjes, kaartontdekking, holle tests): per issue oordeel met testbewijs. |
| [BUGTRIAGE-30-11-regie.md](<BUGTRIAGE-30-11-regie.md>) | Triage 30-11 (gate-regie): regie boven de baseline hersteld (slotbeeld, openingsbeeld, assprong, camera in geometrie, kijkrichting) zodat de lint-stap groen is. |
| [BUGTRIAGE-30-11-ui.md](<BUGTRIAGE-30-11-ui.md>) | Bugtriage 30-11, cluster ui (ronde 4): #1433, #1297, #1075, #1198, #990, #1021 met oordeel en bewijs. |
| [BEELD-QA-29-11-wereld.md](<BEELD-QA-29-11-wereld.md>) | Beeld-QA wereld en voertuigen 29-11: wat in het draaiende spel is bekeken (stuurwielen, brug, loket, luchtverkeer), de bevinding over Kist Kees en het ambient verkeer, en wat niet is bekeken |
- [SOFTLOCK-VRIJ-01-12.md](SOFTLOCK-VRIJ-01-12.md): geen enkele missie kan softlocken: invarianten, vangnet, testdekking en wat niet gedekt is (01-12)
- [golf14-voertuigen-STAND.md](golf14-voertuigen-STAND.md): Stand golf14-voertuigen (#1664, #1578, #1558, #1514, #1507)
- [golf15-verificatie-STAND.md](golf15-verificatie-STAND.md): Stand golf15-verificatie (verificatie 14-12, #1699, #1700, #1702-#1705)
- [golf10-huizen-STAND.md](golf10-huizen-STAND.md): Stand golf10-huizen (#1409, vervolg op golf9-huizen-huren)
- [golf10-inbreken-STAND.md](golf10-inbreken-STAND.md): golf10-inbreken: stand (#1401, #1692)
- [golf10-racen-STAND.md](golf10-racen-STAND.md): golf10-racen: stand (Racen en tuning, pakket 2 "Iets om mee te racen", #1155)
- [golf10-voetbaltv-STAND.md](golf10-voetbaltv-STAND.md): golf10-voetbaltv: stand (#1179, voetbal als uitzending)
- [golf10-wereldpalet-STAND.md](golf10-wereldpalet-STAND.md): Stand golf10-wereldpalet (één palet, ook aan de randen)
- [golf11-hostonly-gelijk-STAND.md](golf11-hostonly-gelijk-STAND.md): golf11-hostonly-gelijk: stand (13-12)
- [golf3-f1-ux-STAND.md](golf3-f1-ux-STAND.md): Stand golf3-f1-ux (UI/UX en QoL), overgenomen door Sonnet 5.5 op 13-12
- [golf3-f2-qa-STAND.md](golf3-f2-qa-STAND.md): golf3-f2-qa: STAND (13-12, overgenomen door Sonnet 5.5)
- [golf3-f3-perf-STAND.md](golf3-f3-perf-STAND.md): Stand golf3-f3-perf (Sonnet 5.5 heeft overgenomen van Fable, 13-12)
- [golf3-f4-visuals-STAND.md](golf3-f4-visuals-STAND.md): STAND golf3-f4-visuals (13-12)
- [golf3-f5-fun-STAND.md](golf3-f5-fun-STAND.md): STAND golf3-f5-fun (game feel en fun, per speler)
- [golf3-f6-schermen-STAND.md](golf3-f6-schermen-STAND.md): Stand golf3-f6-schermen (beeldreview van elk scherm en HUD-element)
- [golf3-f7-streaming-STAND.md](golf3-f7-streaming-STAND.md): Stand squad F7 wereldstreaming (golf 3)
- [golf3-f8-echteplekken-STAND.md](golf3-f8-echteplekken-STAND.md): Stand squad ECHTE PLEKKEN (branch golf3-f8-echteplekken)
- [golf3-p30-STAND.md](golf3-p30-STAND.md): Stand pakket 30 (golf3-p30): toestandsmachines en houders
- [golf4-g1-voertuigen-STAND.md](golf4-g1-voertuigen-STAND.md): golf4-g1-voertuigen: stand
- [golf4-g2-npc-STAND.md](golf4-g2-npc-STAND.md): golf4-g2-npc: stand (NPCs en kleding)
- [golf4-g3-balsport-STAND.md](golf4-g3-balsport-STAND.md): Stand golf 4, pakket BALSPORTEN (branch golf4-g3-balsport)
- [golf4-g4-vliegen-samen-STAND.md](golf4-g4-vliegen-samen-STAND.md): Stand golf 4, g4 vliegen en samen spelen
- [golf5-h1-wereldfysica-STAND.md](golf5-h1-wereldfysica-STAND.md): Stand golf5-h1-wereldfysica (wereldfysica: botsklassen en de hele straat)
- [golf5-h2-audiomix-STAND.md](golf5-h2-audiomix-STAND.md): golf5-h2-audiomix: stand (13-12)
- [golf5-h3-racen-STAND.md](golf5-h3-racen-STAND.md): golf5-h3-racen: stand (Racen en tuning, pakket 1 "De auto telt")
- [golf5-h4-toegankelijk-STAND.md](golf5-h4-toegankelijk-STAND.md): golf5-h4-toegankelijk: stand
- [golf5-h5-politie-gevaar-STAND.md](golf5-h5-politie-gevaar-STAND.md): golf5-h5-politie-gevaar: stand
- [golf7-wens-1-STAND.md](golf7-wens-1-STAND.md): Stand golf7-wens-1
- [golf7-wens-10-STAND.md](golf7-wens-10-STAND.md): golf7-wens-10: stand per issue
- [golf7-wens-11-STAND.md](golf7-wens-11-STAND.md): golf7-wens-11: stand per issue
- [golf7-wens-12-STAND.md](golf7-wens-12-STAND.md): golf7-wens-12: stand per issue (13-12)
- [golf7-wens-13-STAND.md](golf7-wens-13-STAND.md): golf7-wens-13: stand
- [golf7-wens-14-STAND.md](golf7-wens-14-STAND.md): golf7-wens-14: stand (13-12)
- [golf7-wens-15-STAND.md](golf7-wens-15-STAND.md): golf7-wens-15: stand per issue
- [golf7-wens-16b-STAND.md](golf7-wens-16b-STAND.md): Stand golf7-wens-16b (tweede werktak van squad golf7-wens-16)
- [golf7-wens-17-STAND.md](golf7-wens-17-STAND.md): Golf 7, pakket wens-17: stand
- [golf7-wens-18-STAND.md](golf7-wens-18-STAND.md): golf7-wens-18: stand
- [golf7-wens-19-STAND.md](golf7-wens-19-STAND.md): golf7-wens-19: stand
- [golf7-wens-2-STAND.md](golf7-wens-2-STAND.md): golf7-wens-2: stand per issue
- [golf7-wens-3-STAND.md](golf7-wens-3-STAND.md): golf7-wens-3: stand per issue
- [golf7-wens-4-STAND.md](golf7-wens-4-STAND.md): golf7-wens-4: stand per issue
- [golf7-wens-5-STAND.md](golf7-wens-5-STAND.md): golf7-wens-5: stand
- [golf7-wens-6-STAND.md](golf7-wens-6-STAND.md): golf7-wens-6: stand
- [golf7-wens-7-STAND.md](golf7-wens-7-STAND.md): golf7-wens-7: stand per issue
- [golf7-wens-8-STAND.md](golf7-wens-8-STAND.md): golf7-wens-8: stand per issue
- [golf7-wens-9-STAND.md](golf7-wens-9-STAND.md): golf7-wens-9: stand per issue (13-12)
- [golf8-besluiten-regels-STAND.md](golf8-besluiten-regels-STAND.md): golf8-besluiten-regels: stand (13-12)
- [golf8-besluiten-tekst-STAND.md](golf8-besluiten-tekst-STAND.md): golf8-besluiten-tekst: stand (13-12)
- [golf9-huizen-huren-STAND.md](golf9-huizen-huren-STAND.md): Stand golf9-huizen-huren (#1409)
- [golf9-inbreken-STAND.md](golf9-inbreken-STAND.md): golf9-inbreken: stand (#1401)
- [golf9-voetbaltv-STAND.md](golf9-voetbaltv-STAND.md): golf9-voetbaltv: stand (#1179, voetbal als uitzending)
- [INVARIANTEN-FUZZ-13-12.md](INVARIANTEN-FUZZ-13-12.md): Invarianten voor de fuzz-test (afstemming pakket 30 en golf3-f2-qa)
- [MODULES.md](MODULES.md): Modules van game/js
- [PERF-LADDER-13-12.md](PERF-LADDER-13-12.md): Kwaliteitsladder, meting 13-12 (golf3-f3-perf)
- [PLAN-13-12-golf3-f1-ux.md](PLAN-13-12-golf3-f1-ux.md): Plan 13-12: golf 3, squad F1 (UI/UX en QoL)
- [PLAN-13-12-golf3-f2-qa.md](PLAN-13-12-golf3-f2-qa.md): Plan 13-12: QA-infrastructuur (squad golf3-f2-qa)
- [PLAN-13-12-golf3-f3-perf.md](PLAN-13-12-golf3-f3-perf.md): Plan 13-12, squad golf3-f3-perf: performance op elk kwaliteitsniveau
- [PLAN-13-12-golf3-f4-visuals.md](PLAN-13-12-golf3-f4-visuals.md): Plan 13-12: golf3-f4-visuals (visuele fideliteit bij optimale performance)
- [PLAN-13-12-golf3-f5-fun.md](PLAN-13-12-golf3-f5-fun.md): Plan 13-12, golf3-f5-fun: game feel en fun, per speler
- [SCHERMEN-INVENTARIS-13-12.md](SCHERMEN-INVENTARIS-13-12.md): Inventaris van schermen en HUD-elementen (13-12)
- [SCHERMEN-REVIEW-13-12.md](SCHERMEN-REVIEW-13-12.md): Beeldreview van schermen en HUD (13-12)
- [STATEMACHINE-FIXES-13-12.md](STATEMACHINE-FIXES-13-12.md): Audit toestandsmachines 13-12: wat is gerepareerd
- [VISUEEL-AAA-13-12.md](VISUEEL-AAA-13-12.md): Visuele fideliteit bij optimale performance (13-12, golf3-f4)
- [BESLUITEN-0.72.md](BESLUITEN-0.72.md): Besluiten die de agents bij 0.72.0 namen volgens de triagevoorstellen, per squad (S07 voertuigen)
- [CHANGELOG-0.72-concept.md](CHANGELOG-0.72-concept.md): Concept-regels voor de changelog van 0.72.0, door de coördinator over te nemen

## Wereld, data en kaart (19-12)

- [BEWEGWIJZERING.md](BEWEGWIJZERING.md): Bewegwijzering
- [DATA-BRONNEN.md](DATA-BRONNEN.md): Databronnen van de wereldbouw
- [ECHTE-DATA-OMGEVING.md](ECHTE-DATA-OMGEVING.md): Echte data voor de omgeving: getij, omgevingsgeluid en dieren (#1460)
- [ECHTE-DATA-VERKEER.md](ECHTE-DATA-VERKEER.md): Echte data voor het verkeer: drukte en de volledige dienstregeling (19-12-2026)
- [ECHTE-WERELD-DEKKING.md](ECHTE-WERELD-DEKKING.md): Echte wereld: dekking per kenmerk (19-12)
- [GEBOUWEN-REALISME.md](GEBOUWEN-REALISME.md): Gebouwen realistischer: het gebouwprofiel (#1504)
- [GELUID-LDEN.md](GELUID-LDEN.md): Omgevingsgeluid uit de geluidskaarten (Lden)
- [GROND-REALISME.md](GROND-REALISME.md): Grond en kaartdetail uit echte kaart- en 3D-data (#1168, #1460)
- [INTERIEUR-DEKKING.md](INTERIEUR-DEKKING.md): Interieurdekking per bouwtype (19-12)
- [INTERIEUR-PERFORMANCE.md](INTERIEUR-PERFORMANCE.md): Interieurs: prestatie eerst (19-12)
- [KAART-ONTWERP.md](KAART-ONTWERP.md): Kaartontwerp: fog of war, zoomniveaus en activiteitssoorten (playtest 19-12)
- [KUNST-LICENTIES.md](KUNST-LICENTIES.md): Licenties van de kunstwerkfoto's (ontwikkeling)
- [SNELWEGBEBORDING.md](SNELWEGBEBORDING.md): Snelwegbebording, matrixborden en de Ring
- [TTS-KOSTEN-19-12.md](TTS-KOSTEN-19-12.md): TTS-kosten 19-12 (opdracht eigenaar: "alle TTS gemaakt")
- [TTS-RUIS-29-11.md](TTS-RUIS-29-11.md): ruisstaart aan het einde van spraakclips (#1434), meting en herstel, niets beluisterd
- [VERKEERSBORDEN.md](VERKEERSBORDEN.md): Verkeersborden volgens het RVV 1990
- [VOERTUIG-INTERIEURS.md](VOERTUIG-INTERIEURS.md): Voertuigruiten en interieurs (#1739, #1460)
- [WEGEN-REALISME.md](WEGEN-REALISME.md): Wegen, markeringen, overwegen en bruggen volgens de echte wereld
- [WERELDBOUW-DRAAIBOEK-19-12.md](WERELDBOUW-DRAAIBOEK-19-12.md): Wereldbouw-draaiboek 19-12: de ontwikkelingsdata en de volgorde van commando's
- [bewegwijzering_steekproef.md](bewegwijzering_steekproef.md): Bewegwijzering: steekproef
