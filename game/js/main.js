// first: copies the pre-0.29 'gte-*' storage keys before any module reads them
import './storagekeys.js';
import { activateBootScope } from './savescopeactivate.js'; // 22-11: de voortgang van de save die opent (prestaties, kaart, gebieden, garage, enz.) komt in de werksleutels, vóór elke andere module
import { hoofdspeler } from './players.js';
import { createCadence, SIM_RATES } from './simcadence.js';
import { createSimKern, createPoseTrack } from './simkern.js';
import { beginVehicleFrame } from './vehicleindex.js';
import './oudmigratie.js';
import { streamTreeProps } from './treeprops.js';
import { updateSkatefiets } from './skatefiets.js';
import { streamTrafficLightProps, getTrafficControllers } from './trafficlights.js';
import { streamFlitspaalProps } from './flitspaal.js';
import { addPropStreamer, brokenKeysNear } from './breakables.js';
import './geokernels.js'; // registers the geometry kernels with geojobs.js
import { setErrorContext, addReportExtra } from './errorlog.js';
import { saveDiagLines } from './savediag.js';
import { readSlot } from './saveslots.js';
import { getActiveSlotStorage } from './slotstore.js';
import { initGpuHerstelInfo } from './gpuherstelinfo.js';
import { DEV, STORY_TEST, FLAGS, perfOff, clearKamerParam } from './devflags.js';
import { bindCoop } from './coopglue.js';
import { startSoloHost, stopSoloHost } from './coopsolo.js';
import { setWorldTiles } from './net/protocol.js';
import { tickCoopNet, setCoopTreinen, coopWereldDoorloop, zetSamenKanHaak, groupTune, shareTune, zetTuneBron } from './coopnet.js';
import { playerTune } from './vehicle/tuning.js';
import { zetTreinBron, gastRijdtMee, gastTreinNaNet } from './cooptrein.js'; // de gast zoekt de trein van de gastheer op (#492)
import { meldSamenKan } from './samenplan.js'; // (#684) de positieve "samen kan"-kaart
import { zetBestuurHaken } from './coopbestuur.js';
import { zetDeelHaken, rechtVan } from './coopbezit.js';
import { politieMetDoelwit } from './coopgezocht.js';
import { reportCrime } from './crime.js';
import { findEnterableVehicle } from './vehicle.js';
import { tryVehicleFocus } from './boardfocusrun.js';
import { findRideableProp, rideFirstFree } from './rideprops.js';
import { isHoldOpen, checkHold, openHold } from './coophold.js';
import { sessionBootTick, sessionBootDone, sessionBootBezig } from './sessionboot.js'; // een sessie vanaf de start (#528, ADR 0022)
import { updatePartnerChip, toonBeloningKaart } from './coophud.js';
import { beloningGegevens } from './samenbeloning.js';
import { noteBeloning } from './avondoverzicht.js'; // #1638
import { syncFigures, hasFigureMeshes } from './coopfigures3d.js';
import { syncStationborden } from './stationbord3d.js'; // #1740: de vertrekborden bij de stationsplekken
import { syncParkeerwachten } from './parkeerwacht3d.js'; // de parkeerwacht te voet (parkeerwacht.js)
import { syncHostEntities, hasHostEntities, clearHostEntities } from './coopentities3d.js';
import { syncExtra, hasExtra, clearExtra } from './coopextra3d.js';
import { maakMisc, maakWereldLijst, maakSprekersLijst } from './coopextra.js';
import { registreerHostBronnen } from './coopbronnen.js';
import { kermisOn } from './kermis.js';
import { stuntSnapshot } from './stuntavond.js';
import { syncPings, hasPingMeshes } from './cooppings3d.js';
import { updateHostScene, hasHostScene } from './coopscene.js';
import { loadMap } from './mapdata.js';
import { loadTileWorld, facadeDataReady } from './tileworld.js';
import { tileFocus } from './tilefocus.js';
import { createRitWarm } from './ritwarm.js';
import { flightTileOpts } from './flightview.js';
import { createStreamBudget, noteStreamWorldPart, setStreamRouteProvider } from './streambudget.js';
import { streamPlanner } from './streamplanner.js';
import { setHoldProbe } from './tilestream.js';
import { installActivityProbe } from './placementurgency.js';
import { playerBusy } from './busy.js';
import { setWorldPlaces } from './worldplaces.js';
import { setHorizonTiles } from './horizon3d.js';
import { setRegionData } from './regions.js';
import { tileIndexOf, tileKey, tileOrigin } from './gdt.js';
import { zetDrukteBron } from './parkeerbezetting.js';
import { laadParkeerdata } from './parkeerdata.js'; // de echte parkeerplekken, zones en tarieven (docs/ECHTE-DATA-PARKEREN.md)
import { loadFacilities, initFacilities, loadShopPlaces, initShopPlaces, setExtraBuiltWorld, placeWithTiles, FAC } from './facilities.js';
import { setShopSpots, spotsFrom } from './shopspots.js';
import { eigenSpec, findParkingSpot } from './ownedvehicles.js';
import { ensureCountryEdge } from './countryplan.js';
import { warmCountryMaps } from './countrymap.js';
import { Input, lockVerlorenOpentMenu } from './input.js';
import { menuGate, lockLossMayOpen, noteMenuOpened } from './menugate.js';
import { radialIsOpen, closeRadial } from './actionradial.js';
import { initGamepad } from './gamepad.js';
import { initOnscreenKeyboard } from './onscreenkeyboard.js';
import { initTextFields } from './textfield.js';
import { initInputDevice } from './inputdevice.js';
import { skipFrame, frameWorkMs } from './framecap.js';
import { initTouch } from './touch.js';
import { initGlyphs } from './glyphs.js';
import { initA11y } from './a11y.js';
import { isPlayAheadOpen } from './todo.js';
import { isHelpOfferOpen } from './assistlive.js';
import { Player } from './player.js';
import { wisselVoertuig } from './voertuigwissel.js'; // besluit 14: LT + Y wisselt van voertuig
import { World } from './world.js';
import { initCompanion, updateCompanion } from './companion.js';
import { tickRowingCoaches } from './roeicoach.js';
import { PATH_BUILDS_PER_FRAME } from './pathbudget.js';
import { createPopStagger, POP_SLOTS } from './popstagger.js';
import { setSpawnBudget, updateTrafficAI, resolveVehicleBuildingCollision, resolveVehicleVehicleCollisions, manageTrafficPopulation, manageBikePopulation, manageBusPopulation, manageScooterPopulation, manageMotorPopulation, manageBoatPopulation, updateBoatAI, recordContact, checkVehicleWater, spawnHeroCarNear, tickBurningVehicles, setGroundMap } from './vehicle.js';
import { spawnPedestriansNear, updatePedestrians, CITY_CENTRE, ejectPassenger } from './pedestrians.js';
import { updateCombat, updateBullets, gastAanvalUitvoeren, gastSlagLanding, damagePlayer } from './combat.js';
import { takeAnimalHits } from './provinceanimals.js';
import { setCombatEffect } from './combateffect.js';
import { zetWapenHaken, zetGastWapenHaken } from './coopwapen.js';
import { WEAPONS } from './weapons.js';
import { updatePolice } from './police.js';
import { updateTrafficLaw } from './trafficlaw.js';
import { updateOffences } from './offences.js';
import { updateMotorPolice } from './motorpolice.js';
import { updateSchadevrij } from './schadevrij.js'; // #1628
import { updateAanhangers } from './aanhangerlive.js'; // #1628 (B15): een aanhanger achter een trekker of quad
import { initMissions, updateMissions, cancelActiveMission, setMissionHooks } from './missions.js';
import { frameEscalatieTekst, FRAME_ESCALATE_AFTER } from './framesafetekst.js';
import { SOFTLOCK_TEXT } from './softlock.js';
import { initStory, updateStory, updateSoftlock, currentStep, storyBridgeView, storyGateProgress, ensureStoryReadyForCurrentStep } from './story.js';
import { ensureBubbleVoices, warmRemainingVoiceShards } from './linevoice.js';
import { updateStoryBridge } from './storybridgerun.js';
import { updateCareerDebuts } from './careerdebutrun.js';
import { updateRankMoments } from './rankmomentsrun.js';
import { updateBoerStory } from './boerstoryrun.js';
import { initFeatureReveal, updateFeatureReveal } from './featurerevealrun.js';
import { updateTerugkeer } from './terugkeerrun.js';
import { updateRecap, isRecapOpen } from './recapcardrun.js';
import { initGoal, updateGoal, getGoalBeacon, getUserWaypoint } from './goal.js';
import { updateOnboarding } from './onboarding.js';
import { updateContextHints } from './contexthints.js';
import { updateRadioHint } from './radiowielhint.js';
import { updatePractice } from './practice.js';
import { initMotion } from './motion.js';
import { initHud, updateHud, placeLabel } from './hud_panel.js';
import { initGarages, initCountryGarages, updateGarages, tryGarageInteract } from './garages.js';
import { initParkeergarages, updateParkeergarages } from './parkeergarage.js';
import { initHoreca, initCountryHoreca, updateHoreca, tryHorecaInteract } from './horeca.js';
import { getHeroLook, initShops, initCountryShops, updateShops, tryShopInteract, COUNTRY_SHOP_KINDS, getShopsForRender, spawnSharedVehicle, getOwnedEntries } from './shops.js';
import { initSnackMachines, updateSnackMachines, tryMachineInteract } from './snackautomaat.js';
import { tryParkeerpaalInteract } from './parkeerpaal.js'; // de Parkeerpaal: parkeertijd kopen (docs/ECHTE-DATA-PARKEREN.md)
import { initOnderdelen, tryOnderdeelInteract, updateOnderdelen } from './onderdelenlive.js'; // #837: onderdelenjacht
import { initWrakduiken, tryWrakduikInteract } from './wrakduikenlive.js'; // #839: wrakduiken
import { tryStreekuitdaging, updateStreekuitdaging } from './streekuitdaginglive.js'; // #835: Hogelandrit
import { updateStreetLife, tryStreetLifeInteract } from './streetlife.js';
import { tryUitkijk } from './inbraakuitkijklive.js'; // #1401: H bij een inbraak van een medespeler: de bewoner afleiden
import { tryPraatTerug, maybeTalkTip } from './praatteruglive.js'; // golf4-g2: toets 0 groet of spreekt een voorbijganger aan
import { initQuickConsume, tryQuickConsume } from './quickconsume.js';
import { bikeBoost, hourOf } from './streetlifedata.js';
import { wijkProfileAt } from './trafficfleet.js';
import { carTargetFactor, bikeTargetFactor, pedTargetFactor, CENTRE_BIKE_EXTRA } from './trafficrhythm.js'; // G44: verkeer waar het hoort, 's nachts rustig
import { simStreekAt } from './streekat.js'; // G46: dorp en platteland met hun eigen dichtheid (simlagen.js)
import { motorTarget } from './motortraffic.js';
import { updateParkingLots3D } from './parkinglots3d.js';
import { updateMarinas3D } from './marinas3d.js';
import { updateWaterplekken3D } from './waterplekken3d.js';
import { updateDiveFx } from './divefx3d.js'; // onderwaterbeeld van een duiker (#1578)
import { updateThermiek3D } from './thermiek3d.js'; // cumuluswolken boven de thermiekbellen (#1693)
import { updateZeilwimpel3D } from './zeilwimpel3d.js'; // mast, zeilen, wimpel, windstrepen, vlagen en de startlijn (#1636)
import { updateAirfield3D } from './airfield3d.js'; // baanlampen, PAPI, windzak en naamvlaggetjes op de velden (#1635, #1693)
import { updateDuikvondsten } from './duikvondsten.js'; // bodemvondsten en opgeduikte wrakken op de duikplekken (#1578, #1637)
import { updateStreekplekken3D } from './streekplekken3d.js';
import { loadVaarnet, vaarPrefetch } from './vaarload.js';
import { isShopOpen } from './shopui.js';
import { initMapView, updateMapView, isMapOpen } from './mapview.js';
import { initAudio, updateAudio, setMenuAudio, setSfxLinks, setAudioCamera, sampleStats } from './audio.js';
import { updateBanter } from './banter.js';
import { updateNarrative } from './narrative.js';
import { initStoryContact, updateStoryContact } from './storycontact.js';
import { initTheme } from './theme.js';
import { initTrafficLights, updateTrafficLights, trafficSignalsNear, trafficLightPhaseFor } from './trafficlights.js';
import { initRailway, updateRailway, setRailExtraWorld, getTrains, getRoutes, routePoint, zetTreinVanHost, zetTreinenVanHost, setTreinDienst, treinDienstOpties } from './railway.js';
import { updateZeilvaren } from './zeilvaren.js';
import { updateEvenementen } from './evenementenlive.js';
import { updateWerf } from './werflive.js';
import { manageSeaShips } from './zeeschepen.js';
import { updateGolven } from './golven.js';
import { Vehicle as WerfVehicle, getVaarNet as werfVaarNet, spawnBoatOnWater as werfSpawnBoat, isShip as werfIsShip } from './vehicle.js';
import { waterAt as werfWaterAt, waterPolyAt as werfWaterPolyAt } from './waterlevels.js';
import { buildingAt as werfBuildingAt } from './tileplace.js';
import { planVaarRoute as werfPlanRoute } from './vaarnet.js';
// de dingen die de werf van de wereld nodig heeft (werflive.js houdt ze buiten de module zodat een test ze kan nabootsen)
const WERF_ENV = { Vehicle: WerfVehicle, getVaarNet: werfVaarNet, waterAt: werfWaterAt, waterPolyAt: werfWaterPolyAt, buildingAt: werfBuildingAt, planVaarRoute: werfPlanRoute, spawnBoatOnWater: werfSpawnBoat, isShip: werfIsShip };
import { routePenalty } from './evenementen.js';
import { setRouteClosures, getActiveRoute, getRouteAhead } from './routing.js';
let radialStand = { open: false, key: '' }; // #1616: het wiel sluit als de situatie wisselt (holds.js wielVolgt)
setStreamRouteProvider((len) => getRouteAhead(len)); // #1460: de route als hint voor het vooruitladen (streambudget.js streamRank)
let routeSigDone = '';
import { updateStationLife, allStations, shouldPollLiveTrains } from './stationlife.js';
import { createBoard as createStationBoard } from './minigamekit.js';
import { applyCityRoutes, loadLandData } from './corridorrail.js';
import { setFarProps } from './farprops.js';
import { initProvince } from './provinceworld.js';
import { loadRoadNet, setRoadNet } from './roadgraph.js';
import { loadWayfinding, setWayfinding } from './roadsigns/wayfinding.js';
import { ensureSeaRows } from './seatiles.js';
import { buildMovableBridges, addMovableRoads, updateMovableBridges, getMovableBridges } from './movablebridges.js';
import { updateSluizen, getSluizen } from './sluizen.js';
import { updateBridgeHits, resetBridgeDamage, startBridgeCrashDemo, stepBridgeCrashDemo } from './bridgehitworld.js';
import { geoWorkerActive } from './geojobs.js';
import { preloadRoadWorker } from './roadsurface.js';
import { modularPeopleLoaded, preloadModularPeople, init3D, update3D, resize3D, getScene, getRenderer, toggleLightRig, disposeObject, setHoldMaterials, releaseHeldMaterials, setCinematicBatches, warmWaterIndex, setMenuCover, MENU_FRAME_S, refreshRenderScale, terrainReady, canvasFrameCount, prewarmStreamAt, prewarmPending, readyCounts, precompilePrograms, precompileKit, streamPending, scenePace, queueWarmupObject, prewarmBusy, takeWarmupSamples, releaseWarmupSamples, getCamera, getFollowPose, setRouteLinks } from './scene3d.js';
import { programsPending, programsTotal } from './programwarm.js';
import { planPrecompile, runPlanner, stepIdleCompile } from './launchcompile.js';
import { programWatch } from './programwatch.js';
import { catalogPending, setPrewarmBig } from './scene3d/prewarm3d.js';
import { checkFrame } from './blackframe.js';
import { setCameraOverride } from './cinematics.js';
import { setHoldGrass } from './grass.js';
import { noteFrame, startGrace, hideAdvice, classifyGpu, readGpu, dynamicScale, cpuLevel, setQualityPaused, settleQualityScale, noteSimTime } from './gfxprofile.js';
import { updateStreetSigns } from './streetsigns.js';
import { syncMarktSignsLens } from './marktfiets.js';
import { updatePhotoMode, wireFotoKey } from './fotomodusui.js';
import { modalOpen, radialMoetDicht, wielSituatie, wielVolgt, pausedBy } from './holds.js';
import { wisselBezig } from './coophostwissel.js';
import { invariantTick } from './invariantslive.js';
import { initPauseMenu, isPauseMenuOpen, openPauseMenu, closePauseMenu, pauseMenuCover } from './pausemenu.js';
import { aandeel, tegelFoci, nietBijFoci, afstandTotDichtstbij } from './coopfoci.js';
import { wantsOpenSamen, takeOpenSamen, samenGate } from './samenpanel.js';
import { benchmarkPending } from './trailerstate.js';
import { launchPlan, launchKind, skipStartChoice, askLaunchChoice, applyLaunchMode, getLaunchMode, bewaarKeuze, bewaarRol, liveUitnodiging } from './launchchoice.js'; // Alleen of Samen bij elke start (eigenaarsbesluit 21-11)
import { openHoofdmenu, openToestemming, kiesSamenSpel, openUitnodiging, meldUitnodiging, ensureSamenProfile } from './launchchoiceui.js';
import { startMenuAchtergrond } from './menuachtergrond.js';
import { openOnlineStart } from './onlineconsentui.js';
import { openServerbrowser, zetServerbrowserMelding } from './serverbrowserui.js';
import { openVoorLobby, voorTick, voorActief } from './multiplayerprelobbyui.js'; // #1709: de wachtkamer vóór het laden en de overdracht aan de wereld
import { echteSignaler, verborgenIds } from './serverbrowserbron.js';
import { requestOpenSamen } from './samenpanel.js';
import { gateOn, setGate } from './coopgate.js';
import { updateGastLokaal } from './coopgastlokaal.js';
import { heliRingTik } from './heliringwedstrijd.js';
import { initDayNight, updateDayNight, refreshDayNight, DAY_LENGTH_S } from './daynight.js';
import { paceAt } from './clockpace.js'; // G44: de klok loopt niet overal even snel; het vertrekbord rekent met het tempo van nu
import { initCalendar, updateCalendar, today as calendarToday } from './calendarday.js';
import { initCityDay, updateCityDay, updateCityDayGast } from './cityday.js'; // gewone dagen, flashbacks en stadsreacties (#1370, #1371)
import { homeMatchToday as voetbalThuisVandaag, formOfCareer as voetbalVorm } from './voetbalcarriere.js';
import { getCareer as getVoetbalCarriere, subscribe as volgVoetbalCarriere, replaceCareer as vervangVoetbalCarriere, clubPlace as voetbalClubPlek, getClub as getVoetbalClub, loadParkData as loadVoetbalParken, updateDay as updateVoetbalDag, updateBeats as updateVoetbalBeats, zetBezigProbe as zetVoetbalBezig, zetPandIndexProbe as zetVoetbalPandIndex, zetTribuneClaimHaken as zetVoetbalTribuneHaken, stadionVerloren as voetbalStadionVerloren } from './voetbalcarrierelive.js';
import { cardsBusy as voetbalCardsBusy } from './hudcards.js';
import { updateFx3D } from './fx3d.js';
import { updateGore3D } from './gore3d.js';
import { updateKnockFx3D } from './knockfx3d.js';
import { updateGunFx3D } from './gunfx3d.js';
import { initCityProps, updateCityProps } from './cityprops.js';
import { updateMonumentDecor } from './monumentdecor3d.js';
import { initPhone, updatePhone, isPhoneOpen } from './phone.js';
import { initSnelLaden } from './snelladen.js';
import { initSaveGame, updateSaveGame, readSaveInfo, ensureLatestSlot, saveFailReason } from './savegame.js';
import { START_MONEY } from './economy.js';
import { initWeather, updateWeather } from './weather.js';
import { initWorldEvents, updateWorldEvents } from './worldevents.js';
import { initMuggings, updateMuggings, updateMuggingsGast } from './muggings.js';
import { initRoadRage, updateRoadRage } from './roadrage.js';
import { updateClearZones } from './clearzonesweep.js';
import { updateInteriorIsolation, syncInteriorCut } from './interiorisolation.js';
import { updateSpikeStrips3D } from './spikestrips3d.js';
import { tryWeaponDropInteract, updateWeaponDrops3D } from './weapondrops.js';
import { initFlitspaal, updateFlitspaal } from './flitspaal.js';
import { initWildlife, updateWildlife } from './wildlife.js';
import { tickSchaapontvoering } from './schaapontvoeringrt.js';
import { initSkyProps, updateSkyProps, launchSites as balloonLaunchSites } from './skyprops.js';
import { initSikkomFeed, updateSikkomFeed } from './sikkomfeed.js';
import { initPhoneFeed, updatePhoneFeed } from './phonefeed.js';
import { watchJumps, resetJumpWatch, startLoadScreen } from './loadscreen.js';
import { loadHeld, warmGate } from './loadlogic.js';
import { bootErrorText, wereldOntbreekt, WERELD_ONTBREEKT_TEKST, WERELD_DEEL_ONTBREEKT_TEKST } from './loaderror.js';
import { initLoading, setBootPlan, setBootStep, finishLoading, showLoadError, runStartScreen, yieldToPaint, planMenuStart, setLoadingStatus, newGameDifficultyPlan } from './startscreen.js';
import { towState } from './towtrailer.js'; // #1342: de aanhanger van 'Even pinnen' gaat naar de gasten
import { initPigeonMode, updatePigeonMode, updatePigeonCamera, updatePigeonAfterglow, getPigeonPosition } from './pigeonmode.js';
import { initPigeonSpots, updatePigeonSpots, tryPigeonSpotInteract } from './pigeonspots.js';
import { initSideJobs, updateSideJobs, trySideJobInteract } from './sidejobs.js';
import { updateCashVan } from './cashvan.js';
import { initHeliRun, updateHeliRun, tryHeliSpotInteract, updateHeliSpot } from './helirun.js';
import { initBalloonRide, updateBalloonRide, updateBalloonCrafts, tryBalloonBoard } from './balloonride.js'; // de ballon als voertuig (#1377)
import { updateBalloonRide3D } from './balloonride3d.js';
import { updateAmbientAircraft } from './ambientaircraftrun.js';
import { updateAmbientAircraft3D } from './ambientaircraft3d.js';
import { initPadel, updatePadel, tryPadelInteract, updatePadelWorld, padelCamera } from './padel.js';
import { initActivities, isActivityActive, updateActivityGame, tryActivityInteract, updateActivitiesWorld, tickActivitiesGast, activityCamera } from './activities.js';
import { initRadio, updateRadio, updateRadioVehicle, setRadioFound, setRadioGroup, jnOpen } from './radio.js';
import { getSaveSet, unlockAchievement } from './achievements.js';
import { updatePoleVaults } from './fierljep.js';
import { initPostgame, updatePostgame, tryPostgameInteract } from './postgame.js';
import { initStationTravel, tryStationInteract } from './stationtravel.js';
import { initOmmelandFun, updateOmmelandFun, tryOmmelandInteract } from './ommelandfun.js';
import { BEPPE_KIND } from './beppe_garden.js';
import { assignRealSetResolver, assignHeroLookProvider } from './cutscenehost.js';
import { resolveRealSet } from './realsetrun.js'; // cutscenes en binnenmissies spelen in een echt pand (docs/CUTSCENE-INTERIEURS-22-11.md)
import { INTERIOR_KIND, assignInteriorHooks, insideInterior } from './interiors.js'; // echt binnen lopen door de voordeur van panden (#1150)
import { setPortalSource } from './scene3d/cull3d.js';
setPortalSource(insideInterior); // #1460: portaalculling zolang de camera in een interieur is (interiorportals.js, portalcull.js)
import { registerSponsorPanden, linkCareer } from './sponsorpanden.js'; // sponsorpanden van het voetbal in de Bezit-pandindex
import { installBezitInterior } from './bezitinterior.js'; // het beheer van je eigen pand aan de toonbank (#1102)
import { tryAaien, updateAaien } from './aaien.js';
import { tryStraatHandeling } from './streetactionlive.js'; // #1681
import { tryHelpPassant } from './passanthulplive.js'; // #1679
import { tickNpcUit } from './npcinstap.js'; // #1533
import { tickTaxiKomt } from './telefoondienstlive.js'; // #1626
import { tickRonde } from './overlastrondelive.js'; // #1671
import { SIT_KIND, SIT_KIND_STAND } from './sitplay.js'; // zitten op stoelen, banken en bankjes (#1400)
import { tryControle, updateControle } from './kaartjescontrole.js';
import { registerActivityKind, initActivityKinds, interactActivityKinds, tickActivityKinds, tickActivityKindsGast } from './activityhub.js';
import { tryTrainInteract, updateTrainDriving } from './traindrive.js';
import { updateEmergency } from './emergency.js';
import { updateIndicators } from './indicators.js';
import { tryQuickWaypoint } from './snelwaypoint.js'; // #836: T zet of wist je waypoint
import { initAchievementTracker, updateAchievementTracker } from './achievementtracker.js';
import { initOmverrijden } from './omverrijden.js';
import { initBoerderij, boerderijTijd, boerderijKlokNul } from './boerderijlive.js';
import './farmmultiplayerlive.js'; // samen boeren: de maatschap staat in de eigen boerderijopslag
import { initBezit, dayTick as bezitDagTik, getBezit, getIndexNow as getBezitIndexNow, claimOfKey, sendClaim, setStadionVerliesHaak } from './bezitlive.js';
import { setBezitDifficultyProvider } from './bezitdifficulty.js';
// Bezit leest zijn moeilijkheid via difficulty.js: alleen de omzet (incomeFactor, per speler, 0,75 tot 1,25); aankoopprijs en kosten blijven op 1: er is geen prijsoptie (besluit moeilijkheid #1169).
setBezitDifficultyProvider((kind) => (kind === 'income' ? incomeFactor() : 1));
import { onDayReport as bezitOnDayReport, deliverLine as bezitDeliverLine } from './bezitworldhooks.js';
import { deliverDayReport as bezitDeliverRapport } from './holdingreport.js';
import { updateFarmWorkers } from './farmworkers3d.js';
import { updateParcelAmbience } from './parcelambiencelive.js';
import { updateArena3D } from './arenacrowd3d.js';   // publiek, scorebord en vuurwerk in de Euroborg (29-11)
import { updateSnackVans } from './snackvans3d.js';
import { updateChainTrucks } from './chaintrucks3d.js';
import { setSnackFlagProvider } from './snackstory.js';
import { setRolBron } from './loopbaanui.js'; // #1375 #1376 #1377: je rol in de bemanning, het wagenpark of de luchtploeg bij de kaart van het vak
import { crewMijnRol } from './loopbaansamennet.js';
import { setSnackWorkSend, setSnackRankSend, receiveWork as snackReceiveWork, setSnackHandelSend, handelOntvang, handelWeggevallen, handelOpnieuw, setSnackKermisSend, kermisOntvang } from './snacklive.js';
import { rankHook, loopbaanVerdien, setEvenementDag } from './loopbaanlive.js';
import { sendSnackWork, setSnackWorkHandler, sendSnackHandel, setSnackHandelHandler, setSnackHandelPresence, sendSnackKermis, setSnackKermisHandler } from './bezitnet.js';
import { updateHerds } from './herdview3d.js';
import { updatePets } from './pets.js'; // je kat of hond loopt met je mee (V10, #1463)
import { setGateProgress } from './bezitgate.js';
import { updateBezitMarkers } from './bezitmarker3d.js';
import { BOERDERIJ_WERELD_KIND } from './boerderijwereld.js';
import { probe } from './hitchprobe.js';
import { frameBudget, SYS } from './framebudget.js'; // ADR 0075: budget per deelsysteem, gevoed door de probe-secties
import { hitchlog } from './hitchlog.js';
import { trackUnderpass, underpassWatch } from './underpasswatch.js'; // onderdoor-hapering (playtest 19-12): telhaak watch.hitch.onderdoor en een notitie in de haperingenlog
import { camJumpLog } from './camjumplog.js';
import { initSafety, updateSafety } from './safety.js';
import { groepAkkoord, meerSpelers, isGast } from './coopgroep.js';
import { updateCinematics, isCinematicActive, sinceCinematic, setCinematicLinks, setSkipVoteHook, skipCinematicNaAkkoord } from './cinematics.js';
import { getGrenzen } from './gebiedenbronnen.js';
import { initFlavour, updateFlavour } from './flavour.js';
import { updateAtc } from './atc.js';
import { initFlavour3D, updateFlavour3D } from './flavour3d.js';
import { updateStreetEvents } from './streeteventlive.js';
import { updateStreetEvents3D } from './streetevents3d.js';
import { updateVignetten } from './vignettenlive.js'; // levende vignetten op de echte plekken (v077, vignetten.js)
import { updateVignetten3D } from './vignetten3d.js';
import { prepareHomeMap, initHome, updateHome, updateHomeExterior, tryHomeInteract, homeSpawnPoint, parkHeroAtHome, garagePoortToestand } from './home.js';
import { updateDrunk } from './drunk.js';
import { updateHelis } from './heliflight.js';
import { planeKind } from './planeflight.js';
import { aircraftDamageKind } from './aircrafthud.js';
import { aircraftLightKind } from './aircraftlightctl.js';
import { busBoardKind } from './busboard3d.js';
import { busHalteKind } from './bushalte.js';
import { taxiRankKind } from './taxirank.js'; // G49: snelreizen met de taxi vanaf een standplaats
import { treinDienstKind } from './treindienststart.js';
import { busBestuurKind } from './busbestuurhud.js';
import { busInterieurKind } from './businterieur3d.js';
import { bootInterieurKind } from './bootinterieur3d.js';
import { vrachtruimteKind } from './vrachtruimte3d.js';
import { reklameTaxiKind } from './reklametaxi3d.js';
import { shopSignKind } from './shopsigns3d.js';
import { loadBusLines } from './busroutes.js';
import { markeerLijnVanDries } from './vervoer.js';
import { setBusLines, attachToNearestRoad, getBusLines, setLiveBussen } from './vehicle.js';
import { setBusDienst } from './vehicle/buspop.js';
import { maakBusLive, testBron } from './buslive.js';
import { createTrainLive } from './trainlive.js';
import { createServiceSource } from './trainservice.js';
import { laadRooster as laadTreinRooster, codesUit as treinCodes, dayTypeOf as treinDagsoort } from './trainschedule.js';
import { weekdayOf } from './calendar.js';
import { laadDienstregeling } from './echtedienst.js'; // de echte dienstregeling (GTFS, offline): bussen op hun tijd, haltenamen, planner (?perfoff=dienstregeling)
import { zetDagBron, busDienstBron } from './echtedienstlijm.js';
import { laadDrukte, isVakantie, drukte } from './drukte.js'; // echte drukte (NDW/RWS-telgegevens), ?perfoff=drukte
import { tikBusMelding } from './busmelding.js'; // de rustige melding bij de eerste live bus (#922)
import { stapSlaOver } from './simlagen.js';
import { getSimBridge, setSimCarAttach } from './simbridge.js';
import { showFrameError, PED_TARGET, thinTraffic, maintainPedestrians } from './streetpopulation.js';
import { sweepNonFinite } from './finitesweep.js'; // #1065
import { createFrameGuard } from './framesafe.js'; // #1065: één fout in een systeem legt de rest van het beeld niet stil
setSimCarAttach(attachToNearestRoad);
import { scaledTarget, simLevel, nextSimFrame, farAIDist, skipFar, takeDt, keepVehicle } from './simload.js';
import { getSettings, magOnline, onSettingsChange } from './settings.js';
import { runWebCount } from './webcount.js';
import { runAppCount } from './appcount.js';
import { startUpdateControle, updateMelding, updateInstelling } from './updatecheck.js'; // nieuwe versie melden (ADR 0058)
import { isWebBuild } from './downloadlink.js';
import { uitlegGezien, zetUitlegGezien } from './simhud.js';
import { VERSION as SPEL_VERSIE } from './version.js';
import { MODS } from './cheatmods.js';
import { trafficFactor, incomeFactor } from './difficulty.js'; // #1169: Verkeersdrukte per save; incomeFactor voor Bezit
import { makeDip, triggerDip, dipScale, sharedSession } from './gamefeel.js';
import { effectsFor } from './a11ylogic.js';
import { reducedMotion } from './motion.js';
import { initCheats, updateCheats } from './cheats.js';
import { installGpuDiag, isTechInfoOpen } from './gpudiag.js'; // 0.64.1: Technische info (Ctrl+Shift+G)
import { initScrollAanwijzing } from './dsscroll.js'; // 22-11: DS3-scrollbalk, vervaging waar meer inhoud staat
import { updateRegioLeven, setNieuwsBronnen } from './regiolevenrt.js';
import { updateLivingWorld } from './livingworld.js'; // G44: herkenning op straat, radionieuws over wat je deed
import { syncLedger, getLedger } from './finance.js';
import { devWarn } from './devwarn.js';
import { initWasm, wasmStatus } from './wasm/loader.js'; // de Rust-rekenkernen (ADR 0076): asynchroon, bij een fout of ?perfoff=wasm de JS-terugval
import { wasmCalls } from './wasm/graphwasm.js';

initWasm().then(() => { window.__wasm = { status: wasmStatus, calls: wasmCalls }; }); // diagnose: __wasm.status() en de aanroeptellers
import { bindSystem, runLoop } from './systemregistry.js';
import './framesystems.js'; // #1652: the declarations of the registered frame systems

// breakables.js calls these every stream interval (it does not import them)
addPropStreamer(streamTreeProps);
addPropStreamer(streamTrafficLightProps);
addPropStreamer(streamFlitspaalProps);

// What the player can do on the map, as one registry (activityhub.js): each
// module is a kind with its init, interact slot and tick phase.
registerActivityKind({ id: 'activities', init: initActivities, slot: 'act', interact: tryActivityInteract, tickPhase: 'world', tick: updateActivitiesWorld });
registerActivityKind({ id: 'postgame', initPhase: 'late', tickRank: 0, init: initPostgame, slot: 'pre', interact: tryPostgameInteract, tickPhase: 'late', tick: updatePostgame, gastTick: true }); // gastTick: een gast speelt de duels van Jelle op zijn eigen scherm (golf2 p22b)
registerActivityKind({ id: 'sidejobs', initPhase: 'late', tickRank: -1, init: initSideJobs, slot: 'job', interact: trySideJobInteract, tickPhase: 'late', tick: updateSideJobs });
registerActivityKind(planeKind);
registerActivityKind(aircraftDamageKind); // schademodel en schade-indicator van heli en vliegtuig (29-11)
registerActivityKind(aircraftLightKind); // landingslicht (L) en lampjes van heli en vliegtuig (29-11)
registerActivityKind(BOERDERIJ_WERELD_KIND); // je eigen erf, machines en werktuigen in de wereld (#415)
registerActivityKind(busBoardKind);
registerActivityKind(busHalteKind);
registerActivityKind(taxiRankKind);
registerActivityKind(treinDienstKind);
registerActivityKind(busBestuurKind);
registerActivityKind(busInterieurKind);
registerActivityKind(bootInterieurKind); // roef/stuurhut-interieurs van boten (#847)
registerActivityKind(vrachtruimteKind); // laadruimtes en kofferbakken bij open deuren (#847)
registerActivityKind(reklameTaxiKind);
registerActivityKind(shopSignKind);
registerActivityKind({ id: 'ommeland', initPhase: 'early', init: initOmmelandFun, slot: 'uitje', interact: tryOmmelandInteract, tickPhase: 'late', tick: updateOmmelandFun });
registerActivityKind(BEPPE_KIND); // het eerbetoonbankje aan de westgrens (#832)
registerActivityKind(INTERIOR_KIND); // panden die je te voet kunt betreden: winkels, cafés, huizen, kerken ... (#1150)
registerActivityKind({ id: 'aaien', slot: 'uitje', interact: tryAaien, tickPhase: 'world', tick: updateAaien });
registerActivityKind({ id: 'straathandeling', slot: 'uitje', interact: tryStraatHandeling }); // #1681
registerActivityKind({ id: 'overlastronde', tickPhase: 'world', tick: (dt, w) => tickRonde(w, dt) }); // #1671: de Overlastronde
registerActivityKind({ id: 'taxikomt', tickPhase: 'world', tick: (dt, w) => tickTaxiKomt(w) }); // #1626: de gebelde taxi staat er
registerActivityKind({ id: 'npcuitstap', tickPhase: 'world', tick: (dt, w) => tickNpcUit(w, dt) }); // #1533: NPC's stappen zichtbaar uit
registerActivityKind({ id: 'passanthulp', slot: 'uitje', interact: tryHelpPassant }); // #1679: een gevallen voetganger overeind helpen
registerActivityKind(SIT_KIND_STAND); // opstaan gaat vóór elke andere E-handeling (#1400)
registerActivityKind(SIT_KIND); // gaan zitten, na de winkels en voertuigen
registerActivityKind({ id: 'kaartjes', slot: 'uitje', interact: tryControle, tickPhase: 'world', tick: updateControle });

// More life on the water: small paddle and pedal craft make up most of the
// mix (boattypes.js), cheap meshes; Laag keeps a smaller fleet.
// live bussen (#395): buslive.js kiest de opvraag (in Electron de brug van het main-proces, anders
// direct), houdt de stand bij en respecteert de instelling. Zonder netwerk-opvraag in de testruns.
// ?livebus=echt|opname|blok|traag (buslive.js testBron): een beeldrun met de echte bron, het opgenomen antwoord of een geblokkeerde
// of trage bron; alleen met die vlag vraagt een testrun iets op.
const liveBusTest = FLAGS.livebus ? testBron(FLAGS.livebus) : null;
const liveBussenToegestaan = !(DEV || FLAGS.trailer);
const updateArenaCrowd = (world, dt) => { const sc = getScene(); if (sc) updateArena3D(sc, world, dt, getSettings().quality === 'laag' ? 'laag' : getSettings().quality === 'middel' ? 'middel' : getSettings().quality === 'ultra' ? 'ultra' : 'hoog'); };
const busLive = maakBusLive({ ...(liveBusTest || {}), zetBron: setLiveBussen, instellingen: getSettings, toegestaan: () => liveBussenToegestaan || !!liveBusTest });
// live treinen (#1085): het echte rooster (game/trainschedule.json) op de vertrekborden, met de live vertragingen uit trainlive.js (zelfde opzet
// als de bussen: uitzetter liveTreinen in Instellingen, zonder opvraag in de testruns). Zonder rooster houden de stations hun eigen dienst.
let treinRooster = null;
laadTreinRooster().then((r) => { treinRooster = r; });
const treinLive = createTrainLive({ instellingen: getSettings, toegestaan: () => liveBussenToegestaan });
// Anoniem paginatelling (webcount.js, ADR 0055): alleen de webversie op Pages, pas na het laden van de instellingen, één pixel per sessie
if (typeof window !== 'undefined') setTimeout(() => runWebCount(window, getSettings()), 2000);
// Anonieme apptelling (appcount.js, ADR 0059): één opvraag per start van de gedownloade app (desktop, Android), zelfde schakelaar, niet in dev, trailer of de testruns
if (typeof window !== 'undefined') setTimeout(() => runAppCount(window, getSettings(), { dev: DEV, trailer: FLAGS.trailer, web: isWebBuild(window) || SPEL_VERSIE === 'dev' }), 7000);
// Nieuwe versie melden (updatecheck.js, ADR 0058): één leesopvraag naar update/latest.json op GitHub, alleen in de app (niet web, niet in de testruns, niet met de uitzetter uit)
// De instelling wordt pas na ca. 6 s gelezen (niet bij het laden van deze module): wie hem in het startmenu uitzet, vraagt niets op. Uit tijdens
// het spelen wist de melding; weer aan na de start doet de ene opvraag alsnog (updateInstelling, besluit eigenaar 11-12, constitution 4).
const updateOpties = () => ({ huidig: SPEL_VERSIE, dev: DEV, trailer: FLAGS.trailer, web: isWebBuild(window) });
let updateStartGeweest = false;
if (typeof window !== 'undefined') {
  setTimeout(() => { updateStartGeweest = true; startUpdateControle({ ...updateOpties(), instelling: getSettings().updateControle }).catch(() => {}); }, 6000);
  onSettingsChange((s, key) => { if (key === 'updateControle') Promise.resolve(updateInstelling(s.updateControle, updateStartGeweest ? updateOpties() : null)).catch(() => {}); });
}
let updateMeldVolgende = 0;
// De melding komt één keer per versie, rustig, pas na twee minuten spelen (nooit in de eerste minuten van het verhaal)
function tikUpdateMelding(world) {
  if (!world || !world.addMessage || world.time < 120 || world.time < updateMeldVolgende || isCinematicActive()) return; // nooit tijdens een film (updatecheck.js belooft het)
  updateMeldVolgende = world.time + 5;
  try { const t = updateMelding({ gezien: uitlegGezien, zetGezien: zetUitlegGezien }); if (t) world.addMessage(t, 8); } catch (e) { devWarn("main.updateMelding", e); }
}
// De treinen in de wereld volgen hetzelfde rooster als het bord (trainservice.js, railway.js planTreinDienst): de plek komt uit de spelklok. In Samen
// spelen rekent iedereen zonder live vertraging, zodat host en gasten dezelfde treinen op dezelfde plek zien (de vertraging komt uit een eigen opvraag).
const treinDagsoortVan = (w) => treinDagsoort(weekdayOf(calendarToday(w)));
// Echte drukte (drukte.js, docs/ECHTE-DATA-VERKEER.md): het uurverloop uit telgegevens per weekdag, met schoolvakantie. Alleen de spelklok en de speldag tellen
// (een gast leest de dag van de gezamenlijke klok, coopDag), dus iedereen ziet dezelfde drukte; geen bericht erbij. ?perfoff=drukte zet het uit.
laadDrukte();
zetDrukteBron(drukte); // de bezetting van de parkeerplekken volgt het uurverloop van het verkeer (null zonder profielen: geen invloed)
laadDienstregeling();      // zacht: zonder bestand rijden de bussen hun eigen dienst
zetDagBron(calendarToday);
setBusDienst(busDienstBron);
const echtDrukte = (w) => { const d = Number.isInteger(w.coopDag) ? w.coopDag : calendarToday(w); return { weekdag: weekdayOf(d), vakantie: isVakantie(d) }; };
const treinLiveStand = (w) => (w && w.coopRole ? null : treinLive.bron.vertragingen());
const treinDienstBron = createServiceSource({ rooster: () => treinRooster, routes: getRoutes, dagsoort: treinDagsoortVan, klok: (w) => w.clock || 0, stand: treinLiveStand, opties: treinDienstOpties });
setTreinDienst(treinDienstBron);
const treinBord = (world) => {
  if (!treinRooster) return {};
  // alleen opvragen als het gebruikt wordt: niet in Samen spelen en niet ver van elk station (review 22-11)
  const sp = hoofdspeler(world);
  treinLive.tick(shouldPollLiveTrains(world, allStations(), sp.x, sp.y) ? treinCodes(treinRooster) : null);
  const b = treinDienstBron(world);
  return { rooster: treinRooster, dagsoort: treinDagsoortVan(world), live: world.coopRole ? null : treinLive.bron, liveInstelling: getSettings().liveTreinen !== false, dienst: b ? b.dienst : null };
};
zetTuneBron(playerTune); // #1697: the real driving values (model plus the player's tuning) of the vehicle a guest steers go along in 'vparam'
// #1652: the implementations of the registered frame systems (declared in framesystems.js, run with runLoop in frameBody and updateGameplay)
bindSystem('frame', 'syncHostEntities', (w, dt) => syncHostEntities(w, dt));
bindSystem('frame', 'syncExtra', (w, dt) => syncExtra(w, dt));
bindSystem('frame', 'gastTreinNaNet', (w) => gastTreinNaNet(w));
bindSystem('frame', 'takeAnimalHits', (w) => takeAnimalHits(w, damagePlayer));
bindSystem('frame', 'clearHostEntities', () => clearHostEntities(), () => hasHostEntities());
bindSystem('frame', 'clearExtra', () => clearExtra(), () => hasExtra());
bindSystem('frame', 'clearSirenUnits', (world) => { world.coopSirenUnits = null; }, (world) => !!world.coopSirenUnits);
bindSystem('gameplay', 'updateGastLokaal', (w, dt) => updateGastLokaal(w, dt));
bindSystem('gameplay', 'heliRingTik', (w, dt) => heliRingTik(w, dt));
bindSystem('gameplay', 'updateRadio', (w, dt) => updateRadio(dt, w));
bindSystem('gameplay', 'updateCityDayGast', (w, dt) => updateCityDayGast(dt, w));
bindSystem('gameplay', 'updateMuggingsGast', (w, dt) => updateMuggingsGast(dt, w));
bindSystem('gameplay', 'boerderijKlokNul', (world) => { if (world.coopBoerNet !== world.coopNet) { world.coopBoerNet = world.coopNet; boerderijKlokNul(); } }); // 'world' (not w): the field audit (world_eigenaar) counts this writer
bindSystem('gameplay', 'boerderijTijd', (w) => boerderijTijd(w));
bindSystem('gameplay', 'updateWeather', (w, dt) => updateWeather(dt, w));
bindSystem('gameplay', 'refreshDayNight', (w) => refreshDayNight(w));
bindSystem('gameplay', 'updateEvenementen', (w, dt) => updateEvenementen(dt, w, Number.isInteger(w.coopDag) ? w.coopDag : calendarToday(w)));
bindSystem('gameplay', 'updateHomeExterior', (w, dt) => updateHomeExterior(dt, w));
bindSystem('gameplay', 'updateGarages', (w, dt) => updateGarages(dt, w, true));
bindSystem('gameplay', 'tickActivitiesGast', (w, dt) => tickActivitiesGast(dt, w));
bindSystem('gameplay', 'tickActivityKindsGast', (w, dt) => tickActivityKindsGast(dt, w));
bindSystem('gameplay', 'busHalteKind.tick', (w, dt) => busHalteKind.tick(dt, w));
bindSystem('gameplay', 'updateStationLife', (w, dt) => updateStationLife(dt, w, { routes: getRoutes(), point: routePoint, day: calendarToday(w), createBoard: createStationBoard, trains: getTrains().filter((t) => !t.gastWeg), schaal: (86400 / DAY_LENGTH_S) * paceAt(w.clock), driving: gastRijdtMee(w) /* F4n: in the train of the host no departure board over the view */, ...treinBord(w) }));
const boatTarget = () => scaledTarget(getSettings().quality === 'laag' ? 5 : 7);

// 3D (scene3d.js) is the only game view - see ARCHITECTURE.md. The old 2D
// top-down canvas renderer (render2.js, camera2.js) has been fully retired;
// every system that used to have a 2D-only draw path now also has a 3D one.
initLoading();

// The boot screen warms the start area and the shaders before the player gets
// keys, so the first seconds in the world build and link nothing on the main
// thread. A longer boot is the price the owner chose for a smooth start. A test
// or QA run skips it: those start from a script and their timing must stay put.
const WARM_START = FLAGS.warm || !(FLAGS.noattract || FLAGS.storytest || FLAGS.stil || FLAGS.trailer || FLAGS.preview || FLAGS.benchmark || FLAGS.perf || FLAGS.spotsonly || FLAGS.autoplay || FLAGS.menutest);
// opdracht 21-11: the warm-up runs behind the boot screen's bar (the route of a normal start); the menu route of the QA
// and trailer tools has no warm-up, so its bar finishes at the end of the boot as before
const BOOT_WARM_ROUTE = WARM_START && !(FLAGS.attract || FLAGS.menutest || FLAGS.trailer || FLAGS.preview);
const AUDIO_WARM_MS = 5000; // hoogstens zo lang wachten op het decoderen van de geluiden
// the start area's prewarm radius (the cutscene prewarm uses 110 m), the longest
// the boot screen may spend on it before it goes on anyway, and the frame time
// and calm run that count as "warm": a worker result or shader link that lands
// after the boot screen would be exactly the hitch we are trying to remove
const START_WARM_R = 320;
const START_WARM_CALM = 12;
const START_WARM_MAX_FRAME_MS = 50;
// Prestatiebesluit (#553, trend 0.54 -> nu, docs/PERF-TREND-0.54-NAAR-NU.md): het laadscherm
// was door de vaste opwarmbudgetten (25 s + 70 s) tientallen seconden langer dan in 0.54.0.
// Samen mag het voorwarmen (startbuurt, montage, palette) nu hooguit WARM_BOOT_MS duren; de
// montage krijgt wat overblijft, met een eigen bovengrens. Wat niet past, bouwt de film zelf
// gespreid (tegels vastgehouden, gebouwen en gras per frame begroot) en kost geen laadscherm.
const WARM_BOOT_MS = 15000;
const INTRO_WARM_MS = 8000;
const PRECOMPILE_MAX_MS = 12000; // #1046: hoogstens zo lang porties compileren op het laadscherm
const FILM_LICHT_MS = 6000; // hoogstens zo lang wachten tot de programma's van de filmlichtstand gelinkt zijn; de rest linkt tijdens de eerste beelden (was 12 s, #1004)
const CATALOG_WAIT_MS = 3000; // hoogstens zo lang wachten op de vaste variantenlijst en de wachtrij van prewarm3d.js (#1428)
const INTRO_TOUR_MS = 4500;
const INTRO_TOUR_SPOT_MS = 700;

// de titel- en trailerlus (verplaatsen, tick, render): ook de achtergrond van het hoofdmenu (menuachtergrond.js) gebruikt hem, vóór waitForStart
function startEnv(world) {
  if (world.__startEnv) return world.__startEnv;
  const relocate = (x, y) => {
    world.player.x = x;
    world.player.y = y;
    maintainPedestrians(world);
    manageTrafficPopulation(world, { spawnMin: 12 });
    manageBikePopulation(world, { spawnMin: 8 });
    manageBusPopulation(world, { spawnMin: 25 });
    manageScooterPopulation(world, { spawnMin: 8 });
    manageMotorPopulation(world, { spawnMin: 8 });
    manageBoatPopulation(world, { spawnMin: 5 });
  };
  // hitchprobe-secties (t-*): de titel- en trailerlus (dezelfde systemen als de spellus, maar met eigen namen)
  const tick = (dt) => {
    probe.mark('t-voor');
    world.time += dt;
    beginVehicleFrame(world); // #653: de actoren-index van dit frame
    updateAudio(dt, world);
    updateTrafficLights(dt, world);
    probe.mark('t-audio+lichten');
    // perf-r3 (24-11): ook hier het padbudget van de spellus (#804): na een sprong van de trailer of de benchmark bouwden alle nieuwe
    // voertuigen hun pad in hetzelfde beeld op (t-verkeer tot ~100 ms)
    const pathBudget = { left: PATH_BUILDS_PER_FRAME };
    for (const v of world.vehicles) {
      if (v.driver === 'player' || v.isPolice || v.cineTemp) continue;
      if (v.isBoat) updateBoatAI(v, dt, world.map, world, Math.random);
      else {
        updateTrafficAI(v, dt, world.map, world, Math.random, v.aiOpts ? null : { budget: pathBudget });
        resolveVehicleBuildingCollision(v, world.map, dt);
      }
    }
    probe.mark('t-verkeer:ai');
    resolveVehicleVehicleCollisions(world.vehicles, world);
    probe.mark('t-verkeer');
    tickBurningVehicles(world, dt);
    updateRailway(dt, world);
    updateMovableBridges(dt, world);
    updateSluizen(dt, world);
    probe.mark('t-spoor+bruggen');
    updatePedestrians(dt, world);
    probe.mark('t-voetgangers');
    updateWildlife(dt, world);
    probe.mark('t-dieren');
    // in play combat.js expires these; the title screen and trailer only add
    if (world.particles.length) world.particles = world.particles.filter((pt) => pt.until === undefined || pt.until > world.time);
  };
  // the effect pools exist from the title screen on, so their shaders are
  // compiled there and not on the first explosion, shot or splash; the
  // trailer (trailer.js) passes fxDt to play its explosions
  // the street dressing the game streams in around the player (the home's
  // garage and plinth, street furniture, name signs, billboards) also on the
  // title screen, so the menu shows the street as it is in play
  const render = (dt, fxDt = 0) => {
    probe.mark('r-voor'); // hitchprobe: wat er vóór de render-aanroep zat (de spellus of het trailerframe)
    updateHomeExterior(dt, world);
    probe.mark('r-home');
    updateStreetSigns(dt, world, getScene());
    probe.mark('r-signs');
    updateCityProps(dt, world, getScene());
    updateFlavour3D(dt, world);
    updateFx3D(fxDt, world, getScene());
    updateGore3D(fxDt, world, getScene());
    updateKnockFx3D(fxDt, world, getScene());
    updateWeaponDrops3D(fxDt, world, getScene());
    updateSpikeStrips3D(fxDt, world, getScene());
    updateGunFx3D(fxDt, world, getScene());
    update3D(dt, world);
  };
  return (world.__startEnv = { relocate, tick, render });
}

function waitForStart(world, ready) {
  const { relocate, tick, render } = startEnv(world);
  // The start-area warm-up (runBootScreen awaits it before the boot screen goes):
  // prewarm the buildings round the spawn (or the loaded save's position), let the
  // game's own frame work build and upload the roads and street dressing there,
  // then compile the shaders. The boot screen stays up; no work spills into the
  // first seconds of play. "Warm" is not only streamPending(): the frames must be
  // quiet too, so a late worker result (city props, shores, far LOD) or a shader
  // that links on first use is caught here instead of in play. Never longer than
  // START_WARM_SOFT_MS (loadlogic.js), unless the ground, roads and buildings right round the player are still missing (then up to
  // START_WARM_HARD_MS; warmGate in loadlogic.js); a slow machine goes on with a partially warm area.
  const warm = async () => {
    if (!WARM_START) return;
    const hp = hoofdspeler(world);
    const x = hp.x, y = hp.y;
    const t0 = performance.now();
    setBootStep('buurt', 0);
    prewarmStreamAt(x, y, 240, START_WARM_R);
    // the Ommeland placement and the map images run next to this; while they are
    // not done the warm-up keeps going (the frames keep running, so this is not
    // the frozen wait of #750). What does not fit within that limit continues
    // behind the game as before.
    let readyDone = false;
    if (ready) Promise.resolve(ready).then(() => {
      readyDone = true;
      if (window.__loadMarks) window.__loadMarks.background = Math.round(performance.now() - t0);
    }, () => { readyDone = true; });
    else readyDone = true;
    let calm = 0, frames = 0, slowRun = 0, worst = 0, openStart = 0;
    let gate = null, near = 0;
    world.bootWarming = true; // S9: het opstartscherm bedekt het beeld; scene3d bouwt de wegen dan met het sprongbudget
    for (;;) {
      const f0 = performance.now();
      try { tick(1 / 60); render(1 / 60); } catch (e) { console.warn('startgebied voorladen', e); break; }
      const frameMs = performance.now() - f0;
      worst = Math.max(worst, frameMs);
      slowRun = frameMs > START_WARM_MAX_FRAME_MS ? slowRun + 1 : 0;
      frames++;
      const sp = streamPending();
      // #1354: ook shaders, texturen, het verre LOD en de bevolking; S9: ook de tegels die nog niet binnen zijn (data) en de rijen die nog in de kaart moeten (colliders)
      let extraOpen = 0; near = 0; try { const rc = readyCounts(world); extraOpen = rc.data + rc.colliders + rc.gpu + rc.lod + rc.population; near = rc.near || 0; } catch (e) { extraOpen = 0; near = 0; }
      const open = sp.buildings + sp.roads + prewarmPending() + extraOpen + (readyDone ? 0 : 1);
      calm = open === 0 && slowRun === 0 ? calm + 1 : 0;
      // the real progress of the step: what is still to build against what there was, and the calm run at the end
      openStart = Math.max(openStart, open);
      setBootStep('buurt', Math.min(0.95, (openStart ? 0.85 * (1 - open / openStart) : 0.85) + 0.1 * Math.min(1, calm / START_WARM_CALM)));
      gate = warmGate({ elapsedMs: performance.now() - t0, calm, calmNeeded: START_WARM_CALM, near });
      if (gate) break;
      await yieldToPaint();
    }
    world.bootWarming = false;
    if (window.__loadMarks) { window.__loadMarks.warmGate = gate; window.__loadMarks.warmNear = near; }
    // De montage komt meteen na het laadscherm en springt langs een tiental
    // plekken in de stad. Laad en pin hun tegels nu, bouw de gebouwen daar voor
    // (die worden meteen gecompileerd) en compileer daarna de shaders nog eens:
    // de film betaalt dat niet meer met frames van seconden (#804).
    // Gemeten 19-11 (docs/PERF-TREND-0.54-NAAR-NU.md): dit voorrijden van de openingsfilm maakte van een start van
    // ~18 s een start van 36 tot 112 s, bracht het aantal shaderprogramma's van ~100 naar ~480-580 en de heap van
    // 0,8 naar 2-2,8 GB, en is een pleister op de eerste-draw-links van de film, niet de oorzaak. Standaard uit;
    // ?warmfilm zet het terug voor een A/B-meting. De film bouwt zijn plekken zelf gespreid (cine-batches).
    if (FLAGS.warmfilm && !world.loadedFromSave) {
      try {
        const opening = await import('./intromontage.js');
        // #738/#804: de vaste opening-assets (acteurs, keuken, props) één keer via de
        // bestaande warm-upqueue bouwen en in beide lichtstanden compileren.
        if (opening.prepareOpeningWarm) queueWarmupObject(() => opening.prepareOpeningWarm());
        const spots = opening.introShotPoints(world);
        if (spots.length) {
          setBootStep('openingsbeelden', 0);
          const tIntro = performance.now();
          let tilesIn = !(world.map && world.map.registerShots);
          if (!tilesIn) {
            Promise.resolve(world.map.registerShots(spots.map((p) => ({ at: [p.x, p.y] })), { radius: 350 }))
              .then(() => { tilesIn = true; }, () => { tilesIn = true; });
          }
          for (const p of spots) prewarmStreamAt(p.x, p.y, 180, 170);
          // Eén deadline voor het hele intro-voorrijden: op een trage machine
          // mag dit blok niet oplopen tot minuten; de tour krijgt wat overblijft.
          const introDeadline = Math.min(performance.now() + INTRO_WARM_MS, Math.max(t0 + WARM_BOOT_MS, performance.now() + 2500));
          // Reserve tijd voor de tour: anders gebruikt de prewarm-lus op een
          // trage machine het hele budget en slaat de tour (en dus het
          // voorbereiden van de film) over.
          const warmEnd = Math.max(performance.now(), introDeadline - INTRO_TOUR_MS);
          while (performance.now() < warmEnd) {
            const f0 = performance.now();
            try { tick(1 / 60); render(1 / 60); } catch (e) { console.warn('openingsbeelden voorladen', e); break; }
            worst = Math.max(worst, performance.now() - f0);
            frames++;
            const queue = world.map && world.map.tileQueue && world.map.tileQueue.items ? world.map.tileQueue.items.length : 0;
            if (tilesIn && queue === 0 && prewarmPending() === 0 && !prewarmBusy()) break;
            await yieldToPaint();
          }
          // De opening-assets (acteurs, keuken, duiven, props) worden pas in
          // de film gebouwd. Teken ze hier één keer echt, onder beide
          // lichtstanden: compileren alleen zet de shader-uniforms nog niet,
          // en dat is precies de eerste-draw-piek in de film (#804).
          // Rijd de montageplekken ook op straathoogte af: perrons, spoor,
          // water en museuminrichting worden pas bij die cuts gebouwd, en
          // hun eerste draw kost anders honderden ms in de film (#804).
          try {
          setHoldMaterials(true);
          setHoldGrass(true);
            const tourEnd = Math.min(performance.now() + INTRO_TOUR_MS, introDeadline);
          for (const p of spots) {
          if (performance.now() >= tourEnd) break;
          setCameraOverride(world, { position: { x: p.x + 14, y: p.y + 14, z: 24 }, lookAt: { x: p.x, y: p.y, z: 2 }, fov: 62, cut: true });
            // Kort per plek: alle tien de plekken moeten aan bod komen (museum en ring staan achteraan; die cuts gaven anders nog 700 ms shaderpieken).
            const stop = Math.min(tourEnd, performance.now() + INTRO_TOUR_SPOT_MS);
          let n = 0;
          while (performance.now() < stop && n < 70) {
          try { tick(1 / 60); render(1 / 60); } catch (e) { break; }
          n++;
          const sp = streamPending();
          if (n > 8 && sp.buildings + sp.roads === 0 && prewarmPending() === 0 && !prewarmBusy()) break;
          await yieldToPaint();
          }
          }
          setCameraOverride(world, null);
          if (window.__loadMarks) window.__loadMarks.introTour = Math.round(performance.now() - tIntro);
          } catch (e) { console.warn('montage-tour', e); }

          {
            let warmGroup = null, sc = null, vorigeOverride = null, ok = false;
            try {
              const tPal = performance.now();
              warmGroup = opening.prepareOpeningWarm();
              if (window.__loadMarks) window.__loadMarks.introPaletteBuild = Math.round(performance.now() - tPal);
              sc = getScene();
              if (warmGroup && sc) {
                vorigeOverride = world.cameraOverride;
                const speler = hoofdspeler(world);
                const px = speler.x, py = speler.y;
                warmGroup.position.set(px + 8, 0, py + 8);
                sc.add(warmGroup);
                setCameraOverride(world, { position: { x: px + 15, y: py + 15, z: 9 }, lookAt: { x: px + 8, y: py + 8, z: 1 }, fov: 55, cut: true });
                const tDraw = performance.now();
                for (let f = 0; f < 1; f++) { tick(1 / 60); render(1 / 60); }
                toggleLightRig();
                for (let f = 0; f < 1; f++) { tick(1 / 60); render(1 / 60); }
                if (window.__loadMarks) window.__loadMarks.introPaletteDraw = Math.round(performance.now() - tDraw);
                toggleLightRig();
                ok = true;
              }
            } catch (e) { console.warn('opening-assets tekenen', e); }
            finally {
              if (sc && warmGroup) { try { sc.remove(warmGroup); } catch (e) { devWarn('main', e); } }
              setCameraOverride(world, vorigeOverride || null);
              if (ok) world.__openingWarm = warmGroup;
            }
          }
            // Ook de warm-up-palette (voertuigen, voetgangers, dieren, effecten)
            // één keer tekenen: de eerste auto of explosie na de film is dan
            // geen eerste draw meer.
            {
              let warmSamples = null, sc2 = null, vorigeOverride2 = null, ok = false;
              try {
                warmSamples = takeWarmupSamples();
                sc2 = getScene();
                if (warmSamples && sc2) {
                  vorigeOverride2 = world.cameraOverride;
                  const speler2 = hoofdspeler(world);
                  const px2 = speler2.x, py2 = speler2.y;
                  warmSamples.position.set(px2 - 8, 0, py2 - 8);
                  sc2.add(warmSamples);
                  setCameraOverride(world, { position: { x: px2 - 15, y: py2 - 15, z: 9 }, lookAt: { x: px2 - 8, y: py2 - 8, z: 1 }, fov: 55, cut: true });
                  for (let f = 0; f < 1; f++) { tick(1 / 60); render(1 / 60); }
                  toggleLightRig();
                  for (let f = 0; f < 1; f++) { tick(1 / 60); render(1 / 60); }
                  toggleLightRig();
                  ok = true;
                }
              } catch (e) { console.warn('warm-samples tekenen', e); }
              finally {
                if (sc2 && warmSamples) { try { sc2.remove(warmSamples); } catch (e) { devWarn('main', e); } }
                setCameraOverride(world, vorigeOverride2 || null);
                if (!ok && warmSamples) { try { disposeObject(warmSamples); } catch (e) { devWarn('main', e); } warmSamples = null; }
                world.__warmSamples = ok ? warmSamples : null;
              }
            }
          setBootStep('openingsbeelden', 0.95);
          if (window.__loadMarks) {
            window.__loadMarks.introTiles = spots.length;
            window.__loadMarks.introWarm = Math.round(performance.now() - tIntro);
          }
        }
      } catch (e) { console.warn('openingsbeelden voorladen', e); }
    }
    if (window.__loadMarks) window.__loadMarks.startWarm = Math.round(performance.now() - t0);
    setBootStep('shaders', 0);
    // Nieuw spel: de film volgt meteen. Zijn nacht- en dageraadlicht (de lichtset aan) linkte tot nu toe pas bij de cuts,
    // synchroon (40 tot 132 programma's, haperingen van 360 tot 1133 ms). Liever langer laden dan haperen (besluit eigenaar
    // 20-11, #985): compileer de scène ook in de andere lichtstand en wacht tot alles gelinkt is, hoogstens FILM_LICHT_MS.
    // Een opgeslagen spel heeft geen film en betaalt dit niet; ?perfoff=filmlicht zet het uit voor een A/B-meting.
    const metFilm = !world.loadedFromSave;
    // #1046: in porties van 4 ms met een beeld ertussen (de voortgang loopt echt) in plaats van één blokkerende aanroep van seconden;
    // wat na PRECOMPILE_MAX_MS overblijft, compileert in het spel zelf per frame (stepIdleCompile). ?perfoff=compileporties = de oude aanroep.
    let compiled;
    if (perfOff('compileporties')) compiled = precompilePrograms({ filmLicht: metFilm });
    else {
      const r = await runPlanner(planPrecompile(precompileKit(), { filmLicht: metFilm }), { maxMs: PRECOMPILE_MAX_MS, yieldFn: yieldToPaint, onProgress: (p) => setBootStep('shaders', 0.2 * p) });
      compiled = r.ms;
      if (window.__loadMarks) window.__loadMarks.compileRest = r.rest;
    }
    // the compile step is the first fifth of the bar; the rest is the link wait, where the
    // programs that are ready against all of them are the real progress (opdracht 21-11)
    setBootStep('shaders', 0.2);
    const shaderTotal = programsTotal(getRenderer());
    const shaderVoortgang = () => { const n = programsPending(getRenderer()); setBootStep('shaders', Math.min(0.97, 0.2 + 0.77 * (shaderTotal ? 1 - n / shaderTotal : 1))); return n; };
    if (metFilm) {
      const tLicht = performance.now();
      // #1428: tijdens deze wacht lopen de beelden door, zodat de vaste variantenlijst (prewarm3d.js) tegelijk linkt in plaats van erna
      setPrewarmBig(true);
      while (performance.now() - tLicht < FILM_LICHT_MS && (shaderVoortgang() > 0 || catalogPending())) {
        try { tick(1 / 60); render(1 / 60); } catch (e) { devWarn('main', e); break; }
        await yieldToPaint();
      }
      setPrewarmBig(false);
      if (window.__loadMarks) window.__loadMarks.filmLicht = Math.round(performance.now() - tLicht);
    }
    else shaderVoortgang();
    // #1428: de vaste variantenlijst (scene3d/variantcatalog3d.js: schaduwdiepte-programma's van de eerste minuut) en wat de scan nog in de wachtrij
    // heeft, gaat vóór het spel af: anders linken ze in de eerste seconden synchroon bij het tekenen. Beeld voor beeld, hoogstens CATALOG_WAIT_MS.
    {
      const tCat = performance.now();
      setPrewarmBig(true);
      while (performance.now() - tCat < CATALOG_WAIT_MS && catalogPending()) {
        try { tick(1 / 60); render(1 / 60); } catch (e) { devWarn('main', e); break; }
        await yieldToPaint();
      }
      setPrewarmBig(false);
      if (window.__loadMarks) window.__loadMarks.variantlijst = Math.round(performance.now() - tCat);
    }
    // the sounds decode in the background since initAudio; wait for them here (the sound is part of the start), within a bound
    if (sampleStats()) {
      const tGeluid = performance.now();
      setBootStep('geluid', 0);
      // alleen de eager-klanken (de rest decodeert lui, #804): wachten op alle sleutels liep elke start de volle AUDIO_WARM_MS leeg
      const klaar = () => { const st = sampleStats(); return !st || st.ready; };
      const voortgang = () => { const st = sampleStats(); return st && st.eagerGoal ? st.eagerDone / st.eagerGoal : 0; };
      while (performance.now() - tGeluid < AUDIO_WARM_MS && !klaar()) {
        setBootStep('geluid', Math.min(0.95, voortgang()));
        await yieldToPaint();
      }
      if (window.__loadMarks) window.__loadMarks.geluid = Math.round(performance.now() - tGeluid);
    }
    // the last step: the first frames are drawn by the start screen, which then fills the bar
    programWatch.markStart(); // #1008: vanaf hier telt elk nieuw shaderprogramma als 'na de start' (technische info)
    startGrace(30000); // #1046: de opening telt de eerste 30 s niet als trage GPU (geen renderschaalwissel midden in de film)
    setBootStep('beeld', 0);
    if (window.__loadMarks) {
      window.__loadMarks.shaders = Math.round(compiled);
      window.__loadMarks.warmWorstFrame = Math.round(worst);
      if (frames) window.__loadMarks.warmFrames = frames;
    }
  };
  return runStartScreen(world, { render, relocate, tick, ready, warm });
}

let bridgeDemoT = 0, bridgeDemoDone = false; // ?brugbotsing

const input = new Input();

// load timeline (ms since navigation) for perf runs: window.__loadMarks
const loadMarks = window.__loadMarks = {};
const markLoad = (k) => { loadMarks[k] = Math.round(performance.now()); };
let tileWorldStats = null;

// De startvraag (launchchoice.js): bij elke start de keuzekaart Alleen of Samen, geen naamscherm. Alleen kiest het enkelspelerpad
// zonder netwerk; Samen vraagt de eerste keer de kaart met naam en akkoord (of alleen het akkoord als dat is ingetrokken) en
// daarna Een spel openen of Meedoen. Een testrun (vlaggen hieronder) en ?startkeuze=alleen slaan de kaart over.
let onlineVraag = null;
function launchChoiceDeps(plan) {
  return {
    plan,
    settings: () => getSettings(),
    naam: () => openOnlineStart({ terug: true }),
    keuze: (index) => openHoofdmenu({ index, moeilijkheid: newGameDifficultyPlan() }), // taak 5b: Nieuw spel vraagt de moeilijkheid boven de levende stad
    toestemming: () => openToestemming(),
    // Samen spelen (docs/COOP-LOBBY-FLOW.md): eerst de Serverbrowser (lijst, Hosten, Join met code), dan pas het savegame, dan de wachtkamer.
    sessie: () => openServerbrowser({ maakSignaler: echteSignaler, verborgen: verborgenIds(), rtc: true, direct: !!(window.gdeDesktop && window.gdeDesktop.isDesktop) }),
    opslag: (rol, keuze) => kiesSamenSpel(rol, keuze, { moeilijkheid: newGameDifficultyPlan() }),
    // #1709: met een keuze van de Serverbrowser opent de wachtkamer vóór het laden (de wereld laadt intussen door); zonder keuze (oude aanroep) de wachtkamer in het spel
    samen: (rol, keuze) => {
      if (keuze && typeof keuze === 'object' && keuze.soort) return openVoorLobby(keuze, { onTerug: (melding) => { if (melding) zetServerbrowserMelding(melding); } });
      requestOpenSamen(rol === 'host' ? { rol: 'host', gate: true, keuze } : { rol: 'gast', gate: true, lijst: rol === 'lijst', keuze });
      return true;
    },
    uitnodiging: (invite) => openUitnodiging(invite),
    bewaar: (modus) => bewaarKeuze(modus),
    bewaarRol: (rol) => bewaarRol(rol),
  };
}
function beginOnlineStartQuestion() {
  if (!onlineVraag) {
    const testmodus = launchKind(FLAGS) !== 'player';
    const invite = testmodus ? null : FLAGS.kamer;
    if (invite) clearKamerParam();
    const plan = launchPlan(getSettings(), { testmodus, vlag: FLAGS.startkeuze, benchmark: launchKind(FLAGS, { benchmarkPending: benchmarkPending() }) === 'benchmark', invite });
    onlineVraag = askLaunchChoice(launchChoiceDeps(plan)).then((modus) => { applyLaunchMode(modus); return modus; });
  }
  return onlineVraag;
}
// Desktop-deeplink (gde://join?kamer=XXXXX-XXXXX) terwijl het spel al draait: nooit zelf verbinden. In het spel pauzeert het en
// vraagt het eerst (liveUitnodiging); anders alleen de code. De link bij een koude start loopt via ?kamer= en de vraagkaart hierboven.
function koppelUitnodigingen(world) {
  if (typeof window !== 'undefined' && window.gdeDesktop && typeof window.gdeDesktop.onInvite === 'function') {
    window.gdeDesktop.onInvite((code) => {
      if (launchKind(FLAGS) !== 'player' || voorActief()) return;
      liveUitnodiging(launchPlan(getSettings(), { invite: code }).invite, {
        kanNu: () => !!world && document.body.classList.contains('game-started') && !document.getElementById('online-start') && !document.getElementById('load-screen') && !isCinematicActive() && !world.pendingRespawn,
        pauze: () => { if (!isPauseMenuOpen()) openPauseMenu(); },
        vraag: (invite) => openUitnodiging(invite),
        profiel: () => ensureSamenProfile(),
        bezet: () => { stopSoloHost(world); return !!world.coopNet; },
        // hetzelfde als de start vanuit het hoofdmenu hierboven (wantsOpenSamen), maar meteen: de speler zei net ja
        ga: (keuze) => { closePauseMenu(); requestOpenSamen({ rol: 'gast', keuze }); takeOpenSamen(); openPauseMenu('samen'); },
        meld: meldUitnodiging,
      }).catch((e) => devWarn('main', e));
    });
  }
}

// #749: de boot als geheel heeft een uiterste grens. Tijdens de boot zijn de tegel-grenzen
// ruim maar begrensd (game/js/tilestore.js: 60 s per read en 60 s per decode, dus één koude
// tegel kan samen ~120 s kosten). De ladder is daarom: boot-tegelgrens (60/60 s) <
// MAP_LOAD_MS (150 s) < BOOT_WATCHDOG_MS (180 s). Zo loopt een langzame koude schijf niet
// stuk op de tegel-stap (de harde grens rond loadTileWorld) en blijft de wachter de
// buitenste grens in plaats van een tweede, scherpere deadline (#582, #749). De wachter
// meldt het na 180 zichtbare seconden met de laatste loadmarker en een herlaadknop. Tijd in
// een verborgen venster telt niet: daar staat rAF stil (Electron met backgroundThrottling,
// #656) en de boot hervat vanzelf als het venster terug is.
const BOOT_WATCHDOG_MS = 180000;
const MAP_LOAD_MS = 150000;
const TERRAIN_READY_MS = 60000;
const FACADES_WAIT_MS = 20000; // gevelgegevens zijn optioneel: blijft een bestand hangen, dan start het spel met de schatting
let bootWatchdog = 0;
let bootWatchdogCleanup = null;
let bootFinished = false;

function stopBootWatchdog() {
  bootFinished = true;
  if (bootWatchdog) { clearTimeout(bootWatchdog); bootWatchdog = 0; }
  if (bootWatchdogCleanup) { bootWatchdogCleanup(); bootWatchdogCleanup = null; }
}

function showBootFailure(msg) {
  showLoadError(msg);
  const box = document.querySelector('#loading .bt-load') || document.getElementById('loading');
  if (!box || document.getElementById('boot-reload')) return;
  // P28: een echte knop van het ontwerpsysteem, onder de foutregel in het laadblok (de eerdere witte knop stond bovenaan
  // het scherm, onder de schermvullende .bt-laag en was wit op papier)
  const knop = document.createElement('button');
  knop.id = 'boot-reload';
  knop.type = 'button';
  knop.className = 'ds-z-knop';
  knop.textContent = 'Opnieuw laden';
  knop.addEventListener('click', () => { try { location.reload(); } catch (e) { devWarn('main', e); } });
  const doel = box.querySelector('.bt-load') || box;
  const rij = document.createElement('div');
  rij.className = 'ld-knoppen';
  rij.appendChild(knop);
  doel.appendChild(rij); // onder de foutregel, boven de schermvullende laag
  // UI versie 2: een tweede, rustige knop om de foutregel te kopiëren voor een melding (er wordt niets verstuurd)
  const kopie = document.createElement('button');
  kopie.id = 'boot-kopie';
  kopie.type = 'button';
  kopie.className = 'ds-z-knop ds-z-knop--secundair';
  kopie.textContent = 'Kopieer fout';
  kopie.addEventListener('click', () => {
    const regel = (document.querySelector('#loading .ld-status') || {}).textContent || String(msg || '');
    try { Promise.resolve(navigator.clipboard.writeText(regel)).then(() => { kopie.textContent = 'Gekopieerd'; }, () => { kopie.textContent = 'Niet gelukt'; }); } catch (e) { kopie.textContent = 'Niet gelukt'; }
  });
  rij.appendChild(kopie);
  if (knop.focus) knop.focus();
}

if (typeof window !== 'undefined') window.__gdeBootFout = showBootFailure; // P28: de beeldservice (scripts/beeld p28-bootfout) toont zo de foutkaart

function armBootWatchdog() {
  let seenMs = 0; // zichtbare tijd sinds de boot begon
  let visibleSince = document.hidden ? 0 : performance.now();
  const visibleNow = () => seenMs + (visibleSince ? performance.now() - visibleSince : 0);
  const onVisibility = () => {
    const nu = performance.now();
    if (document.hidden) { if (visibleSince) { seenMs += nu - visibleSince; visibleSince = 0; } }
    else if (!visibleSince) visibleSince = nu;
  };
  document.addEventListener('visibilitychange', onVisibility);
  bootWatchdogCleanup = () => document.removeEventListener('visibilitychange', onVisibility);
  const plan = (ms) => {
    bootWatchdog = setTimeout(check, Math.max(1000, ms));
    if (bootWatchdog && typeof bootWatchdog.unref === 'function') bootWatchdog.unref();
  };
  const check = () => {
    bootWatchdog = 0;
    if (bootFinished) return;
    // De kaart met naam en akkoord is geen hapering: zolang die openstaat telt de
    // wachter niet door en krijgt de speler na het invullen weer de volle tijd.
    // #1717: ook de Serverbrowser en de wachtkamer vóór het laden (#voorlobby) zijn wachten op de speler, geen hapering
    if (document.getElementById && (document.getElementById('online-start') || document.getElementById('voorlobby') || document.getElementById('serverbrowser'))) {
      seenMs = 0; visibleSince = document.hidden ? 0 : performance.now();
      plan(BOOT_WATCHDOG_MS);
      return;
    }
    const gezien = visibleNow();
    if (gezien < BOOT_WATCHDOG_MS) { plan(Math.min(5000, BOOT_WATCHDOG_MS - gezien)); return; }
    const mark = Object.entries(loadMarks).sort((a, b) => b[1] - a[1])[0];
    console.warn(`boot-wachter: na ${Math.round(gezien / 1000)} s zichtbaar laden nog niet klaar; laatste marker: ${mark ? `${mark[0]} (${mark[1]} ms)` : 'geen'}`);
    showBootFailure('Het laden duurt te lang. Controleer je verbinding en probeer het opnieuw.');
  };
  plan(BOOT_WATCHDOG_MS);
}

// #749: één boot-stap met een harde grens. Zonder `onTimeout` verwerpt hij (zichtbaar in
// het laadscherm via boot().catch); met `onTimeout` gaat de boot door en waarschuwt die.
function withDeadline(p, ms, wat, onTimeout = null) {
  return new Promise((resolve, reject) => {
    let klaar = false;
    const timer = setTimeout(() => {
      klaar = true;
      if (onTimeout) { onTimeout(); resolve(null); return; }
      reject(Object.assign(new Error(`${wat} duurde te lang (${Math.round(ms / 1000)} s)`), { timeout: true }));
    }, ms);
    if (timer && typeof timer.unref === 'function') timer.unref();
    Promise.resolve(p).then((v) => { if (!klaar) { klaar = true; clearTimeout(timer); resolve(v); } },
      (e) => { if (!klaar) { klaar = true; clearTimeout(timer); reject(e); } });
  });
}

async function boot() {
  window.__gdeBoot = true; // P28: de wachter in index.html ziet dat de modules geladen zijn
  if (typeof window.__gdeBootGezien === 'function') window.__gdeBootGezien();
  markLoad('boot');
  // Slot store & scope were already initialized by boot.js before main.js was dynamically imported;
  // awaiting here ensures readiness even if a test or dev tool loads main.js directly.
  try { await activateBootScope(); } catch (e) { console.warn('slot-opslag starten mislukt', e); }
  // opdracht 21-11: the bar knows every step of the start from the first moment; it is full only when the last one is done
  setBootPlan({ warm: BOOT_WARM_ROUTE, openings: !!FLAGS.warmfilm, geluid: !(FLAGS.stil && !FLAGS.audiograf) });
  setBootStep('kaart', 0);
  // #749: de boot als geheel heeft een uiterste grens (zie armBootWatchdog)
  armBootWatchdog();
  // the geometry worker loads its modules while the map downloads
  geoWorkerActive();
  preloadRoadWorker();
  installGpuDiag();
  initScrollAanwijzing();
  initA11y();
  initGlyphs();
  initTheme();
  // the map comes from .gdt tiles (world/, js/tileworld.js); a build without
  // them (the dev server) gets stad.json alone: roads, rails, the hand-made buildings
  const onMapProgress = (f) => setBootStep('kaart', Math.min(0.95, f));
  // the province's layer (index-provincie.json, F2) and the proefstrook's
  // (index-corridor.json) name the places and stream their tiles in
  // (provinceworld.js). The province's tiles win.
  const extra = [{ name: 'index-provincie.json' }, { name: 'index-corridor.json' }];
  // Start independent static datasets and modular people rigs in parallel with tile loading.
  const facilities = loadFacilities('stad.json').catch(() => null);
  const parkeren = laadParkeerdata().catch(() => null); // klein (ca. 0,4 MB), leest alleen de eigen spelmap; zonder dit bestand blijft het spel bij de verzonnen plekken
  const shopPlaces = loadShopPlaces('stad.json').catch(() => null);
  loadVoetbalParken().catch(() => 0); // de voetbalparken voor de carrière (#1117, klein, een terugval zonder)
  preloadModularPeople();
  // #749: een bron die nooit antwoordt mag de boot niet oneindig laten wachten; de
  // tegel-time-outs staan tijdens de boot uit (#582), dus deze stap krijgt zijn eigen grens.
  // the baked ground comes with the tiles (world/terrain.bin); without that file
  // the geometry worker builds it as before
  const tiles = await withDeadline(loadTileWorld('world/', { onProgress: onMapProgress, extra, parts: !perfOff('tegeldelen'), prep: !perfOff('werkerbouw'), terrainCache: true, deferFacades: true }), MAP_LOAD_MS, 'tegels laden');
  if (wereldOntbreekt({ tiles, version: SPEL_VERSIE })) throw new Error(WERELD_ONTBREEKT_TEKST); // P28 (B11): een verpakte bouw start niet stil met de ontwikkelkaart
  const corridor = !!tiles;
  if (tiles) setWorldTiles(tiles.world.tilesId); // #269: Samen spelen refuses a guest with another world build (also another relief)
  if (tiles && FLAGS.vlakbruggen) tiles.world.streamProfiles = false;
  const layers = (tiles && tiles.index.layers) || {};
  const corLayer = (layers.provincie && layers.provincie.global ? layers.provincie : null) || layers.corridor;
  if (corLayer && corLayer.global) setWorldPlaces(corLayer.global.places);
  setHorizonTiles(tiles ? tiles.index.tiles : null); // #1320: de bomen per tegel voor het verre bos
  setRegionData(corLayer && corLayer.global, tiles ? (x, y) => { const [i, j] = tileIndexOf(x, y); return !!tiles.index.tiles[tileKey(i, j)]; } : null);
  const inCorridor = (x, y) => { const [i, j] = tileIndexOf(x, y); const t = tiles.index.tiles[tileKey(i, j)]; return !!t && !!(t.flags & 4); };
  if (corridor && tiles) { setExtraBuiltWorld(inCorridor); setRailExtraWorld(inCorridor); }
  if (tiles) initProvince(tiles);
  // the tiles' car roads for the GPS and the police (roadgraph.js), read while the rest loads
  const roadsFile = layers.provincie && layers.provincie.global && layers.provincie.global.roadsFile;
  if (tiles && roadsFile) loadRoadNet('world/', roadsFile).then((r) => r && setRoadNet(r));
  // de bewegwijzering, gerouteerd bij het bouwen (scripts/world/build_wegwijzers.mjs, docs/BEWEGWIJZERING.md); zonder bestand geen wegwijzers
  if (tiles) loadWayfinding('world/').then((b) => b && setWayfinding(b));
  // the real bus lines for the buses' routes, boards and next stop (busroutes.js, #80, #160)
  const busFile = layers.provincie && layers.provincie.global && layers.provincie.global.busFile;
  if (tiles && busFile) loadBusLines('world/', busFile).then((l) => setBusLines(markeerLijnVanDries(l)));
  // de bron voor de live bussen is bij het opstarten al aan vehicle.js gegeven (buslive.js, #395)
  // the city's train routes on over the layer's track, the countryside's rails, turbines and pylons (corridorrail.js)
  const landData = corLayer && corLayer.global ? loadLandData('world/', corLayer.global.landFile) : null;
  zetVoetbalBezig(voetbalCardsBusy);
  zetVoetbalTribuneHaken({ lookup: claimOfKey, send: sendClaim });
  setStadionVerliesHaak(voetbalStadionVerloren);   // het stadionpand claimen in een sessie met meer spelers (#1113, bezitcoop.js)
  zetVoetbalPandIndex(() => { const ix = getBezitIndexNow(); return ix ? ix.buildings : null; });   // het sponsorpand uit de Bezit-pandindex, zodra die geladen is (voetbalbezit.js)
  const map = tiles ? tiles.world : await withDeadline(loadMap('stad.json', onMapProgress), MAP_LOAD_MS, 'kaart laden');
  tileWorldStats = tiles ? tiles.store : null;
  markLoad('map');
  // the waterway network's fixes and route graph (#184), small files read while the rest loads
  loadVaarnet(map);
  const land = await landData;
  applyCityRoutes(map, land);
  setFarProps(land);
  initFacilities(map, await facilities);
  initShopPlaces(map, await shopPlaces);
  await parkeren;
  setShopSpots(spotsFrom(FAC.all)); // a building's shopfront follows the real shop in it (#156)
  markLoad('ommeland');
  setBootStep('kaart', 1);
  prepareHomeMap(map);
  planMenuStart(map); // the menu's first viewpoint and its tiles load next to the rest of the boot (#380)
  setBootStep('wereld', 0.3);
  await yieldToPaint();
  await withDeadline(tiles ? tiles.facadesReady : facadeDataReady(), FACADES_WAIT_MS, 'gevelgegevens', () => {});
  markLoad('prepared');
  init3D(map);
  await Promise.race([modularPeopleLoaded(), new Promise((r) => setTimeout(r, 8000))]);   // de nieuwe mensen zijn er voordat de wereld mensen bouwt
  resize3D();
  markLoad('init3D');
  setBootStep('wereld', 0.8);
  // the map-edge layout (~0.3 s) during loading, not on the first trip out;
  // after init3D, which sets the country bounds it measures from
  ensureCountryEdge(map);
  setGroundMap(map);
  markLoad('countryEdge');
  setBootStep('systemen', 0);
  await yieldToPaint();
  window.addEventListener('resize', resize3D);

  // every game starts at home: outside the lobby of Tammo and Tessa's flat
  // (home.js), the Escapade in the garage
  const spawn = homeSpawnPoint();
  const sx = spawn.x, sy = spawn.y;
  const player = new Player(sx, sy);
  player.angle = spawn.angle;

  const world = new World(map, input, player);
  if (tileWorldStats) tileWorldStats.onBroken = () => { try { world.addMessage(WERELD_DEEL_ONTBREEKT_TEKST, 12); } catch (e) { devWarn('main', e); } }; // P28 (B12): een kapot tegelpakket zegt het ook in beeld
  setBootStep('systemen', 0.05);
  initCompanion(world);
  if (FLAGS.coop) bindCoop(world, input);
  const hero = spawnHeroCarNear(map, sx, sy);
  if (hero) world.vehicles.push(hero);
  manageTrafficPopulation(world);
  manageBikePopulation(world);
  manageBusPopulation(world);
  manageScooterPopulation(world);
  manageMotorPopulation(world);
  manageBoatPopulation(world, { target: boatTarget() });
  world.pedestrians = spawnPedestriansNear(map, player.x, player.y, PED_TARGET, Math.random);
  initMissions(world);
  setMissionHooks({ areaNear: (w) => readyCounts(w).near || 0 }); // S9: de startpoort van een missie wacht op de buurt
  initGarages(world);
  initParkeergarages(world);
  initHoreca(world);
  initShops(world);
  setShopSpots(spotsFrom(FAC.all, getShopsForRender()));
  initSnackMachines(world);
  initOnderdelen(world);
  initWrakduiken(world);
  initHome(world);
  parkHeroAtHome(world);
  initTrafficLights(world);
  world.coopExtraDeps = { controllers: getTrafficControllers, gebroken: brokenKeysNear, misc: (bij, g, nu) => maakMisc({ kermis: kermisOn(world), stunt: stuntSnapshot(), punten: world.mission && world.mission.phase === 'active' ? world.mission.remainingWaypoints : null }, g, nu), wereld: (bij) => maakWereldLijst(getMovableBridges(), getSluizen(), bij, garagePoortToestand()), sprekers: (bij, nu) => maakSprekersLijst(world.extraSpeakers, nu, bij), duif: () => getPigeonPosition(), aanhanger: () => { const t = towState(); return t && { x: t.x, y: t.y, z: t.vehicle.z || 0, hoek: t.angle }; } }; // wat de host de gasten vertelt (coopnet.js, coopextra.js)
  registreerHostBronnen(world); // tijdelijke rekwisieten en doelen voor de gasten (#452)
  setBootStep('systemen', 0.25);
  initRailway(world);
  setCoopTreinen({ getTrains, getRoutes, routePoint, zetTreinVanHost, zetTreinenVanHost }); // samen spelen: de host stuurt zijn treinen (#428)
  zetTreinBron(() => ({ treinen: getTrains(), routes: getRoutes() })); // de gast zoekt de trein van de gastheer op (#492)
  // samen spelen (#434): een gast stapt in en rijdt een vrij voertuig van de host met de besturing van player.js (coopbestuur.js)
  zetWapenHaken({ aanval: gastAanvalUitvoeren, landing: gastSlagLanding }); // een gast met een wapen: de host rekent zijn aanval uit (#434)
  zetGastWapenHaken({ effect: (w, key, p) => { const wp = WEAPONS[key]; if (!wp) return; setCombatEffect({ type: wp.kind === 'melee' ? 'melee' : 'muzzle', angle: p.angle, until: w.time + (wp.kind === 'melee' ? 0.15 : 0.06), start: w.time, side: 1, weapon: key, swing: wp.swing }); (w.audioEvents || (w.audioEvents = [])).length < 64 && w.audioEvents.push({ kind: 'weapon', sub: wp.kind === 'melee' ? 'swing' : 'shot', weapon: key, x: p.x, y: p.y }); }, geluid: (w, ev) => { (w.audioEvents || (w.audioEvents = [])).length < 64 && w.audioEvents.push(ev); } }); // het eigen beeld en geluid van de gast
  zetBestuurHaken({ deelt: (v) => rechtVan(world.coopBezit, v.isHeroCar ? 'hero' : getOwnedEntries().find((o) => o.v === v)?.key) !== 'ik', misdaad: (w, slot, kind) => reportCrime(w, kind, { dader: slot }), vind: findEnterableVehicle, vindProp: findRideableProp, rijProp: (w, p, x, y) => rideFirstFree(w, p, x ?? p.x, y ?? p.y), enter: (l, v, w) => Player.prototype.enterVehicle.call(l, v, w), exit: (l, map, w, th) => Player.prototype.exitVehicle.call(l, map, w, th), drive: (l, dt, inv, map, w) => Player.prototype.driveVehicle.call(l, dt, inv, map, w), stap: (l, v, map, uit) => Player.prototype.stapNaastDeur.call(l, v, map, uit), trekUit: (w, v, rol) => ejectPassenger(w, v, rol) }); // trekUit: een gast trekt een passagier uit zijn deur (#459); stap: de gast stapt naast de deur van zijn stoel uit (#502)
  // samen spelen (#449): de gastheer zet het eigen voertuig van een gast neer (coopbezit.js)
  zetDeelHaken({ spec: eigenSpec, plek: (w, x, y, model, opts) => findParkingSpot(w, x, y, model, opts), maak: spawnSharedVehicle });
  zetSamenKanHaak(meldSamenKan); // (#684) de positieve "samen kan"-kaart naast de eerste "Meedoen?"
  buildMovableBridges(world.map);
  // the province's movable bridges come with the streamed tiles, not with map.roads (#235)
  if (world.map.onTiles) {
    world.map.onTiles((kind, tile) => { if (kind === 'add' && tile) { const o = tileOrigin(tile.i, tile.j); addMovableRoads(world.map.roadsNear(o[0] + 500, o[1] + 500, 720)); } });
    addMovableRoads(world.map.roadsNear(player.x, player.y, 2500));
  }
  resetBridgeDamage();
  initStationTravel(world);
  initActivityKinds(world, 'early');
  initWeather(world);
  initWorldEvents(world);
  initMuggings(world);
  initRoadRage(world);
  initFlitspaal(world);
  initWildlife(world);
  initSkyProps(world);
  initSikkomFeed(world);
  initPhoneFeed(world);
  initPigeonMode(world);
  initPigeonSpots(world);
  initHeliRun(world);
  initBalloonRide(world, { parkSites: balloonLaunchSites, verdien: loopbaanVerdien, prestatie: unlockAchievement }); // prestatie: de eerste echte ballonvaart (#1478)
  initPadel(world);
  initActivityKinds(world, 'main');
  setRadioFound(() => getSaveSet('geheimen'));
  setRadioGroup({ bron: (open) => groupTune(world, open), deel: (id) => shareTune(world, id) }); // de zender in een gedeeld voertuig (Samen spelen, radiogroup.js)
  initRadio(world);
  initQuickConsume(world);
  initActivityKinds(world, 'late');
  setBootStep('systemen', 0.5);
  initStory(world);
  let gpuClass = '';
  addReportExtra(() => (hitchlog.entries().length ? hitchlog.report().split('\n') : [])); // #1534: de laatste haperingen in het foutrapport (alleen lokaal)
  addReportExtra(() => camJumpLog.lines()); // #1553: camerasprongen boven 30 graden (alleen lokaal)
  addReportExtra(() => saveDiagLines(getActiveSlotStorage(), readSlot, { failText: saveFailReason() })); // opslagstand in het foutrapport (22-11)
  initGpuHerstelInfo(); // beeldcontext-teller en laatste herbouw (foutrapport en Technische info)
  setErrorContext(() => {
    const st = getSettings();
    const step = currentStep();
    if (!gpuClass) { try { const g = classifyGpu(readGpu(getRenderer().getContext())); gpuClass = `${g.tier} (${g.why})`; } catch (e) { gpuClass = '?'; } }
    return {
      step: step ? step.id || (step.end ? 'einde ' + step.end : '') : '',
      settings: `kwaliteit ${st.quality}, schaduwen ${st.shadows ? 'aan' : 'uit'}, resolutie ${Math.round(st.resolution * 100)}%${st.autoResolution ? ' auto' : ''}, zicht ${st.drawDistance}, ui ${st.uiScale}`,
      gpu: gpuClass,
    };
  });
  initGoal(world);
  initMotion();
  initStoryContact(world);
  initHud(world);
  initMapView(world);
  initPauseMenu(world);
  koppelUitnodigingen(world); // gde://-link terwijl het spel draait
  markLoad('world');
  setBootStep('systemen', 0.7);
  await yieldToPaint();
  // mouse-look: clicking the game captures the mouse; Esc releases it (the
  // browser swallows that Esc keypress), which opens the pause menu instead
  // de schermen die de wereld stilzetten, met naam: modalOpen en de invariantcontrole (invariantpanel.js) gebruiken dezelfde lijst; een scherm zonder naam is een pauze zonder houder
  world.schermenOpen = () => ({ pauzemenu: isPauseMenuOpen(), kaart: isMapOpen(), telefoon: isPhoneOpen(), winkel: isShopOpen(), techinfo: isTechInfoOpen(), wachtkamer: ['voorlobby', 'serverbrowser'].some((id) => { const el = document.getElementById(id); return !!el && el.style.display !== 'none'; }) }); // een verborgen wachtkamer (de host houdt zijn kamer open voor late aansluiters) houdt niets vast
  const menuOpen = () => modalOpen(world, world.schermenOpen()); // holds.js: ook het wachtscherm van Samen spelen (world.coopHold)
  input.jnGrab = () => !!world.coopStem; // een open groepsstemming: J en N zijn voor de stem, ook in een winkel
  input.canLock = () => document.body.classList.contains('game-started') && !menuOpen() && !world.uiPaused;
  input.onLockHint = () => world.addMessage('Klik in het spel om je muis weer te vangen.', 4); // #1526
  // tik in plaats van ingedrukt houden (holdlatch.js): een tikstand blijft alleen te voet en zonder menu of pauze staan
  input.latchOk = () => !menuOpen() && !world.uiPaused && !world.paused && !(hoofdspeler(world) && hoofdspeler(world).inVehicle);
  initInputDevice();
  initOnscreenKeyboard(); // het schermtoetsenbord voor elk tekstveld met data-osk (#1011)
  initTextFields(); // alle toetsen, plakken en een rechtermuismenu in tekstvelden (#95)
  initGamepad(input, world, { voertuigWissel: () => wisselVoertuig(world, world.map), menuOpen: () => menuOpen() || isPlayAheadOpen() || isHelpOfferOpen() || isRecapOpen(), phoneOpen: isPhoneOpen, pauseOpen: isPauseMenuOpen, mapOpen: () => isMapOpen(),
    padLost: (tekst) => { try { world.addMessage(tekst, 8); openPauseMenu(); } catch (e) { devWarn('main', e); } } }); // P28: controller weg = pauze met uitleg
  initTouch(input, world, { menuOpen: () => menuOpen() || isPlayAheadOpen() || isHelpOfferOpen() || isRecapOpen() });
  document.addEventListener('pointerlockchange', () => {
    // #1526: een lock die wegvalt door een blur, of vlak na een sluiting met Escape, opent het menu niet (menugate.js)
    if (!document.pointerLockElement && lockVerlorenOpentMenu({ gestart: document.body.classList.contains('game-started'), menuOpen: menuOpen(), vraagOpen: isPlayAheadOpen() || isHelpOfferOpen() || isRecapOpen() }) && lockLossMayOpen(menuGate, performance.now())) {
      openPauseMenu();
      noteMenuOpened(menuGate, performance.now(), true);
    }
  });
  input.lookBlocked = () => radialIsOpen(); // #1519: het radiowiel (en elk wiel) houdt de camera stil
  initDayNight(world);
  initCalendar(world);
  initCityDay(world);
  initCityProps(world);
  initFlavour(world);
  initFlavour3D(world, getScene());
  initPhone(world);
  initSaveGame(world);
  initSnelLaden(world); // F9: de snelle savegame laden (#1043)

  // #827: kleine, alleen-lezen framecijfers voor de latentiemeting; geen invloed
// op de spellus zelf.
const frameStats = { workMs: 0, frameMs: 16, at: 0 };
window.__debug = { player, map, input, world, frameStats };
  initAchievementTracker(world);
  initOmverrijden(world);
  initBezit();
  assignRealSetResolver(resolveRealSet);
  assignHeroLookProvider(getHeroLook);
  installBezitInterior(assignInteriorHooks, { openMenu: () => openPauseMenu('boerderij', { sub: 'bedrijven' }) }); // E bij de toonbank van je eigen pand: het volledige Bezit-menu (Land en bedrijf > Bedrijven)
  try { registerSponsorPanden(); linkCareer({ getCareer: getVoetbalCarriere, subscribe: volgVoetbalCarriere, homeMatchToday: voetbalThuisVandaag, formOf: voetbalVorm, getClub: getVoetbalClub, replaceCareer: vervangVoetbalCarriere, clubPlace: voetbalClubPlek }); } catch (e) { devWarn('main', e); }
  // de gedeelde ontgrendelpoort (unlockgate.js): zolang de save geen `gate` heeft (world.gate) staat alles open (migratieregel van de verhaal-epic)
  setGateProgress(() => storyGateProgress());
  initFeatureReveal(); // 22-11: wat het menu, de kaart en de activiteiten tonen volgt uit dezelfde poort (featurereveal.js)
  // de snackwagen opent in fasen met de stille verhaalvlaggen wagen:* (snackstory.js); een oude save (geen gate) laat alles open
  setSnackFlagProvider(() => { const p = storyGateProgress(); return { flags: storyBridgeView().flags, gate: p.gate, ended: p.ended, dev: p.dev }; });
  // meewerken in de snackwagen van een medespeler (bezitnet.js: gast -> host -> eigenaar)
  setEvenementDag(() => calendarToday(world));   // #1379: de gezamenlijke evenementen betalen het werk dat erbij hoort 15 procent meer
  setSnackWorkSend((m) => sendSnackWork(world, m));
  setSnackHandelSend((m) => sendSnackHandel(world, m));
  setRolBron(() => crewMijnRol(world));
  setSnackHandelHandler((m, w) => handelOntvang(m, w || world));
  setSnackHandelPresence((slot, w) => handelWeggevallen(w || world, slot), (slot, w) => handelOpnieuw(w || world, slot));
  setSnackKermisSend((m) => sendSnackKermis(world, m));
  setSnackKermisHandler((m) => kermisOntvang(m));
  setSnackRankSend((o) => rankHook.omhoog(world, o));       // een rang van de snackwagen speelt zijn verhaalmoment via de gedeelde haak (snackrankscenes.js, lokaal per speler)
  setSnackWorkHandler((m) => snackReceiveWork(m));
  initBoerderij();
  initSafety(world);
  initCheats(world);
  if (DEV) import('./storydev.js').then((m) => m.initStoryDev(world)).catch((e) => console.error('storydev', e));
  if (FLAGS.sfxtest) import('./sfx/sfxtest.js').then((m) => m.initSfxTest(world)).catch((e) => console.error('sfxtest', e));
  if (FLAGS.autoplay) import('./playerapi.js').then((m) => m.initPlayerApi(world, input)).catch((e) => console.error('playerapi', e));
  if (FLAGS.testmenu) import('./testmenu.js').then((m) => m.initTestMenu(world)).catch((e) => console.error('testmenu', e));
  if (DEV) import('./profileoverlay.js').then((m) => m.initProfileOverlay(world)).catch((e) => console.error('profileoverlay', e));
  if (DEV) import('./invariantpanel.js').then((m) => m.initInvariantPanel(world)).catch((e) => console.error('invariantpanel', e)); // F7: de invarianten van de spelstaat en de run-samenvatting (QA 13-12)
  if (STORY_TEST) import('./storytest.js').then((m) => m.runStoryTest(world)).catch((e) => console.error('storytest', e));
  markLoad('systems');
  // the first tiles round the save build while the boot screen is still up; boot loads the
  // save that was written last, so warm that slot and not whichever slot happened to be active
  // #655: de boot leest de save één keer (readSaveInfo); hasSave()/readSave() erna komen uit de lees-cache.
try { const slot = ensureLatestSlot(); const info = slot ? readSaveInfo() : null; const sv = info && info.data ? info.data : null; if (sv && sv.pos) prewarmStreamAt(sv.pos.x, sv.pos.y, 40); } catch (e) { devWarn('main', e); }
  // #749: de geometry-worker bouwt het terrein, maar een worker die leeft en niet antwoordt
  // heeft geen deadline; na 60 s gaat de wereld zonder dat terrein verder. De terugval op de
  // hoofdthread (terrainArrays/terrainGroup) zit in scene3d.js en blijft daar.
  await withDeadline(terrainReady(), TERRAIN_READY_MS, 'terrein bouwen', () => {
    console.warn('terrein: de geometry-worker antwoordde niet binnen 60 s; de wereld start zonder terrein');
  });
  markLoad('terrain');
  setBootStep('systemen', 1);
  // Samen spelen (#530, ADR 0022): de eerste-startvraag (naam en alleen/samen)
  // verschijnt nu al boven het laadscherm terwijl de boot gewoon doorlaadt; pas
  // vlak voor de start wachten we op het antwoord (#751: time-out en Escape).
  // Zo staat de popup niet boven een laadscherm dat al "Klaar" zegt en hoeft hij
  // het laden niet stil te leggen.
  // Eén regel (launchchoice.js): een benchmark (ook die uit Instellingen > Beeld via een herlaad), testruns en ?startkeuze=alleen slaan de kaart over.
  const benchStart = launchKind(FLAGS, { benchmarkPending: benchmarkPending() }) === 'benchmark';
  const vraagOnline = !skipStartChoice(FLAGS, { benchmarkPending: benchStart });
  if (FLAGS.startkeuze === 'alleen' || benchStart) applyLaunchMode('alleen'); // de kaart overslaan, solo en zonder netwerk
  if (vraagOnline) beginOnlineStartQuestion();
  // 28-11: het hoofdmenu krijgt de stad als levende achtergrond (luchtfoto tot de eerste tegels er zijn); lokaal, ruimt zichzelf op na de keuze
  let stopMenuBg = () => {};
  if (vraagOnline && !document.hidden) { try { stopMenuBg = startMenuAchtergrond(world, { ...startEnv(world), wacht: streamPending, licht: refreshDayNight }); } catch (e) { console.warn('hoofdmenu-achtergrond', e); } }
  // opdracht 21-11: on the warm route the bar stays open: the warm-up steps follow and the start screen finishes it
  if (!BOOT_WARM_ROUTE) await finishLoading();
  if (vraagOnline) {
    // Een verborgen venster telt niet als antwoord: wacht tot de speler het spel ziet en
    // vraag dan alsnog om de verplichte naam.
    while (document.hidden) await new Promise((klaar) => {
      const bijZicht = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', bijZicht); klaar(); } };
      document.addEventListener('visibilitychange', bijZicht);
    });
    setLoadingStatus('Kies hoe je speelt');
    const gekozen = await beginOnlineStartQuestion(); // geen time-out en geen Escape: de naam is verplicht, de keuze wacht op de speler
    onlineVraag = null;
    try { stopMenuBg(); } catch (e) { console.warn('hoofdmenu-achtergrond stoppen', e); }
    setLoadingStatus(gekozen === 'samen' ? 'Samen spelen: de wereld wordt klaargezet' : 'De wereld wordt klaargezet');
  }
  markLoad('title');
  // the garages, cafés and shops out in the Ommelanden get their doors from the
  // tiles round them, and the minimap's and map's Ommeland images are drawn in
  // slices. Both run here, next to the boot screen, and the warm-up waits for
  // them within its own bound: no work spills into the first seconds of play.
  // It is *not* the old #750 wait: the warm loop keeps the frames running, and
  // what does not finish in time continues behind the game exactly as before.
  const countryPlaced = placeWithTiles(map, ['horeca', 'car_repair', 'fuel', ...COUNTRY_SHOP_KINDS], () => {
    initCountryGarages(world);
    initCountryHoreca(world);
    initCountryShops(world);
  }, { slice: 6 }).then(() => markLoad('placement'), (e) => console.warn('country placement', e));
  const countryMaps = warmCountryMaps().then(() => markLoad('countryMaps'), (e) => { console.warn('country maps', e); return true; });
  const ready = Promise.all([countryPlaced, countryMaps]).then(() => true, () => true);
  // the title screen already sounds like the city (quieter, no music)
  setMenuAudio(true);
  initAudio(world);
  setNieuwsBronnen({ bridges: getMovableBridges });
  setAudioCamera(getCamera);
  setRouteLinks({ getActiveRoute, getRouteAhead, getUserWaypoint: () => getGoalBeacon(world) }); // het 3D-baken wijst naar de deur en binnen naar de balie (interior_counter_goal.js)
  // #1565: een filmpje overslaan met meer spelers is een voorstel aan de groep (J of N, 20 s), ook voor wie het spel opende; een gast slaat zijn eigen weergave over (Spatie vasthouden)
  setSkipVoteHook(() => { if (!meerSpelers(world) || isGast(world)) return false; groepAkkoord(world, 'overslaan', null, skipCinematicNaAkkoord, null); return true; }); // naAkkoord moet het filmpje echt stoppen (was een lege functie: de host zag 'akkoord' en het filmpje liep door)
  setCinematicLinks({ getFollowPose, prewarmStreamAt, getGrenzen, prewarmPending, streamPending, readyCounts });
  // #1052: een lopende missie, bijbaan, wedstrijd of minigame heeft zijn plaatsingsvensters nu nodig (placementurgency.js)
  installActivityProbe(() => playerBusy(world, ['sideJob', 'challenge', 'race', 'padel', 'activityGame', 'heliRun', 'missionPhase', 'mission', 'activity', 'activeRace']).busy);
  // #1052: the placement windows (tiles all over the province) wait while a film or cutscene plays, like the stream's own low budget (frameBody)
  setHoldProbe(() => document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud') || !!(world.cineQuiet && performance.now() < world.cineQuiet));
  setSfxLinks({ bridges: getMovableBridges, trains: getTrains, vehicles: () => world.vehicles, locks: getSluizen });
  // #749: het laden is klaar; vanaf hier wacht het spel op de speler (de eerste-startvraag
  // heeft zijn eigen time-out) en telt de boot-wachter niet meer.
  stopBootWatchdog();
  await waitForStart(world, ready);
  // #750: eerst de wereld speelbaar (HUD, besturing en de spellus), daarna pas
  // wat van de achtergrondstappen over is. De warm-up hierboven wacht er met
  // draaiende frames op; alleen wat niet binnen zijn grens klaar was, loopt hier
  // nog door (zoals voorheen). Stond `await countryPlaced` hier, dan hing bij een
  // save het laadscherm boven een wachtende plaatsing: update3D draaide nog niet,
  // dus streamPending() kon niet dalen en de balk stond stil tot de 12 s-noodgreep.
  document.body.classList.add('game-started');
  ensureStoryReadyForCurrentStep();
  ensureBubbleVoices();
  warmRemainingVoiceShards();
  markLoad('gameStart');
  // De montage ruimt de vooraf gepinde tegels zelf op; loopt hij niet (of is hij
  // al klaar), dan mogen ze hier alsnog vrij.
  setTimeout(() => {
    try { if (world.map && world.map.releaseShots && !document.body.classList.contains('intro-montage')) world.map.releaseShots(); if (!document.body.classList.contains('intro-montage')) { try { releaseWarmupSamples(); } catch (e) { devWarn('main', e); } try { releaseHeldMaterials(); } catch (e) { devWarn('main', e); } try { setCinematicBatches(false); } catch (e) { devWarn('main', e); } try { setHoldGrass(false); } catch (e) { devWarn('main', e); } world.__warmSamples = null; if (world.__openingWarm) { try { disposeObject(world.__openingWarm); } catch (e) { devWarn('main', e); } world.__openingWarm = null; } } } catch (e) { devWarn('main', e); }
  }, 20000);
  hideAdvice();
  input.tryLock(false); // the game itself asks here, long after the click that started it: refusing is no sign of a browser without lock (#328)
  setMenuAudio(false);
  // a benchmark started from a game: its result waits in Instellingen > Beeld
  if (world.openSettingsOnStart) { openPauseMenu('settings', { sub: world.openSettingsOnStart }); world.openSettingsOnStart = null; }

  wireFotoKey(world, () => !isMapOpen() && !isPauseMenuOpen() && !isShopOpen() && !isCinematicActive() && !world.pigeonMode);
  let last = performance.now();
  let laatsteFrameMs = 16;
  let soloWachtS = 0;
  let menuDt = 0;
  const simKern = createSimKern(), kernPeds = createPoseTrack(), kernWild = createPoseTrack(); let kernLive = false; // #1760: voetgangers en dieren op een vaste 30-Hz-stap met interpolatie voor het tekenen (simkern.js); ?perfoff=simkern zet terug op elk beeld
  const simCadence = createCadence(SIM_RATES); // #1760: vaste 60-Hz-klok met eigen cadans per traag systeem; ?perfoff=cadans zet alles terug op elk beeld
  const popStagger = createPopStagger(POP_SLOTS); // #efficiëntie: verkeer en voetgangers op verschillende frames
  const tileFollow = {};
  const ritWarm = createRitWarm({ warmRoute: (pts) => world.map.warmRoute && world.map.warmRoute(pts, { token: 'storyrit' }), prewarmAt: prewarmStreamAt }); // ritwarm.js (#1052)
  // #937: the frame budget for the tile work (streambudget.js): low in the first
  // seconds after a jump or a new part of the world, and at high speed.
  const streamBudget = createStreamBudget();
  // #1534: de lokale haperingenlog (hitchlog.js): aan met de instelling Haperingen vastleggen (standaard aan) of in dev; een lang gat terwijl het
  // tabblad verborgen was (of net terug is) telt niet. De plek wordt pas gezocht als er echt een hapering is.
  let hitchHiddenAt = -1e9;
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { hitchHiddenAt = performance.now(); });
  hitchlog.configure({
    onEntry: FLAGS.hitch ? (e) => console.log('[hitchlog] ' + JSON.stringify(e)) : null,
    context: () => {
      const p = hoofdspeler(world);
      let plek = '';
      try { plek = placeLabel(world, p.x, p.y).name || ''; } catch (e) { plek = ''; /* de plek is een extra */ }
      const scene = [world.paused ? 'pauze' : '', world.cineJumpLoading || loadHeld(world) ? 'laden' : '', cineNuVlag() ? 'film' : '', p.inVehicle ? 'voertuig' : '', world.coopNet ? 'samen' : '', underpassWatch.near(performance.now()) ? 'onderdoor' : ''].filter(Boolean).join('+');
      return { plek, scene, x: Math.round(p.x), y: Math.round(p.y) };
    },
    memory: () => {
      const pm = typeof performance !== 'undefined' ? performance.memory : null;
      const r = getRenderer();
      const inf = r && r.info && r.info.memory;
      return { heapMB: pm ? pm.usedJSHeapSize / 1048576 : undefined, extra: inf ? { geometries: inf.geometries, textures: inf.textures } : undefined };
    },
  });
  probe.setMeter(frameBudget); // ADR 0075: de probe-secties voeden het framebudget per deelsysteem (lokaal per speler, niets over het net)
  window.__frameBudget = frameBudget; // metingen: window.__frameBudget.snapshot() (scripts/perf)
  window.__hitchlog = hitchlog; // metingen (spelbot, perf-runs): window.__hitchlog.entries()
  const cineNuVlag = () => document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud');
  function syncHitchlog() {
    const aan = DEV || getSettings().haperlog !== false;
    if (aan !== hitchlog.on) { hitchlog.configure({ on: aan }); probe.setLight(aan); }
  }
  function frame(now) {
    // #804: plan het volgende beeld meteen, vóór al het werk van dit beeld. Een lange staart (of een
    // fout in de staart) kan de aanvraag dan niet meer overslaan; de browser houdt de cadans vast en
    // de volgende frame staat al klaar zodra deze callback klaar is.
    requestAnimationFrame(frame);
    const zuinig = getSettings().zuinig;
    if (zuinig && skipFrame(now - last)) return;
    const frameMs = now - last;
    if (frameMs > 250) { simCadence.reset(); simKern.reset(); kernPeds.reset(); kernWild.reset(); } // een tabwissel of lange stilstand haalt niets in
    const dt = Math.min(0.05, frameMs / 1000);
    // Het bewuste wachten van de zuinige modus is geen traag beeld (#561): de adaptieve kwaliteit
    // (noteFrame doet dezelfde aftrek) en het tegelbudget mogen de cap niet als GPU-drukte lezen.
    laatsteFrameMs = frameWorkMs(frameMs, zuinig);
    last = now;
    syncHitchlog();
    try { trackUnderpass(hoofdspeler(world), world.map, frameMs, now, hitchlog.note); } catch (e) { devWarn('underpasswatch', e); }
    probe.begin(now);
    probe.mark('frame'); // #804: het gat tussen twee frames (GPU-wacht) krijgt een eigen naam, zodat de volgende sectie niet van de vorige frame-mark erft
    const t0 = performance.now();
    const drawnBefore = canvasFrameCount();
    try {
      frameBody(dt);
    } catch (err) {
      showFrameError(err);
    }
    setQualityPaused(isCinematicActive() || !!document.getElementById('load-screen')); // de regelaar oordeelt niet onder een laadscherm of filmpje (#1460)
    if (!world.paused && noteFrame(frameMs, performance.now() - t0)) refreshRenderScale();
    else if ((world.paused || document.getElementById('load-screen')) && settleQualityScale()) refreshRenderScale(); // renderschaal alleen op een rustig moment (pauze, menu, laadscherm)
    checkFrame(getRenderer(), canvasFrameCount() !== drawnBefore, blackFrameState);
    input.endFrame();
    probe.end(frameMs, document.hidden || performance.now() - hitchHiddenAt < 1500);
    frameStats.workMs = performance.now() - t0;
    frameStats.frameMs = frameMs;
    frameStats.at = performance.now();
  }

  function blackFrameState() {
    const st = getSettings(), r = getRenderer(), c = r.domElement;
    return `${st.quality}, schaal ${dynamicScale()}, cpu ${cpuLevel()}, ${c.width}x${c.height}@${r.getPixelRatio().toFixed(2)}${world.paused ? ', pauze' : ''}${world.cameraOverride ? ', camera-override' : ''}`;
  }

  const feelDip = makeDip(), dipSeen = { imp: null, mh: null };
  let sweepTick = 0;
  const frameGuard = createFrameGuard({ onFirst: showFrameError, escalate: { after: FRAME_ESCALATE_AFTER, fn: (naam) => escaleerFrameFout(naam) }, log: (naam, err, n) => console.error(`[framesafe] ${naam} (${n}x):`, err && err.stack ? err.stack : err) });
  if (typeof window !== 'undefined') window.__frameGuard = frameGuard; // technische info (gpudiag.js)
  // P28 (B5): een systeem dat elk beeld faalt (FRAME_ESCALATE_AFTER achter elkaar) stopt een lopende missie (updateMissions) of zegt eerlijk dat het
  // onderdeel gestopt is, met de weg naar Bewaren en herstarten (framesafe.js escalate). Eén keer per naam.
  const escaleerFrameFout = (naam) => {
    try {
      if (naam === 'updateMissions' && cancelActiveMission(world)) { world.addMessage(SOFTLOCK_TEXT.missionStopped, 10); return; }
      world.addMessage(frameEscalatieTekst(naam), 12);
    } catch (e) { devWarn('main', e); }
  };
  let samenSince = null, gateMenu = false;
  // P28 (B4): elke aanroep op het hoogste niveau van frameBody loopt via fg: een fout in een systeem laat de rest van het beeld doorlopen
  // (anders ving de buitenste try in frame() hem en bleven update3D en updateHud weg: stilstaand beeld, geluid loopt door)
  const fg = (naam, fn) => frameGuard.run(naam, fn);
  function frameBody(dt) {
    fg('stepIdleCompile', () => stepIdleCompile(2, precompileKit)); // #1046: de rest van de laadscherm-compilatie, 2 ms per frame
    probe.mark('pre:idlecompile'); // perf 20-12: 'populate-pre' (412 ms in een beeld) was alles tussen de frame-mark en updateGameplay; nu per onderdeel te zien
    // Alleen spelen is een sessie van één (#554): start die zodra het spel loopt en er
    // geen Samen-scherm open staat. Zo lopen alle functies door hetzelfde multiplayer-pad.
    // Wie online meedoet, wacht eerst op de startzoektocht (#528); die host of sluit aan, of
    // geeft na een paar pogingen op. Duurt het te lang of kan hij niet beginnen, dan valt de
    // sessie van één na 12 s in (de zoektocht stopt dan zelf zodra hij een sessie ziet).
    const onlineNu = magOnline() && getLaunchMode() !== 'alleen'; // Alleen spelen houdt het netwerk dicht (launchchoice.js)
    soloWachtS = onlineNu ? soloWachtS + dt : 0;
    const soloKlaar = !onlineNu || sessionBootDone(world) || (soloWachtS > 12 && !sessionBootBezig(world));
    if (voorActief() || document.getElementById('voorlobby')) fg('voorlobby', () => voorTick(world, { addMessage: (t, s) => world.addMessage && world.addMessage(t, s) })); // #1709: wereld gebouwd, dezelfde sessie gaat mee
    if (!world.coopNet && !voorActief() && !wisselBezig(world.coopWissel) && !wantsOpenSamen() && !isPauseMenuOpen() && !document.getElementById('load-screen') && document.body.classList.contains('game-started')
      && !FLAGS.coop && soloKlaar
      && !FLAGS.storytest && !FLAGS.trailer && !FLAGS.perf && !FLAGS.benchmark && !FLAGS.spotsonly && !FLAGS.autoplay && !FLAGS.preview && !FLAGS.menutest) {
      startSoloHost(world, { seed: world.seed ?? 1 });
    }
    // Samen spelen vanuit het hoofdmenu (#95): de lobby opent zodra het spel te besturen is (na de opening van een nieuw spel)
    // (een paar seconden wachten: de opening van een nieuw spel begint pas even na de start en zou de lobby anders overvallen)
    if (wantsOpenSamen()) {
      if (samenSince == null) samenSince = world.time;
      // met het wachtkamer-hek (nieuw spel samen) opent de lobby meteen, voordat de opening begint
      const klaar = samenGate() ? world.time - samenSince > 1.5 && document.body.classList.contains('game-started') && !isPauseMenuOpen() : world.time - samenSince > 5 && !isCinematicActive() && sinceCinematic() > 2 && !world.cameraOverride && !world.pendingRespawn && !isPauseMenuOpen();
      if (klaar) { gateMenu = samenGate(); takeOpenSamen(); samenSince = null; stopSoloHost(world); openPauseMenu('samen'); }
    }
    // het hek gaat pas open met minstens twee spelers en een druk op Spel starten (samenpanel.js); tot dan blijft iedereen in de wachtkamer
    if (world.coopHekMenu) { world.coopHekMenu = false; if (gateOn()) gateMenu = true; } // een gast die midden in een spel aansloot bij een gastheer in de wachtkamer (coopgate.js)
    if (gateOn() && gateMenu && !isPauseMenuOpen()) fg('openPauseMenu', () => openPauseMenu('samen'));
    if (!gateOn()) gateMenu = false;
    // Samen spelen vanaf de start (#528, ADR 0022): zodra de wereld te besturen is en de speler dat wil,
    // zoekt het spel een sessie of opent het er zelf een. Zonder toestemming gebeurt hier niets; de wereld
    // loopt gewoon door terwijl er gezocht wordt (sessionboot.js). Wie in het titelscherm al voor Samen
    // spelen koos, houdt de bestaande lobby: die gaat voor.
    if (!wantsOpenSamen() && !voorActief() && getLaunchMode() !== 'alleen') fg('sessionBootTick', () => sessionBootTick(world, { onHold: (rol, slot, reden) => openHold(world, rol, slot, reden) }));
    probe.mark('pre:sessie');
    fg('updateMapView', () => updateMapView(dt, world));
    probe.mark('pre:mapview');
    world.pausedScreens = pausedBy(world, world.schermenOpen()); // wie de wereld op dit moment stilzet, bij naam (ook uiPaused en het wachtscherm): een scherm of film dat later in dezelfde beeld eindigt is anders een pauze zonder houder voor de invariantcontrole (#1729)
    world.paused = isMapOpen() || isPauseMenuOpen() || isShopOpen() || !!world.uiPaused || !!world.coopHold; // coopHold: wachtscherm bij een weggevallen speler (coophold.js)
    if (document.pointerLockElement && (isMapOpen() || isPauseMenuOpen() || isPhoneOpen() || world.coopHold)) document.exitPointerLock(); // coopHold: het wachtscherm heeft knoppen, de muis moet vrij
    fg('radial.sluit', () => { radialStand = wielVolgt(radialStand, radialIsOpen(), wielSituatie(world, hoofdspeler(world))); if (radialStand.sluit) closeRadial(); if (radialIsOpen() && radialMoetDicht({ pauzemenu: isPauseMenuOpen(), kaart: isMapOpen(), winkel: isShopOpen(), wachtscherm: !!world.coopHold })) closeRadial(); }); // een wiel blijft niet open onder een menu of de kaart (audit 13-12, nr. 21)
    input.menuStand(menuOpen()); // een gesloten menu vraagt de muis meteen weer (#435)
    // world.timeScale: slow-motion for cinematic moments (1 = normal)
    // hit-stop (#216): 60-90 ms dip bij een zware klap of een melee-raak
    const nowS = performance.now() / 1000;
    const imp = world.lastImpact, mh = world.lastMeleeHit;
    if ((imp && imp !== dipSeen.imp) || (mh && mh !== dipSeen.mh)) {
      triggerDip(feelDip, nowS, { strength: imp && imp !== dipSeen.imp ? imp.strength : 0, melee: !!(mh && mh !== dipSeen.mh) }, effectsFor({ reduceMotion: reducedMotion() || getSettings().speedFeel === false, shake: getSettings().screenShake }));
      dipSeen.imp = imp; dipSeen.mh = mh;
    }
    // world.radioWheelSlow: de vertraging achter het radiowiel (radio.js, radiocard.js wheelSlowStep; 1 buiten het wiel en in Samen spelen)
    const gameDt = dt * Math.max(0, Math.min(1, world.timeScale ?? 1)) * MODS.slow * dipScale(feelDip, nowS, sharedSession(world)) * Math.max(0.05, Math.min(1, world.radioWheelSlow ?? 1));
    // dev mode time scale (storydev.js): whole extra gameplay steps per frame
    const reps = world.devTimeScale > 1 ? Math.min(8, Math.round(world.devTimeScale)) : 1;
    const doorloop = world.paused && coopWereldDoorloop(world, isMapOpen() || isPauseMenuOpen() || isShopOpen());
    world.coopDoorloopNu = doorloop; // coopnet.js stapMetgezelInPauze: updateGameplay stapt Tessa dan al
    // #752: de actoren-index van dit frame, één keer, vóór alle systemen. De aanroep stond
    // alleen in de menu-tick (waitForStart), dus de spellus ververste de index nooit: elke
    // vehiclesNear()-query bouwde hem opnieuw op (honderden keren per frame) en in de
    // menuroute bevroor de index op het laatste menuframe.
    beginVehicleFrame(world);
    probe.mark('pre:voertuigindex');
    // de radiowielhint wordt in updateGameplay bijgewerkt; met de kaart of een menu open draait die niet en bleef de gele chip over de kaart staan (kw-eerste-uur 09-12)
    if (world.paused) fg('updateRadioHint', () => updateRadioHint(0, world));
    if (!world.paused) { const simT0 = performance.now(); for (let r = 0; r < reps; r++) frameGuard.run('updateGameplay', updateGameplay, gameDt); noteSimTime(performance.now() - simT0); } // #1758: sim-lange frames tellen niet mee in de regelaar
    else if (doorloop) { // samen spelen (#434): de wereld loopt door achter een menu; alleen jouw eigen invoer staat stil
      const m = input.mouse, bewaard = { down: m.down, rightDown: m.rightDown, middleDown: m.middleDown, dx: m.dx, dy: m.dy, wheel: m.wheel };
      input.blocked = true; m.down = m.rightDown = m.middleDown = false; m.dx = m.dy = m.wheel = 0;
      try { frameGuard.run('updateGameplay', updateGameplay, gameDt); } finally { input.blocked = false; Object.assign(m, bewaard); }
    }
    // Eén framebudget voor al het streamingwerk (streamplanner.js): hier begint de frame, tegels, gebouwen, wegen, gras, de verre
    // laag en de actoren vragen hun tijd daarna aan dezelfde emmer. De frametijd bepaalt hoeveel er mag; een sprong, een film en
    // gebouwen die de speler al ziet maar nog geen detail hebben (pressure) verschuiven het plafond.
    const planner = streamPlanner();
    planner.setEnabled(!perfOff('planner'));
    window.__streamPlanner = planner; // metingen in Electron: planner.stats()
    const cineNu = document.body.classList.contains('intro-montage') || document.body.classList.contains('cine-hide-hud') || (world.cineQuiet && performance.now() < world.cineQuiet);
    // een cutscene die van plek springt (cutscenewarm.js): vooruit-warm krijgt iets meer, en onder het zwart van de wachtpoort mag alles (laadbudget)
    planner.openFrame({ frameMs: laatsteFrameMs, boost: performance.now() < streamBudget.bootUntil, loading: !!world.cineJumpLoading || loadHeld(world), covered: loadHeld(world), cine: !!cineNu, cineWarm: !!world.cineWarming, pressure: Math.min(1, streamPending().buildings / 24), pace: scenePace() });
    // the tiles follow the camera or the player (speed and heading prefetch)
    if (world.map.follow) {
      const tf = tileFocus(hoofdspeler(world), world.cameraOverride, tileFollow, dt);
      // a boat on the waterway network: the tiles of its route ahead come early (#184)
      if (tf && hoofdspeler(world).inVehicle && hoofdspeler(world).inVehicle.isBoat && !world.cameraOverride) tf.opts = vaarPrefetch(tf.opts, tf.x, tf.y);
      // hoog vliegen (flightview.js): een grotere tegelstraal en een langere vooruitkijktijd, passend bij het bereik van de verre laag
      { const fo = tf && !world.cameraOverride ? flightTileOpts() : null; if (fo) tf.opts = { ...tf.opts, ...fo }; }
      if (tf && world.coopFoci && world.coopFoci.length > 1) tf.opts = { ...tf.opts, foci: tegelFoci(world.coopFoci) }; // spelers uit elkaar: ook tegels rond de losse groepen (#429)
      // In een traag beeld minder tegelwerk op de hoofdthread, zodat een hapering niet
    // nog een frame lang doorwerkt (#553).
    if (tf) {
      // Tijdens de opening/cutscene minder tegelwerk per frame: de film wisselt
      // vaak van plek en tileverwerking kostte anders frames van 100+ ms.
      // De tegels komen een paar frames later; het beeld blijft vol.
      const cine = cineNu; // #1287 punt 7: dezelfde uitdrukking als hierboven, een keer per beeld
      // #937: a jump (no vx/vy) is a new part of the world: keep a low budget for
      // the first seconds. At high speed less goes through per frame too; the
      // queue itself stays sorted on the driving direction.
      const opts = tf.opts || {};
      if (opts.vx === undefined) noteStreamWorldPart(streamBudget, performance.now());
      // 24-11: onder het zwart van een wachtpoort (cutscenewarm.js, de benchmark tussen twee shots) was dit ook 0,4 ms (cine): de tegelrij liep
      // dan in een tiental frames niet leeg en de poort wachtte op niets; nu krijgt de rij daar het laadbudget
      // S9c (#1487): achter het laadscherm van een sprong (loadHeld) ook: met 3 ms liep de tegelrij daar op een trage machine niet leeg en
      // bleven nabije rijen 30 s staan (het scherm sloot pas op zijn harde grens)
      const wachtpoort = !!world.cineJumpLoading || loadHeld(world);
      const tegelMs = cine && !wachtpoort ? 0.4 : planner.grant('tile', wachtpoort ? 12 * planner.coverScale : 3);
      const tegelT0 = performance.now();
      fg('map.follow', () => world.map.follow(tf.x, tf.y, tf.opts, tegelMs));
      planner.spend('tile', performance.now() - tegelT0 + (world.map.partMs || 0)); // partMs: de tegeldelen die sinds het vorige beeld uit de decoder kwamen (tileparts.js)
    };
      // the open sea as water rows round the player (#233)
      if (tf && world.map.addWaterPatches) fg('ensureSeaRows', () => ensureSeaRows(world.map, hoofdspeler(world).x, hoofdspeler(world).y));
      // de rit naar het verhaaldoel: tegels langs de lijn en de eerste gebouwen alvast (ritwarm.js, #1052 #1046)
      if (!world.paused) fg('ritWarm', () => ritWarm.tick(dt, world.storyGuide, hoofdspeler(world)));
    }
    // The tile follower and the story systems are not audio (#473: this used
    // to be one section called "audio", and its 1945 ms peak was map
    // streaming). Each gets its own mark, so "audio" is only updateAudio.
    probe.mark('mapfollow');
    fg('updateAudio', () => updateAudio(dt, world));
    probe.mark('audio');
    fg('updateNarrative', () => updateNarrative());
    fg('updateBanter', () => updateBanter(world.paused ? 0 : gameDt, world));
    fg('updateStoryContact', () => updateStoryContact(world.paused ? 0 : dt, world));
    fg('updatePractice', () => updatePractice(world.paused ? 0 : dt, world));
    // #986 #987: na Doorgaan een korte flatscène van Tammo en Tessa (terugkeerrun.js); wacht zelf op een rustig moment
    // de recapkaart 'Waar waren we?' komt eerst; de terugkeerscène wacht tot hij dicht is (menuOpen)
    fg('updateRecap', () => updateRecap(dt, world, () => isPauseMenuOpen() || isMapOpen() || isPhoneOpen() || isShopOpen()));
    fg('updateTerugkeer', () => updateTerugkeer(dt, world, () => isPauseMenuOpen() || isMapOpen() || isPhoneOpen() || isShopOpen() || isRecapOpen()));
    // #1125: een korte overgangsscène van Tammo en Tessa tussen twee missies (storybridgerun.js), op een rustig moment
    fg('updateStoryBridge', () => updateStoryBridge(world.paused ? 0 : dt, world, storyBridgeView(), () => isPauseMenuOpen() || isMapOpen() || isPhoneOpen() || isShopOpen()));
    // #1373: na het bezoek aan hoeve Zeldenrust de akte bij de notaris en de schenking (boerstoryrun.js), op een rustig moment en eenmaal per speler
    fg('updateBoerStory', () => updateBoerStory(world.paused ? 0 : dt, world, storyBridgeView(), () => isPauseMenuOpen() || isMapOpen() || isPhoneOpen() || isShopOpen()));
    // 22-11: de begincutscene van de voetbalcarrière en van het eerste perceel (careerdebutrun.js), eenmaal per speler, op een rustig moment
    fg('updateCareerDebuts', () => updateCareerDebuts(world.paused ? 0 : dt, world, storyBridgeView(), () => isPauseMenuOpen() || isMapOpen() || isPhoneOpen() || isShopOpen()));
    // R1: een aangemeld rangmoment van een loopbaan (rankmoments.js), op een rustig moment en eenmaal per speler
    fg('updateRankMoments', () => updateRankMoments(world.paused ? 0 : dt, world, () => isPauseMenuOpen() || isMapOpen() || isPhoneOpen() || isShopOpen()));
    fg('updateFeatureReveal', () => updateFeatureReveal(world.paused ? 0 : dt, world, () => !storyGateProgress().gate)); // de melding "Nieuw in je menu"; een oude save krijgt alles stil
    probe.mark('story');
    fg('updateStreetSigns', () => updateStreetSigns(dt, world, getScene(), { cinematic: isCinematicActive() })); // #1426: geen straatnaam op het wegdek in een film
    fg('syncMarktSignsLens', () => syncMarktSignsLens()); // #1426: ook de fietsroutebordjes op de Grote Markt, ook in een scène die de wereld stilzet
    fg('syncInteriorCut', () => syncInteriorCut(world)); // F3f: de snede van een binnenset ook als de scène de wereld stilzet (anders tekent de wereld in de set)
    const animDt = world.paused && !doorloop ? 0 : gameDt;
    fg('updateFx3D', () => updateFx3D(animDt, world, getScene()));
    fg('updateGore3D', () => updateGore3D(animDt, world, getScene()));
    fg('updateKnockFx3D', () => updateKnockFx3D(animDt, world, getScene()));
    fg('updateWeaponDrops3D', () => updateWeaponDrops3D(animDt, world, getScene()));
    fg('updateSpikeStrips3D', () => updateSpikeStrips3D(animDt, world, getScene()));
    fg('updateGunFx3D', () => updateGunFx3D(animDt, world, getScene()));
    probe.mark('fx+gore');
    fg('updateCityProps', () => updateCityProps(animDt, world, getScene()));
    fg('updateMonumentDecor', () => updateMonumentDecor(animDt, world, getScene())); // de aankleding van Vesting Bourtange (monumentdecor3d.js, #953)
    fg('updateFlavour3D', () => updateFlavour3D(animDt, world));
    fg('updateStreetEvents3D', () => updateStreetEvents3D(world, getScene())); // de props van de actieve straatgebeurtenis (streetevents3d.js)
    fg('updateVignetten3D', () => updateVignetten3D(world, getScene())); // de props van de levende vignetten (vignetten3d.js)
    probe.mark('cityprops');
    fg('updateAmbientAircraft', () => updateAmbientAircraft(animDt, world)); fg('updateAmbientAircraft3D', () => updateAmbientAircraft3D(world, animDt, getScene(), getCamera())); // ambient luchtverkeer (ambientaircraft.js): vast uit de spelklok, geen bericht
    probe.mark('ambientaircraft');
    fg('updatePigeonAfterglow', () => updatePigeonAfterglow(animDt));
    fg('updateBalloonRide3D', () => updateBalloonRide3D(world, animDt));
    // cutscenes keep running (and end) while you're a pigeon; its camera wins
    if (world.pigeonMode) { fg('updateCinematics', () => updateCinematics(dt, world)); fg('updatePigeonCamera', () => updatePigeonCamera(dt, world)); }
    // De helikoptermissie (Ballonjacht): de filmcamera loopt mee, zodat V ook in de
    // lucht een andere stand kan kiezen in plaats van altijd star achter de heli
    // (#502). Alleen de telefoon en de save-tik blijven uit; de missie heeft haar
    // eigen HUD en spelregels en die veranderen hier niet.
    else if (world.heliRun) {
      // De filmcamera loopt mee, zodat V ook in de lucht een andere stand kan kiezen in plaats van
      // altijd star achter de heli. De hoogtecorrectie voor die stand zit in helirun.js (daar hoort
      // de camera van de missie thuis). Alleen de telefoon en de save-tik blijven uit.
      fg('updateCinematics', () => updateCinematics(dt, world));
    }
    else {
        // De openingsmontage slaat de telefoon over (2ab3ab848: die kostte 50-145 ms-frames in de
        // film), maar updatePhone is de enige plek in dit pad die updateCinematics aanroept. Zonder
        // deze regel staat de klok van de film stil: de montage eindigt niet vanzelf en "Spatie
        // vasthouden om over te slaan" doet niets (de speler zit ruim 2,5 minuut vast).
        // De film bijwerken is goedkoop; de telefoon blijft overgeslagen.
        if (!document.body.classList.contains('intro-montage')) fg('updatePhone', () => updatePhone(dt, world));
        else fg('updateCinematics', () => updateCinematics(dt, world));
        // Autosave tijdens de opening/cutscene uitstellen: de save-tik kostte anders 55-75 ms-frames in de film.
        if (!document.body.classList.contains('intro-montage') && !document.body.classList.contains('cine-hide-hud')) fg('updateSaveGame', () => updateSaveGame(dt, world));
    }
    world.radioJnBlock = jnOpen(world); // F4j: een J/N-vraag die deze frame beantwoord wordt, laat de N van de radio met rust (radio.js radioKeyBlocked)
    if (world.coopNet || world.coopWissel) fg('tickCoopNet', () => frameBudget.timed(SYS.network, tickCoopNet, world, dt)); // samen spelen (#95), alleen na een bewuste uitnodiging
    if (isHoldOpen()) fg('checkHold', () => checkHold(world));
    if (world.coopNet || world.coopPartner !== undefined) {
      if (!world.coopKaartDoel) world.coopKaartDoel = () => getUserWaypoint(); // 'Kijk daar' wijst op je kaartdoel (multiplayergelijken.js contextPlek, #1690)
      if (!world.coopToonBeloning) world.coopToonBeloning = (d) => { const rijen = world.coopSpelers || []; { const kaart = beloningGegevens({ ...d, mijnSlot: 0, uitslag: (d.slots || [0]).map((s) => rijen.find((r) => r.slot === s)).filter(Boolean).map((r) => ({ slot: r.slot, naam: r.naam, kleur: r.kleur, vorm: r.vorm })), kijkers: rijen.filter((r) => !(d.slots || [0]).includes(r.slot)).map((r) => r.naam) }); noteBeloning(world, kaart); toonBeloningKaart(kaart); } }; // de beloningskaart (samenbeloning.js); het avondoverzicht onthoudt hem (#1638)
      fg('updatePartnerChip', () => updatePartnerChip(world));
    }
    fg('syncStationborden', () => syncStationborden(world, dt)); // eens per seconde, alleen dicht bij een halte
    fg('syncParkeerwachten', () => syncParkeerwachten(world, dt)); // de wacht die een bon schrijft; leeg is bijna gratis
    if (world.coopNet || hasFigureMeshes()) fg('syncFigures', () => syncFigures(world, dt)); // de figuren van de andere spelers (#95)
    if (world.coopNet || hasPingMeshes()) fg('syncPings', () => syncPings(world)); // de roepjes van de spelers (#367)
    runLoop('frame', world.coopRole === 'client' ? 'guest' : (world.coopNet ? 'host' : 'solo'), world, dt, fg); // #1652: the registered frame systems (framesystems.js): at a guest the vehicles, target, pedestrians, animals, lights and broken objects of the host (#428), at host and solo the cleanup
    if (world.coopScene || hasHostScene()) fg('updateHostScene', () => updateHostScene(world)); // filmpje, regel en keuze van de host bij een gast
    probe.mark('phone+save');
    frameGuard.run('updateSafety', updateSafety, dt, world);
    // a padel match owns the camera (cinematics.js resets cameraOverride each frame)
    if (world.padelGame) fg('padelCamera', () => padelCamera(world));
    else if (isActivityActive()) fg('activityCamera', () => activityCamera(world));
    // behind a menu the city keeps rendering, at a lower rate
    const cover = isMapOpen() ? 2 : Math.max(pauseMenuCover(), isShopOpen() ? 1 : 0);
    setMenuCover(cover);
    menuDt += world.paused ? dt : gameDt;
    // de fotocamera vóór het tekenen: cinematics.js wist world.cameraOverride elk beeld (updatePhone hierboven), dus een stand die
    // pas na update3D werd gezet was bij het volgende tekenen al weer weg (audit toestandsmachines 13-12, nr. 7, open punt)
    fg('updatePhotoMode', () => updatePhotoMode(dt, world));
    if (!cover || menuDt >= MENU_FRAME_S[cover]) {
      // #1760: voetgangers en dieren tekenen op de pose tussen de laatste twee stappen; daarna staat de sim-pose er weer (ook voor snapshot, HUD en kaart)
      const kernAlpha = kernLive && simKern.enabled ? simKern.alpha : -1;
      if (kernAlpha >= 0) { kernPeds.apply(world.pedestrians, kernAlpha); if (world.wildlife) kernWild.apply(world.wildlife, kernAlpha); }
      try { frameGuard.run('update3D', update3D, Math.min(0.1, menuDt), world); } finally { kernPeds.restore(); kernWild.restore(); }
      menuDt = 0;
    }
    if (DEV) frameGuard.run('invariants', invariantTick, dt, world, () => ({ ...(world.pausedScreens || {}), pauzemenu: isPauseMenuOpen() || !!(world.pausedScreens && world.pausedScreens.pauzemenu), kaart: isMapOpen(), winkel: isShopOpen(), wachtscherm: isHoldOpen(), wiel: radialIsOpen() })); // dev-modus: de invarianten van invariants.js, hoogstens één regel per seconde per regel
    frameGuard.run('updateHud', updateHud, dt, world);
    // a long jump (fast travel, teleport): the load screen while the city streams in
    if (world.devJumpLoad) { world.devJumpLoad = false; resetJumpWatch(); startLoadScreen(world, { kind: 'travel', x: hoofdspeler(world).x, y: hoofdspeler(world).y, mission: world.loadMission }); }
    fg('watchJumps', () => watchJumps(world, { swallow: world.pigeonMode || !!world.pendingRespawn || isCinematicActive() || sinceCinematic() < 2 || !!world.cameraOverride, hold: world.paused && !world.uiPaused }));
    probe.mark(typeof window !== 'undefined' && window.__perfHudMarks ? 'hud:end' : 'hud');
  }

  // samen spelen, spelers uit elkaar (#429): verkeer rond een losse groep spelers, met zijn deel van het totaalbudget (coopfoci.js)
  function verkeerRondFocus(world, f, fa) {
    const sa = simStreekAt(world.map, f.x, f.y), key = sa.key;
    const fc = Math.hypot(f.x - CITY_CENTRE.x, f.y - CITY_CENTRE.y) < CITY_CENTRE.r;
    manageTrafficPopulation(world, { target: Math.round(scaledTarget(30) * MODS.cars * trafficFactor() * fa * carTargetFactor(hourOf(world), key, world.weather && world.weather.wet, fc, sa.streek)), focus: f, inCentre: fc });
    manageBikePopulation(world, { target: Math.round(scaledTarget(16) * MODS.bikes * trafficFactor() * fa), focus: f });
    manageScooterPopulation(world, { target: Math.round(scaledTarget(10) * MODS.scooters * trafficFactor() * fa), focus: f });
    manageMotorPopulation(world, { target: Math.round(scaledTarget(motorTarget(key, hourOf(world))) * MODS.motors * fa), focus: f });
  }

  function updateGameplay(dt) {
    beginVehicleFrame(world);
    world.time += dt;
    simCadence.enabled = !perfOff('cadans');
    simKern.enabled = !perfOff('simkern');
    const kdt = simKern.tick(dt); // #1760: de sim-tijd voor voetgangers en dieren (0 = dit beeld geen stap)
    const cd = simCadence.tick(dt); // #1760: de trage systemen op eigen cadans (simcadence.js, docs/SIM-CADANS-21-12.md); een gast tikt niet mee
    // samen spelen (#95): een gast draait de wereld van de host niet zelf; die komt via het net (coopnet.js, coopworld.js)
    if (world.coopRole === 'client' && world.coopNet && world.coopNet.joined) { runLoop('gameplay', 'guest', world, dt, fg); return; } // #1652: a guest runs the registered guest systems (framesystems.js) and not the rest of updateGameplay; the world of the host comes over the net (coopnet.js, coopworld.js)
    kernLive = true; // #1760: host en alleenspeler tikken de kern; een gast (hierboven) heeft geen pose-track en tekent de snapshot zelf
    // money must stay a number: a NaN from any price or reward is undone
    if (Number.isFinite(world.money)) world._goodMoney = world.money;
    else {
      console.warn('geld was geen getal meer, hersteld', world.money);
      world.money = Number.isFinite(world._goodMoney) ? world._goodMoney : START_MONEY;
    }
    syncLedger(getLedger(), world.money, world.clock, dt);
    probe.mark('populate-pre'); // #804: sectie begint hier, niet bij de vorige frame-mark

    probe.mark('populate-pre:voor-traffic');
    // Efficiëntie: de bevolking per soort op een eigen frame (popstagger.js), geen piek van 1-4 ms.
    const popDue = popStagger.tick(dt);
    for (const slot of popDue) {
      // Tijdens het streamen geen spawngolf: de wereld is nog niet klaar en de
      // speler ziet de auto's toch niet. Daarna weer onbeperkt (#804).
      if (slot !== 'peds') {
        const pend0 = streamPending();
        const druk0 = pend0.buildings + pend0.roads > 0 || prewarmPending() > 0 || prewarmBusy() || (world.map.tileQueue && world.map.tileQueue.size > 0);
        setSpawnBudget(druk0 ? 4 : Infinity);
      }
      const fociN = world.coopFoci && world.coopFoci.length > 1 ? world.coopFoci.length : 1, fa = aandeel(fociN); // spelers uit elkaar (#429): de foci delen het budget
      if (slot === 'cars') {
        // G44 (#1499): het uur en de binnenstad (trafficrhythm.js, nooit boven het oude doel); lage fps schaalt verder terug (scaledTarget)
        const hp0 = hoofdspeler(world), inCentre0 = Math.hypot(hp0.x - CITY_CENTRE.x, hp0.y - CITY_CENTRE.y) < CITY_CENTRE.r;
        const sa0 = simStreekAt(world.map, hp0.x, hp0.y); // G46: in een dorp of op het platteland de dichtheid van simlagen.js (nooit boven het oude doel)
        const rf = carTargetFactor(hourOf(world), sa0.key, world.weather && world.weather.wet, inCentre0, sa0.streek, echtDrukte(world));
        manageTrafficPopulation(world, { target: Math.round(scaledTarget(30) * MODS.cars * trafficFactor() * fa * rf), inCentre: inCentre0 });
        probe.mark('pop-traffic');
      } else if (slot === 'bikes') {
        // the centre is full of bikes: eight more cyclists while you are in it
        const inCentre = Math.hypot(hoofdspeler(world).x - CITY_CENTRE.x, hoofdspeler(world).y - CITY_CENTRE.y) < CITY_CENTRE.r;
        const rush = bikeBoost(wijkProfileAt(world.map, hoofdspeler(world).x, hoofdspeler(world).y).key, Math.hypot(hoofdspeler(world).x - CITY_CENTRE.x, hoofdspeler(world).y - CITY_CENTRE.y), hourOf(world));
        const bf = bikeTargetFactor(hourOf(world), wijkProfileAt(world.map, hoofdspeler(world).x, hoofdspeler(world).y).key, world.weather && world.weather.wet, echtDrukte(world)); // G44: de binnenstad vol fietsers, 's nachts minder (echte drukte: ook per weekdag)
        manageBikePopulation(world, { target: Math.round((scaledTarget(16) * bf + (inCentre ? scaledTarget(CENTRE_BIKE_EXTRA) * bf : 0) + (rush ? scaledTarget(rush) : 0)) * MODS.bikes * fa) });
        probe.mark('pop-bikes');
        // live bussen (#395): hooguit één opvraag per minuut, alleen met de instelling aan, nooit in de geautomatiseerde runs (buslive.js)
        busLive.tick(getBusLines());
        tikBusMelding(world);
        tikUpdateMelding(world);
        manageBusPopulation(world);
        probe.mark('pop-bus');
      } else if (slot === 'scooters') {
        manageScooterPopulation(world, { target: Math.round(scaledTarget(10) * MODS.scooters * trafficFactor() * fa) });
        probe.mark('pop-scooters');
      } else if (slot === 'motors') {
        manageMotorPopulation(world, { target: Math.round(scaledTarget(motorTarget(wijkProfileAt(world.map, hoofdspeler(world).x, hoofdspeler(world).y).key, hourOf(world))) * MODS.motors * fa) });
        probe.mark('pop-motors');
        if (fociN > 1) for (const f of world.coopFoci) if (!f.host) verkeerRondFocus(world, f, fa);
        manageBoatPopulation(world, { target: boatTarget() });
        tickRowingCoaches(world);
        probe.mark('pop-boats');
        if (simLevel() || MODS.fading) thinTraffic(world);
      } else if (slot === 'peds') {
        maintainPedestrians(world, pedTargetFactor(hourOf(world), world.weather && world.weather.wet, echtDrukte(world))); // echte drukte: minder voetgangers 's nachts en in het weekend (nooit boven het oude doel)
        probe.mark('pop-peds');
      }
      setSpawnBudget(Infinity);
    }
    probe.mark('populate');

    if (world.pigeonMode) updatePigeonMode(dt, world);
    else if (world.heliRun) updateHeliRun(dt, world);
    else if (world.balloonRide) updateBalloonRide(dt, world); // de ballon: de speler hangt in de mand (balloonride.js)
    else if (world.padelGame) { updatePadel(dt, world); updateCompanion(dt, world); }
    else if (isActivityActive()) { updateActivityGame(dt, world); updateCompanion(dt, world); }
    else {
      tryVehicleFocus(world, player); // 29-11: vlak naast een voertuig wint instappen van praten, oppakken en de winkel
      tryQuickWaypoint(world);
      tryQuickConsume(world);
      tryOnderdeelInteract(world);
      updateOnderdelen(world);
      tryWrakduikInteract(world);
      tryStreekuitdaging(world);
      updateStreekuitdaging(world, dt);
      interactActivityKinds(world, 'pre');
      tryPadelInteract(world);
      interactActivityKinds(world, 'act');
      tryTrainInteract(world);
      interactActivityKinds(world, 'job');
      tryHeliSpotInteract(world);
      tryBalloonBoard(world);
      updateCashVan(dt, world);
      tryGarageInteract(world);
      tryMachineInteract(world);
      tryParkeerpaalInteract(world);
      tryWeaponDropInteract(world);
      tryStreetLifeInteract(world);
      tryPraatTerug(world);
      tryUitkijk(world);
      maybeTalkTip(world);
      tryShopInteract(world);
      tryPigeonSpotInteract(world);
      interactActivityKinds(world, 'uitje');
      tryStationInteract(world);
      tryHomeInteract(world);
      tryHorecaInteract(world);
      updateSnackMachines();
      if (!updateTrainDriving(dt, world)) {
        // a post-game minigame (the fierljep duel) holds the player in place
        // neer of opgepakt: tijdens het shot stuurt, remt en stapt de speler niet meer (audit toestandsmachines 13-12, nr. 18); de fysica loopt door
        if (!world.challengeHoldPlayer) { const was = input.blocked; if (world.pendingRespawn) input.blocked = true; try { player.update(dt, world); } finally { input.blocked = was; } }
    updateSkatefiets(world, dt);
        updateCompanion(dt, world);
      }
      updateHome(dt, world);
      frameGuard.run('updateEmergency', updateEmergency, dt, world);
      updateIndicators(dt, world);
    }
    updateHomeExterior(dt, world);
    probe.mark('player');

    updateTrafficLights(dt, world);
    const frameNoSim = nextSimFrame();
    const farAI = farAIDist();
    // ?simauto (#58): ver weg rijdende gewone auto's worden door de simulatieworker gestuurd (simbridge.js)
    // #804: per-frame budget voor de eerste padopbouw van nieuwe voertuigen
    const pathBudget = { left: PATH_BUILDS_PER_FRAME };
    const simCars = FLAGS.simworker && FLAGS.simauto && map.hasRoads() ? getSimBridge(map) : null;
    if (simCars) simCars.updateCars(dt, player, nietBijFoci(world, world.vehicles));
    for (let i = 0; i < world.vehicles.length; i++) {
      const v = world.vehicles[i];
      // police.js drives its own units; an abandoned or burning one just rolls out here
      if (v.driver === 'player' || v.isBoat || (v.isPolice && !v.disabled && !(v.hijacked && !v.driver))) continue;
      if (simCars && simCars.driveCar(v)) continue;
      // far ordinary traffic thinks less often on a CPU-bound machine (simload.js)
      if (farAI < Infinity && !keepVehicle(v) && skipFar(v, i, Math.abs(v.x - player.x) + Math.abs(v.y - player.y), dt)) continue;
      // simlagen (#18): gewoon verkeer op middenafstand denkt om de paar frames, met opgespaarde dt
      if (FLAGS.simlagen && !v.parked && !keepVehicle(v)) {
        const dd = Math.hypot(v.x - player.x, v.y - player.y);
        if (dd > 150 && stapSlaOver('auto', dd, i, frameNoSim)) { v._simDt = (v._simDt || 0) + dt; continue; }
      }
      const vdt = takeDt(v, dt);
      const tAi = performance.now();
      let tAi2 = tAi;
      try {
        updateTrafficAI(v, vdt, map, world, Math.random, { budget: pathBudget });
        tAi2 = performance.now();
        resolveVehicleBuildingCollision(v, map, vdt);
      } catch (err) { frameGuard.fail('verkeer-ai', err); } // één auto met een rare waarde stopt het verkeer niet
      { const tEnd = performance.now(), dAi = tEnd - tAi; if (dAi >= 15) hitchlog.note(`verkeer: ai ${(tAi2 - tAi).toFixed(0)} gevelbotsing ${(tEnd - tAi2).toFixed(0)} ${v.model ? v.model.name : '?'}${v.goal || (v.aiOpts && v.aiOpts.goal) ? ' doel' : ''}${v.parked ? ' geparkeerd' : ''}`, dAi); } // perf 21-12: welke auto het verkeer-segment lang maakt
    }
    // F2 (#1460): een gewone boot op meer dan 150 m van de dichtstbijzijnde speler denkt om de drie frames, met opgespaarde dt (zelfde afstandsband als
    // de auto's hierboven, simlagen.js; een boot beweegt traag, dus de stap blijft klein). De politie, missieboten en wat het verhaal stuurt blijven elk frame.
    for (let i = 0; i < world.vehicles.length; i++) {
      const v = world.vehicles[i];
      if (!v.isBoat || v.driver === 'player') continue;
      if (FLAGS.simlagen && !keepVehicle(v)) {
        const dd = afstandTotDichtstbij(world, v.x, v.y, player);
        if (dd > 150 && stapSlaOver('auto', dd, i, frameNoSim)) { v._simDt = (v._simDt || 0) + dt; continue; }
      }
      updateBoatAI(v, takeDt(v, dt), map, world, Math.random);
    }
    probe.mark('traffic');
    // #1065: een NaN in een auto of voetganger gaat eruit (afstandstoetsen zijn bij NaN altijd onwaar, dus het verkeersbeheer ruimde hem nooit op)
    if (++sweepTick % 30 === 0) {
      const sw = sweepNonFinite(world);
      if (sw.voertuigen + sw.voetgangers + sw.snelheid) frameGuard.fail('niet-eindige-waarde', new Error(`${sw.voertuigen} voertuigen, ${sw.voetgangers} voetgangers opgeruimd, ${sw.snelheid} snelheden op nul`), true);
    }

    if (!world.pigeonMode && !world.heliRun && !world.balloonRide) politieMetDoelwit(dt, world, updatePolice); // met een gast die gezocht wordt jaagt de politie op hem (#434)
    frameGuard.run('updateTrafficLaw', updateTrafficLaw, dt, world);
    updateOffences(dt, world, { signalsNear: trafficSignalsNear, phaseFor: trafficLightPhaseFor });
    frameGuard.run('updateMotorPolice', updateMotorPolice, dt, world);
    frameGuard.run('updateSchadevrij', updateSchadevrij, dt, world);
    frameGuard.run('updateAanhangers', updateAanhangers, dt, world);
    resolveVehicleVehicleCollisions(world.vehicles, world);
    tickBurningVehicles(world, dt);
    frameGuard.run('updateRailway', updateRailway, dt, world);
    if (cd.updateEvenementen) updateEvenementen(cd.updateEvenementen, world, calendarToday(world));
    updateWerf(dt, world, calendarToday(world), WERF_ENV); // een zeeschip wordt te water gelaten (#398)
    manageSeaShips(world, dt, WERF_ENV);
    updateGolven(world, dt); // kielzog en zeegang laten kleine vaartuigen wiebelen of omvallen (#417)
    // de routeplanner mijdt dichte afsluitingen van evenementen (#203)
    if (world.eventRouteSig !== routeSigDone) {
      routeSigDone = world.eventRouteSig;
      const n = calendarToday(world), hour = ((world.clock % 24) + 24) % 24;
      setRouteClosures(routeSigDone ? (x, y) => routePenalty(x, y, n, hour) : null, routeSigDone || '');
    }
    updateZeilvaren(dt, world, calendarToday(world));
    if (cd.updateStationLife) updateStationLife(cd.updateStationLife, world, { routes: getRoutes(), point: routePoint, day: calendarToday(world), createBoard: createStationBoard, trains: getTrains(), schaal: (86400 / DAY_LENGTH_S) * paceAt(world.clock), driving: getTrains().some((t) => t.state === 'player'), ...treinBord(world) });
    updateMovableBridges(dt, world);
    updateSluizen(dt, world);
    // a ship against a bridge deck: the crash sound of a car contact, by how hard the deck was hit (audio.js updateContactAudio)
    for (const h of updateBridgeHits(dt, world)) recordContact(h.boat, null, h.boat.x, h.boat.y, 0, 0, 4 + h.severity * 4, 0);
    if (FLAGS.brugbotsing) {
      bridgeDemoT += dt;
      if (bridgeDemoT > 6 && !bridgeDemoDone) bridgeDemoDone = !!startBridgeCrashDemo(world);
      stepBridgeCrashDemo(dt, world);
    }
    for (const v of world.vehicles) {
      if (!v.wrecked) checkVehicleWater(v, map, world);
    }
    frameGuard.run('updateHelis', updateHelis, dt, world);
    probe.mark('police+collide');
    if (!world.pigeonMode && !world.heliRun && !world.balloonRide) {
      frameGuard.run('updateCombat', updateCombat, dt, world);
      frameGuard.run('updateBullets', updateBullets, dt, world);
    }
    updateDrunk(dt, world);
    probe.mark('combat');
    if (kdt) { frameGuard.run('updatePedestrians', updatePedestrians, kdt, world); if (simKern.enabled) kernPeds.afterStep(world.pedestrians); }
    probe.mark('peds');
    // #1534: het blok 'wildlife' bevat veel losse systemen; elk stuk van 25 ms of meer komt als eigen regel in de haperingenlog
    let lapT = performance.now();
    const lap = (naam) => { const t = performance.now(); if (t - lapT >= 15) hitchlog.note('leven: ' + naam, t - lapT); lapT = t; };
    if (kdt) { frameGuard.run('updateWildlife', updateWildlife, kdt, world); if (simKern.enabled && world.wildlife) kernWild.afterStep(world.wildlife); }
    lap('dieren');
    takeAnimalHits(world, damagePlayer);   // a wolf bite on this device's player (provinceanimals.js; a guest queues its own in coopextra3d.js)
    tickSchaapontvoering(dt, world);
    lap('dierenbeten en schapen');
    frameGuard.run('updateStreetLife', updateStreetLife, dt, world);
    lap('straatleven');
    updateSkyProps(dt, world);
    lap('luchtprops');
    updatePigeonSpots(dt, world);
    updateHeliSpot(dt);
    updateBalloonCrafts(dt, world);
    lap('duiven, heli en ballonnen');
    updatePadelWorld(dt, world);
    lap('padel');
    tickActivityKinds(dt, world, 'world');
    lap('activiteiten');
    updatePoleVaults(dt, world);
    lap('polsstok');
    probe.mark('wildlife');
    if (!world.pigeonMode && !world.heliRun && !world.balloonRide) {
      frameGuard.run('updateMissions', updateMissions, dt, world);
      if (cd.updateSikkomFeed) updateSikkomFeed(cd.updateSikkomFeed, world);
      if (cd.updatePhoneFeed) updatePhoneFeed(cd.updatePhoneFeed, world);
      frameGuard.run('updateGarages', updateGarages, dt, world);
      updateParkeergarages(dt, world);
      updateHoreca(dt, world);
      frameGuard.run('updateShops', updateShops, dt, world);
      updateParkingLots3D(world);
      updateMarinas3D(world);
      updateWaterplekken3D(world);
      frameGuard.run('updateDiveFx', updateDiveFx, world, dt);
      frameGuard.run('updateDuikvondsten', updateDuikvondsten, world);
      frameGuard.run('updateAirfield3D', updateAirfield3D, world, dt);
      frameGuard.run('updateZeilwimpel3D', updateZeilwimpel3D, world);
      frameGuard.run('updateThermiek3D', updateThermiek3D, world);
      updateStreekplekken3D(world);
      updateFlitspaal(dt, world);
      if (cd.updateFlavour) updateFlavour(cd.updateFlavour, world);
      frameGuard.run('updateAtc', updateAtc, dt, world);
    } else updateMissions(dt, world);
    lap('missies en plekken');
    frameGuard.run('updateStory', updateStory, dt, world);
    frameGuard.run('softlock', updateSoftlock, dt, world); // P28 (B5): eigen tik, los van updateStory
    if (cd.updateGoal) updateGoal(cd.updateGoal, world);
    if (cd.updateOnboarding) updateOnboarding(cd.updateOnboarding, world);
    updateContextHints(dt, world);
    updateRadioHint(dt, world); // de hint voor het radiowiel (30-11)
    tickActivityKinds(dt, world, 'late');
    lap('verhaal en hints');
    if (cd.updateWeather) frameGuard.run('updateWeather', updateWeather, cd.updateWeather, world);
    if (cd.updateWorldEvents) updateWorldEvents(cd.updateWorldEvents, world);
    frameGuard.run('updateStreetEvents', updateStreetEvents, dt, world); // straatgebeurtenissen (#1316): alleen de host, een gast ziet ze via snapshot en rekwisieten
    frameGuard.run('updateVignetten', updateVignetten, dt, world); // levende vignetten (vignettenlive.js): plek-gebonden, deterministisch per dag en uur; ?perfoff=vignetten
    updateMuggings(dt, world); // beweegt de rover naar de speler: blijft elk beeld
    updateRoadRage(dt, world);
    if (cd.updateClearZones) updateClearZones(cd.updateClearZones, world);
    lap('weer en gebeurtenissen');
    updateInteriorIsolation(dt, world); // de wereld blijft buiten de binnenruimten (voetgangers, verkeer, props; de vaste lagen snijden zichzelf weg)
    updateDayNight(dt, world);
    if (cd.boerderijTijd) boerderijTijd(world); // de gewassen groeien in speltijd (#415)
    try { const dr = bezitDagTik(world); if (dr) { bezitDeliverLine(world, bezitOnDayReport(getBezit(), dr)); bezitDeliverRapport(world, dr); } updateBezitMarkers(world, dt); updateFarmWorkers(world, dt); updateSnackVans(world, dt); updateChainTrucks(world, dt); updateHerds(world, dt); updatePets(world, dt); } catch (e) { devWarn('main', e); } // personeel, pacht, vee en bedrijven per speldag; de palen in de wereld (epic Bezit)
    lap('bezit');
    if (cd.updateParcelAmbience) frameGuard.run('parcelambience', updateParcelAmbience, world, cd.updateParcelAmbience); // landelijkheid op niet-gekochte percelen (#1438)
    frameGuard.run('arenacrowd', updateArenaCrowd, world, dt); // het publiek van de Euroborg: alleen in de buurt actief, plafond per kwaliteit
    if (cd.updateCalendar) updateCalendar(cd.updateCalendar, world);
    if (cd.updateCityDay) updateCityDay(cd.updateCityDay, world);
    updateVoetbalDag(dt, world); // de nachten van de voetbalcarrière (#1110): zelfde signaal als de kalender, eigen teller
    updateVoetbalBeats(dt, world);
    updateCheats(dt, world);
    if (cd.updateRegioLeven) updateRegioLeven(cd.updateRegioLeven, world);
    if (cd.updateLivingWorld) frameGuard.run('livingworld', updateLivingWorld, cd.updateLivingWorld, world); // G44: voorbijgangers herkennen je, je daden op de radio
    if (cd.updateAchievementTracker) updateAchievementTracker(cd.updateAchievementTracker, world);
    updateRadio(dt, world);
    updateRadioVehicle(world); // de zender van het voertuig bij het instappen, de wereldradio bij het uitstappen (#988)
    lap('kalender en leven');
    probe.mark('systems');
  }

  input.reset();
  resetJumpWatch();
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  // #749: ook een afgebroken boot krijgt de zichtbare fout met de herlaadknop
  stopBootWatchdog();
  showBootFailure(bootErrorText(err));
  console.error(err);
});













