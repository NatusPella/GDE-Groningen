# DEEL audio_nature

## Modules

aaien.js | VEREENVOUDIGD | Countryside (PetAnimal, Discovery.cs) | actie bestaat; knielen/strijk-animatie, spingeluid (purr), kat stapt uit water; alleen ui-tik als geluid
ambience3d.js | AFWEZIG | - | hele sfeerlaag: lichtsnoeren, neon, terrassen, verlichte torens, Witte Paard+fietsenstalling, schepen, loopbrug, muziektent, concertlichten, duiven, rondvaartboot (13 onderdelen, 0 van 13 in deze vorm; duiven alleen via BirdView)
ambiencedata.js | AFWEZIG | - | 5 zones, 15 festoenstraten, 4 torens, 8 neonteksten, 4 duifplekken, budgetten en maten niet geëxporteerd
ambiencemodels.js | AFWEZIG | - | alle sfeermodellen (bolletjes, neon, uplight, schepen, loopbrug, muziektent, mast, fiets)
ambienceplan.js | AFWEZIG | - | 11 deterministische plan-functies (festoen, neon, terras, beeld, fietsen, masten, duiven, schepen, rondvaart, loopbrug, muziektent)
ambientaircraft.js | VEREENVOUDIGD | Transit/AirTraffic.cs | compact: circuit Eelde, jets, zwevers; weg: dagplan, kleurstellingen, baan geblokkeerd/geparkeerd, zones, dichtheid per kwaliteit
ambientaircraft3d.js | VEREENVOUDIGD? | Transit/AirView.cs | kleurstellingen, gestel, lichten (naam/kop)
ambientaircraftrun.js | VEREENVOUDIGD | AirTraffic/AirView | onderdrukking en zones ontbreken; geen omgevingsgeluid voor deze toestellen
ambienttrains.js | AFWEZIG | - | ambient treinen op wereldtijd (#1339/#1348), 2 per sectie, haltes 30-60 s: niets
animalmodels.js | VEREENVOUDIGD? | Countryside/AnimalMeshes.cs | AnimalModel aanwezig; per soort niet vergeleken
audio/gmusicpreload.js | NVT | - | preload-grens voor web-audio; Godot laadt per nummer
audio/paramwrite.js | NVT | - | WebAudio AudioParam-optimalisatie
audio/radio.js | VEREENVOUDIGD | AudioDirector.Radio.cs | weg: radio te voet (RadioOn=_driving), zendergeheugen per zender, minutenregel, jingle hoge_wanted, zoekruis-geluid, watchdog-noodgrepen, scenario-trim
audio/ruisbronnen.js | NVT | - | WebAudio-ruisregister
audio/scenario.js | VEREENVOUDIGD | AudioDirector.Score.cs | loops thuis_loop en missie_spanning nooit; race en pvp wel in tabel maar ScoreTracker kiest ze nooit; 20 van 24 bestanden bereikbaar; geen trim per loop
audio/spatial.js | VEREENVOUDIGD | AudioDirector.cs | afstandscurve ja; luchtdemping (lowpass), aankomstvertraging geluidssnelheid ontbreken (alleen donder)
audio/vehiclevoices.js | AFWEZIG | EngineSynth/Vehicle.cs (alleen eigen motor) | verkeer is 1 stationair-loop met pitch (alles Petrol), geen heli-synth, gevelweerkaatsing, schraapgeluid, wielrammel
audio/water.js | AFWEZIG | - | zeilboot-kraken, boeggolf, zeil, peddelslagen
birds.js | VEREENVOUDIGD? | City/BirdView.cs | zwerm van 64 met opschrikken in intro/missie; BirdView heeft 24 per plein
cloud3d.js | VEREENVOUDIGD | Atmosphere/sky.gdshader | losse lowpoly wolken vervangen door shaderruis
cloudlook.js | VEREENVOUDIGD | sky.gdshader | alleen cover/edge; aantal/tint-regels weg
cloudnoise.js | VEREENVOUDIGD | sky.gdshader | ruis in shader, water spiegelt geen wolken via textuur
cloudshadow.js | AFWEZIG | - | wolkenschaduwen over het land
cloudsky.js | VEREENVOUDIGD | sky.gdshader | wolkenvlak aanwezig; niet gedeeld met water
dagmetingbron.js | AFWEZIG | - | bronnen dagmeting (stappen, prestaties, km)
dagstaatbed.js | AFWEZIG | - | dagstaat bij bed + safehouse als spaardoel
dagwissel.js | NVT | ClockSystem.Day | één dagteller in de port
dierenbezit.js | VEREENVOUDIGD | CountrysideSystem.Pets.cs | alleen kat/hond + verzorgen; weg: upgrades (belletje, training, halsband), namen, plek-maxima, stemming-teksten, migratie
dierenhoek.js | VEREENVOUDIGD | Menu/PetPages.cs | adopteren en verzorgen; koe/schaap-koop en migratie/teruggave niet in dit menu
dierenplan.js | VEREENVOUDIGD | CountrysideSystem.Wild.cs, countryside.json | 12 streekmixen over; weg: budget per tegel (14) en kwaliteit (24/48/80), habitat-regels, reactie op voertuigen per soort
dierenregister.js | VEREENVOUDIGD | CountrysideData.cs | 14 AnimalKind (13 registersoorten + roodbonte koe) + duif/meeuw als decor = 15 van 20; eend, zwaan, reiger, vis, zeehond ontbreken; boekteksten/upgrades/uren beperkt
dierschaal.js | NVT | AnimalSpec.Shoulder | schaalbegrenzer host/gast, in port vaste schofthoogte
fishmodels.js | AFWEZIG | - | 3D-vismodellen (29 soorten op ware lengte)
fx3d.js | VEREENVOUDIGD | Combat/CombatEffects.cs, StreetView smoke | deeltjes/bloed/explosie; weg: slipsporen, bandenrook, stofringen, voetstof, losse onderdelen/puin, deuken-effecten, paardenmest, camera-dip
grass.js | VEREENVOUDIGD | Gde.Baker/Verges.cs, Props (GrassTuft, Flowers) | gebakken pollen; geen wind, snijmaskers, kwaliteitsdichtheid
musicpick.js | VEREENVOUDIGD | Audio/RadioModel.cs | kies-algoritme en 4 programma's over; artiestboete, lenen uit andere pool, NOT_MUSIC/MIN_TRACK_S-filter weg
musicwatch.js | NVT | AudioDirector.Radio (deck.Playing) | web-media-watchdog
nightjobs.js | VOL | SideJobSystem.cs | nachtvenster 22-05 en toeslag 1,25 nagekeken
nightlights3d.js | VEREENVOUDIGD | Atmosphere/LampField.cs, prop.gdshader | straatlampen+halo's; weg: zoeklichten, koplampkegels van verkeer, muzzle-licht, breekbare lantaarns
nightrules.js | VEREENVOUDIGD | atmosphere.gdshaderinc | ramen: 1 vaste kans 0,38 i.p.v. 4 uurcurves (wonen/winkel/kantoor/horeca); geen maanfase, sterrenaandeel per kwaliteit
pigeonguide.js | AFWEZIG | - | spotmissie-markeringen in de wereld
pigeonguidelogic.js | AFWEZIG | - | wat te zien/lezen tijdens de vlucht
pigeonhints.js | AFWEZIG | Craft/PigeonSystem (1 keys-melding) | toetsregels per stand
pigeonmode.js | VEREENVOUDIGD | Craft/PigeonSystem.cs (110 regels tegen 1941) | alleen vliegen+droppen+score; weg: zwerm, duiventil, duikende meeuw, nagloei, missiedoelen, Tammo-gating, save
pigeonmodel.js | VEREENVOUDIGD | City/BirdView driehoekmodel | één duivenmodel met 3 LODs
pigeonspots.js | VEREENVOUDIGD | PigeonSystem.Spots | 2 van 6 plekken; geen voederman/volière, kaarticoon-teksten
radio.js | VEREENVOUDIGD | AudioDirector.Radio.cs | zenders spelen; weg: N-toets/wiel/aan-uit, radio te voet, onthouden zender (Save/Load niet aangeroepen), NowPlaying niet getoond, stormbericht, dynamisch nieuws over speler
radioads.js | NVT | - | 20 reclames dood in JS (planAdBlock niet geïmporteerd); vervangen door spots
radiocard.js | AFWEZIG | - | zenderkaart-regels (NowPlaying heeft geen abonnee)
radiocardui.js | AFWEZIG | - | zenderkaart met embleem en frequentieschaal
radiochannels.js | VEREENVOUDIGD | data-src/audio/radio.json | 9 van 9 zenders, 63 stijlregels; minMinutes-regel, stemmen bestuurder/passagier, status hidden/closed deels
radiocontrol.js | VEREENVOUDIGD | Main.Input vehicle_radio_prev/next | alleen vorige/volgende in voertuig; geen aan/uit, vasthouden=wiel, passagiersregel
radioflow.js | VEREENVOUDIGD | RadioModel.cs RadioFlow | intervallen/spots gelijk; 13 STORY_NEWS en dynamisch nieuws weg
radiogroup.js | AFWEZIG | - | samen spelen: zender in gedeeld voertuig + stemmen
radiokeuze.js | AFWEZIG | - | zenderkeuze in Instellingen > Geluid
radiolevel.js | VEREENVOUDIGD | RadioRules.TrimGain | trim gelijk; scenario- en jingle-meettabellen weg (jingles vaste waarde)
radiomanifest.js | NVT | ClipLibrary/RadioData.ParseTracks | web-laadvolgorde
radionewsdata.js | VEREENVOUDIGD | radio.json news | 300 van 300 regels; 13 STORY_NEWS niet
radiopraat.js | VEREENVOUDIGD | Pure/RadioTalk.cs | niet-recent en rotatie; aankondigingskeuze weg, staat niet bewaard (Save ongebruikt)
radiospotsdata.js | VOL | radio.json spots | 48 van 48 spots geladen
radiostudio.js | VEREENVOUDIGD? | Cutscenes (CutsceneView) | 3D-studio van Rikus; niet gevonden (naam)
radiosub.js | VEREENVOUDIGD | Hud.Subtitle | firmanaam voorop niet; wel ondertitel
radioswitch.js | VEREENVOUDIGD | SelectChannel | geen eigen geschiedenis per zender
radiovehicle.js | AFWEZIG | - | zender per voertuigsoort, terug naar wereldradio bij uitstappen
radiowiel.js | AFWEZIG | - | radiowiel
radiowielhint.js | AFWEZIG | - | hint-chip wiel
radiowielview.js | AFWEZIG | - | wiel-weergave
sfx/aircraft.js | VEREENVOUDIGD | AudioDirector.People UpdateCraft | heli/vliegtuig/boot-lussen; geen start, gestel, overtrek, rol op gras
sfx/aircraftmap.js | VEREENVOUDIGD | UpdateCraft | vereenvoudigde koppeling (gas 1 of 0,5)
sfx/ambience.js | VEREENVOUDIGD | AudioDirector.Ambience.cs | 15 bedden; geen geplande vogels/meeuwen/glazen, carillon en uurslag, dierroepen, galm; Green/Rural/Open/Water/Density worden nooit gevuld
sfx/arenabank.js | AFWEZIG | - | 31 stadionklanken (fluit, trap, paal, publiek, gong)
sfx/arenasound.js | AFWEZIG | - | wedstrijdgebeurtenis->klank, spanning, buitenmix; AudioCues kent geen voetbalevents
sfx/audiocredits.js | VOL | Ui/Logic/Credits.cs | leest dezelfde sfx/manifest.json (auteur, url, licentie) direct
sfx/binnenklank.js | AFWEZIG | bed ruimte_binnen (1) | 25 pandsoorten met eigen kamertoon, muziek door de muur, vloersoort
sfx/cutmix.js | VEREENVOUDIGD | MusicDuck spraak | geen cutscene-muziekregels (-16 dB, attack/release)
sfx/cutmusic.js | AFWEZIG | - | muziekstand per scène
sfx/cutmuziek.js | AFWEZIG | - | tabel muziek vol/laag/uit
sfx/cutstil.js | AFWEZIG | - | voertuiggeluid stil in cutscene
sfx/dsp.js | VEREENVOUDIGD | Pure/Synth.cs | 15 eigen synthgeluiden tegen volledige bank; geen procedurele bedden/stappen
sfx/dspworker.js | NVT | - | web worker
sfx/engineworklet.js | VEREENVOUDIGD | Audio/EngineSynth.cs | port mono, alleen speler; Slip/Surface/MaxSpeed niet doorgegeven (vast 40), geen verkeersstemmen
sfx/foley.js | VEREENVOUDIGD | FootstepClock, AudioCues | voetstappen alleen klinkers/ren (SetFeet zonder ondergrond/sluipen); wapen/nabijgevecht-foley, voertuigdetails, politieradio grotendeels weg
sfx/fxbank.js | VEREENVOUDIGD | Synth/AudioCues | FX_INFO 145 effecten tegen 15 synth (deels opnames); carbid-lont, brug, treinpassage, kermis, vuurwerkbom ontbreken
sfx/haken.js | VEREENVOUDIGD | AudioCues | 100 SFX_MAP-gebeurtenissen; port bedient een fractie
sfx/lagenplan.js | AFWEZIG | - | laagplan per omgeving, haven/spoor/verkeerslagen, occlusie, levende variatie
sfx/linkups.js | VEREENVOUDIGD | AudioCues (brug, trein, overweg) | station=null dus trein-aankomst/vertrek stil; sluis stil; treinpassage weg
sfx/menunav.js | VEREENVOUDIGD | AudioDirector.Ui.cs | knoppen/schuif/toggle; geen toets/focus-navigatie-regels
sfx/minigamefoley.js | AFWEZIG | ActivityCue-geluiden (deels) | discgolf, skatepark, klimtoren-foley
sfx/missiebank.js | AFWEZIG | sport_stinger_0/1 | 21 missie-sting-klanken (14 namen): start, mislukt, medaille brons/zilver/goud, intro/outro
sfx/mixplan.js | VEREENVOUDIGD | Audio/Mix.cs | niveaus/duck ja; luchtdemping, vertraging, spraakduck per categorie, seed-variatie deels
sfx/omgevingsgeluid.js | AFWEZIG | - | Lden-geluidskaart (game/data/geluid_lden.bin)
sfx/radiotune.js | AFWEZIG | - | zoekgeluid bij zenderwissel
sfx/remgeluid.js | AFWEZIG | - | remgeluid dat de rem volgt
sfx/samples.js | VEREENVOUDIGD | sfx.json (375/375 geladen) | slechts 161 sleutels aangeroepen, ±105 echt bereikbaar; vervang-tabellen FX_VERVANG/OPNAME_ALLEEN weg
sfx/sampletrim.js | VOL | export.mjs gain | gain komt uit SAMPLE_INFO (incl. trim) in sfx.json
sfx/sfxfeel.js | VEREENVOUDIGD? | Ambience | zeewind/dageraad-regels, spraakduckstap; alleen ducking gezien
sfx/sfxlist.js | NVT | - | dev ?sfxtest
sfx/sfxmap.js | VEREENVOUDIGD | AudioCues | 100 gebeurtenissleutels (ui 19, winkel 12, interieur 11, tuning 9, boerderij 9, ...) met variant/prio/Samen-spelen-beleid; grootste deel niet aangesloten
sfx/sfxtest.js | NVT | - | dev-paneel
sfx/sky.js | VEREENVOUDIGD | heli-lussen, synth_bell | traumahelikopter en ballonbrander ontbreken
sfx/stemlimiet.js | VEREENVOUDIGD | 24+8 vaste spelers | geen limiet per categorie, geen declick
sfx/steps.js | VEREENVOUDIGD | Pure/Footsteps.cs | ritme en 10 sets x 6 geladen, maar Game geeft geen ondergrond door (12 van 60 bestanden hoorbaar); NPC-stappen en links/rechts weg
sfx/stingen.js | AFWEZIG | - | sting-regie (cooldown, voorrang, duck)
sfx/streekklank.js | AFWEZIG | - | kust/polder/riet/industrie-lagen
sfx/ui.js | VEREENVOUDIGD | AudioDirector.Ui.cs, AudioCues | pickup/mission/wanted-stingers vereenvoudigd
sfx/uibank.js | AFWEZIG | sfx-opnames ui_* | 29 UI-klanken (14 namen): tabwissel, weigeren, toast, kaart, ontdekking, loopbaantrap
sfx/uitaal.js | AFWEZIG | - | melding->geluid-regels met cooldown
sfx/volume.js | VOL | Audio/Mix.cs | 0,55 master, 0,85 muziek, 4 schuiven nagekeken
sfx/weermap.js | VOL | Mix.Rain, Ambience | regen-crossfade; donder-keuze in Thunder()
sfx/wijkklank.js | AFWEZIG | - | 6 wijkkarakters met dagritme
sfx/worldbank.js | AFWEZIG | - | 17 wereld-foley (hengelen, uit water, hapje) + 4 streekbedden
sky3d.js | VEREENVOUDIGD | sky.gdshader, AtmosphereDirector | zon/maan/sterren/regenboog aanwezig
skyprops.js | AFWEZIG | BalloonSystem (speelbaar), ServicesView.Scenes | traumaheli, helipads, ballonstartplekken en overvliegende decorballonnen
skyprops3d.js | AFWEZIG | - | 3D van heli/ballonnen als decor
soundcaptions.js | VEREENVOUDIGD | Ui/Logic/Captions.cs | 51 labels tegen ±40 prefixregels; verder gelijk
sunrules.js | VOL | Environment/Sun.cs | 1,55 rek, nachtfactor, zonshoogte nagekeken
treeclear.js | VEREENVOUDIGD? | Gde.Baker/Furniture.cs | bomen van de rijbaan schuiven (TREE_KERB 0,7) niet in Trees() gezien
treelod.js | NVT | TileStreamer visibility range | eigen LOD van Godot
treelodplan.js | NVT | idem | idem
treeplacement.js | VEREENVOUDIGD | Gde.Baker/Furniture.cs Trees | soortkeuze/hoogte vereenvoudigd
treeprops.js | VEREENVOUDIGD? | Props.cs | 7 boomsoorten + FarTree
treesync.js | NVT | - | three.js-synchronisatie
treewind.js | AFWEZIG | - | boomwind-regels
treewind3d.js | AFWEZIG | - | boomwind-shader
visboek.js | VEREENVOUDIGD | Activities/Discovery.cs | soorten per speler bijgehouden; records/aantallen per soort niet
visboeklive.js | VEREENVOUDIGD | Discovery/Progress | beloningen via ProgressCatalog; live-meldingen beperkt
visboekui.js | AFWEZIG | - | visboek-scherm (FishBook() heeft geen aanroeper)
visdata.js | VOL | data-src/activities/fish.json | 29 van 29 soorten, 7 watertypes
visibletimer.js | NVT | - | browser-zichtbaarheidstimer
water3d.js | VEREENVOUDIGD | water.gdshader, TileBaker | golfjes/regenringen; geen deining, oever/kade-rand, zee/nacht-variatie, wolkenreflectie
waterdupes.js | NVT? | baker-bron | dubbele waterrijen uit bron halen (naam/kop)
wateredge.js | VEREENVOUDIGD | VehicleSystem.Tick | boot stuit op oever; voertuigen te water/terugzet-regels niet vergeleken
waterindex.js | VEREENVOUDIGD? | Gde.World Terrain.SurfaceAt | ruimtelijke index
waterlevels.js | VEREENVOUDIGD | TerrainTile.cs, TerrainWorld | peilen uit gebakken data; regels niet nagerekend
waterplekken.js | AFWEZIG | - | 12 pleksoorten (strekdam, pier, dijk, golfbreker...) met kits
waterplekken3d.js | AFWEZIG | - | idem 3D (alleen steigers in SceneryMeshes)
waterski.js | VEREENVOUDIGD | Rules/SkiRun.cs, ActivitySpots | kabelbaan-spel aanwezig (102 regels tegen 374), niet in detail
watertones.js | VEREENVOUDIGD? | Baker Style.cs | waterkleuren per type
weather.js | VEREENVOUDIGD | WeatherSystem, AtmosphereDirector | regen/flits/grip ja; tekenlaag vereenvoudigd
weatherlook.js | VEREENVOUDIGD | Storm.cs, LightMood, AtmosphereDirector | streekwaas en storm ja; mist-op-hoogte, skyline-mist, kwaliteitstabel deels
weatherreaction.js | VEREENVOUDIGD | PedestrianSystem.Reactions.cs | 17 van 25 regels
weatherstate.js | VOL | Environment/WeatherSystem.cs | duur, gewichten, streken, fade-tijden gelijk
weerdag.js | VOL | Sun.cs/WeatherSystem | streekzon 4 min/65 km, mist/onweer-regels
weerlook.js | VEREENVOUDIGD | AtmosphereDirector, gdshaderinc | geen maanfase, ramenfractie-profiel, koplampfactor in mist
weersmooth.js | VEREENVOUDIGD | WeatherSystem Approach | zachte overgang bij streekwissel niet
wildlife.js | VEREENVOUDIGD | CountrysideSystem, CountrysideView, BirdView | weg: eenden, zwanen, reigers, zeehonden, grachtvissen, stadshonden met baas, aanrijden/dode dieren, variant-looks (schaap/kip), kudde-poses
windmini.js | AFWEZIG | - | windpijl bij zeilen op minikaart

## Tellingen

Modules (147): VOL 10, VEREENVOUDIGD 73, AFWEZIG 48, NVT 16 (oordelen met ? tellen mee in hun klasse).

Data (port van JS):

| Categorie | x van y |
|---|---|
| Radiozenders | 9 van 9 (alleen in voertuig) |
| Radionieuws | 300 van 300; verhaalnieuws 0 van 13; dynamisch nieuws 0 |
| Reclamespots | 48 van 48 (20 radioads zijn dood in JS) |
| Praatregels radio | 63 in talk.json, 4 programma's van 4 |
| Muziek gmusic | 64 van 64 nummers; jingles 3 van 4 |
| Scenario-loops | 20 van 24 bereikbaar (thuis, spanning, race, pvp niet) |
| SFX-opnames | 375 van 375 in sfx.json; 161 aangeroepen; ±105 bereikbaar |
| Voetstapbestanden | 12 van 60 hoorbaar |
| Procedurele effecten | 15 eigen synth tegen 145 in FX_INFO |
| SFX_MAP-gebeurtenissen | 100 in JS, niet als tabel overgenomen |
| Nieuwsclips | 12 van 20 |
| Politieroepen | 15 van 30 bestanden (3 van 6 roepen) |
| NPC-straatzinnen | 34 van 34 x 3 stemmen (102) |
| Stemclips voicelines | 15.143 bestanden; 3.628 door portdata genoemd (lines 3.592, banter 25, story 11) plus radio (347 van 360 teksten aanwezig) en transport-omroep. jobs 52, sms 31, hints 457, atc 155, loopbaan 24, dayroutine 115: nooit afgespeeld (geen aanroeper) |
| Geluidsondertitels | ±40 prefixen tegen 51 labels |
| Diersoorten | 15 van 20 |
| Vissoorten | 29 van 29 (0 van 29 3D-modellen) |
| Duivenplekken | 2 van 6 |
| Sfeeronderdelen | 0 van 13 (duiven alleen als decor) |
| Waterplek-soorten | 0 van 12 |
| Weerreacties | 17 van 25 |

Cutscene-sfx: 14 aanroepen in de portdata (10 soorten: bell, caw, door_open, horn, splash, fx, flap, splat, shout, bonk); geen enkele bestaat als sleutel, dus alle 14 stil.

## Grootste verliezen

1. Geluidsaansluiting in Gde.Game (code bestaat, speler hoort niets): SetFeet zonder ondergrond (48 van 60 stapbestanden stil); SetEnvironment zonder Density/Green/Rural/Open/WaterDistance (water en kikkers nooit, rest vaste stadsstraat); SetVehicle zonder Slip/Surface (geen banden/drift/kasseien, MaxSpeed vast 40); AudioPlaces.Station=null en Lock niet ingevuld (5 trein-stationsklanken en sluis stil); 14 van 14 cutscene-sfx stil.
2. Radio: alleen in voertuig (JS ook te voet), geen aan/uit, wiel, zenderkaart, NowPlaying, zender per voertuig, samen-spelen-stemmen; zender/geschiedenis niet bewaard (Save/Load zonder aanroeper). 8 radiomodules AFWEZIG.
3. Sfeerlaag op de kaart (4 modules, 1.380 regels, 13 onderdelen) ontbreekt volledig.
4. Omgevingsklank: streek, wijk (6), interieur (25 pandsoorten), Lden-kaart, lagenplan, carillon/uurslag, galm: allemaal weg.
5. Stadion/voetbalgeluid (31 klanken + regels) afwezig; wedstrijdmuziek alleen als radiozender.
6. Stings en UI-taal: 21 missie-klanken, 29 UI-klanken, 17 wereld-foley, minigame-foley vrijwel weg.
7. Stemmen: ±830 clips (hints, jobs, sms, atc, dayroutine, loopbaan) zonder aanroeper.
8. Duif-modus 110 regels tegen 1.941 + gids/hints: geen missie, zwerm, meeuw, save; 2 van 6 plekken.
9. Natuur: eenden, zwanen, reigers, zeehonden, grachtvissen; ambient treinen; decorheli/ballonnen; wolkenschaduw; boomwind; waterplekken (12 soorten).
10. Voertuig- en watergeluid van anderen (verkeersstemmen, zeil/peddels, rem, schraap), fx3d (slipsporen, rook, puin), visboek-scherm, dagstaat bij bed.

## Herstelpakketten

| # | Pakket | JS-bronnen | Godot-doel | Omvang |
|---|---|---|---|---|
| 1 | Geluidsaansluitingen repareren | sfx/foley, ambience, linkups, cutscenesfx | Gde.Game/Main.Hud.cs, Main.Modules.cs (AudioPlaces), Cutscenes | S |
| 2 | Radio compleet (te voet, aan/uit, wiel, kaart, save, voertuigzender, samen, verhaalnieuws) | radio*.js, audio/radio.js | Gde.Game/Audio (Radio), Ui, data-src/audio | L |
| 3 | SFX-tabel en stings | sfx/sfxmap, haken, stingen, missiebank, uibank, uitaal, worldbank, minigamefoley, fxbank | Audio/Pure (AudioCues, Synth of gerenderde ogg's) | L |
| 4 | Omgevingsklank | sfx/lagenplan, streekklank, wijkklank, binnenklank, omgevingsgeluid, sfxfeel | Audio/AudioDirector.Ambience + Pure | M |
| 5 | Stadiongeluid | sfx/arenabank, arenasound, footballmusic | Audio (nieuw partial), Football-events | M |
| 6 | Sfeerlaag | ambience*.js | nieuwe map Gde.Game/Ambience (of Baker) | L |
| 7 | Stemmen aansluiten (hints, jobs, sms, atc, dayroutine) | speech.js, betrokken spelmodules | Phone, SideJobs, Craft/AtcSystem (overlap met andere delen) | M |
| 8 | Duif-modus | pigeon*.js, birds.js | Craft/PigeonSystem, City/BirdView | L |
| 9 | Wild en water-dieren, visboek-scherm, vismodellen, dierenhoek-upgrades | wildlife, dierenregister/bezit, visboekui, fishmodels | Simulation/Countryside, Game/Countryside, Menu | M |
| 10 | Lucht, weer, nacht, water | skyprops*, cloudshadow, nightrules, treewind*, waterplekken*, ambienttrains, fx3d | Atmosphere, shaders, Transit, Baker | L |
| 11 | Voertuig- en watergeluid | audio/vehiclevoices, water, remgeluid, cutstil, cutmix | Audio/AudioDirector.Vehicle | M |
| 12 | Dagstaat bij bed | dagstaatbed, dagmetingbron | Simulation/Economy, Ui | S |

Niet nagegaan: niets gedraaid of beluisterd; oordelen met ? alleen op naam/kop. "±105 bereikbaar" is een schatting uit de ontbrekende parameters.
