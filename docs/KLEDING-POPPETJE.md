# Poppetjesmaker: alle kleding en animaties in één HTML-bestand (19-12)

Issue: #1151 (kleding met detail en volume). Wens van de eigenaar, 19-12: "een HTML-bestand waar ik alle kleding kan gebruiken om zelf een poppetje te maken, met bijna alle animaties, ook instappen en uitstappen bij een voertuig".
Pagina: [kleding-poppetje.html](kleding-poppetje.html), gegenereerd door `node scripts/kleding_poppetje.mjs` (`--check` keurt dat het bestand bij de code past). Test: `node scripts/kleding_poppetje_test.mjs`.
**Niets hiervan is in Electron of in het echte spel bekeken.** De pagina is bekeken in een gewone browser (de ingebouwde browser van de ontwikkeltool) en gemeten in node; het spel toont licht, schaduw en pasvorm iets anders. Dat staat ook bovenaan de pagina.

## 1. Gebruik

Dubbelklik op `docs/kleding-poppetje.html` in Chrome of Edge. De pagina is zelfstandig (6,6 MB): alles wat het spel nodig heeft staat erin. Alleen three.js komt van het internet (`cdn.jsdelivr.net`, dezelfde versie en bron als de andere galerijen); zonder internet zegt de pagina dat. Er gaat niets naar een server: geen spelergegevens, geen telemetrie, geen foto's.

| Tab | Wat |
|---|---|
| Basis | man of vrouw, leeftijd (Student 18-27, Volwassene 28-64, Bejaarde 65+ uit `leeftijd.js`: lengte, haar grijs of wit of kaal, bril of hoed, gebogen gang; stok en rollator ontbreken nog, het figuur kent ze niet), lichaamsvorm (gemiddeld, smal, breed, lang, kort), lengte (92 tot 108%), acht huidtinten, zeventien kapsels in elf haarkleuren, gezicht (neutraal, vrolijk, mokkend, verbaasd, verdrietig) en het zaad dat de kleur van het ondergoed kiest. Geen kinderen in de maker. |
| Kleding | alle stukken van de catalogus per slot (hoofd, bril, gezicht, hals, sieraad, pols, shirt, jas, broek of rok, schoenen, kousen, scheenbeschermers, handschoenen, tas), met naam, prijs, zeldzaamheid, afdeling en of het een beloning of een figurantenstuk is; per stuk de kleuren van het spelpalet en Goed, Aanpassen of Weg met een tekstveld. Knoppen: alles uit (basismodel), willekeurig, gewone voorbijganger. Startpunten: de 22 looks, de 12 sets van Tammo en Tessa, de uitrusting van de rollen (politie, brandweer, supporter, ...) en een willekeurige uitrusting uit elke rolpool. Bij een voetbalshirt: rugnummer en sponsorpaneel. |
| Animatie | de lijst hieronder, met zoekveld, categorieën en "willekeurig"; bij een aanval de keuze van het wapen; en "Combineren": een basis (staan, lopen, rennen, sprinten, hurken, zitten) met een bovenlijflaag (telefoon, drinken, eten, tas, last, zwaaien, praten, gebaren), zoals het spel ze mengt. |
| Voertuigen | 63 voertuigen (62 uit de winkel van het spel en het rondvluchtvliegtuig: auto's, bussen, tractor, quad, fietsen, brommers, motoren, boten, helikopter) met kleur, plek (bestuurder links, bijrijder rechts, bestuurder via de rechterdeur) en snelheid; knoppen Instappen, Uitstappen en Zitten en rijden. |
| Rekwisieten | 73 voorwerpen uit het propregister van het spel (parkbank, autostoel, kraampje, ijscokar, fietsen, kliko's, gitaar, ...) naast of voor de mens; en de zitting voor de zittende animaties: stoeltje, parkbank of autostoel. |
| Weergave | niveau van detail (L0 tot L2, met driehoekentelling), bedekte lichaamsdelen weglaten of niet (kledingverberg), die delen rood tonen onder doorzichtige kleding, draadmodel, skelet en raster. Wapperen (veerketens) en wind staan er als uitgeschakelde regels: ze zijn nog niet in het spel. |
| Opslaan | de outfit-code van het spel en een volledige code, plakken om te laden, favorieten, en "Kopieer mijn feedback". |

Onderin: afspelen of pauze, een beeld terug of verder (1/30 s), tijdschuif, snelheid 0,25x tot 2x, herhalen, spiegelen links en rechts, camera volgt. Boven in het beeld: acht kijkhoeken (voor, 3/4 rechtsvoor, rechts, 3/4 rechtsachter, achter, 3/4 linksachter, links, 3/4 linksvoor; de mens kijkt langs +x, zijn linkerkant is -z), boven en onder, "Rondje draaien" (automatisch, nogmaals klikken is pauze), "Contactblad" (de acht hoeken naast elkaar, met een PNG per hoek en per blad) en een schermafbeelding (PNG). Het contactblad gebruikt dezelfde renderer en dezelfde mesh en verplaatst alleen de camera. Voor andere pagina's: `window.__poppetje.viewCanvas(naam, breedte, hoogte)` geeft een hoek als canvas; de namen staan in `window.__poppetje.VIEW_NAMES`.

## 2. Hoe het werkt (en waarom het echt het spel is)

De pagina bevat de **spelmodules woordelijk** (`modularpeople.js`, `clothing.js`, `clothingdata.js`, `kledingvolume.js`, `animstate.js`, `models3d_people.js`, `seating3d.js`, `models3d_vehicles.js`, ... : 150 modules, met alleen de importen herschreven) en de rigs van de man en de vrouw (`game/models/mensen/*.json` en `.bin`) als data. Bij het openen maakt een klein opstartscript van elke module een blob en wijst een importmap `gde/<naam>` daarheen; daarna draait de pagina de echte spelcode in de browser. Gevolgen:

- De geometrie, de pasvorm, de kleuren, de botbinding en de skinning zijn die van het spel (het ene lijf-mesh met de kleding als lagen). De kleding beweegt dus mee op dezelfde manier als in het spel: dezelfde botten, dezelfde gewichten, dezelfde sleutelstanden en interpolatie.
- Elke animatie is een aanroep van de spelfuncties (`animateModular`, `modularUpper`, `applyAttackPose`, `animatePersonWalk` met een houdingsbron, `applyFootballPose`, `trackSeat` en `drawTransition`). Wat de ontwikkelaars van het spel veranderen, komt in de pagina na `node scripts/kleding_poppetje.mjs`.
- Kledingverberg (bedekte lichaamsdelen) en de basislaag zijn die van het spel; de maker toont precies wat je kiest en vult niets aan (de schakelaar "Precies zo" in Basis; uit: het spel vult bovenstuk, onderstuk en schoenen zelf aan).
- Voertuigen, deuren, stoelen en de instapketen worden pas geladen als je ze nodig hebt (lazy), zodat de pagina snel opent.
- **Opslag**: de spelcode raakt bij het laden `localStorage` aan (oude sleutels migreren). De opstartcode zet daar een eigen opslag voor: alleen `gde-poppetje-v1` (favorieten, feedback) gaat naar de echte opslag, al het andere blijft in het geheugen van de pagina. De saves van het spel blijven onaangeroerd (de test keurt dat).

## 3. Codes

- **Outfit-code**: `encodeOutfit` en `decodeOutfit` van `clothing.js`, zoals Samen spelen en de kast ze gebruiken (`k3...`: kleding, haar, lichaamsvorm).
- **Volledige code** (alleen voor deze pagina): `p1.<geslacht en leeftijd>.<huid>.<zaad>.<gezicht>.<lengte>.<outfit-code>`.
- Plakken in tab Opslaan leest beide. De test laat de code uit de pagina door de module van de repo lezen en omgekeerd, voor elk stuk in elke kleur, alle rolpools en alle looks.

## 4. Animaties

De lijst komt uit wat het spel écht op de modulaire mens doet, in vijf lagen: de clips van het pakket, de toestanden van `animstate.js` (de toestandsmachine met menging), de bovenlijflagen, de aanvallen met de wapens van de speler, de houdingen van voorbijgangers (`modularPoseArms`) en de voetbalstanden. De test controleert dat er geen toestand, clip, laag, houding, voetbaltoestand of wapen ontbreekt en dat er niets is verzonnen.

Tijden: een eenmalige beweging (schot, stoot, sprong, instappen) duurt zoals in het spel; de lijst zet daar een rustpunt achter. De instapketen van het spel duurt iets meer dan een seconde (lopen naar de deur, deur open, instappen, zitten, deur dicht); zet de snelheid op 0,25x om hem rustig te bekijken.

Gemaakte keuzes van de pagina (niet van het spel): de loopsnelheden waarmee een toestand getoond wordt, de snelheden bij de voetbalstanden, het stoeltje bij zittende animaties (een stoel van 46 cm), en dat de mens op één plek blijft staan (een loopband) terwijl de cyclus loopt.

<!-- begin:tabellen -->

### Animaties in de pagina

| Animatie | Id | Categorie | Bron in de code |
|---|---|---|---|
| Staan (ademen, even rondkijken) | `staan` | Lopen | modularpeople.js animateModular, toestand idle, clip Idle |
| Staan, neutraal | `staan-neutraal` | Lopen | modularpeople.js ud.qIdle = Idle_Neutral (de helft van de voorbijgangers) |
| Lopen | `lopen` | Lopen | animstate.js locomotion, clip Walk (loopruimte, 1,45 m/s) |
| Stevig doorlopen | `lopen-snel` | Lopen | animstate.js locomotion, Walk en Run gemengd (2,9 m/s) |
| Rennen | `rennen` | Lopen | animstate.js locomotion, clip Run (4,6 m/s) |
| Sprinten | `sprinten` | Lopen | animstate.js sprint, clip UAL_Sprint_Loop (vanaf 6,5 m/s) |
| Wegstappen (start) en stoppen | `starten` | Lopen | animstate.js toestanden start en stop |
| Omdraaien op de plek | `omdraaien` | Lopen | animstate.js toestand turn |
| Hurken (bukken) | `hurken` | Lopen | animstate.js crouch, clip UAL_Crouch_Idle_Loop |
| Sluipen (gehurkt lopen) | `sluipen` | Lopen | animstate.js crouch, clip UAL_Crouch_Fwd_Loop |
| Duwen (kar, kast, voertuig) | `duwen` | Lopen | animstate.js push, clip UAL_Push_Loop |
| Klimmen (ladder, muur) | `klimmen` | Lopen | animstate.js climb: het spel gebruikt hier de duwclip (UAL_Push_Loop) |
| Springen, vallen en landen | `springen` | Lopen | animstate.js jump, fall en land, clips UAL_Jump_Start, UAL_Jump_Loop, UAL_Jump_Land |
| Watertrappelen | `zwemmen-stil` | Lopen | animstate.js swim, clip UAL_Swim_Idle_Loop; swimcam.js swimMeshPose voor de hoogte op de waterlijn |
| Zwemmen (borstcrawl) | `zwemmen` | Lopen | animstate.js swim, clip UAL_Swim_Fwd_Loop; swimcam.js swimMeshPose |
| Duiken (onder water zwemmen) | `duiken` | Lopen | swimcam.js swimMeshPose (DIVE_LEAN: voorover naar de diepte) met de zwemclip |
| Joggen (clip van het pakket) | `jog-clip` | Lopen | rig-clip UAL_Jog_Fwd_Loop; gebruikt door footballpose.js (voetballers) |
| Zitten (stoel, bank, kruk, stoeprand) | `zitten` | Rust | animstate.js sit, clip UAL_Sitting_Idle_Loop (modularpeople.js modularSeatContact voor de zithoogte) |
| Zittend praten | `zitten-praten` | Rust | rig-clip UAL_Sitting_Talking_Loop (animstate.js STATE_CLIPS.sit) |
| Gaan zitten | `gaan-zitten` | Rust | animstate.js enter, clip UAL_Sitting_Enter |
| Opstaan uit de stoel | `opstaan-stoel` | Rust | animstate.js exit, clip UAL_Sitting_Exit |
| Praten met gebaren | `praten` | Rust | modularpeople.js talkGestures (qParams.talk) |
| Omvallen en blijven liggen | `omvallen` | Rust | animstate.js knockdown, clip UAL_Death01 |
| Opstaan na een val | `opstaan` | Rust | animstate.js getup (clip UAL_Sitting_Exit) |
| Telefoon vasthouden (staand) | `telefoon-staand` | Werk en handelingen | animstate.js UPPER_ACTIONS phone (modularpeople.js applyUpperLayers) |
| Lopen met de telefoon | `telefoon-lopen` | Werk en handelingen | animstate.js UPPER_ACTIONS phone op locomotion |
| Drinken | `drinken` | Werk en handelingen | animstate.js UPPER_ACTIONS drink |
| Eten | `eten` | Werk en handelingen | animstate.js UPPER_ACTIONS eat |
| Lopen met een tas in de hand | `tas-lopen` | Werk en handelingen | animstate.js UPPER_ACTIONS bag |
| Lopen met een wandelstok | `stok-lopen` | Werk en handelingen | animstate.js UPPER_ACTIONS stok (handprops.js stokAction) |
| Lopen met een rollator | `rollator-lopen` | Werk en handelingen | animstate.js UPPER_ACTIONS rollator (handprops.js) |
| Praten (bovenlijflaag) | `laag-praten` | Werk en handelingen | animstate.js UPPER_ACTIONS talk |
| Gebaren maken | `gebaren` | Werk en handelingen | animstate.js UPPER_ACTIONS gesture |
| Een last dragen (voor de borst) | `dragen-voor` | Werk en handelingen | modularpeople.js modularCarry front (bank, plant, doos) |
| Een last boven het hoofd dragen | `dragen-hoog` | Werk en handelingen | modularpeople.js modularCarry up (matras) |
| Een last laag dragen | `dragen-laag` | Werk en handelingen | modularpeople.js modularCarry low (tas, krat) |
| Lopen met een last voor de borst | `dragen-lopen` | Werk en handelingen | modularpeople.js modularCarry front op locomotion |
| Een deur of knop bedienen | `bedienen` | Werk en handelingen | animstate.js interact, clip UAL_Interact |
| Bedienen (clip, lus) | `interactie-clip` | Werk en handelingen | rig-clip UAL_Interact |
| Iets van tafel of grond pakken | `oprapen` | Werk en handelingen | animstate.js pickup, clip UAL_PickUp_Table |
| Bellen (telefoon aan het oor) | `telefoneren` | Werk en handelingen | models3d_people.js modularPoseArms, houding call |
| Op de telefoon kijken | `appen` | Werk en handelingen | models3d_people.js modularPoseArms, houding phone |
| Achter een kraam (verkoper) | `kraam` | Werk en handelingen | models3d_people.js modularPoseArms, houding vendor |
| Gitaar spelen (straatmuzikant) | `gitaar` | Werk en handelingen | models3d_people.js modularPoseArms, houding muziek |
| Aan een touw trekken | `touw` | Werk en handelingen | models3d_people.js modularPoseArms, houding haul |
| Hengelen, zittend | `hengelen-zitten` | Werk en handelingen | models3d_people.js modularPoseArms, houding fish |
| Hengelen, staand | `hengelen` | Werk en handelingen | models3d_people.js modularPoseArms, houding hengel |
| Hengel uitwerpen | `hengel-uitgooien` | Werk en handelingen | models3d_people.js modularPoseArms, houding hengel-uit |
| Hengel aanslaan | `hengel-ruk` | Werk en handelingen | models3d_people.js modularPoseArms, houding hengel-ruk |
| Vis binnenhalen | `hengel-inhalen` | Werk en handelingen | models3d_people.js modularPoseArms, houding hengel-haal |
| Een hapje eten (kroket) | `eten-hapje` | Werk en handelingen | models3d_people.js modularPoseArms, houding eten |
| Een hapje overhandigen | `overhandigen` | Werk en handelingen | models3d_people.js modularPoseArms, houding overhandigen |
| Drinken uit een beker | `drinken-beker` | Werk en handelingen | models3d_people.js modularPoseArms, houding drinken |
| Een boek lezen | `lezen` | Overig | models3d_people.js modularPoseArms, houding lezen |
| Onderhandelen met grote gebaren | `gebaren-onderhandelen` | Werk en handelingen | models3d_people.js modularPoseArms, houding gebaren |
| Een foto maken | `foto-maken` | Overig | models3d_people.js modularPoseArms, houding foto |
| Een frisbee gooien | `frisbee-gooien` | Sport | models3d_people.js modularPoseArms, houding frisbee |
| Meespringen (publiek) | `publiek-springen` | Emotes | models3d_people.js modularPoseArms, houding meespringen |
| Handen omhoog (publiek) | `publiek-handen-omhoog` | Emotes | models3d_people.js modularPoseArms, houding handenomhoog |
| Klappen (publiek) | `publiek-klappen` | Emotes | models3d_people.js modularPoseArms, houding klappen |
| Zingen met een microfoon | `zingen` | Werk en handelingen | models3d_people.js modularPoseArms, houding zingen |
| Drummen | `drummen` | Werk en handelingen | models3d_people.js modularPoseArms, houding drummen |
| Op het horloge kijken | `horloge` | Overig | models3d_people.js modularPoseArms, houding horloge |
| Achter het hoofd krabben | `krabben` | Overig | models3d_people.js modularPoseArms, houding krabben |
| Boos met de vuist (en praten) | `boos` | Emotes | models3d_people.js modularPoseArms, houding angry |
| Richten | `richten` | Gevecht | models3d_people.js modularAttack (richten: bovenlijflaag aim, clip UAL_Pistol_Idle_Loop) |
| Schieten (terugslag) | `schieten` | Gevecht | models3d_people.js modularAttack (schot: clip UAL_Pistol_Shoot) |
| Stoot (jab) | `stoot-links` | Gevecht | modularpeople.js modularAttackPose jab, clip UAL_Punch_Jab |
| Stoot (cross) | `stoot-rechts` | Gevecht | modularpeople.js modularAttackPose cross, clip UAL_Punch_Cross |
| Slaan met een slagwapen | `zwaaien-wapen` | Gevecht | models3d_people.js modularAttack (swing bat, clip UAL_Punch_Cross) |
| Neergaan (zonder bloed) | `dood` | Gevecht | rig-clip UAL_Death01 |
| Zwaaien | `zwaaien` | Emotes | animstate.js UPPER_ACTIONS wave, clip Wave op het bovenlijf |
| Zwaaien (hele clip) | `zwaaien-clip` | Emotes | rig-clip Wave (animstate.js emote) |
| Dansen | `dansen` | Emotes | rig-clip UAL_Dance_Loop (ook de jubel van voetballers) |
| Emote (toestand) | `emote-wave` | Emotes | animstate.js emote (actoranim.js: wave, cheer en clap spelen allemaal de zwaaiclip) |
| Voetbal: staan | `voetbal-idle` | Sport | footballpose.js toestand idle (footballpose3d.js applyBones en applyBody) |
| Voetbal: joggen | `voetbal-jog` | Sport | footballpose.js toestand jog (footballpose3d.js applyBones en applyBody) |
| Voetbal: sprinten | `voetbal-sprint` | Sport | footballpose.js toestand sprint (footballpose3d.js applyBones en applyBody) |
| Voetbal: dribbelen | `voetbal-dribble` | Sport | footballpose.js toestand dribble (footballpose3d.js applyBones en applyBody) |
| Voetbal: passen | `voetbal-pass` | Sport | footballpose.js toestand pass (footballpose3d.js applyBones en applyBody) |
| Voetbal: schieten | `voetbal-shoot` | Sport | footballpose.js toestand shoot (footballpose3d.js applyBones en applyBody) |
| Voetbal: koppen | `voetbal-header` | Sport | footballpose.js toestand header (footballpose3d.js applyBones en applyBody) |
| Voetbal: tackelen | `voetbal-tackle` | Sport | footballpose.js toestand tackle (footballpose3d.js applyBones en applyBody) |
| Voetbal: glijdende tackle | `voetbal-slide` | Sport | footballpose.js toestand slide (footballpose3d.js applyBones en applyBody) |
| Voetbal: vallen | `voetbal-fall` | Sport | footballpose.js toestand fall (footballpose3d.js applyBones en applyBody) |
| Keeper: gereed | `voetbal-keeper_ready` | Sport | footballpose.js toestand keeper_ready (footballpose3d.js applyBones en applyBody) |
| Keeper: duik | `voetbal-keeper_dive` | Sport | footballpose.js toestand keeper_dive (footballpose3d.js applyBones en applyBody) |
| Voetbal: jubelen met de ploeg | `voetbal-celebrate` | Sport | footballpose.js toestand celebrate (footballpose3d.js applyBones en applyBody) |
| Voetbal: jubelen na een doelpunt | `voetbal-celebrate_scorer` | Sport | footballpose.js toestand celebrate_scorer (footballpose3d.js applyBones en applyBody) |
| Voetbal: omhelzen | `voetbal-embrace` | Sport | footballpose.js toestand embrace (footballpose3d.js applyBones en applyBody) |
| Voetbal: teleurgesteld | `voetbal-disappointed` | Sport | footballpose.js toestand disappointed (footballpose3d.js applyBones en applyBody) |
| Padel: slag (de stootclip) | `padel-slag` | Sport | padel.js modularAttackPose cross (er is geen eigen padelclip) |
| Autorijden (clip, zonder voertuig) | `autorijden` | Rijden | animstate.js drive, clip UAL_Driving_Loop |
| Netjes lopen (clip in het pakket, nog niet in het spel) | `pakket-netjes-lopen` | Overig | rig-clip UAL_Walk_Formal_Loop: geen enkele spelcode gebruikt hem |
| Staand praten (clip in het pakket, nog niet in het spel) | `pakket-praten-staand` | Overig | rig-clip UAL_Idle_Talking_Loop: geen enkele spelcode gebruikt hem |
| Geraakt op de borst (clip in het pakket, nog niet in het spel) | `pakket-raak-borst` | Overig | rig-clip UAL_Hit_Chest: geen enkele spelcode gebruikt hem |
| Geraakt op het hoofd (clip in het pakket, nog niet in het spel) | `pakket-raak-hoofd` | Overig | rig-clip UAL_Hit_Head: geen enkele spelcode gebruikt hem |
| Instappen in het gekozen voertuig | `voertuig-in` | Instappen en uitstappen | seating3d.js trackSeat en drawTransition, vehicledoors3d.js syncVehicleDoors, instapketen.js |
| Uitstappen uit het gekozen voertuig | `voertuig-uit` | Instappen en uitstappen | idem, kind exit |
| Zitten en rijden in het gekozen voertuig | `voertuig-zit` | Rijden | seating3d.js placeSeated, modularpeople.js seatModular |

### Wat het spel kent en of de pagina het toont

| Bron in het spel | In de pagina | Animatie |
|---|---|---|
| rig-clip `Idle` | ja | `staan` |
| rig-clip `Idle_Neutral` | ja | `staan-neutraal` |
| rig-clip `Walk` | ja | `lopen` |
| rig-clip `Run` | ja | `lopen-snel` |
| rig-clip `Wave` | ja | `zwaaien` |
| rig-clip `Interact` | ja | `bedienen` |
| rig-clip `UAL_Idle_Talking_Loop` | ja (het spel gebruikt hem niet) | `pakket-praten-staand` |
| rig-clip `UAL_Sprint_Loop` | ja | `sprinten` |
| rig-clip `UAL_Jog_Fwd_Loop` | ja | `jog-clip` |
| rig-clip `UAL_Walk_Formal_Loop` | ja (het spel gebruikt hem niet) | `pakket-netjes-lopen` |
| rig-clip `UAL_Crouch_Idle_Loop` | ja | `hurken` |
| rig-clip `UAL_Crouch_Fwd_Loop` | ja | `sluipen` |
| rig-clip `UAL_Jump_Start` | ja | `springen` |
| rig-clip `UAL_Jump_Loop` | ja | `springen` |
| rig-clip `UAL_Jump_Land` | ja | `springen` |
| rig-clip `UAL_Sitting_Enter` | ja | `gaan-zitten` |
| rig-clip `UAL_Sitting_Idle_Loop` | ja | `zitten` |
| rig-clip `UAL_Sitting_Talking_Loop` | ja | `zitten-praten` |
| rig-clip `UAL_Sitting_Exit` | ja | `opstaan-stoel` |
| rig-clip `UAL_Driving_Loop` | ja | `autorijden` |
| rig-clip `UAL_Swim_Fwd_Loop` | ja | `zwemmen` |
| rig-clip `UAL_Swim_Idle_Loop` | ja | `zwemmen-stil` |
| rig-clip `UAL_PickUp_Table` | ja | `oprapen` |
| rig-clip `UAL_Push_Loop` | ja | `duwen` |
| rig-clip `UAL_Hit_Chest` | ja (het spel gebruikt hem niet) | `pakket-raak-borst` |
| rig-clip `UAL_Hit_Head` | ja (het spel gebruikt hem niet) | `pakket-raak-hoofd` |
| rig-clip `UAL_Death01` | ja | `omvallen` |
| rig-clip `UAL_Dance_Loop` | ja | `dansen` |
| rig-clip `UAL_Interact` | ja | `bedienen` |
| rig-clip `UAL_Punch_Jab` | ja | `stoot-links` |
| rig-clip `UAL_Punch_Cross` | ja | `stoot-rechts` |
| rig-clip `UAL_Pistol_Idle_Loop` | ja | `richten` |
| rig-clip `UAL_Pistol_Shoot` | ja | `schieten` |
| toestand `idle` (animstate.js) | ja | `staan` |
| toestand `locomotion` (animstate.js) | ja | `lopen` |
| toestand `sprint` (animstate.js) | ja | `sprinten` |
| toestand `start` (animstate.js) | ja | `starten` |
| toestand `stop` (animstate.js) | ja | `starten` |
| toestand `turn` (animstate.js) | ja | `omdraaien` |
| toestand `jump` (animstate.js) | ja | `springen` |
| toestand `fall` (animstate.js) | ja | `springen` |
| toestand `land` (animstate.js) | ja | `springen` |
| toestand `swim` (animstate.js) | ja | `zwemmen` |
| toestand `climb` (animstate.js) | ja | `klimmen` |
| toestand `sit` (animstate.js) | ja | `zitten` |
| toestand `drive` (animstate.js) | ja | `voertuig-zit` |
| toestand `ride` (animstate.js) | ja | `voertuig-zit` |
| toestand `enter` (animstate.js) | ja | `voertuig-in` |
| toestand `exit` (animstate.js) | ja | `voertuig-uit` |
| toestand `knockdown` (animstate.js) | ja | `omvallen` |
| toestand `getup` (animstate.js) | ja | `opstaan` |
| toestand `emote` (animstate.js) | ja | `emote-wave` |
| toestand `cutscene` (animstate.js) | nee (regie van een filmpje) |  |
| toestand `crouch` (animstate.js) | ja | `hurken` |
| toestand `interact` (animstate.js) | ja | `bedienen` |
| toestand `pickup` (animstate.js) | ja | `oprapen` |
| toestand `push` (animstate.js) | ja | `duwen` |
| bovenlijflaag `carry` | ja | `dragen-voor` |
| bovenlijflaag `phone` | ja | `telefoon-staand` |
| bovenlijflaag `talk` | ja | `laag-praten` |
| bovenlijflaag `gesture` | ja | `gebaren` |
| bovenlijflaag `wave` | ja | `zwaaien` |
| bovenlijflaag `drink` | ja | `drinken` |
| bovenlijflaag `eat` | ja | `eten` |
| bovenlijflaag `aim` | ja | `richten` |
| bovenlijflaag `bag` | ja | `tas-lopen` |
| bovenlijflaag `stok` | ja | `stok-lopen` |
| bovenlijflaag `rollator` | ja | `rollator-lopen` |
| voetbaltoestand `idle` (footballpose.js) | ja | `voetbal-idle` |
| voetbaltoestand `jog` (footballpose.js) | ja | `voetbal-jog` |
| voetbaltoestand `sprint` (footballpose.js) | ja | `voetbal-sprint` |
| voetbaltoestand `dribble` (footballpose.js) | ja | `voetbal-dribble` |
| voetbaltoestand `pass` (footballpose.js) | ja | `voetbal-pass` |
| voetbaltoestand `shoot` (footballpose.js) | ja | `voetbal-shoot` |
| voetbaltoestand `header` (footballpose.js) | ja | `voetbal-header` |
| voetbaltoestand `tackle` (footballpose.js) | ja | `voetbal-tackle` |
| voetbaltoestand `slide` (footballpose.js) | ja | `voetbal-slide` |
| voetbaltoestand `fall` (footballpose.js) | ja | `voetbal-fall` |
| voetbaltoestand `keeper_ready` (footballpose.js) | ja | `voetbal-keeper_ready` |
| voetbaltoestand `keeper_dive` (footballpose.js) | ja | `voetbal-keeper_dive` |
| voetbaltoestand `celebrate` (footballpose.js) | ja | `voetbal-celebrate` |
| voetbaltoestand `celebrate_scorer` (footballpose.js) | ja | `voetbal-celebrate_scorer` |
| voetbaltoestand `embrace` (footballpose.js) | ja | `voetbal-embrace` |
| voetbaltoestand `disappointed` (footballpose.js) | ja | `voetbal-disappointed` |
| houding `call` (models3d_people.js modularPoseArms) | ja | `telefoneren` |
| houding `phone` (models3d_people.js modularPoseArms) | ja | `appen` |
| houding `vendor` (models3d_people.js modularPoseArms) | ja | `kraam` |
| houding `muziek` (models3d_people.js modularPoseArms) | ja | `gitaar` |
| houding `haul` (models3d_people.js modularPoseArms) | ja | `touw` |
| houding `fish` (models3d_people.js modularPoseArms) | ja | `hengelen-zitten` |
| houding `hengel` (models3d_people.js modularPoseArms) | ja | `hengelen` |
| houding `hengel-uit` (models3d_people.js modularPoseArms) | ja | `hengel-uitgooien` |
| houding `hengel-ruk` (models3d_people.js modularPoseArms) | ja | `hengel-ruk` |
| houding `hengel-haal` (models3d_people.js modularPoseArms) | ja | `hengel-inhalen` |
| houding `eten` (models3d_people.js modularPoseArms) | ja | `eten-hapje` |
| houding `overhandigen` (models3d_people.js modularPoseArms) | ja | `overhandigen` |
| houding `drinken` (models3d_people.js modularPoseArms) | ja | `drinken-beker` |
| houding `lezen` (models3d_people.js modularPoseArms) | ja | `lezen` |
| houding `gebaren` (models3d_people.js modularPoseArms) | ja | `gebaren-onderhandelen` |
| houding `foto` (models3d_people.js modularPoseArms) | ja | `foto-maken` |
| houding `frisbee` (models3d_people.js modularPoseArms) | ja | `frisbee-gooien` |
| houding `meespringen` (models3d_people.js modularPoseArms) | ja | `publiek-springen` |
| houding `handenomhoog` (models3d_people.js modularPoseArms) | ja | `publiek-handen-omhoog` |
| houding `klappen` (models3d_people.js modularPoseArms) | ja | `publiek-klappen` |
| houding `zingen` (models3d_people.js modularPoseArms) | ja | `zingen` |
| houding `drummen` (models3d_people.js modularPoseArms) | ja | `drummen` |
| houding `horloge` (models3d_people.js modularPoseArms) | ja | `horloge` |
| houding `krabben` (models3d_people.js modularPoseArms) | ja | `krabben` |
| houding `angry` (models3d_people.js modularPoseArms) | ja | `boos` |

<!-- end:tabellen -->

### Wat het spel niet kent (en de pagina dus niet toont)

Deze dingen stonden in de wens maar zijn er in het spel niet als animatie van de modulaire mens; de pagina toont ze niet en noemt ze eerlijk onder "Nog geen animatie in het spel":

- bidden en knielen (het spel knielt met de hurkhouding, zie `interioractivity.js`), kruipen en onder iets doorkruipen, dekking zoeken, handen omhoog en handboeien, reanimeren en eerste hulp;
- schilderen, fotograferen en andere instrumenten dan de gitaar; een hond uitlaten (de riem hangt aan het oude model);
- boeren (zaaien, maaien, ploegen, melken: de bijbaan werkt met rekwisieten en een basishouding), koken, afrekenen aan de kassa, achter de balie werken, schoonmaken (winkeliers, bakkers en baliemedewerkers gebruiken de kraamhouding);
- tennis, golf, hardlopen en skaten als eigen slagen of eigen animatie (padel gebruikt de stootclip en staat erbij);
- slapen in een bed; boos, bang, rouwen en juichen als eigen emotie (een emote speelt altijd de zwaaiclip; de cutscene-animaties wijzen, schouders ophalen, knikken en klappen bestaan alleen op het oude model).

Vier clips zitten wel in het pakket maar gebruikt de spelcode nergens: `UAL_Walk_Formal_Loop`, `UAL_Idle_Talking_Loop`, `UAL_Hit_Chest` en `UAL_Hit_Head`. Ze staan apart in categorie Overig, gemerkt als "nog niet in het spel".

## 5. Voertuigen

De lijst is `VEHICLE_STOCK` uit `shopdata.js` (62 voertuigen met hun echte modellen en namen) plus het rondvluchtvliegtuig van `planeflight.js` (de maten staan in de pagina en de test houdt ze gelijk). Het voertuig is gebouwd met `buildVehicleMesh`; de keten is de echte `trackSeat` en `drawTransition` met `syncVehicleDoors` voor de deuren (de deuren gaan open en dicht zoals in het spel). Plekken: de bestuurder stapt links in, de bijrijder (metgezel) rechts, en een bestuurder die via de rechterdeur instapt schuift door (zoals in het spel). Een fiets, brommer, motor, quad, boot of helikopter heeft geen portier: daar stapt de speler op of over de rand. Achterin en meerdere passagiers hebben in het spel geen eigen keten (het spel zet ze direct op hun stoel); dat toont de pagina niet.

## 6. Eerlijk: wat niet kan en wat niet is gezien

- **Niet gezien in het spel of Electron.** De pagina is alleen in een browser bekeken; een snelle blik op de belangrijkste tabs en animaties, niet elk stuk in elke kleur.
- Licht en schaduw wijken af van het spel (eenvoudige verlichting, geen schaduwen, geen wereldpalet).
- Rekwisieten staan los van de animaties: de mens pakt ze niet vast (de poses met een voorwerp, zoals de gitaar, de hengel en de telefoon, brengen hun eigen voorwerp mee).
- Veerketens (wapperende kleding en haar, wind 0 tot 3) bestaan nog niet in het spel; de regels staan uitgeschakeld in Weergave en worden een schakelaar zodra de spelcode ze heeft. Het niveau van detail volgt de niveaus die `modularLodLevels` kent (nu drie).
- De kleinste en grootste maten (lang en breed) zijn bekeken op een paar stukken; de kleding is niet voor elke combinatie van lichaamsvorm, stuk en animatie op doorsteken gekeurd (de test meet het rekken van de stof, niet elk doorsteekpunt). De doorsteekmeting van de kleding zelf staat in `kleding_volume_test` en `kleding_clipping_test`.
- Het gezicht (mond, ogen) beweegt zoals in het spel bij de animatie; er is geen stem.

## 7. Tests en onderhoud

- `node scripts/kleding_poppetje.mjs` schrijft de pagina; `--check` keurt dat ze bij de code past; `--docs` toont de tabellen hierboven en `--write-docs` zet ze in dit document.
- `node scripts/kleding_poppetje_test.mjs` (ca. 25 s, zonder GPU en netwerk): pagina deterministisch en actueel, kleiner dan 20 MB, geen netwerk behalve de three.js-CDN, geen spelsleutels in localStorage, alle 117 stukken en 678 stuk-kleurcombinaties, outfit-code in beide richtingen, animatielijst gelijk aan de spelmodules, elke animatie eindig en zonder scheuren (grootste rek van de kleding 1,8 keer), terugspoelen deterministisch, 63 voertuigen met elk drie ketens zonder NaN, geen echte merken of clubs.
- Samen spelen: dit is geen spelfunctie. De pagina doet niets op het net; de outfit-code is dezelfde als die Samen spelen gebruikt.
