# Samen spelen: dekking van de hele game (21-11)

> Opdracht van de eigenaar (21-11): "Zorg er ook voor dat de hele game en alle systemen rekening houden met samen spelen." Dit document is de audit-matrix. De regels staan in [AGENTS.md](../AGENTS.md) (Multiplayer bij ontwerp), [MULTIPLAYER-VISIE.md](MULTIPLAYER-VISIE.md) en de spec [multiplayer.md](../.specs-fire/standards/multiplayer.md); de details per onderdeel in [COOP-GAST.md](COOP-GAST.md). De uitvoering van de sweep staat in [COOP-SWEEP-21-11.md](COOP-SWEEP-21-11.md).

## Hoe je dit leest

Elk systeem krijgt dezelfde zes vragen:

- **a)** Is het van de wereld (wie het spel opende, de host), lokaal per speler of per speler gesynct?
- **b)** Wat ziet of doet een gast (momentopname, EXTRA-bericht, lokaal)?
- **c)** Wie krijgt de beloning en de voortgang (per speler, #429)?
- **d)** Wat gebeurt er als iemand wegvalt, later aansluit of de host wisselt (#439, #1059)?
- **e)** Zit er een enkelspeler-aanname in de code (directe verwijzingen naar `world.player`, geteld door `scripts/player_singleton_audit.mjs`)?
- **f)** Welke test dekt het (pure coöp-test of testbank-suite), en wat is de status: OK, gat of niet van toepassing, met prioriteit?

De bron is [scripts/coop_coverage.json](../scripts/coop_coverage.json); de tabel hieronder wordt daaruit gegenereerd (`node scripts/coop_coverage_audit.mjs --write`) en de audit keurt dat hij klopt. Een systeem toevoegen of een status wijzigen doe je dus in de bron.

## Besluiten van deze ronde

1. **Eén bron, een gegenereerde matrix.** De matrix is gegenereerd uit het manifest zodat hij niet kan verouderen; de handgeschreven delen (dit hoofdstuk en de lijsten per epic) staan buiten de markeringen. Alternatief (een handgeschreven tabel) is afgewezen: dat wijkt binnen een week af van de code.
2. **Nieuwe modules moeten bij een systeem horen.** De audit kent de moduleslijst van nu (`scripts/coop_coverage_baseline.json`, 1.298 modules). Een nieuw bestand in `game/js` moet onder een systeem met een Samen-regel vallen of onder `nietCoopRelevant` met een reden. De 1.298 oude modules zijn niet allemaal bij naam toegewezen: dat zou een tabel van 1.300 regels zijn zonder winst. Per systeem staan wel de patronen, en daaruit komt kolom e.
3. **Opslagsleutels zijn per speler, per apparaat of wereldstaat.** Elke sleutel in `storagekeys.js` is ingedeeld; wereldstaat mag alleen voor de savegame zelf (`save`, `saveSlots`, `saveBackup`); een sleutel per speler mag niet in `savegame.js` staan; een nieuwe `gde-`-literal buiten het register is een fout.
4. **De singleton-teller telt meer.** De eerste meting (#500) zag `world.player` en `w.player` maar niet `ctx.world.player` en `const { player } = world`. Dat zijn 13 verwijzingen erbij (nu 80 in plaats van 67); de nieuwe basislijn is het startpunt voor de ratel, en wie een verwijzing weghaalt moet `--update` draaien. Nieuwe verwijzingen zijn een fout; de teller kan alleen omlaag.
5. **Zekere gaten zijn gefixt, de rest is een issue of een lijst voor de lead.** Alleen kleine, gerichte wijzigingen; geen refactors. Wat een nieuw ontwerp vraagt (waypoint delen, tuning in het bezorg-bericht, beroving per speler) is een issue.
6. **Een bewust beperkt systeem (host-only met een reden) telt als OK.** Zo staan verhuizing en andere bijbanen die niet samen kunnen er met prioriteit laag: de eigenaar heeft dat in #683 zo gekozen en de speler krijgt vooraf een waarschuwing.
7. **De gate blokkeert, de sweep bewijst.** De statische audit draait in `test_all --fase=licht` en in de releasegate (fase static). Het echte samen spelen bewijst de suite `alles` van de testbank in de sweep ([COOP-SWEEP-21-11.md](COOP-SWEEP-21-11.md)); die draait niet in deze ronde (geen Electron).

## De matrix

<!-- MATRIX:BEGIN (gegenereerd door scripts/coop_coverage_audit.mjs --write; niet met de hand aanpassen) -->

**Samenvatting:** 66 systemen: 60 OK, 0 gat, 5 deels, 1 niet van toepassing. Directe verwijzingen naar world.player (de ratel in scripts/player_singleton_baseline.json): 43 in totaal; kolom e toont ze per systeem (een bestand kan bij twee systemen horen, een deel hoort bij geen systeem: intromontage, dorpsuitjes, main).

| Systeem | a) Bezit | b) Gast | c) Beloning | d) Wegvallen, aansluiten, hostwissel | e) world.player | f) Dekking | Status |
|---|---|---|---|---|---|---|---|
| **Verkeer en reizen** | | | | | | | |
| Dichtgezette wegen | wereld (wie het spel opende) | Precies hetzelfde: de lijst (roadclosuresdata.js) en de afzettingen zijn wereldgeometrie die elke speler zelf uit de tegels opbouwt; er gaat geen bericht over het netwerk. | Geen. | Niets te herstellen: de lijst is vast en staat niet in een save. Een gast die later aansluit ziet dezelfde afzettingen zodra de tegel geladen is. | nee | `roadclosures_test` | OK |
| **Verhaal** | | | | | | | |
| Verhaalmissies en opdrachtstand | wereld (wie het spel opende) | Meedoen? (J of N); wie J zegt loopt mee, anderen kijken. Stappen met rekwisieten bij de host zijn deels. | Volledige beloning en eigen verhaalstap per speler (coopbeloning, coopverhaal, #429). | Valt weg: niets verloren, geen beloning. Later aansluiten: geen late instap bij race of timer. Hostwissel laat de opdrachtstand staan (#439). | ja: 2 (missionstory 2) | `coopmissie_test`, `coopverhaal_test`, `coopmissie_motor_test`, `coopmissie_audit_test`, `chaserlook_test` | OK |
| Cutscenes en filmpjes | wereld (wie het spel opende) | Scenes met een scriptbeschrijving gaan als data naar de gast en spelen lokaal na; host-only momenten krijgen een regel tekst. | Geen; wel eigen verhaalstap via de opdracht. | Wie later aansluit mist alleen de lopende scene; overslaan door de gast is lokaal. | nee | `cutgast_test`, `coopcut_test` | OK |
| Overgangsscenes, mijlpalen en ontgrendelpoort (epic Verhaal) | per speler | Een overgangsscene is van wie het spel opende; een gast ziet de ondertitels mee. De ontgrendelpoort telt per speler. Een missie of stap overslaan (storyskip) raakt alleen het eigen verhaal van wie het doet; een gast in de missie van de gastheer stapt eerst uit. | Geen; een gast verliest niets. | Niets te herstellen: de poort leest de eigen progress. | nee | `unlockgate_test`, `storybridge_test`, `romance_pace_test`, `verhaal_geen_keuzes_test`, `samen_sweep_test` | OK |
| Begincutscenes van de voetbalcarrière en van Bezit | per speler | Wie de carrière start of het eerste perceel koopt ziet de scène; een gastheer stuurt hem als geregisseerde scène (data) naar de gasten, die hem lokaal nakijken en overslaan kunnen. Een gast die zelf begint speelt hem alleen voor zichzelf. | Geen: een scène heeft geen geld of voortgang; alleen de eigen vlag per speler (carriere:voetbal-start, carriere:bezit-start) zodat hij eenmaal te zien is. | Wie wegvalt mist de rest van de scène; wie later aansluit ziet hem niet. Niets te herstellen: de vlag staat bij wie hem startte. | nee | `careerdebut_test` | OK |
| Menu-onthulling: wat het menu toont volgt het verhaal | per speler | Per speler (#429): het menu, de kaart en de activiteitenlijst volgen de eigen verhaalstand van wie speelt. Een gast ziet wat hij zelf ontgrendelde; de opener ziet wat hij ontgrendelde. | Geen: een onderdeel verschijnt, er komt geen geld of voortgang bij. De melding Nieuw in je menu is lokaal en de lijst van wat gemeld is staat bij de speler (bezit.x.menuTold). | Niets te herstellen: de stand en de lijst staan bij de speler zelf; wie later aansluit houdt zijn eigen menu. | nee | `featurereveal_test`, `unlock_audit_test` | OK |
| Recap Waar waren we? | lokaal per apparaat | Bestaat alleen bij Doorgaan in een sessie van een; een gast of lopende sessie slaat hem over. | Geen. | Geen staat om te herstellen (per apparaat, nooit in een savegame). | nee | `recapcard_test` | OK |
| Thuis, safehuis en Beppe's huis | wereld (wie het spel opende) | Het huis en het safehuis staan in de wereld van wie het spel opende; een gast kan er niet slapen of opslaan voor zichzelf, onderduiken is een gezamenlijke keuze (J of N). | Geen. | Slapen en onderduiken tellen alleen wie nog verbonden is. | nee | `safehuisplek_test`, `beppe_visit_test`, `groep_test` | OK |
| Binnenspawn: thuis beginnen in de woning (22-11) | per speler | Lokaal per speler: wie thuis verschijnt (een save bij het huis laden, Naar huis) staat boven in zijn eigen flat; het interieur is lokaal en er gaat niets over het net. Een gast laadt en sluit aan zoals iedere speler: in zijn eigen woning of op zijn laatste plek (eigen opslag, 13-12, elke speler gelijk); een gast die boven in de flat staat, zet de band niet in het torengebouw. | Geen: een plek verandert geen voortgang, geld of einde. | Niets te herstellen: de plek is lokaal. Hostwissel verplaatst niemand; later aansluiten houdt de eigen plek van de speler. Een save die buiten stond blijft buiten. | nee | `spawnbinnen_test`, `interior_coop_test`, `homebase_test` | OK |
| **Werk en vermaak** | | | | | | | |
| Bijbanen (taxi, bezorgen, krantenwijk, vracht, rondvaart, veer, rechtbank, stadsritten, fietsdepot, BOA) | wereld (wie het spel opende) | Start bij het startpunt: de host draait de baan met het lichaam van de gast (world.lokaalLichaam); de anderen krijgen Meedoen? J of N. | Volledige beloning en loopbaanpunten per deelnemer; fooi wordt gedeeld. | De opvolger neemt de baan over (suites overname en overdracht); wie wegvalt verliest niets. | nee | `bijbaan_test`, `bijbaanrollen_test`, `bijbaanparallel_test`, `binnenvaartcrew_test`, `sidejobpack_test`, `farmchores_test`, `shiftlength_test`, `nightjobs_test`, `snackfry_test`, `sidejobfeel_test`, `deliveryteam_test`, `coopmeedoen_test`, `multiplayer_stadsrollen_test` | OK |
| Verhuizing en andere host-only bijbanen | wereld (wie het spel opende) | nee: alleen in het eigen spel, met een waarschuwing vooraf (coopstatus.js BIJBAAN, DEELS_KEUZE met reden). | Alleen voor wie de baan zelf speelt. | Niets: de baan hoort bij een lokaal spel. | nee | `coopstatus_test` | OK, laag |
| Minigames en light sims | wedstrijd | Wedstrijden tegen elkaar (E bij het startpunt, Meedoen? J of N) of lokaal op het eigen scherm; de HUD-strook is altijd lokaal. Carbid schieten doet iedereen lokaal (G4, 10-12), zwemmen en het reuzenrad ook, met het lichaam alleen op het eigen scherm (G11, 11-12, LICHAAM_LOKAAL); fierljeppen, de koe-uitdaging en de skûtsje-sprint van Jelle doet elke speler zelf (golf2 p22b, #1583, #1585: de hub van postgame.js draait per speler, eigen voertuig en physics, brug via de host, de anderen zien hem bezig); de regel per open activiteit (doel, stand, wegvallen) staat in COOP-GAST.md "Open activiteiten: de Samen-regel per stuk". | Per plek (races, golf) of per speler (hengelen, pannenkoeken); record en medaille per speler. | Wie wegvalt telt niet mee; niet halverwege aansluiten (uitnodiging vooraf). | ja: 6 (pg_fierljep 6) | `coopwedstrijd_test`, `coopwedstrijd_padel_test`, `coopwedstrijd_botsauto_test`, `kermis_gast_tcp_test`, `racers_gast_tcp_test`, `heli_gast_tcp_test`, `heliringrules_test`, `coopbezig_test`, `duelgast_test`, `duelgast_hub_test`, `coopstatus_test`, `simhud_layout_test`, `missiefeedback_test`, `standtabel_test`, `meedoenvorm_test`, `multiplayer_activiteiten_test`, `multiplayer_lokaal_lichaam_test` | OK |
| Loopbanen en gebieden | per speler | Eigen niveaus en titels op het eigen apparaat; wat je als gast verdient rekent met je eigen niveau. | Loopbaanpunten per speler (gde-loopbaan-v1, gde-gebieden-v1), nooit in een savegame. | Niets te herstellen: de staat is lokaal. | ja: 2 (gebiedenlive 2) | `loopbaan_coop_test`, `loopbaan_test`, `gebieden_test`, `loopbaan_voortgang_samen_test` | OK |
| Samen in een club of op een erf, en handel | per speler | De eigenaar van een club of erf is een speler en nodigt medespelers uit (Meedoen in mijn club of op mijn erf? J of N, geen antwoord is nee); een gast doet vanaf de volgende ronde mee. Bericht k crew over het bestaande gebeurtenissenkanaal. | Teambonus als nieuw geld (15% per extra mens), clubkas 40%, de rest naar inzet op de cent; elke speler boekt zijn eigen kant, één keer per gebeurtenis; de eigenaar houdt zijn eigen opbrengst. | Een lid houdt wat hij kreeg; valt de eigenaar weg, dan eindigt het gezelschap zonder saldo; later aansluiten kan bij de volgende ronde. | nee | `loopbaansamen_test`, `loopbaanhandel_test`, `loopbaanhandel_net_test`, `loopbaan_voortgang_samen_test` | **deels**, hoog, #1380 |
| **Bezit en geld** | | | | | | | |
| Boerderij en akkers | per speler | Eigen akker in het pauzemenu; de klus op het land speel je als lokale minigame (boerderijgast.js). | Opbrengst en Landbouw-niveau per speler; geld in je eigen opslag. | Het gewas groeit lokaal door. Een gast die op de akker van de gastheer meewerkt krijgt per strook loon; de halve strook bij een hostwissel betaalt de host bij netjes stoppen of overdragen uit, en bij wegvallen boekt de gast het laatst gemelde bedrag zelf (boeropen). | nee | `boerderijgast_test`, `farmfieldguest_test`, `boerderij_test`, `farm_delivery_test`, `deliveries_test`, `farm_gift_test`, `multiplayer_boerloon_hostwissel_test` | OK |
| Bezit: percelen, panden, productieketen (epic Bezit) | per speler | Eigen bezit in de eigen progress; medespelers zien jouw percelen als gekleurde omtrek met naam (ID-verzameling); een gast kan op andermans perceel meewerken voor loon. | Oogst en voortgang naar de eigenaar; loon (nieuw geld) en eigen Landbouw-punten naar de gast. | Het veld blijft staan zoals het is; de claim leeft in de eigen progress en overleeft een hostwissel. | nee | `bezitcoop_test`, `business_test`, `bezitnet_test`, `parcelcare_test`, `bezitzorg_test`, `bezit_perf_test`, `multiplayer_pandclaim_test`, `snackcatering_test`, `snackhandel_net_test`, `freightchain_test`, `freightchain_net_test`, `crewroles_test`, `loopbaansamen_test` | **deels**, hoog, lead Bezit |
| Voetbalcarrière (team, tegenstanders, rollen) | per speler | Een gast speelt zijn eigen figuur in jouw team; zijn ratings reizen mee als hexblok in zijn wedgast-antwoord J (haak ratings van registreerWedstrijd) en worden aan de hostkant geklemd, ook op de klasse van de eigen carrière van de host. | Per speler uit de eigen uitslagsregel (geld en ervaring); nooit competitiepunten van een ander. | De computer neemt over; het team wordt nooit leeg; geen instap halverwege. | nee | `voetbal_samen_test`, `voetbal_carriere_test`, `clubui_test`, `voetbal_balans_test` | **deels**, middel, #1157 |
| **Werk en vermaak** | | | | | | | |
| Voetbalwedstrijd Euroborg (live, 11 tegen 11, penalty's) | wedstrijd | E bij de spelerspoort: Meedoen? J of N; elf tegen elf met twee tot vier mensen; snapshot van 64 getallen. | Per plek of per speler; medaille en record per speler. | De computer neemt over; wie wegvalt telt niet mee. | nee | `coopwedstrijd_voetbal_test`, `footballcam_test`, `voetbal_rook_test`, `voetbal_shirt_test`, `voetbal_publiek_test`, `arena_crowd_test`, `arena_sound_test`, `samenwedstrijd_tcp_test` | OK |
| **Bezit en geld** | | | | | | | |
| Winkels, kasboek en geld | per speler | Winkels met spullen voor jezelf (kleding, kapper, avondwinkel, horeca) draaien op je eigen scherm met je eigen geld; voertuigen en tuning kopen kan alleen in je eigen spel. | Geld per speler in de eigen opslag; dezelfde beloning telt nooit dubbel (coopbeloning, #448). | Niemand verliest geld: beloning per gebeurtenis, checkpoint per speler. | nee | `coopgastlokaal_test`, `coopbeloning_test`, `shops_test`, `finance_test` | OK |
| Prestaties | per speler | Eigen prestaties (GAST_VELDEN prestaties); een gast kan er in andermans wereld een verdienen. | Per speler; dezelfde prestatie telt een keer. | Wat een gast verdiende staat in zijn eigen opgeslagen spel (applyGuestAchievements). | nee | `coopsave_test`, `prestaties_test` | OK |
| **Uiterlijk** | | | | | | | |
| Kleding, kapper en NPC-outfits (epic Kleding) | per speler | Medespelers zien je outfit via het optionele veld avatar.outfit (code k1) in de hello en de spelerslijst; de winkel is voor iedereen hetzelfde (deterministisch aanbod). Het voetbaltenue (22-11) is een tijdelijke override die als gewone outfit-code meereist, zonder nieuw bericht; het rugnummer en het sponsorpaneel zijn lokaal. | Geen; wel prestaties per speler. | Niets te herstellen; later aansluiten: de code staat in de spelerslijst. | nee | `clothing_test`, `voetbalkleding_test`, `coopspeler_test`, `uiterlijk_tcp_test`, `samen_sweep_test` | OK |
| Tuning, onderdelen, lak en gepimpte auto's | per speler | Eigen voertuigen en panden komen mee in de wereld van een ander (bezorgen en delen, #449): kleur, upgrades, deuken en lekke band reizen mee. Garage-ontdekking (22-11): per speler lokaal (gde-garage-ontdekt-v1); een gast kent het winkelmodel van een voertuig van de opener niet. | Geen; kosten uit je eigen geld. | Een bezorgde kopie verdwijnt met zijn eigenaar; het origineel blijft in de eigen opslag. | nee | `coopbezit_test`, `eigenslaap_test`, `tuningplan_test`, `garage_zone_test`, `garageknown_test`, `vehiclewear_test` | OK |
| Interieurs: binnen elkaar zien, NPC-bezit (epic Interieurs) | gedeeld, gesynct | Voertuiginterieurs zijn beeld en worden door elke client zelf gebouwd; gebouwinterieurs van de epic zijn nog niet in main. Echte-wereld-sets (realsets.js): een cutscene of binnenmissie speelt in een echt pand bij het anker; de keuze hangt alleen van de wereld af (nabijste pand van het soort, of een vaste pand-id voor een verhaalplek), dus de gast kiest hetzelfde pand; de scène is lokaal per speler en je ziet niemand in andermans scène-interieur. | Geen. | Niets te herstellen: het interieur is een deterministische functie van het gebouw. | nee | `interieurs_test`, `binnenset_test`, `realsets_test`, `cutscene_sets_audit_test`, `interior_coop_test`, `interior_crowd_test`, `interior_pandtypes_test`, `binnenklank_test`, `interieur_matrix_test`, `interieur_r8_test`, `uiterlijk_tcp_test` | OK |
| **Verkeer en reizen** | | | | | | | |
| Voertuigen: besturen, passagiers, meerijden, boten en toestellen | wereld (wie het spel opende) | E bij een vrij voertuig: je stapt in als bestuurder of bijrijder; Y geeft het stuur; schade en politie zijn van de bestuurder. De luchtroute-HUD (airguide, airguidecard) en de vaarlijn zijn lokaal per speler: elke speler ziet zijn eigen route, er gaat niets over het net. De radiozender in een gedeeld voertuig kiest de bestuurder (radiogroup.js). | Geen. | De bestuurder valt weg: het voertuig wordt vrij of de bijrijder krijgt het stuur; niets blijft hangen. | nee | `coopbestuur_test`, `multiplayerballon_test`, `coopmeerijden_test`, `coopboot_test`, `coopvoertuigen_test`, `radiogroup_test`, `instapketen_test` | OK |
| **Kaart en navigatie** | | | | | | | |
| Kaartping en roepjes (7, 8, 9) | gedeeld, gesynct | Drie toetsen geven bij iedereen een baken in de wereld, een punt op de minimap en de kaart en een regel. | Geen. | Een ping vervalt vanzelf; niets te herstellen. | nee | `coopspelers_test`, `coophostwisselwereld_test`, `multiplayerping_test`, `multiplayergoal_test` | OK |
| Snelle zinnen, emotes, dempen en blokkeren | gedeeld, gesynct | Een vaste lijst Nederlandse zinnen en emotes uit een wiel (T, controller X), zonder vrije tekst en alleen met opt-in; de host stuurt het id door, elke ontvanger zet de tekst erbij. Dempen en blokkeren per speler in de spelerslijst. | Geen. | Geen staat: wat gemist is blijft gemist. Dempen en blokkeren staan op naam in het geheugen en blijven na een hostwissel gelden; niets wordt opgeslagen. | nee | `multiplayerphrases_test`, `playerstatus_test`, `samen_sweep_test` | OK |
| Kaart, minimap, navigatiedoel en kijkanker | per speler | Elke speler heeft zijn eigen kaart, doel en ontdekking (gde-verkenning-v1); de kaart toont medespelers en pings; kijkanker en kaartheading lezen hoofdspeler(world). Reis erheen kan ook een gast (G4, 10-12): hij speelt de korte scène in zijn eigen spel, wie het spel opende zet zijn lichaam neer (bericht reis/reisok, multiplayerreis.js) en pas dan betaalt hij; de klok springt niet. | Geen; ontdekking is per speler. | Niets te herstellen. | ja: 2 (gebiedenlive 2) | `viewanchor_test`, `kaartontdekking_test`, `minimap_pijlen_test`, `localmap_test`, `navtarget_test`, `loadwait_test`, `multiplayer_reis_test` | OK |
| HUD-meldingen, ondertitels en melding-timer (wacht op meldingen-timer-21-11) | lokaal per apparaat | Meldingen en hints zijn lokaal per speler en per apparaat; meldingen over medespelers komen uit de spelerslijst. | Geen. | Niets te herstellen. | nee | `hudmeldingen_test`, `hudstack_test`, `uitleg_test` | OK |
| **Verkeer en reizen** | | | | | | | |
| Gezocht-niveau en politie | wereld (wie het spel opende) | Een gezocht-niveau per speler (world.coopWanted); de politie jaagt op de speler met het hoogste niveau. De flitspalen staan bij wie het spel opende; rijdt een gast zelf te hard, dan krijgt hij zijn eigen waarschuwing en boete (flitspaalrules.js flitsGastenTik, bericht 'flits', G14). Andere kleren (bericht 'vermom') en overspuiten in de werkplaats (bericht 'overspuit', antwoord 'overspoten') halen de eigen sterren van een gast weg met de regels van de opener; de politiedruk van zijn eigen reputatie gaat als factor mee (bericht 'politiedruk'), G45 (multiplayerwanted.js). | Geen; een flitsboete en omverrijgeld (bericht 'omver') zijn van de speler die rijdt, in zijn eigen geld (#429, G14). | Het niveau van een weggevallen speler vervalt; het heatcooldown-pad blijft werken. | ja: 2 (coopgezocht 2) | `wanted_een_test`, `wanted_flow_test`, `coopbestuur_test`, `cashvan_dader_test`, `coop_flits_omver_test`, `multiplayerwanted_test` | OK |
| OV, trein, vertrekbord, taxi en reizen | wereld (wie het spel opende) | Een gast rijdt mee als passagier of conducteur; het vertrekbord is lokaal en leest een openbare feed; elke speler start de treindienst zelf (host of gast, #1584) en is dan de machinist met eigen dienststaat, cabine en loon; meerdere machinisten tegelijk. | Loon en voortgang per speler (#429) voor de eigen dienst. | Een machinist die wegvalt: de trein stopt of de opvolger neemt over. | ja: 2 (stationtravel 2) | `treincoop_test`, `treindienst_gast_test`, `buscoop_test`, `gasttrein_test`, `departuretimeline_test` | OK |
| **Wereld** | | | | | | | |
| Ambient luchtverkeer (kisten bij Eelde, jets, zweefvliegtuigen) | wereld (wie het spel opende) | Een gast ziet dezelfde toestellen op dezelfde plek: de vluchten volgen vast uit de spelklok, er gaat geen bericht over het netwerk. | Geen beloning en geen voortgang: alleen sfeer. | Niets om te herstellen: alles volgt uit de klok, een gast die later aansluit ziet meteen de juiste stand. | nee | `ambient_aircraft_test` | OK |
| Tijd, slapen, pauzeren en laden | gedeeld, gesynct | Tijd verspringen, slapen, reizen, laden en pauzeren zijn gezamenlijke keuzes (stemming J of N); pauzeren is voor jezelf. | Geen. | Een weggevallen speler telt niet mee in de stemming; hostwissel laat tijd, weer en politie zoals ze waren. | nee | `groep_test`, `coopladen_test`, `coopduur_test`, `coophostwissel_test` | OK |
| Een speler verwijderen (stemming, geen hostrecht) | gedeeld, gesynct | Elke speler kan een stemming starten om een ander te verwijderen; de anderen (niet het doel) stemmen J of N op dezelfde kaart als de tijdstemming. Strikte meerderheid van de overigen, de voorsteller telt als ja. | Geen; de verwijderde speler verliest niets en speelt weer zijn eigen spel. | Een stemmer die wegvalt telt niet meer mee; valt de voorsteller of het doel weg, dan vervalt de stemming; hostwissel of stoppen laat de stemming vervallen; een stemming tegen de host is zelf een hostwissel (de cooldown begint dan leeg). Op een dedicated server stemmen alleen de gasten. | nee | `multiplayerkick_test`, `kickstem_test`, `hostwissel_test` | OK |
| Weer | wereld (wie het spel opende) | Het weer is van de wereld: de host meldt de weerstaat, een gast zet hem in zijn eigen machine. | Geen. | Hostwissel neemt de weerstaat mee (herstelsnapshot). | nee | `coopweer_test`, `weatherstate_test` | OK |
| Streeksfeer en vloeiend daglicht | lokaal per apparaat | Alleen beeld: elke speler ziet de lucht van de plek van het eigen beeld, afgeleid van de gedeelde klok en het gedeelde weer; er gaat niets over het net. | Geen. | Niets te synchroniseren: de sfeer volgt uit plek en klok. | nee | `areamood_test`, `lightcurve_test`, `turbinebeacon_test` | OK |
| Wereld levend (dagelijkse evenementen en dieren) | wereld (wie het spel opende) | De evenementen van de dag (markt, artiesten, studentenfeest, kermis, wandelaars, hardlopers, toeristen, eenden, schapen, duiven, zwaluwen) zijn een pure functie van kalenderdag en klok: elke speler rekent ze zelf uit op de dag en klok van de gastheer, zonder bericht. | Geen: het is decor, geen voortgang. | Er is niets om te verliezen of over te nemen: wie later aansluit of de gastheer wordt, ziet dezelfde plekken en aantallen (alleen het lopen en de bubbels zijn lokaal). | nee | `worldlife_test`, `worldlife3d_test` | OK |
| Cheats en testmenu | lokaal per apparaat | Vrijgespeeld per speler in het eigen verhaal (valsspeelbon na missie 4, streken.open in de eigen save). Uit zodra er een tweede speler is: geen cheats, geen teleport, geen testmenu of dev-paneel; wat anderen raakt staat dus alleen aan als niemand anders meespeelt. | Geen; het vrijspelen is voortgang van de eigen speler. | Valt de tweede speler weg, dan staan cheats weer aan te zetten voor wie alleen speelt. | nee | `cheats_test`, `cheats_vrijspelen_test`, `cheatsui_test`, `bot_cheatvrij_test` | OK |
| Achtergrondverkeer, voetgangers, dieren en wereldstreaming | wereld (wie het spel opende) | De wereld wordt geladen en gesimuleerd rond elke groep spelers (foci); een gast ziet dezelfde NPC's uit de snapshots. | Geen. | Een focus verdwijnt met zijn spelers; het totaalbudget blijft begrensd. | nee | `coopfoci_test`, `tilefocus_test`, `coopgaten_test` | OK |
| Provinciedieren en de wolf (Quaternius, ADR 0053) | wereld (wie het spel opende) | Ree, vos, erfdieren en de wolf leven in de wereld van de host en komen bij de gast uit de dierenlijst van de snapshot; de stand van de wolf gaat mee in het aux-veld en een gast neemt een beet in zijn eigen spel. | Het dierenboek per speler; een wolfsbeet is schade voor de speler die gebeten wordt. | De dieren blijven in de wereld van de host; een oudere gast ziet de wolf maar krijgt geen beet. | nee | `provinciedieren_test`, `coopextra_test` | OK |
| **Verkeer en reizen** | | | | | | | |
| Straat reageert op toeter en rijgedrag | wereld (wie het spel opende) | Verkeer dat opzij gaat of terugtoetert en voetgangers die opzij stappen of een auto nakijken horen bij de wereld: de gastheer rekent het uit voor elk voertuig dat een mens bestuurt (ook dat van een gast), een gast ziet het via het gewone snapshot (plek, toetervlag) en hoort de toeter met zijn eigen geluid. | Geen: het is gedrag van de straat, geen voortgang of beloning. | Er is geen toestand om over te nemen: valt iemand weg of wisselt de gastheer, dan reageert de straat gewoon op wie er daarna toetert. | nee | `hornreact_test` | OK |
| **Wereld** | | | | | | | |
| Levende stad: dagritmes, verkeersreacties en straatgebeurtenissen | wereld (wie het spel opende) | Dezelfde voetgangers, auto's en scènes van de host via de snapshot (plek, toetervlag, tekstballon), de losgebroken hond in de dierenlijst en de kraam, ijscokar of gitaarkoffer als tijdelijke rekwisieten; houdingen (zitten, bellen, praten) en het gebaar achter het stuur tekent alleen de host. | Geen: sfeer, geen geld of voortgang. | Niets te bewaren: een gast die later aansluit ziet de lopende scène; bij een hostwissel begint de nieuwe host met een lege scène op zijn eigen klok. | nee | `dailyrhythm_test`, `residents_test`, `residents_wereld_test`, `trafficreact_test`, `streetevents_test`, `levendestad_wereld_test` | OK |
| Wapens, PvP en passive mode | gedeeld, gesynct | Eigen wapen uit je eigen opslag; PvP alleen buiten passive mode; dood door een medespeler kost niets. | Geen. | Niets te herstellen. | nee | `coopwapen_test`, `cooppvp_test`, `pvpvertraging_test` | OK |
| Gewicht te voet en schietgevoel | lokaal per apparaat | Aanzetten en uitlopen gelden voor elk lichaam dat de loopregel van player.js draait; de vaste hand (gebukt, stil, sprint) geldt ook voor het schot van een gast, want de host rekent het uit vanuit zijn lichaam. De raakbevestiging is alleen te zien bij wie de kogels uitrekent: een gast ziet hem nog niet. | Geen. | Niets te herstellen: geen netwerkbericht, geen opslag. | nee | `footfeel_test`, `combatfeel_test` | OK |
| Berovingen | wereld (wie het spel opende) | Iedereen wordt lokaal beroofd tegen zijn eigen geld: de host door een dief in de wereld, een gast op zijn eigen scherm met zijn portemonnee op een plek op de kaart (geen lichaam van de dief, geen geweld). | Het geld terug als je de dief of de plek op tijd bereikt; per speler. | Een gast die opener wordt (hostwissel) krijgt zijn portemonnee terug; wie wegvalt verliest niets blijvends. | nee | `muggings_test`, `muggings_gast_test`, `muggings_net_test` | OK |
| **Spelmenu** | | | | | | | |
| Telefoon en apps | lokaal per apparaat | De telefoon is lokaal; een gast start een opdracht niet aan de telefoon maar bij het startpunt; delen van een voertuig staat in de telefoon (coopbezit). | Geen. | Niets te herstellen. | nee | `telefoon_berichten_test`, `coopbezit_test` | OK |
| Spullen, Te doen en spelmenu (wacht op spullen-ui-21-11) | per speler | Je eigen spullen, kast en Te doen staan in je eigen opslag; het spelersmenu is een weergave van de spelerslijst. | Geen. | Niets te herstellen; het menu leest de actuele lijst. | ja: 5 (spelersregister 5) | `spullen_test`, `todo_ui_test`, `spelmenu_test`, `lobby_test` | OK |
| Dieren, duif en vrijetijd | per speler | De duif wordt in de duifmodus door de gast mee bestuurd; dieren, fotomodus en radio zijn lokaal (ook de zender die bij een voertuig hoort, #988: de bestuurder bepaalt de zender van een gedeeld voertuig en een passagier volgt); evenementen zijn van de wereld en worden bij de gast getoond. | Eigen dierenbezit en visboek per speler. | Niets te herstellen. | ja: 4 (aaien 2, pigeonmode 2) | `pigeon_sync_test`, `dierenregister_test`, `radiovehicle_test`, `radiocontrol_test`, `radiowiel_test`, `evenementen_test` | OK |
| Stemmen (TTS), geluid en muziek | lokaal per apparaat | Opgenomen stemmen en geluid worden op elk apparaat zelf afgespeeld; geluidsevents van anderen komen via coopgeluid. | Geen. | Niets te herstellen. | nee | `coopgeluid_test`, `voicebank_retry_test`, `voice_lookup_audit_test`, `sfxfeel_test` | OK |
| **Sessie en profiel** | | | | | | | |
| Startkeuze, naam en toestemming | per speler | Eerste start: naam en de vraag of je met anderen meedoet; een ontbrekende waarde is geen ja; nooit stil openbaar. | Geen. | Niets te herstellen; de keuze staat in gde-settings. | nee | `lobbyui_consent_test`, `sessiekeuze_test`, `sessionboot_test`, `coopsolo_test`, `onlinestart_test` | OK |
| Instellingen | lokaal per apparaat | Instellingen zijn per apparaat (gde-settings); niemand beheert de instellingen van een ander. | Geen. | Niets te herstellen. | nee | `settings_online_test`, `instellingen_test` | OK |
| Opslaan, laden en savegames | gedeeld, gesynct | Het spel van wie het opende wordt gespeeld; wat een gast verdient gaat in zijn eigen actieve savegame (GAST_VELDEN). | Checkpoints per speler; beloning per gebeurtenis, nooit pas aan het einde. | Bij een crash of wegvallen verliest niemand geld of voortgang. | ja: 1 (savegame 1) | `coopsave_test`, `guestsave_test`, `coopladen_test`, `compat_saves_test`, `snelladen_test` | OK |
| Hostwissel en overname | gedeeld, gesynct | De langst verbonden speler neemt over uit de herstelsnapshot; tijd, weer, politie, verkeer en opdrachtstand blijven. | Niemand verliest iets. | Een harde crash van de host: de opvolger opent zijn kamer en de anderen sluiten aan. | ja: 2 (coophostwisselnet 2) | `coophostwissel_test`, `coophostwisselwereld_test`, `hostwissel_test`, `viersp_hostwissel_test`, `multiplayer_hostwissel_trekker_test`, `multiplayer_boerloon_hostwissel_test` | OK |
| Netwerk, wachtkamer en openbare lijst | gedeeld, gesynct | Een dunne client: snapshots en invoer; EXTRA-berichten voor wat de snapshot niet draagt; IP-adressen nooit zichtbaar of opgeslagen. | Geen. | Kort wegvallen en opnieuw verbinden (#982, #983); kicken en verbannen door de host. | ja: 5 (coopnet 5) | `coopnet_test`, `multiplayerfigure_test`, `coopcore_test`, `coop_tcp_test`, `net_lifecycle_test`, `net_protocol_test`, `net_rejoin_test`, `samen_sweep_test`, `gastneer_test`, `duik_gast_test` | OK |
| **Technisch** | | | | | | | |
| Beeld, performance, build en tooling zonder spelregel | lokaal per apparaat | Beeld en techniek zonder eigen spelregel: elke client bouwt zijn eigen beeld uit dezelfde data. | Geen. | Niets te herstellen. | ja: 1 (world 1) | nvt | nvt |
| **Instellingen** | | | | | | | |
| Analoog gas, analoge rem en stuurcurve met een controller | lokaal per apparaat | Invoer per speler en per apparaat: elke speler doseert zijn eigen voertuig. Een gast aan het stuur stuurt zijn pedaal-as als gewone invoer mee en de host past dezelfde regel toe; anderen zien alleen het voertuig rijden (bestaande snapshot, geen nieuw bericht). | Geen beloning of voortgang. | Niets te synchroniseren bij wegvallen, later aansluiten of een hostwissel: de regel is een pure functie van de invoer van dat moment. | nee | `pedalfeel_test`, `gamepad_live_test` | OK |
| Moeilijkheid (niveau per speler en voor de wereld) | gedeeld, gesynct | De wereld (politie en verkeer) is een gezamenlijke keuze, geen hostrecht: een wijziging vraagt akkoord van de groep (J of N, geen antwoord is nee); een gast kan geen stemming starten en vraagt het wie het spel opende. Een gast kiest zelf hoe pittig zijn eigen deel is (schade, rij-assist, quicktime-events, hints, tijd en medailles, beloning, boete). | Per speler volgens het eigen niveau; niemand krijgt een lagere beloning door het niveau van een ander. | Valt iemand weg of sluit hij later aan: het wereldniveau blijft dat van wie het spel opende; het eigen niveau reist mee met de speler. | nee | `difficulty_test`, `difficulty_integration_test`, `difficulty_profile_test`, `difficultycard_test`, `difficultyvote_test`, `missie_haalbaarheid_test` | OK |
| **Wereld** | | | | | | | |
| Inbreken in woningen (#1401, ADR 0068) | wereld (wie het spel opende) | Elke speler kan inbreken. Een gast meldt zijn inbraak met het event inbraak (open, neer, politie); de host houdt world.inbraakGeopend bij en stuurt hem als MISC_INBRAAK mee in het EXTRA-bericht, zodat elke speler de woning open en de bewoner neer ziet. Twee spelers mogen in dezelfde woning zijn. | De buit gaat in de portemonnee van wie hem pakt (per speler, #429). Het gezocht-niveau is per speler: alleen de speler die inbrak krijgt de politie (coopgezocht.js). | De lijst met open woningen staat bij de host en gaat elke seconde mee in het EXTRA-bericht: een gast die later aansluit leest hem direct, een gast die wegvalt laat niets achter. Een hostwissel neemt de lijst niet mee (de woningen zijn dan weer dicht). Niet bewaard in een save. | nee | `inbraak_test`, `inbraak_coop_test` | OK |
| Zitten op bankjes, stoelen en banken | per speler | Elke speler zit lokaal op zijn eigen plek en ziet een medespeler in zijn zit-houding (veld sit in het spelerrecord van het snapshot, zithoogte in de stoelbyte). Een gast vraagt het de gastheer (event zit); de gastheer zet zijn figuur op de plek als niemand er zit en laat hem opstaan zodra hij beweegt. Een oudere versie laat de zitter staan. | Geen beloning en geen voortgang: alleen langzaam gezondheid terug in rust, voor wie zit. T (de tijd laten verstrijken) bestaat alleen als je alleen speelt, want tijd is van iedereen. | Een gast die wegvalt laat zijn plek los (de bezetting volgt de lichamen, een terrasstoel laat een stille zitter na 3 s speltijd los); wie later aansluit leest de zit-vlag uit het eerstvolgende snapshot. Niets te herstellen en een hostwissel verandert niets. | nee | `zitten_test` | OK |
| **Verhaal** | | | | | | | |
| Gewone dagen, flashbacks en stadsreacties (#1370, #1371) | per speler | Per speler lokaal: een gewone dag, flashback of aankondiging speelt in het eigen spel van wie hem ziet. Een gast ziet de wereld-dressing van wie het spel opende en krijgt zijn eigen fragmenten in zijn eigen spel. | Geen of klein per speler: een verzoekje noemt een bedrag voor de eigen speler; niets wordt gedeeld. | Niets te herstellen: gedaan staat in de eigen save (veld dagen en stad); wie later aansluit of terugkomt krijgt geen fragment dubbel. | nee | `dayroutine_test`, `citystate_test` | OK |
| Softlock-vangnet (01-12) | per speler | Het vangnet werkt op het eigen lichaam en het eigen verhaal van wie het doet: een gast zet zichzelf bij het doel of slaat een eigen stap over; in de missie van wie het spel opende stapt hij eerst uit. Er gaat niets over het net. | Geen beloning; de voortgang blijft per speler (#429), een overgeslagen stap geeft de stapbeloning niet. | Niets te herstellen: de stilstandsteller en de stapstand zijn lokaal; wie later aansluit begint met een schone teller, de savestructuur is ongewijzigd. | nee | `softlock_coop_test`, `softlock_net_test` | OK |
| **Instellingen** | | | | | | | |
| Nieuwe versie melden (ADR 0058) | lokaal per apparaat | Elke speler controleert voor zichzelf en ziet zijn eigen melding; wie het spel opende en een gast kunnen verschillende versies hebben (de spelversie-controle van Samen spelen blijft apart). Er gaat niets over het net naar medespelers. | Geen. | Niets te herstellen: de melding wordt één keer per start getoond en staat niet in de save. | nee | `updatecheck_test` | OK |
| **Wereld en sfeer** | | | | | | | |
| Levende wereld (herkenning, stadsdressing, nachtleven, verkeersritme, dorp en platteland, melktijd) | wereld (wie het spel opende) | Herkenning, radionieuws en buurtkrantje rekent de gast zelf uit zijn eigen verhaal (livingworld in coopgastlokaal.js, ballon boven de voetgangers van de gastheer). De stadsdressing van de gastheer (posters, borden, kraam, bloembakken, buurtfeest) krijgt hij als bitmasker in het EXTRA-bericht (MISC_DRESSING, multiplayerdressing.js) en bouwt hij zelf op dezelfde plekken (citydressing3d.js in coopgastlokaal.js), ook na later aansluiten. Verkeer, voetgangers (ook de dichtheid van dorp en platteland) en groepjes bij zaken ziet hij via de snapshot; de klok volgt hij via speelklok. | Geen. | Niets te herstellen: alles volgt uit de klok, het verhaal per speler en de wereld van de gastheer. Een gast die later aansluit krijgt de dressing in zijn eerste EXTRA-bericht; een verloren bericht laat de props staan. | nee | `worldecho_test`, `citydressing_test`, `clockpace_test`, `venuelife_test`, `trafficrhythm_test`, `multiplayerdressing_test`, `streekat_test`, `milking_test` | OK |
| **Wereld** | | | | | | | |
| Startwoning: welk appartement Tammo en Tessa huren | per speler | Een gast kiest zijn eigen woning in zijn eigen spel; de wereld van de host blijft de toren. De keuze verandert alleen sfeer, verdieping en huur, nooit het verhaal. | Geen: de keuze is eenmalig en per speler. | Niets te herstellen: de keuze staat in de eigen save (veld startwoning); wie later aansluit leest zijn eigen save, geen dubbele keuze. | nee | `startwoning_test` | OK |
| **Rijden** | | | | | | | |
| Nitro Bruis: lef wordt snelheid | per speler | Een gast drukt zijn eigen Shift; zijn lichaam bij de host rijdt door dezelfde driveVehicle-stap, dus de boost werkt zonder nieuw bericht. De balk is van het voertuig en wie erin rijdt. | Geen: er wordt niets bewaard of betaald. | De balk verdwijnt met het voertuig; niets te herstellen. | nee | `nitro_test` | OK |
| Stoplichtsprint: drag op de handbak | wedstrijd | Twee spelers rijden naast elkaar elk in de eigen auto en handbak; iedereen mag starten (Meedoen? J of N). Een gast ziet lichten, rivaal en uitslag. | Prijzengeld per plek in ieders eigen geld, record per speler. | Wie wegvalt verliest op forfait; niets blijvend verloren. De bedrading met de wedstrijdlaag is nog niet gedaan. | nee | `stoplichtsprint_test` | **deels**, middel, lead undefined |
| Zomeravondreeks: ladder van races met tune-eisen en prijzengeld | wedstrijd | Per speler: eis met het eigen voertuig, ladder en voortgang per speler; iedereen mag een trede starten via Meedoen?. | Prijzengeld per plek in ieders eigen geld; herhalen betaalt alleen het verschil. | Wie wegvalt telt niet mee; niets blijvend verloren. Routes en bedrading ontbreken nog. | nee | `zomeravondreeks_test` | **deels**, middel, lead undefined |

### Gaten

- **Samen in een club of op een erf, en handel** (hoog, #1380): Samen in een club of op een erf draait over de echte netcode (pure test), maar is nog niet gekoppeld aan het clubhuis en het erf in de wereld (geen E-prompt, geen eigen HUD voor de vraag, de clubkas zit nog niet in de clubrekening) en is niet met twee echte instanties bekeken; handel is alleen pure logica.
- **Bezit: percelen, panden, productieketen (epic Bezit)** (hoog, lead Bezit): Pure en geheugentests zijn groen (claims, aansluiten, wegvallen, hostwissel, rate limit in bezitnet_test, verzekering en bestrijding per speler). Alleen met echte vensters te bewijzen: een gast die op andermans perceel meewerkt met een echte trekker, wat een gast na een hostwissel in beeld ziet, en een late aansluiter die de bestaande percelen op de kaart ziet (nog niet bekeken).
- **Voetbalcarrière (team, tegenstanders, rollen)** (middel, #1157): Ratings van een gast reizen mee en worden geklemd, de gastbeloning is per speler (voetbal_samen_test, samenwedstrijd_tcp_test). Sponsorpanden lopen via de Bezit-pandindex (voetbal_bezit_test), de uitwedstrijd als reis is er (voetbalreis.js, alleen de reiziger reist; voetbal_reis_test), een hostwissel midden in een wedstrijd wacht tot hij voorbij is (scripts/coop/hostwissel_test.mjs, wed.lv) en handel of een vriendschappelijke tussen clubs gaat alleen na een ja van de ander (voetbal_clubsessie_test). De clubberichten (k club: voorstel, antwoord, overdracht, bevestiging, vertrek) lopen over coopnet.js met de host als doorgever (voetbalclubnet.js, scripts/coop/voetbalclub_tcp_test.mjs: gast met gast, gast met host, weigeren, nagemaakte berichten, wegvallen). Een gast speelt zijn eigen competitieronde, coacht, traint, scout en doet de sportdag in zijn eigen spel (GAST_ACTIVITEITEN voetbal en voetbaltraining), en ziet net als de host een eigen herhaling en dezelfde statistieken (balbezit en doelpunten). Niemand heeft een hostrecht. Niet in een venster bekeken.
- **Stoplichtsprint: drag op de handbak** (middel, lead undefined): 
- **Zomeravondreeks: ladder van races met tune-eisen en prijzengeld** (middel, lead undefined): 

### Gefixt in deze ronde

- **Overgangsscenes, mijlpalen en ontgrendelpoort (epic Verhaal)**: 22-11: het bewijs dat een meespeler en een lopende sessie geen overgangsscene spelen en dat een gast zijn eigen done en flags houdt staat in scripts/storybridge_test.mjs (bridgeBlockers: client en session); de scene speelt lokaal bij wie het spel opende en een gast kan er niet in vastlopen.
- **Bijbanen (taxi, bezorgen, krantenwijk, vracht, rondvaart, veer, rechtbank, stadsritten, fietsdepot, BOA)**: 22-11 game feel: tempobonus (telt als fooi, per deelnemer) en reeks na tegenslag per dienst (sidejobfeel.js, scripts/sidejobfeel_test.mjs), regel in docs/COOP-GAST.md. 22-11: het bijbanenpakket (studentenfeest, marktkraam, toeristengids: helper-rol met E; vismarktkoerier in het eigen spel) staat in docs/COOP-GAST.md. Fix 21-11: krantenwijk, rondvaart, rondvaarttour, sidejobkit en het keuzepaneel lazen world.player (het lichaam van de host) terwijl een gastgroep met world.lokaalLichaam speelt; nu hoofdspeler(world).
- **Tuning, onderdelen, lak en gepimpte auto's**: 22-11: de tuning van een bezorgd voertuig (onderdelen en look-code) reist mee in het bezorgbericht (coopbezit.js TUNING_VELD, leesTuning, bezorgHost geeft hem aan de host-kopie); scripts/coopbezit_test.mjs keurt het veld, ook een ouder bericht zonder.
- **Voertuigen: besturen, passagiers, meerijden, boten en toestellen**: 22-11: de radiozender in een gedeeld voertuig (bestuurder kiest, passagier volgt of stemt, late instapper volgt) is gebouwd: radiogroup.js, bericht zender, radio.js-haak; scripts/radiogroup_test.mjs.
- **Kaartping en roepjes (7, 8, 9)**: 22-11: een ping op een gekozen kaartpunt (pingGoal) en een waypoint delen (shareGoal, bestuurder met bijrijder of iedereen) bestaan; coopping.js heeft een eigen test (multiplayerping_test.mjs) en het delen een geheugenverbindingstest (multiplayergoal_test.mjs).
- **Kaart, minimap, navigatiedoel en kijkanker**: Fix 21-11: viewanchor.js las world.lokaalLichaam // world.player; nu hoofdspeler(world). 22-11: de melding van een nieuw gebied of een nieuwe streek wacht tot het laadscherm weg is (loadwait.js, per speler).
- **Hostwissel en overname**: 22-11: overdragen wacht op een lopende race, wedstrijd of score en de eigen bijbaan van de oude host stopt met melding (coophostwisselnet.js kanOverdragen, oudeBaanStop; scripts/coop/hostwissel_test.mjs).

### Opslagsleutels

| Sleutel | Scope | Reden |
|---|---|---|
| `serverlijstVerborgen` | apparaat | Welke openbare sessies je meldde, alleen op dit apparaat. |
| `serverlijstFavorieten` | apparaat | Sterren op dit apparaat. |
| `save` | wereld | De savegame zelf: het spel van wie het opende; wat een gast verdient gaat in zijn eigen savegame (GAST_VELDEN). |
| `settings` | apparaat | Instellingen per apparaat. |
| `saveSlots` | wereld | De lijst met savegames. |
| `achievements` | speler | Prestaties van deze speler. |
| `saveBackup` | wereld | Herstelkopie van de savegame. |
| `menu` | apparaat | Menu-voorkeuren. |
| `todoFilter` | apparaat | Filter van Te doen. |
| `pigeon` | speler | Duifvoortgang van deze speler. |
| `flavour` | apparaat | Welke sfeerregels je zag. |
| `banter` | apparaat | Welke ondertitel-banter je zag. |
| `lastVersion` | apparaat | Laatst gespeelde versie. |
| `gfxAdvice` | apparaat | Grafisch advies. |
| `audioGlitch` | apparaat | Diagnose van geluidsonderbrekingen. |
| `muted` | apparaat | Geluid uit. |
| `introSeen` | apparaat | Intro gezien. |
| `onboarding` | apparaat | Uitleg gezien. |
| `hintUses` | apparaat | Hoe vaak een hint werd gebruikt. |
| `mapLayers` | apparaat | Kaartlagen. |
| `wijkenSeen` | speler | Welke wijken deze speler zag. |
| `wijkLinesRecent` | apparaat | Recente wijkregels. |
| `radioHistory` | apparaat | Radiogeschiedenis. |
| `radioChannel` | apparaat | Gekozen radiozender. |
| `radioTalk` | apparaat | Radiopraat. |
| `fog` | apparaat | Mistvoorkeur. |
| `errorLog` | apparaat | Foutlog. |
| `hitchLog` | apparaat | Haperingmetingen (frametijden, plek, geheugen); lokaal, nooit verstuurd. |
| `snapshots` | apparaat | Cache. |
| `placeshots` | apparaat | Cache. |
| `ghosts` | speler | Eigen spookritten. |
| `snackChain` | speler | Eigen snackketen. |
| `hintsGezien` | apparaat | Hints gezien. |
| `uitlegNietMeer` | apparaat | Uitleg niet meer tonen. |
| `oefenronde` | apparaat | Oefenronde klaar. |
| `gallery` | apparaat | Fotogalerij. |
| `eventsSeen` | apparaat | Evenementen gezien. |
| `downloadUitnodiging` | apparaat | Vlag dat de uitnodiging om de app te downloaden in het hoofdmenu van de webversie is weggeklikt; geen spelstaat. |
| `menuPlekken` | apparaat | Menuachtergronden gezien. |
| `coopSession` | apparaat | Laatste modus en verbindingscode; geen verhaal. |
| `nieuwVerhaal` | apparaat | Oude sleutel, niets leest hem. |
| `oudGemigreerd` | apparaat | Migratievlag. |
| `benchmarkLast` | apparaat | Laatste benchmark. |
| `tuning` | speler | Onderdelen per voertuig van deze speler; nooit in een savegame. |
| `dieren` | speler | Dieren van deze speler. |
| `hudSeen` | apparaat | HUD-uitleg gezien. |
| `ovHint` | apparaat | OV-hint, nooit in een savegame. |
| `help` | speler | Stappen met hulp van deze speler. |
| `loopbaan` | speler | Loopbaan per speler. |
| `beleid` | speler | Gemeentebeleid per speler. |
| `visboek` | speler | Visboek per speler. |
| `hengeltuig` | speler | Hengeltuig per speler. |
| `boerderij` | speler | Boerderij per speler. |
| `boerderijUitleg` | apparaat | Uitleg gezien. |
| `simUitleg` | apparaat | Uitleg gezien. |
| `voetbal` | apparaat | Voorkeur voor de duur van een wedstrijd. |
| `loopbaankeuze` | speler | Wat deze speler bij elk loopbaanmoment koos (verder, dieper of later; career_choice_save.js): per speler, nooit in een savegame en nooit over het net; een gast kiest voor zichzelf. |
| `reputatie` | speler | Lichte reputatie per speler (reputation.js, #1135), nooit in een savegame en nooit over het net; een gast heeft zijn eigen. |
| `voetbalCarriere` | speler | Voetbalcarrière per speler, nooit in een savegame. |
| `flat` | speler | De eigen woning in de woontoren (flatnav.js, #1556): per speler, nooit in een savegame en nooit over het net; een gast heeft zijn eigen appartement. |
| `terugkeer` | apparaat | Terugkeerscene gezien. |
| `recap` | apparaat | Recapkaart: nooit in een savegame. |
| `gebieden` | speler | Gebieden per speler. |
| `exploration` | speler | Verkenning per speler. |
| `tuningLook` | speler | Het uiterlijk dat deze speler aan een eigen voertuig gaf; per speler (#429), nooit in een savegame, niet gedeeld. |
| `bezit` | speler | Percelen en panden van deze speler (#1097); per speler (#429), nooit in een savegame. |
| `garageOntdekt` | speler | Welke voertuigen deze speler kent voor de garage (22-11); per speler (#429), nooit in een savegame, niet gedeeld. |
| `saveStore` | wereld | De drie automatische, de snelle en de eigen savegames per spel (IndexedDB, savestore.js): van het spel van wie het opende, zoals de savegame zelf; een gast maakt er in een sessie geen (hij bewaart alleen zijn verdiensten) en laden kan niet tijdens Samen spelen. |
| `saveScope` | speler | Welke save de bewaarde voortgang (prestaties, kaart, gebieden, garage, bezit) nu hoort; per speler en per apparaat, nooit over het net (savescope.js). |

<!-- MATRIX:END -->

## Beeld, performance, build en tooling zonder spelregel

Een deel van `game/js` is alleen beeld of techniek: de meshes (`models3d_*`, `*3d`), het terrein, de tegels, de wegen, het designsysteem (`ds-*`), de performancemeting en de tooling. Elke client bouwt zijn eigen beeld uit dezelfde data en er is geen aparte spelregel; die modules staan onder `nietCoopRelevant` in het manifest. Het Samen-gedrag van de wereld zelf (wie simuleert, wie laadt) staat bij Achtergrondverkeer en wereldstreaming.

## Gaten per epic

De lijsten hieronder zijn ook als bericht naar de leads gegaan, zodat zij ze in hun epic oplossen. De epics die nog niet in main staan (Bezit, Verhaal, Kleding, Interieurs) zijn gescand: geen enkele epic-branch voegt een nieuwe verwijzing naar `world.player` toe.

### Bezit (epic-bezit-21-11)

- De sectie Bezit ontbreekt nog in COOP-GAST.md. Eén regel per vraag a tot en met d, in de vorm van "Kleding (21-11)".
- Een testbankstap voor de claim in de suite `alles` (stap `bezitclaim`: host en gast kopen verschillend, zien elkaars omtrek, een gast werkt op andermans perceel en de eigenaar krijgt de oogst).
- Bewijs met een pure test dat de dagtik per speldag niet dubbel telt bij een hostwissel en niet bij een gast draait.
- De sponsorpanden van het voetbal (`voetbalsponsors.js`) en de Bezit-pandindex koppelen; nu staat dat open in VOETBAL-CARRIERE-VERIFICATIE-21-11.md.
- `docs/COOP-GAST.md` en `docs/COOP-DEKKING-21-11.md` (status van Bezit van gat naar OK) bijwerken zodra het gemerged is.

### Verhaal (epic-verhaal-21-11)

- Pure test dat `storybridgerun.js` niets doet bij `coopRole` client en dat een gast niet in de overgangsscene van de host vastloopt (de regel staat in VERHAAL-ANALYSE-21-11.md, de test ontbreekt).
- Bewijs dat de ontgrendelpoort (`unlockgate.js`) leest uit de progress van de speler zelf, ook voor een gast in andermans wereld (gast heeft eigen akte).
- Cutscene-deelname in de suite `alles` (stap `cutscene`): een gast ziet de scène als data en slaat hem lokaal over.
- Recap blijft alleen bij een sessie van een; de epic raakt `recapcard*` niet, houd dat zo.

### Kleding (epic-kleding-21-11)

- Een outfitwissel midden in een sessie bereikt anderen pas bij het opnieuw meedoen: voeg een `avatar`-update-bericht toe (optioneel veld, PROTO blijft) en test het.
- NPC-outfits uit rolpools (`opts.role`) zijn klaar maar niet aangesloten op voetgangers en winkeliers; ze zijn deterministisch uit zaad, dus geen netwerk, maar test dat host en gast dezelfde NPC dezelfde kleren geven.
- Testbankstap `outfit` in de suite `alles`.

### Interieurs (epic-interieurs-21-11)

- Twee spelers in dezelfde kamer zien elkaar (positie in het snapshot, avatar in het interieur).
- Het interieur komt deterministisch uit de gebouwsleutel (geen RNG-toestand), zodat host en gast hetzelfde indelen.
- NPC's en bezit in een interieur (`interiornpc`, `interiorbuy`): wie simuleert ze, wie krijgt de koop (per speler).
- Een speler binnen bij een hostwissel, en een gast die later aansluit terwijl een ander binnen is.
- De regel in COOP-GAST.md of BINNENSETS-21-11.md ("Samen spelen" bestaat al voor de binnensets; breid hem uit voor de interieurs).

### Tuning

- De onderdelen van `tuningplan.js` reizen niet mee in het bezorg-bericht (`coopbezit.js`): een bezorgde auto verliest zijn tuning in andermans wereld. Voeg een gesaneerd `tuning`-veld toe (PROTO blijft) en test het in `coopbezit_test.mjs`.
- Testbankstap `tuning` in de suite `alles`: een gast ziet de gepimpte auto van de host met zijn onderdelen en kleur.

### Voetbal (epic klaar: issues)

Zie het issue "Voetbalcarrière: koppel voetbalsamen.js aan coopnet.js en registreerWedstrijd" (derby, sponsorpanden en uitwedstrijd als reis staan erin).

## Mechanische bewaking

| Wat | Hoe | Waar |
|---|---|---|
| Geen nieuwe `world.player` | `node scripts/player_singleton_audit.mjs` (ratel, telt ook `ctx.world.player` en destructurering) | test_all licht, CI |
| Elk systeem een Samen-regel, elke nieuwe module bij een systeem | `node scripts/coop_coverage_audit.mjs` (blokkerend) | test_all licht, releasegate static |
| Opslagsleutels per speler of als wereldstaat gemarkeerd | dezelfde audit | idem |
| Echt samen spelen | testbank-suite `alles` en de pure tegenhanger `scripts/coop/all_systems_test.mjs` | sweep, zie [COOP-SWEEP-21-11.md](COOP-SWEEP-21-11.md) |

Een nieuwe module of feature toevoegen: kies het systeem in het manifest waar hij bij hoort (of voeg een systeem toe met een Samen-regel in COOP-GAST.md of in het feature-doc), draai `node scripts/coop_coverage_audit.mjs --write` en zet `--update` pas na akkoord van de coördinator op de moduleslijst.
