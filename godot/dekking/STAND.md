# Stand van de dekking

Gemaakt uit het register: 3877 regels over 2673 modules (deel-1 t/m deel-5) en overig.tsv. "Staat in de code" is niet hetzelfde als "in beeld gezien". Bewijs op een niet-gemergde tak telt mee als de regel die tak noemt. Tellingen en lijsten zijn na samenvoegronde 12 opnieuw uit het register gemaakt.

| Status | Regels | Aandeel | waarvan modules | waarvan overig |
| --- | --- | --- | --- | --- |
| csharp | 3178 | 82,0% | 2071 | 1107 |
| godot | 134 | 3,5% | 123 | 11 |
| niet-overgenomen | 195 | 5,0% | 156 | 39 |
| ontbreekt | 370 | 9,5% | 366 | 4 |
| totaal | 3877 | 100% | 2716 | 1161 |

Vragen over "niet-overgenomen": zie [VRAGEN.md](VRAGEN.md).

## Wat ontbreekt, per gebied

Omvang: S klein, M middel, L groot, ? niet ingeschat. De indeling in gebieden is automatisch (trefwoorden) en dus een benadering. Aantallen zijn registerregels; regels met dezelfde tekst staan op één lijn.

| Gebied | S | M | L | ? | Totaal |
| --- | --- | --- | --- | --- | --- |
| Activiteiten, sport en bijbanen | 57 | 8 | 0 | 1 | 66 |
| Wereld, gebouwen en sfeer | 57 | 5 | 1 | 0 | 63 |
| Voertuigen, verkeer en vervoer | 51 | 7 | 0 | 0 | 58 |
| Samen spelen en server | 25 | 10 | 4 | 0 | 39 |
| Verhaal, missies en films | 27 | 9 | 0 | 0 | 36 |
| Economie, bedrijven en bezit | 29 | 1 | 0 | 0 | 30 |
| Kaart, navigatie en ontdekken | 24 | 2 | 0 | 0 | 26 |
| HUD, menu's, instellingen en bediening | 18 | 2 | 0 | 0 | 20 |
| Geluid, muziek en stemmen | 10 | 1 | 0 | 0 | 11 |
| Personen en dieren | 5 | 0 | 0 | 0 | 5 |
| Politie, gevecht en letsel | 4 | 1 | 0 | 0 | 5 |
| Opslag en saves | 3 | 0 | 0 | 1 | 4 |
| Voortgang, album en prestaties | 4 | 0 | 0 | 0 | 4 |
| Android, aanraken en platform | 3 | 0 | 0 | 0 | 3 |
| totaal | 317 | 46 | 5 | 2 | 370 |

## Activiteiten, sport en bijbanen (66)

- [M] Zichtbare AI-werkers op percelen (regels) (farmworkers.js): Alleen vaste boeren van het platteland, niet jouw personeel
- [M] Zichtbare AI-werkers op percelen (beeld) (farmworkers3d.js): Ontbreekt
- [M] Voetbalhoudingen (schot, tackle, juichen) (footballpose.js): Geen eigen voetbalposes in het stadion
- [M] Voetbalhouding op het figuur (footballpose3d.js): Ontbreekt
- [M] Goederen tussen loopbanen en spelers (freightchain.js): Alleen handel in oogst en snacks (TradeSystem); geen vrachtketen met schip of truck
- [M] Vrachtketen in het spel (freightlive.js): Zie freightchain
- [M] Groeistand tijdens het spel (homegrowthlive.js): Ontbreekt
- [M] Vrij gooien van carbidbus, waterpistool en vuurpijlen (throwables.js): Alleen als minigame en wapen-catalogus, niet als los te gooien dingen
- [S] Figuren op een boot verbergen als de boot zinkt (decorrules.js): Geen regel die opvarenden bij zinken verbergt
- [S] Bijbaandoel met plaatsnaam (doelplek.js): Bijbaandoelen tonen geen plaatsnaam
- [S] HUD-strook tijdens machinewerk (farmhud.js): Klus, snelheidsband, diesel en lading niet als eigen strook
- [S] Keuren van een vrije akkerplek voor bietenwerk (fieldsite.js): Geen keuring op water, weg en gebouw aangetroffen
- [S] 3D-modellen van de vissen uit het visboek (fishmodels.js): Alleen algemene vis in FaunaMeshes
- [S] Vliegers raken alleen objecten op hun hoogte (flightrules.js): Niet aangetroffen
- [S] Voetbal met patroon en rollen (footballball3d.js): Eenvoudige bal zonder patroon en spoor
- [S] Doelpuntenmakers en banner Doelpunt! (footballhud.js): Alleen commentaar en scorebord; geen lijst met minuten en banner aangetroffen
- [S] Clubtenue aan en uit rond een wedstrijd (footballkitlive.js): Ontbreekt
- [S] Aanwijzingen op het veld en muur bij vrije trap (footballmarks3d.js): Ontbreekt
- [S] Telefoontjes en appjes in vrij spel, niet tijdens actie (freeplayphone.js): Geen wachtrij met rustregels
- [S] Wolfie en Sir: etiquette op de golfbaan (golfetiquette.js): Ontbreekt
- [S] Publiek reageert op de medaille (kermis_uitslag.js): Publiek staat er (Crowds), reactie op de uitslag niet aangetroffen
- [S] Kielzog als golfveld dat het water optilt (kielzogveld.js): Alleen shaderstrepen bij de vier naaste boten
- [S] Kunstwerken plaatsen en draaien (kunstplan.js): godot/tools/Gde.Baker/hero_export.mjs zet kunst op de echte plek, zonder het van de weg schuiven en naar de weg draaien van kunstplan.js (omvang S)
- [S] Uitleg wat een medaille oplevert (medalrules.js): drempels in godot/data-src/activities/activities.json; uitlegteksten ontbreken (omvang S)
- [S] Scherm nieuw spel (newgamesetupui.js): godot/src/Gde.Game/Ui/NewGameScreen.cs: deel van uiterlijk; kledingkeuze, 3D-voorbeeld en losse moeilijkheid ontbreken (omvang S)
- [S] Ramen en licht per uur en soort pand, maanfase (nightrules.js): godot/src/Gde.Game/Atmosphere/atmosphere.gdshaderinc met vaste kans; uurcurven per soort pand ontbreken (omvang S)
- [S] Teksten dorpen, wereldeindes en quiz (ommelandlines.js): VoiceTriggers meldt geen wereldeindes; een deel van de teksten ontbreekt (omvang S)
- [S] Voorrang tussen kaarten en panelen (overlayrules.js): godot/src/Gde.Game/Progress/Notices.cs; rangorde niet 1-op-1 (omvang S)
- [S] Pannenkoekenspel (pannenkoek.js): godot/src/Gde.Simulation/Activities/Rules/PancakeRun.cs; bediening, scene en teksten beperkt, geen boot (omvang S)
- [S] Pijl, status en roepen van medespeler (partnerhud.js): pijl en naam; status en roepen ontbreken (omvang S)
- [S] Penaltyspel met teksten (penalty.js): godot/src/Gde.Simulation/Activities/Rules/PenaltyRun.cs; teksten ontbreken (omvang S)
- [S] Foodtruck-spel (pg_foodtruck.js): godot/src/Gde.Simulation/Activities/Rules/FjordRun.cs; het grootste deel van het verhaal en de teksten ontbreekt (omvang S)
- [S] Skutsjesprint met brug (pg_skutsje.js): regatta met boeien in plaats van sprint (omvang S)
- [S] Brugstrook in de sprint (pg_skutsje_brug.js): ontbreekt (omvang S)
- [S] Puntentelling met combo's en omverrijden van rekwisieten (stuntavond.js, stuntscore.js): Alleen punten uit schade en snelheid, geen stuntrekwisieten
- [S] Scorepaneel en uitleg van de stuntavond (stunthud.js): Geen eigen stuntpaneel, alleen de doelbalk
- [S] Volgcamera voor wie zwemt (swimcam.js): Geen aparte zwemcamera gevonden
- [S] Zwemmers langs de gracht op warme dagen (swimmers3d.js): Geen zwemmende mensen gevonden
- [S] Voorbijgangers gaan op terrasstoelen zitten (terraceseats.js): Geen terrasstoelen als zitplek voor NPC's
- [S] Getunede auto vereist voor races, meer fooi (tuningpurpose.js): Alleen de eis in de raceladder, geen fooi- of respectbonus
- [S] Clubbezit als tak van Bezit met opbrengst (voetbalbezit.js, voetbalclub_bezit.js): Eigendom van club niet gekoppeld aan bedrijven
- [S] Bod van hogere club als scène met keuze (voetbalbod.js): Alleen een aanbod in het menu
- [S] Alle clubvoorstellen met accepteren en overdracht (voetbalclubnet.js): Alleen ruil van spelers gevonden
- [S] Kaarten, strafschoppen en blessures (voetbalextrarules.js): Wissels zijn er, optioneel buitenspel niet
- [S] Wissels en optioneel buitenspel (voetbalextrarules.js): Wissels zijn er, optioneel buitenspel niet
- [S] Publiek en trainende ploegen bij dorpsparken (voetbalfiguren.js, voetbalpubliek.js): Geen dorpsparken met mensen
- [S] Tv-presentatie met opstellingen en veldradar (voetbalpresentatie.js, voetbaltvlayer.js): Alleen commentaarregels en scorebord
- [S] Rest van het seizoen uitrekenen (voetbalseizoensim.js): Niet gevonden
- [S] Sponsorpanden in de wereld (voetbalsponsors.js): Niet gevonden
- [S] 3D-props van de training op het veld (voetbaltraining3d.js): Alleen 2D-tekening
- [S] Spelgevoel van de eigen speler (sprint, schot) (voetbalvingers.js): Niet aangetoond, alleen vaste factoren
- [S] Clubwapen (voetbalwapen.js): Geen wapenschild gevonden
- [S] Automatische werksnelheid op het veld (werkcruise.js): Alleen handmatig vasthouden
- [S] Gidslijn voor de rij (werkgids.js, werkgids3d.js): Niet gevonden
- [S] Stof, kluiten en meeuwen bij veldwerk (werkstof.js): Niet gevonden
- [S] Werktuigen achter de machine in 3D (werktuigen3d.js): Niet gevonden
- [S] Windpijl op de minikaart bij zeilen (windmini.js): Niet gevonden
- [S] Zeilen op de wind in de open wereld (zeilvaren.js): Alleen in de regatta
- [S] Vlagen op het water en straf voor te vroeg starten (zeilwedstrijd.js): Niet gevonden
- [S] Zwembad als plek in de wereld (zwembad.js): Niet aangetoond, alleen startplek
- [?] sportplekken (sportplekken.json): Geen lezer van dit bestand gevonden in godot/.

## Wereld, gebouwen en sfeer (63)

- [L] Bouwstap zonder game/js (tools): Eigenaar 28-12 (vraag 11): de baker en de andere bouwers mogen niet op game/js blijven draaien; omzetten naar C# of vaste databestanden.
- [M] Gedeeld goederen- en leveringenmodel tussen loopbanen (deliveries.js): Geen gedeelde goederenlijst met journaal; DeliveryRun is alleen maaltijden
- [M] Klok bij groepen met verschillende plannen (groupclock.js): Alleen stemming over tijd overslaan; missieklok per groep niet
- [M] Landbouwmachines huren en kopen (machines.js): godot/data-src/economy/farm.json heeft 5 van 11 machines; diesel en slijtage ontbreken (omvang M)
- [M] Scene op de begraafplaats met camera's (oudwoudescene.js): cutscene h16-oudwoude speelt zonder decor bij de flat (omvang M)
- [M] Beeldronde langs de vervallen vangnetten en visuele correcties (VRAGEN.md): Eigenaar 28-12 (vraag 9): vervallen mag, met een beeldronde; wat fout oogt wordt een bug.
- [S] Decorstukken tegen de dichtstbijzijnde gevel zetten (facadesnap.js): Niet aangetroffen in Dressing of DecorView
- [S] Bekende fouten in gewoon Nederlands met advies (foutvertaling.js): Ontbreekt
- [S] Tijdsbudget per deelsysteem (framebudget.js): Alleen TileStreamer heeft een budget
- [S] Een fout in een systeem legt de rest niet stil (framesafe.js): Simulation.Tick vangt geen fouten per systeem
- [S] Voetcontacten, leunen in bochten en blik (gait.js): CharacterRenderer mengt clips; bochtlean en kijken niet aangetroffen
- [S] Pijl naar de garagedeur (garageguide.js): Niet aangetroffen
- [S] Golven op zee en wiebelen van kleine boten (golven.js): Watershader heeft lichte deining; wind- en kielzogwiebel niet
- [S] Technische info over GPU kopieren (gpudiag.js): Alleen benchmarkmetingen; geen kopieerbaar blok
- [S] Slotje wijst naar dichtstbijzijnde grote garage (grotegarage.js): Niet aangetroffen
- [S] Gezien-meter van bewakers (heistzicht.js): Niet aangetroffen dat de meter geleidelijk vult; direct terugsturen
- [S] Ringteller en landingshulp heli (heligrade.js): Alleen lesringen en instrumenten; landingshulp voor de helimissie niet
- [S] Hengel, lijn en dobber in beeld (hengelanim.js): Alleen 2D-paneel en geluid
- [S] Houding van de hengel per fase (hengelpose.js): Ontbreekt
- [S] Beheerlijst percelen met sorteren en filteren (holdingsmodel.js): FarmPages en ForSalePages tonen lijsten zonder sorteren en filteren op aandacht
- [S] Wachtgebaren (horloge, koffie, lezen) (idleclips.js): Alleen wisselende idle-clip
- [S] Klanten in eigen zaak volgens omzet (interiorcustomers.js): Niet aangetroffen
- [S] CC0-meubeldata van Quaternius (interiorprops_data.js): InteriorFurnishing bouwt eigen vormen per soort; de modeldata wordt niet gebruikt (niet in beeld vergeleken)
- [S] Alleen zichtbaar wat door het raam te zien is (interiorsight.js): Niet aangetroffen; ramen tonen schijnkamers
- [S] Stofwolk en sterretjes bij niet-dodelijke val (knockfx3d.js): Ragdoll is er, sterren niet
- [S] Schuine strooklijnen bij strookwissel (lanetaper.js): geen taper in Gde.Baker of Gde.World (omvang S)
- [S] Bezig met-woord in de openbare lijst (lijstbezig.js): godot/src/Gde.Net/Online/PublicList.cs kent het woord en de instelling niet (omvang S)
- [S] Patroon van verlichte ramen (litpanes.js): godot/src/Gde.Game/building.gdshader licht ramen met een eenvoudiger patroon (omvang S)
- [S] Meeuwen boven de ploeg (meeuwzwerm.js): alleen watermeeuwen (BirdView) (omvang S)
- [S] Tekenen van die zwerm (meeuwzwerm3d.js): ontbreekt (omvang S)
- [S] Historische figuranten en brandende lantaarns (monumentdecor3d.js): godot/tools/Gde.Baker/SceneryMeshes.cs heeft het vaste decor; figuranten en vlammen niet gevonden (omvang S)
- [S] Zalen, deuren en vitrine voor de roof (museumplan.js): godot/src/Gde.Simulation/Story/HeistPlan.cs gebruikt alleen het roofplan; kamerteksten ontbreken (omvang S)
- [S] Echte openingstijden per pand (openingreal.js): godot/src/Gde.Simulation/CityLife/OpeningHours.cs gebruikt algemene tijden (omvang S)
- [S] Begraafplaats Oudwoude (oudwoude.js): geen begraafplaatsdecor (omvang S)
- [S] Wachtronde met bonus (overlastronde.js): godot/src/Gde.Game/Phone/PhoneServices.cs WatchRound; bonus, 12 meldingen en boekje-artikelen ontbreken (omvang S)
- [S] Wachtronde in de wereld (overlastrondelive.js): PhoneDesk; alleen melding plek n (omvang S)
- [S] Bermstroken en gewasvormen (parcelambience3d.js): deels (omvang S)
- [S] Regels voor eigen percelen en randen (parcelambiencelive.js): niet bevestigd (omvang S)
- [S] Voorbijgangers overeind helpen (passanthulp.js): godot/src/Gde.Simulation/Pedestrians/PedestrianSystem.cs; omverduwen, dagplafond en bedanktekst beperkt (omvang S)
- [S] Hulp in de wereld (passanthulplive.js): zelfde beperkingen als passanthulp (omvang S)
- [S] Gevoel van gas, rem en stuur (pedalfeel.js): analoge curven niet gevonden (omvang S)
- [S] In- en uitfaden (pedfade.js): niet gevonden (omvang S)
- [S] Reactie op claxon (pedhorn.js): opzij en mopperen; kegel en eigen regels beperkt (omvang S)
- [S] Leeftijd per plek en weekdag (pedleeftijd.js): PickAge alleen op uur (omvang S)
- [S] Kleur- en huidpaletten (pedlooks.js): niet 1-op-1 (omvang S)
- [S] Stappenstrook penalty (penaltystatus.js): alleen ActivityPanel (omvang S)
- [S] Percelen en erven (percelen.js): godot/src/Gde.Simulation/Economy/PropertySystem.cs; machinecatalogus, bodemnamen en opslagregels deels (omvang S)
- [S] Perrons beloopbaar op hoogte (perrons.js): godot/src/Gde.Game/Transit/TransitScene.cs Platforms is alleen beeld (omvang S)
- [S] Fierljeppen (pg_fierljep.js): FierljepRun; schansen en teksten beperkt (omvang S)
- [S] Stappenstrook fierljeppen (pg_fierljep_stappen.js): ontbreekt (omvang S)
- [S] Deelnemerswagens stilhouden tijdens aftellen (startlock.js): Aftellen bestaat, geen blokkade van de wagens van de deelnemers gevonden
- [S] Stationsomroep (stationlife.js): Geen omroep bij station gevonden
- [S] Perronvloer met materiaal (stationperronmateriaal.js): Alleen effen perron in TransitScene, geen perrontextuur
- [S] Onbekende streken niet tonen in Te doen en zoeker (todofilter.js): Geen filter op bekende streken gevonden
- [S] Extra detail van de dichtstbijzijnde panden (top5000near.js): Alles is gebakken op één niveau, geen nabije detaillaag
- [S] Schotel en straal boven Zernike (ufo3d.js): Alleen vindplek en radiozender, geen 3D-schotel
- [S] Korte onthullingsscène bij uitjes (uitjescene.js): Geen onthulling gevonden
- [S] Alle vignet-props in beeld (vignetprops3d.js, vignetten3d.js): Props (kleed, barbecue, rolkoffer) niet aangetoond in de view
- [S] Uitleg bij wachtstappen met overslaan tot donker (waitstep.js): Niet gevonden
- [S] Gebouwen die in het water staan uitsnijden (water3d.js): Geen masker voor gebouwvoeten
- [S] Overige wereldgebeurtenissen van worldevents.js (worldevents.js): Alleen agenda, straatscènes en incidenten aangetoond
- [S] Zweven vanaf een hoge plek met zweefdoek (zweefstand.js): Alleen het zweefvliegtuig

## Voertuigen, verkeer en vervoer (58)

- [M] Vrij duiken in elk water (zakken en stijgen) (dive.js): Duiken bestaat alleen als activiteit op vaste duikplekken (ExternalRuns)
- [M] Parkeergarages met plattegrond (garageplan.js): Alleen kaartmarkering en betaald parkeren; geen begaanbare garage
- [M] Verkeer en voetgangers reageren op richtingaanwijzer (lichtreactie.js): alleen knippergeluid (omvang M)
- [M] Bewegende liftdeuren en display (liftportaal3d.js): niet gevonden in Gde.Game/Interiors (omvang M)
- [M] Machines uitlenen en meerijden (machineshare.js): ontbreekt (omvang M)
- [M] Reisscene als je meerijdt (meerijden.js): godot/src/Gde.Game/Transit/RideCard.cs toont alleen een lijnplaatje (omvang M)
- [M] Stortbuiverzekering en plaagbestrijding (parcelcare.js): ontbreekt (omvang M)
- [S] Tijdlijn van eerstvolgende treinen op het vertrekbord (departuretimeline.js): BoardPanel toont alleen regels, geen tijdas
- [S] Sputterende motor bij beschadigd voertuig (enginesputter.js): Alleen vliegtuigen sputteren (AircraftDamage), auto's niet
- [S] Evenementen in de wereld met afsluitingen en vrijgemaakte straat (evenementenlive.js): Agenda, melding en kramen zijn er; verkeer weghalen en botsing van het terrein niet aangetroffen
- [S] Snelreizen vanaf halte en taxistandplaats (fasttravellive.js): Alleen via de kaart en telefoon, niet door bij halte of standplaats in te stappen
- [S] Vetspoor van de tankwagen (fattrail3d.js): Ontbreekt
- [S] Zicht en mist bij hoog vliegen (flightview.js): Geen aparte zichtregels voor hoogte aangetroffen
- [S] Fotomodus met weer, tijd en galerij (fotomodusui.js): PhotoMode heeft vrije camera en filter; galerij in het menu niet aangetroffen
- [S] Extra kapsels als schalen (hairshells.js): Niet aangetroffen in wardrobe-bake of FigurePack
- [S] Vluchtboot met vrije vaarrichting (heistboot.js): Geen keuze van vrij water voor de vluchtboot aangetroffen; niet nagespeeld
- [S] Autorotatie bij motorstoring (heliauto.js): Niet aangetroffen
- [S] Stof en veren bij landen en wegrijden (landfeel.js): godot/src/Gde.Game/Effects/VehicleFx.cs geeft bandenstof; stof bij landen te voet en opvliegende veren niet gevonden (omvang S)
- [S] Parodie op het torenbord (luchtverkeer.js): AtcSystem heeft andere teksten; torenbord-regels ontbreken (omvang S)
- [S] Borden van de markt (marktfiets.js): niet gevonden in de bake of in Gde.Game (omvang S)
- [S] Aanrijregel voor je metgezel (metgezelregels.js): PedestrianSystem heeft metgezellen; de eigen regel niet gevonden (omvang S)
- [S] Prompt, bord, tekstballon bij minigames (minigamekit.js): godot/src/Gde.Game/Activities/ActivityPanel.cs; NPC-ballonnen, windtekst, standtabel en stopvraag beperkt (omvang S)
- [S] Motoren en brommers in het verkeer (motortraffic.js): soorten per plek en snelheid beperkt in de verkeersprofielen (omvang S)
- [S] Nieuws na beroving, achtervolging, brug (nieuwslink.js): ontbreekt (omvang S)
- [S] Tegenstander rijdt door buiten beeld (offstagerun.js): niet gevonden (omvang S)
- [S] Binnenplaatsen tellen als buiten (openair.js): niet gevonden (omvang S)
- [S] Padelwedstrijd met slagsoorten en prijzen (padelmatch.js): godot/src/Gde.Simulation/Activities/Rules/PadelArena.cs; lob, slagkwaliteit en prijzen ontbreken (omvang S)
- [S] Drukte op parkeerplekken per tijd (parkeerbezetting.js): geen bezettingsregel in ParkingBays (omvang S)
- [S] Route rechts van de weg tekenen (pathlane.js): rechts houden niet bevestigd (omvang S)
- [S] Oude studentenfietsen met afwijkingen (studentenfiets.js): Geen variatie voor barrelfietsen gevonden
- [S] Vloeiende overgang tussen wegdekken (surfaceblend.js): Geen overgang in de baker gevonden
- [S] Centrale biedt drie klanten aan, geen dode minuten (taxiklanten.js, taxiplanner.js): TaxiRun kiest zelf de klant
- [S] Binnendoor-bonus (taximijlpalen.js): Geen binnendoorbonus gevonden
- [S] Taxistandplaatsen met snelreizen (taxirank.js): Geen paal of prompt op standplaatsen
- [S] Bomen en heggen van de rijbaan houden (tilegreenery.js, treeclear.js): Geen opschoning van groen op de weg gevonden in de baker
- [S] Uitwijken voor sirenes (trafficyield.js): Uitwijken voor sirenes is er, stoppen voor voetgangers op een zebrapad zonder lichten niet
- [S] Auto's stoppen voor voetgangers op het zebrapad (trafficyield.js): Uitwijken voor sirenes is er, stoppen voor voetgangers op een zebrapad zonder lichten niet
- [S] Machinistencabine met tractiehendel en dodemansknop (treincabine.js): Geen cabinebord voor de machinist
- [S] Binnenkant van de trein met stoelen en deuren (treininterieur.js): Geen treininterieur gevonden
- [S] Computerboten die over het water varen en aanleggen (boatwater.js): Geen bootverkeer behalve rondvaart
- [S] Sloot als val voor auto's (ditchsweep.js): Geen aparte slootcontrole bij hoge snelheid
- [S] Zware tankwagen rijdt zwaar (heavyload.js): Geen lading-factoren voor de vettruck gevonden
- [S] Verkeer mijdt te smalle wegen en water (roadfit.js): Geen passingscontrole gevonden
- [S] Vloeiende bochtbogen voor AI (turnarcs.js): Geen voorberekende bochtbogen gevonden
- [S] Belettering op voertuigen (vehicle_lettering.js): Geen blokletters op de flank gevonden
- [S] Herkenbare onderdelen per catalogusmodel (vehicle_traits.js): Niet aangetoond in de modelbouw, alleen wat in de gebakken modellen zit
- [S] Alle uiterlijke onderdelen zichtbaar op het model (vehiclelook3d.js): TuningKit toont minder dan de JS-versie
- [S] Loopbaan bus, taxi en trein bij Noorderspoor (vervoer.js): Losse bijbanen wel, geen doorlopende loopbaan vervoer
- [S] Kaart volgt wat je bestuurt (duif, trein, boot) (viewanchor.js): Niet aangetoond dat de kaart de duif volgt
- [S] Stuur, ploeg en aftakas zichtbaar bedienen (voertuigbediening.js): Geen meedraaiend stuur of werktuigbediening
- [S] Snel wisselen van voertuig met de controller (voertuigwissel.js): Niet gevonden
- [S] Kade houdt een langzame auto tegen (wateredge.js): Niet gevonden
- [S] Oogstwedstrijd tegen elkaar (wedstrijdnet.js): Niet gevonden
- [S] Controle of een punt op de rijbaan ligt (incl. kruisingsmidden) (wegvlak.js): Niet gevonden
- [S] Einde van de wereld: verrassingen aan twaalf wegeinden (worldends.js): Niet gevonden
- [S] Loodsen van zeeschepen als loopbaan (zeeschipvaart.js): Niet aangetoond als eigen loopbaan

## Samen spelen en server (39)

- [L] Samen boeren: maatschap, gedeeld veld, gedeelde machines (farmmultiplayer.js): Ontbreekt
- [L] Koppeling van samen boeren aan de eigen boerderij (farmmultiplayerlive.js): Ontbreekt
- [L] Samen werken aan een veld in vakken (fieldwork.js): Ontbreekt
- [L] Maatschap: samen boeren (partnership.js): ontbreekt (omvang L)
- [M] Kaartlaag Land bij samen boeren (fieldmaplayer.js): Ontbreekt
- [M] Stappenflow voor de aftrap met Aanpassen (footballkickoffflow.js): Geen wedstrijdkaart en keuzeschermen
- [M] Schermen van de voetbalstart en aftellen (footballkickoffui.js): Ontbreekt
- [M] Lobbyscherm (lobbyui.js): godot/src/Gde.Game/Multiplayer/LobbyPanel.cs is eenvoudiger: geen kleur- of figuurkeuze, geen verbindingstest (omvang M)
- [M] Berichten en schermen ploegspel (loopbaansamennet.js): ontbreekt (omvang M)
- [M] Wachtkamer voor het laden (multiplayerprelobby.js): godot/src/Gde.Game/Multiplayer/Lobby.cs komt pas na het laden van de wereld (omvang M)
- [M] Hosten en meedoen zonder wereld (multiplayerprelobbyflow.js): ontbreekt (omvang M)
- [M] Meedoen aan wedstrijd, rematch, AI-aanvulling (multiplayerwedstrijd.js): godot/src/Gde.Simulation/Activities/ActivitySystem.cs; geen 10 s-uitnodiging, rematch of aanvulling (omvang M)
- [M] Stappen voor hosten en meedoen (multiplayerwizard.js): geen wizard (omvang M)
- [M] Schermen van die wizard (multiplayerwizardui.js): ontbreekt (omvang M)
- [S] Van wie het erf is bij samen boeren (farmyardwork.js): Ontbreekt
- [S] Cabine-HUD voor een gast als machinist (gastcabine.js): Niet aangetroffen
- [S] Sterren door een gast tellen voor de reputatie van de host (gastnaam.js): Niet aangetroffen
- [S] Gasten mee als het verhaal de speler verplaatst (groepwarp.js): Niet aangetroffen
- [S] Gast kiest eigen spuitkleur (guestpaint.js): Niet aangetroffen
- [S] Lobby, code en openbare lijst (lobby.js): godot/src/Gde.Game/Multiplayer/LanGame.Online.cs; wachtwoord naast de code, uitnodigen en verbindingstest ontbreken (omvang S)
- [S] Deur heeft voorrang op voertuig (lobby_door.js): voorrangsregel niet gevonden (omvang S)
- [S] Stadsaankleding van de opener bij de gast (multiplayerdressing.js): niet gevonden (omvang S)
- [S] Speelgevoel per speler (schud, trilling) (multiplayerfeel.js): niet als eigen regel nagebouwd (omvang S)
- [S] Moi-toets en reizen naar een medespeler (multiplayergelijken.js): alleen PingCommand (omvang S)
- [S] Scherm bij hostwissel (multiplayerhostwisselui.js): alleen meldingen; overdrachtsscherm ontbreekt (omvang S)
- [S] Wie is klaar met laden (multiplayerloadsync.js): geen voortgang per speler (omvang S)
- [S] Wiel voor zinnen (multiplayerphrasesradial.js): zinnen staan als knoppen in SocialPanel; wiel ontbreekt (omvang S)
- [S] Voorlaadscherm lobby (multiplayerprelobbyui.js): godot/src/Gde.Game/Multiplayer/LobbyPanel.cs alleen na laden (omvang S)
- [S] PvP in de open wereld (multiplayerpvpwereld.js): CombatSystem.PvpHit; aanrijden en schieten uit voertuig niet nagegaan of afwezig (omvang S)
- [S] Ieder kiest zelf zijn reis (multiplayerreis.js): reizen is een groepsvoorstel in plaats van een eigen keuze (omvang S)
- [S] Kamer en verdieping van medespelers in flats (multiplayerroom.js): niet gevonden (omvang S)
- [S] Hostwissel met aftelling (multiplayersuccession.js): godot/src/Gde.Net/Protocol.cs en HandoverPackage; teksten en aftelling beperkt (omvang S)
- [S] Gezocht per speler, vermommen als gast (multiplayerwanted.js): PoliceSystem per speler; overspuiten en vermommen door gast niet bevestigd (omvang S)
- [S] Controle op uit de pas lopen (desync.js): geen desync-hash (omvang S)
- [S] STUN, brokers en terugval (netconfig.js): godot/src/Gde.Net/Online/OnlineConfig.cs: STUN en MQTT; BitTorrent-trackers en PeerJS ontbreken (omvang S)
- [S] Openbare lijst met favorieten en sortering (serverlijst.js): godot/src/Gde.Net/Online/PublicList.cs, godot/src/Gde.Net/NameFilter.cs; favorieten, verbergen, sorteren en activiteitswoord ontbreken (omvang S)
- [S] Trage gast minder vaak bijwerken (snaprem.js): godot/src/Gde.Net/HostSession.cs slaat over bij volle wachtrij; halvering ontbreekt (omvang S)
- [S] Alle clubvoorstellen met accepteren en overdracht (voetbalclubsamen.js, voetbalclubsessie.js): Alleen ruil van spelers gevonden

## Verhaal, missies en films (36)

- [M] Menu en kaart onthullen volgens het verhaal (featurereveal.js): Alleen onbekende spelletegels (GameTiles); geen centrale onthulregel
- [M] Tammo en Tessa altijd herkenbaar in de opstelling, arbiters (footballroster.js): Geen eigen uiterlijk, nummer of assistenten in FootballStage
- [M] Verhaalclubs en rolverdeling van de voetbalcarriere (footballstory.js): Alleen verzonnen clubs en rangmomenten; De Hoekers en verhaalcast niet aangetroffen
- [M] Thuis groeit mee met het verhaal (homegrowth.js): Niet aangetroffen
- [M] Aankleding van missieplekken (missiedecor.js): godot/src/Gde.Simulation/Places/Dressing.cs dekt M01, M13, M19, M20, M22 en M26; overige plekken niet (omvang M)
- [M] Extra laag M17 tot M26 (missions_akte45.js): godot/tools/story/defs.mjs importeert deze laag niet (omvang M)
- [M] Bus- of treindienst starten bij elke halte en elk station (ovmissie.js): MachinistSystem.StartService; starten bij de halte ontbreekt (omvang M)
- [M] Missiestap binnen in een pand (pandopdracht.js): godot/src/Gde.Simulation/Story/StoryData.cs kent geen pand-stap (omvang M)
- [M] Koe terugbrengen met verhaalfasen (pg_koe.js): HerdRun alleen het drijven (omvang M)
- [S] Overlap, onderbreking en stilte in gesprekken (dialogueform.js): Geen ov/cut/pause-tags in Dialogue of CutsceneDirector
- [S] Zichtbare eierkratten in missie M09 (eggcrates3d.js): Geen kratten achter het voertuig
- [S] Clubtenue van Tammo en Tessa (footballkit.js): Geen clubtenue per carriere
- [S] Vrije plek voor de missieheli (helispawn.js): Hoort bij de ontbrekende helimissie
- [S] Voortgang, wachtreden en tijd bij een missie (missiefeedback.js): godot/src/Gde.Game/Main.Hud.cs toont titel, vraag en meters; teller en resterende tijd beperkt (omvang S)
- [S] Missievoertuig is geen diefstal (missievoertuig.js): uitzondering niet gevonden (omvang S)
- [S] Herstarten bij checkpoint (missioncheckpoint.js): godot/src/Gde.Simulation/Story/StorySystem.cs Checkpoint; momentopname van voertuig en wereld beperkt (omvang S)
- [S] Voorwaarden om te starten met uitleg (missiongates.js): godot/src/Gde.Simulation/Story/StoryFacts.cs; uitleg waar je iets haalt beperkt (omvang S)
- [S] Markervormen en waypointstippen (missionmarker3d.js): gele cilinder en ringen (godot/src/Gde.Game/Story/StoryGuideView.cs) (omvang S)
- [S] Eisen als boot, wapen, racewagen (missionrequirements.js): godot/src/Gde.Simulation/Story/StoryFacts.cs kent een deel; melding verkeerd voertuig beperkt (omvang S)
- [S] Wachttijden, vastlopen en opnieuw spawnen (missionrules.js): godot/src/Gde.Simulation/Story/StoryWorld.cs; vastloopdetectie en dijketappes beperkt (omvang S)
- [S] Cijfers op de uitslagkaart (missionstats.js): tijd, schade en stuntregels ontbreken; alleen medailles (omvang S)
- [S] Doel op winkel, weg of verhuur bepalen tijdens spelen (missiontarget.js): godot/tools/story/defs.mjs place() legt vaste coordinaten vast (omvang S)
- [S] Missievoertuig blijft instapbaar (missionvehicleguard.js): godot/src/Gde.Simulation/Story/StoryWorld.cs Guard; na herhaald doodgaan faalt de missie (omvang S)
- [S] Centrale planner van verhaalmomenten (narrative.js): godot/src/Gde.Simulation/Services/StreetSceneSystem.cs MayStart regelt een deel (omvang S)
- [S] Ingesproken ballonnen bij uitjes en kaartrand (ommelandtalk.js): wereldeindes ontbreken (omvang S)
- [S] Mijlpaalritme met beloning elke 2 tot 3 uur (story_pace.js): Geen mijlpaalritme van het verhaal gevonden
- [S] Vier verhaalgebieden (storyareas.js): Geen gebiedsindeling van het verhaal gevonden
- [S] Winkel markeert wat het verhaal wil dat je koopt (storyshop.js): Aankoopstap telt via aankomst, geen banner in de winkel
- [S] Gesprek met eigen paneel houdt verhaalpraat vast (talkhold.js): Geen blokkade voor een gesprek met paneel (Beppe) gevonden
- [S] Eigen uiterlijk van de twee woningen van Tammo en Tessa (thuis3d.js): Geen woninggevels voor de startflats gevonden
- [S] Pinautomaat-aanhanger achter de missiewagen (towkinematics.js, towtrailer.js): Geen aanhanger bij de missie 'Even pinnen' (alleen vrachtopleggers)
- [S] Trailer- en openingsmontage voor promotie (trailerprops.js): Rekwisieten van de oude montage (vitrinekamer, pinautomaat, vlaggen) niet gebouwd
- [S] Personages met draaiend model (verhaalui.js): Geen personagealbum gevonden
- [S] Wedstrijd als uitzending kijken (voetbalkijken.js): Geen kijkstand zonder spelen
- [S] Carrière pas open na verhaalvoortgang (voetbalpoort.js): Geen ontgrendelpoort voor voetbal

## Economie, bedrijven en bezit (30)

- [M] Handel uit eigen oogst en goederen (loopbaanhandel.js): godot/src/Gde.Simulation/Economy/TradeSystem.cs doet oogst en snacks; zaaigoed, mest en overige goederen ontbreken (omvang M)
- [S] Boerderijproducten van schuur naar snackwagen (farmdelivery.js): Geen pad van eigen oogst naar de wagen
- [S] 3D-previewmodellen op de boerderijschermen (farmmodels3d.js): FarmPages heeft geen modelplaatjes
- [S] 3D-plaatjes bij boerderijkaarten (farmpics.js): Ontbreekt
- [S] Plaatsvakken en iconen van boerderijplaatjes (farmpicshtml.js): Ontbreekt, zie farmpics
- [S] Urgentie en etappes van de vrachtrit (freighthud.js): Alleen urgentietekst bij de opdracht; etappestand onderweg niet
- [S] Kast toont wat een outfit aan de politie verandert (kledingkeuze.js): Niet aangetroffen
- [S] Kleding passend bij leeftijd (leeftijdkleding.js): geen koppeling leeftijd-kleding in de port (omvang S)
- [S] Partijen verkopen als boer (loopbaanhandelboer.js): godot/src/Gde.Simulation/Economy/TradeSystem.cs; partijen van 10 kg en eerlijke prijs uit de vrachtketen niet gevonden (omvang S)
- [S] Modellen in de Spullen-viewer (models3d_spullen.js): godot/src/Gde.Game/Menu/BagViews.cs toont figuur en voertuig; kleine spullen als model niet gevonden (omvang S)
- [S] Mensen reageren op je kleding (outfitreact.js): godot/src/Gde.Simulation/Wardrobe/ClothingRules.cs compliment; setreacties en incognito ontbreken (omvang S)
- [S] Banken en bakken in bekende parken (parkplekken.js): bake gebruikt alleen OSM-banken (omvang S)
- [S] Percelen op de kaart met koop en huur (perceelmap.js): godot/src/Gde.Game/Ui/Logic/MapLegend.cs percelen en tekoop; kleuren per eigendom niet gevonden (omvang S)
- [S] Routebegeleiding van de vrachtrit (truckpathing.js, vrachtnav.js): Geen eigen afslagbegeleiding over de weg voor de vrachtrit (alleen kaartroute)
- [S] Paneel voor uitjes (snackketen, veilige huizen) (uitjepaneel.js): Geen eigen presentatie voor deze uitjes, wel gewone pagina's
- [S] Vrachtcontracten op het water (De Drie Zusters) (vaarvracht.js): Geen watervracht gevonden
- [S] Wachtrij van telefoonberichten met geldigheid (validity.js): Geen geldigheidscontrole op berichten gevonden
- [S] Vuilniswagen en andere vrachtwagenvormen (vehicle_truck_variants.js): Geen vuilniswagen op het bakwagenchassis gevonden
- [S] Rondslingerende spullen en bekleding in voertuigen (voertuigbekleding.js): Niet gevonden
- [S] Kleding met volume (3D-stukken) (volumebody.js, volumedefs.js): Geen volumemodellen gevonden
- [S] Zichtbare laadruimte van busjes, vrachtwagens en kofferbak (vrachtruimte.js, vrachtruimte3d.js): Alleen lading op aanhangers
- [S] Wachtkring met voortgangsring en spullen (wachtkring.js, wachtprops.js): Niet gevonden
- [S] Kaartlaag Woningen (woningkaartdraw.js): Geen woningmarkers op de kaart
- [S] Gehuurde of gekochte woning als hoofdthuis (woonthuis.js): Niet aangetoond
- [S] Kraampjes en aankleding van dagevenementen (worldlife.js, worldlife3d.js): Alleen figuren, aankleding niet aangetoond

## Kaart, navigatie en ontdekken (26)

- [M] Kaartlaag Veroverd met grenzen en vlaggen (gebiedenkaart.js): Overzicht is er (CollectionPages), de laag op de kaart niet
- [M] Signalen op de kaart (randpuls, pling, legenda) (mapsignals.js): geen signalenregister (omvang M)
- [S] Tijdlijn tekenen op het vertrekbord (departuretimelineui.js): Zie departuretimeline
- [S] Foutmelding van het beeld als kaart (fouttoast.js): Alleen logbestand, geen melding aan de speler
- [S] Kaart als een systeem blijft falen (framesafetekst.js): Ontbreekt
- [S] Vier toestanden van een gebied op de kaart (gebiedtoestand.js): Ontbreekt met de kaartlaag
- [S] Grafische standen, GPU-herkenning, advieskaart, dynamische resolutie (gfxprofile.js): QualityLevel en autoschaal zijn er; GPU-herkenning en advies bij eerste start niet
- [S] Waypoint naar de balie binnen (interior_counter_goal.js): Niet aangetroffen
- [S] Kaartlaag Betreedbaar (interiormap.js): Niet aangetroffen in MapLegend of MapGroups
- [S] Kaartjesknipper op het perron (kaartjescontrole.js): Ontbreekt
- [S] Ideale lijn op de kaart (kartline.js): Niet aangetroffen
- [S] Boekje van de Kunstroute (artbooklet.js): Alleen algemene collectie kunstwerken
- [S] Ontdekpunten hero-gebouwen stad (herocity2_points.js): godot/data-src/places/export.mjs neemt alleen stad.landmarks en landmarkkits; de punten van herocity2 ontbreken op de kaart (omvang S)
- [S] Ontdekpunten haven en industrie met melding (heroprovincie_points.js): HERO_PROV_PUNTEN niet in de port (0 industrie- punten in godot/data-src/places/points.json, geen melding) (omvang S)
- [S] Kaartpunten uit elkaar houden (mapdeclutter.js): godot/src/Gde.Game/Map/MapScreen.cs houdt afstand; clusteren en maximum per zoomniveau beperkt (omvang S)
- [S] Kaartrand en buurstreken (mapedge.js): geen namen van buurstreken (omvang S)
- [S] Eigen doel kiezen (mapgoal.js): godot/src/Gde.Game/Map/MapScreen.cs snapt op plek of station; afzetten op de dichtstbijzijnde weg ontbreekt (omvang S)
- [S] Aanklikken van kaartpunten (mapiconhit.js): godot/src/Gde.Game/Map/MapScreen.cs snapt 36 px; prioriteit en klikken op de minimap ontbreken (omvang S)
- [S] Kaartstijl (mapstyle.js): godot/src/Gde.Game/Map/MapStyle.cs; wegnadruk en zoomregels voor namen beperkt (omvang S)
- [S] Kaart met naam en stand bij die tip (ovhintlive.js): alleen de gesproken regel (omvang S)
- [S] Randen van eigen percelen op de kaart (parceloutline.js): niet gevonden (omvang S)
- [S] Fysiek bord in de wereld met tijden (stationbord3d.js): Alleen een schermpaneel, geen bord bij de abri gevonden
- [S] Stappen met iconen en animatie (uitlegkaarten.js): Alleen tekstkaarten, geen geanimeerde stappen
- [S] Schrikkende voetganger vlucht via de stoep (vluchtroute.js): Niet aangetoond in de reacties
- [S] Markeringen van de actieve route per vervoerswijze (waymarkers3d.js): Geen luchtringen of stationsbord van de route
- [S] Klussenbord per wijk (wijkklussen.js): Niet gevonden

## HUD, menu's, instellingen en bediening (20)

- [M] Scherm voor goederen tussen loopbanen (freightui.js): Zie freightchain
- [M] Scherm maatschap (partnershipui.js): ontbreekt (omvang M)
- [S] Melding Nieuw in je menu (featurerevealrun.js): Ontbreekt
- [S] Koptelefoons op hoofden (headphones.js): Niet aangetroffen
- [S] Meldingen uitstellen tot na laden (loadwait.js): niet gevonden (omvang S)
- [S] Detailpaneel per vak (loopbaanui.js): godot/src/Gde.Game/Menu/WorkPages.cs toont de vakken; bereikt, volgend doel en bezigheden met stand beperkt (omvang S)
- [S] Menu wacht op meldingen (menugate.js): geen meldingkaart boven open menu of kaart (omvang S)
- [S] Melding binnen het menu (menumelding.js): ontbreekt (omvang S)
- [S] Twee focusniveaus in menu's (menuniveau.js): niet gevonden (omvang S)
- [S] Lijst standpunten voor de titelachtergrond (menuplekken.js): godot/src/Gde.Game/Main.Title.cs kent alleen de toren of de eigen plek (omvang S)
- [S] Menu pas tonen als het klaar is (menuready.js): Hud.MenuOpen; meldingkaart ontbreekt (omvang S)
- [S] Regie zolderraam, kiosk en telefoon (openingraam.js): niet gevonden buiten de gewone cutscene (omvang S)
- [S] Controllercombinaties (padcombo.js): herhaal en voertuigwissel ontbreken (omvang S)
- [S] Scherm Controller testen (padtest.js): ontbreekt (omvang S)
- [S] Pauzetoestand bij meldingen (pausestate.js): Hud.MenuOpen; meldingkaart over menu ontbreekt (omvang S)
- [S] Teksten minigames (pg_lines.js): data van verhaal en voortgang; intro's en ballonnen deels (omvang S)
- [S] Telefoon en contacten (phone.js): godot/src/Gde.Game/Phone/PhoneScreen.cs, godot/src/Gde.Game/Phone/PhoneServices.cs; klussen van Berend en garagebel beperkt (omvang S)
- [S] Telefoonapps (phoneapp.js): godot/src/Gde.Game/Phone/PhoneScreen.Apps.cs heeft 5 van 8 apps (omvang S)
- [S] Stappen met iconen en animatie (uitleg.js, uitlegdata.js): Alleen tekstkaarten, geen geanimeerde stappen

## Geluid, muziek en stemmen (11)

- [M] Reagerend nieuws op de radio (nieuwsticker.js): RadioTalk.Headline is vast nieuws (omvang M)
- [S] Geluid in de flat boven in de toren (flatgeluid.js): Ontbreekt
- [S] Muziekkeuze per programma (musicpick.js): godot/src/Gde.Game/Audio/RadioModel.cs; artiestrem en lenen uit andere pool ontbreken (omvang S)
- [S] Toestemming voor online (onlineconsent.js): godot/src/Gde.Game/Multiplayer/LanGame.Online.cs; een deel van de teksten en de naamcontrole ontbreekt (omvang S)
- [S] Scherm toestemming (onlineconsentui.js): godot/src/Gde.Game/Multiplayer/LanGame.Online.cs; wie ziet wat en schakelaar niet gevonden (omvang S)
- [S] OV-lijn op de kaart bij bestemmingskeuze (ovkaart.js): godot/src/Gde.Simulation/Transit/TravelOptions.cs toont alleen opties (omvang S)
- [S] Verhaalmoment vraagt een bepaalde plaat op de radio (storyradio.js): Radio heeft geen verzoek vanuit het verhaal
- [S] Geluid in werkplaats en bij de kapper (tuningsfx.js): Geen eigen werkplaatsgeluiden
- [S] Stemmen vooraf laden (voiceprewarm.js): Clips laden bij eerste gebruik
- [S] Scèneduur oprekken tot de stem klaar is (voicetiming.js): Niet aangetoond voor films
- [S] Wijken met een eigen groet (wijkstem.js): Niet gevonden

## Personen en dieren (5)

- [S] Vee houden en verkopen (livestock.js): godot/src/Gde.Simulation/Business/HerdSystem.cs heeft soorten en prijzen; zichtbare dieren en voerbonus uit klussen ontbreken (omvang S)
- [S] Terugdraaien van half geladen toestand (loadrollback.js): godot/src/Gde.Simulation/Saving/SaveStore.cs heeft alleen een .bak (omvang S)
- [S] Stappen en serveertimer (padelstatus.js): alleen stand en punten (omvang S)
- [S] Model restaurantschip (pannenkoekenschip.js): niet gevonden (omvang S)
- [S] Voetgangers (pedestrians.js): Gde.Simulation/Pedestrians godot/src/Gde.Simulation/Pedestrians/PedestrianSystem.cs; aanrijden en enkele reacties beperkt (omvang S)

## Politie, gevecht en letsel (5)

- [M] Handen en wapen in eerste persoon (firstpersonhands.js): Geen viewmodel
- [S] Buren herkennen je na herhaald inbreken (inbraakburen.js): Buren horen wel; geheugen per buurt ontbreekt
- [S] Meter van wat de bewoner ziet (inbraakmeter.js): Niet aangetroffen
- [S] Tekening van de bewonersmeter (inbraakmeterui.js): Niet aangetroffen
- [S] Icoon dat de reden van de ster toont (wantedwhyicon.js): Alleen tekst

## Opslag en saves (4)

- [S] Kaart Nieuw verhaal bij oude save (legacysave.js): godot/src/Gde.Simulation/Saving/JsImporter.cs meldt alleen; keuzekaart ontbreekt (omvang S)
- [S] Scherm voor oude save (legacysavecardui.js): geen kaart in de UI (omvang S)
- [S] Heel oude saves omzetten (oudmigratie.js): godot/src/Gde.Simulation/Saving/JsImporter.cs; v1-migratie niet bevestigd (omvang S)
- [?] saveveld postgame (overnemen uit de JavaScript-save) (savegame.js): Alleen onverwerkt bewaard in de import (Unmodelled); geen systeem leest het.

## Voortgang, album en prestaties (4)

- [S] Doel in een gebouw als bereikt tellen (goalreach.js): Niet aangetroffen
- [S] Lijsten garage en prestaties (menumodels.js): godot/src/Gde.Game/Menu/TransportPages.cs; filteren en sorteren ontbreken (omvang S)
- [S] Soorten doelen met voorrang en kleur (navtarget.js): MapState alleen missie- en eigen doel (omvang S)
- [S] Prestatie voor het zien van de evenementen (worldlifeachievement.js): Niet gevonden

## Android, aanraken en platform (3)

- [S] Schermtoetsenbord (onscreenkeyboard.js): godot/src/Gde.Game/Touch/ScreenKeyboard.cs; veldtypes, suggesties en controle per veld beperkt (omvang S)
- [S] Indelingen schermtoetsenbord (oskmodel.js): godot/src/Gde.Game/Touch/ScreenKeyboard.cs; indeling per veldtype ontbreekt (omvang S)
- [S] Weergave schermtoetsenbord (oskview.js): kop, voorbeeld en suggesties ontbreken (omvang S)
