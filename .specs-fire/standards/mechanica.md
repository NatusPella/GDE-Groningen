# Spec: Spelmechanica

> Canonieke spec. Vervangt de regelinhoud van `docs/LOOPBAAN.md`, `docs/BOERDERIJ.md`,
> `docs/VLIEGSCHOOL.md`, `docs/GELUID.md`, `docs/MUZIEK.md` en de archiefrapporten over prestaties,
> onboarding en weer; die blijven naslag. De code is de waarheid; `AGENTS.md` wint bij twijfel.

## Doel

Reikwijdte: loopbaan en bijbanen, hengelen, boerderij, vliegschool, de losse minigames, geluid en
muziek, prestaties en kwaliteitsstanden, weer en dag/nacht, en de uitleg. Elk systeem heeft een pure
regelmodule zonder THREE, DOM of klok, een eigen `scripts/<onderwerp>_test.mjs` en de glue ernaast.
Getallen staan in de regelmodule. Een levenslang profiel (loopbaan, visboek, boerderij, prestaties)
staat in zijn eigen `gde-*`-sleutel, nooit in een savegame.

## Loopbaan en vakken

**Doel.** Elk vak betaalt beter als je het vaker en gevarieerder doet.

**Regels.** Negentien vakken in drie groepen (`game/js/loopbaan.js:39`), niveau 1 tot 6 met drempels
0/50/140/300/560/950 (`:15`) en loonfactor 1,00 tot 1,30 (`:18`). Een nieuwe plek geeft 8 punten
(`:20`); `STAT_VAK` hangt prestatietellers aan een vak met €10 tot €20 premie (`:198`). Elke
uitbetaling loopt via `loopbaanVerdien` (`game/js/loopbaanlive.js:255`) of `loopbaanTel`; nooit
`w.money +=` naast een haak, en een nieuwe haak komt in `haken` van `loopbaan_balans_test.mjs`. De
eerste klus staat in `START` (`:129`, #431). Opslag `gde-loopbaan-v1`
(`game/js/storagekeys.js:77`). Samen spelen: de gastheer deelt `{ vak, basis, xp }` vóór zijn eigen
factor (`loopbaanDeel`, `:192`), de gast past zijn eigen factor toe (`loopbaanGast`, `:232`).

**Eerste klus en De Duizendpoot (#846).** De maatstaf is de eerste klus die echt gedaan is: punten of
teller > 0 in het vak, nooit de menuknop (`eersteKlusGedaan`, `game/js/loopbaan.js:244`; een uit de
prestaties gezaaid profiel telt mee). De telling gaat als levensduur-teller `careerFirstJobs` naar de
prestaties; bij negentien ontgrendelt de prestatie "De Duizendpoot" (categorie bijbaan) en betaalt
`loopbaanlive.js` eenmalig €2.000 lokaal, zonder loonfactor en zonder coopDeel (per speler/apparaat). De
titel "De Duizendpoot" blijft afgeleid zichtbaar in het Loopbanen-scherm. Een verhaalstap die een
loopbaan noemt geeft eenmalig een stil kaartje met de eerste klus en de startplek
(`game/js/loopbaankaarten.js`, profielveld `kaarten`). In Te doen staat één rij Loopbanen met de stand en
de dichtstbijzijnde nog open eerste klus als doel. De kaartjes, de teller en het bedrag zijn per speler
en device; een gast ziet en verdient zijn eigen loopbaan in zijn eigen spel.

**Bestanden.** `loopbaan.js`, `loopbaanlive.js`, `loopbaanui.js`, `loopbaankaarten.js`; haken in `sidejobs.js`,
`vliegschool.js`, `padel.js`, `kermis.js`, `carbid.js`, `driftzone.js`, `postgame.js`.

**Tests.** `loopbaan_test.mjs`, `loopbaan_balans_test.mjs`, `loopbaan_coop_test.mjs`,
`loopbaanstart_test.mjs`, `loopbaankaarten_test.mjs`.

## Vracht (bijbaan)

**Doel.** Een rondje vracht: achteruit onder de oplegger, koppelen, laden, naar de afnemer, lossen.

**Regels.** Vier contracttypes met eigen tarief per km, laad- en lostijd en toeslag
(`game/js/vrachtmarkt.js`); `maakAanbod(seed, km, niveau)` is deterministisch en geeft drie
verschillende aanbiedingen. Het loon is `km × tarief + toeslag`, met dezelfde laadschade-factor
als voorheen, en loopt via `completeRound`/`loopbaanVerdien` (nooit `w.money +=`). De laad- en
lostijd zitten in `c.timeLeft`, dus wachten laat de rit niet falen; lossen kan alleen bij de
afnemer. De markt is deterministisch per seed, de afstand komt uit de wereld. Samen spelen: wie het
spel opende start de baan; een gast zegt J bij Meedoen?, rijdt mee als bijrijder en helpt met E bij
laden en lossen (`coopbijbaan.js` `BIJBAAN_REGELS.vracht`, register `vracht` werkt).

**Laaddeur (S11b, kwaliteitsronde 0.70, #1478).** De oplegger staat met zijn achterkant tegen
de laaddeur van een loods; koppelen is draaien en achteruit. Bij de klant los je achteruit tegen
een laaddeur, met tips op het bord. De bak heeft een botsvorm tegen gevels: een klap zet hem terug
naar de vorige vrije stand en kost lading. Zonder pand blijft het oude gedrag (`freightdock.js`).
Samen spelen: op de wereld van wie het spel opende; de bijrijder helpt met laden en lossen. AI-verkeer
rijdt nog door een oplegger heen (de botsvorm geldt alleen voor gevels).

**Bestanden.** `vrachtmarkt.js`, `sidejob_vracht.js`, `semitrailer.js`, `freightdock.js`.

**Tests.** `vrachtmarkt_test.mjs`, `semitrailer_test.mjs`, `sidejob_glyph_test.mjs`, `freightdock_test.mjs`.

## Missiestappen: klok, vuurwerk en paneel (S5, kwaliteitsronde 0.70, #1485)

Een passieve stap krijgt spanning met bestaande middelen, niet met een nieuwe soort: `limit`
(seconden) op een goto maakt er een stap tegen de klok van (te laat is een gewone missiefout, met
de `late`-zin); `fireworks` op een hold laat iets op de speler vallen (`every`, `hit`, `cost`,
`hitText`) zodat hij even ligt en de hold opnieuw moet; een fuse kan een eigen paneel met titel
krijgen (M13, container 4471). Een klok werkt per stap; `def.window` dekt alleen de eerste stap van
een soort; M24 heeft sinds 11-12 bewust geen klok (besluit eigenaar). De
verdeling per missie staat in `verhaal.md` (sectie Kwaliteitsronde 0.70). Samen spelen: de klok en de
fireworks gelden per speler die de stap doet; wie de heistrol heeft doet de zegels van de fuse.

**Stapklok per moeilijkheid (F3c, F3g).** De eigen klok van een stap (`limit`: de noordwal van M20,
de poort van M30, de bruggen van M17) volgt de moeilijkheid en de hulp zoals de klok van de hele
missie (`missions.js` `stageLimit`): Ontspannen 1,35 x, Uitdagend 0,85 x (`difficulty.js`
`scaleTimeLimit`), de verhaalmodus geen klok. De poortklok van M30 is 90 s op Normaal. Samen spelen:
de klok volgt de moeilijkheid van wie de missie draait (de wereld van de host); gasten delen die klok.

## Trein (machinist)

**Doel.** Een machinistendienst rijden met echte reizigers.

**Regels.** `game/js/machinistrules.js` telt per halte deterministisch in- en uitstappers uit de
perrondrukte (1-8 wachtenden) en de capaciteit (90); op de laatste halte stapt niemand meer in.
Een kaartje is €0,70 per meegereden reiziger per halte. `stepService` boekt het kaartgeld,
`finish` en `payFor` nemen het mee, en de uitbetaling loopt via `loopbaanVerdien('trein', …)`.
Het bord toont het aantal reizigers en per stop de in- en uitstappers. De gastheer is
machinist; `cooptrein.js` koppelt gasten aan een wagen, de eerste gast is conducteur
(O deuren, K waakzaamheid), volgende gasten passagier. Elk crewlid krijgt het volle bedrag
en de xp via `splitReward`/`coopDeel`; de gastheer houdt zijn eigen `loopbaanVerdien`.
Zelf de trein besturen kan een gast niet.

**Bestanden.** `machinistrules.js`, `machinist.js`, `treincabine.js`, `traindrive.js`,
`cooptrein.js`, `treincoop.js`.

**Tests.** `machinist_test.mjs`, `simdienst_test.mjs`, `dienstregeling_test.mjs`,
`treincabine_test.mjs`, `gasttrein_test.mjs`, `cooptrein_test.mjs`,
`coop/treincoop_test.mjs`.

## Hengelen en vissen

**Doel.** Op elk water van de provincie vrij hengelen; het meer in Meerstad houdt zijn wedstrijd.

**Regels.** Je staat binnen 3,2 m van de kant of ligt bijna stil met een boot
(`game/js/hengelplek.js:10`). De wedstrijd duurt 90 s (`game/js/hengelrules.js:8`), vrij hengelen
kent geen klok. Zeven watertypen en 29 soorten (`game/js/visdata.js:8`, `:32`); nacht, schemer en
regen verschuiven de gewichten (`:93`). Een vangst is `(0,2 + 0,2 × kg) × zeldzaamheid (1 tot 8) ×
groei (max 1,8)` (`:123`), uitbetaald via `loopbaanVerdien` met `deel: false`
(`game/js/hengelen.js:96`). Opslag `gde-visboek-v1` (`storagekeys.js:79`).

**Bestanden.** `hengelen.js`, `hengelrules.js`, `hengelplek.js`, `visdata.js`, `visboek.js`,
`visboeklive.js`, `visboekui.js`, `hengelanim.js`, `hengeltuig.js`, `hengeltuiglive.js`.

**Tests.** `vis_test.mjs`, `hengeltuig_test.mjs`, `shops_test.mjs`, `minigames3_test.mjs` (de wedstrijd), `coophengelboot_test.mjs`.

Opslag: `gde-visboek-v1` en `gde-hengeltuig-v1` (`storagekeys.js`).

## Boerderij

**Doel.** Eén akker bij Hoogkerk in vaste stappen: ploegen, zaaien, bemesten, groeien, oogsten,
afleveren.

**Regels.** Vijf gewassen met eigen zaaigoed, groeitijd, opbrengst en een basisprijs per kg
(`game/js/boerderij.js:25`); de verkoopprijs per gewas is een dagprijs uit `game/js/gewasmarkt.js`
(binnen twintig procent van de basis, dag nul is de basis, per speler uit zijn eigen `b.uren`), en
`leverVracht` verkoopt daartegen. Elk perceel heeft een eigen teeltplan (`b.plan`); oude opslag
met alleen `keuze` migreert naar het actieve perceel. Een speldag is 24 minuten (`game/js/daynight.js:15`). Groei telt in
speluren uit `world.clock` (`game/js/boerderijlive.js:74`). Machines huur je per keer of koop je
(`:34`; ploeg €40 of €600, zaaimachine €16 of €500, rooier €60 of €900, huur schaalt met de perceelmaat via `huurFactor`, #1648); een ronde levert ongeveer €300 tot €350 winst op, en de verkoop loopt via
`loopbaanVerdien`. Opslag `gde-boerderij-v1` (`storagekeys.js:81`). Samen spelen: een gast werkt op
zijn eigen akker als lokale minigame (`game/js/boerderijgast.js:1`), zijn gewas en contracten lopen
met de hostklok mee, maar leveren doet hij in zijn eigen spel. Leveringscontracten
(`game/js/boerderijcontracten.js`): per speldag een aanbod per gewas, max. 3 actief, deellevering
telt, de bonus gaat via `loopbaanVerdien('landbouw', …)` met `deel: false`, verlopen kost niets.

**Hoeve Zeldenrust (#1373, 28-11).** Het verhaal schenkt de speler hoeve Zeldenrust (erf, akker en weide van elk vijf hectare, twaalf melkkoeien; `boerstory.js`, `boerstoryrun.js`, `bezitlive.schenkHoeveCompleet`): per speler en lokaal, zonder iets te overschrijven, een tweede keer doet niets. Twaalf koeien, niet veertig: melkvee is 2,5 per hectare (besluit 6 van de audit; de mechanica blijft, de tekst volgt). Vanaf dan gelden de rangen van Landbouw (`boerrang.js`): machines en percelen zijn pas vanaf een niveau te koop of te huur, met de reden in het scherm; wie de hoeve niet kreeg koopt alles zoals voorheen. Daarbij: de rotatiebeloning (drie verschillende gewassen op rij: +5% en de grond raakt half zo moe; `boerderij.rotatieBonus`), de vruchtbaarheid en een advies op de veldkaart, de dierklus voeren en melken (`herdchores.js`, een per soort per speldag, melken telt als de melkrobot, voeren +5%), de hofwinkel met eigen merk vanaf Trekkerrijder (`farmshop.js`, 150 kg per speldag, 30% boven de markt), de veilingdag zichtbaar in het Gewas-tabblad en de Bietencampagne voor de Bietenbaron (één grote bietenvracht per zeven speldagen). Nog niet: de bietenrooier en een derde trekkerklasse (vragen modellen van de voertuigbouwer), het Oogstfeest en medeboer in Samen spelen (akkoord van de eigenaar op 09-12: "samen een bedrijf runnen"; nog te bouwen onder #1380, zie docs/kwaliteit-0.70/systemen/landbouw.md).

**Geldnorm en akkermaat (#1476, kwaliteitsronde 0.70).** Een akker valt onder de geldnorm voor actief werk: elke akker en elk gewas levert €1.200 tot €3.000 per actief uur (rijwerk, keren, koppelen en de aanhangerritten, met eigen machines; De Zonnehoek zit in de kern, €1.500-2.500). De €1.200 per uur uit de kwaliteitsronde is per echt uur, met de groeitijd erbij: één akker haalt dat niet (de groei duurt 30 tot 48 minuten, waarin je ander werk doet), twee akkers die om de beurt groeien wel. Een kortere groeitijd is afgewezen: die breekt de dagcyclus van het personeel (`farmstaff.js`). Een groter perceel is ook meer werk: `werkgang.veldMaat(ha)` geeft 100 m rij per 0,3 ha, tot dezelfde grens als de opbrengst (`opbrengstKg`: 0,5 tot 4 keer HA_REF); eerst komen er rijen bij (vier bij 1,2 ha, hoogstens twaalf), daarna worden de rijen langer (Hoeve Zeldenrust, 5 ha: twaalf rijen van 135 m). Veldplek (`vindAkker`, `fieldsite.fieldConflicts` met de maat), veldmesh, cellen (`werktuigen.nieuwWerk`), de werkers van het personeel (`parcelfarm.rowLayout`) en het bijbaanveld volgen die maat; een oude plek die voor vier rijen gekeurd was en te klein is, verhuist (het gewas hoort bij het perceel). Samen spelen: een strook is één rij, dus een groot perceel heeft meer stroken om te verdelen (loon per strook met de groepsbonus); de gast krijgt de maat via EXTRA-tag 16 (`MISC_VELDMAAT`, een oudere gast tekent vier rijen). Meting en bewaking: `scripts/lib/economiesim.mjs` `fieldCycle`, `scripts/akker_balans_test.mjs`, `scripts/world/field_site_audit.mjs --strict`.

**Bestanden.** `boerderij.js`, `boerderijlive.js`, `boerderijui.js`, `boerderijwereld.js`,
`boerderijgast.js`, `percelen.js`, `machines.js`, `werktuigen.js`, `werktuigen3d.js`,
`sidejob_boerderij.js`, `gewasmarkt.js`, `boerderijcontracten.js`, `karakterbonus.js`, `boerstory.js`, `boerstoryrun.js`, `boerrang.js`, `farmrankscenes.js`, `herdchores.js`, `farmshop.js`.

**Karakterbonus (#1005, #981).** Boeren en voetballen doe je als Tessa: bij de start wisselt het spel naar haar (zelfde mechanisme als de verhaalwissel) en bij het einde terug; de tabel `KARAKTER_BONUS` in `karakterbonus.js` (klein: farm 15% sneller netjes-band, +5% oogst, minder fouten bij zaaien en oogsten; voetbal sprint, schot, aanname) geldt dus tijdens die activiteit, per speler, nooit voor de wereld. Persona-regels komen af en toe (kans en cooldown). Test `karakterbonus_test.mjs`.

**Tests.** `boerstory_test.mjs`, `boerrang_test.mjs`, `bodemrotatie_test.mjs`, `herdchores_test.mjs`, `farmshop_test.mjs`, `boerderijui_hoeve_test.mjs`, `boerderij_test.mjs`, `gewasmarkt_test.mjs`, `boerderijcontracten_test.mjs`,
`percelen_test.mjs`, `machines_test.mjs`, `werktuigen_test.mjs`, `boerderijwereld_test.mjs`,
`boerderijgast_test.mjs`, `boerderijui_machines_test.mjs`, `karakterbonus_test.mjs`, `akker_balans_test.mjs`, `farmfieldguest_test.mjs`.

## Vliegschool

**Doel.** Twintig lessen bij Eelde met het vliegtuig of de helikopter, elk met een medaille.

**Regels.** Elf vliegtuig- en negen helikopterlessen (`game/js/vliegschoolrules.js:34`); de
basislessen staan in `vliegbasis.js`. Een medaille betaalt €25, €40 of €60, alleen de eerste keer;
opnieuw doen geeft 6 punten, een les zonder medaille 2. Records staan onder `vlieg-<les>`; een crash
kost niets. De banen komen uit `game/vliegplekken.json`.

**Bestanden.** `vliegschoolrules.js`, `vliegbasis.js`, `vliegschool.js`, `instrumenten.js`.

**Tests.** `vliegschool_test.mjs` (vliegt elke vliegtuigles met de piloot), `instrumenten_test.mjs`.

## Discgolf, skatepark en de andere minigames

**Doel.** Losse activiteiten in de hub, elk met een pure kern en een eigen bediening.

**Regels.** Discgolf: negen holes in het Stadspark, medailles op +6, +1 en −2 slagen tegen par
(`game/js/discgolfrules.js:32`), water kost een slag. Skatepark: een run van 90 s, medailles bij
1200, 3200 en 6500 punten (`game/js/skatetricks.js:19`). Pitch en putt: zes holes, medailles op +7,
+3 en 0 (`game/js/puttinglogic.js:34`). Gratis, B of Backspace stopt, één bord bovenin via
`minigamekit.js`.

**Bestanden.** `discgolfrules.js` + `discgolf.js`, `skatetricks.js` + `skatepark.js`,
`puttinglogic.js` + `pitchputt.js`, `golfetiquette.js`, `activities.js`, `standactivity.js`,
`activitykit.js`, `minigamekit.js`.

**Tests.** `minigames_test.mjs`, `minigames3_test.mjs`, `golfbeurt_test.mjs`,
`golfetiquette_test.mjs`, `padelrules_test.mjs`.

## Voetbal in de Euroborg

**Doel.** Een echte, korte wedstrijd als light sim (#981): vijf tegen vijf op een klein veld in de Euroborg, in de speelstijl van een voetbalgame, met verzonnen teams (geen echte clubs, spelers, merken of competities; constitutie 2) en zonder getoond geweld (constitutie 6).

**Regels.** Twee formaten: vijf tegen vijf (klein veld) en elf tegen elf (volledig veld, 56 x 90 m), elk met vormingen (tactiek: 2-2, 3-1, 1-3; 4-4-2, 4-3-3, 3-5-2) en een speelstijl (verdedigend, evenwichtig, aanvallend); een competitie (`voetbalcompetitie.js`) is een seizoen van vijf rondes elf tegen elf met zes verzonnen clubs, drie punten voor winst en één voor gelijkspel. Twee helften van 90 s bij vijf tegen vijf (kort: 45 s) of 150 s bij elf tegen elf (kort: 75 s), de klok loopt alleen in het spel. Aftrap, uitbal (inworp, hoekschop, doelschop) met een korte pauze, doelpunt met viering en een slow-motionflits, de tegenpartij trapt af. Geen buitenspel en geen kaarten; omver lopen of een mislukte tackle van achteren is een vrije bal voor de ander. De bal (`voetbalbal.js`) rolt met wrijving, stuit, raakt paal en lat en is deterministisch. De computer (`voetbalai.js`) heeft rollen (keeper, verdediger, aanvaller) en een vorming die met de bal meeschuift; de moeilijkheid bepaalt reactietijd, snelheid, schotspreiding, keeper en tackle van de tegenstander, de maatjes spelen altijd standaard. Medailles: winst, winst met de nul, winst met een hattrick; het record is het doelsaldo van je beste winst, per stand. De invoer is één byte (`KNOP` in `voetbalrules.js`: sprint, schot, wissel, tackle, pass, lang), dezelfde voor toetsenbord, controller en een gast. Samen spelen: de live-wedstrijd van het bestaande kader (`multiplayerwedstrijd.js`), twee tot vier spelers in één team tegen de computer, autoritair bij wie het spel opende, beloning en record per speler (docs/COOP-GAST.md).

**Bestanden.** `voetbalcompetitie.js`, `voetbalrules.js`, `voetbalbal.js`, `voetbalai.js`, `voetbalmatch.js` (puur), `voetbalstatus.js` (HUD-model), `voetbaldata.js` (teksten), `voetbalkarakter.js` (de dunne aansluiting op Tessa), `voetbal.js` (wereld, camera, invoer, aansluiting), `penalty.js` (de bonusmodus Strafschoppen).

**Uitzending (epic voetbal-uitzending, 21-11).** De hele wedstrijd is de hoofdervaring (de poort heet Wedstrijd spelen; de penalty's zijn een minigame ernaast). `voetbalextrarules.js` (kaarten, blessures, wissels, strafschoppen, optioneel buitenspel; alles uit te zetten; statistieken en Man van de match), `voetbalregie.js` (camera-regie en herhaling), `voetbalpresentatie.js` (scorebord met verzonnen clubembleem, opstelling, rustpauze, eindsamenvatting, radar, gastgebeurtenissen), `voetbaltvlayer.js` met `voetbaltv.css` (de DOM-laag), `voetbalcommentaar.js` en `voetbalcommentaardata.js` (twee verzonnen commentatoren, 304 regels, afwisselend en niet herhalend; vaste regels met een stem in de TTS-cast, de rest ondertitel). Samen spelen: het commentaar, de regie, de radar en de namen zijn lokaal; kaarten, blessures en statistieken zijn van wie het spel opende; geen herhaling. Zie docs/VOETBAL-UITZENDING-21-11.md.

**Tests.** `voetbal_test.mjs`, `voetbal_uitzending_test.mjs` (regels, commentaar, regie, presentatie), `voetbal_botsim.mjs` (100 wedstrijden computer tegen computer: gemiddeld 2 tot 5 doelpunten, geen vastlopers of NaN), `penalty_test.mjs`.

## Voetbalcarrière (epic #1106)

**Doel.** De voetbalsim wordt een carrière met seizoenen, ontwikkeling, transfers en een managerlaag (ontwerp: docs/VOETBAL-CARRIERE-21-11.md; gebouwd en nog te controleren: docs/VOETBAL-CARRIERE-VERIFICATIE-21-11.md).

**Regels.** Eigen profiel per speler in `gde-voetbalcarriere-v1`, nooit in een savegame (ADR 0042); eigen dagteller op het nachtsignaal van `calendarday.js`, los van de verhaaldatum. Drie klassen van acht clubs (Talentenklasse, Terpklasse, Kroonklasse) met promotie en degradatie, beker en Waddenbeker; alle clubs hebben een parodienaam (ADR 0043). Seizoen: 7 rondes, een ronde per 3 speldagen. Per ronde zelf spelen (contractdeel plus bonus, volle ervaring) of laten uitrekenen (alleen het contractdeel, 60% ervaring). Niet-gespeelde duels zijn deterministisch (Poisson op de ratings, zaad uit seizoen, klasse, ronde en clubs): dezelfde seed geeft voor iedere speler dezelfde uitkomst. Alle geld loopt via `loopbaanVerdien` (vak Buiten); salaris volgt rondes, nooit nachten. Blessures: nooit getoond, hooguit 3 speldagen, uit te zetten. Ontgrendeling via de gedeelde poort (akte 4). Samen spelen: de carrière is van de speler zelf; een gast krijgt geld en ervaring per speler, geen competitiepunten; ratings worden aan de hostkant op het niveau van de klasse geklemd.

**Bestanden.** `voetbalplayers.js`, `voetbalclubs.js`, `voetbalparken.js` met `voetbalparkendata.js` (gebouwd door `scripts/world/build_voetbalparken.mjs`), `voetbalseason.js`, `voetbalagenda.js`, `voetbalontwikkeling.js`, `voetbalcarriere.js`, `voetbalcarrierelive.js`, `voetbalcarriereui.js`, `voetbaltransfers.js`, `voetbalbeats.js`, `voetbalpoort.js`, `voetbalsamen.js`, `voetbalsponsors.js`, `voetbalclub_bezit.js`, `voetbalworld.js`.

**Tests.** `voetbal_spelers_test`, `voetbalparken_test`, `voetbal_seizoen_test`, `voetbal_ontwikkeling_test`, `voetbal_carriere_test`, `voetbal_carrierelive_test`, `voetbal_ui_test`, `voetbal_transfers_test`, `voetbal_beats_test`, `voetbal_samen_test`, `voetbal_sponsors_test`, `voetbal_wereld_test` en de sim-testbank `scripts/voetbal_carriere_sim.mjs`.

## Bezit en snackwagen (epic #1095)

**Doel.** Percelen en panden in de hele provincie zijn te koop; wie ze heeft, laat ze draaien (land, vee, ketens, winkels, woningen) en eindigt met een eigen snackwagen tegenover de concurrent Us Mem Snacks. Ontwerp en werkpakketten: docs/BEZIT-21-11.md; wat nog gecontroleerd moet worden: docs/BEZIT-VERIFICATIE-21-11.md.

**Regels.** Alles is een pure functie van de speldag (`bezithash.js`), zonder Math.random en zonder klok. Opslag per speler; een gast bouwt een eigen imperium (#429) en claims lopen over het netwerk (`bezitnet.js`, `bezitcoop.js`). Een sponsor van de voetbalcarrière krijgt een eigen pand (`sponsorpanden.js`). Het verhaal opent de wereld in fasen via `unlockgate.js` en de stille vlaggen `wagen:*`. De concurrent is satire: zakelijk pesten, nooit geweld, nooit een echt slachtoffer (constitutie 6); alle namen zijn verzonnen (constitutie 2).

**Bestanden.** `parcelindex.js`, `bezit.js`, `bezitprijs.js`, `bezitchain.js`, `supplychain.js`, `chaintrucks.js`, `bezitbeheer.js`, `bezitevents.js`, `bezitnews.js`, `housing.js`, `snackvan.js`, `snackstory.js`, `rival.js`, `goodwill.js`, `reputation.js`. **Tests.** `bezit_test`, `bezit_index_test`, `bezit_sim_test`, `bezitchain_test`, `bezitcoop_test`, `bezitnet_test`, `snackvan_test`, `economie_sim_test`.

## Kleding (epic Kleding)

**Doel.** Kleding is een eigen systeem: losse stukken in veertien slots (twaalf, plus kousen en scheenbeschermers voor de voetbalkleding) die je koopt, past en combineert, met een kast per personage en dezelfde stukken voor NPC's. Zie docs/KLEDING-21-11.md.

**Regels.** Elk stuk is los te kiezen (sets zijn een snelkoppeling); alleen de pasvorm hangt van de lichaamsvorm af. De kapper hoort bij de outfit. Samen spelen: medespelers zien elkaars kleding en haar als optioneel veld. NPC's kleden zich uit rolpools per buurt en uur, zonder extra drawcalls per stuk. Kleding en haar mogen niet door elkaar of door het lichaam steken (hoofddeksel, haar, bril, sjaal, ketting, handschoen, tas, revers: meer dan 2 mm is een fout); `scripts/kleding_clipping_audit.mjs` meet dat voor elke combinatie van personage, lichaamsvorm, kapsel en stuk, en bij een nieuw stuk, kapsel of lichaamsvorm hoort een regel in `scripts/lib/kleding_clipping.mjs` (combinaties) en een draai van die audit. Voetbalkleding (22-11, docs/VOETBALKLEDING-22-11.md): het clubtenue is een tijdelijke override van `effectiveWorn` (`clothing.setKit`), nooit in de save; het niveau (amateur tot topniveau) staat in een tabel (`KIT_LEVELS` in `clothingkit.js`) en volgt de klasse van de club; het tenue reist als gewone outfit-code mee, zonder nieuw protocol.

**Bestanden.** `clothing.js`, `clothingdata.js`, `clothinghair.js`, `clothingpanel.js`, `kapperkeuze.js`, `models3d_clothing.js`, `models3d_hair.js`, `clothingkit.js`, `footballkit.js`, `footballkitlive.js`. **Tests.** `clothing_test`, `kleding_clipping_test` (zie docs/KLEDING-CLIPPING-22-11.md), `voetbalkleding_test` (zie docs/VOETBALKLEDING-22-11.md).

## Autotuning (epic #1155)

**Doel.** Je kunt je eigen voertuig pimpen in elke garage, en soms zie je een gepimpte auto in de wereld, maar nooit veel.

**Regels.** Eén uiterlijk-systeem voor alle voertuigtypen als overlay op het gebouwde model (hoogstens een drawcall voor de romp, een voor underglow en een voor het nummerbord; velgen kosten niets). Opslag per speler onder `gde-tuninglook-v1` met een korte code `L1...` en drie builds; onderdelen met prestatie-effect blijven in `gde-tuning-v1`, begrensd (`draai` 0,90 tot 1,08, `grip` hoogstens 1,25). Aandeel in de wereld hoogstens 3% (stad meer, platteland 0), autotreffens zeldzaam, hoogstens 8 rijdend en 6 zichtbare underglows tegelijk. Verzonnen namen, geen echte kentekens, geen politie-aandacht. Samen spelen: de look reist als optionele korte code, kopen alleen in je eigen spel.

**Bestanden.** `vehiclelook.js`, `vehiclelookstore.js`, `vehiclelook3d.js`, `tuningdraft.js`, `tuningoffer.js`, `tuningworkshopui.js`, `tuningbind.js`, `tuningworld.js`, `tuningtraffic.js`, `tuningplan.js`. **Tests.** `scripts/vehiclelook_test.mjs`, `vehiclelook3d_test.mjs`, `tuningdraft_test.mjs`, `tuningworld_test.mjs`, `tuningplan_test.mjs`. Uitgebreid in [docs/TUNING-21-11.md](../../docs/TUNING-21-11.md).

## Gevecht

**Doel.** Melee met gewicht: een reeks slagen die oploopt zolang je raakt.

**Regels.** `game/js/meleecombo.js` houdt per aanvaller én per wapen een stand bij: de tweede slag
binnen 0,8 s na een treffer doet ×1,15, de derde ×1,40 met +0,20 knock; een misser of een
wapenwissel zet de reeks terug. `combat.js` past de factor toe in `meleeHit`, dus ook voor de gast
via `gastAanvalUitvoeren`/`gastSlagLanding`; de camera-schok en het geluid houden de originele
waarden. Bloed en gore mogen buiten PvP alleen voor verzonnen NPC's, achter de instelling "Geweld en bloed tonen" (constitutie 6, ADR 0057); een slag tussen spelers toont
bloed en gore alleen tussen twee spelers die beiden niet
passief staan, met de echte wapens en zonder blijvend verlies (#454); PvP houdt zijn eigen cap.

**Bestanden.** `meleecombo.js`, `combat.js`, `weapons.js`.

**Tests.** `meleecombo_test.mjs`, `coopwapen_test.mjs`, `cooppvp_test.mjs`, `gamefeel_test.mjs`.

## Geluid en muziek

**Doel.** Eén mix met effecten, spraak en muziek, en een radio met acht zenders (een daarvan geheim).

**Regels.** Het meeste geluid wordt gesynthetiseerd; een paar CC0-opnames staan ernaast, beschreven
in `game/audio/sfx/manifest.json`. De radio heeft acht zenders (`radiochannels.js`: G-Music,
Nachtstreek, Nachtjazz Radio, Wierde Radio, Bonkbeats, Radio Noordkust, Veenvuur FM en de geheime
Ruisradio). G-Music, de eerste, heeft vier programmablokken
(`game/js/musicpick.js:140`), een dag- en een nachtpool; een nummer uit de laatste 60% van de pool
komt niet terug (`:87`), in 60% van de overgangen zit een jingle (`:118`). Stings zijn procedureel
(`game/js/stings.js`): nooit twee tegelijk, 0,6 s afkoeling (`:10`), en de radio gaat er 45% zachter
van (`game/js/audio/scenario.js:129`).
Het zenderwiel sluit bij een klik of tik alleen als die op het wiel begon; een klik die ernaast begon (of een
touch die doorloopt) laat het open (F4o, #1460).

Nieuw geluid koppel je via de centrale tabel `game/js/sfx/sfxmap.js` (gebeurtenis-sleutel naar opnames, bus, niveau, afkoeltijd en Samen-spelen-beleid) en `sfxEvent(world, sleutel, x, y)` uit `sfx/haken.js`; nooit dezelfde variant twee keer achter elkaar, lokale geluiden (UI, eigen handen, eigen voortgang) alleen op de eigen machine, wereldgeluiden van een medespeler alleen dichtbij en spaarzaam. Zie [SFX-DEKKING-21-11.md](../../docs/SFX-DEKKING-21-11.md).

**Bestanden.** `audio.js`, `sfx/samples.js`, `sfx/sfxmap.js`, `sfx/mixplan.js`, `musicpick.js`, `radio.js`,
`stings.js`.

**Tests.** `sfx_test.mjs`, `sfxsamples_test.mjs`, `sfx_round5_test.mjs`, `stings_test.mjs`, `music_pick_test.mjs`,
`minigamefoley_test.mjs`.

## Prestaties en kwaliteitsstanden

**Doel.** Levenslange prestaties per speler, en beeld dat zich aanpast.

**Regels.** Prestaties staan in `gde-prestaties-v1` (`storagekeys.js:27`); tellers lopen via
`recordStat` (`game/js/achievements.js:586`) en de gate (`:501`) zet ze stil bij een streek. De kwaliteitsladder
staat in één tabel: vier standen laag, middel, vlot en hoog (`game/js/qualityladder.js:20`), twee
apparaatprofielen (Steam Deck en ingebouwde videokaart, `:34`) en per stand een budget (`:82`) dat
`scripts/perf/ladder.mjs` op de echte videokaart toetst; `gfxprofile.js` bouwt zijn voorinstellingen
daaruit. Drukte op straat (`worldDensity`, `:14`) hoort bij de stand en vermenigvuldigt de doelen van
verkeer en voetgangers (`game/js/simload.js:25`). De oude regelaar (nu alleen met `?perfoff=regelaar`) beoordeelt elke seconde op de
mediaan, traag boven 27 ms (`game/js/gfxprofile.js:496`), schaalt de resolutie tot 50% (`:495`) en kent
cpuniveau 0 tot 3 (`:498`); `simload.js` volgt dat niveau. Een reeks schaalstappen die het beeld niet
soepeler maakt gaat terug en zet de schaal tijdelijk op slot (`:455`). Het bewuste
wachten van de zuinige modus telt daarbij niet mee (`capIdleMs` in `game/js/framecap.js`, #561), zodat
30 fps op een snelle machine geen resolutieverlies oplevert.

**Workers (v0.77, #1460).** Zwaar rekenwerk gaat van de hoofdthread naar workers: `game/js/workers/pool.js` is het generieke framework (taak-ID's, prioriteit, annuleren, backpressure, time-out, terugval naar de hoofdthread; test met `worker_threads`), `workers/tileprep.js` laat de decoderworker (`tileworker.js`) per gestreamde tegel de rijdozen en watertweelingen uitrekenen (typed arrays, ook door de tegeldelen van `tileparts.js`; `?perfoff=werkerbouw` zet het uit), en `workers/mainslices.js` (met `slicer.js`) verdeelt wat op de hoofdthread blijft in plakken binnen het streamingbudget van `framebudget.js` (`?perfoff=framesnijder`). `workers/workerstats.js` levert de tellers (`window.__workerStats`, `out.workers` in de perf-json). `geojobs.js` (geometrie van props, wegen, kust, terrein en de verre LOD-laag), de tegeldecoder (`makeWorkerDecoder` in `tilestore.js`) en de geluidsrenderer (`sfx/dsp.js` met `dspworker.js`) lopen op die pool (lanes, toelage per frame, fatale fout met terugval, time-outs en herstart behouden). De verre LOD-laag is gesplitst in een pure kant (`workers/farmesh.js`: ingepakte beschrijvingen in, positie-, kleur- en indexbuffers uit; kernel `farTile`) en een dunne THREE-kant in `farlod.js` (stijl, silhouetten, kleuren, `BufferGeometry` wikkelen); zonder worker of met `?perfoff=werkerbouw` loopt dezelfde code in stappen op de hoofdthread (parity-test `farmesh_test`). `cityprops.js` zet zijn props per cel via `slice()` neer. De gebouwen dichtbij (`models3d_buildings.js`) blijven op de hoofdthread.

**Render- en streamingbudget (v0.77, #1460, ADR 0081).** Adaptieve kwaliteit (`autoResolution`, standaard aan) is nu een regelaar per frame (`game/js/qualitygovernor.js`, in `gfxprofile.js`): EMA en staart op de frametijd, een ladder van renderschaal (tot 70%) via LOD-bias, schaduwafstand en -stand en drukte naar heldendetail, nooit een kortere kijkafstand (ADR 0079), traag herstel, pauze onder laadscherm en filmpje; GPU-tijd via `gputimer.js`; de oude regelaar per seconde hierboven geldt alleen met `?perfoff=regelaar`. Gebouwen verbergen wat erachter staat via een software-dieptebuffer (`occlusionraster.js`, `scene3d/occlusion3d.js`; acteurs, losse groepen en poolcellen), objecten onder 1,5 px vallen weg (`scene3d/cull3d.js`), LOD-randen schalen met de schermgrootte (`lodlevels.js`), en het streamen kijkt 3 tot 5 s vooruit met de navigatieroute als hint (`streambudget.js`). Pure modellen klaar voor aansluiting: `cullbvh.js`, `streamlayers.js`, `portalcull.js`. Elke laag apart uit met `?perfoff=occlusie|occlusiepool|kleinobject|lodscherm|regelaar|gputijd`; teller in `__scene3d.census()` (`quality`, `render`) en `watch` in de perf-json. Lokaal per speler; medespelers en hun voertuigen worden nooit weggelaten. Naslag en meetlijst: `docs/RENDER-STREAMING.md`. Tests: `occlusionraster_test.mjs`, `cullbvh_test.mjs`, `qualitygovernor_test.mjs`, `streamlayers_test.mjs`, `portalcull_test.mjs`, `renderstream_test.mjs`.

**Bestanden.** `achievements.js`, `qualityladder.js`, `gfxprofile.js`, `qualitygovernor.js`, `simload.js`, `viewdist.js`, `settings.js`, `workers/`.

**Tests.** `prestaties_test.mjs`, `gfx_profile_test.mjs`, `viewdist_test.mjs`, `qualitygovernor_test.mjs`.

**Prestatienorm en standaardstand (ADR 0079, doel ADR 0095).** Het doel is stabiel 60 fps op het referentieprofiel (de regelaar mikt op 16,7 ms met hysterese; rapport `norm.doel60`); de harde grens blijft: het spel dipt nooit onder 30 fps op de mediane Steam-pc (Ryzen 5 3600-klasse, RTX 3060-klasse, 16 GB, 1080p), gemeten op de bouwmachine met een CPU-throttle van 1,5x en een geëxtrapoleerde GPU-tijd (x 1,2); de profielen, factoren, de norm, de kijkafstand-ondergrenzen en de pop-in-grenzen staan in `scripts/perf/referentie.json`, de regels in `scripts/perf/norm30_rules.mjs`. De standaardstand is de mooiste kandidaat die de norm én de kijkafstanden haalt (zicht >= 350 m, detailring >= 140 m, bomen >= 130 m): eerst gaan schaduwen, renderschaal, nabewerking, deeltjes en drukte omlaag, nooit de kijkafstand onder de ondergrens; `Laag` kan daarom nooit de standaard zijn. Het benchmarkadvies noemt een stand te zwaar zodra het laagste 1% onder 30 fps zakt (`NORM30_LOW1_FPS` in `benchstats.js`). Lokaal per speler. Test: `norm30_test.mjs`.

**Framebudget per deelsysteem (ADR 0075).** Het ontwerpbudget is 14 ms werk per frame, verdeeld over tien systemen (`BUDGET_MS` in `game/js/framebudget.js`: render 5,5, streaming 2,5, verkeer 1,2, voertuigen 1,0, HUD 1,0, AI 0,9, fysica 0,8, UI 0,6, audio 0,3, netwerk 0,2). De hitchprobe geeft haar secties via `probe.setMeter` aan `frameBudget`; die telt per systeem de ms, de frames boven budget en de werktijd van het frame (`window.__frameBudget.snapshot()`, per route in de perf-json). Zware of periodieke taken lopen via `frameBudget.tick(sys, interval)` of `submit/runDeferred` en spreiden zich over frames als het budget van hun systeem op is; zonder levend meetpunt of binnen budget is er geen verschil met een vast interval. `scripts/perf/budget_report.mjs` zet budget naast gemeten per route en loopt in de perf-fase van de releasegate mee als rapport (niet blokkerend). Een nieuwe `probe.mark`-sectie hoort in `LABELS`. Lokaal per speler; niets over het net. Tests: `framebudget_runtime_test.mjs`, `budget_report_test.mjs`.

## Weer, dag en nacht

**Doel.** Altijd zomer, één klok, en een hemel die bij het weer past.

**Regels.** Zes weertypen: helder, bewolkt, mist, motregen, regenbui en onweer
(`game/js/weatherstate.js:18`); sneeuw, ijs en vorst bestaan niet. De dag duurt 24 minuten
(`daynight.js:12`). Sterren en maan volgen `cover = max(storm, bewolkt × 1,5, mist)`
(`game/js/scene3d.js:4377`). Een gast volgt het weer en de dagstand van de gastheer (#378).

**Bestanden.** `weatherstate.js`, `weerdag.js`, `sunrules.js`, `daynight.js`, `sky3d.js`,
`scene3d.js`.

**Tests.** `weerdag_test.mjs`, `weernacht_test.mjs`, `weerlook_test.mjs`, `coopweer_test.mjs`, `lightcurve_test.mjs` (vloeiende dag-nachtsleutels), `areamood_test.mjs` (streeksfeer: Waddenkust, Lauwersmeer, Veenkoloniën), `summerday_test.mjs` (zomervariatie per kalenderdag, docs/ZOMERVARIATIE-21-11.md);
beeldcontrole met `scripts/qa/weer_nacht.mjs`.

## Uitleg en onboarding

**Doel.** De eerste tien minuten begrijpelijk zonder uitleg van buiten, zonder tutorial die het
spelen tegenhoudt.

**Regels.** Zes kaarten in vaste volgorde (`game/js/onboarding.js:47`), elk één keer per apparaat; de zesde vertelt na de eerste missie dat Samen spelen onder Esc › Spel zit
onder `gde-uitleg` (`storagekeys.js:37`). Eén tegelijk: alleen als de narrative-planner het toelaat,
er niets speelt en de speler niet in een missie, bijbaan of minigame zit; 12 s na de opening, 30 s
ertussen. Uit te zetten met `onboardingTips`; de toetshints (`prompts.js`) dekken alleen wat niet
vanzelf spreekt.

Eerste doel (22-11, `firststeps.js`, puur): de toetsregel onder het eerste verhaaldoel wijkt per context
zodra de speler daar genoeg meters heeft afgelegd (te voet 60 m, voertuig en boot 250 m, lucht 600 m); bij
een missie, bijbaan of achtervolging blijft hij staan (#824). Wie 200 m van het eerste doel afdwaalt of
90 s niet opschiet krijgt de kaart "De weg kwijt?", hooguit twee keer per sessie, onder dezelfde
één-tegelijk-regel. Niets daarvan wordt opgeslagen. Sinds 23-11 geldt die kaart voor elke verhaalstap (één per latere stap, ook als alle
uitlegkaarten gezien zijn), en toont de doelbalk per stap een korte opdracht uit `game/js/stepdoel.js` (werkwoord, plek, hoogstens 44 tekens; `scripts/stepdoel_test.mjs`)
in plaats van de titel; zie docs/AUDIT-SPEELBAARHEID-23-11.md.

**Bestanden.** `onboarding.js`, `firststeps.js`, `prompts.js`, `hudcards.js`, `narrative.js`.

**Tests.** `onboarding_test.mjs` dekt de regel en de bedrading van de kaarten (welke kaart wanneer, en
dat de kaart "Samen spelen" ook in een sessie van één komt, #568); de schakelaar `onboardingTips` dekt
`spelmenu_test.mjs`. De kaarten in beeld zijn niet getest.

## Meten

De bron is `docs/PERF-METING-2026-10-19.md` (#4). Een nieuwe meting krijgt een eigen gedateerd
document in `docs/`; nooit bijschrijven in een oude meting. `docs/archief/2026-10/PERF-PROFIEL.md` is
historisch (0.24, vóór de tegels). Herhalen met `node scripts/perf/run.mjs <naam> <preset>` op een
gestagede build, en `scripts/perf/abpair.mjs` voor een gepaard verschil; alleen een paar
standaardfouten telt. De machine was nooit leeg; absolute ms zijn ruw en verhoudingen niet (`:23`).
Conflicten in één regel: de samenvatting noemt draw calls de grootste post (`:161`), terwijl Vervolg 9
een draw call op circa 2 µs zet en 46% minder draw calls maar 0,7 ms oplevert (`:417`); de vervolgen
zijn de latere meting (#477).

## Levende stad (epic, #1314, #1315, #1316)

**Doel.** Een stad met een dag: voetgangers met een ritme, verkeer dat terugpraat en af en toe iets kleins op straat.

**Regels.** Hoeveel voetgangers er zijn blijft van `simlagen.js`; `dailyrhythm.js` zegt alleen waarheen
(werk, school, station, halte, winkel, horeca, park, uitgaan, huis, per dagdeel en weekdag) en wat ze bij
aankomst doen; de terrassen vullen zich naar `terraceShare`. `trafficreact.js` geeft het verkeer een stem
(toeter, uitwijken, gebaar) zonder het remgedrag te veranderen. `streetevents.js` houdt de scènes zeldzaam
(gemiddeld drie tot vijf per speeluur), kort en zonder geweld; figuren zijn gewone voetgangers, props komen
uit het propregister (`propregister.js`, gebruik `straat`). Alles is van de wereld van wie het spel opende.

**Bestanden.** `dailyrhythm.js`, `pedroutes.js`, `terraceseats.js`, `trafficreact.js`, `vehicle/traffic.js`,
`streetevents.js`, `streeteventlive.js`, `streetevents3d.js`.

**Tests.** `dailyrhythm_test.mjs`, `trafficreact_test.mjs`, `streetevents_test.mjs`, `levendestad_wereld_test.mjs`
(echte tegels: bestemmingen per dagdeel en de kosten per beeld).

## Regels voor een nieuw systeem

1. Pure regelmodule zonder THREE, DOM of klok, met een eigen `scripts/<onderwerp>_test.mjs`; de
   glue ernaast tekent en voedt.
2. Alle getallen in die ene module; de UI en de glue lezen ze, kopiëren ze nooit.
3. Eén waarheid: geen tweede teller, geen tweede opslagsleutel, geen tweede economie. Geld via
   `loopbaanVerdien`, tellers via `recordStat`.
4. Elke missie, bijbaan of minigame krijgt een regel over Samen spelen: per speler of per wereld,
   wat een gast ziet, wie de beloning krijgt, en welke test dat dekt.
5. Opslag als `gde-<onderwerp>-v1` in `storagekeys.js`; een levenslang profiel nooit in een
   savegame; kapotte data geeft een geldig leeg profiel (`normaliseer`).
6. Een Nederlandse regel onder `[Unreleased]` in `CHANGELOG.md`.
7. Bewijs: `node --check`, de eigen test, en bij spelertekst `voice_coverage` en `text_audit`.

## Open punten (met issue)

- Loopbaan, boerderij en vliegschool lopen achter op de code: `docs/BOERDERIJ.md:29-34` noemt
  vier gewassen (Uien ontbreekt), `boerderij.js:23` heeft er vijf; `docs/LOOPBAAN.md` mist de
  start van een vak (#431). (#473)
- `docs/PERF-METING-2026-10-19.md` spreekt zichzelf tegen over de grootste kostenpost (#477).
- De audiowieken op de hoofdthread zijn weerlegd (#473): de `audio`-sectie van de hitchprobe bevatte ook de tegelvolger en de verhaalsystemen, en de perfrun draait met `--stil` (geen AudioContext). Echte audio staat in de worker; het zoeken van de loop-punten van scènemuziek gaat nu in stappen van 32768 samples per frame.
- Gast en boerderijgroei: de documentatie zegt dat een gast zijn gewassen niet ziet groeien, maar
  `main.js:723` roept `boerderijTijd` ook op het gastpad aan (#471).
- Twee testrunners naast elkaar (#481, opgelost 25-10): `scripts/run_tests.mjs` (CI) en
  `scripts/test_all.mjs` (fasen en rapport) delen hun lijsten; zie ADR 0013 en `docs/TESTEN.md`.

## Moeilijkheid per save (#1169)

**Regels.** Elke save heeft een niveau (ontspannen, standaard, uitdagend) en opties die ervan afwijken: één profiel `{ level, custom }` in het savegame-veld `moeilijkheid`, één bron in `game/js/difficulty.js`. De gameplay leest `opt(sleutel)` of een koppelfunctie; nooit een eigen getal. Op Standaard is elke optie neutraal (exact het oude gedrag, regressietest). Elke optie heeft vaste stappen binnen een veilige band; prijzen zijn geen optie en de beloningsfactor blijft binnen 0,75 en 1,25. Niets blokkeert de verhaalvoortgang; Verhaalmodus haalt de tijdsdruk weg. Samen spelen: politie en verkeer volgen wie het spel opende, al het andere is per speler. Naslag: [docs/MOEILIJKHEID-21-11.md](../../docs/MOEILIJKHEID-21-11.md).

## Missie-achtervolgers (F3l, #1460)

- De eigen `aiOpts` van een voertuig (doel, chase, cruise) gaan voor op het budget-object van de spellus. Sinds #804 werden ze genegeerd, waardoor achtervolgers, vluchtauto's, konvooien en hulpdiensten als gewoon verkeer reden.
- Een missie-achtervolger past zijn snelheid aan de speler aan: jouw snelheid plus een marge die wegvalt als hij vlak achter je zit, nooit trager dan zijn cruise en nooit sneller dan een deel van jouw topsnelheid, zodat je met vol gas wegkomt (`game/js/pursuerpace.js`).
- Dichtbij, als je stilstaat, langzaam rijdt of van de weg bent, rijdt hij recht op je af, nooit door een gebouw of water (`game/js/vehicle/pursuit.js`).
- Hij geeft op als je lang genoeg ver weg bent: 8 s op Ontspannen, 12 s op Standaard, 16 s op Uitdagend. De bumpertijd is 5 s op Standaard en schaalt met de stand.
- Een achtervolger mag een vaste beginplek hebben (`pursuer.from`): alleen bij de eerste poging en alleen als die plek binnen 90 m van het startpunt ligt (`missions.js` `pursuerFrom`, `PURSUER_FROM_MAX`); anders begint hij op de dichtstbijzijnde weg.
- Samen spelen: de achtervolger jaagt op de hoofdspeler van wie het spel opende; gasten zien hem via de snapshot, en een gast die later aansluit ziet de lopende achtervolging.

## Voertuigen met een eigen doel: tussendoel, colonne en tegenstanders buiten beeld (F3n, F3r, F3v, #1460)

- **Tussendoel (F3n).** Ligt het doel van een voertuig buiten de geladen wegen (of verder dan de zoektocht reikt), dan rijdt het via een tussendoel op het provinciale wegennet, 220 m vooruit langs de route (`vehicle/traffic.js` `FAR_VIA_LEAD`, `viaAlong`). Voor het tussendoel remt het niet; de rem voor het routeeind kijkt naar het doelpunt zelf, niet naar een hoekpunt.
- **Bruikbaar doel.** Het doel van `findRoute` ligt op een weg die dat voertuig mag nemen (`usableRoadPoint`), zodat een ambulance niet rondjes rijdt bij een te smalle weg.
- **Colonne (M23, `convoyrules.js` `CONVOY`).** Afstand per schakel langs het spoor van de leider (nooit langer dan de rechte afstand); het elastiek mikt op 24 m (`linkGap`) en geeft 0,3 m/s extra per meter daarboven; waarschuwing bij 100 m (hooguit eens per 20 s per lid), uiteen na 12 s boven 160 m; buiten 35 m van de leider mag een lid tot het tempo van de leider plus 5 m/s (hoogstens 20 m/s); 0,5 m/s achter een stilstaande leider. Een lid dat buiten beeld (80 m) 10 s vastzit, 6 s verdwaald is of weg, in de prak of omgevallen is, komt achter in de rij terug. Tinus' trekker en de e-fatbike van Durk en Douwe rijden 12 m/s; het tussenpunt Hoogkerk ligt op de Zuiderwegbrug. Missievoertuigen (`missionCar`) vallen buiten het verkeersbeheer.
- **Buiten de geladen wereld (F3v, `offstagerun.js` `OFFSTAGE`).** Een vluchtauto of racer met `aiOpts.offstage` en een doel gaat verder dan 400 m van iedere speler van de AI af en schuift op papier langs de GPS-weg (`roadgraph.js`) naar zijn doel, met 0,9 x zijn cruise en remmen voor bochten; binnen 300 m van een speler komt hij terug op een geladen weg. Op papier is er geen voertuig-, gebouw- of watertoets.
- **Elastiek voor een rivaal (M14, `pursuerpace.js` `RIVAL_PACE`).** De limo rijdt een deel van zijn cruise naar de voorsprong van de voorste meespeler: Ontspannen 0,48 / 1,0 / 200 m, Standaard 0,55 / 1,05 / 150 m, Uitdagend 0,65 / 1,12 / 100 m (`far` / `behind` / `back`). Wie gemiddeld onder 3 m/s rijdt, krijgt geen elastiek.
- **Samen spelen.** De vluchtauto, de racer en de colonne horen bij wie het spel opende; de colonne volgt wie in de missieauto rijdt. "Ver weg" telt vanaf de dichtstbijzijnde speler van de hele sessie; gasten zien de wagens via de snapshot. Met gasten is de dijkrace een wedstrijd tegen elkaar zonder limo.

**Tests.** `pursuer_sim_test.mjs`, `aiopts_sim_test.mjs`, `offstagerun_test.mjs`, `convoy_test.mjs`.

## Voertuigen en verkeer

**Doel.** Elke stilstaande auto is te jatten, schade heeft fasen, en geld steken in een auto loont.

**Regels.** Een klap rekent met `CRASH_DAMAGE_SCALE` 0,32 (`vehicleimpact.js`); schade loopt van deuken per zone via losse onderdelen en een lekke band naar brand en een wrak (`vehicledamage.js`, `vehiclewreck.js`). Een lekke band is in de Godot-game de staat van één wiel (`Tyres.cs`): alleen met een oorzaak (klap, stoeprand, spijkermat, glas), nooit door toeval bij rustig rijden. Een auto met bestuurder jatten maakt de bestuurder boos: hij rent je na, belt 112 en haalt zijn auto later terug (`carjackvictim.js`). De pandjeszaak koopt hoogstens 3 gejatte voertuigen per speldag (`economy.js` `PAWN_PER_DAY`, prijzen in `PAWN_RESALE`). Overspuiten kost €60 plus €40 per ster en kan niet zolang de politie je ziet (`paintCost`). Een flitspaal of te hard rijden geeft een boete binnen een vaste band, nooit meer dan je hebt (`flitspaalrules.js`, `offences.js`). Auto's hebben geen brandstof; trekker, ballon en vracht wel.

**Samen spelen.** Elk voertuig rekent de host; een gast bestuurt of rijdt mee (register `voertuig` in `coopstatus.js`). Boetes en schade gelden per speler.

**Bestanden.** `vehicle.js`, `vehicleimpact.js`, `vehicledamage.js`, `vehiclewreck.js`, `carjackvictim.js`, `garages.js`, `shops.js`, `flitspaal.js`, `offences.js`, `trafficlaw.js`.

**Tests.** `vehicle_steal_test.mjs`, `vehicle_wreck_test.mjs`, `garage_schade_test.mjs`, `flitspaal_test.mjs`, `offences_test.mjs`, `economie_bronnen_test.mjs`.

## Voertuigcatalogus en vlootverdeling (#1460, 19-12)

**Doel.** Per echte voertuigklasse een eigen verzonnen model (GTA-aanpak: de verhoudingen van de klasse, nooit het design van een echt model) en een wagenpark dat de echte samenstelling volgt: klasse per wijk, kleur, leeftijd.

**Regels.** `vehicle_catalog.js` (25 modellen met verzonnen merk en model, een maat en kenmerken op een Quaternius-romp, twee generaties) en `fleetdata.js` (de aandelen) zijn pure data; `vehicle_fleet.js` kiest. Het rijdende verkeer kiest via `fleetCar` in `trafficfleet.js`, de geparkeerde auto's uit een vast zwembad van 48 voorbeelden per wijkprofiel (`parkeerPool`; elk gebakken voorbeeld kost geheugen). Een catalogusmodel is een eigen romp-sleutel (`k_<id>`, `k_<id>_oud`) in `models3d_vehicles.js` met zijn kenmerken uit `vehicle_traits.js` in één samengevoegde mesh. Geen echt merk of model: `scripts/verboden_automerken.mjs` (ook klankverwantschap). Budget: hooguit 24 knopen en 22 meshes per voertuig (`scenebudget_test.mjs`); de politie houdt de lichtbalkvoet in de kenmerkenmesh.

**Samen spelen.** Van de wereld; de modelcode (1 byte plus versie en leeftijd) gaat in het uiterlijkrecord van de snapshot, elke gast tekent hetzelfde model. Zie `docs/COOP-GAST.md`.

**Bestanden.** `vehicle_catalog.js`, `fleetdata.js`, `vehicle_fleet.js`, `vehicle_traits.js`, `trafficfleet.js`, `parkedcars.js`, `net/codec.js`, `coopworld.js`. Naslag: `docs/VLOOT-VERDELING.md`, galerij `docs/voertuigen-galerij.html`.

**Tests.** `vehicle_catalog_test.mjs`, `fleet_distribution_test.mjs`, `scenebudget_test.mjs`, `merkenregister_check.mjs`.

## Echte drukte en dienstregeling (#1460, 19-12)

**Doel.** Het verkeer en het openbaar vervoer volgen echte telgegevens en de echte dienstregeling, zonder dat het spel iets ophaalt (constitutie 4: alles is tijdens de ontwikkeling verwerkt tot twee kleine bestanden).

**Regels.** `drukte(segment, uur, weekdag, { vakantie })` (`game/js/drukte.js`, bestand `game/data/drukte_profielen.json`) geeft 0..1 uit het uurverloop per wegklasse (INWEVA 2024, werkdag en weekend), een drukte-index per bekende weg (INWEVA en de telcijfers van de gemeente Groningen) en een fiets- en voetgangersritme (Utrecht 2016 als stand-in); `trafficrhythm.js` gebruikt het voor het doel van auto's, fietsers en voetgangers en het gewicht van een spawnweg, nooit boven het oude doel, zodat de caps van de prestatienorm leidend blijven. De zomervakantie van regio noord loopt in het spel tot en met dag 3. `game/js/echtedienst.js` (bestand `game/data/dienstregeling_groningen.json`, uit de open GTFS) levert de vertrekken, koppelt echte patronen aan de lijnen van de wereld, geeft de ritten die nu rijden (`buspop.js` zet een bus alleen waar een rit hoort) en de echte haltenamen; de planner en het haltemenu zeggen "Volgende bus 18: 14:27". Beide achter `?perfoff=drukte` en `?perfoff=dienstregeling`. De bussen volgen een dag begin maart 2027 (de stadsdienst staat in de feed alleen tot half maart), de treinen een zomerdag.

**Samen spelen.** Alles volgt de gedeelde speelklok en speldag (een gast: `coopDag`); geen nieuw bericht. De bussen en het verkeer zijn van de wereld van de host, de planner en de borden zijn lokaal. Beloning: geen.

**Bestanden.** `drukte.js`, `echtedienst.js`, `echtedienstlijm.js`, `trafficrhythm.js`, `vehicle/buspop.js`, `busservice.js`, `ovopties.js`, `reiskaart.js`, `bushalte.js`, `scripts/data/gtfs_filter.mjs`, `scripts/data/drukte_build.mjs`; naslag `docs/ECHTE-DATA-VERKEER.md`, `docs/DATA-BRONNEN.md`.

**Tests.** `drukte_test.mjs` (verloop, piekuren, nachtdal, geen NaN, de top-10 tegenover de bron), `echtedienst_test.mjs` (parser, filter, dagtype, snap naar halte, consistentie, de stads- en treinlijnen).

## Botsklassen van props (golf5-h1, #1460)

**Doel.** Wat je raakt gedraagt zich volgens een klasse, niet volgens een los getal per soort: licht zet je nooit stil, zwaar houdt stand, daartussen breekt het.

**Regels.** `impactclasses.js` is de ene tabel: `decor` (geen botser), `remt` (R: lage heg tot 1,2 m, geen botser, wel 30% minder snelheid bij binnenkomst en stapvoets erin, `hedgeEntrySpeed`, `hedgeDragSpeed`), `licht` (L: tot 25 kg, breekt vanaf een tik, schopbaar tot `WALK_KICK_MASS`), `middel` (M: vast onder de drempel, erboven knikt, valt of schuift het) en `zwaar` (Z: nooit). `PROP_DEFAULTS` (`breakables.js`) en `CLUTTER_PROPS` (`streetclutter.js`) lezen eruit; een nieuwe soort komt eerst in `KIND_CLASS` en in `KAPOT_SOORTEN` (`coopextra.js`, achteraan). Bomen boven 8 m zijn Z (`treeBreakSpeed`). Een prop met dezelfde sleutel op dezelfde plek breekt samen (`dropTwins`). Eén schadedrempel: een boomstam telt als boom (`solidImpactDamage`, `impactbalance.js`).

**Samen spelen.** De tabel en de props komen uit kaartdata en zijn voor elke speler gelijk; wat breekt rekent het spel van de host voor elk voertuig, ook dat van een gast, en gasten krijgen de sleutel (`brokenKeysNear`, lijst in `KAPOT_SOORTEN`). Geld en ster gaan naar wie reed (`hit.gast`).

**Bestanden.** `impactclasses.js`, `breakables.js`, `streetclutter.js`, `streetfurniture.js`, `streetfurniture3d.js`, `edgeclasses.js`, `treeprops.js`, `coopextra.js`.

**Tests.** `impactclasses_test.mjs`, `propgedrag_test.mjs`, `edgeclasses_test.mjs`, `impactbalance_test.mjs`, `omverrules_test.mjs`.

## Bus: twee banen

**Regels.** Er zijn twee busbanen in het vak Bus (`loopbaan.js`). Stadsbus lijn 3 (`sidejob_bus.js`, id `bus`): een vaste route met zes haltes, de deuren gaan vanzelf, het loon is 11 per halte plus 5 per halte op tijd plus een fooi voor comfort. De streekbus (`sidejob_lijn.js`, id `lijn`): een echte lijn uit `busroutes.js`, ook over te nemen vanuit een bus of vanaf een halte, met de deuren met O en knielen met K (`busbestuurhud.js`).

**Samen spelen.** Elke speler start de dienst zelf bij het bord (de host start hem voor een gast); een andere speler zegt J bij Meedoen?. Op lijn 3 rijdt hij mee als passagier en krijgt het rondeloon als hij aan het eind aan boord zit. Op de streekbus wordt wie instapt voordat de bus echt wegrijdt (boven 3 m/s) hulpje: deuren met O, kaartjes met E, het volle loon per halte; wie later instapt rijdt mee als reiziger (`coopbijbaan.js` `BIJBAAN_REGELS`, `buscoop.js`).

**Tests.** `busbestuur_test.mjs`, `coop/buscoop_test.mjs`, `coop/bijbaan_test.mjs`.

## Reputatie (G38, #1500)

Eén score van 0 tot 100 (de vier oude meters zijn één keer omgerekend), per speler en per apparaat, niet in de save. Gevolgen: korting in winkels vanaf 60 (tot 10 %), bijbanen betalen tot 15 % meer, of tot 10 % minder onder 30; onder 40 politiedruk tot 1,5x, onder 30 kijken voorbijgangers je na in plaats van te groeten. Een mooie eigen auto geeft meer fooi en wat reputatie bij taxi en vracht. Afgewezen: vier losse meters houden (ze maten hetzelfde en deden niets), reputatie in de save (dan verschilt hij per spel), een prijsopslag bij een lage naam (straf zonder speelwaarde).

**Honger (G38).** Na 12 speluren zonder eten tot 12 % trager te voet; een snack geeft even 8 % extra; uit op Ontspannen.

## Politie en misdaad

**Doel.** Gezocht worden is spannend en kost iets, zonder getoond geweld of blijvend verlies (constitutie 6).

**Regels.** Vijf niveaus met elk een eigen zoekcirkel, afkoeltijd en eenheden: patrouille, agenten te voet, boten, wegblokkades vanaf 3 sterren (met spijkermatten vanaf 4), motoren, bereden politie en een helikopter (`wantedlevels.js`). Een signalement koelt sneller af met een ander voertuig of overspuiten (`signalement.js`), en elke ster noemt zijn reden (`wantedwhy.js`). Opgepakt worden kost €60 per ster, hoogstens 20% van je geld (`economy.js` `bustFine`); in een geleende missieauto is het gratis. Neergaan met sterren kost hetzelfde (`deathFine`); zonder sterren is het ziekenhuis gratis. Een beroving neemt 20% van je geld, in stappen van 5 (`muggingrules.js`); de dief slaan tijdens de achtervolging is zelfverdediging (`meleecrime.js`). De geldwagen geeft €150 plus €100 per ster, hoogstens 3 zakken per speldag per speler (`cashVanLoot`, `CASHVAN_PER_DAY`).

**Samen spelen.** Elke speler heeft zijn eigen niveau; de politie jaagt op wie het hoogste heeft. De buit van de geldwagen is van wie de zak pakt. Verkeersruzie draait alleen bij wie het spel opende (`roadrage.js`, `hoofdspeler`).

**Niet te snel, wel lastig (G40, besluit eigenaar 11-12, `police/pursuitrules.js`).** Een getuige belt alleen als hij het zag: een schot of ontploffing binnen 45 m met vrij zicht, een stille misdaad binnen 30 m als hij die kant op kijkt (`WITNESS`). De drempel in `crime.js` is 130: één geziene kleine overtreding is nog geen ster, de tweede kort daarna wel; overlast zonder getuige geeft geen ster. Achtervolgers mikken op waar je straks bent (`LEAD`), elke tweede wagen snijdt je af vanaf 2 sterren (`CUTOFF`), en het zoeken richt zich voor 65 % op je laatste rijrichting. 's Nachts vanaf 2 sterren één wagen extra, sneller achter elkaar (`NIGHT`). Per niveau (`POLICE_TUNING`): Ontspannen zoekcirkel 0,85x, getuigen 0,85x, afsnijden vanaf 3 sterren; Normaal 1x en vanaf 2; Pittig 1,15x, getuigen 1,1x, vanaf 2. Wegversperringen volgen de optie van de moeilijkheid (Ontspannen vanaf 4 sterren, Normaal 3, Pittig 2).

**Kwijtraken en straf.** Uit het zicht blijven tot de zoekcirkel weg is; omkleden of overspuiten bij Spuit & Klaar; buiten het zicht van voertuig wisselen kost meteen één ster (één keer per voertuig, de volgende wissel na 60 s). Afkopen bij een loket bestaat niet (besluit eigenaar 11-12). Opgepakt: de boete van een arrest. Flauwgevallen zonder sterren: een ziekenhuisrekening van 10 % van je contant geld, hoogstens het maximum in `economy.js hospitalBill`; met sterren dezelfde boete als opgepakt. Spullen en wapens houd je. PvP blijft gratis.

**Bestanden.** `police.js`, `wantedlevels.js`, `wantedstate.js`, `crime.js`, `signalement.js`, `muggings.js`, `muggingrules.js`, `cashvan.js`, `roadrage.js`, `economy.js`.

**Tests.** `wantedlevels_test.mjs`, `wanted_flow_test.mjs`, `muggings_gast_test.mjs`, `roadrage_test.mjs`, `cashvan_dader_test.mjs`, `cashvan_buit_test.mjs`.
