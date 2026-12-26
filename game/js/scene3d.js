import { hoofdspeler } from './players.js';
import { zetZoekcirkel } from './police/zoekcirkel3d.js'; // #1624: de zoekcirkel van de politieheli overdag
import { pedLeeftijd } from './pedcat.js'; import { leeftijdLook, farSchaal } from './pedlook.js'; import { npcLookVoorLeeftijd } from './leeftijdkleding.js'; // de leeftijdscategorie van een voetganger (#1460)
import { kledingweer } from './outfitgenerator.js';
import { createWaterBatcher } from './scene/waterbatch.js'; import { shoreItems, registerShoreItems, dropShoreItems } from './scene/shoreitems.js'; // de oeveritems die de shoreBatcher samenvoegt
import { coveredDrawDue, sluitWarmPlek } from './loadlogic.js';
import { fadeStepDt, fadeInStep, fadeOutStep } from './pedfade.js';
import { updateAircraftMesh, updateAircraftDebris } from './aircraftfx3d.js';
import { updatePlaneGear } from './planegear.js';
import { updateAircraftLights } from './aircraftlights3d.js';
import { fireAnchor, fireLook } from './aircraftdamage.js';
import { camRaycastObject } from './scene/camraycast.js';
import { setBlobHost, initBlobPool, addBlobShadow, zetBlobPool } from './scene/blobschaduw.js'; // #497: de blobschaduw-pool
import { setSpeechBubbleHost, syncSpeechBubbles } from './scene3d/speechbubbles3d.js'; // #497: de spraakbellen (DOM-billboards)
import { FLAGS, perfOff } from './devflags.js';
import { holdSkeleton, holdHiddenFigure } from './skeletonhold.js';
import { sfxLinks } from './latehooks.js';
import { MODS } from './cheatmods.js';
import { gridItems } from './spatialgrid.js';
import { terrainHoleRows } from './terraincache.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import './lightpatch.js'; // de nachtlichtenpool slaat uitgedoofde lichten over in elke shader (zie daar)

const _camHits = [];
import { buildBuildingMesh, setBuildingMap, setNightFactor, setPartsInUse, ownBuildingModel } from './models3d_buildings.js';
import { updateDiscoLamp } from './discolight.js';
import { buildVehicleMesh, updateVehicleWheelSpin, applyFlatTire, setBusRearAngle, updatePoliceLamps, updateIndicatorLamps, updateBrakeLamps, syncPoliceMount, riderSeatFor, attachHelmet, syncRiderHelmet, releaseVehicleGeometries } from './models3d_vehicles.js';
import { bikeStijlNaam, bikeHipX, bikeHipY } from './vehicle_bike.js';
import {
  buildVehicleImpactSparkMesh3D, updateVehicleImpactSparkMesh3D,
  vehicleNeedsFireEffect, vehicleSmokeOnly, buildVehicleFireMesh3D, updateVehicleFireMesh3D,
  vehicleJustWrecked, buildVehicleExplosionMesh3D, updateVehicleExplosionMesh3D,
  sampleBusTrail, busTrailerPose, buildSplashMesh3D, updateSplashMesh3D, SPLASH_LIFETIME,
  spawnVehicleOnRoad, spawnBoatOnWater, spawnPoliceBoatOnWater, TRAFFIC_MODELS,
} from './vehicle.js';
import { DEAD_DURATION } from './pedconst.js';
import { attachCarry, carryPose } from './streetlife3d.js';
import { gastheerAvatar, metgezelSleutel, ownAvatarDraw, companionTaken } from './coopclient.js'; import { avatarLook, avatarLabel, lookMeshArgs } from './coopspeler.js'; import { figureKey } from './multiplayerfigure.js'; import { makeLabel } from './avatarlabel3d.js'; // de gastheer bij een gast als zijn online-avatar (#455)
import { buildPersonMesh, setModularPlayerLooks, releasePersonGeometry, animatePersonWalk, plantFeet, applyAttackPose, applyHitReaction, setHeldWeapon, seatPose, seatedY, waveOverlay, juichOverlay, carryOverlay, TAMMO_APPEARANCE, ANITA_APPEARANCE, fistOverlay, modularUmbrella } from './models3d_people.js';
import { syncDoorsNear, vraagVoorAnim } from './vehicledoors3d.js';
import { syncCabins } from './cabin3d.js';
import { spelerEtenUpper } from './spelereten.js';
import { updateRitCabine, syncTreinKader } from './ritcabine3d.js';
import { zetVrachtStencilProbe } from './vrachtruimte3d.js';
import { syncAutoStuur } from './autointerieur.js';
import { syncVoertuigBediening } from './voertuigbediening.js';
import { syncHaltefiguren } from './haltefiguren3d.js';
import { seatedOf } from './occupants.js';
import { driverLookSeed } from './lookseed.js';
import { hasAiDriver, driverFigureDist, isOpenVehicle } from './driverrule.js';
import { needsRiderSync, ensureRiderPosed } from './fatbikerider.js';
import { vehicleSeat, syncBikeRiderPedals, placeSeated, placeSeatedLocal, makeSeatTracker, trackSeat, drawTransition, syncBoatCrew } from './seating3d.js';
import { vehicleHeight } from './vaultkit.js';
// #497: de pure camera-meetkunde (volgcam buiten de wagen, prop- en boomray, ellipsoïde) staat in cammath.js.
import { camClearOfVehicle, rayCylinder, segHitsEllipsoid, vehicleCamRig, followYawStep, camInsideFigure, anchorCarry } from './cammath.js';
import { meerijCamVoertuig } from './multiplayermeerijcam.js';
// De publieke naam blijft in scene3d.js staan voor bestaande lezers.
export { camClearOfVehicle };
import { updateSwimmers3D } from './swimmers3d.js';
import { neutralPose, applyPose } from './actoranim.js';
import { waggel, juichSterkte, juichHoek } from './vrijgezellen.js';
import { vaultPose } from './vaultpose.js';
import { zwemStand, klimStand, aaienStand, fietsHouding } from './bewegingrules.js';
import { driveRagdoll, syncBikeRider } from './ragdoll.js';
import { lieLift } from './ragdollrest.js';
import { applyWeatherToScene3D } from './weather.js';
import { quakeJitter } from './eventrules.js';
import { buildFlitspaalMesh3D } from './flitspaal.js';
import { getHorecaForRender, horecaBadges3D, horecaPads3D, updateHorecaPads3D } from './horeca.js';
import { buildWildlifeMesh3D, wildlifeShadowSize, animateWildlifeMesh3D } from './wildlife.js';
import { buildMissionMarker3D, updateMissionMarker3D, buildWaypointDotMesh3D } from './missionmarker3d.js';
import { syncTrafficLights3D, setTrafficLightGlow } from './trafficlights.js';
import { isRangedWeapon } from './weapons.js';
import { getCombatEffect } from './combateffect.js';
import { scopeEye } from './scopeaim.js';
import { alignPlayerFlash } from './gunfx3d.js';
import { sharedWaterMaterial, updateWaterMaterial, buildWaterGeometry, auditWaterMeshes } from './water3d.js';
import { syncBoatWakes3D, buildWakeWarmup } from './boatwake3d.js';
import { animateBoat } from './scene3d/boatbuoy3d.js';
import { buildPolyGeometry } from './scene3d/shapegeo3d.js';
import { buildKissHeartMesh, buildHighFiveStarMesh } from './scene3d/kissheart3d.js';
import { FADE_STEPS, applyPedFade } from './scene3d/pedfade3d.js';
import { insideBuilding } from './buildinghit.js';
import { pullOutOfFacade } from './camsafe.js';
import { camPoseOk } from './camerahouder.js';
import { bindPrewarmHost, scanForPrewarm, withLightRig, prewarmLightVariants, prewarmQueued } from './scene3d/prewarm3d.js';
import { updateStaticHold, isStaticHeld, staticHoldStats } from './scene3d/statichold3d.js';
import { sceneCensus } from './scene3d/census3d.js'; // scene-telling per soort // vaste groepen buiten de matrixwandeling (?perfoff=standvast)
import { bindCullHost, cullOffscreenActors, restoreCulledActors, culledActors, knownGroupSphere, verifyShadowBox, culledGroups, culledGroupCount, renderStreamStats } from './scene3d/cull3d.js';
export { toggleLightRig } from './scene3d/prewarm3d.js';
import { seaExtra } from './golven.js';
import { sleepingParkedCars, setParkedRadius } from './parkedcars.js'; import { createParkedPrebuild } from './parkedprebuild.js'; // #1534
import { syncParkedLayer, setParkedGlowNight, parkedPending, keepUntilBaked } from './parked3d.js';
import { tickVehicleLooks } from './vehiclelook3d.js';
import { requestShore, updateShore } from './quaywalls.js';
import { getWaterIndex, waterIndexAt, waterClearance } from './waterindex.js';
import { makeSwimCam, stepSwimCam, swimPitchFloor, swimCamMinY, swimLookDrop, swimMeshPose } from './swimcam.js'; // volgcam van een zwemmer (zwemcamera 29-11)
import { setTreeMeshBuilder } from './treeprops.js';
import { buildBreakablesWarmup, setBodyWarmer } from './breakables.js';
import { buildTerrainMesh3D, terrainArrays, terrainGroup, createTerrainMaterial, applyWetGround, WET_UNIFORMS } from './terrain3d.js';
import { ReliefPatches } from './terrainrelief3d.js';
import { liftRoadGroup, buildingLift } from './terrainlift.js';
import { runGeo, geoWorkerActive, geoFrame } from './geojobs.js';
import { sliceFrame } from './workers/mainslices.js';
import { noteStreamFocus, noteStreamView, streamAheadHere, streamRank, streamNear } from './streambudget.js';
import { paceFor, aheadFor } from './lodpace.js'; // het bouwtempo per stand (29-11)
import { applyCutMask, initCutMask, setCutMaskCenter } from './cutmask3d.js';
import { updatePortals } from './portalcut3d.js';
import { roofTopNear } from './cameraroof.js';
import { buildRailDecks, disposeStructureGeometries } from './roadstructures3d.js';
import { snapShadowCenter, shadowPassSkipped } from './shadowsnap.js';
import { buildPoliceHeliMesh3D, updatePoliceHeliMesh3D } from './police.js';
import { updateSkyProps3D, buildBalloonWarmup } from './skyprops3d.js'; import { updateHorizon } from './horizon3d.js';
import { WATER_Y, isInWater } from './util.js';
import { buildingAt } from './tileplace.js';
import { preloadLandmarkModels, onLandmarkModelLoaded } from './landmarkmodels.js';
import { heroCensus } from './landmarks/herolayer3d.js';
import { onSettingsChange, getSettings, QUALITY_PRESETS } from './settings.js';
import { cameraStandFactor } from './camerastand.js'; // golf4-g1 (B7)
import { VOLUME_KEYS } from './sfx/volume.js';
import { makeLean, stepCamFeel } from './camlean.js';
import { effectsFor, shakeAmount } from './a11ylogic.js';
import { reducedMotion } from './motion.js';
import { dynamicScale, cpuLevel, currentPreset, shadowDistFactor, shadowEveryFourth, bloomOn, qualitySnapshot } from './gfxprofile.js';
import { setAnimalLodPreset } from './meshlod.js';
import { setLodPreset, setLodChainsLazy, updateLodObjects, lodFadeMaterial, lodScale } from './lodkit3d.js'; import { setLodViewSpeed } from './lod3d.js'; // #1423
import { GLSL_DETAIL_HEAD_VERT, GLSL_DETAIL_VERT, GLSL_DETAIL_HEAD_FRAG, GLSL_DETAIL_FRAG, BUILDING_FADE_BAND, fadeBandStep } from './buildingfade.js';
import { registerLodModel, lodSpec } from './lodregistry.js';
import { adaptedShadowLevel } from './shadowlevel.js';
import { treeSyncDue } from './treesync.js';
import { roadBuildAllowed, createHeavyRoadGate, ROAD_BUILD_MAX_PER_FRAME } from './roadbudget.js';
import { applyEdgeFade, edgeFadeClone } from './edgefade3d.js';
import { applyInteriorCut, cutTwinOf } from './interiorcut3d.js';
import { streamPlanner } from './streamplanner.js';
import { canSkipPass, bandFor, BAND_M } from './buildsyncband.js';
import { selectRing, createRingSmoother, hystVisible, facadeBand, facadeSpeedScale, ringSpeedScale, RING_KEEP_MAX, boundsDist, facadeFloor, buildRank, nearUrgent, ringFloor } from './lodstable.js';
import { glassMaterial } from './interiorglass.js';
import { detailMaterial } from './models3d_buildings.js';
import { setBuildingDetailLevel } from './buildingdetail.js';
import { setTop5000Quality } from './top5000.js';
import { top5000NearMesh } from './top5000near.js'; // het nabije detail van de top 5000: een mesh, twee tekenaanroepen
import { streamLead, STREAM_SPEED_MIN } from './streambudget.js';
import { flightFog, flightReach, flightCameraFar, stepReach, noteFlight, flightFarBudget, flightBand } from './flightview.js';
import { fadeBand, loadRadius } from './popinrules.js';
import { VIEW_DISTANCES, viewDistanceFor, viewContext, detailDistanceFor, fogRange, DETAIL_BASE } from './viewdist.js';
// waar de camera is voor de terugval van Ultra (viewdist.js viewContext): in de lucht en op het water blijft de verste zichtafstand
let viewCtx = 'stad';
import { glanceAt, shareFeet } from './gait.js';
import { lifeTier } from './actorlife.js';
import { createFarCrowd, FAR_CROWD_FROM, FAR_CROWD_BACK } from './farcrowd3d.js';
import { resetModularGeoBudget, setModularMood, loadModularPeople, buildModularPerson, buildModularFromAppearance, modularReady, setModularLod, lodForDistance, setModularLodPreset, mensenFase, modularRemoteUpper, modularUpper, modularUpperItem } from './modularpeople.js';
import { walkingUpper } from './dailyrhythm.js';
import { encodeUpper, zetHandelingParams } from './animstate.js';
import { terugInstelling } from './camerarecenter.js'; // #1616
import { NEAR_MIN, cameraNearTarget, stepNear, parseNearFlag, parseFarFlag } from './cameranear.js';
import { compareOpaque } from './drawpool.js';
import { emptyDraw } from './idledraw3d.js';
import { buildingBatcher, roadBatcher, facadeBatcher, shoreBatcher, drawHub } from './staticbatch3d.js';
import { gateRoadReach } from './roadview.js';
import { simLevel } from './simload.js';
import { beginWheels, addVehicleWheels, endWheels } from './wheelinstances3d.js';
// ?nobatch: every building drawn on its own (A/B checks of the batching)
const NO_BATCH = FLAGS.nobatch;
const NO_WHEEL_INSTANCES = NO_BATCH;
const wheelFrustum = new THREE.Frustum(), wheelProj = new THREE.Matrix4();
import { hideWaymarkers3D } from './waymarkers3d.js';
import { setMarkerCamera, setMarkerEnv, disposeWorldMarker3D } from './worldmarker3d.js'; // #1065
import { OUTLINE_MAT } from './pixelart3d.js';
import { createSkyUniforms, buildSkyDome, createEnvironmentUpdater, setStarOpacity, setStarShare, SKY_HORIZON } from './sky3d.js';
import { computeLighting, dayState } from './daynight.js';
import { fanLookFor, NEAR_HORECA_M } from './fansjaal.js';   // fans met de groen-witte stadssjaal op wedstrijddagen
import { shadowSoftness } from './sunrules.js';
import { wijkProfileAt } from './trafficfleet.js';
import { pedRole, npcLook } from './clothing.js';
import { wedstrijddagAandeel } from './outfitrol.js'; // supporters alleen rond een thuiswedstrijd, in groepjes bij het stadion (#1151)
import { monumentAreaKey } from './heritagearea.js';
import { applyTreeWind, stepTreeWind } from './treewind3d.js'; // wind in de bomen (13-12): kroon en stam wuiven in de vertexshader
import { updateAtmosphere, updateCloudShadow, bindAtmosphere } from './atmosphere3d.js'; // hoogtenevel en zonnegloed in de mist (13-12); vóór het eerste programma geladen
import { applyWorldGrade } from './worldgrade3d.js'; // wereldkleur (21-11): saturatie, tinten en mist van de dag
import { createPostFX, setSpeedStreak } from './postfx3d.js';
import { streakAmount } from './landfeel.js';
import { noteGfxEvent, watchContext, gpuRamp } from './blackframe.js';
import { watchDevicePixelRatio } from './dprwatch.js';
import { spawnExplosionFx, setFxCamera } from './fx3d.js';
import { litFraction, moonPhase, STAR_SHARE, foliageGlow } from './nightrules.js';
import { qualityLook, SKYLINE_FOG, sunGlow } from './weatherlook.js';
import { buildCloudLayer, updateCloudLayer } from './cloud3d.js';
import { initNightLights, setNightLightQuality, updateNightLights, isLightRigOn, nightPoolSize } from './nightlights3d.js';
import { initKunst, updateKunst } from './kunst/kunst3d.js'; // de top 100 kunstwerken (v077, docs/KUNST-ONTWERP.md)
import { initAmbience, updateAmbience } from './ambience3d.js'; // wereldsfeer (v077): lichtsnoeren, neon, Witte Paard, schepen, duiven (docs/SFEER-ONTWERP.md)
import { createFarLOD, lodShared } from './farlod.js';
import { reshapeHomeTowerRow } from './homefootprint.js';
import { SECTION, TILE_M, tileOrigin } from './gdt.js';
import { initRailway3D, updateRailway3D, prewarmRailAt, buildTrainWarmup } from './railway3d.js';
import { binnenTreinOog } from './treininterieur.js'; // F4n: geen camerabewaker binnen in de trein
import { updateStationCrowd3D } from './stationlife3d.js';
import { updateEvenementen3D } from './evenementen3d.js';
import { updateWerf3D } from './werf3d.js';
import { today as calendarTodayEv } from './calendarday.js';
import { railZ, TRAIN_TYPES } from './railway.js';
import { cameraFocus } from './tilefocus.js';
import { initMovableBridges3D, syncMovableBridges3D, updateMovableBridges3D, openBridgeRoads } from './movablebridges3d.js';
import { chamberLiftAt } from './sluizen.js';
import { surfaceLift, surfaceLiftAt, waterSurfaceAt } from './waterlevels.js';
import { tickGetij } from './tidewater.js'; // #1460: de zee volgt het getij
import { markerBaseY } from './beacon_base.js'; // 29-11: ringen en bakens op het water staan op het water
import { updateSluizen3D } from './sluizen3d.js';
import { initStreetFurniture3D, updateStreetFurniture3D } from './streetfurniture3d.js';
import { TREE_DRAW_DIST, TREE_SLACK_M, treeNearRadius, impostorFrom } from './treelod.js';
import { treeFarLevels } from './treelodplan.js';
import { treeDims, treeColor, crownBump, crownShade, SPECIES, TREE_FLAG } from './greenery.js';
import { buildCanopies, streamCanopies } from './canopies3d.js';
import { streamRoadClosures } from './roadclosures3d.js';
import { buildPerrons3D } from './perrons3d.js';
import { initGrass, updateGrass, grassFarColor, grassFarRank } from './grass.js'; import { dsWereld } from './worldpalette.js';
import { initVeldLaag, updateVeldLaag } from './soccerfield3d.js';
import { initHorecaZaken, updateHorecaZaken } from './eatery3d.js';
import { updateCountryside, countrysideQueued } from './countryside.js';
import { createTextureWarm } from './texturewarm.js'; // #1354: texturen vooraf naar de GPU, binnen een tijdbudget
import { collectReady, NEAR_R } from './readysensors.js';
import { leadFor, modeOf } from './tileready.js'; // #1354: wat staat er per niveau van tegel-klaar nog open (tileready.js)
import { programsPending } from './programwarm.js';
import { queueNear } from './benchsettle.js';
import { updateOmmelandLandmarks } from './ommelandlandmarks.js';
import { updateHeroProvincie } from './landmarks/heroprovincie_layer3d.js';
import { setCountryNight, setCountryFacadeLevel } from './countrybuilding.js';
import { edgeDistance, setCountryBounds } from './countryfield.js';
import { propRayHit, CAM_PROP_PAD } from './camprops.js'; // camera trekt in voor bomen en vaste props
import { lookTurn, lookEventPx, followLerpStep } from './cammotion.js'; // #1553: de camerabeweging
import { interiorArmFactor, guardInterior } from './interiorcam.js'; // #1517: een binnenruimte heeft een kortere arm en meubels in de straal
import { probe } from './hitchprobe.js';
import { hitchlog } from './hitchlog.js';
import { applyDrunkCamera } from './drunk.js';
// #833: de eerste-persoonstand, de camera en het interieur staan in firstpersoncam.js
import { fpSync, fpCamera, FP_VIEW, FP_HIDE, FP_CUT, FP_INCABIN, FP_TOGGLE } from './firstpersoncam.js';
import { GROUND_LAYER, SIDEWALK_EXTRA, PAVED_MATS, buildRoadGroup, setRoadNetwork, getRoadQualityVersion, roadFarColor, roadGeometryReady } from './roadsurface.js';
// route-ribbon, waypoint-beacon en setRouteLinks: eigen module onder scene3d/ (#502)
import { updateRouteRibbon3D, hideRouteRibbon3D, setRouteRibbonScene } from './scene3d/routeribbon3d.js';
import { lookBackActive, chaseFollowLerp } from './controls.js';
// de vaste cameraregels (verhouding, verticale kijkhoek, volgplek, harde snee):
// los van three.js zodat scripts/camera_mobiel_test.mjs ze per scherm narekent (#463)
import { zitCamWaarden } from './zitcam.js';
import { cameraAspect, cameraVerticalFov, followCameraPose, cameraSnapNeeded, camPushRaysNeeded, pitchForMouse, DEFAULT_PITCH } from './cameraplan.js';
import { gameBusy } from './busy.js';
import { compileTarget } from './compiletarget.js';
import { createLinkPoll } from './linkpoll.js';
import { programWatch } from './programwatch.js';
import { withBorrowedSetLightsHidden } from './setlights.js';
import { arenaFlood } from './arenacrowd3d.js';
import { withParkedMaterials } from './launchcompile.js';
import { waitCircleAt, playerWaits } from './wachtkring.js';
// A genuine WebGL 3D view of the exact same world state the 2D canvas game
// draws - same x/y meters, same b.h building heights, same vehicle/pedestrian
// arrays. Nothing about gameplay/physics/collision changes here; this module
// only ever READS world and mirrors it into a Three.js scene with a
// Classic third-person follow camera. World mapping: three.x = world.x,
// three.z = world.y, three.y = up (meters, roughly 3m per building level).

// De wateren die getekend worden: uit het waterraster (niet uit de hele array, #524),
// zonder de tweeling die een meer twee keer mapt (#231; tileworld.js fromTiles zet die
// in map.duplicateWater: het gestreamde pad laat hem helemaal weg).
// Alle kaartvragen (waterNear, waterIndexAt, varen) houden beide rijen: alleen het tekenen slaat de
// dubbel gemapte over, anders wordt hetzelfde water twee keer over elkaar getekend (donkerder en rommelig).
// The same list determines the terrain holes and the fingerprint of the baked
// ground (terraincache.js), so it comes from one function.
const waterRows = terrainHoleRows;
const waterNearDrawn = (map, x, y, r) => {
  const list = map.waterNear(x, y, r);
  return map.duplicateWater ? list.filter((w) => !map.duplicateWater.has(w)) : list;
};

import { LEVEL_HEIGHT } from './worldscale.js';
import { interiorCensus } from './interiorcensus.js'; // __scene3d.interiors(): tellers per interieur (INTERIEUR-PERFORMANCE eis 9)
let DRAW_DIST = DETAIL_BASE; // the high-detail radius (viewdist.js detailDistanceFor)
// Canals/Diepenring sit visibly below street level (a real quay is a step
// down, not flush with the road) - also keeps water from ever competing
// with the ground/road planes for the same depth-buffer range. Was -0.35,
// only 5cm below the terrain's own -0.4 base (and well within the terrain
// shader's own bump displacement range) - nowhere near enough of a drop to
// read as "the canal sits below street level" from a close-up 3rd person
// camera; pushed meaningfully lower instead (WATER_Y in util.js).
const TREE_DIST = TREE_DRAW_DIST; // treelod.js
let viewDist = VIEW_DISTANCES.normaal;
let farLod = null;
const landmarkBuildings = [];
let landmarkDirty = false; // (#314 C1) een tegel met een landmark ging weg: de lijst opschonen
// Per quality level: shadow map size and frustum half-width (m).
const SHADOW_LEVELS = {
  laag: { size: 1024, half: 40, radius: 1.5, normalBias: 0.05 },
  middel: { size: 2048, half: 36, radius: 1.5, normalBias: 0.03 },
  hoog: { size: 4096, half: 32, radius: 1.2, normalBias: 0.02 },
  // #658: de zuinige 'hoog'-variant voor een machine die zich terugschroeft
  hoog2048: { size: 2048, half: 32, radius: 1.2, normalBias: 0.02 },
};

let renderer = null, scene = null, cam = null, canvas3 = null;
let shadowBaseLevel = 'hoog'; // #658: kwaliteitsniveau uit de instellingen
// #792: de adaptieve trap mocht de schaduwmap heen en weer laten flippen: elke opstap
// 2048 -> 4096 is een nieuwe kaart van 67 MB plus een volle schaduwpas (hitch). Neerschakelen
// (een kleinere kaart) gaat meteen; opstappen pas als de machine een lange tijd goed beeld
// houdt. Zo kost een korte terugval hooguit één neerschakeling, geen op-en-neer.
const SHADOW_UPGRADE_MS = 120000;
let shadowMapLevel = null; // laatst toegepaste niveau
let shadowUpgradeAt = 0; // performance.now() waarop voor het eerst een grotere kaart gevraagd werd
let shadowUpgradeTimer = 0;
let terrainMesh = null;
// #804: het terreinmateriaal hangt in userData; een Group met een eigen `material`
// laat renderer.compile(scene) crashen. Deze helper houdt beide paden (worker en
// fallback) gelijk en werkt ook voor een echte Mesh.
const terrainMaterialOf = (o = terrainMesh) => (o ? (o.userData && o.userData.terrainMaterial) || o.material || null : null);
// The relief (#269): the map (what stands flat is lifted by the relief under it) and the patches of ground that rise above the flat ground
let liftMap = null, reliefPatches = null;
let terrainPending = null;
// #749: sterft of hangt de geometry-worker, dan wacht de boot (main.js: await terrainReady)
// anders eeuwig op het terrein. Na deze tijd bouwt de hoofdthread de terugval zelf.
const TERRAIN_READY_DEADLINE_MS = 20000;
// resolves once the terrain is in the scene (built in the geometry worker)
export function terrainReady() {
  return terrainPending || Promise.resolve();
}
let followYaw = 0;
// orbit radius kept constant so pitch changes swing the camera around the
// player like a classic open-world camera (higher/steeper looking down, lower/flatter
// looking up) instead of just sliding the camera height up and down in place
const ORBIT_RADIUS = Math.hypot(2.6, 2.6);
// muis bovenin het scherm geeft een lage, bijna level stand, onderin een steile;
// zonder muis geldt DEFAULT_PITCH (cameraplan.js, #463)
// mouse-look goes lower still: below LOOK_UP_FROM_DEG the camera sinks to
// the ground and the view tilts up towards the rooftops and the sky
const PITCH_LOOK_MIN_DEG = -16;
const PITCH_LOOK_MAX_DEG = 60;
const LOOK_UP_FROM_DEG = 10;
const LOOK_UP_LIFT = 1.7;
let followPitch = DEFAULT_PITCH;
const swimCam = makeSwimCam();
let sitKind = null; // de soort zitplek waar je laatst zat (zitcam.js): de camera blendt er zacht uit
let sitCam = 0; // 0..1: wie zit (#1400) ziet de camera een tikje lager en dichterbij; lokaal per speler, zonder bericht
const SIT_CAM_ZOOM = 0.2, SIT_CAM_DROP = 0.28;
let lookPitchTarget = followPitch;
let lookYaw = 0;
let lookYawIdle = 0;
const MOUSE_LOOK_PER_PX = 0.0025;
const LOOK_RECENTER_DELAY = 1.7;
// at speed an orbited view holds much longer before swinging back behind
const LOOK_RECENTER_DELAY_FAST = 4.5;
const LOOK_FAST_SPEED = 25; // m/s
let camWasInVehicle = false;
let lookBackWas = false;
// eerste persoon (#833): de glue staat in firstpersoncam.js; hier alleen het kijkdoel-tijdelijk object
const _fpLook = { x: 0, y: 0, z: 0 };

const buildingMeshes = new Map();
// Buildings are built once and cached above: if a landmark's real model loads (async) after its procedural fallback was cached,
// drop that entry so the next syncBuildings() rebuilds it with the real model.
onLandmarkModelLoaded((name) => {
  for (const [b, mesh] of buildingMeshes) {
    if (b.name !== name) continue;
    scene.remove(mesh);
    buildingMeshes.delete(b);
  }
});
// Buildings drawn by someone else for a while (home.js: the flat's tower as a
// cutaway): no mesh shown, not in the camera's collision set.
const hiddenBuildings = new Set();
export function setBuildingHidden(b, hidden) {
  if (hidden) hiddenBuildings.add(b); else hiddenBuildings.delete(b);
  const mesh = buildingMeshes.get(b);
  if (mesh) mesh.visible = !hidden;
  // (#917) de verre laag tekent hetzelfde gebouw als kist: een kit-kerk of -molen die
  // de detailring verbergt hoort daar ook weg (anders flikkert het blok door de kit)
  if (hidden && farLod) farLod.hideBuilding(b);
}
const roadMeshes = new Map();
const waterMeshes = new Map(); let waterBatcher = null; // waterbatch.js: the water surfaces merged per cell
const vehicleFireMeshes = new Map();
let impactSparkEffects = [];
let vehicleExplosionEffects = [];
const vehicleMeshes = new Map();
export const getVehicleMesh = (id) => vehicleMeshes.get(id); // voor coopzitten3d.js: de extra spelers zitten in het model van de gastheer (#434)
const doorAsk = new Map(); // voertuig -> deurvraag uit de in-/uitstapanimatie (vehicledoors3d.js)
const pedMeshes = new Map();
const wildlifeMeshes = new Map();
let flitspaalBuilt = false;
let horecaBuilt = false;
let horecaPads = null, horecaBadges = null;
const staticProps = [];
let policeHeliMesh = null;
let playerMesh = null;
let playerCharacter = 'tammo';
let ownRiderAppearance = null; // G48: de eigen figuur op de fiets of scooter (anders Tammo of Tessa)
// G48: het uiterlijk (buildPersonMesh-opties) van je eigen figuur, of null voor Tammo of Tessa
function ownAvatarAppearance(av) {
  if (!av) { ownRiderAppearance = null; return null; }
  const [shirt, skin, opts] = lookMeshArgs(avatarLook(av), { tammo: TAMMO_APPEARANCE, anita: ANITA_APPEARANCE });
  ownRiderAppearance = { ...(opts || {}), shirt, skin };
  return ownRiderAppearance;
}
let companionMesh = null;
let companionCharacter = null;
const playerSeatTr = makeSeatTracker();
const companionSeatTr = makeSeatTracker();
let playerRider = null;
let playerRiderChar = null;
let missionMarkerMesh = null;
const splashMeshes = new Map();
const missionWaypointDotMeshes = new Map();
let missionWaypointSetKey = null;
const bulletMeshes = new Map();
const sparkMeshes = new Map();
const kissMeshes = new Map();
const bewegPose = neutralPose();
const rijderHouding = { lean: 0, armZ: 0, armX: 0 };
let sun = null;
let hemi = null;
let skyDome = null;
let cloudLayer = null;
let starShare = 1;
let skyUniforms = null;
let envUpdater = null;
let postfx = null;
let bedMaterial = null;
// Direction towards the sun (or moon at night); driven by daynight.js.
const sunDir = new THREE.Vector3(120, 110, 70).normalize();
const SUN_DIST = 160;
let shadowHalf = SHADOW_LEVELS.hoog.half;
const _yAxis = new THREE.Vector3(0, 1, 0);
const _lightRight = new THREE.Vector3();
const _lightUp = new THREE.Vector3();
const _shadowCenter = new THREE.Vector3();
const camRaycaster = new THREE.Raycaster();
const camRayOrigin = new THREE.Vector3();
const camRayDir = new THREE.Vector3();
const CAM_CLEARANCE = 0.9; // must stay above the camera's 0.5m near plane
const CAM_PUSH_DIRS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
// follow-cam pull-in when a wall blocks the orbit (see updateCamera)
const CAM_MIN_DIST = 1.3;
const CAM_PULL_OUT_RATE = 3.2; // 1/s: easing back out takes ~0.5 s
const CAM_PULL_LIFT = 0.7; // m of extra height when fully pulled in
let camPull = 1;
let camPullReset = true;
const CAM_TARGET_RADIUS = ORBIT_RADIUS * 5 + CAM_CLEARANCE + 2;
const camTargetList = [];
// the footprints [minx, miny, maxx, maxy, ...] of the targets above that have one, and whether every target has one (a target
// source of another module has none): with them the five push rays are skipped when the camera is clear of all of them
const camTargetBounds = [];
let camTargetsBounded = true;
export const camPushStats = { cast: 0, skipped: 0 };
let lastPx = null, lastPy = null;
const camBase = new THREE.Vector3();
let camBaseInit = false;
let camAnchorPrev = null; // het oog boven het voertuig in het vorige beeld (S9b, anchorCarry)
// jachtgeweer scope (world.scoped, combat.js): 0 = normal camera, 1 = through the scope
let scopeBlend = 0;
const CAM_SHAKE_TIME = 0.6;
const DRIVER_FIGURE_DIST = 70;
const CAM_SHAKE_MAX = 0.28;

// Tree crowns can't be pulled in for (a street of trees would make the
// camera pump in and out), so a crown the camera is inside of, or that hides
// the player, is left out of the instanced trees for as long as it's in the way.
const _camHideNext = [];
// trunks (cutscene camera, 29-11 polish H1): a trunk that stands between the camera and what it films hides the whole tree (N3: the
// trunk filled the over-the-shoulder shot of Beppe and Tammo), not only the crown.
const camTrunkHidden = new Set();
const _camTrunkNext = new Set();
function updateCamTreeHiding(map, ex, ey, ez, cx, cy, cz, trunks = false) {
  _camHideNext.length = 0;
  _camTrunkNext.clear();
  const dx = ex - cx, dy = ey - cy, dz = ez - cz;
  const len = Math.hypot(dx, dz);
  for (const t of map.treesNear(cx + dx * 0.5, cz + dz * 0.5, len * 0.5 + 4)) {
    if (t._broken) continue;
    const d = treeDims(t);
    const crownY = d.cy;
    const pad = CAM_PROP_PAD;
    // camera inside (near plane padded), or the crown between camera and eye
    const hit = segHitsEllipsoid(cx, cy, cz, 0, 0, 0, t[0], crownY, t[1], d.r + pad, d.ry + pad)
      || segHitsEllipsoid(cx, cy, cz, 0, 0, 0, t[0] + d.lx, d.ly, t[1] + d.lz, d.lr + pad, d.lr * 0.85 + pad)
      || segHitsEllipsoid(cx, cy, cz, dx, dy, dz, t[0], crownY, t[1], d.r, d.ry)
      || segHitsEllipsoid(cx, cy, cz, dx, dy, dz, t[0] + d.lx, d.ly, t[1] + d.lz, d.lr, d.lr * 0.85);
    if (hit) _camHideNext.push(t);
    else if (trunks && len > 1e-3 && trunkOnSight(t, d, cx, cy, cz, dx, dy, dz, len)) { _camHideNext.push(t); _camTrunkNext.add(t); }
  }
  let same = _camHideNext.length === camTreeHidden.length && _camTrunkNext.size === camTrunkHidden.size;
  for (let i = 0; same && i < _camHideNext.length; i++) same = camTreeHidden.includes(_camHideNext[i]);
  for (const t of _camTrunkNext) if (same && !camTrunkHidden.has(t)) same = false;
  if (same) return;
  camTrunkHidden.clear();
  for (const t of _camTrunkNext) camTrunkHidden.add(t);
  camTreeHidden.length = 0;
  for (const t of _camHideNext) camTreeHidden.push(t);
  camTreeHiddenKey = camTreeHidden.map((t) => t[0] + ',' + t[1]).join(';');
}

// True als de stam van boom t (maten d) het lijnstuk camera -> doel kruist, onder de stamhoogte; het doel zelf (de laatste 0,6 m plus de
// stamdikte) telt niet: een persoon naast een boom is geen obstakel. Coordinaten als in updateCamTreeHiding (x, hoogte, z).
function trunkOnSight(t, d, cx, cy, cz, dx, dy, dz, len) {
  const hl = Math.hypot(dx, dz);
  if (hl < 1e-3) return false;
  const u = Math.max(0, Math.min(1, ((t[0] - cx) * dx + (t[1] - cz) * dz) / (hl * hl)));
  const px = cx + dx * u, pz = cz + dz * u;
  if (Math.hypot(t[0] - px, t[1] - pz) > d.tr + CAM_PROP_PAD) return false;
  if (cy + dy * u > d.trunkH) return false;
  return (1 - u) * hl > 0.6 + d.tr;
}

const _noTargets = [];
// objects another module wants the camera kept out of (parkeergarage.js: the entrance building and the hall): fn(px, py, out) pushes them
const camTargetSources = [];
export function addCamTargetSource(fn) { camTargetSources.push(fn); }
// Wereldbadges (winkeldeur, bijbaanplek) horen niet in een cutscene (world.cinematicHideNav): shops.js en sidejobs.js melden zich hier aan,
// elk frame krijgen ze fn(true) tijdens een scene en fn(false) erna (polish H1, 29-11: een pakket-badge hing in beeld bij Berend).
const navBadgeHiders = [];
export function addNavBadgeHider(fn) { navBadgeHiders.push(fn); }
function nearbyCamTargets(px, py) {
  camTargetList.length = 0;
  camTargetBounds.length = 0;
  for (const [b, mesh] of buildingMeshes) {
    if (hiddenBuildings.has(b)) continue;
    const [minx, miny, maxx, maxy] = b.bounds;
    if (px < minx - CAM_TARGET_RADIUS || px > maxx + CAM_TARGET_RADIUS) continue;
    if (py < miny - CAM_TARGET_RADIUS || py > maxy + CAM_TARGET_RADIUS) continue;
    camTargetList.push(mesh);
    camTargetBounds.push(minx, miny, maxx, maxy);
  }
  // viaduct decks, cutting walls and tunnel roofs of the ring (roadstructures3d)
  for (const r of roadMeshes.keys()) {
    const g = r._geoStruct;
    if (!g || !g.parent) continue;
    const [minx, miny, maxx, maxy] = r.bounds;
    if (px < minx - CAM_TARGET_RADIUS || px > maxx + CAM_TARGET_RADIUS) continue;
    if (py < miny - CAM_TARGET_RADIUS || py > maxy + CAM_TARGET_RADIUS) continue;
    camTargetList.push(g);
    camTargetBounds.push(minx, miny, maxx, maxy);
  }
  const bounded = camTargetList.length;
  for (let i = 0; i < camTargetSources.length; i++) camTargetSources[i](px, py, camTargetList);
  camTargetsBounded = camTargetList.length === bounded;
  return camTargetList;
}

// de laagste camerahoogte voor een zwemmer op (x, z): laag boven open water, op straathoogte boven land en vlak bij een kade (swimcam.js)
function swimFloorAt(map, x, z, w, dive = 0) {
  const clearance = waterClearance(map, x, z, 4);
  const ground = map.groundHeightAt ? map.groundHeightAt(x, z, 1.5) : 0;
  return swimCamMinY({ surface: swimCam.s, ground: Math.max(ground, swimCam.s), clearance, w, oldFloor: 0.6, dive });
}
function camNearestHit(targets) {
  _camHits.length = 0;
  for (let i = 0; i < targets.length; i++) camRaycastObject(targets[i], camRaycaster, _camHits);
  let best = null;
  for (let i = 0; i < _camHits.length; i++) if (best === null || _camHits[i].distance < best) best = _camHits[i].distance;
  return best;
}

// Materials reused across many actors - disposing one would force every
// remaining user to re-upload/recompile it on the next frame.
const SHARED_MATERIALS = new Set([OUTLINE_MAT]);
// Tijdens het voorrijden van de montage worden wijken gebouwd en daarna weer
// geëvicteerd. Hun materialen houden we vast tot de film klaar is: dan blijven
// de shader-programma's (met geïnitialiseerde uniforms) in de cache, terwijl de
// geometries gewoon vrijkomen.
const heldMaterials = new Set();
let holdMaterials = false;
export function setHoldMaterials(on) { holdMaterials = !!on; }
export function releaseHeldMaterials() {
  holdMaterials = false;
  for (const m of heldMaterials) { try { m.dispose(); } catch (e) { /* niet erg */ } }
  heldMaterials.clear();
}
const SHARED_GEOMETRIES = new Set();

// Flat-pack boxes strapped to a car's roof (v.roofBoxes, the story's EIKEA trip).
const ROOF_BOX_MAT = new THREE.MeshLambertMaterial({ color: 0xb98d5a });
ROOF_BOX_MAT.userData.shared = true;
const ROOF_STRAP_MAT = new THREE.MeshLambertMaterial({ color: 0x1d4fa3 });
ROOF_STRAP_MAT.userData.shared = true;
function setRoofBoxes(mesh, v) {
  const ud = mesh.userData;
  if (ud.roofLoad) { ud.roofLoad.parent.remove(ud.roofLoad); disposeObject(ud.roofLoad); ud.roofLoad = null; }
  const n = Math.max(0, Math.min(3, v.roofBoxes || 0));
  ud.roofN = n;
  if (!n) return;
  const box = new THREE.Box3().setFromObject(mesh);
  const top = box.max.y - mesh.position.y;
  const g = new THREE.Group();
  const len = Math.min(2.2, (v.model && v.model.len ? v.model.len : 4) * 0.5);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(len - i * 0.25, 0.22, 1.1 - i * 0.12), ROOF_BOX_MAT);
    b.position.set(-0.15 + i * 0.05, top + 0.11 + i * 0.22, 0);
    g.add(b);
  }
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, n * 0.22 + 0.03, 1.16), ROOF_STRAP_MAT);
  strap.position.set(-0.15, top + n * 0.11, 0);
  g.add(strap);
  (ud.body || mesh).add(g);
  ud.roofLoad = g;
}

// Actors/effects build their own geometries per instance, so on despawn both
// geometry and material must be freed or GPU memory grows all session.
// #788: a person mesh hands back its shared body geometry here too, also when it
// leaves via another route than disposePedMesh (player, companion, driver, actor).
export function disposeObject(root) {
  // #787: een geëvicteerde voertuiggeometrie gaat pas weg bij de laatste mesh die hem tekent;
  // dit voertuig geeft de gedeelde geometrieën terug die het bij het bouwen heeft geteld.
  releaseVehicleGeometries(root);
  root.traverse((o) => {
    const g = o.geometry;
    if (g) {
      if (g.userData && typeof g.userData.personRefs === 'number') releasePersonGeometry(o);
      else if (!SHARED_GEOMETRIES.has(g) && !(g.userData && g.userData.shared)) g.dispose();
    }
    // the bone texture three.js makes for a skinned mesh on its first draw
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (SHARED_MATERIALS.has(m) || (m.userData && m.userData.shared)) continue;
      const eigenKaart = m.map && m.map.userData && m.map.userData.eigen ? m.map : null; // #1593: een kaart die alleen dit materiaal gebruikt gaat mee (labels, ...)
      if (holdMaterials) { heldMaterials.add(m); if (eigenKaart) heldMaterials.add(eigenKaart); } else { m.dispose(); if (eigenKaart) eigenKaart.dispose(); }
    }
  });
}

// #497: de blobschaduw-pool woont in scene/blobschaduw.js; hier krijgt hij de scène en de THREE-kant.
setBlobHost({
  THREE,
  get scene() { return scene; }, // scene bestaat pas na init3D; de getter houdt de host actueel
  addShared: (g, m) => { SHARED_GEOMETRIES.add(g); SHARED_MATERIALS.add(m); },
  maakCanvas: (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
});

function buildVehicleActor(v) {
  const mesh = buildVehicleMesh(v);
  mesh.userData.wreckModel = !!v.wrecked;
  const { len, wid } = v.model;
  if (v.isBoat) {
    mesh.rotation.order = 'YXZ';
  } else if (mesh.userData.busSections) {
    const sec = mesh.userData.busSections;
    addBlobShadow(mesh, sec.frontLen * 1.08, wid * 1.3, sec.frontX);
    addBlobShadow(mesh.userData.busRear, sec.rearLen * 1.08, wid * 1.3, sec.rearX);
  } else if (v.isBike || v.isScooter) {
    addBlobShadow(mesh, len * 1.1, 0.6);
  } else {
    addBlobShadow(mesh, len * 1.12, wid * 1.3);
  }
  // seated NPC driver, shown only while AI traffic drives this vehicle;
  // built by ensureDriverFigure() before the car gets within DRIVER_FIGURE_DIST
  mesh.userData.needsDriver = !v.isBoat && !v.isBike && !v.isScooter && !v.wrecked;
  return mesh;
}

// Traffic spawns 70+ m out, so a new car's mesh can wait a frame or two:
// beyond VEH_NEAR only one is built per frame once VEH_BUILD_MS is spent.
// #1534: een stuk voertuigwerk dat een beeld lang maakt komt met naam in de hapering-log
const slowNote = (label, t0) => { const ms = performance.now() - t0; if (ms >= 20) hitchlog.note(label, ms); };
const VEH_BUILD_MS = 3;
const VEH_NEAR = 45, VEH_KEEP_EXTRA = 15;
const _vehSeen = new Set();
// perf 20-12: een beeld met al VEH_HEAVY_MS aan bouwwerk (geparkeerde laag, eerdere auto) bouwt geen nieuwe auto voorbij VEH_NEAR en geen bestuurder meer: dat komt het volgende beeld
const VEH_HEAVY_MS = 30;
// perf 21-12: kostte het voertuigenblok (bouw, bestuurders, geparkeerde laag) dit beeld al zoveel, dan bouwt het mensenblok er geen verre voetganger bij
// (die komt het volgende beeld); hoogstens PED_YIELD_MAX beelden achter elkaar, daarna krijgt hij weer zijn eerste bouw. Nabije mensen en een instant-opbouw gaan voor.
const PED_YIELD_VEH_MS = 40, PED_YIELD_MAX = 3;
let lastVehMs = 0, pedYieldSkips = 0;
function syncVehicleMeshes(world, player, spentBefore = 0) {
  _vehSeen.clear(); keepUntilBaked(sleepingParkedCars(world), vehicleMeshes, _vehSeen); // #1548: live model tot het blok hem tekent
  const vt0 = performance.now();
  const deadline = vt0 + plan.grant('actors', VEH_BUILD_MS);
  // Tijdens de opening (en de korte nasleep) mogen dichtbij ook maar twee
  // voertuigen per frame gebouwd worden: een filmcut zette de camera boven een
  // nieuwe straat en dan bouwde de oude dichtbij-tak in één keer een hele lading
  // (86 ms in 3d:vehicles in de hitchprobe). De rest volgt een paar frames later.
  const cine = !!world.cinemaLean || (world.cineQuiet && performance.now() < world.cineQuiet);
  let built = 0;
  const ritV = world.ritTaxi; // #882: de taxi van de rit gaat voor, zonder zijn mesh ontbreekt de cabine
  if (ritV && !vehicleMeshes.has(ritV.id) && Math.hypot(ritV.x - player.x, ritV.y - player.y) < DRAW_DIST) {
    const tr = performance.now(); const mesh = enableShadows(buildVehicleActor(ritV), false); scene.add(mesh); vehicleMeshes.set(ritV.id, mesh); built++; slowNote('voertuig bouwen (rit)', tr);
  }
  for (const v of world.vehicles) {
    const d = Math.hypot(v.x - player.x, v.y - player.y);
    if (d >= DRAW_DIST + (vehicleMeshes.has(v.id) ? VEH_KEEP_EXTRA : 0)) continue; // #1016: hysterese, geen bouwen en slopen op de rand
    if (!vehicleMeshes.has(v.id)) {
      const pre = parkedPre.take(v.id); if (pre) { scene.add(pre); vehicleMeshes.set(v.id, pre); _vehSeen.add(v.id); continue; } // #1534: voorgebouwd in idle-tijd: wekken kost geen bouwbeeld
      if (cine ? built >= 2 : (d > VEH_NEAR && ((built > 0 && performance.now() > deadline) || spentBefore + performance.now() - vt0 >= VEH_HEAVY_MS))) continue;
      const tb = performance.now();
      const mesh = enableShadows(buildVehicleActor(v), false);
      scene.add(mesh);
      vehicleMeshes.set(v.id, mesh);
      built++;
      slowNote('voertuig bouwen', tb);
    }
    _vehSeen.add(v.id);
  }
  for (const [id, mesh] of vehicleMeshes) {
    if (_vehSeen.has(id)) continue;
    const td = performance.now();
    detachPlayerRider(mesh);
    scene.remove(mesh);
    disposeObject(mesh);
    vehicleMeshes.delete(id);
    slowNote('voertuig slopen', td);
  }
  if (!built && !cine) parkedPre.tick(sleepingParkedCars(world), player, deadline); plan.spend('actors', performance.now() - vt0);
}
const parkedPre = createParkedPrebuild({ build: (v) => enableShadows(buildVehicleActor(v), false), dispose: disposeObject, hasMesh: (id) => vehicleMeshes.has(id), slow: (ms) => { if (ms >= 25) hitchlog.note('geparkeerde auto voorbouwen', ms); } });
// A driver figure is a full person mesh (several ms to build), so it is
// prepared a little ahead - one per frame - while the car is still beyond
// the distance at which it can be shown.
const DRIVER_PREFETCH_DIST = DRIVER_FIGURE_DIST + 30;
const DRIVER_BUILD_BUDGET_MS = 2;
const crewCtx = {
  dist: 0, deadline: 0, time: 0, playerBoat: null, playerOnWater: false, speakers: null,
  prep(p, mesh) {
    const casters = mesh.userData.shadowCasters;
    const castNear = mesh.userData.castNear;
    for (const o of enableShadows(p, false).userData.shadowCasters) {
      if (castNear !== undefined) o.castShadow = castNear;
      if (casters) casters.push(o);
    }
  },
};

function ensureDriverFigure(mesh, v, dist, deadline) {
  if (!mesh.userData.needsDriver) return;
  if (dist >= DRIVER_FIGURE_DIST && (dist >= DRIVER_PREFETCH_DIST || performance.now() > deadline) && !(isOpenVehicle(v) && dist < DRAW_DIST * 1.5 && performance.now() <= deadline)) return;
  if (modularWaiting()) return; // #1354: de chauffeur wacht op de rigs (geen procedureel model dat later niet wisselt)
  mesh.userData.needsDriver = false;
  const seed = driverLookSeed(v.id);
  const tdr = performance.now();
  const driver = buildPersonMesh(v.isPolice ? 0x1f3f8f : 0x5a6470, 0xd9aa82, v.isPolice ? { seed } : { seed, role: v.isAmbulance ? 'ambulance' : v.isBus || v.isTaxi ? 'chauffeur' : 'voetganger' });
  const seat = vehicleSeat(v, true);
  seatPose(driver, seat.pose);
  driver.position.set(seat.x, seatedY(driver, seat.y), seat.z);
  driver.visible = false;
  // on the body, so the driver sways with its springs
  (mesh.userData.body || mesh).add(driver);
  mesh.userData.driverFigure = driver;
  const casters = mesh.userData.shadowCasters;
  const castNear = mesh.userData.castNear;
  for (const o of enableShadows(driver, false).userData.shadowCasters) {
    if (castNear !== undefined) o.castShadow = castNear;
    if (casters) casters.push(o);
  }
  slowNote('bestuurder bouwen', tdr);
}

// The front passenger (occupants.js): same recipe as the driver, one seat over.
function ensurePassengerFigure(mesh, v, dist, deadline) {
  const ud = mesh.userData;
  if (ud.passengerChecked || !ud.driverFigure) return;
  if (dist >= DRIVER_FIGURE_DIST && (dist >= DRIVER_PREFETCH_DIST || performance.now() > deadline)) return;
  if (modularWaiting()) return;
  ud.passengerChecked = true;
  const front = seatedOf(v).passengers.find((p) => p.slot === 'front');
  if (!front) return;
  const tps = performance.now();
  const person = buildPersonMesh(0x7a6a8a, 0xd9aa82, { seed: (v.id || 0) * 7.1 + 3, role: 'voetganger' });
  const seat = vehicleSeat(v, false);
  seatPose(person, seat.pose);
  person.position.set(seat.x, seatedY(person, seat.y), seat.z);
  person.visible = false;
  (ud.body || mesh).add(person);
  ud.passengerFigure = person;
  const casters = ud.shadowCasters;
  const castNear = ud.castNear;
  for (const o of enableShadows(person, false).userData.shadowCasters) {
    if (castNear !== undefined) o.castShadow = castNear;
    if (casters) casters.push(o);
  }
  slowNote('passagier bouwen', tps);
}

// On a bike or step the player is drawn as a rider figure in their own look
// (Tammo or Tessa) inside the bike mesh - the bike's built-in NPC rider is
// hidden - so pedal IK and the bike's lean apply as for any cyclist.
// #798: de playerRider is een herbruikbaar personage (zie syncPlayerRider). Hangt hij aan een
// voertuigmesh die opgeruimd wordt, haal hem er dan eerst af: anders geeft disposeObject zijn gedeelde
// rompgeometrie en skelet terug terwijl syncPlayerRider hem daarna op de nieuwe mesh hergebruikt.
function detachPlayerRider(mesh) {
  if (playerRider && mesh && playerRider.parent === mesh) mesh.remove(playerRider);
}
function syncPlayerRider(pv, pvMesh, hide, t = 0) {  const want = pv && (pv.isBike || pv.isScooter) && pv._mount !== 'horse' && pvMesh && !pv.riderOff && !pv.sinking;
  if (!want) {
    if (playerRider && playerRider.parent) playerRider.parent.remove(playerRider);
    return;
  }
  if (!playerRider || playerRiderChar !== playerCharacter || (!ownRiderAppearance && !!playerRider.userData.qRig !== (mensenFase(FLAGS.mensen) >= 3 && modularReady()))) {
    if (playerRider) {
      if (playerRider.parent) playerRider.parent.remove(playerRider);
      disposeObject(playerRider); // #788: de oude look geeft zijn gedeelde rompgeometrie terug
    }
    const app = ownRiderAppearance || (playerCharacter === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE);
    playerRider = enableShadows(buildPersonMesh(app.shirt, app.skin, app), false);
    playerRiderChar = playerCharacter;
  }
  const ud = playerRider.userData;
  if (playerRider.parent !== pvMesh) pvMesh.add(playerRider);
  if (ud.qRig) {
    // spelerfase (?mensen=q3): de modulaire mens zit op het zadel met de rijclip, handen aan het stuur en voeten bij de trappers
    // (seating3d.js placeSeatedLocal); de ingebouwde procedurele fietser van het model wordt verborgen, zoals hieronder
    pvMesh.userData.vehicleRef = pv;   // snelheid voor de trappers (seating3d.js wheelCtx)
    syncRiderHelmet(playerRider, pv); // motor of schakelbrommer: helm op het modulaire hoofd (#1418)
    placeSeatedLocal(playerRider, vehicleSeat(pv, true), t);
    const figQ = pvMesh.userData.riderFig || pvMesh.children.find((c) => c !== playerRider && c.userData && (c.userData.legL || c.userData.qRig));
    if (figQ && figQ !== playerRider) figQ.visible = false;
    if (pvMesh.userData.riderMesh && pvMesh.userData.riderMesh !== playerRider) pvMesh.userData.riderMesh.visible = false;
    playerRider.visible = !hide;
    return;
  }
  const seat = pv.isScooter ? riderSeatFor(pv.model) : null;
  if (seat) {
    playerRider.position.set(seat.x, seat.y - 0.93 * playerRider.scale.y, 0);
    playerRider.rotation.set(0, 0, seat.lean);
    ud.armL.rotation.set(0, 0, seat.arm);
    ud.armR.rotation.set(0, 0, seat.arm);
    ud.legL.rotation.set(0, 0, seat.leg);
    ud.legR.rotation.set(0, 0, seat.leg);
    if (pv.model.motorbike || pv.model.geared) {
      if (!ud.helmet) attachHelmet(playerRider, pv.model.motorbike === 'sport' ? 0xe8e6e0 : pv.model.geared ? 0xd8c8a0 : 0x1c1c1e);
    } else if (ud.helmet) { ud.head.remove(ud.helmet); ud.helmet = null; }
  } else if (pv.isScooter) {
    if (ud.helmet) { ud.head.remove(ud.helmet); ud.helmet = null; }
    playerRider.position.set(-0.08, 0.155, 0);
    playerRider.rotation.set(0, 0, -0.03);
    ud.armL.rotation.set(0, 0, 0.66);
    ud.armR.rotation.set(0, 0, 0.66);
    ud.legL.rotation.set(0, 0, 0.12);
    ud.legR.rotation.set(0, 0, -0.1);
  } else {
    if (ud.helmet) { ud.head.remove(ud.helmet); ud.helmet = null; }
    const fat = !!pv.model.fat;
    const stijl = bikeStijlNaam(pv.model);
    playerRider.position.set(bikeHipX(stijl), bikeHipY(stijl) - 0.93 * playerRider.scale.y, 0);
    playerRider.rotation.set(0, 0, -0.08);
    const arm = fat ? 0.95 : 0.85;
    // fietstrucs (#207): achterover bij een wheelie, voorover bij een stoppie, de armen omhoog zonder handen
    const trick = !pv.model.fat && pv.wheelieState ? fietsHouding(pv.wheelieState, arm, rijderHouding) : null;
    if (trick) playerRider.rotation.z += trick.lean;
    ud.armL.rotation.set(trick ? -trick.armX : 0, 0, trick ? trick.armZ : arm);
    ud.armR.rotation.set(trick ? trick.armX : 0, 0, trick ? trick.armZ : arm);
    // touching the thighs re-runs the pedal IK (models3d_people pedalIK)
    ud.legL.rotation.z = fat ? 0.55 : 0.33;
    ud.legR.rotation.z = fat ? 0.55 : 0.33;
  }
  const fig = pvMesh.userData.riderFig !== undefined && pvMesh.userData.riderFig !== null
    ? pvMesh.userData.riderFig
    : pvMesh.children.find((c) => c !== playerRider && c.userData && c.userData.legL);
  if (fig && fig !== playerRider) fig.visible = false;
  playerRider.visible = !hide;
}

function buildPersonActor(shirt, skin, appearance) {
  const mesh = buildPersonMesh(shirt, skin, appearance);
  addBlobShadow(mesh, 0.85, 0.85);
  return enableShadows(mesh, false);
}

// three.js destroys a shader program when its last material is disposed, so every despawned actor type would recompile (a sync stall)
// on its next appearance. An extra reference per program keeps each compiled variant for the session.
function pinShaderPrograms(r) {
  const programs = r.info.programs;
  const push = programs.push;
  programs.push = function (...added) {
    for (const p of added) { p.usedTimes++; probe.program(p); programWatch.note(p); hitchlog.note('shader ' + (p.type || '?')); if (!perfOff('linkuitstel')) guardFirstUse(p); programsThisFrame++; }
    return push.apply(this, added);
  };
}

// De belofte van het laden van de modulaire mensen: de start wacht erop (main.js), zodat wat bij het opstarten al een mens bouwt (de piloot
// van de ballonjacht, de voerder van de duiven) meteen de nieuwe mens krijgt en niet voorgoed de oude.
let modularLoad = null;
export const modularPeopleLoaded = () => modularLoad || Promise.resolve();
// #1354: zolang de rigs nog laden bouwt niemand een mens of chauffeur: die zou het procedurele terugvalmodel krijgen en dat voor zijn hele
// leven houden (zichtbare wissel bij de eerstvolgende bouw). Na het laden (ook een mislukte) of na MODULAR_WAIT_MAX_MS geldt de terugval.
const MODULAR_WAIT_MAX_MS = 30000;
let modularSettled = false, modularT0 = 0;
const modularWaiting = () => modularLoad !== null && !modularSettled && !modularReady() && !perfOff('mensenwacht') && performance.now() - modularT0 < MODULAR_WAIT_MAX_MS;

export function preloadModularPeople() { // één keer: boot() start de rigs al vóór de tegels, init3D deelt dezelfde belofte
  if (!modularLoad && mensenFase(FLAGS.mensen) >= 1) (modularLoad = loadModularPeople()).finally(() => { modularSettled = true; });
  return modularLoad;
}
export function init3D(map) {
  liftMap = map;
  preloadLandmarkModels();
  if (mensenFase(FLAGS.mensen) >= 3) setModularPlayerLooks(true);   // ook alle figuren die niet de speler zijn (models3d_people.js buildPersonMesh)
  preloadModularPeople(); modularT0 = performance.now(); // ADR 0050; de wachtgrens telt vanaf hier, niet vanaf het begin van de boot
  setBuildingMap(map);
  canvas3 = document.getElementById('game3d');
  // laptops with two GPUs: the fast one
  renderer = new THREE.WebGLRenderer({ canvas: canvas3, antialias: getSettings().quality === 'laag', powerPreference: 'high-performance' });
  wantRatio = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(wantRatio);
  // ready (#1032): de sluier blijft dekkend tot er weer frames getekend zijn en de shaders, texturen en de buurt opnieuw op de GPU staan
  let restoredFrame = -1;
  watchContext(canvas3, 'spel', {
    reset: () => { envUpdater && envUpdater.invalidate(); renderer.shadowMap.needsUpdate = true; restoredFrame = canvasFrames; },
    ramp: refreshRenderScale,
    ready: () => { if (restoredFrame < 0 || canvasFrames - restoredFrame < 10) return false; const rc = readyCounts(lastUpdateWorld); return rc.gpu === 0 && (rc.near || 0) === 0; },
  }); // gpuherstel.js
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  hookShadowPass(renderer.shadowMap);
  hookLinkGuard(renderer);
  pinShaderPrograms(renderer);
  // Fetching shader info logs after a link is a sync point that costs tens of
  // ms per program on a busy GPU; ?shaderdebug brings the error checks back.
  renderer.debug.checkShaderErrors = FLAGS.shaderdebug;
  probe.setRenderer(renderer);

  scene = new THREE.Scene();
  // The scene root never moves; with auto-update on it would force every
  // descendant (including the frozen static ones) to recompute each frame.
  scene.matrixAutoUpdate = false;
  scene.background = new THREE.Color(SKY_HORIZON);
  scene.fog = new THREE.Fog(SKY_HORIZON, DRAW_DIST * 0.45, DRAW_DIST * 1.05);
  skyUniforms = createSkyUniforms(sunDir);
  skyDome = buildSkyDome(skyUniforms);
  setStarShare(skyDome, starShare);
  scene.add(skyDome);
  cloudLayer = buildCloudLayer();
  scene.add(cloudLayer);
  envUpdater = createEnvironmentUpdater(renderer, sunDir);
  scene.environment = envUpdater.update(skyUniforms.uZenith.value, skyUniforms.uHorizon.value, new THREE.Color(0x6e6250), sunDir, skyUniforms.uSunColor.value, 0.45);
  // one water material for the canals and the tiles' water
  waterMaterial = sharedWaterMaterial(skyUniforms);
  scene.userData.sky = { uniforms: skyUniforms };
  scene.userData.lightBase = lightBase;
  bindAtmosphere(scene);

  // near=0.5 (not 0.15) keeps depth precision out at DRAW_DIST: a tiny near plane collapses ground/road/water y-offsets into one depth bucket
  // fov is de VERTICALE kijkhoek (three.js): op een breed scherm blijft die gelijk (#463)
  cam = new THREE.PerspectiveCamera(cameraVerticalFov(getSettings().fov), cameraAspect(innerWidth, innerHeight), NEAR_MIN, DRAW_DIST * 1.4);
  setFxCamera(cam);
  // de route-ribbon (scene3d/routeribbon3d.js) krijgt scene en camera via een
  // setter: een import terug zou een modulecyclus geven (#502)
  setRouteRibbonScene(scene, cam);

  // Hemisphere ground stays a muted warm grey: a saturated ground colour
  // bleeds onto every downward-facing surface (car undersides, eaves).
  hemi = new THREE.HemisphereLight(0xb4cdea, 0x6f6454, 0.9);
  scene.add(hemi);
  arenaFlood(scene); // het vloedlicht van de Euroborg staat er vanaf het begin, zodat het aantal lichten (en dus elke shader) gelijk blijft (#1534, #1713)
  sun = new THREE.DirectionalLight(0xffd29a, 3.3);
  sun.castShadow = true;
  applyShadowLevel('hoog');
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = SUN_DIST + 140;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0003;
  scene.add(sun);
  scene.add(sun.target);

  // Real terrain mesh built from the map's actual bounds (vertices/faces, not a flat "magic floor") with its
  // own shader - replaces the old infinite flat plane per feedback. Tried removing the backdrop entirely first,
  // but real map data (roads/sidewalks/green/buildings) doesn't cover 100% of the navigable area, so gaps showed
  // the sky-colored scene background right at ground level - looked like holes in the world. Sits below
  // WATER_Y (-0.35) so it never hides water the way the old plane did (that one rendered at y=0, right over water's -0.35).
  // in the geometry worker while the game loads (main.js awaits terrainReady)
  if (geoWorkerActive()) {
    setCountryBounds(map.meta.bounds);
    terrainMesh = new THREE.Group();
    const group = terrainMesh;
    // the build bakes the ground (scripts/world/bake_terrain.mjs), so there is
    // nothing to build at the start. tileworld.js already checked the block
    // against the map bounds and the water list; when it does not fit, the
    // geometry worker builds it as before.
    const baked = map.terrainCache;
    if (baked) {
      terrainGroup(baked, group);
      freezeStatic(group);
      terrainPending = Promise.resolve();
      if (typeof window !== 'undefined' && window.__loadMarks) window.__loadMarks.terrainBaked = Math.round(performance.now());
    } else {
      const water = waterRows(map);
      let terrainKlaar = false, terrainDeadline = 0;
      terrainPending = new Promise((done) => {
        // #749: precies één keer afronden. De worker bouwt het terrein; antwoordt hij niet
        // binnen de deadline (dood of hangend), dan bouwt de hoofdthread dezelfde terugval
        // als de bestaande fallback. Een late worker-callback doet daarna niets meer.
        const finish = (T) => {
          if (terrainKlaar) return;
          terrainKlaar = true;
          clearTimeout(terrainDeadline);
          terrainGroup(T || terrainArrays(map.meta.bounds, water), group);
          freezeStatic(group);
          done();
        };
        terrainDeadline = setTimeout(() => finish(null), TERRAIN_READY_DEADLINE_MS);
        runGeo('terrain', { bounds: map.meta.bounds, water: water.map((w) => ({ pts: w.pts, bounds: w.bounds })) }, finish);
      });
    }
  } else {
    terrainMesh = buildTerrainMesh3D(map.meta.bounds, waterRows(map));
    freezeStatic(terrainMesh);
  }
  scene.add(freezeStatic(terrainMesh));
  scene.add(drawHub.root, top5000NearMesh);
  // a pool of a material not seen before links its program in the background before its first cell draws
  drawHub.onPool = (p) => {
    if (perfOff('bouwklaar')) return;
    precompileNow(p);
    const both = !perfOff('beidelicht');
    if (both) scanForPrewarm(p, !isLightRigOn()); // F4g (#1460): ook de andere lichtstand (de nachtrig gaat ook overdag aan: tien pools linkten tegelijk)
    // G20 (#1460): de verre grond met de straatsnede op afroep (interiorcut3d.js onDemand): ook het programma met de snede, via de tweeling
    // (zelfde programmasleutel), meteen en in beide lichtstanden. Niet via de opwarmrij: die raakt na het laadscherm niet leeg (duizenden
    // stand-ins), en daar was de tweeling bij de eerste kamer nog niet aan de beurt (de wissel linkte dan 5 programma's in beeld)
    const twin = cutTwinOf(p.material);
    if (twin) {
      const t = new THREE.Mesh(p.geometry, twin);
      t.isBatchedMesh = true;
      t._matricesTexture = p._matricesTexture;
      t.receiveShadow = p.receiveShadow;
      t.frustumCulled = false;
      precompileNow(t);
      if (both) withLightRig(!isLightRigOn(), () => precompileNow(t));
    }
    if (p.customDepthMaterial) {
      const d = new THREE.Mesh(p.geometry, p.customDepthMaterial);
      d.isBatchedMesh = true;
      d._matricesTexture = p._matricesTexture;
      // F4g: de schaduwpas tekent zonder scène en dus zonder mist (de mist staat in de programmasleutel); in beide lichtstanden
      const f = scene.fog; if (both) scene.fog = null;
      try { precompileNow(d); if (both) withLightRig(!isLightRigOn(), () => precompileNow(d)); } finally { scene.fog = f; }
    }
  };

  // Opaque canal bed under the whole map: terrain holes are cut per grid
  // triangle, so their jagged edges never line up exactly with the water
  // polygons, and the transparent water would otherwise blend against the
  // sky colour through the gaps.
  const [bx0, by0, bx1, by1] = map.meta.bounds;
  const bedPad = Math.max(bx1 - bx0, by1 - by0) * 0.15;
  bedMaterial = applyCutMask(new THREE.MeshBasicMaterial({ color: 0x1e2a2c }), null, true);
  initCutMask(map);
  const bed = new THREE.Mesh(
    new THREE.PlaneGeometry(bx1 - bx0 + bedPad * 2, by1 - by0 + bedPad * 2),
    bedMaterial,
  );
  bed.rotation.x = -Math.PI / 2;
  bed.position.set((bx0 + bx1) / 2, WATER_Y - 0.5, (by0 + by1) / 2);
  scene.add(bed);

  playerMesh = buildPersonActor(TAMMO_APPEARANCE.shirt, TAMMO_APPEARANCE.skin, TAMMO_APPEARANCE);
  scene.add(playerMesh);

  setSpeechBubbleHost({ cam: () => cam, renderer: () => renderer, root: () => document.getElementById('hud'), pedMesh: (p) => pedMeshes.get(p) });

  postfx = createPostFX(renderer, scene, cam);
  bindPrewarmHost({ scene, renderer, cam, postfx, sun, gpuBusy: () => programsThisFrame > 0 || compileQueue.size > 0, linked: (p) => programLinked(p) });
  // F4g (#1460): de losse kopie van een omvergereden prop (breakables.js) per soort voorwarmen, in beide lichtstanden; ?perfoff=omvalwarm = het oude gedrag
  if (!perfOff('omvalwarm')) setBodyWarmer((obj) => { obj.updateMatrixWorld(true); scanForPrewarm(obj, !isLightRigOn(), true); });
  bindCullHost({ scene, cam, vehicleMeshes, pedMeshes, wildlifeMeshes, sunDir, renderer, buildingMeshes, hiddenBuildings, drawDist: () => DRAW_DIST });
  zetVrachtStencilProbe(() => postfx.hasStencil);
  initNightLights(scene);
  initAmbience(scene);
  initKunst(scene);
  for (const b of gridItems(map.buildingGrid)) if (b.landmark) landmarkBuildings.push(b);
  farLod = createFarLOD(scene, map, {
    flatGeometry: (poly) => poly._geoFlat || (poly._geoFlat = buildPolyGeometry(poly.pts)),
    colors: { roads: ROAD_COLORS3D, sidewalk: SIDEWALK_COLOR, green: GREEN_COLOR, greenOf: grassFarColor, greenRank: grassFarRank },
    sidewalkExtra: SIDEWALK_EXTRA,
    roadColorOf: roadFarColor,
    hideBuilding: (b) => hiddenBuildings.has(b) || !!b.dropped, // dropped: een gebouw dat de tegelwereld wegliet (tileworld.js, #1045)
  });
  // streamed tiles (the province's, tileworld.js) join the far LOD as they
  // come and go; up close the detail streamers find them in the map's grids.
  // A meadow or grass (Dutch farmland is mapped as either) is the ground shader's fields
  if (map.onTiles) map.onTiles((kind, tile, key) => {
    if (kind === 'drop') { farLod.dropStreamTile(key); landmarkDirty = true; return; }
    const rows = (type) => (tile.sections.find((q) => q.type === type) || { rows: [] }).rows;
    const [ox, oy] = tileOrigin(tile.i, tile.j);
    for (const hb of rows(SECTION.BUILDINGS)) reshapeHomeTowerRow(hb); // #1554: een opnieuw gestroomde tegel brengt de OSM-rij met plint terug; de flat en de garage blijven in elke LOD uit elkaar
    farLod.addStreamTile(key, ox, oy, TILE_M, { buildings: rows(SECTION.BUILDINGS), roads: rows(SECTION.ROADS), green: rows(SECTION.GREEN).filter((g) => g.kind !== 'meadow' && g.kind !== 'grass'), water: rows(SECTION.WATER) });
    // #314 C1: een teruggekomen tegel kan een landmark meebrengen; de detailring slaat
    // landmarks in zijn view-lus over, dus deze lijst is hun enige bron.
    for (const b of map.buildingsNear(ox + TILE_M / 2, oy + TILE_M / 2, TILE_M * 0.72)) if (b.landmark && !landmarkBuildings.includes(b)) landmarkBuildings.push(b);
  });
  initRailway3D(scene, map);
  initStreetFurniture3D(scene, map);
  const railDecks = buildRailDecks(map);
  if (railDecks) scene.add(railDecks);
  scene.add(buildCanopies(map));
  streamCanopies(scene, map);
  streamRoadClosures(scene, map);
  const perrons = buildPerrons3D(map);
  if (perrons) scene.add(perrons);
  initGrass(scene, map, { polyGeometry: (poly) => poly._geoFlat || (poly._geoFlat = buildPolyGeometry(poly.pts)) });
  initVeldLaag(scene, map);
  initHorecaZaken(scene, map);
  onSettingsChange(applyViewSettings);
  resize3D();
  window.addEventListener('resize', resize3D);
  // #1459: een ander beeldscherm heeft een andere devicePixelRatio, ook zonder resize (1080p op 100 % en 4K op 200 %)
  watchDevicePixelRatio(window, (dpr) => { noteGfxEvent(`beeldscherm dpr ${dpr}`); followDisplayRatio(); });
  window.__scene3d = { THREE, scene, cam, renderer, postfx, farLod, readyCounts, census: () => ({ ...sceneCensus(scene), quality: qualitySnapshot(), render: renderStreamStats(), hero: heroCensus() }), holdStats: staticHoldStats, buildingHas: (b) => buildingMeshes.has(b), buildingMesh: (b) => buildingMeshes.get(b), buildingHidden: (b) => hiddenBuildings.has(b), actors: () => ({ vehicles: vehicleMeshes, peds: pedMeshes, wildlife: wildlifeMeshes, culled: culledActors }), setBlobPool: (on) => { zetBlobPool(on); }, cullPass: () => { cullOffscreenActors(); skipHiddenMatrixWalk(); }, restorePass: restoreCulledActors, dists: () => ({ DRAW_DIST, buildingDetailR, facadeDetailDist, roadDetailR, viewDist, speed: focusSpeed, lead: streamAhead.lead }), interiors: () => interiorCensus(), batches: () => ({ buildings: buildingBatcher.info(), facades: facadeBatcher.info(), roads: roadBatcher.info(), shores: shoreBatcher.info(), pool: drawHub.stats() }) };
}

// increments each time the scene is drawn to the canvas (blackframe.js)
let canvasFrames = 0;
export const canvasFrameCount = () => canvasFrames;

// seconds between renders behind a menu that covers part / most of the view
export const MENU_FRAME_S = [0, 1 / 30, 1 / 20];
let menuCover = 0, menuShadowDone = false;
// main.js / startscreen.js: a menu covers the view (0 none, 1 part, 2 most)
export function setMenuCover(level) {
  if (level !== menuCover) menuShadowDone = false;
  menuCover = level;
}

// Read-only access for systems that need the view pose (e.g. the 3D audio listener).
// Runs fn right after the next frame was drawn, in the same task, when the canvas still holds it
// (a copy of the canvas taken later is blank): the savegame screenshot (savegame.js).
let afterFrameQ = [];
export function afterNextFrame(fn) { afterFrameQ.push(fn); }

export function getCamera() {
  return cam;
}

export function getScene() {
  return scene;
}
sfxLinks.getScene = getScene; // sfx/ambience.js (latehooks.js)

export function getRenderer() {
  return renderer;
}

// Rebuild the Tammo/Tessa meshes next frame (their appearance objects changed).
export function refreshCharacterMeshes() {
  playerCharacter = null;
  companionCharacter = null;
  // the bike/scooter rider is built from the same look
  playerRiderChar = null;
}

let orbitRadius = ORBIT_RADIUS;
let baseFov = 64;

function applyViewSettings(st, key) {
  if (!renderer) return;
  if (key && VOLUME_KEYS.includes(key)) return; // een volumeslider verandert niets aan het beeld (stond per input-event in deze functie)
  const level = QUALITY_PRESETS[st.quality] ? st.quality : 'hoog';
  const preset = QUALITY_PRESETS[level];
  wantRatio = renderPixelRatio(st, preset);
  resize3D();
  setNightLightQuality(level);
  setModularLodPreset(level); // LOD-afstanden van de modulaire mensen schalen met de stand (lodregistry.js)
  starShare = STAR_SHARE[level] ?? 1;
  if (skyDome) setStarShare(skyDome, starShare);
  setCountryFacadeLevel(level);
  setBuildingDetailLevel(level); // buildingdetail.js: laag zonder pakket, middel 60 m, hoog 80 m
  setTop5000Quality(level); // top5000.js: basisplafond en nabij detail (laag geen, middel 5 panden tot 45 m, hoog 10 tot 60 m)
  facadeQualityDist = FACADE_DETAIL_DIST[level] || Infinity;
  facadeDetailDist = Math.min(facadeQualityDist, CPU_FACADE_DIST[cpuLevel()]);
  if (postfx.level !== level) postfx.setLevel(level);
  const shadows = st.shadows && preset.shadows;
  if (sun.castShadow !== shadows) { sun.castShadow = shadows; renderer.shadowMap.needsUpdate = true; }
  const levelChanged = shadowBaseLevel !== level || key === 'drawDistance'; // #792: een keuze in Instellingen telt meteen (#1039: ook de zichtafstand, die de kaartmaat kiest)
  shadowBaseLevel = level;
  applyShadowLevel(adaptedShadowLevel(level, dynamicScale(), cpuLevel(), st.drawDistance), levelChanged);
  applyViewDistance(st);
  pace = paceFor(currentPreset(st) || (st.quality === 'hoog' && st.drawDistance === 'heelver' ? 'hoog' : null));
  ringSmoother.configure(pace);
  setLodChainsLazy(!perfOff('lodketenplakken')); // nieuwe LOD-ketens in plakken van 2 ms (lodkit3d.js, #1534)
  setLodPreset(currentPreset(st) || st.quality); // centraal LOD-systeem: de afstanden schalen met de stand (een eigen stand: de kwaliteit)
  setAnimalLodPreset(currentPreset(st) || st.quality); // de dier-LOD's: afstanden schalen met de stand (lodregistry.js, zoals setLodPreset op perf-ultra-23-11)
  cam.fov = baseFov = cameraVerticalFov(st.fov);
  cam.updateProjectionMatrix();
  orbitRadius = ORBIT_RADIUS * st.cameraDistance;
}

// view distance, camera far plane and fog; 'heel ver' follows adaptive quality
function applyViewDistance(st) {
  viewDist = Math.round(viewDistanceFor(st.drawDistance, dynamicScale(), cpuLevel(), viewCtx) * gpuRamp()); // gpuherstel.js: na contextverlies groeit de afstand terug
  DRAW_DIST = detailDistanceFor(st.quality, viewDist, cpuLevel());
  setParkedRadius(DRAW_DIST); // #1410: de geparkeerde auto's staan er al vóór de detailring (parkedcars.js)
  baseCamFar = Math.max(DRAW_DIST * 1.4, viewDist * 1.4, landmarkDist() * 1.1);
  cam.far = parseFarFlag(FLAGS.far) ?? baseCamFar; // ?far=<m>: testvlag (#917)
  fogBase = fogRange(viewDist, DRAW_DIST);
  lightBase.fogNear = fogBase.near;
  lightBase.fogFar = fogBase.far;
  airReach = 0; // hoog vliegen (flightview.js): update3D zet de mist en het bereik per beeld opnieuw
}

// Hoog vliegen (29-11, flightview.js): de mist, het bereik van de verre laag en de far-plane groeien mee met de hoogte boven de grond,
// met hysterese op het bereik. Op de grond (en bij ?far=) verandert er niets.
let fogBase = { near: 0, far: 0 };
let baseCamFar = 0;
let airReach = 0;
let fogFarNow = 0;
let airHeight = 0;
function applyFlightView(dt, h) {
  airReach = stepReach(airReach, flightReach(viewDist, h), dt);
  const fog = flightFog(fogBase, viewDist, h, airReach);
  fogFarNow = fog.far;
  airHeight = h;
  lightBase.fogNear = fog.near;
  lightBase.fogFar = fog.far;
  noteFlight(airReach, h, viewDist);
  if (parseFarFlag(FLAGS.far) == null && baseCamFar > 0) {
    const want = h < 40 && airReach < 1 ? baseCamFar : flightCameraFar(baseCamFar, viewDist, h, airReach, fogFarNow);
    if (Math.abs(want - cam.far) > cam.far * 0.03 || (want === baseCamFar && cam.far !== baseCamFar)) { cam.far = want; cam.updateProjectionMatrix(); }
  }
}

function renderPixelRatio(st, preset) {
  return Math.min(preset.pixelRatio, window.devicePixelRatio || 1) * (st.resolution || 1) * dynamicScale();
}

// gfxprofile.js changed the dynamic render scale or cpuLevel
export function refreshRenderScale() {
  if (!renderer) return;
  const st = getSettings();
  const ratio = renderPixelRatio(st, QUALITY_PRESETS[st.quality] || QUALITY_PRESETS.hoog);
  facadeDetailDist = Math.min(facadeQualityDist, CPU_FACADE_DIST[cpuLevel()]);
  const wasView = viewDist;
  applyViewDistance(st);
  if (viewDist !== wasView) { cam.updateProjectionMatrix(); noteGfxEvent(`zichtafstand ${wasView}->${viewDist} m`); }
  // #658: een lagere adaptieve schaal maakt de schaduwkaart ook zuiniger; #792: met hysterese,
  // zodat een enkele terugval de kaart niet meteen weer laat opstappen
  applyShadowLevel(adaptedShadowLevel(shadowBaseLevel, dynamicScale(), cpuLevel(), getSettings().drawDistance));
  if (ratio === wantRatio) return;
  noteGfxEvent(`renderschaal ${wantRatio.toFixed(2)}->${ratio.toFixed(2)}`);
  wantRatio = ratio;
  sizeDirty = true;
}

// Pure regel (#792): mag de schaduwkaart naar een grotere maat? Alleen als die al een lange
// tijd gevraagd wordt; kleiner of gelijk mag altijd (dat kost geen nieuwe kaart en geen
// volle schaduwpas). requestedSince 0 = er is nog geen grotere maat gevraagd.
export function shadowUpgradeAllowed(currentSize, targetSize, requestedSince, now) {
  return targetSize <= currentSize || (requestedSince > 0 && now - requestedSince >= SHADOW_UPGRADE_MS);
}

function applyShadowLevel(level, force = false) {
  const s = SHADOW_LEVELS[level] || SHADOW_LEVELS.hoog;
  const current = shadowMapLevel ? SHADOW_LEVELS[shadowMapLevel] : null;
  const now = performance.now();
  if (!force && current && s.size > current.size && !shadowUpgradeAllowed(current.size, s.size, shadowUpgradeAt, now)) {
    if (!shadowUpgradeAt) {
      shadowUpgradeAt = now;
      noteGfxEvent(`schaduwkaart ${current.size}->${s.size} uitgesteld`);
      // niet alleen op de volgende gfx-stap wachten: na de wachttijd zelf opnieuw kijken
      shadowUpgradeTimer = setTimeout(() => {
        shadowUpgradeTimer = 0;
        if (renderer) applyShadowLevel(adaptedShadowLevel(shadowBaseLevel, dynamicScale(), cpuLevel(), getSettings().drawDistance));
      }, SHADOW_UPGRADE_MS + 250);
    }
    return;
  }
  if (shadowUpgradeTimer) { clearTimeout(shadowUpgradeTimer); shadowUpgradeTimer = 0; }
  shadowUpgradeAt = 0;
  shadowMapLevel = level;
  shadowHalf = s.half * shadowDistFactor(); // #1460: de adaptieve regelaar mag de schaduwafstand tot 75% verkleinen
  const c = sun.shadow.camera;
  if (c.right !== shadowHalf) {
    Object.assign(c, { left: -shadowHalf, right: shadowHalf, top: shadowHalf, bottom: -shadowHalf });
    c.updateProjectionMatrix();
  }
  shadowBaseRadius = s.radius;
  sun.shadow.radius = s.radius * shadowSoftness(lastLight ? lastLight.elevation : 45);
  sun.shadow.normalBias = s.normalBias;
  if (sun.shadow.mapSize.x !== s.size) {
    sun.shadow.mapSize.set(s.size, s.size);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; noteGfxEvent('schaduwkaart opnieuw'); }
    // a frame that skips the shadow pass (behind a menu, cpuLevel) would
    // sample no map at all: everything in shadow
    renderer.shadowMap.needsUpdate = true;
  }
}

export function resize3D() {
  if (!renderer) return;
  // de vorige verhouding blijft staan als de browser even hoogte 0 meldt
  // (draaien, adresbalk): anders is de projectie één beeld lang onbruikbaar (#463)
  cam.aspect = cameraAspect(innerWidth, innerHeight, cam.aspect);
  cam.updateProjectionMatrix();
  followDisplayRatio();
  sizeDirty = true;
}

// #1459: de renderschaal hangt af van devicePixelRatio, en die verandert als het venster naar een ander scherm gaat.
// Alleen bij de start en in Instellingen uitrekenen liet een spel dat op 150 % begon op een scherm van 100 % 2,25x
// zoveel pixels tekenen (en andersom wazig).
function followDisplayRatio() {
  if (!renderer) return;
  const st = getSettings();
  const ratio = renderPixelRatio(st, QUALITY_PRESETS[st.quality] || QUALITY_PRESETS.hoog);
  if (ratio === wantRatio) return;
  noteGfxEvent(`renderschaal ${wantRatio.toFixed(2)}->${ratio.toFixed(2)} (scherm)`);
  wantRatio = ratio;
  sizeDirty = true;
}

// Resizing the canvas clears it, and a cleared canvas left until the next
// rAF is shown as a black frame: the size and render scale are only applied
// here, right before the frame's render.
let wantRatio = 1, sizeDirty = true;
function applyRenderSize() {
  sizeDirty = false;
  const w = innerWidth, h = innerHeight;
  const c = renderer.domElement;
  if (wantRatio === renderer.getPixelRatio() && c.width === Math.floor(w * wantRatio) && c.height === Math.floor(h * wantRatio)) return;
  noteGfxEvent(`setSize ${w}x${h}@${wantRatio.toFixed(2)}`);
  const trs = performance.now();
  renderer.setDrawingBufferSize(w, h, wantRatio);
  postfx.setSize(w, h, wantRatio);
  slowNote(`schaal ${wantRatio.toFixed(2)} (buffer en postfx)`, trs); // perf 21-12: de 3d:render:pre-uitschieter van ca. 125 ms
}

// One shared animated ShaderMaterial for every water polygon (uTime updated
// once per frame in update3D) instead of a flat MeshLambertMaterial per poly.
let waterMaterial = null;
// Water polygons in the scene that do not wear the shared material (#181): {total, shared, stray}
export function auditWater() { return auditWaterMeshes(scene, waterMaterial); }
// the shore meshes of the water in the scene, for the shore batcher (item { mesh, bounds } -> mesh)
function buildWaterMesh(poly, y, map) {
  if (!poly._geoWater) poly._geoWater = buildWaterGeometry(poly, getWaterIndex(map, poly), null);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(poly._geoWater, waterMaterial);
  // a body at its own peil (the Lauwersmeer, #299) lies above the boezem's water; the shore follows it
  y += surfaceLift(poly, map);
  mesh.position.y = y;
  group.add(mesh);
  group.userData.zee = poly.kind === 'zee'; // het getij schuift dit vlak (tidewater.js), de waterbatcher laat het met rust
  // from the geometry worker the banks and quays join the surface a few frames later
  let sync = true;
  requestShore(poly, map, { waterY: y, apronMaterial: terrainMaterialOf() }, (shore) => {
    if (!shore) return;
    group.add(shore);
    group.userData.shore = shore;
    // the polygon is in the scene by now (its shore came later); from the cache, syncWater registers it
    if (waterMeshes.get(poly) === group) registerShoreItems(poly, shore);
    if (!sync) freezeStatic(shore);
  });
  sync = false;
  return group;
}

// Darker, more saturated asphalt than the earlier pass - against the tan
// ground fill these read unmistakably as "a road" instead of blending into
// a same-toned gray. The far LOD uses these flat colours.
// the far LOD colours go through the world palette like the near ground (dsWereld; golf10 pakket 3 stap 6)
const ROAD_COLORS3D = { cycle: dsWereld(0x94412f), foot: dsWereld(0x837d71), major: dsWereld(0x57595c), normal: dsWereld(0x4b4d50), minor: dsWereld(0x4b4d50) };
const GREEN_COLOR = dsWereld(0x5c8a4d, 'groen');
const SIDEWALK_COLOR = dsWereld(0x7b776d);

// three's shadow pass recurses through every node of the scene (~0.5 to 1 us each: 2 to 3 ms for the ~9000 of
// this one) and asks each mesh whether it casts. Groups at the top of the scene that cast nothing sit this pass
// out as hidden groups, and are back right after it:
// - people, vehicles and animals beyond ACTOR_SHADOW_DIST (limitActorShadows switches their casters off;
//   castNear tells), about 1600 nodes;
// - the terrain (~500 meshes), the loose roads, the far LOD, the road and shore batches, the flavour props:
//   groups without a single caster, found by looking through each once (shadowKinds), again when its number of
//   children changes, and every SHADOW_KIND_AGE passes anyway (staggered: a group that only gets casters later,
//   like the countryside's trees that cast from a distance on, is back in the pass within a second).
const shadowHidden = [];
const shadowKinds = new WeakMap();
const SHADOW_KIND_AGE = 45;
let shadowKindSeq = 0; // no Math.random here: the spelbot seeds it and a render step must not move that sequence
function nodeCasts(o) {
  if (o.castShadow) return true;
  const kids = o.children;
  for (let i = 0; i < kids.length; i++) if (nodeCasts(kids[i])) return true;
  return false;
}
function groupCastsShadow(c) {
  let k = shadowKinds.get(c);
  if (!k) shadowKinds.set(c, k = { n: -1, casts: true, age: (shadowKindSeq++ * 7) % SHADOW_KIND_AGE });
  if (k.n !== c.children.length || ++k.age > (k.casts ? SHADOW_KIND_AGE * 6 : SHADOW_KIND_AGE)) { k.n = c.children.length; k.age = 0; k.casts = nodeCasts(c); }
  return k.casts;
}
function hookShadowPass(shadowMap) {
  const run = shadowMap.render.bind(shadowMap);
  shadowMap.render = (lights, sc, camera) => {
    // every render() call comes through here: the 16 a frame of the post chain (bloom blurs, grade; fullscreen quads without lights), the
    // scene's own pass without shadow casters, and a frame whose shadow map is not redrawn have nothing to hide or show; three leaves them
    // straight away. The scan of the scene's top level and the hide and show of its groups ran for each of them: 15 times a frame, 2 to 5 ms
    // (perfoff=schaduwhaak)
    if ((sc !== scene || !lights.length || !shadowMap.enabled || (!shadowMap.autoUpdate && !shadowMap.needsUpdate)) && !perfOff('schaduwhaak')) { run(lights, sc, camera); return; }
    // the groups cut from the main pass shadow the view too: back in for this pass
    for (let i = 0, n = culledGroupCount(); i < n; i++) culledGroups[i].visible = true;
    if (perfOff('schaduwpas')) {
      try { run(lights, sc, camera); } finally { for (let i = 0, n = culledGroupCount(); i < n; i++) culledGroups[i].visible = false; }
      return;
    }
    probe.mark('3d:render:voorpas');
    const kids = scene.children;
    const groups = !perfOff('schaduwgroepen');
    // the sun's shadow box (a few tens of metres round the player, stretched towards the sun): a group whose sphere lies outside it casts nothing into
    // the map, and three would walk its nodes for nothing (?perfoff=schaduwbereik)
    let box = null;
    if (lights.length === 1 && lights[0] === sun && !perfOff('schaduwbereik')) { sun.shadow.updateMatrices(sun); box = sun.shadow.getFrustum(); }
    for (let i = 0; i < kids.length; i++) {
      const c = kids[i];
      if (!c.visible || c.isLight || c.isCamera) continue;
      const ud = c.userData;
      // an actor: its casters follow the distance (castNear), so that is looked at every pass
      if (ud.shadowCasters !== undefined) { if (ud.castNear === false) { c.visible = false; shadowHidden.push(c); } continue; }
      if (c === terrainMesh || (groups && !groupCastsShadow(c))) {
        if (window.__perfVerify && c !== terrainMesh) { window.__perfVerify.shadowChecked++; if (nodeCasts(c)) { window.__perfVerify.shadow++; if (window.__perfVerify.bad.length < 12) window.__perfVerify.bad.push(['schaduwgroep', c.name || c.type, Math.round(c.position.x), Math.round(c.position.z)]); } }
        c.visible = false; shadowHidden.push(c);
      } else if (box !== null) {
        const sp = knownGroupSphere(c);
        if (sp !== null && !box.intersectsSphere(sp)) {
          if (window.__perfVerify) verifyShadowBox(c, box);
          c.visible = false; shadowHidden.push(c);
        }
      }
    }
    probe.mark('3d:render:schaduwscan');
    try { run(lights, sc, camera); } finally {
      probe.mark('3d:render:schaduwpas');
      for (let i = 0; i < shadowHidden.length; i++) shadowHidden[i].visible = true;
      shadowHidden.length = 0;
      for (let i = 0, n = culledGroupCount(); i < n; i++) culledGroups[i].visible = false;
    }
  };
}

// A shader that is not linked yet blocks the frame at its first draw (getProgramParameter waits for the link,
// 0.3 to 1 s for a building style, a landmark kit or a depth program that was not seen before, #247). A draw of
// the game scene (or a shadow caster) whose material has no linked program yet is left out instead and its
// object is compiled after the frame, in the background (KHR_parallel_shader_compile); it shows a few frames
// later. Fullscreen passes are never skipped, nor are depth materials (compiling the object does not compile the
// shadow pass's own material, so a skipped caster would never come back), and without the extension nothing changes.
const linkPending = new Set();
// The guard works from the first canvas frame on (#247; canvasFrames counts after the frame): the first frames behind the boot screen drew every program of the scene for the
// first time, and each draw waited for its link one after the other (18 s of a 44 s boot, 14.7 s in one frame on a loaded machine,
// profile of the boot, docs/PERF-METING Vervolg 12). Now the draws of unlinked programs wait and all links run in parallel; the world
// fills in over the first seconds. A recording (trailer, frames, video, preview) keeps the old 600 frames: its first shots must be complete.
// `?perfoff=linkvroeg` is the old behaviour for an A/B.
const LINK_GUARD_AFTER = 600, LINK_GUARD_EARLY = -1;
const linkGuardFrom = () => (FLAGS.trailer || FLAGS.frames || FLAGS.video || FLAGS.preview || perfOff('linkvroeg') ? LINK_GUARD_AFTER : LINK_GUARD_EARLY);
// three sorts the opaque draws by material id, so the materials of one program lie wherever their ids fall and the renderer
// switches program (and uploads the lights, fog and shadow uniforms again) far more often than there are programs.
// This sort puts the program first: the id of the program a material was last drawn with, noted after each draw of the
// game scene (?perfoff=progsort for the plain order).
let progSortOn = true;
function programSort(a, b) { return compareOpaque(a, b, progSortOn); }
// Whether a program is linked. Asking is a synchronous round trip to the GPU process that waits out its backlog (KHR_parallel_shader_compile
// COMPLETION_STATUS), and the guard asked for every draw of every material still linking: with a few dozen programs pending that was most of the
// frame (66% of the main thread in a profile right after a pool was created). A linked program is remembered; while one is not linked, the
// question is asked at most every LINK_POLL_MS for all of them, and the answer in between is 'not yet' (its draw waits a frame or two longer).
// F3m (0.70): one question per LINK_POLL_MS for ALL programs together left a freshly built room invisible for seconds (the office set with ~30
// new programs got one answer per frame at 4 fps and stood open to the street; F3k saw it in Beppe's room, where DoubleSide or another
// renderOrder "helped" because that gave an already linked program or an earlier turn). Now a short run of different programs per poll
// moment (linkpoll.js).
const linkPollTurn = createLinkPoll();
// #804: p.isReady() vraagt LINK_STATUS op en dat BLOKKEERT tot de link klaar is
// (1,5 s gemeten in een draw op a7). KHR_parallel_shader_compile heeft een
// niet-blokkerende COMPLETION_STATUS_KHR; die vragen we, zodat een draw nooit
// op de link staat te wachten. Zonder de extensie valt hij terug op isReady().
let linkExt;
function programLinked(p) {
  if (p._linked) return true;
  if (linkExt === undefined) {
    try { linkExt = renderer && renderer.getContext().getExtension('KHR_parallel_shader_compile'); } catch (e) { linkExt = null; }
  }
  if (perfOff('linkpoll') || !linkExt) return p.isReady();
  const now = performance.now();
  if (!linkPollTurn(p, now)) return false;
  let ready = false;
  try { ready = !!renderer.getContext().getProgramParameter(p.program, linkExt.COMPLETION_STATUS_KHR); } catch (e) { ready = p.isReady(); }
  if (ready) { p._linked = true; return true; }
  return false;
}
// perf-r3 (24-11): de wacht hierboven kijkt naar de programma's die een materiaal al HAD. Een nieuwe variant van een bekend materiaal
// (een ander lichtaantal, de nachtrig aan of uit, een poolkopie na needsUpdate, een nieuwe dieptevariant) zag hij niet: die werd bij de
// draw gemaakt en de eerste getUniforms wachtte op de link (stilstanden tot 1,7 s in de benchmark, ~320 programma's tijdens het spel).
// Nu gooit de eerste getUniforms van een programma dat nog linkt NOT_LINKED, zolang een bewaakte draw loopt (deferDraw): three heeft dan
// nog geen GL-toestand veranderd (getUniforms komt voor useProgram in setProgram), de draw valt dit beeld weg en de link loopt parallel
// door. Na LINK_DEFER_MAX_MS tekent hij toch (een driver die nooit klaar meldt). ?perfoff=linkuitstel is het oude gedrag.
const NOT_LINKED = new Error('programma linkt nog');
const LINK_DEFER_MAX_MS = 4000;
let deferDraw = false;
const linkDeferStats = { skipped: 0 };
function guardFirstUse(p) {
  const get = p.getUniforms, born = performance.now();
  p.getUniforms = function () {
    if (deferDraw && !programLinked(p) && performance.now() - born < LINK_DEFER_MAX_MS) { linkDeferStats.skipped++; throw NOT_LINKED; }
    p.getUniforms = get; // gelinkt (of lang genoeg gewacht): voortaan de gewone aanroep
    return get.call(p);
  };
}
// De schakelaars van de link-wacht en de dieptevarianten (perfOff) per canvasbeeld een keer lezen (400 draws, 15 renders per beeld); een A/B-wissel (__perfOffDyn) werkt vanaf het volgende beeld.
let offFrame = -2, offLinkFrom = LINK_GUARD_EARLY, offLinkWacht = false, offDiepte = false, offH2 = false;
function readOffFlags() {
  if (offFrame === canvasFrames) return;
  offFrame = canvasFrames; offLinkFrom = linkGuardFrom();
  offLinkWacht = perfOff('linkwacht'); offDiepte = perfOff('dieptevarianten'); offH2 = perfOff('h2draws');
}
function hookLinkGuard(r) {
  r.setOpaqueSort(programSort);
  const draw0 = r.renderBufferDirect.bind(r);
  const draw = function (camera, sc, geometry, material, object, group) {
    const out = draw0(camera, sc, geometry, material, object, group);
    if (sc === scene && !Array.isArray(material)) { const pr = r.properties.get(material).currentProgram; if (pr) material.userData.pk = pr.id; }
    return out;
  };
  let guard = null;
  r.renderBufferDirect = function (camera, sc, geometry, material, object, group) {
    if (guard === null) guard = r.extensions.has('KHR_parallel_shader_compile');
    readOffFlags();
    if (!offH2 && emptyDraw(object, geometry)) return undefined; // H2: no instances or an empty drawRange: no program switch for nothing
    // not in the first seconds: the load screen, the title and the first shots wait for the prewarm, which draws the materials once
    if (guard && canvasFrames > offLinkFrom && (sc === null || sc === scene) && !material.isMeshDepthMaterial && !material.isMeshDistanceMaterial && !offLinkWacht) {
      const programs = r.properties.get(material).programs;
      let ready = !!programs;
      if (programs) for (const p of programs.values()) if (!programLinked(p)) { ready = false; break; }
      if (!ready) { linkPending.add(object); return undefined; }
    }
    if (sc === null && material.isMeshDepthMaterial && !offDiepte) material = depthVariant(material, object);
    if (guard && canvasFrames > offLinkFrom && (sc === scene || (sc === null && (material.isMeshDepthMaterial || material.isMeshDistanceMaterial)))) {
      deferDraw = true;
      try { return draw(camera, sc, geometry, material, object, group); } catch (e) {
        if (e !== NOT_LINKED) throw e;
        if (sc === scene) linkPending.add(object);
        return undefined;
      } finally { deferDraw = false; }
    }
    return draw(camera, sc, geometry, material, object, group);
  };
}
// The shadow pass draws every plain caster with one shared MeshDepthMaterial, and three asks for its program again each time the kind of object
// changes (skinned, instanced, batched: 18 times a frame in the city). One copy per kind keeps its program; the copy has the shared one's side and wire.
const depthKinds = new WeakMap();
function depthVariant(m, o) {
  const kind = (o.isSkinnedMesh ? 1 : 0) | (o.isInstancedMesh ? (o.instanceColor ? 4 : 2) : 0) | (o.isBatchedMesh ? 8 : 0);
  if (kind === 0 || m.map || m.alphaMap || m.displacementMap || m.alphaTest > 0 || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || m.userData.pool) return m;
  let list = depthKinds.get(m);
  if (!list) { list = []; depthKinds.set(m, list); }
  let v = list[kind];
  if (!v) { v = list[kind] = new THREE.MeshDepthMaterial({ depthPacking: m.depthPacking }); v.name = 'depth-variant'; v.userData.depthVariantOf = m; }
  v.side = m.side;
  v.wireframe = m.wireframe;
  v.visible = m.visible;
  return v;
}
function compilePending() {
  drainCineBatches();
  if (!linkPending.size) return;
  for (const o of linkPending) if (o.parent) precompile(o);
  linkPending.clear();
}

// Static world geometry (buildings, roads, water): matrices are computed once
// here instead of being recomposed for thousands of objects every frame.
function freezeStatic(root) {
  root.updateMatrixWorld(true);
  root.traverse((o) => { o.matrixAutoUpdate = false; });
  return root;
}

// minCastRadius: small parts (window bands, trims, trunks) still receive
// but skip the shadow pass - each caster is a full extra draw call.
function enableShadows(root, receive = true, minCastRadius = 0) {
  const casters = [];
  root.traverse((o) => {
    if (!o.isMesh || o === root.userData.shadow) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.transparent || m.isMeshBasicMaterial || m.isShaderMaterial) return;
    o.receiveShadow = receive;
    if (minCastRadius > 0) {
      if (m.map) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      let scale = 1;
      for (let p = o; p && p !== root.parent; p = p.parent) scale *= Math.abs(p.scale.x);
      if (o.geometry.boundingSphere.radius * scale < minCastRadius) return;
    }
    o.castShadow = true;
    casters.push(o);
  });
  root.userData.shadowCasters = casters;
  return root;
}

// People are ~20 meshes each; only those near the player cast real shadows
// (the rest keep their blob), which keeps the shadow pass cheap in crowds.
const ACTOR_SHADOW_DIST = 28;
function limitActorShadows(cache, px, py) {
  for (const mesh of cache.values()) {
    const casters = mesh.userData.shadowCasters;
    if (!casters) continue;
    const near = Math.abs(mesh.position.x - px) < ACTOR_SHADOW_DIST && Math.abs(mesh.position.z - py) < ACTOR_SHADOW_DIST
      && !(mesh.userData.fadeLevel < FADE_STEPS);
    if (mesh.userData.castNear === near) continue;
    mesh.userData.castNear = near;
    for (const o of casters) o.castShadow = near;
  }
}

// Trees by species (greenery.js: crown shape, height, leaf and bark colour).
// The instanced trees take their colours per instance; leaves let light
// through: a little emissive fill keeps canopies from turning into black
// blobs at dusk and in shade. That fill is the one part of a crown the sun
// does not dim, so applyTimeOfDay fades it with nightrules.foliageGlow (#463):
// in the dark a crown is as dark as the street, never a green glow.
const TREE_TRUNK_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
const TREE_CANOPY_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true, vertexColors: true, emissive: new THREE.Color(0x56844a).multiplyScalar(0.09) });
const TREE_TRUNK_GEO = new THREE.CylinderGeometry(0.14, 0.22, 1, 6).translate(0, 0.5, 0);
const TREE_CANOPY_GEO = new THREE.IcosahedronGeometry(1, 1);
// a conifer: a cone of radius 1 from y -1 to 1
const TREE_CONE_GEO = new THREE.ConeGeometry(1, 2, 7);
// centraal LOD-systeem (23-11): de verre kroon wordt voorbij de 'treecrown'-afstand een icosaëder zonder onderverdeling (20 in plaats van 80
// driehoeken), met een dither-crossfade ertussen; bossen en parken bestaan op afstand vooral uit deze kronen
const TREE_CANOPY_GEO0 = new THREE.IcosahedronGeometry(1, 0);
// voorbij 260 m: een billboard (2 driehoeken, altijd naar de camera, een ronde kroon via de uv), tot de zichtafstand (syncTreeImpostors)
const TREE_IMPOSTOR_GEO = new THREE.PlaneGeometry(2, 2);
SHARED_GEOMETRIES.add(TREE_IMPOSTOR_GEO);
// 23-11: een kroon met bobbels en een donkerder onderkant (greenery.js crownBump/crownShade); eenmalig, geen kosten per frame
function shapeCrown(geo, bumpy) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (bumpy) { const k = crownBump(x, y, z); x *= k; y *= k; z *= k; p.setXYZ(i, x, y, z); }
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = crownShade(y);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.computeBoundingSphere();
  return geo;
}
shapeCrown(TREE_CANOPY_GEO, true);
shapeCrown(TREE_CONE_GEO, false);
shapeCrown(TREE_CANOPY_GEO0, false); // de verre kroon krijgt hetzelfde schaduwverloop (vertexkleur), zonder bobbels
for (const g of [TREE_TRUNK_GEO, TREE_CANOPY_GEO, TREE_CONE_GEO, TREE_CANOPY_GEO0]) SHARED_GEOMETRIES.add(g);
// a tree filled into a wood or park outline is drawn out to TREE_FAR, as its crown only
const TREE_FAR = 260;
const TREE_NEAR_R = treeNearRadius(TREE_DIST); // de hele boom staat in de lijst tot waar de camera hem nog kan zien uitdoven (herbouwstap + camera-afstand)
// #1016: bomen doven uit in een band vóór hun tekenstraal en de lijst wordt een herbouwstap verder geladen (popinrules.js)
for (const m of [TREE_TRUNK_MAT, TREE_CANOPY_MAT]) applyEdgeFade(m, ...fadeBand(TREE_DIST), perfOff('boomfade')); // ?perfoff=boomfade: bomen zonder discard (#1067)
applyTreeWind(TREE_TRUNK_MAT, 'trunk'); applyTreeWind(TREE_CANOPY_MAT);
const TREE_FAR_MAT = applyTreeWind(edgeFadeClone(TREE_CANOPY_MAT, ...fadeBand(TREE_FAR, 24), perfOff('boomfade')));
// de randfade van de verre kroon (TREE_FAR) doet nu de LOD-band naar de billboards (treecrown niveau 2), aanvullend: dus uit
if (TREE_FAR_MAT.userData.edgeFade) TREE_FAR_MAT.userData.edgeFade.value.set(1e9, 1e9 + 1);
const TREE_FAR_MATS = [lodFadeMaterial(TREE_FAR_MAT, 'treecrown', 0, 3), lodFadeMaterial(TREE_FAR_MAT, 'treecrown', 1, 3)];
{
  const tris = (g) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  registerLodModel('tree', 'boom', [tris(TREE_TRUNK_GEO) + 2 * tris(TREE_CANOPY_GEO), tris(TREE_CANOPY_GEO), tris(TREE_CANOPY_GEO0)]);
  registerLodModel('treecrown', 'kroon', [tris(TREE_CANOPY_GEO), tris(TREE_CANOPY_GEO0), tris(TREE_IMPOSTOR_GEO)]);
}
for (const m of [TREE_TRUNK_MAT, TREE_CANOPY_MAT]) applyInteriorCut(m); // geen stam of kroon in een binnenruimte (interiorisolation.js)
for (const m of [TREE_TRUNK_MAT, TREE_CANOPY_MAT, TREE_FAR_MAT, ...TREE_FAR_MATS]) SHARED_MATERIALS.add(m);
const _leaf = new THREE.Color(), _bark = new THREE.Color();
const tumbleMats = new Map();
function tumbleMat(hex) {
  let m = tumbleMats.get(hex);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, flatShading: true }); SHARED_MATERIALS.add(m); tumbleMats.set(hex, m); }
  return m;
}

// Trunk, canopy and lobe transforms of tree t, shared by the tumbling-tree
// mesh and the instanced standing trees. Returns the dims (d.cone: a conifer).
function layoutTree(t, trunk, canopy, lobe) {
  const d = treeDims(t);
  trunk.scale.set(d.ts, d.trunkH + d.ry * 0.5, d.ts);
  canopy.rotation.set(0, d.rot, 0);
  if (d.cone) {
    canopy.scale.set(d.r, d.ry, d.r);
    canopy.position.y = d.trunkH + d.ry * 0.9;
  } else {
    canopy.scale.set(d.r, d.ry, d.r);
    canopy.position.y = d.cy;
  }
  lobe.scale.set(d.lr, d.lr * 0.85, d.lr);
  lobe.position.set(d.lx, d.ly, d.lz);
  return d;
}

function buildTreeMesh(t) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(TREE_TRUNK_GEO, TREE_TRUNK_MAT);
  const canopy = new THREE.Mesh(TREE_CANOPY_GEO, TREE_CANOPY_MAT);
  const lobe = new THREE.Mesh(TREE_CANOPY_GEO, TREE_CANOPY_MAT);
  const d = layoutTree(t, trunk, canopy, lobe);
  const sp = SPECIES[d.sp];
  trunk.material = tumbleMat(sp.trunk);
  canopy.material = lobe.material = tumbleMat(sp.color);
  if (d.cone) canopy.geometry = TREE_CONE_GEO;
  group.add(trunk, canopy);
  if (d.lr > 0) group.add(lobe);
  for (const m of group.children) m.castShadow = m.receiveShadow = true;
  group.position.set(t[0], 0, t[1]);
  return group;
}
setTreeMeshBuilder(buildTreeMesh);

// Standing trees: one InstancedMesh for the trunks, one for the leafy crowns
// (crown + lobe), one for the conifers and one for the far crowns of woods,
// colours per instance: four draws however many species.
const treeInstanced = [];
let treeCapacity = 0;
let shownTrees = [];
let treeSyncX = null, treeSyncY = null; // #651
// #786: de bronstand van de boomlijst (kaart + map.geoVer, #314 C2): een gestroomde
// tegel kan bomen toevoegen of weghalen terwijl de speler stil staat
let treeSyncMap = null, treeSyncGeoVer;
// crowns the follow camera sits in or looks through (updateCamera), left out of the instancing
const camTreeHidden = [];
let camTreeHiddenKey = '';
let shownHiddenKey = '';
const CROWN_SHADOW_CAP = 32;
let crownShadowOnly = null;
const _treeGroup = new THREE.Object3D();
const _treeParts = [new THREE.Object3D(), new THREE.Object3D(), new THREE.Object3D()];
const _treeMatrix = new THREE.Matrix4();
const _treeQuery = []; // #760: herbruikbuffer voor de boomquery (geen nieuwe array per aanroep)

function ensureTreeCapacity(n) {
  if (!crownShadowOnly) {
    // hidden crowns keep casting their shadow: drawn with no colour and no depth
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    crownShadowOnly = new THREE.InstancedMesh(TREE_CANOPY_GEO, mat, CROWN_SHADOW_CAP);
    crownShadowOnly.castShadow = true;
    crownShadowOnly.count = 0;
    crownShadowOnly.matrixAutoUpdate = false;
    scene.add(crownShadowOnly);
  }
  if (n <= treeCapacity) return;
  treeCapacity = Math.max(64, treeCapacity * 2, n);
  for (const m of treeInstanced) { scene.remove(m); m.dispose(); }
  treeInstanced.length = 0;
  const make = (geo, mat, cap, shadow = true) => {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.castShadow = shadow;
    m.receiveShadow = true;
    m.count = 0;
    m.matrixAutoUpdate = false;
    m.name = 'trees';
    m.setColorAt(0, _leaf.setRGB(1, 1, 1));
    scene.add(m);
    treeInstanced.push(m);
  };
  make(TREE_TRUNK_GEO, TREE_TRUNK_MAT, treeCapacity);
  make(TREE_CANOPY_GEO, TREE_CANOPY_MAT, treeCapacity * 2);
  make(TREE_CONE_GEO, TREE_CANOPY_MAT, treeCapacity);
  make(TREE_CANOPY_GEO, TREE_FAR_MATS[0], treeCapacity, false);
  make(TREE_CANOPY_GEO0, TREE_FAR_MATS[1], treeCapacity, false);
}

// --- per-frame sync ------------------------------------------------------

// A pass that found nothing to build (and no prefetch left) is repeated only after the focus moved DRIFT_M or IDLE_FRAMES frames
// (buildsyncband.js): the pass walks every building within DRAW_DIST twice (~2000 hypots, a Set and two Map lookups each) and asks
// the grid for them three times. #1759: such a pass also builds and shows the buildings in a band of BAND_M beyond DRAW_DIST, so a
// building that comes inside the detail radius during the skipped frames already has its mesh (no gap, the far LOD hides at the exact radius).
const SYNC_IDLE_MOVE = 0.15; // water and roads: the strict threshold
const SYNC_SIGNS = ['dist', 'view', 'facade', 'hidden', 'meshes', 'landmarks', 'geoVer'];
const _syncCur = {}; // hergebruikt: geen object per frame
let syncIdle = null, syncFrame = 0, syncBand = BAND_M;
function syncBuildings(world, px, py) {
  syncFrame++;
  const c = _syncCur; c.x = px; c.y = py; c.frame = syncFrame; c.dist = DRAW_DIST; c.view = viewDist; c.facade = facadeDetailDist; c.hidden = hiddenBuildings.size; c.meshes = buildingMeshes.size; c.landmarks = landmarkBuildings.length; c.geoVer = world.map.geoVer;
  if (!perfOff('bouwsync') && canSkipPass(syncIdle, c, SYNC_SIGNS)) return;
  syncIdle = null;
  syncBand = bandFor(!perfOff('bouwband'));
  syncBuildingsPass(world, px, py);
}

const _bSeen = new Set(), _bMissing = [], _bView = []; function syncBuildingsPass(world, px, py) {
  // #314 C1: een landmark van een weggevallen tegel uit de lijst en de scène halen; een
  // teruggekomen tegel heeft zijn landmark al via onTiles toegevoegd.
  if (landmarkDirty) {
    landmarkDirty = false;
    for (let i = landmarkBuildings.length - 1; i >= 0; i--) {
      const b = landmarkBuildings[i];
      const bb = b.bounds || [0, 0, 0, 0];
      if (world.map.buildingGrid.query(bb[0], bb[1], bb[2], bb[3]).includes(b)) continue;
      landmarkBuildings.splice(i, 1);
      const mesh = buildingMeshes.get(b);
      if (mesh) { scene.remove(mesh); buildingMeshes.delete(b); }
    }
  }
  // Detail set must be exactly "centre within detailR": farlod.js hides its
  // copy of a building by the same test, so no unload hysteresis here.
  // Missing meshes are built nearest first within a per-frame budget (a
  // teleport or a train arrival would otherwise build a whole district in
  // one frame); until the ring is complete, detailR shrinks to the nearest
  // building still missing and the far LOD covers everything past it.
  const view = world.map.buildingsNearInto ? world.map.buildingsNearInto(_bView, px, py, DRAW_DIST + syncBand) : world.map.buildingsNear(px, py, DRAW_DIST + syncBand); // in een hergebruikte lijst: geen kopie van duizenden gebouwen per beeld
  const seen = _bSeen; seen.clear(); const centreX = (b) => (b.bounds[0] + b.bounds[2]) / 2; const centreY = (b) => (b.bounds[1] + b.bounds[3]) / 2;
  const centreDist = (b) => Math.hypot(centreX(b) - px, centreY(b) - py);
  const missing = _bMissing; missing.length = 0;
  const want = (b, r, lod) => {
    const dx = centreX(b) - px, dy = centreY(b) - py, d2 = dx * dx + dy * dy;
    if (d2 > r * r) return; // kwadraten: Math.hypot per gebouw per frame was de duurste regel
    const d = Math.sqrt(d2);
    seen.add(b);
    // [afstand voor de detailring, gebouw, detail?, rang in de rijrichting]
    if (!buildingMeshes.has(b)) { const nd = boundsDist(b.bounds, px, py); missing.push([d, b, lod, buildRank(nd, streamRank(streamAhead, centreX(b), centreY(b))), nd]); }
  };
  for (const b of view) if (!b.landmark) want(b, DRAW_DIST + syncBand, true); view.length = 0;
  for (const b of landmarkBuildings) want(b, isSkyline(b) ? landmarkDist() : Math.max(DRAW_DIST, viewDist), false);
  for (const [b, mesh] of buildingMeshes) {
    if (seen.has(b)) continue;
    // no dispose: parts geometry and materials are shared/cached per building
    scene.remove(mesh);
    buildingMeshes.delete(b);
  }
  // wat de speler tegemoet rijdt eerst (#247); bij stilstand is de rang de afstand
  missing.sort((a, b) => a[3] - b[3]);
  const bt0 = performance.now();
  // S9c: ook achter het laadscherm (coveredLoading) het dubbele boostbudget: onder een trage machine liep de buurt daar met 5 gebouwen per s leeg
  const deadline = bt0 + plan.grant('building', (jumpLoading || coveredLoading ? BUILDING_BUILD_BOOST_MS * 2 * plan.coverScale : bt0 < streamBoostUntil ? BUILDING_BUILD_BOOST_MS : BUILDING_BUILD_MS) * plan.scale);
  let built = 0;
  let nearBuilt = 0;
  for (const m of missing) {
    const b = m[1];
    let mesh = prefetchedBuildings.get(b);
    if (!mesh) {
      // #1016: een gebouw met zijn gevel binnen 60 m krijgt zijn ramen ook boven het frame-budget (hoogstens 4 per frame): de speler staat ervoor
      if (built > 0 && performance.now() > deadline) { if (!nearUrgent(m[4], nearBuilt)) continue; nearBuilt++; }
      mesh = makeBuildingMesh(b);
      built++;
      precompile(mesh);
    }
    // a mesh whose shaders are not linked yet waits (the far LOD covers it): drawn at once it blocks the frame
    // for the link, 0.3 to 1 s for a style that has not been seen before (#247)
    if (!mesh.userData.progReady && !perfOff('bouwklaar')) {
      if (meshProgramsReady(mesh) && meshTexturesReady(mesh)) mesh.userData.progReady = true; // #1354: ook de texturen staan op de GPU
      else {
        const t = mesh.userData.heldAt || (mesh.userData.heldAt = performance.now());
        if (performance.now() - t < BUILDING_LINK_WAIT_MS) {
          prefetchedBuildings.set(b, mesh);
          continue;
        }
      }
    }
    prefetchedBuildings.delete(b);
    mesh.visible = !hiddenBuildings.has(b);
    if (!mesh.name) mesh.name = b.landmark ? 'landmark' : 'building';
    buildingMeshes.set(b, mesh);
    scene.add(mesh);
  }
  plan.spend('building', performance.now() - bt0);
  // De detailring is een cirkel (farlod.js toetst met dezelfde afstand) en
  // reikt tot het dichtstbijzijnde gebouw dat nog mist, ook als de
  // vooruit-volgorde een verderop gelegen gebouw eerder bouwde (#247).
  buildingDetailR = DRAW_DIST;
  let missingCount = 0, nearCount = 0;
  const still = _bStill; still.length = 0;
  for (const m of missing) {
    if (buildingMeshes.has(m[1])) continue;
    missingCount++;
    if (m[4] < NEAR_R) nearCount++;
    if (m[2]) still.push(m);
  }
  streamStat.b = missingCount;
  streamStat.bNear = nearCount;
  // #1016: een gebouw dat op zijn bouwbudget of het linken van zijn shaders wacht, trekt de ring niet meer naar zijn afstand: de
  // eerste RING_KEEP_MAX wachtende gebouwen houden hun verre kopie (farlod.js uLodKeep) en de ring blijft op de tekenafstand. Pas
  // bij meer dan dat (een sprong) krimpt hij, tot het (K+1)e gebouw. De ring krimpt direct en groeit pas na een stille poos
  // (lodstable.js createRingSmoother), en bij hoge snelheid iets minder ver (ringSpeedScale).
  ringKeep.length = 0;
  if (perfOff('ringuitzondering')) {
    for (const m of still) buildingDetailR = Math.min(buildingDetailR, m[0] - 0.01);
  } else {
    still.sort((a, b) => a[0] - b[0]);
    const speedR = perfOff('ringsnelheid') ? DRAW_DIST : ringFloor(DRAW_DIST * ringSpeedScale(focusSpeed), DRAW_DIST);
    buildingDetailR = ringSmoother.update(Math.min(selectRing(still, DRAW_DIST).ring, speedR), performance.now());
    for (const m of still) {
      if (m[0] > buildingDetailR || ringKeep.length >= RING_KEEP_MAX) break;
      const b = m[1];
      ringKeep.push([(b.bounds[0] + b.bounds[2]) / 2, (b.bounds[1] + b.bounds[3]) / 2]);
    }
  }
  // shown only once the far LOD stops drawing them
  if (buildingDetailR < DRAW_DIST) {
    for (const [b, mesh] of buildingMeshes) {
      if (b.landmark) continue;
      const inside = centreDist(b) <= buildingDetailR;
      if (inside !== !!mesh.parent) { if (inside) scene.add(mesh); else scene.remove(mesh); }
    }
  } else if (buildingsStaged) {
    for (const mesh of buildingMeshes.values()) if (!mesh.parent) scene.add(mesh);
  }
  buildingsStaged = buildingDetailR < DRAW_DIST;
  // 'laag': window frames, trims and shopfronts only up close
  // kozijnen: een tweezijdige drempel (aan op de afstand, uit pas ruim erbuiten: geen geknipper bij kleine bewegingen), en de
  // pixels doven er zacht uit (facadeFade in update3D); bij snelheid hoeven ze minder ver
  const facadeEff = facadeEffective();
  if (facadeDetailDist < DRAW_DIST || facadeDetailCulled) {
    for (const [b, mesh] of buildingMeshes) {
      const det = mesh.userData.facadeDetail;
      if (det) det.visible = hystVisible(det.visible, boundsDist(b.bounds, px, py), facadeEff + FACADE_TOGGLE_MARGIN); // de gevel, niet het middelpunt (#1016)
    }
    facadeDetailCulled = facadeDetailDist < DRAW_DIST;
  }
  // Build the meshes of buildings just outside the detail radius ahead of
  // time (within a small per-frame budget), so crossing DRAW_DIST only has
  // to add an already built mesh to the scene.
  // #1354: vooruit in de rijrichting verder voorbouwen naarmate het vervoermiddel sneller gaat (lopen 4 s, fiets, auto, trein, heli en vliegtuig
  // elk een eigen kijktijd en bovengrens: tileready.js leadFor), tot hoogstens BUILDING_AHEAD_MAX; standaard uit (de vaste marge van 30 m): ?vooruitbouw zet het aan
  const aheadLead = leadFor(world.trainDriving ? 'train' : modeOf(hoofdspeler(world)), focusSpeed).lead;
  const aheadM = FLAGS.vooruitbouw ? (focusSpeed < STREAM_SPEED_MIN ? 0 : Math.min(BUILDING_AHEAD_MAX, aheadLead)) : plan.scale > 1 ? aheadFor(pace, aheadLead, focusSpeed) : 0; // lodpace.js: Hoog en Ultra bouwen vooruit zolang de frames ruim zijn
  const prefetchReach = pace.prefetchM + aheadM;
  for (const [b] of prefetchedBuildings) if (centreDist(b) > DRAW_DIST + Math.max(prefetchReach, pace.prefetchM + pace.aheadM) + 20 && !nearPrewarm(b)) prefetchedBuildings.delete(b);
  // 29-11: het voorbouwen buiten de ring wacht alleen op gebouwen die nog GEEN mesh hebben. Een gebouw dat al gebouwd is en op zijn shaders
  // wacht (prefetchedBuildings) hield het voorbouwen tot nu toe tegen: bij snelheid wacht er altijd wel één, en dan werd er niets meer
  // voorgebouwd en kwam elk gebouw pas bij de ringrand aan de beurt (en wachtte dan nog op zijn shaders).
  for (const m of missing) if (!buildingMeshes.has(m[1]) && !prefetchedBuildings.has(m[1])) return;
  const pft0 = performance.now(), prefetchEnd = pft0 + plan.grant('building', BUILDING_PREFETCH_MS * plan.scale);
  let prefetchDone = true;
  for (const b of world.map.buildingsNear(px, py, DRAW_DIST + prefetchReach)) {
    if (performance.now() > prefetchEnd) { prefetchDone = false; break; }
    if (b.landmark || buildingMeshes.has(b) || prefetchedBuildings.has(b)) continue;
    const d = centreDist(b);
    if (d <= DRAW_DIST || d > DRAW_DIST + prefetchReach) continue;
    // voorbij de vaste marge alleen wat voor de neus ligt (in de rijrichting), anders bouwt de ring rondom te veel voor
    if (d > DRAW_DIST + pace.prefetchM && (centreX(b) - px) * streamAhead.dirX + (centreY(b) - py) * streamAhead.dirY <= d * 0.5) continue;
    const mesh = makeBuildingMesh(b);
    precompile(mesh);
    meshTexturesReady(mesh); // #1354
    prefetchedBuildings.set(b, mesh);
  }
  plan.spend('building', performance.now() - pft0);
  if (prefetchDone && missing.length === 0) {
    syncIdle = { x: px, y: py, frame: syncFrame, band: syncBand, dist: DRAW_DIST, view: viewDist, facade: facadeDetailDist, hidden: hiddenBuildings.size, meshes: buildingMeshes.size, landmarks: landmarkBuildings.length, geoVer: world.map.geoVer };
  }
}

const BUILDING_LINK_WAIT_MS = 2000;
const ringSmoother = createRingSmoother();
let pace = paceFor(null); // het bouwtempo van de stand (lodpace.js); applyViewSettings zet het
const ringKeep = [], _bStill = []; // de wachtende gebouwen binnen de ring (hun verre kopie blijft) en een hulplijst
// Tijdens de openingsfilm worden nieuwe batches (gebouwen, wegen, perrons) anders
// in één frame gecompileerd en getekend: dat gaf frames van 250-650 ms
// (hitchprobe). In de film spreiden we het compileren per mesh over frames en
// laten we hooguit één nieuwe batch per frame verschijnen; de rest volgt een
// paar frames later. Buiten de film verandert er niets.
let cineBatches = false;
const cineQueue = [];
const cinePend = new Set();
const cineKlaar = new Set();
let cineReveals = 0;
export function setCinematicBatches(on) {
  cineBatches = !!on;
  if (!cineBatches) { cineQueue.length = 0; cinePend.clear(); cineKlaar.clear(); }
}
const batchCompile = (group) => {
  if (perfOff('bouwklaar')) return;
  if (!cineBatches) { precompile(group); return; }
  cinePend.add(group);
  group.traverse((o) => { if (o.material) cineQueue.push({ group, o }); });
};
const batchReady = (group) => {
  if (perfOff('bouwklaar')) return true;
  if (!cineBatches) return meshProgramsReady(group) && meshTexturesReady(group); // #1354
  if (cinePend.has(group)) return false;
  if (cineKlaar.has(group)) return true;
  if (cineReveals > 0 && meshProgramsReady(group)) { cineReveals--; cineKlaar.add(group); return true; }
  return false;
};
function drainCineBatches() {
  cineReveals = 1;
  if (!cineBatches || !cineQueue.length) return;
  const t0 = performance.now();
  while (cineQueue.length && performance.now() - t0 < 2.5) {
    const { group, o } = cineQueue.shift();
    precompileNow(o); // de filmwachtrij doseert zelf (2,5 ms per beeld)
    let klaar = true;
    for (const q of cineQueue) if (q.group === group) { klaar = false; break; }
    if (klaar) cinePend.delete(group);
  }
}
function meshProgramsReady(mesh) {
  let ready = true;
  mesh.traverse((o) => {
    if (!ready || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const programs = renderer.properties.get(m).programs;
      if (!programs) { ready = false; return; }
        for (const p of programs.values()) if (!programLinked(p)) { ready = false; return; }
    }
  });
  return ready;
}

// Streaming budgets (ms per frame) for buildings and roads; a jump of the
// player (teleport, train, respawn) raises them for a moment.
// Elke bouwbeurt hieronder vraagt zijn tijd aan de gedeelde planner (streamplanner.js, main.js begint de frame): de constanten
// zijn wat een systeem ten hoogste wil, de planner geeft wat de frametijd en de andere systemen toelaten (#1016)
const plan = streamPlanner();
const spendBuilding = (ms) => plan.spend('building', ms), spendRoad = (ms) => plan.spend('road', ms); // de vier statische batchers (staticbatch3d.js) delen het budget van de planner
// De pixels van kozijnen en glas doven uit in een korte band voor de gevelafstand (edgefade3d.js, schermdeur-dither op
// camera-afstand, geen extra pass): ze verschijnen dus geleidelijk in plaats van op één afstand. Bij verminderde beweging
// (Rustig drukwerk) is de band bijna een harde rand. Zonder gevelafstand (Hoog en Ultra) staat de band buiten beeld.
const FACADE_FADE_MATS = [detailMaterial, glassMaterial];
for (const m of FACADE_FADE_MATS) applyEdgeFade(m, 1e9, 1e9 + 1, perfOff('gevelfade')); // ?perfoff=gevelfade: kozijnen en glas zonder discard (#1067)
let facadeFadeOn = false;
function updateFacadeFade() {
  const on = Number.isFinite(facadeDetailDist) && !perfOff('kozijnfade');
  if (!on && !facadeFadeOn) return;
  facadeFadeOn = on;
  const [a, b] = on ? facadeBand(facadeEffective(), reducedMotion() ? 0.5 : 10) : [1e9, 1e9 + 1];
  for (const m of FACADE_FADE_MATS) if (m.userData.edgeFade) m.userData.edgeFade.value.set(a, b);
}
const BUILDING_BUILD_MS = 4;
const BUILDING_BUILD_BOOST_MS = 9;
const ROAD_BUILD_MS = 2.5;
const STREAM_JUMP = 60;
let streamBoostUntil = 0;
// 24-11: onder het zwart van een wachtpoort (world.cineJumpLoading: cutscenesprong, de benchmark tussen twee shots) wordt niet getekend; gebouwen
// en wegen mogen dan het dubbele (wegen: viervoudige) budget en aantal vragen, zodat de poort niet op 'detail' of 'wegen' volloopt
let jumpLoading = false;
// S9 (#1354): het beeld is bedekt (het laadscherm van een sprong of het opstartscherm): wegen mogen dan met het sprongbudget en zonder de
// rust tussen twee zware wegen bouwen. In Ommeland-dorpen zijn bijna alle wegen zwaar (geen kant-en-klare vlakken) en kwam er
// hooguit één per 0,25 tot 2,5 s: in Delfzijl stonden er na 30 s nog 106 open. Achter een dicht scherm ziet niemand de hapering.
let coveredLoading = false;
export const isCoveredLoading = (world) => !!(world && ((world.loadHolds && world.loadHolds.laadscherm) || world.bootWarming));
// what still waits to be built round the player (the load screen's progress)
const streamStat = { b: 0, r: 0, bNear: 0, rNear: 0 }; // bNear/rNear: wat daarvan binnen NEAR_R van het focus ligt (S9: de laadpoort wacht daarop)
export const scenePace = () => pace; // het bouwtempo van de stand (lodpace.js), voor de planner in main.js
export function streamPending() { return { buildings: streamStat.b, roads: streamStat.r, ahead: performance.now() < streamBoostUntil }; }
let streamLastX = null, streamLastY = 0;
let buildingDetailR = DRAW_DIST;
const FACADE_DETAIL_DIST = { laag: 80 };
let facadeDetailDist = Infinity, facadeDetailCulled = false, facadeQualityDist = Infinity;
// de gevelafstand van dit moment: de ingestelde afstand, bij snelheid korter (kozijnen zijn dan onscherp); Infinity blijft Infinity
const FACADE_TOGGLE_MARGIN = 12; // m: de laag blijft zoveel voorbij de fadeband aan staan, zodat de fade (en niet de schakelaar) bepaalt wat je ziet
function facadeEffective() { return Number.isFinite(facadeDetailDist) && !perfOff('ringsnelheid') ? facadeFloor(facadeDetailDist * facadeSpeedScale(focusSpeed)) : facadeDetailDist; }
// gfxprofile.js cpuLevel (a busy machine): fewer facade details
const CPU_FACADE_DIST = [Infinity, 140, 90, 60]; // #1016: was [Infinity, 100, 70, 45]: de raamkozijnen sprongen op een drukke machine al op 100 m aan
let shadowFrame = 0;
// no vehicle faster than 4 m/s in (or just next to) the area that casts shadows
function shadowAreaCalm(world, fx, fy) {
  const reach = ACTOR_SHADOW_DIST + 6;
  for (const v of world.vehicles) if (Math.abs(v.speed) > 4 && Math.abs(v.x - fx) < reach && Math.abs(v.y - fy) < reach) return false;
  return true;
}
let focusSpeed = 0;
let roadDetailR = DRAW_DIST;
let buildingsStaged = false;
function noteStreamJump(px, py) {
  if (streamLastX === null || Math.hypot(px - streamLastX, py - streamLastY) > STREAM_JUMP) streamBoostUntil = performance.now() + 1500;
  streamLastX = px;
  streamLastY = py;
}

// Waar het streamen op rijdt: de focus met zijn snelheid en richting
// (streambudget.js), zodat gebouwen, wegen en water in de rijrichting
// voorgaan en de worker de taken krijgt die de speler nu ziet (#247).
// focusSpeed blijft voor de schaduwpas en het personenbereik.
const streamAhead = streamAheadHere();

// Where the world streams in and keeps its detail (buildings, roads, water,
// trees, the far LOD, shadows): the player, or while a camera override is up
// (cutscenes, the trailer, the title screen) the point the camera looks at,
// no further out than tilefocus.js LOOK_MAX from the eye so what is near the lens
// stays detailed too. world.streamFocus carries it for grass.js and
// countryside.js.
const streamFocus = { x: 0, y: 0 };
const lastOverrideFocus = { x: 0, y: 0 };
function updateStreamFocus(world) {
  const o = world.cameraOverride || (world.trainCam && world.trainCam.eye) || null, p = hoofdspeler(world); // de binnencamera van de trein telt mee (traindrive.js), anders blijft de focus hangen
  const cf = cameraFocus(o);
  if (cf) {
    streamFocus.x = lastOverrideFocus.x = cf.x;
    streamFocus.y = lastOverrideFocus.y = cf.y;
  } else if (overrideBlend > 0) {
    // easing back out of a cutscene: follow the camera home
    const t = overrideBlend * overrideBlend * (3 - 2 * overrideBlend);
    streamFocus.x = p.x + (lastOverrideFocus.x - p.x) * t;
    streamFocus.y = p.y + (lastOverrideFocus.y - p.y) * t;
  } else {
    streamFocus.x = p.x;
    streamFocus.y = p.y;
  }
  world.streamFocus = streamFocus;
  return streamFocus;
}

// Prewarm: build the buildings around a place the camera is about to go
// (a cutscene's prewarm, and the start area: main.js hands the spawn point to
// the boot screen) ahead of time, nearest first within a frame budget, so the
// first frames there are not the far LOD.
const PREWARM_MS = 3;
const PREWARM_R = 110;
let prewarmSpots = [];
export function prewarmStreamAt(x, y, secs = 4, radius = PREWARM_R) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const until = performance.now() + secs * 1000;
  prewarmSpots = prewarmSpots.filter((s) => Math.hypot(s.x - x, s.y - y) > 25 && s.until > performance.now());
  prewarmSpots.push({ x, y, r: Math.max(30, radius), until, list: null, i: 0, done: false });
  prewarmRailAt(x, y);
}
function nearPrewarm(b) {
  const cx = (b.bounds[0] + b.bounds[2]) / 2, cy = (b.bounds[1] + b.bounds[3]) / 2;
  for (const s of prewarmSpots) if (Math.hypot(cx - s.x, cy - s.y) <= s.r + 10) return true;
  return false;
}
function stepPrewarm(world) {
  if (!prewarmSpots.length) return;
  const now = performance.now();
  prewarmSpots = prewarmSpots.filter((s) => s.until > now);
  const end = now + PREWARM_MS;
  for (const s of prewarmSpots) {
    if (s.done) continue;
    if (!s.list) {
      s.list = world.map.buildingsNear(s.x, s.y, s.r).filter((b) => !b.landmark)
        .map((b) => [Math.hypot((b.bounds[0] + b.bounds[2]) / 2 - s.x, (b.bounds[1] + b.bounds[3]) / 2 - s.y), b])
        .sort((a, b) => a[0] - b[0]);
      s.i = 0;
    }
    while (s.i < s.list.length) {
      if (performance.now() > end) return;
      const b = s.list[s.i++][1];
      if (buildingMeshes.has(b) || prefetchedBuildings.has(b)) continue;
      const mesh = makeBuildingMesh(b);
      precompile(mesh);
      meshTexturesReady(mesh); // #1354: zet de texturen in de uploadwachtrij
      prefetchedBuildings.set(b, mesh);
    }
    // keep the spot until it expires: nearPrewarm protects these prefetched
    // buildings until the camera is there
    const m = world.map; sluitWarmPlek(s, (m.store && m.store.keysAround ? m.store.missing(m.store.keysAround(s.x, s.y, s.r)).length : 0) + (m.tileQueue && m.tileQueue.items ? queueNear(m.tileQueue.items, s, s.r) : 0)); // #1299: open zolang de tegels van de plek nog komen
  }
}

// How many of the prewarmed buildings are still to be built. The boot screen
// (main.js) waits for this and for streamPending() before it lets the player in,
// so the first seconds in the start area have no mesh building on the main thread.
// maxR (F4b): only the buildings within this distance of their spot (the cutscene gate waits for the near ring; the list is sorted nearest first,
// so the near part is built first and the rest may come after the cut).
export function prewarmPending(maxR = Infinity) {
  let n = 0;
  for (const s of prewarmSpots) {
    if (s.done) continue;
    if (!s.list) { n++; continue; } // the list is built on the next update3D
    for (const [d, b] of s.list) { if (d > maxR) break; if (!buildingMeshes.has(b) && !prefetchedBuildings.has(b)) n++; }
  }
  return n;
}
// F4b (#1460): start compiling (in the background, dosed) the programs of an object that is not in the scene yet, e.g. the set and the cast of a
// cutscene that is about to play (cutscenehost.js prepareScript) or that was just built under the gate. Its textures go in the upload queue too.
export function warmProgramsOf(obj) {
  if (!renderer || !obj) return false;
  try { obj.updateMatrixWorld(true); precompile(obj); meshTexturesReady(obj); return true; } catch (e) { console.warn('programmas voorwarmen', e); return false; }
}
// F4c (#1460): zijn de programma's (gecompileerd en gelinkt) en de texturen van dit object klaar? De overgang naar een binnenset (stagesets.js) wacht hierop.
// Alleen wat zichtbaar is telt (renderer.compile slaat het onzichtbare over, dat kreeg nooit een programma).
export function objectGpuReady(obj) {
  if (!renderer || !obj) return true;
  if (compileQueue.has(obj)) return false;
  let ready = true;
  obj.traverseVisible((o) => {
    if (!ready || !o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || m.visible === false) continue;
      const programs = renderer.properties.get(m).programs;
      if (!programs) { ready = false; return; }
      for (const p of programs.values()) if (!programLinked(p)) { ready = false; return; }
    }
  });
  return ready && meshTexturesReady(obj);
}

// Compile (and link) every shader program the scene uses now, while the boot
// screen is still up: the first frames after the start screen used to stall on
// the first use of each program (#247, the 18 s of WebGLUniforms in the boot
// profile). Returns the time it took, for window.__loadMarks.
// Bouw de waterindex al tijdens het laadscherm: de eerste filmframes triggers
// hem anders (createWaterIndex kostte ~0,4 s in het eerste filmbeeld, #804).
export function warmWaterIndex(worldMap) {
  try { if (worldMap) getWaterIndex(worldMap); return true; } catch (e) { console.warn('waterindex voorladen', e); return false; }
}
// opts.filmLicht: compileer de scène ook in de andere lichtstand (nacht/dageraad staat aan bij de cuts van de film, #985);
// het laadscherm wacht daarna met programwarm.js programsPending() tot alles gelinkt is.
export function precompilePrograms(opts = {}) {
  const t0 = performance.now();
  try {
    if (renderer && scene && cam) {
      // materiaal zonder geometry laat renderer.compile() crashen (#804): launchcompile.js parkeert het even
      const n = withParkedMaterials(scene, () => {
        precompileNow(scene);
        if (opts.filmLicht && !perfOff('filmlicht')) withLightRig(!isLightRigOn(), () => precompileNow(scene));
      });
      if (n) console.warn('shaders voorcompileren: materiaal zonder geometry overgeslagen', n);
    }
  } catch (e) { console.warn('shaders voorcompileren', e); }
  return performance.now() - t0;
}
// #1046: de onderdelen voor launchcompile.js planPrecompile (porties met tijdbudget i.p.v. één blokkerende aanroep)
export const precompileKit = () => ({ scene, compile: precompileNow, withLightRig, lightRigOn: isLightRigOn, filmOff: perfOff('filmlicht') });

const BUILDING_AHEAD_MAX = 120;
const BUILDING_PREFETCH_MS = 1.5;
const prefetchedBuildings = new Map();
setPartsInUse((b) => buildingMeshes.has(b) || prefetchedBuildings.has(b)); // #1065: models3d_buildings.js gooit geen geometrie weg die nog getekend wordt
function makeBuildingMesh(b) {
  const mesh = enableShadows(buildBuildingMesh(b), true, 2.5);
  if (liftMap && liftMap.terrainOn) mesh.position.y += buildingLift(liftMap, b);
  if (isSkyline(b)) useSkylineMaterials(mesh);
  if (!ownBuildingModel(b) && !perfOff('gebouwfade')) addBuildingFade(mesh, b); // eigen model: de harde wissel (models3d_buildings.js ownBuildingModel)
  freezeStatic(mesh);
  return mesh;
}

// 23-11 (centraal LOD-systeem): het detailgebouw dooft in de band binnen de ring uit tegen zijn kopie in de verre laag in, op hetzelfde
// middelpunt (lodC = het midden van b.bounds, zoals lodCenter in farlod.js) en met dezelfde uniforms (buildingfade.js). Alleen eigen
// geometrie van dit gebouw krijgt het attribuut (een gedeelde geometrie zonder lodC tekent gewoon vol, zoals voorheen). Het materiaal wordt
// ter plekke uitgebreid (geen kloon: de nacht- en gevelregels die het materiaal aanpassen, blijven gelden); een geometrie zonder lodC
// heeft (0, 0) en dithert niet.
function addBuildingFade(mesh, b) {
  const cx = (b.bounds[0] + b.bounds[2]) / 2, cy = (b.bounds[1] + b.bounds[3]) / 2;
  mesh.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const g = o.geometry;
    if (SHARED_GEOMETRIES.has(g) || (g.userData && g.userData.shared)) return;
    if (!g.attributes.lodC) {
      const n = g.attributes.position.count, a = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { a[i * 2] = cx; a[i * 2 + 1] = cy; }
      g.setAttribute('lodC', new THREE.BufferAttribute(a, 2));
    }
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) patchBuildingFade(m);
  });
}
function patchBuildingFade(m) {
  if (m.userData.buildingFade || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshBasicMaterial)) return;
  m.userData.buildingFade = true;
  // 24-11: de samenvoeging (staticbatch3d.js bakeSig) bewaart zijn sleutel op het materiaal; een sleutel van vóór deze patch liet een
  // samengevoegd detailgebouw zonder overgang tekenen (vol detail plus de half uitgedoofde verre kopie: het patroon van de beeldregressie)
  m.userData.bakeSig = undefined;
  const prev = m.onBeforeCompile;
  const U = lodShared();
  m.onBeforeCompile = (shader, r) => {
    if (prev) prev.call(m, shader, r);
    shader.uniforms.uLodPlayer = U.uLodPlayer;
    shader.uniforms.uLodDetailR = U.uLodDetailR;
    shader.uniforms.uLodBand = U.uLodBand;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
${GLSL_DETAIL_HEAD_VERT}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
${GLSL_DETAIL_VERT}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
${GLSL_DETAIL_HEAD_FRAG}`)
      .replace('void main() {', `void main() {
${GLSL_DETAIL_FRAG}`);
  };
  const base = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : null;
  m.customProgramCacheKey = () => (base ? base() : '') + '|bldfade';
  m.needsUpdate = true;
}

const isSkyline = (b) => b.landmarkKind === 'tower';
function landmarkDist() {
  return viewDist > DRAW_DIST + 20 ? Math.min(1500, viewDist * 3) : DRAW_DIST;
}

// Landmarks stay readable on the skyline: their fog is capped at 55% up to
// fog.far and only fades out completely at 3x fog.far.
const skylineMats = new Map(), skylineOwn = new WeakSet(); // #1613: nooit een skylinemateriaal opnieuw omhullen (dubbele uniforms: shader compileert niet)
function skylineMaterial(m) {
  let s = skylineOwn.has(m) ? m : skylineMats.get(m);
  if (!s) {
    s = m.clone();
    s.userData.shared = true;
    const prev = m.onBeforeCompile;
    s.onBeforeCompile = (shader, r) => {
      if (prev) prev.call(s, shader, r);
      shader.uniforms.skyCapNear = SKYLINE_FOG.capNear;
      shader.uniforms.skyCapFar = SKYLINE_FOG.capFar;
      shader.fragmentShader = 'uniform float skyCapNear;\nuniform float skyCapFar;\n' + shader.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG
  float skyFog = min(smoothstep(fogNear, fogFar, vFogDepth), skyCapNear + (skyCapFar - skyCapNear) * smoothstep(fogFar, fogFar * 3.0, vFogDepth));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, skyFog);
#endif`);
    };
    s.customProgramCacheKey = () => (m.customProgramCacheKey ? m.customProgramCacheKey() : '') + 'skyline';
    skylineMats.set(m, s); skylineOwn.add(s);
  }
  return s;
}
function useSkylineMaterials(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(skylineMaterial) : skylineMaterial(o.material);
  });
}

// Create/remove bookkeeping for water polygons: never disposes
// the mesh's material since every water mesh shares the ONE waterMaterial.
// First-time water/shore builds of polygons still far out in the fog are
// spread over frames; anything within the detail radius is built at once.
const WATER_BUILD_BUDGET_MS = 3;
// past the budget only water this close is still built at once
const WATER_NEAR = 45;

// Streamed-out roads and water keep their cached geometry (on the map item)
// for a cheap way back, up to a bound: beyond it the least recently shown
// are freed and rebuilt on demand, so GPU memory stays flat however far
// the player (or the trailer) travels.
const ROAD_CACHE_MAX = 700;
const WATER_CACHE_MAX = 80;
const coldRoads = new Map();
const coldWater = new Map();
function coolDown(cold, item, max, free) {
  cold.delete(item);
  cold.set(item, true);
  while (cold.size > max) {
    const old = cold.keys().next().value;
    cold.delete(old);
    free(old);
  }
}
function freeRoadGeometry(r) {
  for (const k of ['_geoSidewalk', '_geoRoad', '_geoMark']) if (r[k]) { r[k].dispose(); r[k] = null; }
  r._geoMarkQ = undefined;
  // De civiele werken van deze weg (brugdek, talud, muur) hingen aan _geoStruct/_geoOverDeck
  // en werden nooit vrijgegeven: op een lange rit langs verhoogde wegen liep het GPU-geheugen op
  // (#588). Alleen de geometry's, want de materialen zijn gedeeld (roadstructures3d.js mats); bij
  // terugkomst van de tegel worden de werken opnieuw gebouwd.
  for (const k of ['_geoStruct', '_geoOverDeck', '_geoBridgeCore']) { // #1065: _geoBridgeCore (roadsurface.js) werd nooit vrijgegeven
    const g = r[k];
    if (g) disposeStructureGeometries(g);
    r[k] = undefined;
  }
}
function freeWaterGeometry(poly) {
  if (poly._geoWater) { poly._geoWater.dispose(); poly._geoWater = null; }
  if (poly._shore) poly._shore.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  poly._shore = undefined;
}

const _waterSeen = new Set();
// #651: water had als enige sync-lus geen idle-guard. Zelfde patroon als de
// wegen: alleen overslaan als de waterversie, het aantal meshes, de kijkafstand
// en de focus niet veranderden en het spel loopt; het record wordt alleen na een
// volledige pas gezet, zodat de frame-ontsnapping echt werkt.
const WATER_SYNC_IDLE_FRAMES = 6;
let waterSyncIdle = null, waterSyncFrame = 0;
function waterIdle(world, px, py) {
  waterSyncFrame++;
  const id = waterSyncIdle;
  if (!id || perfOff('watersync')) return false;
  return id.ver === (world.map._waterVer || 0) && id.size === waterMeshes.size && id.dist === DRAW_DIST
    && id.view === viewDist && document.body.classList.contains('game-started')
    && waterSyncFrame - id.frame < WATER_SYNC_IDLE_FRAMES
    && Math.hypot(px - id.x, py - id.y) < SYNC_IDLE_MOVE;
}
function syncWater(items, cache, y, map, px, py) {
  const seen = _waterSeen;
  seen.clear();
  for (const poly of items) seen.add(poly);
  // Nieuw water in de rijrichting eerst (#247): bij 30 m/s komt de oever anders
  // achter de speler aan. Binnen het budget van dit frame, zoals voorheen.
  const todo = [];
  for (const poly of items) if (!cache.has(poly)) todo.push(poly);
  if (todo.length > 1) {
    const rank = new Map();
    for (const poly of todo) rank.set(poly, streamRank(streamAhead, (poly.bounds[0] + poly.bounds[2]) / 2, (poly.bounds[1] + poly.bounds[3]) / 2));
    todo.sort((a, b) => rank.get(a) - rank.get(b));
  }
  const wt0 = performance.now();
  const deadline = wt0 + plan.grant('road', WATER_BUILD_BUDGET_MS);
  for (const poly of todo) {
    if (performance.now() > deadline) {
      const [minx, miny, maxx, maxy] = poly.bounds;
      if (Math.hypot(Math.max(minx - px, 0, px - maxx), Math.max(miny - py, 0, py - maxy)) > WATER_NEAR) continue;
    }
    coldWater.delete(poly);
    const mesh = freezeStatic(buildWaterMesh(poly, y, map));
    if (!mesh.name) mesh.name = 'water';
    scene.add(mesh);
    cache.set(poly, mesh);
    if (cache === waterMeshes && mesh.userData.shore) registerShoreItems(poly, mesh.userData.shore);
  }
  plan.spend('road', performance.now() - wt0);
  for (const [poly, mesh] of cache) {
    if (seen.has(poly)) continue;
    scene.remove(mesh);
    cache.delete(poly);
    if (cache === waterMeshes) dropShoreItems(poly);
    coolDown(coldWater, poly, WATER_CACHE_MAX, freeWaterGeometry);
  }
  // pas hier het record: alleen na een volledige pas, zodat de frame-ontsnapping
  // van waterIdle echt werkt (#651)
  if (cache === waterMeshes) waterSyncIdle = { x: px, y: py, ver: map._waterVer || 0, size: cache.size, dist: DRAW_DIST, view: viewDist, frame: waterSyncFrame };
}

let roadQuality = getRoadQualityVersion();
const openSpans = new Set();
const hiddenSpans = new Set(); // de wegen die de vorige frame voor een open brug verborgen waren
const _roadSeen = new Set();
let bridgeViews = false;
// An idle road pass is skipped, mirroring the building guard (syncBuildings): the
// grid query, the Set and the missing list cost time every frame while nothing
// changes. Two extra conditions make it safe for the load screen (0.56.1 hung on a
// guard that did not have them): the last full pass must have found nothing left
// to build (`streamStat.r === 0`, the counter the load screen waits on) and the
// game must already be running (`game-started`), so boot and load screens never
// take the shortcut. The record is refreshed only after a full pass, so
// ROAD_SYNC_IDLE_FRAMES really bounds the skip; ?perfoff=wegsync turns the guard
// off for the A/B measurement. See docs/PERF-LAADHANG-0.56.1.md (#553).
const ROAD_SYNC_IDLE_FRAMES = 6;
let roadSyncIdle = null, roadSyncFrame = 0;
const roadHeavyGate = createHeavyRoadGate(); // #883: frames waarin een heavy weg wachtte; #804: ruimte tussen twee heavy bouwbeurten
// #804: teller voor de wegopbouw (meetbaar in de perf-harness en tests)
export const roadSyncStats = { frames: 0, built: 0, maxPerFrame: 0, lastMs: 0, deadlineStops: 0, heavyBuilt: 0, heavyDeferred: 0 };
function syncRoads(world, px, py) {
  probe.mark('roads-entry');
  setRoadNetwork(world.map);
  probe.mark('roads-net');
  if (roadQuality !== getRoadQualityVersion()) {
    roadQuality = getRoadQualityVersion();
    for (const mesh of roadMeshes.values()) scene.remove(mesh);
    roadMeshes.clear();
  }
  roadSyncFrame++;
  if (roadSyncIdle && !perfOff('wegsync') && streamStat.r === 0
    && document.body.classList.contains('game-started')
    && !openSpans.size && !world.quake && roadSyncIdle.q === roadQuality && roadSyncIdle.dist === DRAW_DIST
    && roadSyncIdle.meshes === roadMeshes.size && roadSyncIdle.geoVer === world.map.geoVer && roadSyncFrame - roadSyncIdle.frame < ROAD_SYNC_IDLE_FRAMES
    && Math.hypot(px - roadSyncIdle.x, py - roadSyncIdle.y) < SYNC_IDLE_MOVE) return;
  roadSyncIdle = null;
  const view = world.map.roadsNear(px, py, DRAW_DIST);
  probe.mark('roads-query');
  const seen = _roadSeen;
  seen.clear();
  for (const r of view) seen.add(r);
  // nearest first within a budget; the far LOD's roads cover the rest. At speed
  // what lies ahead goes first (#247): the same lead streambudget.js gives the
  // buildings, so a road 100 m ahead beats one 20 m behind.
  const missing = [];
  for (const r of view) {
    if (roadMeshes.has(r)) continue;
    const [x0, y0, x1, y1] = r.bounds || [px, py, px, py];
    const d = Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(y0 - py, 0, py - y1));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    missing.push([streamRank(streamAhead, cx, cy), r, d, streamNear(streamAhead, cx, cy, DRAW_DIST)]);
  }
  if (missing.length) {
    missing.sort((a, b) => a[0] - b[0]);
    const t0 = performance.now();
    const rush = jumpLoading || coveredLoading;
    const boosted = rush || t0 < streamBoostUntil;
    const deadline = t0 + plan.grant('road', (rush ? ROAD_BUILD_MS * 4 * plan.coverScale : boosted ? ROAD_BUILD_MS * 2 : ROAD_BUILD_MS) * plan.scale);
    const cap = rush ? Math.round(ROAD_BUILD_MAX_PER_FRAME * 4 * plan.coverScale) : boosted ? ROAD_BUILD_MAX_PER_FRAME * 2 : ROAD_BUILD_MAX_PER_FRAME;
    let built = 0, waiting = false, deferred = false;
    for (const [, r, , near] of missing) {
      // surfaces still coming from the geometry worker: the far LOD covers
      // from the nearest of them on. The request goes out here (best first),
      // also for the roads past the first one still waiting, so the worker
      // already has the next ones when the near ones come back (#247).
      const ready = roadGeometryReady(r, near);
      if (waiting) continue;
      if (!ready) { waiting = true; continue; }
      // #804: de deadline en een harde cap gelden voor élke weg (anders bouwde één frame de hele ring: 3d:roads-piek 0,9-1,7 s);
      // één weg mag altijd. Een heavy weg (surfaces ontbreken of civiele werken hier) kost honderden ms: alleen op een verder
      // leeg frame, en met rust tussen twee heavy beurten (roadHeavyGate, roadbudget.js); anders schuift hij door (heavyDeferred).
      const heavy = !r._geoRoad || (r.z && r._geoStruct === undefined);
      // F4b: onder het zwart van een cutscenepoort (jumpLoading) wordt evenmin getekend: dan ook geen rust tussen twee zware wegen (Bourtange: tientallen)
      if (heavy && !coveredLoading && !jumpLoading && !roadHeavyGate.allowed(built, streamStat.r, performance.now())) { roadSyncStats.heavyDeferred++; deferred = true; continue; }
      if (!roadBuildAllowed(built, performance.now(), deadline, cap)) { roadSyncStats.deadlineStops++; break; }
      if (heavy) roadSyncStats.heavyBuilt++;
      coldRoads.delete(r);
      probe.mark('road-build-start');
      const tHeavy = heavy ? performance.now() : 0;
      const group = buildRoadGroup(r);
      probe.mark('road-build');
      const mesh = freezeStatic(world.map.terrainOn ? liftRoadGroup(group, world.map, r) : group);
      probe.mark('road-lift');
      if (!mesh.name) mesh.name = 'road';
      scene.add(mesh);
      roadMeshes.set(r, mesh);
      probe.mark('road-add');
      built++;
      if (heavy) roadHeavyGate.built(performance.now(), performance.now() - tHeavy);
    }
    roadHeavyGate.endFrame(deferred);
    // De detailring is een cirkel (de verre LOD tekent vanaf roadDetailR), dus
    // hij reikt tot de dichtstbijzijnde weg die nog mist; met de
    // vooruit-volgorde is dat niet per se de weg waar de lus stopte (#247).
    roadDetailR = DRAW_DIST;
    streamStat.r = 0; streamStat.rNear = 0;
    for (const m of missing) {
      if (roadMeshes.has(m[1])) continue;
      streamStat.r++;
      if (m[2] < NEAR_R) streamStat.rNear++;
      roadDetailR = Math.min(roadDetailR, m[2]);
    }
    roadDetailR = Math.max(24, roadDetailR);
    roadSyncStats.frames++;
    roadSyncStats.built += built;
    roadSyncStats.maxPerFrame = Math.max(roadSyncStats.maxPerFrame, built);
    roadSyncStats.lastMs = performance.now() - t0;
    plan.spend('road', roadSyncStats.lastMs);
  } else {
    streamStat.r = 0; streamStat.rNear = 0;
    roadDetailR = DRAW_DIST;
  }
  for (const [r, mesh] of roadMeshes) {
    if (seen.has(r)) continue;
    scene.remove(mesh); // geometry is cached on the road, materials are shared per layer
    roadMeshes.delete(r);
    coolDown(coldRoads, r, ROAD_CACHE_MAX, freeRoadGeometry);
  }
  // Remember a finished pass, and only here: a record written every frame would
  // keep the frame escape above permanently true (that was the 0.56.1 bug).
  if (streamStat.r === 0) roadSyncIdle = { x: px, y: py, q: roadQuality, dist: DRAW_DIST, meshes: roadMeshes.size, frame: roadSyncFrame, geoVer: world.map.geoVer };
}

// --- billboards voor de verre bossen (23-11, centraal LOD-systeem: treecrown niveau 2) ----------------------------------------------------
// De bomen van bossen en parken (TREE_FLAG.fill) van 260 m tot de weg-afstand van 'treecrown' (meeschalend met de stand, begrensd door de
// zichtafstand): één InstancedMesh van vlakjes die in de vertexshader naar de camera draaien; de fragmentshader maakt er een ronde kroon
// van. Een eigen, grove herberekening (elke 40 m), los van de bomen dichtbij, met een plafond.
const TREE_IMPOSTOR_CAP = 40000, TREE_IMPOSTOR_MOVE = 40;
let treeImpostors = null, impostorX = null, impostorY = null, impostorReach = 0, impostorMap = null, impostorVer;
const _impQuery = [];
function treeImpostorMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: new THREE.Color(0x56844a).multiplyScalar(0.12) });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
varying vec2 vImpUv;`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
transformedNormal = vec3(0.0, 0.0, 1.0);`)
      .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
mvPosition.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
gl_Position = projectionMatrix * mvPosition;
vImpUv = uv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec2 vImpUv;`)
      .replace('void main() {', `void main() {
  if (length(vImpUv * 2.0 - 1.0) > 1.0) discard;`);
  };
  m.customProgramCacheKey = () => 'treeimpostor';
  m.userData.shared = true;
  return lodFadeMaterial(m, 'treecrown', 2, 3);
}
const _impM = new THREE.Matrix4(), _impP = new THREE.Vector3(), _impS = new THREE.Vector3(), _impQ = new THREE.Quaternion(), _impC = new THREE.Color();
function syncTreeImpostors(world, px, py) {
  const map = world.map;
  if (!map || !map.treeGrid) return;
  const spec = lodSpec('treecrown', 3, lodScale());
  const reach = perfOff('boombillboard') || viewDist <= DRAW_DIST + 20 ? 0 : Math.min(spec.weg, viewDist);
  if (!treeImpostors) {
    treeImpostors = new THREE.InstancedMesh(TREE_IMPOSTOR_GEO, treeImpostorMaterial(), TREE_IMPOSTOR_CAP);
    treeImpostors.count = 0; treeImpostors.frustumCulled = false; treeImpostors.castShadow = false; treeImpostors.receiveShadow = false;
    treeImpostors.name = 'trees:billboards';
    treeImpostors.setColorAt(0, _impC.setRGB(1, 1, 1));
    SHARED_MATERIALS.add(treeImpostors.material);
    scene.add(treeImpostors);
  }
  if (impostorMap === map && impostorVer === map.geoVer && impostorReach === reach && impostorX !== null && Math.hypot(px - impostorX, py - impostorY) < TREE_IMPOSTOR_MOVE) return;
  impostorMap = map; impostorVer = map.geoVer; impostorReach = reach; impostorX = px; impostorY = py;
  treeImpostors.count = 0;
  if (!reach) { treeImpostors.visible = false; return; }
  treeImpostors.visible = true;
  const n = map.treeGrid.queryRadiusInto(_impQuery, px, py, reach + spec.band);
  const from = impostorFrom(spec.grenzen[1], spec.band, TREE_IMPOSTOR_MOVE); // de band rond 260 m, de camera-afstand en de 40 m tussen twee herberekeningen (treelod.js)
  for (let i = 0; i < n && treeImpostors.count < TREE_IMPOSTOR_CAP; i++) {
    const t = _impQuery[i];
    if (t._broken || !(t[4] & TREE_FLAG.fill)) continue;
    const dd = Math.hypot(t[0] - px, t[1] - py);
    if (dd < from) continue;
    const d = treeDims(t);
    const ground = map.terrainOn ? map.terrainAt(t[0], t[1]) : 0;
    _impP.set(t[0], ground + d.cy, t[1]);
    _impS.set(d.r * 1.08, d.ry * 1.08, 1);
    treeImpostors.setMatrixAt(treeImpostors.count, _impM.compose(_impP, _impQ, _impS));
    treeColor(t, _impC);
    treeImpostors.setColorAt(treeImpostors.count++, _impC);
  }
  treeImpostors.instanceMatrix.needsUpdate = true;
  if (treeImpostors.instanceColor) treeImpostors.instanceColor.needsUpdate = true;
}

function syncTrees(world, px, py) {
  const map = world.map;
  // #786: een kaartwissel is een nieuwe bron; de eerste frame bouwt gewoon op
  if (map !== treeSyncMap) { treeSyncMap = map; treeSyncX = treeSyncY = null; treeSyncGeoVer = undefined; }
  const hiddenChanged = camTreeHiddenKey !== shownHiddenKey;
  // #760: de due-check vóór de treesNear-query. De query (rasterwandeling, nieuwe
  // array en filter) was zelf de vaste per-frame kost; zonder beweging (> 8 m),
  // zonder gestroomde tegel (#786) en zonder gewijzigde verborgen-set kan de
  // boomlijst niet veranderen, dus valt er niets te queryen of te herbouwen.
  if (!treeSyncDue(px, py, treeSyncX, treeSyncY, hiddenChanged, map.geoVer, treeSyncGeoVer)) return;
  // the trees round the player, and further out the crowns of the woods
  // #760: dezelfde query in een herbruikbuffer i.p.v. een nieuwe array per aanroep
  const n = map.treeGrid.queryRadiusInto(_treeQuery, px, py, loadRadius(TREE_FAR) + TREE_SLACK_M); // + de LOD-band en de marge van de niveaulijst (treelod.js)
  const trees = [];
  for (let i = 0; i < n; i++) {
    const t = _treeQuery[i];
    if (t._broken) continue;
    if (Math.abs(t[0] - px) <= TREE_NEAR_R && Math.abs(t[1] - py) <= TREE_NEAR_R && Math.hypot(t[0] - px, t[1] - py) <= TREE_NEAR_R) trees.push(t);
    else if (t[4] & TREE_FLAG.fill) trees.push(t);
  }
  if (!hiddenChanged && trees.length === shownTrees.length && trees.every((t, i) => t === shownTrees[i])) {
    treeSyncX = px; treeSyncY = py; treeSyncGeoVer = map.geoVer;
    return;
  }
  shownTrees = trees;
  treeSyncX = px; treeSyncY = py;
  treeSyncGeoVer = map.geoVer;
  shownHiddenKey = camTreeHiddenKey;
  ensureTreeCapacity(trees.length);
  const [trunks, crowns, cones, far, farthest] = treeInstanced;
  for (const m of treeInstanced) m.count = 0;
  crownShadowOnly.count = 0;
  const [trunk, canopy, lobe] = _treeParts;
  const put = (m, part, color) => {
    part.updateMatrix();
    m.setMatrixAt(m.count, _treeMatrix.multiplyMatrices(_treeGroup.matrix, part.matrix));
    m.setColorAt(m.count++, color);
  };
  for (const t of trees) {
    _treeGroup.position.set(t[0], world.map.terrainOn ? world.map.terrainAt(t[0], t[1]) : 0, t[1]);
    _treeGroup.updateMatrix();
    const d = layoutTree(t, trunk, canopy, lobe);
    treeColor(t, _leaf);
    const dd = Math.hypot(t[0] - px, t[1] - py), near = dd <= TREE_NEAR_R;
    // far crown: no shadow; it fades in where the whole tree fades out (complementary dither); level 2 is the billboards (treelodplan.js)
    for (const L of treeFarLevels(dd, !!(t[4] & TREE_FLAG.fill), lodScale())) put(L ? farthest : far, canopy, _leaf);
    if (!near) continue;
    _bark.setHex(SPECIES[d.sp].trunk);
    const hideCrown = camTreeHidden.includes(t) && crownShadowOnly.count < CROWN_SHADOW_CAP - 1;
    // een stam die de cutscene-camera van het onderwerp scheidt: de hele boom blijft weg (alleen de schaduw van de kroon blijft)
    if (!camTrunkHidden.has(t)) put(trunks, trunk, _bark);
    if (hideCrown) {
      for (const part of d.lr > 0 ? [canopy, lobe] : [canopy]) {
        part.updateMatrix();
        crownShadowOnly.setMatrixAt(crownShadowOnly.count++, _treeMatrix.multiplyMatrices(_treeGroup.matrix, part.matrix));
      }
      continue;
    }
    put(d.cone ? cones : crowns, canopy, _leaf);
    if (d.lr > 0) put(crowns, lobe, _leaf);
  }
  crownShadowOnly.instanceMatrix.needsUpdate = true;
  crownShadowOnly.computeBoundingSphere();
  for (const m of treeInstanced) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }
}

function syncActors(list, cache, builder, idOf, seen = new Set()) {
  seen.clear();
  for (const item of list) {
    const id = idOf(item);
    seen.add(id);
    if (!cache.has(id)) {
      const mesh = enableShadows(builder(item), false);
      scene.add(mesh);
      cache.set(id, mesh);
    }
  }
  for (const [id, mesh] of cache) {
    if (seen.has(id)) continue;
    scene.remove(mesh);
    disposeObject(mesh);
    cache.delete(id);
  }
}

// --- pedestrian streaming ------------------------------------------------
// Peds never pop: they spawn out of sight (pedestrians.js asks world.pedView),
// fade in/out with a screen-door dither, thin out towards DRAW_DIST, and
// their meshes (~2 ms each) are built a few per frame instead of in bursts.
// verre menigte (farcrowd3d.js): gewone voorbijgangers voorbij FAR_CROWD_FROM m als instances met een gebakken pose (alleen modulaire mensen)
let farCrowd = null;
const _pedFar = new Set();
const farCrowdOk = (p) => !p.isCop && !p.look && !p.carry && !p.pose && !p.heldWeapon && !p.ragdoll && !p.hideMesh && !p.gibbed && p.state !== 'dead' && !p.attackFx && !p.hitReact;
const _wildlifeNear = [], _wildlifeSeen = new Set(), _pedSeen = new Set(), _fireSeen = new Set();
const PED_FADE_TIME = 0.6;
const PED_EDGE_FADE = 14;
const PED_BUILD_BUDGET_MS = 2.5;
// a jump builds the people round the player at once, up to this much more
const PED_INSTANT_EXTRA_MS = 6;
const PED_JUMP_DIST = 40;
const PED_RANGE_FAST = 90, PED_RANGE_FROM = 12, PED_RANGE_SLOPE = 6;
const pedFadingOut = [];
let pedClock = 0;
let pedInstantUntil = 0;
let pedLastX = null, pedLastY = null;
let pedFadeWarmed = false;

function disposePedMesh(mesh) {
  applyPedFade(mesh, 1);
  scene.remove(mesh);
  // #658/#788: disposeObject geeft ook de gedeelde rompgeometrie terug (de laatste gebruiker
  // van een geëvictte template ruimt hem op)
  disposeObject(mesh);
}

const _pedFrustum = new THREE.Frustum();
const _pedProj = new THREE.Matrix4();
const _pedSphere = new THREE.Sphere(new THREE.Vector3(), 1.4);
let pedViewStamp = -1;
function pedInView(x, y) {
  if (pedViewStamp !== pedClock) {
    pedViewStamp = pedClock;
    cam.updateMatrixWorld();
    _pedProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _pedFrustum.setFromProjectionMatrix(_pedProj);
  }
  const fogFar = scene.fog ? scene.fog.far : DRAW_DIST;
  if (Math.hypot(x - cam.position.x, y - cam.position.z) > Math.min(DRAW_DIST - PED_EDGE_FADE, fogFar * 0.85)) return false;
  _pedSphere.center.set(x, 0.9, y);
  return _pedFrustum.intersectsSphere(_pedSphere);
}
const pedView = { inView: pedInView, camX: 0, camY: 0 };

// De kleding van een gewone voetganger komt uit het kledingsysteem (clothing.js): een rol per buurt en uur, daarna een outfit uit de
// rolpool, deterministisch uit zijn zaad. Politie en figuren met een eigen look (p.look) blijven zoals ze waren.
function pedOutfitOpts(p, world) {
  if (p.isCop || p.look || !world) return null;
  if (p._role === undefined) {
    let area = 'standaard';
    try { area = monumentAreaKey(p.x, p.y) || wijkProfileAt(world.map, p.x, p.y).key; } catch (e) { /* standaard */ }
    const hour = dayState(world).hour;
    const day = world.calendar && Number.isFinite(world.calendar.day) ? world.calendar.day : 1;
    const kw = kledingweer(null, hour, day), rain = kw.nat;   // Samen spelen: de kleding volgt een weerklasse uit speldag en uur, niet het lokale weer (outfitgenerator.js)
    p._role = pedRole(p._lookSeed, { area, hour, rain, matchday: wedstrijddagAandeel({ day, hour }, p.x, p.y) });
    p._outfitCtx = { area, rain, hot: !rain && hour >= 11 && hour < 18 && kw.klasse === 'mooi' };
  }
  return { role: p._role, outfitCtx: p._outfitCtx };
}

// De stadssjaal op een wedstrijddag (fansjaal.js): deterministisch uit het zaad van de voorbijganger, de speldag, het uur en de plek.
function fanLook(p, world) {
  if (!world || !world.calendar) return null;
  let horeca = false;
  const list = world.map && world.map.meta && world.map.meta.horeca;
  if (list) for (let i = 0; i < list.length && !horeca; i++) horeca = Math.hypot(list[i].x - p.x, list[i].y - p.y) < NEAR_HORECA_M;
  return fanLookFor(p._lookSeed, { day: world.calendar.day, hour: dayState(world).hour, x: p.x, y: p.y, horeca });
}
// Een gewone voorbijganger als modulaire mens: de kleding volgt de rol van de buurt en het uur (clothing.js, zoals bij het eigen model),
// het geslacht volgt de verre menigte (sd & 1), lengte en bouw het zaad.
function pedModularAppearance(p, outfit, sd, skin, world) {
  const female = (sd & 1) === 1, base = { seed: sd, skin, variant: female ? 'female' : 'male', vary: true, skinVary: !p.skin };
  if (!outfit) return { ...base, shirt: p.clothing ? colorFromHex(p.clothing) : null };
  const cat = pedLeeftijd(p), n = npcLookVoorLeeftijd(p._lookSeed, outfit.role, { ...(outfit.outfitCtx || {}), hair: true, body: true, old: cat === 'bejaard', leeftijd: cat }, {}, cat);   // leeftijd.js: kind, student, volwassen of bejaard
  const lf = leeftijdLook(cat, p, n, fanLook(p, world), female);
  return { ...base, shirt: p.clothing ? colorFromHex(p.clothing) : n.shirt, pants: n.pants, shoes: n.shoes, hair: lf.hair, hairStyle: lf.hairStyle, body: lf.body, look: lf.look };
}

function buildPedActor(p, world) {
  // stable per-ped look, so a ped doesn't change clothes when it streams back in
  if (p._lookSeed === undefined) p._lookSeed = Math.random() * 1000;
  const outfit = pedOutfitOpts(p, world);
  // fase 1 (ADR 0050, ?mensen=q): een gewone voorbijganger wordt een modulaire mens zodra de rigs geladen zijn; agenten,
  // politie in uniform (modularlooks.js, modularwear.js) en verhaalfiguren met een eigen look ook; een kind en wie een vaste houding heeft
  // blijven procedureel (de rigs zijn volwassen; de houdingen zitten nog alleen op het eigen rig)
  // iedereen is modulair (ook zitters, kraamhouders, vissers en kinderen): de houdingen volgen uit p.pose (models3d_people.js modularPosed)
  if (mensenFase(FLAGS.mensen) >= 1 && modularReady()) {
    const sd = Math.floor(p._lookSeed * 7), skin = p.skin ? colorFromHex(p.skin) : 0xe0b48a;
    const q = p.isCop ? buildModularFromAppearance({ cop: true, skin, seed: sd, variant: sd % 5 === 0 ? 'female' : 'male' })
      : p.look ? buildModularFromAppearance({ shirt: p.clothing ? colorFromHex(p.clothing) : 0x6a6a6a, skin, seed: sd, variant: p.look.variant || p.variant || (sd & 1 ? 'female' : 'male'), hairStyle: p.look.hairStyle, look: p.look, vary: !!p.look.vary, skinVary: !!p.look.vary && !p.skin })
      : buildModularFromAppearance(pedModularAppearance(p, outfit, sd, skin, world));
    if (q) { q.userData.lookSeed = p._lookSeed; if (!p.isCop) modularUmbrella(q, 0, { look: p.look }); addBlobShadow(q, 0.85, 0.85); if (p.carry) attachCarry(q, p.carry); return enableShadows(q, false); }   // lookSeed = de sleutel van houdingen (setPedPose) en de lijn van de hondenuitlater, zoals bij het eigen model   // dragen en wapens: modularpeople.js modularHoldPose, modularHandSocket
  }
  const mesh = buildPersonActor(p.clothing ? colorFromHex(p.clothing) : 0xcaa46a, p.skin ? colorFromHex(p.skin) : 0xe0b48a, p.look ? { seed: p._lookSeed, look: p.look } : outfit ? { seed: p._lookSeed, ageCat: pedLeeftijd(p), ...outfit } : { seed: p._lookSeed });
  if (p.carry) attachCarry(mesh, p.carry);
  return enableShadows(mesh, false);
}

// how many frames a walker's pose stays: 1 (every frame), 2 or 4. Manhattan distance to the player in metres (a Euclid distance of up to 1.4 less).
const PED_TIER_2 = 55, PED_TIER_4 = 130;
// Voeten op de grond (actorlife.js, plantFeet): één hoogtevraag per voet op de laag waar de mens op staat (map.surfaceAt), alleen
// dichtbij (lifeTier 0) en alleen waar de kaart hoogte heeft. Geen allocaties: de vraag hergebruikt één toestand.
const _footSt = { z: 0, ribbon: null, kind: 'ground' };
const Q_KNOCKED = Object.freeze({ knocked: true }); // parameters voor de state-machine van een uitgeschakelde modulaire mens
let _footMap = null, _footEnt = null;
function footGround(x, y) {
  _footSt.z = _footEnt.gz || 0;
  _footSt.ribbon = _footEnt.surf ? _footEnt.surf.ribbon : null;
  return _footMap.surfaceAt(x, y, _footSt).z;
}
function groundFeet(mesh, ent, world) {
  const map = world.map;
  if (!map || !map.surfaceAt || !map.elev || !map.elev.has || perfOff('voetik')) return;
  _footMap = map; _footEnt = ent;
  plantFeet(mesh, footGround, 1);
  _footEnt = null;
}

function pedTier(manhattan, p, now) {
  if (p.ragdoll || p.pose || p.carry || p.party || p.heldWeapon || p.attackFx || p.hitReact || p.greetUntil > now) return 1;
  if (perfOff('pedtier')) return simLevel() && manhattan > 45 ? 2 : 1;
  return manhattan > PED_TIER_4 ? 4 : manhattan > PED_TIER_2 ? 2 : 1;
}
// Een vrijgezellenfeestje (vrijgezellen.js, #403): een waggelende looppas (de figuur kantelt zijwaarts om zijn lengteas en schommelt een beetje
// opzij) en af en toe een juichbeurt met beide armen omhoog (p.cheerFrom..cheerUntil, gezet door streetlife.js).
function partyPose(mesh, p, now) {
  if (mesh.rotation.order !== 'YXZ') mesh.rotation.order = 'YXZ';
  const w = waggel(now, p.waggelSeed || 0, p.speed || 0);
  mesh.rotation.x = w.kantel;
  mesh.position.x += -Math.sin(p.angle) * w.zij;
  mesh.position.z += Math.cos(p.angle) * w.zij;
  if (p.cheerUntil > now && now >= (p.cheerFrom || 0)) {
    const k = juichSterkte(now, p.cheerUntil);
    const h = juichHoek(now, k);
    juichOverlay(mesh, now, h.links, h.rechts, h.spring, k);
  }
}
const PED_ANIM_BUDGET_MS = 8; // ms per beeld voor de wandelcyclus van verre mensen (tier > 1); de dichtbije mensen animeren altijd
function syncPedestrianMeshes(world, player, animDt, realDt = animDt) {
  const fadeDt = fadeStepDt(realDt, animDt);
  pedClock += animDt || 1e-4;
  pedView.camX = cam.position.x;
  pedView.camY = cam.position.z;
  world.pedView = pedView;
  if (pedLastX === null || Math.hypot(player.x - pedLastX, player.y - pedLastY) > PED_JUMP_DIST) pedInstantUntil = pedClock + 0.3;
  pedLastX = player.x;
  pedLastY = player.y;
  const instant = pedClock < pedInstantUntil || world.cinematicHidePlayers;

  // fast travel (a car on the A7, the heli, a train): people beyond ~90 m go by in a second and their meshes (~3 ms
  // each to build) were a turnover of dozens a second; the range closes from 14 m/s on and opens again when it slows
  const pedRange = perfOff('persoonsbereik') ? DRAW_DIST : Math.max(Math.min(DRAW_DIST, PED_RANGE_FAST), DRAW_DIST - Math.max(0, focusSpeed - PED_RANGE_FROM) * PED_RANGE_SLOPE);
  lastPedRange = pedRange;
  const seen = _pedSeen; seen.clear(); const pt0 = performance.now(), deadline = pt0 + plan.grant('actors', PED_BUILD_BUDGET_MS);
  let built = 0, yielded = false;
  const vehHeavy = lastVehMs >= PED_YIELD_VEH_MS && pedYieldSkips < PED_YIELD_MAX;
  if (!farCrowd && mensenFase(FLAGS.mensen) >= 1) farCrowd = createFarCrowd(scene);
  const farOn = !!(farCrowd && modularReady() && !perfOff('verremenigte') && farCrowd.ready);
  if (farOn) farCrowd.begin();
  _pedFar.clear();
  for (const p of world.pedestrians) {
    const dx = p.x - player.x, dy = p.y - player.y, d2 = dx * dx + dy * dy;
    if (d2 >= (pedRange > 0 ? pedRange * pedRange : 0)) continue; // #985: kwadraten, Math.hypot is ~12x trager
    // ver weg: een plek in de verre menigte in plaats van een eigen gehuide mens (met hysterese: wie al een mens heeft, houdt hem tot FAR_CROWD_FROM)
    if (farOn && d2 > (pedMeshes.has(p) ? FAR_CROWD_FROM * FAR_CROWD_FROM : FAR_CROWD_BACK * FAR_CROWD_BACK) && farCrowdOk(p)) {
      if (p._lookSeed === undefined) p._lookSeed = Math.random() * 1000;
      const sd = Math.floor(p._lookSeed * 7);
      if (farCrowd.add(p.x, p.gz || 0, p.y, p.angle || 0, sd, (sd & 1) === 1, farSchaal(p, (sd & 1) === 1))) { _pedFar.add(p); continue; }
    }
    seen.add(p);
    if (pedMeshes.has(p)) {
      // golf4-g2: een vaste bewoner kreeg zijn eigen uiterlijk (pedroutes.js applyResidentLook): bouw hem opnieuw, maar alleen uit het zicht
      const oud = pedMeshes.get(p);
      if (!((oud.userData.lookStamp || 0) !== (p._lookStamp || 0) && !p.pose && !(world.pedView && world.pedView.inView(p.x, p.y)))) continue;
      disposePedMesh(oud); pedMeshes.delete(p);
    }
    const over = (built > 0 || vehHeavy) && performance.now() > deadline;
    if (over && (!instant || performance.now() > deadline + PED_INSTANT_EXTRA_MS)) { if (!built) yielded = true; continue; }
    if (modularWaiting()) continue; // #1354: wacht op de rigs, geen tijdelijk model dat voorgoed blijft
    const tpb = performance.now();
    const mesh = buildPedActor(p, world);
    slowNote('voetganger bouwen', tpb);
    mesh.userData.lookStamp = p._lookStamp || 0;
    mesh.userData.fade = (instant && !over) || p.noFade ? 1 : 0;
    scene.add(mesh);
    pedMeshes.set(p, mesh);
    built++;
  }
  pedYieldSkips = yielded && !built ? pedYieldSkips + 1 : 0;
  plan.spend('actors', performance.now() - pt0);
  slowNote('voetgangers syncen (bouw)', pt0);
  const tfe = performance.now();
  if (farOn) farCrowd.end(world.time || 0);
  slowNote('verre menigte einde', tfe);
  const tpa = performance.now(), pedAnimEnd = tpa + PED_ANIM_BUDGET_MS;
  for (const [p, mesh] of pedMeshes) {
    if (seen.has(p)) continue;
    pedMeshes.delete(p);
    if (instant || !mesh.visible || _pedFar.has(p)) disposePedMesh(mesh);   // naar de verre menigte: meteen weg, anders staat hij er dubbel
    else pedFadingOut.push(mesh);
  }

  // one frame of the dithered variants while the scene still spawns in, so
  // their shaders compile during loading rather than at the first fade
  const warm = !pedFadeWarmed && pedMeshes.size > 0;
  if (warm) pedFadeWarmed = true;

  for (const p of world.pedestrians) {
    const mesh = pedMeshes.get(p);
    if (!mesh) continue;
    const ud = mesh.userData;
    ud.fade = fadeInStep(ud.fade, fadeDt, PED_FADE_TIME, pace.fadeS); // lodpace.js: op Hoog en Ultra komt een voetganger sneller in
    const edge = (pedRange - Math.hypot(p.x - player.x, p.y - player.y)) / PED_EDGE_FADE;
    applyPedFade(mesh, warm ? (FADE_STEPS - 1) / FADE_STEPS : Math.min(ud.fade, edge));
    if (p.gibbed) { mesh.visible = false; continue; }
    if (p.hideMesh) { mesh.visible = false; ud.fadeLevel = -1; continue; } // fierljep.js draws its own actor
    if (driveRagdoll(p, mesh, world, animDt)) continue;
    if (p.state === 'dead' && ud.qRig) {
      // een modulaire mens zakt in met de val uit de state-machine (knockdown, zonder bloed; ADR 0051) en blijft liggen
      mesh.position.set(p.x, p.gz || 0, p.y);
      mesh.rotation.set(0, -p.angle, 0);
      ud.qParams = Q_KNOCKED;
      animatePersonWalk(mesh, 0, animDt);
      if (world.time - (p.deadUntil - DEAD_DURATION) > 1.2) mesh.position.y += lieLift(mesh, world.map); // ligt de val uit: rust op de ondergrond (ragdollrest.js)
      continue;
    }
    if (p.state === 'dead') {
      // topple backwards over ~0.3s, then lie flat until the ped is removed
      const fall = Math.min(1, (world.time - (p.deadUntil - DEAD_DURATION)) / 0.3);
      mesh.position.set(p.x, 0.14 * fall + (p.gz || 0), p.y);
      mesh.rotation.set(0, -p.angle, fall * fall * Math.PI / 2);
      ud.shadow.visible = false;
      animatePersonWalk(mesh, 0, animDt);
      if (fall >= 1) mesh.position.y += lieLift(mesh, world.map);
      continue;
    }
    mesh.position.set(p.x, p.gz || 0, p.y);
    mesh.rotation.y = -p.angle;
    if (ud.lieLift !== undefined) ud.lieLift = undefined;
    if (ud.pedScale !== MODS.pedScale) { mesh.scale.setScalar(MODS.pedScale); ud.pedScale = MODS.pedScale; }   // Kleine mensjes (cheat)
    // a plain walker out of the frame (last frame's cull, scene3d.js cullOffscreenActors) is not posed: its walk phase waits
    if (ud.offscreen && !p.ragdoll && !p.pose && !p.carry && !p.heldWeapon && !p.attackFx && !p.hitReact && !(p.greetUntil > world.time) && !perfOff('actoren')) continue;
    // far walkers animate at a lower rate (every 2nd frame beyond ~40 m, every 4th beyond ~90 m; walking and not posed otherwise): a person is a
    // skinned mesh whose bones the renderer works out and uploads as a texture at every draw (~20 GL calls a person), and most of the people in the
    // ring are far (?perfoff=pedtier: as before, half rate beyond 45 m only on a CPU-bound machine, simload.js)
    const tier = pedTier(Math.abs(p.x - player.x) + Math.abs(p.y - player.y), p, world.time);
    if (ud.qRig) setModularLod(mesh, lodForDistance(Math.hypot(p.x - player.x, p.y - player.y), ud.qLod)); // LOD van een modulaire mens (ADR 0050)
    if (ud.qRig && ud.qLod === 0 && (p.state === 'flee' || p.state === 'angry' || ud.qMoodScene)) { const want = p.state === 'flee' ? 'verbaasd' : p.state === 'angry' ? 'mokkend' : (ud.qMoodBase || ud.qLook.mood); if (setModularMood(mesh, want)) ud.qMoodScene = want !== (ud.qMoodBase || want); }   // verbaasd bij schrikken, mokkend bij boos
    // onderweg iets in de handen: bellen, drinken, eten, of praten met wie naast je loopt (dailyrhythm.js walkingUpper, #1460); een lease
    if (ud.qRig && ud.qLod <= 1 && (p.pose === 'sit' || (p.state === 'wander' && !p.pose && !p.party && !ud.umbrella)) && !p.carry && (!p.scene || p.pose === 'sit') && !p.isCop && !p.heldWeapon && !p.missionCrowd && !p.jobPed) {
      // wie een tas heeft (Pedestrian.hasBag, 30%; een beroving pakt hem af) draagt hem in de hand als hij niets anders doet (#1483)
      const up = walkingUpper(p._lookSeed || 0, world.time, world.dayNight && world.dayNight.hour, p.pose === 'sit' ? 'zittend' : p.nightlife || p.eventCrowd || p.dayGroup ? 'groep' : p.leader ? 'volger' : p.hasCompanion ? 'leider' : 'alleen') || (p.pose !== 'sit' && p.hasBag ? 'bag' : null);
      if (up) modularUpper(mesh, up, 0.3);
    }
    if (tier > 1) {
      ud.animAcc = (ud.animAcc || 0) + animDt;
      ud.animTick = (ud.animTick || 0) + 1;
      if (ud.tickPhase === undefined) ud.tickPhase = Math.floor(ud.animOffset || 0) & 3;
      if ((ud.animTick + ud.tickPhase) % tier) { holdSkeleton(mesh, true); continue; }
      // #1534: is het animeerbudget van dit beeld op, dan wacht een verre wandelaar nog een beurt (hoogstens twee keer achter elkaar; zijn looptijd loopt door in animAcc)
      if ((ud.animLate || 0) < 2 && performance.now() > pedAnimEnd) { ud.animLate = (ud.animLate || 0) + 1; holdSkeleton(mesh, true); continue; }
      ud.animLate = 0;
      holdSkeleton(mesh, false); ud.gazeT = NaN;
      animatePersonWalk(mesh, p.speed || 0, ud.animAcc);
      ud.animAcc = 0;
    } else {
      holdSkeleton(mesh, false); glanceAt(ud, p, player, world.time); animatePersonWalk(mesh, p.speed || 0, animDt); // gait.js: a walker near you glances at you now and then
      const fx = p.x - player.x, fy = p.y - player.y;
      if (!p.pose && !p.ragdoll && lifeTier(fx * fx + fy * fy) === 0) groundFeet(mesh, p, world); // voeten op een helling of trap (actorlife.js)
    }
    shareFeet(p, ud, world.time); // the heel contact of the drawn walk cycle for sfx/foley.js (out of the frame or far off: its stride counter)
    if (p.carry && !p.pose) carryPose(mesh, p.carry);
    // a road-rager (roadrage.js) holds what he brought and swings it
    if ((p.heldWeapon || null) !== (ud.pedHeld || null)) { ud.pedHeld = p.heldWeapon || null; setHeldWeapon(mesh, ud.pedHeld); }
    if (p.heldWeapon || p.attackFx) applyAttackPose(mesh, p.attackFx, world.time, null);
    if (p.greetUntil > world.time) {
      const left = p.greetUntil - world.time;
      waveOverlay(mesh, world.time + (p._lookSeed || 0), Math.min(1, left / 0.3, (2.4 - left) / 0.3));
    }
    if (p.hitReact) applyHitReaction(mesh, p.hitReact, world.time, p.angle);
    if (p.party) partyPose(mesh, p, world.time);
  }

  slowNote('voetgangers animeren', tpa);
  for (let i = pedFadingOut.length - 1; i >= 0; i--) {
    const mesh = pedFadingOut[i];
    mesh.userData.fade = fadeOutStep(mesh.userData.fade, fadeDt, PED_FADE_TIME);
    if (instant || mesh.userData.fade <= 0) {
      disposePedMesh(mesh);
      pedFadingOut.splice(i, 1);
    } else applyPedFade(mesh, mesh.userData.fade);
  }
}

let lastUpdateWorld = null; // de wereld van het laatste beeld (de herstelsluier van gpuherstel.js vraagt daarvan readyCounts)
export function update3D(dt, world) {
  lastUpdateWorld = world;
  drainCompileQueue(); // perf-r3: de teller nieuwe programma's per beeld terug en een deel van de compilewachtrij
  stepTextureWarm(); // #1354: texturen van nieuwe gebouwen en batches vooraf uploaden, binnen een budget
  resetModularGeoBudget(); // perf-r3: het bouwbudget voor LOD-wissels van modulaire mensen
  // animations freeze with gameplay (pause, cutscenes); the camera keeps using dt
  const animDt = world.paused ? 0 : dt;
  jumpLoading = !!world.cineJumpLoading && !perfOff('poortbudget');
  coveredLoading = isCoveredLoading(world) && !perfOff('poortbudget');
  {
    const pl = hoofdspeler(world), boat = !!(pl && pl.inVehicle && pl.inVehicle.isBoat);
    const ground = world.map && world.map.groundHeightAt ? world.map.groundHeightAt(cam.position.x, cam.position.z, cam.position.y) : 0;
    const next = viewContext(viewCtx, cam.position.y - ground, boat);
    if (!perfOff('hoogzicht')) applyFlightView(dt, boat ? 0 : cam.position.y - ground);
    if (next !== viewCtx) { viewCtx = next; const was = viewDist; applyViewDistance(getSettings()); if (viewDist !== was) { cam.updateProjectionMatrix(); noteGfxEvent(`zichtafstand ${was}->${viewDist} m (${viewCtx})`); } }
  }
  const player = hoofdspeler(world);
  const focus = updateStreamFocus(world);

  noteStreamJump(focus.x, focus.y);
  // de focus, zijn snelheid en zijn richting (#247): alles hieronder bouwt en
  // vraagt in die volgorde; de worker krijgt per frame een nieuwe beurt
  noteStreamFocus(focus.x, focus.y, dt);
  noteStreamView(streamAhead, -cam.matrixWorld.elements[8], -cam.matrixWorld.elements[10], pace.viewBias); // waar de camera naar kijkt gaat voor (lodpace.js)
  focusSpeed = streamAhead.speed; setLodViewSpeed(focusSpeed); // #1423: de LOD-wissel schuift bij snelheid naar buiten
  geoFrame();
  sliceFrame(); // workers/mainslices.js: werk dat op de hoofdthread blijft, in plakken binnen het streamingbudget
  initBlobPool();
  // #804: met PERF_BUILD_MARKS splitst de hitchprobe het bouwwerk in fasen
  const bm = typeof window !== 'undefined' && !!window.__perfBuildMarks;
  if (bm) probe.split();
  stepPrewarm(world);
  if (bm) probe.mark('3d:prewarm');
  syncBuildings(world, focus.x, focus.y);
  if (bm) probe.mark('3d:syncbuildings');
  if (!NO_BATCH) {
    buildingBatcher.update({ scene, meshes: buildingMeshes, hidden: hiddenBuildings, px: focus.x, py: focus.y, detailR: buildingDetailR, drawDist: DRAW_DIST,
      withDetail: facadeDetailDist >= DRAW_DIST, compile: batchCompile, ready: batchReady, budgetMs: () => plan.grant('building', performance.now() < streamBoostUntil ? 1 : 3), spend: spendBuilding });
    if (facadeDetailDist < DRAW_DIST) {
      facadeBatcher.update({ scene, meshes: buildingMeshes, hidden: hiddenBuildings, px: focus.x, py: focus.y, detailR: Math.min(facadeEffective() + FACADE_TOGGLE_MARGIN, buildingDetailR), drawDist: DRAW_DIST,
        withDetail: true, compile: batchCompile, ready: batchReady, budgetMs: () => plan.grant('building', 1), spend: spendBuilding });
    } else facadeBatcher.clear();
  }
  if (bm) probe.mark('3d:batch');
  drawHub.syncMaterials();
  if (bm) probe.mark('3d:drawhub');
  probe.mark('3d:buildings');
  setCutMaskCenter(focus.x, focus.y, DRAW_DIST - 6);
  updatePortals(focus.x, focus.y);
  updateGrass(dt, world, cam, DRAW_DIST);
  probe.mark('3d:grass');
  updateVeldLaag(dt, focus);
  probe.mark('3d:velden');
  updateHorecaZaken(dt, focus, world.dayNight ? world.dayNight.night : 0);
  probe.mark('3d:horeca');
  if (!waterIdle(world, focus.x, focus.y)) {
    syncWater(waterNearDrawn(world.map, focus.x, focus.y, Math.max(DRAW_DIST, viewDist)), waterMeshes, WATER_Y, world.map, focus.x, focus.y);
  }
  const waterNight = world.dayNight ? world.dayNight.night : 0;
  tickGetij(world, waterMeshes);
  updateWaterMaterial(waterMaterial, world.time, world.weather ? world.weather.intensity : 0, waterNight, seaExtra(world));
  updateShore(waterNight, cam);
  if (!NO_BATCH) (waterBatcher ||= createWaterBatcher(scene)).update(waterMeshes, waterMaterial, () => plan.grant('road', 1) >= 0.5);
  if (!NO_BATCH) shoreBatcher.update({ scene, meshes: shoreItems, hidden: null, px: focus.x, py: focus.y, detailR: Math.max(DRAW_DIST, viewDist), drawDist: Math.max(DRAW_DIST, viewDist), withDetail: true, compile: batchCompile, ready: batchReady, budgetMs: () => plan.grant('road', 2), spend: spendRoad });
  probe.mark('3d:water');
  if (world.map.terrainOn) {
    if (!reliefPatches) reliefPatches = new ReliefPatches(scene);
    reliefPatches.sync(world);
  }
  probe.mark('3d:roads:reliëf'); // hitchprobe (perf-r3): de delen van 3d:roads
  syncRoads(world, focus.x, focus.y);
  probe.mark('3d:roads:sync');
  // movable bridges (movablebridges3d.js): the static road of a span that is
  // not lying closed is hidden and left out of the road batches
  if (!bridgeViews) { initMovableBridges3D(scene, world.map); bridgeViews = true; }
  syncMovableBridges3D(focus.x, focus.y, world.map);
  openBridgeRoads(openSpans);
  probe.mark('3d:roads:bruggen');
  gateRoadReach(roadMeshes, openSpans, focus.x, focus.y, DRAW_DIST, perfOff('wegbereik')); // wegen buiten de detailring tekenen niet (roadview.js)
  if (!NO_BATCH) roadBatcher.update({ scene, meshes: roadMeshes, hidden: openSpans.size ? openSpans : null, px: focus.x, py: focus.y, detailR: DRAW_DIST, drawDist: DRAW_DIST, withDetail: true, compile: batchCompile, ready: batchReady, budgetMs: () => plan.grant('road', 3), spend: spendRoad });
  // de open span en elke tweede weg die erop ligt (#967: anders blijft daar de verf in de lucht
  // hangen); komt de brug weer dicht, dan worden ze allebei weer zichtbaar
  for (const r of hiddenSpans) if (!openSpans.has(r)) { const m = roadMeshes.get(r); if (m) m.visible = true; }
  hiddenSpans.clear();
  for (const r of openSpans) { hiddenSpans.add(r); const m = roadMeshes.get(r); if (m) m.visible = false; }
  updateMovableBridges3D(focus.x, focus.y, waterNight);
  updateSluizen3D(scene, focus.x, focus.y, waterNight);
  probe.mark('3d:roads:batch+sluizen');
  if (!world.cinemaLean) updateStreetFurniture3D(focus.x, focus.y, false, world);
  probe.mark('3d:roads:meubilair');
  syncTrees(world, focus.x, focus.y);
  syncTreeImpostors(world, focus.x, focus.y);
  probe.mark('3d:trees');
  updateRailway3D(dt, world, focus, viewDist);
  if (!world.cinemaLean) updateStationCrowd3D(scene, world, railZ);
  if (!world.cinemaLean) updateEvenementen3D(scene, world, calendarTodayEv(world), (x, y) => (world.map.spawnZ ? world.map.spawnZ(x, y) : 0),
    (x, y, m) => !buildingAt(world.map, x, y, m) && !isInWater(world.map, x, y));
  if (!world.cinemaLean) updateWerf3D(scene, world.werf, (x, y) => (world.map.spawnZ ? world.map.spawnZ(x, y) : 0));
  if (!world.cinemaLean) updateCountryside(dt, world, scene, cam, viewDist);
  updateOmmelandLandmarks(world, scene, focus, setBuildingHidden); updateHeroProvincie(world, scene, focus, setBuildingHidden);
  probe.mark('3d:rail+country');

  const tpk = performance.now();
  if (!world.cinemaLean) syncParkedLayer(scene, sleepingParkedCars(world), buildVehicleActor, focus, DRAW_DIST);
  slowNote('geparkeerde laag', tpk);
  const tsv = performance.now();
  syncVehicleMeshes(world, player, tsv - tpk);
  slowNote('voertuigmeshes syncen', tsv);
  const fireSeenIds = _fireSeen; fireSeenIds.clear();
  const policeChasing = world.wanted > 0;
  const driverDeadline = performance.now() - tpk >= VEH_HEAVY_MS ? 0 : performance.now() + plan.grant('actors', DRIVER_BUILD_BUDGET_MS); // 0: alleen wie al dichtbij is krijgt zijn bestuurder
  const pBoat = player.inVehicle && player.inVehicle.isBoat ? player.inVehicle : null;
  if (!world.extraSpeakers) world.extraSpeakers = [];
  crewCtx.deadline = driverDeadline;
  crewCtx.time = world.time;
  crewCtx.playerBoat = pBoat;
  crewCtx.playerOnWater = !!pBoat && Math.abs(pBoat.speed) > 0.6;
  crewCtx.speakers = world.extraSpeakers;
  for (const v of world.vehicles) {
    let mesh = vehicleMeshes.get(v.id);
    // a car that just died swaps to its burnt-out model (rebuilt next frame)
    if (mesh && ((v.wrecked && !mesh.userData.wreckModel) || (!v.wrecked && mesh.userData.wreckModel) || v.meshDirty)) {
      v.meshDirty = false;
      detachPlayerRider(mesh);
      scene.remove(mesh);
      disposeObject(mesh);
      vehicleMeshes.delete(v.id);
      mesh = null;
    }
    if (mesh) {
      // #964: een auto die net door de cutscene zou rijden staat even uit
      mesh.visible = !v.hideInScene;
      if (v.isPlane) { updateAircraftMesh(mesh, v, scene); updatePlaneGear(mesh, v, animDt); } // zichtbare luchtschade (aircraftfx3d.js); het gestel klapt in en uit (planegear.js)
      if (v.isPlane || v.isHeli) updateAircraftLights(mesh, v, world, cam, (x, y, z) => (world.map.groundHeightAt ? world.map.groundHeightAt(x, y, z) : null)); // navigatie-, strobe- en landingslichten (aircraftlights3d.js)
      if (v.isBoat) {
        // the water under the hull: the kolk of a lock lifts it, a lake at its own peil lies above the boezem
        const cl = chamberLiftAt(v.x, v.y);
        v._lift = cl !== null ? cl : surfaceLiftAt(world.map, v.x, v.y);
        mesh.position.set(v.x, WATER_Y + v._lift, v.y);
      } else mesh.position.set(v.x, v.z || 0, v.y);
      mesh.rotation.y = -v.angle;
      if (!v.sinking && !v.isBoat) {
        // terrain pitch/roll on the whole car, spring motion on the body only
        const body = mesh.userData.body;
        mesh.rotation.order = 'YZX';
        mesh.rotation.z = (v.pitch || 0) + (body ? 0 : (v.susPitch || 0) * 0.6);
        mesh.rotation.x = (v.roll || 0) + (body ? 0 : (v.susRoll || 0) * 0.6);
        // a wheelie turns about the rear tyre, a stoppie about the front one
        if (v.pitch && (v.model.motorbike || v.isBike)) mesh.position.y += v.model.len * 0.33 * Math.abs(Math.sin(v.pitch));
        if (body) {
          body.rotation.z = v.susPitch || 0;
          body.rotation.x = v.susRoll || 0;
          body.position.y = (v.susHeave || 0) - (v.busBediend ? v.busBediend.kneelAmt * 0.1 : 0); // een knielende bus zakt (busbestuur.js)
        }
      }
      // cutscenes, the trailer and the intro move cars by position while the
      // world is paused: there the wheels roll the distance actually moved
      const wud = mesh.userData, lx = wud.spinX, ly = wud.spinY;
      wud.spinX = v.x; wud.spinY = v.y; if (v.laadArm) wud.zetArm?.(v.laadArm.arm, v.laadArm.bak); // laadmachine (laadarm.js)
      if (world.paused || v.cineTemp) {
        const moved = lx == null ? 0 : (v.x - lx) * Math.cos(v.angle) + (v.y - ly) * Math.sin(v.angle);
        updateVehicleWheelSpin(mesh, dt > 0 && Math.abs(moved) < 8 ? moved / dt : 0, dt, v.steer || 0);
      } else updateVehicleWheelSpin(mesh, v.speed, animDt, v.steer || 0);
      if (v.flat || mesh.userData.flatIdx >= 0) applyFlatTire(mesh, v);
      // fietsers van anderen trappen mee (#1337): alleen dichtbij, de modulaire mens kost per beeld een IK-ronde
      // de fatbikes van de missie (fatbikerider.js) trappen op elke afstand en ook het eerste beeld: nooit een rijder in T-houding
      if ((v.isBike || v.isScooter) && v.driver !== 'player' && v._mount !== 'horse' && !v.wrecked && needsRiderSync(v, Math.hypot(v.x - player.x, v.y - player.y))) { if (v.missionFatbike) ensureRiderPosed(mesh, v, world.time, syncBikeRiderPedals); else syncBikeRiderPedals(mesh, v, world.time); }
      if (v.isBoat) {
        animateBoat(mesh, v, world, animDt);
        crewCtx.dist = Math.hypot(v.x - player.x, v.y - player.y);
        syncBoatCrew(mesh, v, crewCtx);
      } else if (v.isBus || v.model.trailer) setBusRearAngle(mesh, v.angle, v.model.trailer ? busTrailerPose(v).angle : sampleBusTrail(v, v.model.len * 0.3).angle);
      if (v.sinking) { mesh.rotation.order = 'YZX'; mesh.position.y = v.sinking.z; mesh.rotation.z = v.sinking.pitch; mesh.rotation.x = v.sinking.roll; }
      if ((mesh.userData.roofN || 0) !== (v.roofBoxes || 0)) setRoofBoxes(mesh, v);
      if (v.indicator || mesh.userData.indLamps) updateIndicatorLamps(mesh, v, world.time); updateBrakeLamps(mesh, v, animDt);   // #1315: remlichten
      if (MODS.disco || mesh.userData.disco) updateDiscoLamp(mesh, v, world.time, MODS.disco);
      if (v.isPolice || v.sirenOn || v.isAmbulance) updatePoliceLamps(mesh, world.time, v.sirenOn ? !v.wrecked : policeChasing && !v.hijacked && !v.wrecked && v.driver !== 'player', v.id);
      const driverDist = Math.abs(v.x - player.x) + Math.abs(v.y - player.y);
      ensureDriverFigure(mesh, v, driverDist, driverDeadline);
      const df = mesh.userData.driverFigure;
      if (df) { df.visible = hasAiDriver(v) && hystVisible(df.visible, driverDist, driverFigureDist(v, DRIVER_FIGURE_DIST)); holdHiddenFigure(df); }   // met hysterese: een auto die rond 70 m rijdt laat zijn bestuurder niet aan en uit knipperen
      // een boos gebaar achter het stuur als de speler sneed of rakelings langs scheurde (trafficreact.js, #1315)
      if (df && df.visible && v.gestureUntil > world.time && world.time >= v.gestureFrom) { fistOverlay(df, world.time); df.userData.gesturing = true; }
      else if (df && df.userData.gesturing) { df.userData.gesturing = false; seatPose(df, vehicleSeat(v, true).pose); }
      ensurePassengerFigure(mesh, v, driverDist, driverDeadline);
      const pf = mesh.userData.passengerFigure;
      if (pf) { pf.visible = df ? df.visible && seatedOf(v).passengers.length > 0 : false; holdHiddenFigure(pf); } // verborgen: botten uit de wandeling (#1460)
      if (v.isBike || v.isScooter) syncBikeRider(mesh, v, world.time);
      if (v._mount || v._riderAway) syncPoliceMount(mesh, v, animDt);
    }

    // damage VFX - checked regardless of `mesh` (a just-wrecked vehicle's
    // mesh is rebuilt as a wreck on the next frame)
    if (v.hitThisFrame) {
      const spark = buildVehicleImpactSparkMesh3D();
      spark.position.set(v.hitX, 0.3 + (v.z || 0), v.hitY);
      scene.add(spark);
      impactSparkEffects.push(spark);
    }
    if (vehicleJustWrecked(v)) {
      v.wreckedAt = world.time;
      const small = v.isBike || v.isScooter;
      const boom = buildVehicleExplosionMesh3D(small ? 0.35 : v.isBus ? 1.5 : 1);
      boom.position.set(v.x, 0.2 + (v.z || 0), v.y);
      scene.add(boom);
      vehicleExplosionEffects.push(boom);
      if (!small && Math.hypot(v.x - player.x, v.y - player.y) < 120) spawnExplosionFx(v.x, v.y, v.z || 0, v.model.color, v.isBus ? 1.4 : 1);
    }
    if (vehicleNeedsFireEffect(v, world.time)) {
      fireSeenIds.add(v.id);
      let fire = vehicleFireMeshes.get(v.id);
      if (!fire) {
        fire = buildVehicleFireMesh3D();
        scene.add(fire);
        vehicleFireMeshes.set(v.id, fire);
      }
      // a damaged car burns from the engine bay, on top of the bonnet
      const air = v.isPlane || v.isHeli ? fireAnchor(v) : null;
      if (air) {
        // een heli of vliegtuig brandt op de plek van de beschadigde zone; een wrak brandt een paar seconden en dooft dan tot rook
        const look = fireLook(v, world.time);
        fire.position.set(air.x, air.h + (v.z || 0), air.y);
        fire.userData.flame.visible = look.flame;
        for (const tg of fire.userData.tongues) tg.visible = look.flame;
        fire.scale.setScalar(look.scale);
      } else {
      const bay = v.wrecked || v.isBus ? 0 : v.halfLen * 0.55;
      fire.position.set(v.x + Math.cos(v.angle) * bay, (v.wrecked ? 0.4 : 0.75) + (v.z || 0), v.y + Math.sin(v.angle) * bay);
      // a disabled car's fire grows until it blows
      const smoky = vehicleSmokeOnly(v);
      fire.userData.flame.visible = !smoky;
      for (const tg of fire.userData.tongues) tg.visible = !smoky;
      fire.scale.setScalar(smoky ? 0.8 : v.wrecked ? 2.4 : v.disabled ? 1.5 + 1.3 * Math.max(0, Math.min(1, 1 - (v.burnLeft || 0) / 10)) : 1);
      }
      updateVehicleFireMesh3D(fire, animDt);
    }
  }
  updateAircraftDebris(animDt, world.map.groundHeightAt ? (x, y) => world.map.groundHeightAt(x, y, 0) : null); // afgebroken onderdelen vallen (vaste pool)
  lastVehMs = performance.now() - tpk;
  probe.mark('3d:vehicles');
  syncBoatWakes(world);
  updateSwimmers3D(animDt, world, scene, cam);
  for (const [id, fire] of vehicleFireMeshes) {
    if (fireSeenIds.has(id)) continue;
    scene.remove(fire);
    disposeObject(fire);
    vehicleFireMeshes.delete(id);
  }
  if (impactSparkEffects.length) impactSparkEffects = impactSparkEffects.filter((mesh) => {
    const alive = updateVehicleImpactSparkMesh3D(mesh, animDt);
    if (!alive) {
      scene.remove(mesh);
      disposeObject(mesh);
    }
    return alive;
  });
  if (vehicleExplosionEffects.length) vehicleExplosionEffects = vehicleExplosionEffects.filter((mesh) => {
    const alive = updateVehicleExplosionMesh3D(mesh, animDt);
    if (!alive) {
      scene.remove(mesh);
      disposeObject(mesh);
    }
    return alive;
  });

  probe.mark('3d:vehfx');
  // #1331: het in- en uitfaden loopt op de echte tijd, ook als het spel stilstaat (een verhaalfilm met pause): anders bleef een
  // voorbijganger die net aan het verschijnen of verdwijnen was de hele scene halfdoorzichtig in beeld staan (spookvoetganger)
  syncPedestrianMeshes(world, player, animDt, dt);
  probe.mark('3d:peds');
  syncSpeechBubbles(world);

  if (!flitspaalBuilt && world.flitspaalen && world.flitspaalen.length) {
    flitspaalBuilt = true;
    for (const fc of world.flitspaalen) {
      const mesh = buildFlitspaalMesh3D();
      mesh.position.set(fc.px ?? fc.x, 0, fc.py ?? fc.y);
      mesh.rotation.y = -fc.angle;
      scene.add(mesh);
      staticProps.push(mesh);
      fc.mesh = mesh;
    }
  }

  if (!horecaBuilt) {
    const horecaSpots = getHorecaForRender();
    if (horecaSpots.length) {
      horecaBuilt = true;
      horecaPads = horecaPads3D(horecaSpots);
      scene.add(horecaPads);
      horecaBadges = horecaBadges3D(horecaSpots);
      scene.add(horecaBadges);
    }
  }
  if (horecaPads) {
    updateHorecaPads3D(horecaPads, focus.x, focus.y, DRAW_DIST + 10);
    updateHorecaPads3D(horecaBadges, focus.x, focus.y, DRAW_DIST);
  }
  for (const mesh of staticProps) {
    mesh.visible = !mesh.userData.broken && Math.abs(mesh.position.x - focus.x) < DRAW_DIST && Math.abs(mesh.position.z - focus.y) < DRAW_DIST;
    // hundreds of these exist city-wide; hidden ones need no matrix updates
    mesh.matrixWorldAutoUpdate = mesh.visible;
  }

  if (world.wildlife) {
    // geen filter-array per frame (#588): dezelfde lijst en Set, elke frame geleegd
    _wildlifeNear.length = 0;
    for (const a of world.wildlife) { const dx = a.x - focus.x, dy = a.y - focus.y; if (dx * dx + dy * dy < DRAW_DIST * DRAW_DIST) _wildlifeNear.push(a); }
    syncActors(_wildlifeNear, wildlifeMeshes, buildWildlifeActor, (a) => a, _wildlifeSeen);
    for (const a of world.wildlife) {
      const mesh = wildlifeMeshes.get(a);
      if (mesh) {
        const y = (a.kind === 'seagull' ? 6 + Math.sin(world.time * 2 + (a.flapSeed || 0)) * 1.2 : 0) + (a.lift || 0);
        mesh.position.set(a.x, y, a.y);
        // een dier wordt nooit groter dan zijn eigen bouw (alleen de Reuzenduif-cheat maakt een duif tot 6x): een ongeldige of dubbel toegepaste schaal gaf een reuzenvogel (#433)
        const baseScale = mesh.userData.modelSchaal || mesh.userData.baseScale || (mesh.userData.baseScale = mesh.scale.x > 0 && mesh.scale.x < 8 ? mesh.scale.x : 1);
        if (a.kind === 'pigeon') {
          const want = Math.min(6, Math.max(1, Number.isFinite(MODS.pigeonScale) ? MODS.pigeonScale : 1));
          if (mesh.userData.pigeonScale !== want) { mesh.scale.setScalar(want); mesh.userData.pigeonScale = want; }   // Reuzenduif (cheat)
        } else if (!(Math.abs(mesh.scale.x - baseScale) < 1e-4 && Math.abs(mesh.scale.y - baseScale) < 1e-4 && Math.abs(mesh.scale.z - baseScale) < 1e-4)) mesh.scale.setScalar(baseScale);
        mesh.rotation.y = -a.angle - (a.draai || 0);   // a.lift en a.draai: een schaap in de straal van een schotel (#333)
        // 24-11: de LOD volgt ook de camera (de kleinste van de twee afstanden): in een filmpje, de benchmark of een beeldrun staat de
        // camera ver van de speler, en dan stond een duif vlak voor de lens op het lichtste niveau
        { const fx = a.x - focus.x, fy = a.y - focus.y, cx = a.x - cam.position.x, cy = a.y - cam.position.z, cz = y - cam.position.y; mesh.userData.lodD2 = perfOff('dierlodcamera') ? fx * fx + fy * fy : Math.min(fx * fx + fy * fy, cx * cx + cy * cy + cz * cz); mesh.userData.ver = mesh.userData.lodD2 > 45 * 45; }   // ver weg: de lichte animatie
        animateWildlifeMesh3D(mesh, a, world.time);
      }
    }
  }

  if (world.policeHeli) {
    if (!policeHeliMesh) {
      policeHeliMesh = buildPoliceHeliMesh3D();
      scene.add(policeHeliMesh);
    }
    policeHeliMesh.position.set(world.policeHeli.x, world.policeHeli.z, world.policeHeli.y);
    policeHeliMesh.rotation.y = -world.policeHeli.angle;
    updatePoliceHeliMesh3D(policeHeliMesh, world.time);
  } else if (policeHeliMesh) {
    scene.remove(policeHeliMesh);
    disposeObject(policeHeliMesh); // #1065: elke politiehelikopter bouwde ca. 12 eigen geometrieen en een lensmateriaal die nooit terugkwamen
    policeHeliMesh = null;
  }
  zetZoekcirkel(scene, world.policeHeli, world.dayNight ? world.dayNight.night : 0, cam, null, world.time); // #1624: de zoekcirkel overdag

  probe.mark('3d:props+wildlife');
  updateSkyProps3D(world, scene, animDt); updateHorizon(scene, cam, viewDist >= 350 && !perfOff('horizon')); // #1320

  // de camera van dít beeld eerst: de marker meet zijn afstand (en dus zijn kolom,
  // worldmarker3d.js) aan de hand van deze stand, dus een frame oude stand geeft een
  // kolom die nog op de vorige plek past (#432)
  setMarkerCamera(cam);
  setMarkerEnv(world.dayNight ? world.dayNight.night : 0, world.weather ? world.weather.intensity : 0);

  // mission marker: a single persistent beacon, repositioned/recolored -
  // world.mission is one long-lived object (the chain loops forever), never
  // an array, so this is a create-once singleton, not a Map-keyed sync
  if (world.mission) {
    if (!missionMarkerMesh) {
      missionMarkerMesh = buildMissionMarker3D();
      scene.add(missionMarkerMesh);
    }
    missionMarkerMesh.position.set(world.mission.marker.x, markerBaseY(world.map, world.mission.marker.x, world.mission.marker.y, world.mission.marker.z), world.mission.marker.y);
    updateMissionMarker3D(missionMarkerMesh, world.time, world.mission.phase);
  } else if (missionMarkerMesh) {
    scene.remove(missionMarkerMesh);
    disposeWorldMarker3D(missionMarkerMesh); // #1065
    missionMarkerMesh = null;
  }
  updateRouteRibbon3D(animDt, world);

  // remaining-waypoint preview dots (checkpoint/boat missions only) - the
  // whole set is torn down/rebuilt on wpIndex change rather than diffed,
  // since the plain {x,y} waypoint objects have no stable identity
  if (world.mission && world.mission.remainingWaypoints.length) {
    const wpKey = `${world.mission.index}:${world.mission.wpIndex}`;
    if (wpKey !== missionWaypointSetKey) {
      missionWaypointSetKey = wpKey;
      for (const mesh of missionWaypointDotMeshes.values()) scene.remove(mesh);
      missionWaypointDotMeshes.clear();
      world.mission.remainingWaypoints.forEach((wp, i) => {
        const mesh = buildWaypointDotMesh3D();
        mesh.position.set(wp.x, 0.4 + markerBaseY(world.map, wp.x, wp.y, wp.z), wp.y);
        scene.add(mesh);
        missionWaypointDotMeshes.set(i, mesh);
      });
    }
  } else if (missionWaypointSetKey !== null) {
    for (const mesh of missionWaypointDotMeshes.values()) scene.remove(mesh);
    missionWaypointDotMeshes.clear();
    missionWaypointSetKey = null;
  }
  // no mission beacon, route or waypoint in the title screen / pigeon mode / cutscenes
  const navVisible = document.body.classList.contains('game-started') && !world.pigeonMode && !world.cinematicHideNav;
  // a minigame on the spot (padel, carbid, the kermis) or a heli run: no mission beacon meanwhile
  const inGameBusy = gameBusy(world);
  // a running bijbaantje (sidejobs.js) has its own beacon; missions wait
  const jobBusy = !!(world.sideJob && world.sideJob.active);
  { const hideBadges = !!world.cinematicHideNav; for (let i = 0; i < navBadgeHiders.length; i++) navBadgeHiders[i](hideBadges); }
  if (missionMarkerMesh) missionMarkerMesh.visible = navVisible && !jobBusy && !inGameBusy;
  for (const mesh of missionWaypointDotMeshes.values()) mesh.visible = navVisible && !jobBusy;
  if (!navVisible) {
    // waypoint-beacon en ribbon wonen in scene3d/routeribbon3d.js (#502)
    hideRouteRibbon3D();
    hideWaymarkers3D();
  }

  // garages stream their own workshop meshes (garages.js)

  // traffic lights: static positions, built once, only the lamp color changes
  syncTrafficLights3D(scene);

  // gunfire (tracers, flashes, impacts, holes) is drawn by gunfx3d.js
  for (const p of world.particles) {
    if (p.kind !== 'splash' || splashMeshes.has(p)) continue;
    const mesh = buildSplashMesh3D();
    mesh.position.set(p.x, WATER_Y, p.y);
    scene.add(mesh);
    splashMeshes.set(p, mesh);
  }
  for (const [p, mesh] of splashMeshes) {
    if (world.time <= p.until) {
      updateSplashMesh3D(mesh, world.time - (p.until - SPLASH_LIFETIME));
      continue;
    }
    scene.remove(mesh);
    disposeObject(mesh);
    splashMeshes.delete(p);
  }
  for (const p of world.particles) {
    if ((p.kind !== 'kiss' && p.kind !== 'highfive') || kissMeshes.has(p)) continue;
    const mesh = p.kind === 'kiss' ? buildKissHeartMesh() : buildHighFiveStarMesh();
    mesh.position.set(p.x, 1.6, p.y);
    mesh.userData.born = world.time;
    scene.add(mesh);
    kissMeshes.set(p, mesh);
  }
  for (const [p, mesh] of kissMeshes) {
    const life = (world.time - mesh.userData.born) / Math.max(0.01, p.until - mesh.userData.born);
    // pop in, float up with a little heartbeat, fade out at the end
    const pop = Math.min(1, life / 0.12);
    const beat = 1 + Math.sin(Math.min(1, life) * Math.PI * 4) * 0.08;
    mesh.position.y = 1.75 + life * 0.9;
    mesh.scale.setScalar(0.55 * (0.4 + 0.6 * pop * (2 - pop)) * beat);
    mesh.material.opacity = life > 0.75 ? Math.max(0, 1 - (life - 0.75) / 0.25) : 1;
    if (world.time <= p.until) continue;
    scene.remove(mesh);
    disposeObject(mesh);
    kissMeshes.delete(p);
  }

  probe.mark('3d:markers+combat');
  updateFacadeFade();
  applyTimeOfDay(dt, world);
  applyWeatherToScene3D(scene, renderer, world, dt, player.x, player.y, cam);
  probe.mark('3d:tod+weather');
  updateEnvironment(dt);
  probe.mark('3d:env');
  // while streaming catches up after a jump the far LOD stands in closer
  const lodR = viewDist > DRAW_DIST + 20 ? Math.min(DRAW_DIST, buildingDetailR, roadDetailR + 8) : DRAW_DIST;
  const flt0 = performance.now(), fl = streamLead(streamAhead);
  // de dither-overgang detailgebouw / verre kopie (buildingfade.js) alleen als er een verre laag is; anders de harde wissel op de ring
  // 24-11 (beeldregressie 'stad'): alleen in beweging; stilstaand krimpt de band in BAND_SETTLE_S naar 0 (temporele overgang), zodat een
  // gebouw dat toevallig in de band staat niet blijvend half detail, half verre kopie is
  { const want = viewDist > DRAW_DIST + 20 && !perfOff('gebouwfade') ? flightBand(airHeight, BUILDING_FADE_BAND) : 0; lodShared().uLodBand.value = perfOff('bandstil') ? want : fadeBandStep(lodShared().uLodBand.value, want, airHeight > 60 ? Math.max(focusSpeed, 2) : focusSpeed, dt); }
  const farView = viewDist + airReach; // hoog vliegen: de verre laag reikt verder naarmate de camera hoger staat (flightview.js)
  farLod.update(focus.x, focus.y, farView, Math.min(farView, scene.fog.far) + 20, lodR, { keep: ringKeep, budgetMs: plan.grant('far', flightFarBudget(airHeight, focusSpeed)), lead: fl.lead > 0 ? fl : null });
  plan.spend('far', performance.now() - flt0);
  probe.mark('3d:farlod');

  // spelerfase (?mensen=q3, ADR 0050): de speler wordt een modulaire mens zodra de rigs geladen zijn
  const playerQ = mensenFase(FLAGS.mensen) >= 3 && modularReady();
  if (playerQ) setModularPlayerLooks(true);
  // G48: koos je in Samen spelen je eigen figuur, dan ben je ook in je eigen beeld je online-avatar (zoals de anderen je zien)
  const ownAv = ownAvatarDraw(world);
  const playerKey = ownAv ? figureKey(ownAv) : player.character;
  if (playerKey !== playerCharacter || (playerQ && !playerMesh.userData.qRig && !ownAv)) {
    playerCharacter = playerKey;
    scene.remove(playerMesh);
    disposeObject(playerMesh); // #788: de oude look geeft zijn gedeelde rompgeometrie terug
    const appearance = ownAvatarAppearance(ownAv) || (playerCharacter === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE);
    const q = playerQ && !ownAv ? buildModularFromAppearance(appearance) : null;
    if (q) addBlobShadow(q, 0.85, 0.85);
    playerMesh = q ? enableShadows(q, false) : buildPersonActor(appearance.shirt, appearance.skin, appearance);
    scene.add(playerMesh);
  }

  // eerste persoon (#833): stand, verbergen en interieur komen uit firstpersoncam.js (bits, geen object)
  const pv = player.inVehicle;
  const hidePlayers = (world.pigeonMode && !world.pigeonIntro) || world.menuCam || world.cinematicHidePlayers || !!world.trainDriving;
  const pvMesh = pv ? vehicleMeshes.get(pv.id) : null;
  const fpBits = fpSync(world, player, pv, pvMesh, hidePlayers, !!(world.cameraOverride && world.cameraOverride.interior));
  if (world.ritTaxi) updateRitCabine(vehicleMeshes.get(world.ritTaxi.id), world.ritMeter || 0, world.ritStuur || 0, lightBase.daylight, !!world.ritBuiten); // #882: de passagier zit in de cabine van de taxi van de rit (ritcabine3d.js, reisrit3d.js)
  syncTreinKader(scene, world.ritKader === 'trein'); // #926: het raam van de coupé voor de lens van de treinrit
  const firstPersonView = (fpBits & FP_VIEW) !== 0;
  const hideFigure = (fpBits & FP_HIDE) !== 0;
  const inCabin = (fpBits & FP_INCABIN) !== 0;
  if (fpBits & FP_CUT) { camPullReset = true; camBaseInit = false; } // harde snee bij aan/uit
  if (fpBits & FP_TOGGLE) lookYaw = 0; // net aan of uit: de volgcam weer recht achter de speler
  // op een fiets of scooter tekent de berijder op het voertuig: dan de spelerstand als terugval
  let playerMeshPlaced = false;
  const pAnim = trackSeat(playerSeatTr, player, animDt, true);
  doorAsk.clear();
  world.instapFasen = playerSeatTr.fase ? [playerSeatTr.fase] : [];   // de lopende instapketen voor Samen spelen (coopextra.js MISC_INSTAP, #1533)
  if (pAnim) doorAsk.set(pAnim.v, vraagVoorAnim(pAnim, 'bestuurder'));
  syncPlayerRider(pv, pvMesh, hideFigure || (pAnim && pAnim.kind === 'enter'), world.time);
  if (pAnim && !hideFigure) {
    // enter/exit animation (visual only; any input skips it)
    drawTransition(pAnim, playerMesh, vehicleMeshes.get(pAnim.v.id), player, vehicleSeat(pAnim.v, true), animDt, world.time);
    playerMesh.scale.y = 1;
  } else if (pv) {
    // on a horse the player sits astride the saddle (seating3d horse seat)
    const seated = (!pv.isBike && !pv.isScooter) || pv._mount === 'horse';
    playerMesh.visible = seated && !hideFigure && !inCabin;
    if (seated) {
      playerMeshPlaced = true;
      playerMesh.scale.y = 1;
      playerMesh.userData.steer = pv.isBike || pv.isScooter ? 0 : pv.steer || 0; // handen aan het stuur (actorlife.js, seatPose 'wheel')
      placeSeated(playerMesh, pvMesh, pv, vehicleSeat(pv, true), world.time);
      playerMesh.userData.shadow.visible = false;
    }
  } else {
    playerMeshPlaced = true;
    playerMesh.visible = !hideFigure && scopeBlend < 0.6 && !world.coopInVoertuig && !player.inVeh && !(world.trainCam && world.trainCam.eye); // een gast die meerijdt zit in het blok (#372); binnen in de trein kijk je door je eigen ogen (F4e)
    if (!driveRagdoll(player, playerMesh, world, animDt)) {
      playerMesh.userData.shadow.visible = !firstPersonView && !player.swimming;
      playerMesh.rotation.x = 0;
      playerMesh.rotation.z = player.swimTilt || 0;
      playerMesh.position.set(player.x, (player.gz || 0) + (player.z || 0) - (player.wade || 0), player.y);
      if (player.swimming) { const sp = swimMeshPose(playerMesh.position.y, player.swimTilt || 0, !!playerMesh.userData.qRig, player.water, player.diveDepth || 0); playerMesh.position.y = sp.y; playerMesh.rotation.z = sp.tilt; } // z is de waterlijn; de zwemclip van een modulaire mens ligt al plat (swimcam.js swimMeshPose)
      playerMesh.rotation.y = -player.angle;
      playerMesh.scale.y = 1;
      playerMesh.userData.crouch = !!player.crouching;
      if (playerMesh.userData.qRig) { // de parameters van de state-machine (ADR 0051): water, in de lucht, op de bank
        const qp = playerMesh.userData.qPlayerP || (playerMesh.userData.qPlayerP = {});
        qp.water = !!player.swimming; qp.grounded = !(player.z > 0.25) && !player.vault; qp.vy = player.vz || 0; qp.jump = player.z > 0.05 && player.vz > 0; qp.seated = player.sofaSeat != null; qp.climbing = player.water === 'climb'; qp.push = world.time < (player.duwtUntil || 0);
        zetHandelingParams(qp, player.crouching, world.input.isDown('e') || world.input.isDown('f'), world.time, world.paused, player.pickupUntil);   // bukken, E/F en pakken (#1310)
        playerMesh.userData.qParams = qp;
      }
      playerMesh.userData.air = player.vault ? player.airPose || 0 : player.zweeft ? 0.9 : !player.perch && !player.swimming && player.z > 0.25 ? 0.45 : 0;
      playerMesh.userData.shadow.position.y = 0.02 - (player.z || 0) / playerMesh.scale.y;
      playerMesh.userData.qWaitFid = playerWaits(waitCircleAt(), player); // #963: in een wachtkring wacht de speler zichtbaar (horloge, rondkijken)
      animatePersonWalk(playerMesh, Math.hypot(player.vx, player.vy), animDt); shareFeet(player, playerMesh.userData, world.time); // gait.js: the heel contact for sfx/foley.js
      if (!player.swimming && !player.vault && !player.perch && !(player.z > 0.02) && !player.wade) groundFeet(playerMesh, player, world); // voeten op de grond (actorlife.js)
      if (player.vault && Number.isFinite(player.vaultU)) vaultPose(playerMesh, player.vaultU, !!player.vault.climb, world.time, bewegPose);
      else if (player.swimming && !player.inVehicle) {
        // zwemmen (#207): schoolslag bij beweging, rustig watertrappelen als je stilligt; uit het water
        // klimmen (water 'climb') is hand over hand omhoog, ruim één slag in de klimtijd
        if (player.water === 'climb' && player.climb) klimStand(player.climb.t * 3.5, bewegPose);
        else zwemStand(world.time * (Math.hypot(player.vx, player.vy) > 0.3 ? 1 : 0.4), bewegPose);
        applyPose(playerMesh.userData, bewegPose);
      }
      if (player.aaien) {
        aaienStand(player.aaien.u, bewegPose);
        applyPose(playerMesh.userData, bewegPose);
        bewegPose.pelvisDrop = 0;
      }
      if (player.sofaSeat != null) { seatPose(playerMesh); playerMesh.position.y = seatedY(playerMesh, (player.gz || 0) + player.sofaSeat); }
      if (player.carrying) carryOverlay(playerMesh);
      const gun = isRangedWeapon(world.weapon) && Number.isFinite(world.ammo[world.weapon]) ? world.weapon : null;
      const aiming = gun && !world.paused && (world.input.mouse.down || world.input.mouse.rightDown) ? gun : null;
      applyAttackPose(playerMesh, getCombatEffect(), world.time, aiming);
      { const eu = !aiming && playerMesh.userData.qRig ? spelerEtenUpper(player, world.time) : null; if (eu) { modularUpperItem(playerMesh, eu.act, eu.item); modularUpper(playerMesh, eu.act, 0.3); } }   // #1756: eten en drinken na horeca
      player.coopUpper = playerMesh.userData.qSM ? encodeUpper(playerMesh.userData.qSM) : 0;   // de bovenlijfactie gaat mee in het snapshot (coopnet.js spelerRecord)
      applyHitReaction(playerMesh, player.hitReact, world.time, player.angle);
    }
  }
  // eerste persoon (#833): het eigen lichaam (met zijn blobschaduw eraan) is niet te zien; de
  // metgezel, de voertuigen en de wereld blijven dat wel
  if (firstPersonView) playerMesh.visible = false;
  if (playerMesh) {
    const onFoot = !pv && !player.swimming && !world.pigeonMode;
    setHeldWeapon(playerMesh, onFoot ? world.weapon : null);
    const tip = playerMesh.userData.muzzle;
    if (tip && playerMesh.visible) {
      playerMesh.updateMatrixWorld(true);
      alignPlayerFlash(tip);
    }
  }

  // companion (Tammo/Tessa, whichever the player isn't controlling) -
  // walks alongside on foot, or rides along in whatever the player drives:
  // passenger seat, boat bench, bike rack, fatbike saddle or step deck
  // Samen spelen (#502): world.companion is de computermetgezel (cooproles.metgezelVoorSpeler). Een gast is een eigen
  // figuur (coopfigures3d.js) en wordt hier niet meer als Tessa/Tammo getekend; alleen een lokaal bestuurde metgezel
  // (world.coop.remote, de tweede speler achter hetzelfde toetsenbord) houdt dit lichaam.
  // G48: is de andere verhaalrol de figuur van een medespeler, dan staat de computermetgezel niet in beeld (nooit twee keer dezelfde)
  const comp = (world.coop && world.coop.remote) || companionTaken(world) ? null : world.companion;
  if (!comp && companionMesh) companionMesh.visible = false; // geen computermetgezel: geen tweede Tessa in beeld (#502)
  if (comp) {
    const compKey = metgezelSleutel(world); // op een gast is dit de gastheer: zijn online-avatar met naamlabel (#455), anders de verhaalrol
    if (compKey !== companionCharacter) {
      companionCharacter = compKey;
      if (companionMesh) { scene.remove(companionMesh); disposeObject(companionMesh); } // #788
      const hostAv = gastheerAvatar(world);
      if (hostAv) {
        const look = avatarLook(hostAv); // G48: Tammo of Tessa als de gastheer die figuur koos, anders zijn eigen figuur
        companionMesh = buildPersonActor(...lookMeshArgs(look, { tammo: TAMMO_APPEARANCE, anita: ANITA_APPEARANCE }));
        companionMesh.add(makeLabel(avatarLabel(hostAv)));
      } else {
        const appearance = comp.character === 'anita' ? ANITA_APPEARANCE : TAMMO_APPEARANCE;
        companionMesh = buildPersonActor(appearance.shirt, appearance.skin, appearance);
      }
      scene.add(companionMesh);
    }
    const cv = comp.coopBestuurt ? null : comp.inVehicle; // een gast die zelf stuurt: coopzitten3d.js zet hem op stoel 0 (#434)
    const cAnim = comp.coopBestuurt ? null : trackSeat(companionSeatTr, comp, animDt, false);
    if (cAnim && !doorAsk.has(cAnim.v)) doorAsk.set(cAnim.v, vraagVoorAnim(cAnim, 'bijrijder'));
    if (companionSeatTr.fase) world.instapFasen.push(companionSeatTr.fase);
    if (cAnim && !hidePlayers) {
      drawTransition(cAnim, companionMesh, vehicleMeshes.get(cAnim.v.id), comp, vehicleSeat(cAnim.v, false), animDt, world.time);
    } else if (cv) {
      companionMesh.visible = !hidePlayers;
      placeSeated(companionMesh, vehicleMeshes.get(cv.id), cv, vehicleSeat(cv, false), world.time);
      if (companionMesh.userData.shadow) companionMesh.userData.shadow.visible = false;
    } else if (!cAnim && world.coopRole === 'client' && comp.coopDown) {
      // the host (or another player) is down for a guest: fall on his back and stay there, like a knocked-over
      // pedestrian (coopextra3d.js); the normal branch below puts him upright again on getting up (#369)
      const wt = world.time || 0, fall = Math.min(1, (wt - (comp.coopVal ?? wt)) / 0.3);
      companionMesh.visible = !hidePlayers;
      companionMesh.position.set(comp.x, (comp.gz || 0) + 0.14 * fall, comp.y);
      companionMesh.rotation.set(0, -comp.angle, fall * fall * Math.PI / 2);
      companionMesh.userData.crouch = false;
      if (companionMesh.userData.shadow) companionMesh.userData.shadow.visible = !hidePlayers;
      animatePersonWalk(companionMesh, 0, animDt);
    } else {
      companionMesh.visible = !hidePlayers && !comp.coopVoertuig && !comp.coopBestuurt; // samen spelen: de gastheer in een voertuig is bij een gast een blok (#372)
      if (!driveRagdoll(comp, companionMesh, world, animDt)) {
        companionMesh.position.set(comp.x, (comp.gz || 0) + (comp.z || 0), comp.y);
        companionMesh.rotation.x = 0;
        companionMesh.rotation.z = comp.swimTilt || 0;
        if (comp.swimming) { const sp = swimMeshPose(companionMesh.position.y, comp.swimTilt || 0, !!companionMesh.userData.qRig, comp.water); companionMesh.position.y = sp.y; companionMesh.rotation.z = sp.tilt; }
        if (companionMesh.userData.shadow) companionMesh.userData.shadow.visible = !comp.swimming;
        companionMesh.rotation.y = -comp.angle;
        companionMesh.userData.crouch = !!comp.crouching;
        // #1178 (hertest 24-11): de state-machine van een modulaire mens leest ud.qParams; seatPose (de bank in het flat) en
        // seatModular (bijrijder) laten daar een zit-toestand achter. Zonder eigen parameters bleef Tessa na het flat of na
        // het uitstappen in de lucht zitten. Net als bij de speler: elke frame de eigen parameters, zitten alleen op de bank.
        if (companionMesh.userData.qRig) {
          const qc = companionMesh.userData.qCompP || (companionMesh.userData.qCompP = {});
          qc.water = !!comp.swimming; qc.grounded = !(comp.z > 0.25); qc.vy = comp.vz || 0; qc.jump = false; qc.seated = comp.sofaSeat != null; qc.climbing = comp.water === 'climb';
          companionMesh.userData.qParams = qc;
        }
        animatePersonWalk(companionMesh, Math.hypot(comp.vx, comp.vy), animDt);
        if (comp.sofaSeat != null) { seatPose(companionMesh); companionMesh.position.y = seatedY(companionMesh, (comp.gz || 0) + comp.sofaSeat); }
        if (comp.carrying) carryOverlay(companionMesh);
        if (comp.coopUpper !== undefined && companionMesh.userData.qRig) modularRemoteUpper(companionMesh, comp.coopUpper | 0);   // de bovenlijfactie van de gastheer (zwaaien, dragen, ...)
        if (world.coopRole === 'client' || comp.coopWapen !== undefined || comp.coopFx) { // het wapen en de aanval van de gastheer (bij een gast) of van de gast die Tessa bestuurt (bij de host), zoals een voetganger ze heeft (#434)
          setHeldWeapon(companionMesh, comp.coopWapen || null);
          if (comp.coopWapen || comp.coopFx) applyAttackPose(companionMesh, comp.coopFx, world.time, null);
        }
      }
    }
  }
  // third-person follow: achter de speler of het voertuig, met een muur-bewuste pull-in en een
  // harde snee bij een teleport in plaats van een lange glijvlucht door de bebouwing
  syncDoorsNear(world, vehicleMeshes, player.x, player.y, animDt, doorAsk);
  syncCabins(world, vehicleMeshes, player.x, player.y, lightBase.daylight);
  syncAutoStuur(world, vehicleMeshes, player.x, player.y, animDt);
  syncVoertuigBediening(world, vehicleMeshes, player.x, player.y, animDt);
  // wachtenden en reizigers bij halte en perron (boarding3d.js): gewone NPC-figuren met kleding uit de rolpool, uit een vaste pool
  syncHaltefiguren(world, scene, (shirt, skin, seed, role) => buildPersonActor(shirt, skin, { seed, role: role || 'voetganger' }), animDt);
  probe.mark('3d:players');
  // a stolen train (traindrive.js) is followed like a very long vehicle
  const camVeh = player.inVehicle || world.trainCam || meerijCamVoertuig(world) || null; // F3b: een gast die meerijdt volgt het voertuig van de host (multiplayermeerijcam.js)
  const targetAngle = camVeh ? camVeh.angle : player.angle;
  // muisLOOK: dy kantelt de camera (omlaag = omlaag kijken), dx draait om de speler of de auto
  const mouse = world.input.mouse;
  const looking = world.input.lookActive ? world.input.lookActive() : mouse.locked;
  const lookK = MOUSE_LOOK_PER_PX * getSettings().mouseSensitivity;
  // Q / middelste muisknop: achterom kijken (world.noLookBack: een minigame heeft Q zelf)
  const lookBack = lookBackActive({ inVehicle: !!camVeh, override: !!world.cameraOverride, noLookBack: world.noLookBack, qDown: world.input.isDown('q'), middleDown: mouse.middleDown });
  const lookBackCut = lookBack !== lookBackWas;
  lookBackWas = lookBack;
  // hoogte waar de camera volgt (viaduct, kuil; elevation.js); de scope gebruikt hem ook
  const walkBaseH = camVeh ? camVeh.z || 0 : (player.gz || 0) + Math.max(0, player.z || 0);
  // een zwemmer volgt op de waterspiegel (swimcam.js), niet op straathoogte; te voet is baseH gelijk aan walkBaseH
  const swimMode = camVeh || !player.swimming ? 'walk' : player.water === 'climb' ? 'climb' : player.water === 'fall' ? 'fall' : 'swim';
  stepSwimCam(swimCam, { mode: swimMode, surface: swimMode === 'walk' && swimCam.w === 0 ? 0 : waterSurfaceAt(world.map, player.x, player.y), feet: (player.gz || 0) + (player.z || 0), walkBase: walkBaseH, dive: player.diveDepth || 0 }, dt);
  const baseH = swimCam.h;
  const swimW = swimCam.w;
  if (world.camYaw == null) world.camYaw = targetAngle;
  let camAngle, lookX, lookY, lookZ;
  if (firstPersonView) {
    // eerste persoon (#833): muisLOOK, oog en kijkdoel staan in firstpersoncam.js; bij het
    // aanzetten kwamen de door de volgcam verborgen kroontjes weer vrij
    if (fpCamera(world, cam, player, playerMesh, playerMeshPlaced, looking, lookK, lookBack, followPose, _fpLook, pvMesh, scene)) {
      updateCamTreeHiding(world.map, cam.position.x, cam.position.y, cam.position.z, cam.position.x, cam.position.y, cam.position.z);
    }
    lookX = _fpLook.x; lookY = _fpLook.y; lookZ = _fpLook.z;
  } else {
    followYaw += followYawStep(normalizeAngleDelta(-targetAngle - followYaw), dt, camVeh);
    // een gast op de grond houdt zijn eigen kijkhoogte bij (coopgast.js gastKijkHoogte)
    if (looking && world.coopRole === 'client' && !camVeh && typeof world.coopKijkPitch === 'number' && Number.isFinite(world.coopKijkPitch)) {
      lookPitchTarget = world.coopKijkPitch;
    } else if (looking) {
      // zelfde gevoeligheid als links/rechts, ook door de scope (player.js: x 0.3)
      lookPitchTarget += lookEventPx(mouse.dy) * lookK * (world.scoped ? 0.3 : 1) * (getSettings().invertY ? -1 : 1); // #1553
      lookPitchTarget = Math.min(PITCH_LOOK_MAX_DEG, Math.max(PITCH_LOOK_MIN_DEG, lookPitchTarget * 180 / Math.PI)) * Math.PI / 180;
    } else {
      // zonder muis (aanraakbesturing) geldt de vaste volgstand (#463): de cursorpositie was
      // schermhoogte-afhankelijk en gaf op een telefoon een andere camerahoogte
      const doc = document.documentElement;
      const cursor = !(doc && doc.classList && doc.classList.contains('touch-play'));
      lookPitchTarget = pitchForMouse(cursor ? (mouse.y || 0) / (innerHeight || 1) : NaN);
    }
    followPitch += (lookPitchTarget - followPitch) * Math.min(1, dt * (looking ? 30 : 6));
    // te voet is de camerayaw world.camYaw (player.js); in een voertuig draait de muis om de auto
    if (camVeh) {
      if (!camWasInVehicle) { lookYaw = normalizeAngleDelta(world.camYaw - targetAngle); lookYawIdle = 0; }
      const fast = Math.min(1, Math.abs(camVeh.speed || 0) / LOOK_FAST_SPEED);
      // in a helicopter the mouse turns the heli itself (heliflight.js)
      if (looking && mouse.dx !== 0 && !lookBack && !camVeh.isHeli) {
        lookYaw = normalizeAngleDelta(lookYaw + lookTurn(mouse.dx, MOUSE_LOOK_PER_PX, getSettings().mouseSensitivity)); // #1553
        lookYawIdle = 0;
      } else {
        lookYawIdle += dt;
        const terug = terugInstelling(getSettings().cameraTerug, LOOK_RECENTER_DELAY + (LOOK_RECENTER_DELAY_FAST - LOOK_RECENTER_DELAY) * fast, 2.5 - 1.2 * fast); // #1616: instelbaar
        if (lookYawIdle > terug.delay) lookYaw *= Math.exp(-dt * terug.rate);
      }
      camAngle = targetAngle + (lookBack ? Math.PI : lookYaw);
      world.camYaw = normalizeAngleDelta(targetAngle + lookYaw);
    } else {
      lookYaw = 0;
      camAngle = world.camYaw;
    }
    camWasInVehicle = !!camVeh;

    // de baan groeit mee met de lengte van het voertuig (bus verder), zodat de auto het onderste
    // deel van het beeld niet vult en je over het dak heen de weg vooruit ziet
    const veh = camVeh;
    const rig = vehicleCamRig(veh), camScale = rig.scale;
    // samen spelen (#95): de eerste twee spelers delen één camera op het midden tussen hen (coop.js sharedCamera)
    const share = !camVeh && world.coopCam ? world.coopCam : null;
    sitCam += ((player.zit && !camVeh ? 1 : 0) - sitCam) * Math.min(1, dt * 3); // zacht erin en eruit
    if (player.zit && player.zit.kind) sitKind = player.zit.kind;
    // #1517: in een binnenruimte een kortere arm (interiorcam.js)
    const roomArm = world.camInterior && !camVeh ? interiorArmFactor(orbitRadius * cameraStandFactor() * camScale, world.camInterior.arm) : 1;
    const zitCam = zitCamWaarden(sitKind, orbitRadius * cameraStandFactor() * camScale * roomArm * (share ? share.zoom : 1) * (1 - SIT_CAM_ZOOM * sitCam), sitCam);   // kerkbank en bank: kortere arm, boven de rug uit (#1400)
    const radius = zitCam.radius;
    const eyeX = share ? share.x : player.x, eyeY = baseH + rig.eye - SIT_CAM_DROP * sitCam + zitCam.lift, eyeZ = share ? share.y : player.y;
    // de volgplek uit cameraplan.js: achter de speler en sin(pitch) x radius erboven (#463)
    const pose = followCameraPose({ x: player.x, y: player.y, eye: eyeY, angle: camAngle, pitch: swimPitchFloor(followPitch, swimW, player.diveDepth || 0), radius });
    let desiredX = pose.x;
    let desiredZ = pose.z;
    let desiredY = pose.y;

    // recursive (elke gebouw is een Group); een hard-cut override (titel, trailer) doet geen
    // collisierays tegen bebouwing waar hij nooit doorheen kijkt
    const noCollide = !!(world.cameraOverride && world.cameraOverride.cut && overrideBlend >= 1);
    const camTargets = noCollide ? _noTargets : nearbyCamTargets(player.x, player.y);
    function raycastFrom(ox, oy, oz, dx, dy, dz, dist) {
      if (noCollide) return null;
      camRayOrigin.set(ox, oy, oz);
      camRayDir.set(dx / dist, dy / dist, dz / dist);
      camRaycaster.set(camRayOrigin, camRayDir);
      camRaycaster.far = dist;
      camRaycaster.near = 0.05;
      return camNearestHit(camTargets);
    }
    function raycastBuildingDist(dx, dy, dz, dist) {
      return raycastFrom(eyeX, eyeY, eyeZ, dx, dy, dz, dist);
    }

    const dx = desiredX - eyeX, dy = desiredY - eyeY, dz = desiredZ - eyeZ;
    const fullDist = Math.hypot(dx, dy, dz) || 1;
    const hitDist = raycastBuildingDist(dx, dy, dz, fullDist);
    // Belemmerd zicht (smalle straten): meteen langs dezelfde straal naar binnen, langzaam weer
    // naar buiten, en iets omhoog als hij dichtbij staat (over-de-schouder).
    const propHit = noCollide ? null : propRayHit(world.map, eyeX, eyeY, eyeZ, dx, dy, dz, fullDist);
    const blockDist = propHit === null ? hitDist : hitDist === null ? propHit + CAM_CLEARANCE : Math.min(hitDist, propHit + CAM_CLEARANCE);
    const wantPull = blockDist === null ? 1 : Math.max(CAM_MIN_DIST, blockDist - CAM_CLEARANCE) / fullDist;
    if (camPullReset || wantPull < camPull) camPull = wantPull;
    else camPull += (wantPull - camPull) * (1 - Math.exp(-dt * CAM_PULL_OUT_RATE));
    camPullReset = false;
    const pull = Math.min(1, camPull);
    desiredX = eyeX + dx * pull;
    desiredY = eyeY + dy * pull + (1 - pull) * CAM_PULL_LIFT;
    desiredZ = eyeZ + dz * pull;

    // De rays hierboven toetsen alleen de lijn oog-camera; een muur naast de camera komt anders
    // binnen de near-plane en wordt opengeknipt. Duw hem per as weg van alles dichter dan CAM_CLEARANCE.
    const pushNeeded = !noCollide && (!camTargetsBounded || camPushRaysNeeded(camTargetBounds, camTargetBounds.length, desiredX, desiredZ, CAM_CLEARANCE + 1));
    if (!noCollide) camPushStats[pushNeeded ? 'cast' : 'skipped']++;
    if (pushNeeded) for (const [ax, ay, az] of CAM_PUSH_DIRS) {
      const hit = raycastFrom(desiredX, desiredY, desiredZ, ax, ay, az, CAM_CLEARANCE);
      if (hit === null) continue;
      const push = CAM_CLEARANCE - hit;
      desiredX -= ax * push;
      desiredY -= ay * push;
      desiredZ -= az * push;
    }
    if (world.map.elev && world.map.elev.has) {
      // never below the surface under the camera, never above a tunnel roof / deck over the player
      const gCam = world.map.groundHeightAt(desiredX, desiredZ, baseH + 1.5);
      desiredY = Math.max(desiredY, swimW > 0.001 ? -1e9 : Math.min(gCam, baseH + 3) + 0.6); // een zwemmer: de ondergrens volgt het water (swimFloorAt)
      const ceil = Math.min(world.map.ceilingAt(desiredX, desiredZ, baseH + 0.5), world.map.ceilingAt(player.x, player.y, baseH + 0.5));
      if (ceil < Infinity) desiredY = Math.min(desiredY, ceil - 0.45);
    } else desiredY = Math.max(desiredY, 0.6);
    if (swimW > 0.001) desiredY = Math.max(desiredY, swimFloorAt(world.map, desiredX, desiredZ, swimW, player.diveDepth || 0)); // boven het water, boven een kade op straathoogte
    // voertuigen zitten niet in de gebouwraycast: nooit in een auto of bus erachter, ga boven het dak
    for (const v of world.vehicles) {
      if (v === player.inVehicle || v.isBoat) continue;
      const dx = desiredX - v.x, dz = desiredZ - v.y;
      if (dx * dx + dz * dz > 100) continue;
      const c = Math.cos(v.angle), sn = Math.sin(v.angle);
      const lx = dx * c + dz * sn, lz = -dx * sn + dz * c;
      if (Math.abs(lx) < v.model.len / 2 + 0.6 && Math.abs(lz) < v.model.wid / 2 + 0.6) {
        if (Math.abs((v.z || 0) - baseH) < 2.5) desiredY = Math.max(desiredY, (v.z || 0) + (v.isBus ? 3.3 : v._mount === 'horse' ? 2.4 : v.isBike || v.isScooter ? 1.3 : 1.6) + 0.7);
      }
    }
    // #1517: de meubels van een binnenruimte zitten niet in de gebouwraycast van een smalle hal: nooit in of achter een meubel
    if (world.camInterior && world.camInterior.boxes && world.camInterior.boxes.length && !camVeh) {
      const q = guardInterior(world.camInterior, [eyeX, eyeY, eyeZ], [desiredX, desiredY, desiredZ]);
      desiredX = q[0]; desiredY = q[1]; desiredZ = q[2];
    }
    // spaces outside the building raycast adjust the camera themselves (home.js: the flat, the garage)
    if (world.camAdjust) {
      const r = world.camAdjust(desiredX, desiredY, desiredZ, eyeX, eyeY, eyeZ);
      if (r) { desiredX = r[0]; desiredY = r[1]; desiredZ = r[2]; }
    }
    // (#463) nooit in de eigen carrosserie: boven het dak langs in plaats van erin
    if (veh && veh.model && !veh.isBoat && !veh.isHeli) {
      const q = camClearOfVehicle(desiredX, desiredY, desiredZ, veh);
      desiredX = q[0]; desiredY = q[1]; desiredZ = q[2];
    }

    const teleported = lastPx !== null && Math.hypot(player.x - lastPx, player.y - lastPy) > 15;
    // (#463) harde snee als de camera niet meer op een volgplek staat: na de titel of een filmpje
    // hing hij op het laatste titelbeeld (tot 1,6 km verderop, 0,6 m boven de kale kaart) en gleed
    // vandaar door de bebouwing naar de speler; ver weg is een snee, dichtbij het gewone glijden
    const snap = teleported || !camBaseInit
      || cameraSnapNeeded(camBaseInit ? camBase : null, { x: desiredX, y: desiredY, z: desiredZ });
    if (snap) camPullReset = true;
    if (lookBackCut) camPullReset = true;
    const lerpT = chaseFollowLerp(dt, { cut: snap || lookBackCut, lookBack });
    // S9b: op een voertuig schuift de camera eerst mee met het oog (cammath.js anchorCarry); de lerp dempt daarna alleen de draai en de zoom
    const carry = camVeh && !snap && !perfOff('camvoertuig') ? anchorCarry(camAnchorPrev, eyeX, eyeY, eyeZ) : null;
    if (carry) { camBase.x += carry[0]; camBase.y += carry[1]; camBase.z += carry[2]; }
    camAnchorPrev = camVeh ? { x: eyeX, y: eyeY, z: eyeZ } : null;
    if (snap) { camBase.set(desiredX, desiredY, desiredZ); camBaseInit = true; }
    else {
      const st = followLerpStep(camBase, { x: desiredX, y: desiredY, z: desiredZ }, { x: eyeX, y: eyeY, z: eyeZ }, lerpT, dt, camVeh ? { maxSpeed: Infinity, minArm: 0 } : undefined); // #1553: begrensde stap, nooit door het hoofd (cammotion.js)
      camBase.set(st.x, st.y, st.z);
    }
    // (#463) de getekende stand is de geïnterpoleerde stand: bij snelheid loopt de camera achter
    // en snijdt hij de hoek af. Daarom dezelfde controles nog eens op de stand die echt getekend
    // wordt: de lijn naar de speler, de eigen carrosserie en de grond.
    if (!noCollide) {
      const bx = camBase.x - eyeX, by = camBase.y - eyeY, bz = camBase.z - eyeZ;
      const bl = Math.hypot(bx, by, bz) || 1;
      const blocked = raycastFrom(eyeX, eyeY, eyeZ, bx, by, bz, bl);
      if (blocked !== null) {
        const k = Math.max(CAM_MIN_DIST, blocked - CAM_CLEARANCE) / bl;
        camBase.set(eyeX + bx * k, eyeY + by * k, eyeZ + bz * k);
      }
    }
    // #1517: ook de getekende stand (na de lerp en de muurtrek) blijft uit de meubels van een binnenruimte, met de terugval dichtbij de speler
    if (world.camInterior && world.camInterior.boxes && world.camInterior.boxes.length && !camVeh && !noCollide) camBase.fromArray(guardInterior(world.camInterior, [eyeX, eyeY, eyeZ], [camBase.x, camBase.y, camBase.z]));
    // nooit in de eigen auto of bus, ook niet als een muur hem naar binnen trok
    if (veh && veh.model && !veh.isBoat && !veh.isHeli) {
      const q = camClearOfVehicle(camBase.x, camBase.y, camBase.z, veh);
      camBase.set(q[0], q[1], q[2]);
    }
    // en nooit onder het maaiveld, ook als de interpolatie door een helling zakte
    if (world.map.elev && world.map.elev.has) {
      const gBase = world.map.groundHeightAt(camBase.x, camBase.z, baseH + 1.5);
      camBase.y = Math.max(camBase.y, swimW > 0.001 ? -1e9 : Math.min(gBase, baseH + 3) + 0.6);
    } else camBase.y = Math.max(camBase.y, swimW > 0.001 ? -1e9 : 0.6);
    if (swimW > 0.001) camBase.y = Math.max(camBase.y, swimFloorAt(world.map, camBase.x, camBase.z, swimW, player.diveDepth || 0));
    // #1449: een camera die laag in een gevel zit terwijl de speler buiten staat (zonder interieur) schuift naar buiten
    if (!noCollide && !world.insideBuilding && !world.cameraOverride) {
      const q = pullOutOfFacade((x, y) => insideBuilding(world.map, x, y), camBase, { x: eyeX, y: eyeY, z: eyeZ }, baseH);
      if (q) camBase.set(q.x, q.y, q.z);
    }
    // S9b (beeld 02 van de voertuigenkaart: de volgcamera in een boomkruin): de kruinen tussen de GETEKENDE camera en het oog gaan weg,
    // niet die van de gewenste plek; bij snelheid loopt de getekende camera achter en zat hij in een kruin die de gewenste lijn niet raakte
    updateCamTreeHiding(world.map, eyeX, eyeY, eyeZ, camBase.x, camBase.y, camBase.z);
    lastPx = player.x; lastPy = player.y;
    cam.position.copy(camBase);
    const lookUp = Math.max(0, LOOK_UP_FROM_DEG * Math.PI / 180 - swimPitchFloor(followPitch, swimW)) * radius * LOOK_UP_LIFT;
    lookX = player.x + Math.cos(camAngle) * rig.ahead; lookY = (veh ? baseH + (eyeY - baseH) * 0.85 : baseH + 1.3 - SIT_CAM_DROP * sitCam - swimLookDrop(swimW)) + lookUp; lookZ = player.y + Math.sin(camAngle) * rig.ahead;
    followPose.position.x = camBase.x; followPose.position.y = camBase.z; followPose.position.z = camBase.y;
    followPose.lookAt.x = lookX; followPose.lookAt.y = lookZ; followPose.lookAt.z = lookY;
    followPose.at = performance.now();
  }
  // camera-shake (#196) en de aardbeving gelden in beide standen
  const imp = world.lastImpact;
  const shakeAge = imp ? world.time - imp.time : Infinity;
  if (shakeAge >= 0 && shakeAge < CAM_SHAKE_TIME) {
    // tuning (#196): een zachte stoel (v.tuning.comfort) dempt de schok
    const tv = player.inVehicle && player.inVehicle.tuning;
    const comfort = tv && tv.comfort > 0 ? tv.comfort : 1;
    const amp = shakeAmount(Math.min(1, imp.strength) * CAM_SHAKE_MAX * Math.exp(-shakeAge * 7), { reduceMotion: reducedMotion(), shake: getSettings().screenShake }) / comfort;
    const t = world.time * 47;
    cam.position.x += Math.sin(t) * amp;
    cam.position.y += Math.sin(t * 1.31 + 1.7) * amp * 0.6;
    cam.position.z += Math.cos(t * 0.87 + 0.4) * amp;
  }
  if (world.quake && world.quake.amp > 0.002) {
    const j = quakeJitter(world.time, shakeAmount(world.quake.amp, { reduceMotion: reducedMotion(), shake: getSettings().screenShake }));
    cam.position.x += j.x; cam.position.y += j.y; cam.position.z += j.z;
  }
  scopeBlend += ((world.scoped && !camVeh ? 1 : 0) - scopeBlend) * Math.min(1, dt * 14);
  if (scopeBlend < 0.01) scopeBlend = 0;
  if (scopeBlend > 0) {
    // oog net voor het gezicht, recht vooruit: de kogel van de scope begint hier (scopeaim.js)
    const yaw = world.camYaw ?? player.angle, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const eye = scopeEye(player, yaw, baseH);
    const ex = eye.x, ey = eye.z, ez = eye.y;
    cam.position.set(cam.position.x + (ex - cam.position.x) * scopeBlend, cam.position.y + (ey - cam.position.y) * scopeBlend, cam.position.z + (ez - cam.position.z) * scopeBlend);
    const k = scopeBlend;
    lookX += (ex + cy * 40 - lookX) * k; lookY += (ey - lookY) * k; lookZ += (ez + sy * 40 - lookZ) * k;
  }
  applyCameraOverride(dt, world, lookX, lookY, lookZ);
  updateCameraNear(dt, world, camVeh, firstPersonView);
  // S9: de lens in de metgezel (Delfzijl: in Tessa's hoofd): verberg haar zolang de camera in haar staat (cammath.js camInsideFigure)
  {
    const c = world.coop && world.coop.remote ? null : world.companion;
    if (c && companionMesh && companionMesh.visible && !c.inVehicle && camInsideFigure(cam.position.x, cam.position.y, cam.position.z, c.x, (c.gz || 0) + (c.z || 0), c.y)) companionMesh.visible = false;
  }

  probe.mark('3d:camera');
  updateSunAndSky(focus, dt, world);
  limitActorShadows(pedMeshes, focus.x, focus.y);
  limitActorShadows(vehicleMeshes, focus.x, focus.y);
  limitActorShadows(wildlifeMeshes, focus.x, focus.y);
  if (!NO_WHEEL_INSTANCES) {
    beginWheels(scene);
    wheelFrustum.setFromProjectionMatrix(wheelProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const mesh of vehicleMeshes.values()) addVehicleWheels(mesh, wheelFrustum);
    endWheels();
  }
  updateNightLights(world, vehicleMeshes, focus.x, focus.y, lightState.night || 0, wetness, dt);
  updateAmbience(dt, world, focus, lightState.night || 0);
  updateKunst(dt, world, focus);
  tickVehicleLooks(vehicleMeshes, focus.x, focus.y, lightState.night || 0, performance.now() / 1000); // underglow en lucht van gepimpte voertuigen (epic Autotuning #1155)
  setParkedGlowNight(lightState.night || 0);
  probe.mark('3d:lights');
  stepWarmup(world);
  prewarmLightVariants();
  probe.mark('3d:prewarm');

  // behind a menu the world stands still: the shadow map from the first
  // frame is reused
  // a busy CPU (cpuLevel 1+) renders the shadow map every other frame
  renderer.shadowMap.autoUpdate = !(menuCover && menuShadowDone) && !(shadowEveryFourth() ? (shadowFrame++ & 3) !== 0 : shadowPassSkipped(cpuLevel(), shadowFrame++, focusSpeed, !perfOff('schaduw') && shadowAreaCalm(world, focus.x, focus.y)));
  if (menuCover) menuShadowDone = true;
  if (sizeDirty) applyRenderSize();
  progSortOn = !perfOff('progsort');
  probe.mark('3d:render:pre');
  cullOffscreenActors(world, focusSpeed);
  updateLodObjects(cam); // centraal LOD-systeem (lodkit3d.js): losse modellen (treinen, boten) op afstand tot de camera
  skipHiddenMatrixWalk();
  probe.mark('3d:render:cull');
  // S9c: achter een dekkend laadscherm hoogstens om de COVERED_DRAW_MS een beeld (loadlogic.js coveredDrawDue); ?perfoff=laadbeeld tekent elke frame
  const drawNow = coveredDrawDue({ covered: !perfOff('laadbeeld') && loadScreenOpaque(), sinceDrawMs: performance.now() - lastDrawAt });
  // #render-stall: de stand vóór de hoofdpas (alleen als er getekend wordt), om na afloop te noteren wat er in dat beeld nieuw bij kwam
  const ri = renderer.info, rs = drawNow ? { t: performance.now(), g: ri.memory.geometries, x: ri.memory.textures, p: ri.programs ? ri.programs.length : 0, sh: renderer.shadowMap.autoUpdate } : null;
  if (drawNow) {
    lastDrawAt = rs.t;
    try { postfx.setBloom(bloomOn()); postfx.render(); } finally { restoreCulledActors(); }
    { const dr = performance.now() - rs.t; if (dr >= 120) hitchlog.note(`hoofdpas geo+${ri.memory.geometries - rs.g} tex+${ri.memory.textures - rs.x} prog+${(ri.programs ? ri.programs.length : 0) - rs.p} schaduw=${rs.sh ? 1 : 0} passen=${postfx.passMs.map((x) => Math.round(x)).join('/')} geoTot=${ri.memory.geometries} texTot=${ri.memory.textures} q=${compileQueue.size}`, dr); }
  } else { restoreCulledActors(); coveredSkips++; }
  probe.mark('3d:render:hoofdpas+post');
  compilePending();
  if (drawNow && afterFrameQ.length) { const q = afterFrameQ; afterFrameQ = []; for (const f of q) { try { f(); } catch (e) { /* no picture */ } } }
  if (drawNow) canvasFrames++;
  renderer.shadowMap.autoUpdate = true;
  probe.mark('3d:render');
  probe.identify(scene);
}

// three walks the matrices of hidden objects too: the pooled vehicles and
// people and far wildlife at the top of the scene (~1100 of ~5000 nodes with
// matrixAutoUpdate) cost ~0.6 us each every frame. A hidden group sits out of
// that walk and is back in it the frame it shows again (the owners set
// visible before this runs, just ahead of the render).
function skipHiddenMatrixWalk() {
  const kids = scene.children;
  updateStaticHold(kids);
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i];
    if (c.isLight || c.isCamera) continue;
    c.matrixWorldAutoUpdate = c.visible && !isStaticHeld(c);
    // 24-11: ook één laag dieper. Een zichtbare groep met verborgen kinderen (de rekwisieten van de trailer en de benchmark, de eierballen,
    // de flavour-props: ~700 van ~2600 knopen met matrixAutoUpdate in de census) liep elk frame mee. Alleen wat wij zelf uitzetten zetten we
    // weer aan, zodat een bewust vastgezette knoop (freezeStatic, de terreintegels) vast blijft.
    if (!c.visible || perfOff('verborgenkinderen')) continue;
    const ks = c.children;
    for (let j = 0; j < ks.length; j++) {
      const k = ks[j];
      if (!k.visible) { if (k.matrixWorldAutoUpdate) { k.matrixWorldAutoUpdate = false; k._hidWalk = true; } } else if (k._hidWalk) { k.matrixWorldAutoUpdate = true; k._hidWalk = false; }
    }
  }
  // the terrain's ~500 tile meshes are final (freezeStatic): no walk through them either
  if (terrainMesh && !perfOff('terreinvast')) terrainMesh.matrixWorldAutoUpdate = false;
}

// Starts compiling (in the background, KHR_parallel_shader_compile) the
// programs of an object that will enter the scene soon, e.g. a prefetched
// building, so its first frame doesn't link them synchronously.
// perf-r3 (24-11): nieuwe shadercompiles gedoseerd. Een burst van tientallen nieuwe programma's in één beeld (de start van de benchmark:
// 100 tot 150 in een paar seconden) liet het GPU-proces seconden vastlopen (rAF-gat tot 2,6 s zonder JavaScript). Een voorbereidende
// compile (precompile) mag per beeld hoogstens COMPILES_PER_FRAME nieuwe programma's laten ontstaan (ook die van de draws tellen mee);
// de rest wacht in compileQueue en komt de volgende beelden aan de beurt, het dichtst bij de camera eerst. Wie op de link wacht
// (meshProgramsReady, de batchwacht) ziet dan nog geen programma en wacht gewoon langer. ?perfoff=compiledosis is het oude gedrag.
const COMPILES_PER_FRAME = 6;
const loadScreenUp = () => typeof document !== 'undefined' && !!document.getElementById('load-screen');
// S9c: het laadscherm staat er en dekt het beeld helemaal (nog niet aan het uitfaden: loadscreen.css .out)
function loadScreenOpaque() {
  if (typeof document === 'undefined') return false;
  const el = document.getElementById('load-screen');
  return !!el && !el.classList.contains('out') && (el.classList.contains('on') || el.classList.contains('instant'));
}
let lastDrawAt = -Infinity, coveredSkips = 0;
export const coveredDrawStats = () => ({ skips: coveredSkips });
let programsThisFrame = 0;
const compileQueue = new Set();
const _cqPos = new THREE.Vector3();
function compileDosed(obj) {
  if (perfOff('compiledosis') || programsThisFrame < COMPILES_PER_FRAME || loadScreenUp()) { precompileNow(obj); return; } // achter het laadscherm niet doseren: de boot wacht erop
  compileQueue.add(obj);
}
// aan het begin van elk beeld: de teller terug en een deel van de wachtrij, het dichtst bij de camera eerst
function drainCompileQueue() {
  programsThisFrame = 0; programWatch.frame(); // #1046: de eerste beelden na de start tellen
  if (!compileQueue.size) return;
  const list = [];
  for (const o of compileQueue) { o.getWorldPosition(_cqPos); list.push([o, _cqPos.distanceToSquared(cam.position)]); }
  list.sort((a, b) => a[1] - b[1]);
  for (const [o] of list) {
    if (programsThisFrame >= COMPILES_PER_FRAME) break;
    compileQueue.delete(o);
    precompileNow(o);
  }
}
export const compileQueueSize = () => compileQueue.size;

// #1354: texturen vooraf naar de GPU (texturewarm.js). Een gebouw of batch telt pas als klaar voor de speler als zijn texturen geüpload zijn
// (three.js uploadt anders bij de eerste draw: een haperende frame precies als het ding in beeld komt). ?perfoff=texwarm is het oude gedrag.
const texWarm = createTextureWarm({ props: (t) => renderer.properties.get(t), upload: (t) => renderer.initTexture(t), now: () => performance.now() });
function meshTexturesReady(obj) { return perfOff('texwarm') || !renderer || texWarm.ready(obj); }
// elk beeld een paar uploads binnen een klein budget van de gebouwklasse (er is altijd minstens één per beeld, anders komt een trage texture nooit aan de beurt)
function stepTextureWarm() {
  if (perfOff('texwarm') || !renderer || !texWarm.pending()) return;
  const t0 = performance.now();
  texWarm.step(Math.max(0.6, plan.grant('building', 1.2)));
  plan.spend('building', performance.now() - t0);
}

// #1354: wat staat er per niveau van "tegel klaar" (tileready.js) nog open rond het streamfocus (de speler, of bij een cutscene het kijkpunt van
// de camera)? Het laadscherm, de wachtpoort van een sprong, de benchmark en de cutscenepoort wachten hierop; de probe leest het ook.
const READY_TILE_R = 400, READY_POP_R = 70;
let lastPedRange = 0;
// opts.programMaxAgeMs (F4b): de cutscenepoort telt een programma dat langer niet klaar meldt niet meer mee (programwarm.js programsPending)
export function readyCounts(world, opts = null) {
  const m = world && world.map, pl = hoofdspeler(world), f = (world && world.streamFocus) || pl;
  const hasFocus = !!f && Number.isFinite(f.x) && Number.isFinite(f.y);   // early in the boot (or in a probe) there may be no player and no stream focus yet: nothing near it to wait for
  const fx = hasFocus ? f.x : 0, fy = hasFocus ? f.y : 0;
  return collectReady({
    tilesMissing: () => (hasFocus && m && m.store && m.store.keysAround ? m.store.missing(m.store.keysAround(fx, fy, READY_TILE_R)).length : 0),
    tileQueue: () => (hasFocus && m && m.tileQueue && m.tileQueue.items ? queueNear(m.tileQueue.items, { x: fx, y: fy }, READY_TILE_R) : 0),
    buildings: () => streamStat.b, roads: () => streamStat.r, prewarm: prewarmPending, countryside: countrysideQueued,
    programs: () => programsPending(renderer, opts && opts.programMaxAgeMs > 0 ? opts.programMaxAgeMs : Infinity), compileQueue: () => compileQueue.size, linkPending: () => linkPending.size, textures: () => texWarm.pending(),
    far: () => (farLod && farLod.stats ? farLod.stats.queued : 0),
    rigsWaiting: () => (modularWaiting() ? 1 : 0),
    peopleMissing: () => { let n = 0; if (hasFocus && lastPedRange > 0) for (const p of world.pedestrians || []) if (!pedMeshes.has(p) && !_pedFar.has(p) && Math.hypot(p.x - fx, p.y - fy) < Math.min(lastPedRange, READY_POP_R)) n++; return n; },
    vehiclesMissing: () => { let n = 0; if (hasFocus) for (const v of world.vehicles || []) if (!vehicleMeshes.has(v.id) && Math.hypot(v.x - fx, v.y - fy) < Math.min(DRAW_DIST, READY_POP_R * 1.7)) n++; return n; },
    parkedPending,
    // S9: de grond, de wegen en de gebouwen binnen NEAR_R (de laadpoort laat de speler pas los als die staan)
    groundNear: () => (hasFocus && m && m.store && m.store.keysAround ? m.store.missing(m.store.keysAround(fx, fy, NEAR_R)).length : 0)
      + (hasFocus && m && m.tileQueue && m.tileQueue.items ? queueNear(m.tileQueue.items, { x: fx, y: fy }, NEAR_R) : 0),
    buildingsNear: () => streamStat.bNear, roadsNear: () => streamStat.rNear,
  });
}
// F4g (#1460): ook de andere lichtstand, via de opwarm (gedoseerd): de nachtrig gaat ook overdag aan (zwaailichten, een set die hem leent), en een
// nieuw gebouw of een voorbereide set linkte dan bij zijn eerste beeld (de rondrit: de kamer van M18.intro, een gebouw in de stad). ?perfoff=beidelicht
function precompile(obj) { compileDosed(obj); if (!perfOff('beidelicht')) scanForPrewarm(obj, !isLightRigOn()); }
function precompileNow(obj) {
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(postfx.sceneTarget);
  programWatch.begin(); // #1008: programma's die hier ontstaan zijn bewust voorbereid; de rest ontstaat bij het tekenen
  try {
    // de lichten van een set die de nachtrig leent zijn bij het tekenen verborgen: ook bij het compileren, anders klopt het lichtaantal niet
    withBorrowedSetLightsHidden(obj, nightPoolSize() > 0, () => renderer.compile(obj, cam, perfOff('compileklein') ? scene : compileTarget(obj, scene, compileScene(obj))));
  } finally { programWatch.end(); renderer.setRenderTarget(prev); }
}

// renderer.compile walks the whole target scene (all ~9000 nodes) to find the lights, once per call: for every
// building built that was 0.3 to 1 ms and ~6% of the main thread while flying. The programs only depend on the
// lights, the fog and the environment, so it gets a scene that holds just those (the lights are looked up again
// every 1.5 s; the light rig's on/off is the lights' own visible flag, which compile reads).
let compileSceneObj = null, compileLightsAt = -1e9, compileLightsAll = [];
function isUnder(o, root) { for (let p = o; p; p = p.parent) if (p === root) return true; return false; }
function compileScene(exclude = null) {
  const now = performance.now();
  if (!compileSceneObj) { compileSceneObj = new THREE.Scene(); compileSceneObj.matrixAutoUpdate = false; compileSceneObj.children = []; }
  if (now - compileLightsAt > 1500) {
    compileLightsAt = now;
    const lights = [];
    scene.traverse((o) => { if (o.isLight) lights.push(o); });
    compileLightsAll = lights;
  }
  // renderer.compile telt de lichten van het doel EN van het object: een licht in `exclude` hoort daarom niet ook in de lichtscene (dubbel geteld)
  compileSceneObj.children = exclude ? compileLightsAll.filter((l) => !isUnder(l, exclude)) : compileLightsAll;
  compileSceneObj.fog = scene.fog;
  compileSceneObj.environment = scene.environment;
  return compileSceneObj;
}

// Load-time warm-up for objects that are not in the scene yet (actors and
// effects that only spawn later): their programs are compiled for both rig
// variants in the background, then drawn once like the stand-ins above.
export function prewarmObjects(roots) {
  if (!renderer) return;
  for (const r of roots) {
    r.updateMatrixWorld(true);
    scanForPrewarm(r, !isLightRigOn(), true);
    warmupBuilt.push(r);
  }
}

// One sample of everything that spawns later, built one per frame from the
// title screen on and handed to prewarmObjects; disposed once warmed.
let warmupQueue = null;
const warmupBuilt = [];
// De warm-up-palette (elk voertuig-, ped- en effecttype) wordt tijdens het
// laadscherm gebouwd. Teken hem daar ook één keer, zodat de eerste auto, voet-
// ganger of explosie na de film niet op een eerste draw hoeft te wachten.
let samplesHeld = false;
let samplesGroup = null;
export function takeWarmupSamples() {
  if (!warmupQueue) return null;
  while (warmupQueue.length) {
    let o = null;
    try { o = warmupQueue.shift()(); } catch (e) { console.warn('warm-up', e); }
    if (o) prewarmObjects([o]);
  }
  samplesHeld = true;
  const group = new THREE.Group();
  for (const o of warmupBuilt) group.add(o);
  // De groep is vanaf hier de eigenaar: stepWarmup mag de kinderen niet meer
  // los opruimen terwijl de groep nog bestaat.
  warmupBuilt.length = 0;
  samplesGroup = group;
  return group;
}
export function releaseWarmupSamples() {
  samplesHeld = false;
  if (samplesGroup) {
    try { samplesGroup.removeFromParent(); } catch (e) { /* niet erg */ }
    try { disposeObject(samplesGroup); } catch (e) { /* niet erg */ }
    samplesGroup.clear();
    samplesGroup = null;
  }
  for (const o of warmupBuilt) { try { disposeObject(o); } catch (e) { /* niet erg */ } }
  warmupBuilt.length = 0;
}
// Extra warm-ups van andere modules (main.js vraagt intromontage om de vaste
// assets van de openingsfilm): zelfde pad, dus beide lichtstanden en opruimen.
const extraWarmups = [];
export function queueWarmupObject(build) { extraWarmups.push(build); }
export function prewarmBusy() { return !!(extraWarmups.length || (warmupQueue && warmupQueue.length) || warmupBuilt.length || prewarmQueued()); }
let warmupId = -1e6;
function queueWarmup(world) {
  const map = world.map;
  const roads = gridItems(map.roadGrid);
  const road = roads.find((r) => r.cat === 'normal' && !r.z && r.pts.length >= 2) || roads[0];
  const veh = (o = {}) => () => {
    const v = spawnVehicleOnRoad(map, road, !!o.police, Math.random, !!o.bike, !!o.bus, null, !!o.scooter);
    v.id = warmupId--;
    if (o.model) v.model = o.model;
    if (o.wreck) v.wrecked = true;
    return buildVehicleActor(v);
  };
  // every traffic model once, so their cached geometry exists before they spawn
  const models = TRAFFIC_MODELS().map((model) => veh({ model, bus: model.name === 'bus', scooter: model.name === 'scooter', bike: model.name !== 'bus' && model.name !== 'scooter' && model.len < 2.5 }));
  const boat = (police) => () => {
    const poly = gridItems(map.waterGrid).find((w) => w.bounds && w.bounds[2] - w.bounds[0] > 40);
    const v = poly && (police ? spawnPoliceBoatOnWater(map, poly, Math.random, { plek: false }) : spawnBoatOnWater(map, poly, Math.random, { plek: false }));
    if (!v) return null;
    v.id = warmupId--;
    return buildVehicleActor(v);
  };
  const ped = () => {
    const m = buildPersonActor(0x7a8f5a, 0xd9aa82, { seed: 77, role: 'voetganger' });
    applyPedFade(m, 0.5);
    return m;
  };
  const critter = (kind, extra = {}) => () => buildWildlifeActor({ kind, x: 0, y: 0, angle: 0, bobSeed: 0.3, ...extra });
  warmupQueue = [
    ...models, veh({ police: true }), veh({ bus: true }), veh({ bike: true }), veh({ scooter: true }),
    veh({ wreck: true }), veh({ police: true, wreck: true }), boat(false), boat(true),
    ped, () => buildPersonActor(0x1f3f8f, 0xd9aa82, { seed: 5 }),
    critter('seagull'), critter('duck', { variant: 'drake' }), critter('pigeon'), critter('cat'), critter('dog'), critter('cow'), critter('sheep'),
    buildVehicleImpactSparkMesh3D, buildVehicleFireMesh3D, buildVehicleExplosionMesh3D, buildSplashMesh3D, buildKissHeartMesh,
    buildPoliceHeliMesh3D, buildMissionMarker3D, buildWaypointDotMesh3D, buildBalloonWarmup,
    buildWakeWarmup, buildBreakablesWarmup, // F4c: boeggolf en vonken linkten anders pas bij hun eerste beeld (in een cutscene)
    ...Object.keys(TRAIN_TYPES).map((k) => () => buildTrainWarmup(k)), // F4g: de wagens met hun LOD-niveaus
  ];
}

function stepWarmup(world) {
  if (!warmupQueue) queueWarmup(world);
  if (extraWarmups.length) {
    let obj = null;
    try { obj = extraWarmups.shift()(); } catch (e) { console.warn('warm-up', e); }
    if (obj) prewarmObjects([obj]);
  } else if (warmupQueue.length) {
    let obj = null;
    try { obj = warmupQueue.shift()(); } catch (e) { console.warn('warm-up', e); }
    if (obj) prewarmObjects([obj]);
  } else if (warmupBuilt.length && !prewarmQueued() && !samplesHeld) {
    for (const o of warmupBuilt) disposeObject(o);
    warmupBuilt.length = 0;
  }
}

// world.cameraOverride = { position: {x, y, z}, lookAt: {x, y, z}, fov? } in
// world coordinates (x/y on the map, z = height in metres). The camera eases
// in from the follow cam, tracks the override smoothly, and eases back out
// once it is cleared.
const CAM_OVERRIDE_BLEND_S = 0.9;
// a cinematic that starts farther than this from the game camera opens with a hard cut instead of flying in (23-11)
const CINE_ENTRY_SNAP_GAP = 10;
// The follow camera's own pose in map coordinates, kept up to date under a
// cutscene (collision included unless the override is a hard cut), so a
// scene can end exactly where play resumes.
const followPose = { position: { x: 0, y: 0, z: 0 }, lookAt: { x: 0, y: 0, z: 0 }, at: 0 };
export function getFollowPose() {
  return followPose.at && performance.now() - followPose.at < 500 ? followPose : null;
}
let overrideBlend = 0;
let overrideActive = false;
const overridePos = new THREE.Vector3();
const overrideLook = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _camTmp = new THREE.Vector3();

// Cutscene cameras are scripted paths that can swing through buildings.
// The camera itself must never be inside one: over a footprint it is lifted
// clear of the roof (quickly up, slowly back down, so no popping), and walls
// right next to it push it off so the near plane can't cut them open. The
// line of sight is left alone on purpose - landmark shots look *at* the
// building, and flyovers look down past rooftops.
let guardLift = 0;
const _guardSeen = new Set();
const _guardTargets = [];
function guardTargets() {
  _guardSeen.clear();
  _guardTargets.length = 0;
  for (const m of nearbyCamTargets(cam.position.x, cam.position.z)) {
    if (_guardSeen.has(m)) continue;
    _guardSeen.add(m);
    _guardTargets.push(m);
  }
  return _guardTargets;
}
function guardRay(ox, oy, oz, dx, dy, dz, far, targets) {
  camRayOrigin.set(ox, oy, oz);
  camRayDir.set(dx, dy, dz).normalize();
  camRaycaster.set(camRayOrigin, camRayDir);
  camRaycaster.near = 0.05;
  camRaycaster.far = far;
  // dezelfde afstand als camRaycaster.intersectObjects(targets, true)[0], maar alleen de driehoeken waar de straal door een chunk-box gaat (camNearestHit)
  return camNearestHit(targets);
}
const _guardLast = new THREE.Vector3(1e9, 0, 0);
function guardCinematicCamera(dt, world) {
  // F4n (#1460): binnen in de trein geen lift en geen duw (treininterieur.js binnenTreinOog); alleen de bodem blijft
  if (binnenTreinOog(world)) { guardLift = 0; _guardLast.copy(cam.position); if (cam.position.y < 0.4) cam.position.y = 0.4; return; }
  // a shot landing on the follow camera (override.follow) goes where play is, lift or not
  const landing = !!(world && world.cameraOverride && (world.cameraOverride.follow || world.cameraOverride.interior)); // interior: de camera staat in de hal van een echt pand (realsets.js): niet over het dak tillen
  const need = world && world.map && !landing ? Math.max(0, roofTopNear(world.map, cam.position.x, cam.position.z, hiddenBuildings, LEVEL_HEIGHT) - cam.position.y) : 0;
  // a cut to another place starts from its own need, not the old shot's lift
  if (_guardLast.distanceToSquared(cam.position) > 144) guardLift = need;
  _guardLast.copy(cam.position);
  guardLift += (need - guardLift) * Math.min(1, dt * (need > guardLift ? 10 : 1.5));
  if (guardLift > 0.01) cam.position.y += guardLift;
  const targets = guardTargets();
  // de duwstralen (CAM_CLEARANCE lang) raken niets als de camera buiten elke gebouwvoetafdruk plus marge hangt (vlucht, boot): dan geen enkele straal (zoals updateCamera)
  if (targets.length && (!camTargetsBounded || camPushRaysNeeded(camTargetBounds, camTargetBounds.length, cam.position.x, cam.position.z, CAM_CLEARANCE + 1))) {
    for (const [ax, ay, az] of CAM_PUSH_DIRS) {
      const h = guardRay(cam.position.x, cam.position.y, cam.position.z, ax, ay, az, CAM_CLEARANCE, targets);
      if (h === null) continue;
      const push = CAM_CLEARANCE - h;
      cam.position.x -= ax * push;
      cam.position.y -= ay * push;
      cam.position.z -= az * push;
    }
  }
  if (cam.position.y < 0.4) cam.position.y = 0.4;
}

// (#917) near groeit mee met de vrije ruimte onder de camera (cameranear.js): in de lucht minder dieptezwermen op afstand,
// op de grond, in de eerste persoon, in een auto of in een cutscene blijft hij 0,5 m. ?near=<m> zet hem vast (test).
let camNear = NEAR_MIN;
let camClearance = 0;
let camClearanceAt = 0;
function updateCameraNear(dt, world, camVeh, firstPersonView) {
  const forced = parseNearFlag(FLAGS.near);
  let clearance = camClearance;
  if (forced == null && cam.position.y > 10 && world.map && world.map.groundHeightAt) {
    // de grond onder de camera (een brug of het reliëf telt mee) en wat de speler zelf draagt; elke 6e beeld
    if (++camClearanceAt % 6 === 1) {
      const pl = hoofdspeler(world);
      const support = camVeh || !pl ? 0 : (pl.gz || 0) + Math.max(0, pl.z || 0);
      camClearance = cam.position.y - Math.max(world.map.groundHeightAt(cam.position.x, cam.position.z, cam.position.y), support);
    }
    clearance = camClearance;
  } else if (forced == null) camClearance = clearance = 0;
  const target = cameraNearTarget({
    clearance, forced, firstPerson: firstPersonView, override: !!world.cameraOverride || overrideBlend > 0, indoors: false,
    inVehicle: !!camVeh, flying: !!(camVeh && camVeh.isHeli),
  });
  const next = forced != null ? forced : stepNear(camNear, target, dt);
  if (Math.abs(next - cam.near) > 1e-4) { camNear = next; cam.near = next; cam.updateProjectionMatrix(); } else camNear = cam.near;
}

function applyCameraOverride(dt, world, lx, ly, lz) {
  // binnen in de trein (traindrive.js, #442): de ogen van de machinist of van wie rondloopt, een harde cut
  const o = world.cameraOverride || (world.trainCam && world.trainCam.eye) || null;
  const valid = !!(o && o.position && o.lookAt) && camPoseOk(o); // P28 (B3): een niet-eindige stand geeft een leeg beeld: dan geldt de volgcamera
  _camLook.set(lx, ly, lz);
  if (valid) {
    // 23-11: begint een scène ver van de spelcamera (de volgcamera van de rondvaartboot hangt 16 m hoog), dan is het eerste beeld
    // een harde snee: zacht invliegen duurde zes seconden waarin de speler niet zag wie er praatte. Dichtbij blijft het zachte invliegen.
    // Ook als het vorige filmpje nog aan het uitblenden is (overrideBlend < 1: skip of einde, en meteen de volgende scène).
    let entrySnap = false;
    if (!overrideActive || overrideBlend < 1) {
      if (!overrideActive) { overridePos.copy(cam.position); overrideLook.copy(_camLook); }
      overrideActive = true;
      entrySnap = cameraSnapNeeded(cam.position, _camTmp.set(o.position.x, o.position.z ?? 10, o.position.y), CINE_ENTRY_SNAP_GAP);
    }
    if (entrySnap) guardLift = 0; // de lift van de vorige plek (guardCinematicCamera) geldt niet voor de nieuwe
    const snap = o.cut || entrySnap;
    const k = snap ? 1 : Math.min(1, dt * 3);
    overridePos.lerp(_camTmp.set(o.position.x, o.position.z ?? 10, o.position.y), k);
    overrideLook.lerp(_camTmp.set(o.lookAt.x, o.lookAt.z ?? 1.3, o.lookAt.y), k);
    overrideBlend = snap ? 1 : Math.min(1, overrideBlend + dt / CAM_OVERRIDE_BLEND_S);
  } else {
    // (#463) Een override die ver van de speler stond - het titelbeeld is een
    // straatbeeld 1,6 km verderop, 0,6 m boven de kale kaart - laat de camera
    // niet in 0,9 s terugvliegen: op die weg komt hij over de lege kaart
    // ("onder het maaiveld") en dwars door de bebouwing ("in de gevel"). Ver
    // weg is een harde snee, dichtbij het vertrouwde zachte teruglopen.
    if (overrideBlend > 0 && cameraSnapNeeded(overridePos, cam.position)) overrideBlend = 0;
    overrideBlend = Math.max(0, overrideBlend - dt / CAM_OVERRIDE_BLEND_S);
    if (overrideBlend === 0) overrideActive = false;
  }
  const t = overrideBlend * overrideBlend * (3 - 2 * overrideBlend);
  if (t > 0) {
    cam.position.lerp(overridePos, t);
    _camLook.lerp(overrideLook, t);
    guardCinematicCamera(dt, world);
    // #955: een filmcamera die in een boomkroon staat (M02.intro: stam en takken vulden het
    // beeld) laat die kroon net als de volgcam weg: de kijker ziet de scène, geen bladeren.
    // De camera zelf stapt er al uit (cutscript.js clearOfTrees); dit dekt de kroon die
    // precies op de lens hangt.
    if (world && world.map) updateCamTreeHiding(world.map, _camLook.x, _camLook.y, _camLook.z, cam.position.x, cam.position.y, cam.position.z, true);
  } else guardLift = 0;
  cam.lookAt(_camLook);
  if (t <= 0.5) applyDrunkCamera(cam);
  if (fovPunch) { cam.fov -= fovPunch; fovPunch = 0; }
  const feelOpts = effectsFor({ reduceMotion: reducedMotion() || getSettings().speedFeel === false, sway: getSettings().cameraDeinen !== false });
  const targetFov = valid && o.fov ? o.fov : (baseFov + stepCamFeel(camLean, cam, world && hoofdspeler(world) && hoofdspeler(world).inVehicle, valid, dt, feelOpts)) * (1 - 0.72 * scopeBlend);
  setSpeedStreak(valid ? 0 : streakAmount(camLean.speedFov + camLean.fov, feelOpts)); // landfeel.js: radial smear at the edge when fast
  if (cam.fov !== targetFov) {
    cam.fov = Math.abs(targetFov - cam.fov) < 0.05 || (valid && o.cut) || scopeBlend > 0 ? targetFov : cam.fov + (targetFov - cam.fov) * Math.min(1, dt * 3);
    cam.updateProjectionMatrix();
  }
  applyRecoil(dt, world, t > 0.5);
}

// Gun recoil (world.camKick from combat.js): the view snaps up and a little
// sideways, the FOV punches out, and both settle within ~0.3 s.
let fovPunch = 0;
const camLean = makeLean();
function applyRecoil(dt, world, cinematic) {
  const k = world.camKick;
  if (!k || (k.pitch < 1e-4 && Math.abs(k.yaw) < 1e-4 && k.fov < 0.01)) return;
  if (!cinematic) {
    cam.rotateX(k.pitch);
    cam.rotateY(k.yaw);
    fovPunch = k.fov;
    cam.fov += fovPunch;
    cam.updateProjectionMatrix();
  }
  const d = Math.exp(-dt * 11);
  k.pitch *= d;
  k.yaw *= d;
  k.fov *= Math.exp(-dt * 13);
}

// --- time of day ---------------------------------------------------------

const lightState = {};
const lightBase = {
  fog: new THREE.Color(SKY_HORIZON), fogNear: DRAW_DIST * 0.45, fogFar: DRAW_DIST * 1.05,
  zenith: new THREE.Color(), horizon: new THREE.Color(), sunStrength: 1, glow: 0, daylight: 1,
};
const MOON_COLOR = new THREE.Color(0xdfe6f5);
const BED_COLOR = new THREE.Color(0x1e2a2c);
let wetness = 0;
let shadowBaseRadius = 1.5; // de straal van het schaduwniveau; applyTimeOfDay maakt hem zachter bij een lage zon
let lastLight = null; // the clock's lighting of the last frame, read by the cloud layer
let envTimer = 0;
const _envGround = new THREE.Color();
const _envSun = new THREE.Color();

function applyTimeOfDay(dt, world) {
  const L = computeLighting(typeof world.clock === 'number' ? world.clock : 12, lightState);
  lastLight = L;
  sun.shadow.radius = shadowBaseRadius * shadowSoftness(L.elevation);
  applyWorldGrade(L, postfx ? postfx.level : 'laag', world.weather);
  // a cutscene's own grade on top of the clock's (intromontage.js: the dawn shot)
  if (world.lightMood) world.lightMood(L);
  updateAtmosphere(L, world.weather, postfx ? postfx.level : 'laag');
  updateCloudShadow(L, world.weather, skyUniforms, postfx ? postfx.level : 'laag');
  stepTreeWind(world);
  const storm = world.weather ? Math.min(1, Math.max(0, world.weather.intensity)) : 0;
  // stars and moon vanish behind cloud and mist too, not only in rain (weer/nacht-controle: a starry sky above 'bewolkt' and 'mist')
  const cover = world.weather ? Math.min(1, Math.max(storm, (world.weather.overcast || 0) * 1.5, world.weather.mist || 0)) : 0;

  sunDir.copy(L.lightDir);
  sun.color.copy(L.sun);
  sun.userData._weatherBaseIntensity = L.sunI;
  hemi.color.copy(L.hemiSky);
  hemi.groundColor.copy(L.hemiGnd);
  hemi.userData._weatherBaseIntensity = L.hemiI;

  const u = skyUniforms;
  if (L.isMoon) {
    u.uSunDir.value.copy(L.moonDir);
    u.uSunColor.value.copy(MOON_COLOR);
    lightBase.sunStrength = 0.5 * L.night;
  } else {
    u.uSunDir.value.copy(L.sunDir);
    u.uSunColor.value.copy(L.sun);
    lightBase.sunStrength = 1 - L.night;
  }
  u.uMoonDir.value.copy(L.moonDir);
  u.uMoonPhase.value = moonPhase(world.calendar ? world.calendar.day : 1);
  u.uMoonStrength.value = Math.min(1, L.night * 1.4) * (1 - cover * 0.85);
  u.uGlowColor.value.copy(L.glow);
  u.uGlowDir.value.copy(L.sunDir);
  lightBase.glow = L.glowI;
  lightBase.zenith.copy(L.zenith);
  lightBase.horizon.copy(L.horizon);
  lightBase.fog.copy(L.fog);
  lightBase.daylight = L.daylight;

  renderer.toneMappingExposure = L.exp;
  setStarOpacity(skyDome, L.night * (1 - cover));
  setNightFactor(1.5 * L.night, litFraction('wonen', L.hour), litFraction('winkel', L.hour), litFraction('kantoor', L.hour));
  // the leaves' emissive fill fades with the same night as the windows (#463)
  TREE_FAR_MAT.emissiveIntensity = TREE_FAR_MATS[0].emissiveIntensity = TREE_FAR_MATS[1].emissiveIntensity = TREE_CANOPY_MAT.emissiveIntensity = foliageGlow(L.night);
  if (treeImpostors) treeImpostors.material.emissiveIntensity = TREE_CANOPY_MAT.emissiveIntensity; // de billboards van de verre bossen gloeien mee
  farLod.setNight(1.5 * L.night, litFraction('wonen', L.hour));
  setCountryNight(1.5 * L.night, litFraction('wonen', L.hour));
  scene.fog.near = lightBase.fogNear;
  scene.fog.far = lightBase.fogFar;
  setTrafficLightGlow(1 + 3 * L.night);
  bedMaterial.color.copy(BED_COLOR).multiplyScalar(0.3 + 0.7 * L.daylight);

  // Streets get wet quickly in rain and dry off slowly afterwards.
  wetness += (storm - wetness) * Math.min(1, dt / (storm > wetness ? 6 : 40));
  WET_UNIFORMS.uWet.value = wetness;
  const envBoost = 1 + wetness * 3;
  for (const m of PAVED_MATS) m.envMapIntensity = envBoost;
  const terrainMat = terrainMaterialOf();
  if (terrainMat) terrainMat.envMapIntensity = envBoost;
  WET_UNIFORMS.uRainTime.value = world.time;
  WET_UNIFORMS.uPuddle.value = qualityLook(getSettings().quality).puddles;

  postfx.apply(L, storm);
}

// Re-bake the IBL from the (weather-adjusted) sky about once a second.
function updateEnvironment(dt) {
  envTimer -= dt;
  if (envTimer > 0 || (scene.userData.lightningFlash || 0) > 0) return;
  envTimer = 1;
  const u = skyUniforms;
  _envGround.copy(hemi.groundColor).multiplyScalar(0.35 + 0.65 * lightBase.daylight);
  _envSun.copy(sun.color).multiplyScalar(Math.min(1, sun.intensity / 3));
  scene.environment = envUpdater.update(u.uZenith.value, u.uHorizon.value, _envGround, sunDir, _envSun, 0.45);
}

// Shadow frustum centred a little ahead of the camera, snapped to whole
// shadow-map texels in light space so edges don't crawl as the player moves.
function updateSunAndSky(player, dt, world) {
  // how fast the focus moves: a fast one must not skip shadow passes
  // (focusSpeed comes from streambudget.js at the top of update3D, #247)
  _lightRight.crossVectors(_yAxis, sunDir);
  if (_lightRight.lengthSq() < 1e-8) _lightRight.set(1, 0, 0);
  _lightRight.normalize();
  _lightUp.crossVectors(sunDir, _lightRight).normalize();
  const fx = player.x - cam.position.x, fz = player.y - cam.position.z;
  const fl = Math.hypot(fx, fz) || 1;
  _shadowCenter.set(player.x + (fx / fl) * shadowHalf * 0.4, 0, player.y + (fz / fl) * shadowHalf * 0.4);
  const texel = (shadowHalf * 2) / sun.shadow.mapSize.x;
  const sc = snapShadowCenter(_shadowCenter, _lightRight, _lightUp, sunDir, texel);
  _shadowCenter.set(sc.x, sc.y, sc.z);
  sun.target.position.copy(_shadowCenter);
  sun.position.copy(_shadowCenter).addScaledVector(sunDir, SUN_DIST);
  skyDome.position.copy(cam.position);
  if (lastLight) updateCloudLayer(cloudLayer, cam.position, cam.far, world.weather, lastLight.daylight, lastLight.night, dt, sunGlow(lastLight.elevation, world.weather ? Math.max(world.weather.overcast || 0, world.weather.intensity || 0) : 0), skyUniforms);
}

function buildWildlifeActor(a) {
  const mesh = buildWildlifeMesh3D(a);
  const blob = wildlifeShadowSize(a.kind);
  if (blob) addBlobShadow(mesh, blob[0], blob[1], 0.05);
  return mesh;
}

function syncBoatWakes(world) {
  syncBoatWakes3D(scene, world, (v) => vehicleMeshes.has(v.id), world.dayNight?.night ?? 0);
}

function colorFromHex(hex) {
  return parseInt(hex.replace('#', ''), 16);
}

function normalizeAngleDelta(a) {
  a = a % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// De route-ribbon en de wegwijzer-beacon wonen in scene3d/routeribbon3d.js (#502);
// setRouteLinks blijft hier nog een export, zodat main.js niets hoeft te wijzigen.
export { setRouteLinks } from './scene3d/routeribbon3d.js';
