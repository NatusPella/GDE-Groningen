import { holdStartLock } from './startlock.js';
import { devWarn } from './devwarn.js';
import { SMS_SAY } from './smsvoice.js';
import { missionStartWaits } from './loadlogic.js'; // S9: de startpoort
import { pubStaticKey } from './pubstatic.js';
import { dijkPrijs } from './ringrace.js';
import { assistTime } from './assistlive.js';
import { getSettings } from './settings.js';
import { cleanDifficulty, scaleTarget, scaleTimeLimit, scaleIncome, storyModeOn } from './difficulty.js'; // #800: de stand schaalt missietijden en vensters
import { missionStats, fmtTime, failureStats } from './missionstats.js';
import { showEggCrates, removeEggCrates } from './eggcrates3d.js'; // #955: de eieren achter de trekker
import { eggSpeedKmh, eggLimitKmh, eggSpeedLoss, eggSpeedWarning, eggFailText, eggVracht } from './eggspeed.js';
import { createMissionLanes } from './missionlanes.js';
import { createMissionGates } from './missiongates.js';
import { REQUIREMENTS, RACE_MIN_TOP, isRaceCar, isCarRide, rideOk, WRONG_RIDE } from './missionrequirements.js';
import { roadSpot, rentalBoat, routeS, createMissionTargets } from './missiontarget.js';
export { RACE_MIN_TOP };
import { failMessageSeconds, HEIST_SKIP_SHARE, skipReward, CHASE_WAIT_MAX, chaseWaitMax, CHASE_STUCK_S, CHASE_STUCK_RADIUS, CHASE_STUCK_NEAR, chaseStuckStep, CHASE_SPAWN_WAIT_S, CHASE_SPAWN_RETRY_S, chaseSpawnStep, DIJK_CP, dijkEtappe } from './missionrules.js';
export { HEIST_SKIP_SHARE, skipReward, CHASE_WAIT_MAX, chaseWaitMax, CHASE_STUCK_S, CHASE_STUCK_RADIUS, CHASE_STUCK_NEAR, chaseStuckStep, CHASE_SPAWN_WAIT_S, CHASE_SPAWN_RETRY_S, chaseSpawnStep, dijkEtappe } from './missionrules.js';
import { dist, pointInPolygon, closestPointOnSegment, boatDryPoints, clamp, isInWater } from './util.js';
import { waterPolyAt } from './waterlevels.js';
import { isNight, setHomePlace, getHomePlace, registerMissionQueries } from './missionquery.js';
import { refreshDayNight } from './daynight.js';
import { PERFECT_VERDICT } from './flavourlines.js';
import { spawnVehicleOnRoad, Vehicle, makeTwoWheeler, spawnHeroCarNear, attachToNearestRoad, TRACTOR_MODEL, QUAD_MODEL, speedCap } from './vehicle.js';
import { placeOwnedVehicleNear, deliverOwnedVehicle } from './ownedvehicles.js';
import { setGoal } from './goal.js';
import { playMissionIntro, playMissionFailed, isCinematicActive, playCinematic, skipCinematic, setOpnieuwHaak, startCameraTake, stopCameraTake, cameraTakeActive } from './cinematics.js';
import { playStoryIntro, playStoryOutro, playStoryFail, playVaultScene, playDuelJump, playCastScene, playEyeContact, playPigeonSwarm, playToast, storySpeakerName, prepareStagedScene } from './missionstory.js';
import { showTowerFlag, cutFlagRope, dropFlag, updateStoryProps, clearStoryProps, clearSkutsjeSail, hasTowerFlag, flagFocus, flagKnotsFocus } from './storyprops3d.js';
import { RING_ROUTE, RING_CHECKPOINTS } from './ringroute.js';
import { KEI_ROUTE, KEI_CHECKPOINTS } from './keiroute.js';
import { createRace, updateRace, raceStandings, disposeRace, updateRetiredRacers } from './racers.js';
import { ensureBoatValid } from './vehicle/boatspots.js';
import { TOUR_BOAT, rondvaartWaypoints, rondvaartBerth, startRondvaart, updateRondvaart, stopRondvaart, rondvaartStatus, rondvaartTip, rondvaartOutro, playRondvaartBoarding, routeAt, ROUTE_LENGTH } from './rondvaartchase.js';
import { startHeliRun, heliStartVerdict, isHeliRunActive, abortHeliRun, getHeliSpotsForRender } from './helirun.js';
import { createSearchlight } from './searchlight.js';
import { sweepAngle, inBeam, stepExposure } from './searchlightlogic.js';
import { helipadById } from './heliflight.js';
import { boardBlockers, readyMissionVehicle } from './missionvehicleguard.js';
import { enterPlaneStage, updatePlaneStage, planeStageProgress, disposePlaneStage, releasePlaneStage, debugCompletePlaneStage, tryBoardPlane } from './planestage.js';
import { spawnFxPuff, spawnFxSpark } from './fx3d.js';
import { Pedestrian } from './pedestrians.js';
import { isInsideBuilding, setPedPose } from './pedgeom.js';
import { knockDown, isKnockedDown } from './ragdoll.js';
import { getShopsForRender, repaintVehicle, setStoryOutfit, ownedCarTops, getOwnedEntries } from './shops.js';
import { garageInside } from './garages.js';
import { garageGuide } from './garageguide.js';
import { attachTow, updateTow, removeTow } from './towtrailer.js'; // #1342: de aanhanger met de pinautomaat
import { getHomeGarageForRender } from './home.js';
import { startPigeonMode, stopPigeonMode, getPigeonFlight, summonDiveGull } from './pigeonmode.js';
import { getPigeonSpotsForRender } from './pigeonspots.js';
import { tickPigeonGuide } from './pigeonguide.js';
import { progressText as spotProgress } from './pigeonguidelogic.js';
import { MISSION_IDS, MISSION_STORY_ORDER, missionCode, STEPS, missionIndexOf } from './storyarc.js';
import { requestRespawn } from './world.js';
import { getMissionRecord, recordStat } from './achievements.js';
import { BOAT_KINDS } from './boattypes.js';
import { animateSkutsjeRig } from './models3d_vehicles.js';
import { setMuseumCaseStolen } from './museum3d.js';
import {
  startHeist, guardRoute, placeHeistProps, updateHeist, updateFuse, closeFuse, camerasOff, vitrineSpot, vitrineStand, disposeHeist, heistEnterStage, heistLeaveStage,
  heistApproach, heistSendingBack, updatePlanStage, updateLock, updatePickpocket, updateLasers, updateCrack, updateGetaway, heistSkipGetaway, heistBoat, playEndingShot, heistRevealUpdate, openHeistDoor, REVEAL, heistRolStap, heistBuit, heistResumeState, restoreHeistState,
} from './heist.js';
import { m13Waypoint } from './containerplan.js'; // #1485: de marker in het containerlabyrint wijst naar het volgende gat
import { buitDelen } from './heistrollen.js';
import { spawnFjordTrain, fjordLoadPoint, fjordCrossing, loadFjord, loadFjordNow, updateFjordTrain, sendFjordTrainAway, catchFjordTrainNow, disposeFjordTrain, fjordTrainState } from './fjordtrain.js';
import { addDrunk } from './drunk.js';
import { klusloon, medalBonus } from './economy.js';
import { metGroepsbonus, bonusDelen, GROEPSBONUS_UITLEG } from './groepsbonus.js';
import { maakGroepInvoer } from './groepinvoer.js'; // de toetsen van een gast in zijn eigen opdracht: per beeld, de rest gaat terug naar de gast (#1560)
import { maakMissielus, zetGroep, actieveGroepen, tik as tikMissielus } from './missielus.js'; // #492: de missielus per groep
import { tagEntity, missionHour } from './storygroupslive.js'; // #1708: NPC's, voertuigen en de klok van een missie horen bij een groep
import { openGroepKeten, sluitGroepKeten, groepKeten, groepKetens, isGroepSleutel, groepIdVanSleutel } from './missiegroepen.js'; // #492: de keten van een gastgroep
import { startStunt, updateStunt, stopStunt, stuntStatus } from './stuntavond.js';
import { armStuntHud } from './stunthud.js';
import { registerNoticeHold, MISSIE_HOLD } from './notifyqueue.js';
import { startHierarchie } from './missiestart.js'; // 23-11: de visuele hiërarchie bij elke missiestart (klok en panelen pas na het instappen)
import { storyLines, storyDataReady, readingTime, ensureStoryForScenes, scenesReady, onStoryReady } from './storytext.js';
import { playTalkScenes, stopTalk } from './storytalk.js';
import { cueStoryRadio } from './storyradio.js';
import { dropStoryCards } from './phonefeed.js';
import { buildNieuwDefs, applyNieuw } from './missions_nieuw.js';
import { buildZijDefs } from './missionsdata_zij.js';
import { buildZij2Defs } from './missionsdata_zij2.js';
import { buildArcDefs, arcRequirements } from './sidearcs.js'; // #1381 #1382: side-story arcs per area, after the zij2 missions
import { buildZijGebied2Defs } from './missionsdata_zij_gebied2.js'; // #1383 en #1384: twee bogen van zes zijverhalen
import { zijdingToekennen, zijRijen, zijdingVlag } from './zijdingen.js'; // #1621: omkering, hart en een ding per zijverhaal
import { actiefVenster, vensterSleutel } from './missionwindow.js'; // G3 B2: meer vensters, vanaf de eerste stap, alleen als (M24)
import { buildDefsVoorMuseum, buildDefsNaMuseum } from './missions_defs.js';
import { createBake, updateBake, showBake, hideBake, bakeProgress, bakePanel, RECIPE_PRACTICE, RECIPE_CONTEST } from './bakeround.js';
import { markChaser, roleOfModelName } from './chaserlook.js';
import { pursuerCruise, pursuerFarStep, pursuerGiveUpAfter, rivalCruise } from './pursuerpace.js';
import { pursueGap } from './vehicle/pursuit.js';
import { startConvoy, spawnLimo, updateConvoy, convoyStatus, disposeConvoy } from './convoy.js';
import { pointBeforeEnd, skipAheadDue } from './convoyrules.js'; // de doorrit van M23 (besluit eigenaar 11-12)
import { roadPath, snapRoad } from './roadgraph.js';
import { withTiles, tilesIn } from './tileplace.js';
// resetVehicle komt van safety.js (die importeert missions.js zelf; zo geen importcyclus)
let resetVehicle = () => {};
export function setVehicleResetter(fn) { if (typeof fn === 'function') resetVehicle = fn; }
import { enterChoice, updateChoice, closeChoice } from './stagechoice.js';
import { enterRit, updateRit, leaveRit } from './stagerit.js';
import { enterTiming, updateTiming, closeTiming, timingTag } from './stagetiming.js';
import { qteStandVan, bakeRegels } from './qte.js'; // #962: de quicktime-stand van deze speler
import { buildWaitDressing, updateWaitDressing, disposeWaitDressing, tickWaitFigure } from './wachtprops.js';
import { haakFx } from './sfx/haken.js'; // ronde 4: kleine geluidshaken van de missie-polish
import { startKaart, toonRegelkaart, meldKaart } from './regelkaart.js'; // bouwsteen: de regelkaart per stap (step.kaart)
import { maakKort, tikKort, kortPrompt, kortVoorStand } from './akte1_plan.js'; // M06: korte handelingen die nooit mislukken (step.kort)
import { stingen } from './sfx/stingen.js';
import { playerOf, slotLines } from './fatbikedodge.js';
import { slotRij } from './missionbeats.js'; // nasleep-rij op de uitslagkaart (AAA akte 1 en 2)
import { beatStart, beatTik, beatStop, toonNasleep } from './akte34_beats.js'; // AAA akte 3 en 4: openingsbeeld, tussenbeats, nasleep
import { aaaStart, aaaTik, aaaCheckpoint, aaaStuntKlaar, aaaOpruimen, aaaMeld } from './akte1_aaa.js'; // AAA akte 1 (M01 stuntarena, M05 racedecor, def.kaart)
import { verschoveDoel, kamerDoel } from './binnenset.js';
import { buildStageSet, updateStageSet, disposeStageSet, stageSetBinnen, holdStageSetCamera, releaseStageSetCamera, stageSetShown, prepareStageSet } from './stagesets.js';
const SET_TAKES = { start: startCameraTake, stop: stopCameraTake, active: cameraTakeActive, scene: () => isCinematicActive() }; // F3m: the room camera as a camera take
import { forceClearSweep } from './clearzonesweep.js';
import { buildRaceDecor, disposeRaceDecor } from './racedecor.js';
import { buildMissionDressing, updateMissionDressing, disposeMissionDressing, spoorHoek } from './missiedecor.js';
import { getRoutes } from './railway.js';
import { withValidity } from './validity.js';
import { afstandMeespeler, meespelerInVoertuig } from './spelersregister.js';
// de speler van dit apparaat (#500): de missieketen is van de lokale speler, niet van de gastheer of een meespeler
import { hoofdspeler } from './players.js';
import { updatePandStage } from './pandopdracht.js';
import { teamActor, doelStand, groepKlaar, groepsActeurs, WACHT_OP_ANDEREN } from './stagegroep.js';
import { postenBegin, postenTik, postenWaypoints } from './missionposts.js'; // Samen spelen (#983): posten tegelijk bezetten (M30)
import { registreerWedstrijd, wedNodigUit, wedHostBaan, wedBaanStand } from './multiplayerwedstrijd.js';
import { lichaamVan, bestuurInstappenIn, bestuurLos, gastLichamen, bestuurUitstappen, bestuurderVan } from './coopbestuur.js';
import { regelVoor, armNaScene, zetSceneVoertuigHaken } from './scenevehicle.js';
import { zetGroepWarpHaken, warpGasten } from './groepwarp.js';
import { neemBakeDruk, neemVaultDruk, vergeetBakeDruk } from './coopgast.js'; // de toets van een gast bij de bakronde en de polsstok (#525)
// a radio fragment of a stage that never got played within ten minutes is moot (refs #171; not tied to the mission: the clue in it must not be lost)
const MISSION_RADIO_VALID = { ttl: 600 };
import { registerBusyProbe } from './busy.js';
import {
  isCheckpointStage, checkpointUsable, makeCheckpoint, applyCheckpointProgress, recordCheckpoint, createGrace, stepGrace,
  createRetryOffer, retryOfferLive, retryOverzichtLive, RETRY_KEYS,
} from './missioncheckpoint.js';
import { placeParty } from './storytravel.js';
import { respawnFade } from './respawn.js';
import { gateCheck } from './playergate.js';
import { noteMoney } from './finance.js';
import { lateInstapVoor } from './coopmeedoen.js';
import { gastheerMee, gastheerVraagTik } from './coopmissie.js';
import { missieStatus, waarschuwVoorStart } from './coopstatus.js';
import { euro } from './geldtekst.js';

// Samen spelen: een warp, een reisscène of de finale neemt de gasten mee (groepwarp.js, audit speelbaarheid 23-11)
zetGroepWarpHaken({ lichamen: gastLichamen, los: bestuurLos });

// radio fragments a stage puts on Nachtstreek (storycontact.js, loaded lazily: it imports the UI)
let contactMod = null;
import('./storycontact.js').then((m) => { contactMod = m; }).catch(() => {});
// story.js stays a lazy import (it sits in the import cycle): it holds the choices that outlive a mission
let storyMod = null;
import('./story.js').then((m) => { storyMod = m; }).catch(() => {});
// #1381 #1382: a story of a side arc opens once the keepsake of the one before it is in this game's story flags (missiongates.js)
Object.assign(REQUIREMENTS, arcRequirements((v) => !!(storyMod && storyMod.storyFlag && storyMod.storyFlag(v)), zijdingVlag));
// a choice of this mission (tag) or of an earlier one (remembered as 'keuze:<tag>')
const choiceOn = (tag) => !!(chainState().tags && chainState().tags.has(tag)) || !!(storyMod && storyMod.storyFlag('keuze:' + tag));

const TRIGGER_RADIUS = 4;
const CHECKPOINT_RADIUS = 6;
const RETRY_COOLDOWN = 5;
const ABANDON_DIST = 45;
const HINT_INTERVAL = 4;
const RACE_CHECKPOINT_RADIUS = 9;
const PODIUM = 3;
const STOP_RADIUS = 7;
const STOP_WAIT = 1.6;
const REQUIREMENT_HINT_EVERY = 25;






// De verhaaldefinities staan sinds #502 in missions_defs.js: dat bestand is de data, dit bestand de
// runner. Alleen de def van M06 blijft hier staan, omdat twee tests zijn stappen hier letterlijk
// zoeken (de reden staat in missions_defs.js).
function buildDefs(world) {
  const { map } = world;
  const drive = (x, y) => roadSpot(map, x, y, true);
  const walk = (x, y) => roadSpot(map, x, y);
  // ongebruikt en ongemoeid gelaten (#502): ze hoorden bij de races die hier ooit stonden. Opruimen is
  // een aparte klus, geen deel van deze verhuizing.
  const ring = (i) => ({ x: RING_ROUTE[i][0], y: RING_ROUTE[i][1], z: map.spawnZ ? map.spawnZ(RING_ROUTE[i][0], RING_ROUTE[i][1]) : 0, road: null });
  const berth = rondvaartBerth(map);
  // De volgorde blijft precies zoals hij was: index 0-9 uit missions_defs.js, dan M06 hier, dan
  // index 11-17 uit missions_defs.js; daarachter komen de nieuwe aktes en de zijmissies.
  const list = [
    ...buildDefsVoorMuseum({ map, walk, drive }),
    {
      type: 'stages',
      label: 'Het museum stond er al zo',
      intro: ['Middernacht. Via het Verbindingskanaal naar de achterkant van het Groninger Museum. De camera\'s gaan drie minuten uit.', 'Doel: eerst de stroomkast, dan de vitrine met de Gouden Eierbal. En daarna wegwezen, het liefst over het water.'],
      outro: 'De vitrine was leeg: Jelle was jullie voor, en de camera\'s hebben jullie gefilmd. Nieuw doel: Jelle stoppen.',
      timeLimit: null,
      reward: 550, // audit speelbaarheid 23-11: tien speelbare stappen, was 400
      aaa: true, // AAA akte 1: een voltooide stap klinkt (stings)
      requires: ['heist', 'night'],
      // midnight: three minutes without cameras, from the fuse box until the case is open
      // once over time: 90 s more (the companion resets the fuse box), then it fails
      window: { after: 'fuse', until: 'crack', secs: 180, extra: 90, label: 'camera\'s uit', extend: 'De camera\'s gaan weer aan! Ik zet ze nog één keer op herhaling: anderhalve minuut. Opschieten!', late: 'de tijd is om. De camera\'s staan weer aan' },
      start: walk(29.31, 740.73),
      heist: { fuse: { landmark: 'Groninger Museum', off: [-29, -38], snap: 'walk' }, vitrine: { landmark: 'Groninger Museum', off: [3, 17] } },
      // heist.js: the plan picks the approach; stages with `only` belong to one of them
      stages: [
        {
          kind: 'plan', label: 'Het plan', kicker: 'Groninger Museum', title: 'De bouwtekening',
          lines: [
            ['A', 'Oké, luister. Het museum ligt op een eiland in het Verbindingskanaal.', { focus: 'island' }],
            ['T', 'Dus we moeten zwemmen.', { focus: 'water' }],
            ['A', 'Er zijn bruggen, Tammo. Eerst de stroomkast bij de fietsenstalling.', { focus: 'fuse' }],
            ['A', 'Dan draaien de camera\'s de hele nacht een filmpje van een leeg museum.', { focus: 'cams' }],
            ['T', 'En de bewakers?', { focus: 'guards' }],
            ['A', 'Die lopen rond met zaklampen. Blijf uit hun licht.', { focus: 'guards' }],
            ['A', 'In zaal 3 hangen lasers. Bukken, springen, wachten. Daarachter staat de vitrine.', { focus: 'lasers' }],
            ['T', 'Met een slot erop. En de code?', { focus: 'vitrine' }],
            ['A', 'Achttien karaat uit 1953. Raad eens.', { focus: 'vitrine' }],
            ['A', 'Naar binnen kan via de achterdeur: slotje openpeuteren en sluipen.', { focus: 'routeA' }],
            ['T', 'Of we worden schoonmakers. Ik heb twee overalls "geleend". En een emmer.', { focus: 'routeB' }],
            ['T', 'Jij bent de baas. Jij kiest.', { focus: 'choice' }],
          ],
        },
        {
          kind: 'goto', watch: { guards: 1, cameras: 2 }, target: { landmark: 'Groninger Museum', off: [-29, -38], snap: 'walk' }, mode: 'foot', radius: 5,
          label: 'Sluip naar de stroomkast', say: 'Eerst de stroomkast. Twee camera\'s en een bewaker: blijf uit de lichtbundels. Bukken helpt.',
        },
        {
          // AAA akte 1 (#962): een korte handeling, geen tikspel: houd E ingedrukt, het kan niet misgaan (akte1_plan.js)
          kind: 'fuse', target: { landmark: 'Groninger Museum', off: [-29, -38], snap: 'walk' }, kort: { time: 3.2, ring: true }, label: 'Camera\'s op herhaling',
          kaart: { doel: 'Zet de camera\'s op herhaling: drie minuten zonder beeld', regels: [{ type: 'toets', inv: { toetsen: ['E'], handeling: 'houd', label: 'Stroomkast' }, na: 3, duur: 7 }] },
        },
        { kind: 'goto', only: 'sluip', target: { heistSpot: 'achterdeur' }, mode: 'foot', radius: 1.6, label: 'Naar de achterdeur', say: 'Camera\'s op herhaling. Nu de achterdeur, in de fietspassage.' },
        {
          kind: 'lock', only: 'sluip', target: { heistSpot: 'achterdeur' }, kort: { time: 3, ring: true }, opens: 'achterdeur', label: 'Peuter het slot open',
          kaart: { doel: 'Peuter het slot open, Tammo houdt de wacht', regels: [{ type: 'toets', inv: { toetsen: ['E'], handeling: 'houd', label: 'Slot' }, na: 3, duur: 7 }] },
        },
        { kind: 'goto', only: 'sluip', post: 'zaal1', target: { heistSpot: 'deur1' }, mode: 'foot', radius: 1.4, label: 'Sluip door zaal 1', say: 'Zaal 1. Die bewaker loopt rondjes. Wacht tot hij je zijn rug toekeert, en dan bukken.' },
        { kind: 'pickpocket', only: 'vermomd', post: 'rookplek', target: { heistSpot: 'rookplek' }, label: 'Rol het pasje van de bewaker', say: 'Overall aan, emmer mee. Die bewaker bij de glazen deur heeft het pasje. Sluip achter hem en blijf even staan.' },
        { kind: 'goto', only: 'vermomd', target: { heistSpot: 'glasdeur' }, opens: 'glasdeur', mode: 'foot', radius: 1.4, label: 'Door de glazen deur', say: 'Pasje erlangs en door de glazen deur. Gewoon doen alsof je hier werkt.' },
        { kind: 'goto', post: 'entreehal', distract: true, target: { heistSpot: 'deur3' }, mode: 'foot', radius: 1.3, label: 'Door de Entreehal', say: 'De Entreehal. Eén bewaker loopt, één slaapt achter de balie. Druk op E, dan tik ik op het raam.' }, // spoken-ok
        { kind: 'laser', checkpoint: true, iedereen: true, target: { heistSpot: 'stand' }, label: 'Door de lasers van zaal 3', say: 'Zaal 3. Bukken onder de hoge lasers, springen over de lage, en wachten op de knipperende.' },
        { kind: 'crack', iedereen: true, target: { heistSpot: 'stand' }, kort: { time: 4.2 }, label: 'Kraak de vitrine',
          kaart: { doel: 'Open de vitrine: de code is 1953', regels: [{ type: 'toets', inv: { toetsen: ['E'], handeling: 'houd', label: 'Vitrine' }, na: 3, duur: 7 }] },
        },
        {
          kind: 'scene', reveal: true, label: 'De vitrine',
          kicker: 'Groninger Museum, zaal 3',
          lines: [['A', '"Tige tank! – J."', { clue: true }], ['T', 'Hij bedankt ons.'], ['A', 'Hij. Bedankt. Ons.']],
        },
        {
          kind: 'getaway', checkpoint: true, stars: 2, target: { heistSpot: 'boot' }, label: 'Alarm! Rennen, naar de boot', say: 'Alarm! Het kussen was een drukplaat. Rennen, ik haal de boot!',
          lines: [['T', 'Instappen! De motor draait al!'], ['A', 'Tammo, sinds wanneer kun jij varen?'], ['T', 'Sinds nu. Vol gas!']],
        },
        {
          kind: 'escape', stars: 2, label: 'Naar de kade bij het Hoofdstation', say: 'Jij stuurt, ik kijk achterom. Schud die pliesie af en leg aan bij het station. Daar zijn we gewoon reizigers.',
          // a mooring on the Verbindingskanaal in front of the station: the run ends there, once the police are gone
          target: { x: -26.96, y: 855.4, label: 'Kade bij het Hoofdstation' }, dock: 14, mode: 'boat',
          // Nachtstreek, live, while they flee: Jelle calls in
          radio: { caller: 'Een beller uit Ljouwert', lines: [
            ['rikus', 'We hebben een beller. Uit… Ljouwert?'],
            ['jelle', 'Moai, Rikus. Jelle Terpstra, van Us Mem Snacks. Ik wil een groet doen aan twee mensen in een museum.', { card: 'jelle' }],
            ['rikus', 'Jelle. Je bent live.'],
            ['jelle', 'Daarom bel ik. Reglement van de Noordelijke Snackprijs, artikel 4: de trofee gaat naar wie op Gronings Ontzet wint. Ik heb hem alvast meegenomen. Dat scheelt een rit.', { clue: true }],
            ['jelle', 'En geen vet, geen Grinzer aan de start. Oant sjen op it Ontset!'],
          ] },
        },
        { kind: 'shot', label: 'Weg van het museum', big: 'Iemand was ze voor.' },
      ],
    },
    ...buildDefsNaMuseum({ walk, drive }),
  ];
  list.push(...buildNieuwDefs({ map, walk, drive, models: { tractor: TRACTOR_MODEL, quad: QUAD_MODEL } }));
  applyNieuw(list);
  // losse zijmissies (#400): achter de verhaaldefs, zodat de indices van het verhaal niet schuiven
  list.push(...buildZijDefs({ map, walk }));
  list.push(...buildZij2Defs({ map, walk })); // golf 3 (p29): twaalf zijmissies, alleen achteraan toevoegen
  list.push(...buildArcDefs({ walk })); // #1381 #1382: the side-story arcs per area (sidearcs.js), only append
  list.push(...buildZijGebied2Defs({ map, walk })); // #1383 en #1384: de stad en het Westerkwartier en Gorecht, alleen achteraan toevoegen
  return list;
}

// #492: de missieketen hoort bij een groep, niet bij dit bestand. `chains` houdt er één per sleutel;
// in deze slice is er één sleutel (de eigen wereld), dus leest en schrijft alles precies als één `chain`.
// Dit blok staat bewust los: scripts/mission_chain_test.mjs haalt het tussen de markers uit en test het.
// --- ketenhouder begin ---
const chains = new Map();
// #492 slice 2b: de wereldvelden van de opdracht horen bij dezelfde groep als de keten. De pub draagt de
// missie, de marker, de waypoints, de deuren en de vlaggen; die staat hier per sleutel, zodat twee groepen
// elkaars opdracht niet overschrijven. world.mission is sinds deze slice een accessor daarop.
const missionPubs = new Map();
// De sleutel van de keten van deze wereld: de eigen sessie (#523), of 0 zolang er geen sessie is.
function chainKey(world) {
  const w = world || worldRef;
  if (!w) return null;
  return w.coopGroepSleutel != null ? w.coopGroepSleutel : 0;
}

// #523: de keten verhuist mee naar de sleutel van de sessie: dezelfde keten (index, completed en armed lopen
// door), maar onder de oude sleutel blijft niets achter, zodat een volgende sessie niet erft wat een vorige
// achterliet. Zonder sleutel (null) komt de keten terug op 0: de eigen wereld van deze speler. De pub van de
// lopende opdracht verhuist mee (#492 slice 2b), anders wijst world.mission na de wissel naar niets.
function setChainKey(world, key) {
  const w = world || worldRef;
  if (!w) return null;
  const next = key != null ? key : 0;
  const current = chainKey(w);
  if (current !== next) {
    const state = chains.get(current);
    if (state) chains.set(next, state);
    chains.delete(current);
    const pub = missionPubs.get(current);
    if (pub) missionPubs.set(next, pub);
    missionPubs.delete(current);
  }
  w.coopGroepSleutel = next;
  return next;
}

// De keten van deze wereld (zonder wereld: die van dit bestand), of null als er nog geen keten is.
function chainState(world) {
  const key = chainKey(world);
  return key === null ? null : chains.get(key) || null;
}

// Zet de keten van deze wereld; geeft hem terug zodat de volgende lezer meteen ziet wat er staat.
function setChainState(next, world) {
  const key = chainKey(world);
  if (key === null) return next;
  chains.set(key, next);
  return next;
}

// #492 slice 2b: de pub van de opdracht van deze wereld, en het zetten ervan. `null` wist hem (geen lopende
// opdracht); de keten zelf blijft staan, want die hoort bij het verhaal van de groep.
function missionPub(world) {
  const key = chainKey(world);
  return key === null ? null : missionPubs.get(key) || null;
}
function setMissionPub(world, pub) {
  const key = chainKey(world);
  if (key === null) return pub;
  if (pub) missionPubs.set(key, pub); else missionPubs.delete(key);
  return pub;
}
// --- ketenhouder eind ---

const lanes = createMissionLanes(chainState);

// #492 missielus: welke ketens doen per frame mee? De houder hierboven kent alle sleutels; deze lus
// verdeelt de frame-tijd over de groepen die echt lopen (en houdt de eigen keten ook in de gaten zolang
// die nog niet gestart is). Met één sleutel is dit precies het oude beeld.
const missieLus = maakMissielus();
const lusSleutels = [];            // per frame hergebruikt door updateMissions
// #492: een gastgroep die zijn eigen opdracht start, krijgt een eigen keten onder een groepssleutel.
// Hier hoort bij welke gast (slot) hem speelt en welke invoer die groep heeft (de toetsen die de gast
// stuurt; zijn lichaam komt uit world.coopPartners, want de gastheer simuleert dat figuur).
const groepSlots = new Map();      // groepssleutel -> slot van de gast
const groepInvoer = new Map();     // groepssleutel -> { wasPressed, consume, isDown, axis }
const gastLichaam = (world, slot) => {
  const lijst = world && Array.isArray(world.coopPartners) ? world.coopPartners : [];
  return lijst.find((p) => p && p.slot === slot && p.zichtbaar !== false) || null;
};
// #492: speel een blok met het lichaam van een gastgroep. De wissel gaat via world.lokaalLichaam (gelezen
// door spelersregister/players.js), zodat world.player en zijn directe lezers ongemoeid blijven; daarna
// staat precies de oude waarde terug. missions.js is de eigenaar van dit veld.
function metLokaalLichaam(world, lichaam, fn) {
  const was = world.lokaalLichaam;
  if (lichaam) world.lokaalLichaam = lichaam;
  try { return fn(); } finally { if (was === undefined) delete world.lokaalLichaam; else world.lokaalLichaam = was; }
}
// De pub van de lopende opdracht van een groep (voor het bericht per groep), of null.
const groepMissieVoor = (id) => {
  const st = groepKeten(chains, id);
  return st && st.phase === 'active' ? st.pub : null;
};
// Een gast begon zijn eigen opdracht: open een keten onder de groepssleutel en zet de opdracht klaar met
// het lichaam en de invoer van die gast, zodat niet de keten (en het verhaal) van de host opschuift.
function startGroepMissie(world, i, van) {
  const bron = chainState(world);
  if (!bron || !bron.defs) return false;
  const def = bron.defs[i];
  if (!def) return false;
  const id = `${i | 0}|${String(def.label || '').slice(0, 48)}`;
  const sleutel = openGroepKeten(chains, id, i, bron);
  if (!sleutel) return false;
  const st = chains.get(sleutel);
  st.groepKeten = true;
  st.gastStart = { id, eigenIndex: bron.index }; // de gast is de starter: de host krijgt de gewone J/N-vraag
  groepSlots.set(sleutel, van);
  groepInvoer.set(sleutel, maakGroepInvoer());
  const was = { key: world.coopGroepSleutel, input: world.input };
  world.coopGroepSleutel = sleutel;
  const lichaam = gastLichaam(world, van);
  world.input = groepInvoer.get(sleutel);
  try { metLokaalLichaam(world, lichaam, () => startMission(world, def)); } catch (e) { console.error('groepsmiddie', e); }
  finally { world.input = was.input; world.coopGroepSleutel = was.key; }
  return true;
}

// scenevehicle.js: hoe het voertuig na een scène wisselt (alleen de gastheer-wereld; een gast stapt uit het oude voertuig)
zetSceneVoertuigHaken({
  speler: (w) => hoofdspeler(w),
  metgezel: (w) => w.companion || null,
  gasten: (w) => Object.keys(w.coopRijders || {}).map((slot) => ({ slot: +slot, voertuig: (bestuurderVan(w, +slot) || {}).v || null })),
  gastUit: (w, slot) => bestuurUitstappen(w, slot),
});

export function initMissions(world) {
  worldRef = world;
  // De ketens, pubs, groepsplekken en de missielus staan op moduleniveau: een nieuwe wereld (of een opnieuw
  // geladen spel) begint zonder wat de vorige achterliet, ook geen keten van een gastgroep.
  chains.clear();
  missionPubs.clear();
  groepSlots.clear();
  groepInvoer.clear();
  missieLus.groepen.clear();
  missieLus.volgorde.length = 0;
  const defs = buildDefs(world);
  // een def met een eigen `mid` (de zijmissies, #400) houdt die id; de verhaaldefs krijgen hun id uit MISSION_IDS
  defs.forEach((d, i) => { d.id = d.mid || MISSION_IDS[i]; });
  // a def that names its id (act 5) must sit at that id's index (the defs and NEW_MISSION_IDS are appended in the same order)
  defs.forEach((d, i) => { if (d.mid && MISSION_IDS[i] && d.mid !== MISSION_IDS[i]) console.warn(`missions: def '${d.mid}' staat op plek ${i} maar MISSION_IDS heeft '${MISSION_IDS[i]}'`); });
  setChainState({
    defs,
    index: 0,
    phase: 'idle',
    timeLeft: 0,
    cooldownTimer: 0,
    wpIndex: 0,
    completed: new Set(),
    seen: new Set(),
    // highest medal whose bonus this playthrough has paid, per mission index
    medalPaid: {},
    // #213: per mission index the last checkpoint stage of a failed or running attempt (not saved)
    checkpoints: new Map(),
    // #452: deze opdracht begon een gast; eigenIndex is de eigen volgende opdracht van de gastheer, die blijft staan als hij niet meedoet
    gastStart: null,
    resume: null,
    grace: null,
    retry: null,
    run: null,
    race: null,
    vehicle: null,
    leftover: null,
    boarded: false,
    armed: true,
    // #591: a heist stage skipped with O lowers the payout and earns no role point
    heistSkip: false,
    heistSkipStage: false,
    hintAt: -Infinity,
    reqHintAt: -Infinity,
    bikes: [],
    crowd: [],
    pub: { type: null, label: '', phase: 'idle', timeLeft: 0, index: 0, total: defs.length, marker: { x: 0, y: 0 }, distanceToMarker: 0, remainingWaypoints: [] },
  });
  // #492 slice 2b: world.mission is de pub van de groep van deze wereld. Een accessor, zodat alle bestaande
  // lezers (de HUD, de kaart, coopnet, de missiemarker) zonder wijziging de opdracht van hun eigen groep zien
  // en een schrijfactie niet meer één wereldveld voor alle groepen zet.
  Object.defineProperty(world, 'mission', {
    configurable: true,
    enumerable: true,
    get: () => missionPub(world),
    set: (pub) => setMissionPub(world, pub),
  });
  world.mission = chainState().pub;
  // #523: de keten hoort bij de sessie, niet bij de wereld. coopnet.js zet deze haak bij de start van een
  // sessie op de vaste id van de hub (de gast leest hem uit het welkom) en wist hem bij het einde. De keten
  // verhuist mee, dus de gastheer loopt zijn eigen opdracht door en een volgende sessie erft niets.
  world.coopKetenZet = (key) => setChainKey(world, key);
  // een gast kan zelf een verhaalopdracht starten (#452): coopglue.js vraagt het, deze wereld begint hem
  // op het startpunt. Sinds #492 krijgt een gastgroep daarvoor een eigen keten (startGroepMissie), zodat
  // de eigen keten van de host blijft staan.
  world.coopMissieStart = (i, van = 0) => (van >= 1 ? startGroepMissie(world, i, van) : startMissionVoorGast(world, i));
  // #492: de toetsen van een gast in zijn eigen opdracht gaan naar de invoer van zijn groep (E en de
  // paneeltoetsen); zo leest de missielus de opdracht van die groep met de invoer van die speler.
  world.coopGroepToets = (slot, toets) => {
    for (const [sleutel, s] of groepSlots) {
      if (s !== slot) continue;
      const st = chains.get(sleutel);
      if (!st || st.phase !== 'active') continue;
      const invoer = groepInvoer.get(sleutel);
      if (invoer && typeof invoer.push === 'function') invoer.push(String(toets));
      return true;
    }
    return false;
  };
  // #492: de lopende opdracht van een groep, voor het missiebericht per groep in coopnet.js.
  world.coopGroepMissieVoor = (id) => groepMissieVoor(id);
  world.coopGroepMissieIds = () => groepKetens(chains).filter((g) => g.keten.phase === 'active').map((g) => g.id);
  // zaal 3's case is empty once H6 has been played
  setMuseumCaseStolen(() => isMissionCompleted(missionIndexById('museumkraak')));
  syncPub(world);
  world.onRespawn.push((w, { busted }) => {
    // samen spelen (#452): gaat alleen de gastheer neer en staat een meespeler nog, dan loopt de opdracht door; zonder meespelers (of alleen) faalt hij als altijd
    if (w.coopOpdrachtDoor && w.coopOpdrachtDoor()) return;
    failActiveMission(w, busted ? 'Missie mislukt: opgepakt' : 'Missie mislukt: knock-out', busted ? 'Opgepakt door de politie' : 'Je bent knock-out', busted ? 'opgepakt door de politie' : 'neergeslagen');
  });
}

// Index of the running mission (missions.js def index), or -1.
export function activeMissionIndex() {
  return chainState() && chainState().phase === 'active' ? chainState().index : -1;
}

// The running mission's current stage (a def.stages entry), or null.
export function activeStage() {
  if (!chainState() || chainState().phase !== 'active') return null;
  const def = chainState().defs[chainState().index];
  return (def && def.stages && def.stages[chainState().stageIndex]) || null;
}

export function failActiveMission(world, reason, bannerReason, coopReden = '') {
  if (!chainState() || chainState().phase !== 'active') return false;
  const def = chainState().defs[chainState().index];
  const mee = gastStartMee(world); // keek de gastheer toe bij de opdracht van een gast, dan is dit niet zijn mislukking (#452)
  const i = chainState().index;
  if (mee) hooks.failed(world, i);
  if (mee) playMissionFailed(world, { reason: bannerReason || reason, stats: failureStats(runStats(world, def)), opnieuw: true, herstel: true, missie: def.label }, false);
  if (world.coopUitslag) world.coopUitslag(false, def.label, coopReden || String(bannerReason || reason || '').toLowerCase()); // samen spelen (#371): ook knock-out, arrestatie en afbreken horen de gasten
  endInFailure(world, reason);
  sluitGastStart(world, mee);
  syncPub(world);
  return true;
}

// Stopping a running mission on purpose (pause menu "Missie stoppen", #390): not a failure. No Sikkom card, no fail count and no help
// offer in the story (hooks.failed is not called), no stats and no reward, and the checkpoint is dropped so the next try starts at the
// first stage. Everything a mission leaves behind is cleaned up the way a failure does it (endInFailure: talk, panels, props, the
// borrowed vehicle, a pigeon, the heli run), and the retry offer stands ("opnieuw beginnen? Enter") as does the marker at the start.
// In Samen spelen (#371) the host's guests hear that it was stopped (world.coopUitslag, `gestopt`).
export function cancelActiveMission(world) {
  if (!chainState() || chainState().phase !== 'active') return false;
  const def = chainState().defs[chainState().index];
  const i = chainState().index;
  const mee = gastStartMee(world); // een gast startte hem en de gastheer deed niet mee: zijn eigen keten blijft staan (#452)
  chainState().checkpoints.delete(i);
  if (world.coopUitslag) world.coopUitslag(false, def.label, '', 0, true);
  endInFailure(world, `${def.label} gestopt. Je kunt hem opnieuw starten`);
  sluitGastStart(world, mee);
  syncPub(world);
  return true;
}

function speakerName(world) {
  const c = world.companion;
  if (c && c.character) return c.character === 'tammo' ? 'Tammo' : 'Anita';
  return hoofdspeler(world).character === 'tammo' ? 'Anita' : 'Tammo';
}

function statusOf(i) {
  if (chainState().phase === 'active' && i === chainState().index) return 'actief';
  if (i === chainState().index) return 'volgende';
  return chainState().completed.has(i) ? 'geklaard' : 'open';
}

// The new arc lists only the missions it has built (the others are old-story defs with the old plot's text, or not there yet).
const ARC_BUILT = new Set(STEPS.filter((s) => s.kind === 'mission' && s.built).map((s) => missionIndexOf(s.mission)));

// The amounts (reward, klusloon, pay) are what the payout gives on this difficulty: scaleIncome, as in the payout below (#1169).
// Te doen, the phone and the map showed the Standaard amount while another level paid more or less (S7, #1479).
export function getMissionList() {
  if (!chainState()) return [];
  const w = worldRef;
  return chainState().defs.map((d, i) => ({
    index: i, id: d.id, code: missionCode(i), order: storyOrder(i), label: d.label, type: d.type, reward: scaleIncome(d.reward), status: statusOf(i), skipped: !!hooks.skipped(i), start: { x: d.start.x, y: d.start.y },
    samen: missieStatus(d), needs: w ? requirementText(w, d) : null, done: chainState().completed.has(i), klusloon: scaleIncome(klusloon(d.reward, d)), medalPaid: chainState().medalPaid[i] || 0,
    pay: scaleIncome(chainState().completed.has(i) ? klusloon(d.reward, d) : d.reward),
  })).filter((m) => ARC_BUILT.has(m.index) || !!chainState().defs[m.index].side);
}

// What a start waited on (the ride and the open requirement): when it changes, the start is armed again without walking away (24-11).
function startWaitKey(w, def) {
  const v = hoofdspeler(w).inVehicle;
  return (v ? 'v:' + (v.id != null ? v.id : v.kind || 'x') : 'te voet') + '|' + (unmetRequirement(w, def) || '-');
}
const startWaitChanged = (w, def, key) => startWaitKey(w, def) !== key;

// 1-12 (M05): een eigen fiets uit de garagelijst naast de speler zetten; true als hij er staat.
function fietsBijStart(world) {
  try {
    const o = getOwnedEntries().find((e) => e.spec && e.spec.kind === 'bike');
    const r = o && deliverOwnedVehicle(world, o.key, { here: true });
    if (!r || !r.ok) return false;
    world.addMessage('Je eigen fiets staat naast je. Stap erop voor de race.', 4, { kind: 'missie' });
    return true;
  } catch (e) { return false; }
}

// False (with the companion's line, now and then) while the player is not in
// the ride def needs.
function checkRide(w, def) {
  if (!def.ride || rideOk(w, def.ride)) return true;
  if (w.time - chainState().reqHintAt >= 3) {
    chainState().reqHintAt = w.time;
    const v = hoofdspeler(w).inVehicle;
    const line = WRONG_RIDE[def.ride].find((r) => r.when(v));
    w.addMessage(line.say, 4, { kind: 'missie' });
  }
  return false;
}

let worldRef = null;

// story.js plugs in here: waived requirements (a skipped gate), and what
// happens after a mission passes, fails or hits a gate.
const hooks = {
  waived: () => false,
  skipped: () => false,
  passed: () => {},
  failed: () => {},
  gated: () => {},
  // false while the story still has to hand the controls to the other character
  canStart: () => true,
  // S9: wat er rond de speler nog mist (grond, wegen, gebouwen binnen 150 m; main.js geeft readyCounts(world).near)
  areaNear: () => 0,
};

export function setMissionHooks(h) {
  Object.assign(hooks, h);
}

// night by the sun (sunrules.js): the same answer as the street lights
export { isNight };

export { setHomePlace };

// #497: de poortwachters en hun teksten staan in missiongates.js; deze naad
// levert de ketenstaat, de hooks en de winkelbron.
const gates = createMissionGates({
  state: chainState, hooks, requirements: REQUIREMENTS, shops: getShopsForRender, homePlace: getHomePlace,
});
export const unmetRequirement = (...a) => gates.unmetRequirement(...a);
export const requirementMet = (...a) => gates.requirementMet(...a);
export const requirementPlace = (...a) => gates.requirementPlace(...a);
const nearestShopOf = (...a) => gates.nearestShopOf(...a);
const requirementText = (...a) => gates.requirementText(...a);
function checkRequirement(...a) { return gates.checkRequirement(...a); }
const resolveTarget = createMissionTargets({ state: chainState, nearestShopOf });
export { resolveTarget as resolveMissionTarget };
export function getNextMission() {
  if (!chainState()) return null;
  const d = chainState().defs[chainState().index];
  return { index: chainState().index, id: d.id, label: d.label, reward: d.reward, active: chainState().phase === 'active', phase: chainState().phase, start: { x: d.start.x, y: d.start.y } };
}

// Position of mission i in the story (MISSION_STORY_ORDER), or a large
// number for missions outside the arc.
function storyOrder(i) {
  const k = MISSION_STORY_ORDER.indexOf(i);
  return k >= 0 ? k : 100 + i;
}

export function missionIndexById(id) {
  return chainState() ? chainState().defs.findIndex((d) => d.id === id) : -1;
}

export function isMissionCompleted(i) {
  return !!chainState() && chainState().completed.has(i);
}

// story.js: makes mission i the next one without touching the player's
// waypoint (the story guide routes there by itself).
export function setNextMission(world, i) {
  if (!chainState() || !chainState().defs[i] || chainState().phase === 'active') return false;
  if (chainState().index !== i) {
    chainState().index = i;
    chainState().phase = 'idle';
    chainState().armed = true;
    chainState().wpIndex = 0;
  }
  syncPub(world);
  return true;
}

// A skipped story mission counts as done for the story and the dialogue
// (no stats, medals or achievements); story.js pays the part of the reward.
export function markMissionCompleted(world, i) {
  if (!chainState() || !chainState().defs[i]) return;
  chainState().completed.add(i);
  chainState().seen.add(i);
  if (chainState().phase !== 'active' && chainState().index === i) {
    chainState().index = nextOpenMission(i);
    chainState().phase = 'idle';
    // standing on the old marker must not start the next one straight away
    chainState().armed = false;
    chainState().wpIndex = 0;
  }
  syncPub(world);
}

// Read-only access for debug/test tooling (checkpoint validation).
export function getMissionDefs() {
  return chainState() ? chainState().defs : [];
}

export function getActiveRace() {
  return chainState() ? chainState().race : null;
}

export function isMissionActive() {
  return !!chainState() && chainState().phase === 'active';
}
registerBusyProbe('mission', isMissionActive);
registerNoticeHold(MISSIE_HOLD, isMissionActive); // notifyqueue.js: tips en andere meldingen die niet bij de missie horen wachten (23-11)
registerBusyProbe('activeRace', () => !!getActiveRace());
registerMissionQueries({
  isMissionActive, getActiveRace, isMissionCompleted, getMissionDefs, getMissionProgress, missionIndexById, getMissionList,
  payMedalBonus, setNextMission, unmetRequirement, requirementMet, requirementPlace, activeStage, activeMissionIndex,
});

// Makes mission i the next one in the chain and the player's goal (goal.js).
// Callers that offer story missions ahead of the story go through todo.js
// playMission first, which asks.
export function trackMission(world, i) {
  if (!chainState() || !chainState().defs[i]) return false;
  if (chainState().phase === 'active') return i === chainState().index;
  chainState().index = i;
  chainState().phase = 'idle';
  chainState().armed = true;
  chainState().wpIndex = 0;
  const d = chainState().defs[i];
  checkRequirement(world, d, true);
  syncPub(world);
  setGoal({ kind: 'mission', id: i, x: d.start.x, y: d.start.y, name: missionCode(i) ? `${missionCode(i)} · ${d.label}` : d.label }, { quiet: true });
  return true;
}

// Een gast vroeg deze opdracht te starten (#452): de keten begint bij het startpunt van die opdracht, de gastheer wordt niet
// verplaatst en de intro speelt zoals bij elke opdracht. Alleen de gastheer houdt de wereld bij, dus hij voert het uit; de
// opdrachtstand per groep (coopmissie.js) en de keuzes van de spelers blijven leidend.
export function startMissionVoorGast(world, i) {
  if (!chainState() || !chainState().defs[i] || chainState().phase === 'active') return false;
  const def = chainState().defs[i];
  if (def.solo) return false;
  const eigenIndex = chainState().index; // de eigen volgende opdracht van de gastheer: die blijft staan als hij niet meedoet (#452)
  const eigenWp = chainState().wpIndex;
  chainState().index = i;
  chainState().phase = 'idle';
  chainState().armed = true;
  chainState().wpIndex = 0;
  chainState().gastStart = null;
  startMission(world, def);
  syncPub(world);
  if (chainState().phase !== 'active') {
    // #591: the mission never started (a lazyStart without road data). Without this the host's chain
    // keeps pointing at the guest's mission, so his marker, goal and trigger are wrong for the rest of
    // the run (story.js only repairs that much later).
    chainState().index = eigenIndex;
    chainState().phase = 'idle';
    chainState().armed = true;
    chainState().wpIndex = eigenWp;
    chainState().cooldownTimer = 0;
    syncPub(world);
    return false;
  }
  chainState().gastStart = { id: `${i}|${String(def.label || '').slice(0, 48)}`, eigenIndex };
  world.coopGastVraag = null; // een vraag van een vorige opdracht is niet meer aan de orde
  return true;
}

// Een gast startte de lopende opdracht (#452). De gastheer deed mee als hij zelf J zei (coopmissie.js gastheerMee); anders kijkt
// hij toe: geen geld, geen vakpunten, geen medaille en geen verhaalstap. Zonder gastStart (de gewone opdracht van de
// gastheer) verandert er niets.
const gastStartMee = (world) => !chainState().gastStart || gastheerMee(world, chainState().gastStart.id);
// De gastStart afsluiten. Deed de gastheer niet mee, dan springt zijn eigen keten terug naar waar hij was en vervalt het
// Opnieuw-aanbod van de opdracht van de gast.
function sluitGastStart(world, mee) {
  const g = chainState().gastStart;
  const groep = !!chainState().groepKeten;
  chainState().gastStart = null;
  if (world) world.coopGastVraag = null; // een openstaande vraag hoort bij deze opdracht
  // #492: de eigen keten van een gastgroep is klaar; de keten van de host is nooit opgeschoven
  if (groep) { chainState().phase = 'idle'; return g; }
  if (g && !mee) { chainState().index = g.eigenIndex; chainState().retry = null; }
  return g;
}

export function getMissionProgress() {
  if (!chainState()) return null;
  return { index: chainState().index, completed: [...chainState().completed], seen: [...chainState().seen], medals: { ...chainState().medalPaid } };
}

export function setMissionProgress(world, prog) {
  if (!chainState()) return;
  // a save without mission progress is a fresh start: a mission running now still has to end
  if (!prog || typeof prog !== 'object') prog = {};
  const n = chainState().defs.length;
  if (chainState().phase === 'active') {
    // a save loaded mid-mission: what the mission put in the world goes with it
    clearStoryProps();
    if (chainState().defs[chainState().index] && chainState().defs[chainState().index].heist) setStoryOutfit(null);
  }
  // a save loaded in the middle of a choice or timing step: the panel and the mission talk go with the mission (audit state machines 13-12, nr. 15)
  stopTalk();
  closeChoice();
  closeTiming();
  releaseMissionVehicle(world);
  chainState().afoot = false;
  chainState().handBack = null;
  chainState().index = Number.isInteger(prog.index) && prog.index >= 0 && prog.index < n ? prog.index : 0;
  const valid = (list) => (Array.isArray(list) ? list : []).filter((i) => Number.isInteger(i) && i >= 0 && i < n);
  chainState().completed = new Set(valid(prog.completed));
  chainState().seen = new Set([...valid(prog.seen), ...chainState().completed]);
  chainState().medalPaid = {};
  if (prog.medals && typeof prog.medals === 'object') {
    for (const [k, v] of Object.entries(prog.medals)) if (chainState().defs[k] && Number.isInteger(v)) chainState().medalPaid[k] = Math.max(0, Math.min(3, v));
  }
  chainState().phase = 'idle';
  chainState().armed = true;
  chainState().wpIndex = 0;
  chainState().run = null;
  disposeStageDressing(); // #963: ook de wachtkring gaat mee
  chainState().stage = null;
  chainState().stagePending = false;
  if (chainState().retry && chainState().retry.fade != null) respawnFade(0, 0);
  chainState().checkpoints.clear();
  chainState().resume = null;
  chainState().grace = null;
  chainState().retry = null;
  chainState().gastStart = null; // een geladen spel begint geen opdracht van een gast (#452)
  if (world.pigeonMode) stopPigeonMode(world);
  syncPub(world);
}

const killCount = (world) => world.stats.pedKills + world.stats.copKills;

// #497: de opmaak staat in missionstats.js; deze naad levert alleen de
// momentopname van deze missie aan de pure functie.
function runStats(world, def) {
  const r = chainState().run;
  if (!r) return [];
  return missionStats(def, {
    run: r,
    kills: killCount(world),
    rondvaart: def.type === 'boat' ? rondvaartStatus() : null,
    stunt: def.type === 'stunt' ? stuntStatus() : null,
    fatbikeHits: chainState().fatbikeHits || 0,
    ontweken: def.dodge && chainState().dodge ? playerOf(chainState().dodge, 'host').dodged : null,
    cargoLeft: def.fragile ? cargoLeft(def) : 0,
  });
}

// The vehicle whose damage counts for the run: the mission car/boat, the
// handed-out race car/bike, else whatever the player drives meanwhile.
function runVehicle(world) {
  if (chainState().vehicle) return chainState().vehicle;
  if (chainState().race && chainState().race.playerCar) return chainState().race.playerCar;
  const v = hoofdspeler(world).inVehicle;
  return v && !v.isBoat ? v : null;
}

// Damage is tracked as health lost (player HP and armour, and the health of
// the run's vehicle while it is being driven), never as the current level,
// so healing up or switching cars doesn't erase earlier knocks.
function trackRun(dt, world) {
  const r = chainState().run;
  if (!r) return;
  r.elapsed += dt;
  const hp = world.health + world.armor;
  if (hp < r.hp && !world.pendingRespawn) r.hurt += r.hp - hp;
  r.hp = hp;
  const v = runVehicle(world);
  if (v) {
    if (v !== r.veh) { r.veh = v; r.vehHp = v.health; }
    // Samen spelen (#525): the mission car counts as used when anyone of the group drives it, so a
    // guest behind the wheel shows the vehicle damage on the card too; alone this is the same body.
    if (groepsActeurs(world).some((a) => a.inVehicle === v)) r.vehicleUsed = true;
    if (v.health < r.vehHp) r.vehDamage = Math.min(100, r.vehDamage + (r.vehHp - v.health));
    r.vehHp = v.health;
  }
  r.damage = Math.min(100, r.hurt + r.vehDamage);
}

function cargoLeft(def) {
  const r = chainState().run;
  if (!def.fragile || !r) return 100;
  return clamp(100 - r.vehDamage * def.fragile.per, 0, 100);
}

// Until the player sits in the mission car/boat, point them at it rather
// than at the destination they can't complete without it.
function vehicleToBoard(world, def) {
  if (def.type === 'stages') return stageNeedsVehicle(world, def) ? chainState().vehicle : null;
  if (def.type !== 'deliver' && def.type !== 'boat') return null;
  const v = chainState().vehicle;
  const p = hoofdspeler(world);
  if (!v || v.wrecked || v.disabled) return null;
  // the rondvaart is in the tour boat (the tourists are aboard), not your own
  if (p.inVehicle === v || meespelerInVoertuig(world, v)) return null;
  return v;
}

// #654: het statische deel van de missie-HUD alleen bij een sleutelwissel. #789: de sleutel hoort
// bij het pub-object zelf en niet bij dit bestand: een nieuw spel of een boot-load maakt een nieuwe
// pub (en een gastgroep zijn eigen pub) en moet de statische velden meteen krijgen, ook als index,
// fase en waypointstand toevallig gelijk zijn aan de vorige wereld. Een WeakMap houdt de sleutel
// missiestart.js: de hiërarchie van de actieve missie op dit moment (eerst instappen: nog geen klok en geen panelen)
function hierNu(world) {
  const st = chainState();
  const v = st.vehicle || null;
  if (v && !st.ingestapt && groepsActeurs(world).some((a) => a.inVehicle === v)) st.ingestapt = true;
  return startHierarchie({ voertuig: !!v, ingestapt: !!st.ingestapt, cinematic: isCinematicActive() });
}

// buiten de pub, zodat hij niet in snapshots of HUD-data belandt.
const pubStaticSigs = new WeakMap();
function syncPub(world) {
  const st = chainState();
  const def = st.defs[st.index];
  const pub = st.pub;
  pub.type = def.type;
  pub.label = def.label;
  pub.phase = st.phase;
  pub.timeLeft = st.phase === 'active' && Number.isFinite(st.timeLeft) && (!st.vehicle || st.ingestapt) ? st.timeLeft : null; // missiestart.js: de klok pas in beeld na het instappen
  { const sg = st.phase === 'active' && def.stages ? def.stages[st.stageIndex] : null; pub.lateInstap = lateInstapVoor({ type: def.type, stageKind: sg && sg.kind, timer: pub.timeLeft != null, race: !!st.race }); } // mag een laatkomer nog meedoen? (samen spelen, #452)
  pub.code = missionCode(st.index);
  pub.index = st.index;
  // de id van deze opdracht als groep (samen spelen, #452): dezelfde sleutel als coopmeedoen.js, zodat elke groep zijn eigen stand houdt
  pub.id = `${st.index}|${def.label || ''}`.slice(0, 48);
  pub.total = st.defs.length;
  const board = st.phase === 'active' ? vehicleToBoard(world, def) : null;
  const staticKey = pubStaticKey(st, def, board);
  const staticDue = pubStaticSigs.get(pub) !== staticKey;
  if (staticDue) {
    pubStaticSigs.set(pub, staticKey);
    pub.samen = missieStatus(def); // werkt de opdracht al samen? (coopstatus.js)
    pub.triggerRadius = def.triggerRadius || TRIGGER_RADIUS;
  }
  let target;
  if (st.phase !== 'active' || def.type === 'stunt') target = def.start;
  else if (board) target = board;
  else if (def.type === 'deliver') target = chainState().stuntPhase ? def.stunt.center : nextStop(def) || def.dest;
  else if (def.type === 'fatbike') target = lanes.laneTarget(def, chainState().notesSaid);
  else if (def.type === 'stages') target = stageMarker(world, def);
  // past the last waypoint (the last pub's toast plays before the outro): the last one
  else target = def.waypoints[Math.min(st.wpIndex, def.waypoints.length - 1)];
  if (target) {
    pub.marker.x = target.x;
    pub.marker.y = target.y;
    pub.marker.z = Number.isFinite(target.z) && def.type === 'stages' && st.phase === 'active' ? target.z : null;
  }
  pub.distanceToMarker = afstandMeespeler(world, pub.marker.x, pub.marker.y);
  pub.armed = !!st.armed;
  pub.stunt = (def.type === 'stunt' || chainState().stuntPhase) && st.phase === 'active' ? stuntStatus() : null;
  if ((def.type === 'checkpoint' || def.type === 'boat') && staticDue) {
    pub.wpIndex = def.waypoints.slice(0, st.wpIndex).filter((wp) => !wp.via).length;
    pub.wpTotal = def.waypoints.filter((wp) => !wp.via).length;
  }
  if (st.race && st.phase === 'active') {
    const r = raceStandings(st.race);
    pub.racePos = r.position;
    pub.raceTotal = r.total;
  } else {
    pub.racePos = null;
    pub.raceTotal = null;
  }
  const active = st.phase === 'active';
  if (def.type === 'fatbike' && active) {
    pub.fatbikeHits = st.fatbikeHits;
    pub.fatbikeMaxHits = null;
  }
  const rv = def.type === 'boat' && active ? rondvaartStatus() : null;
  pub.happiness = rv ? rv.joy : null;
  pub.bumps = rv ? rv.bumps : null;
  const r = active ? st.run : null;
  pub.damage = r ? Math.round(r.damage) : null;
  pub.vehicleDamage = r && r.vehicleUsed ? Math.round(r.vehDamage) : null;
  pub.cargo = r && def.fragile ? Math.round(cargoLeft(def)) : null;
  pub.eggLimit = active && def.eggs && st.stageIndex >= def.eggs.from ? eggLimitKmh(def) : null;
  pub.eggKmh = pub.eggLimit ? Math.round(eggSpeedKmh(st.eggPrev)) : null;
  // #987: het aantal heel gebleven eieren voor de regelwidget (de meter is een percentage; zonder eierental 100 stuks)
  pub.eggsTotaal = pub.eggLimit ? (def.eggs.count || 100) : null;
  pub.eggsHeel = pub.eggLimit && st.eggs != null ? Math.round(st.eggs / 100 * pub.eggsTotaal) : null;
  pub.eggsVracht = pub.eggLimit ? eggVracht(def) : null; // V3c: M28 rijdt dozen, M09 eieren
  // AAA M10: hoever de achtervolgende limo achter je zit (de afstandsmeter van de HUD); null zonder limo
  const limoS = active && st.stage && st.stage.limo && !st.stage.lost && Number.isFinite(st.stage.limoD) ? st.stage : null;
  pub.limoAfstand = limoS ? Math.round(limoS.limoD) : null;
  pub.limoHoek = limoS && Number.isFinite(limoS.limoHoek) ? limoS.limoHoek : 0;
  pub.progressText = rv ? (board ? 'Stap in de rondvaartboot' : boatProgressText(rv)) : active ? progressText(world, def, pub) : null;
  const race = st.race && active ? raceStandings(st.race) : null;
  world.race = race ? {
    pos: race.position, total: race.total, finished: race.finished,
    elapsed: r ? r.elapsed : 0, remaining: st.timeLeft,
    checkpoint: pub.wpIndex, checkpoints: pub.wpTotal,
    phase: st.race.phase, bikes: !!st.race.bikes,
  } : null;
  pub.raceHud = (def.type === 'checkpoint' || def.type === 'boat') && st.phase === 'active' ? raceHud(st, pub) : null;
  // the car races (KEI-week and the ringweg) get the race loop; not the kroegentocht on foot
  pub.raceMusic = def.type === 'checkpoint' && !def.onFoot && st.phase === 'active';
  if (staticDue) {
    pub.remainingWaypoints =
      (def.type === 'checkpoint' || def.type === 'boat') && st.phase === 'active' && !board
        ? upcomingWaypoints(def, st.wpIndex).map((wp) => ({ x: wp.x, y: wp.y }))
        : (active && st.posten ? postenWaypoints(st, st.stageIndex) : []); // Samen spelen (#983): de andere open posten
  }
  world.mission = pub;
}

// The Diepenring loop has a guidance point every ~70 m: show those up to the
// checkpoint after next rather than dots all round the city.
function upcomingWaypoints(def, wpIndex) {
  const rest = def.waypoints.slice(wpIndex + 1);
  if (def.type !== 'boat') return rest;
  let real = def.waypoints[wpIndex] && !def.waypoints[wpIndex].via ? 1 : 0;
  const out = [];
  for (const wp of rest) {
    out.push(wp);
    if (!wp.via && ++real >= 2) break;
  }
  return out;
}

// Everything the race HUD shows for a checkpoint run (races, kroegentocht,
// rondvaart): position against the other racers, running time, time left,
// checkpoints and the best time from the lifetime records.
function raceHud(st, pub) {
  const rec = getMissionRecord(st.index);
  return {
    pos: pub.racePos || null,
    total: pub.raceTotal || null,
    elapsed: st.run ? st.run.elapsed : 0,
    timeLeft: Math.max(0, st.timeLeft),
    cp: Math.min(pub.wpTotal, (pub.wpIndex || 0) + 1),
    cpTotal: pub.wpTotal,
    lap: st.race ? 1 : null,
    laps: st.race ? 1 : null,
    best: rec && rec.best != null ? rec.best : null,
  };
}

function nextStop(def) {
  return def.stops && chainState().stopIndex < def.stops.length ? def.stops[chainState().stopIndex] : null;
}

// Live counter line for the HUD (races and checkpoint runs keep the HUD's
// own position/checkpoint text).
function progressText(world, def, pub) {
  if (def.type === 'deliver') {
    if (vehicleToBoard(world, def)) return `Stap in ${def.vehicleName || 'de auto'}`;
    if (chainState().stuntPhase) {
      const s = stuntStatus();
      return s ? `Stunt op de Grote Markt · punten ${s.score}/${s.target}${s.combo > 1 ? ` · reeks x${s.combo}` : ''}${pub.vehicleDamage != null ? ` · schade ${pub.vehicleDamage}%` : ''}` : 'Rij naar de Grote Markt';
    }
    const stop = nextStop(def);
    const to = def.destName || 'de bestemming';
    const bits = [stop ? `Eerst naar ${stop.name}` : def.stops ? `Door naar ${to}` : `Rij naar ${to}`];
    if (def.fragile) bits.push(`${def.fragile.label} ${pub.cargo ?? 100}% heel`);
    else if (pub.vehicleDamage != null) bits.push(`Schade ${pub.vehicleDamage}%`);
    return bits.join(' · ') || null;
  }
  if (def.type === 'fatbike' && lanes.dodgeStatus()) return lanes.dodgeStatus();
  if (def.type === 'fatbike') return `Geschept: ${chainState().fatbikeHits || 0} · Gezondheid ${Math.max(0, Math.round(world.health))}%`;
  if (def.type === 'stages') return stageProgressText(world, def);
  if (def.type === 'stunt') {
    const s = stuntStatus();
    if (!s) return null;
    if (!hoofdspeler(world).inVehicle) return `Stap in de Escapade · punten ${s.score}/${s.target}`;
    return `Punten ${s.score}/${s.target}${s.combo > 1 ? ` · reeks x${s.combo}` : ''}`;
  }
  return null;
}

function boatProgressText(rv) {
  const mood = rv.joy >= 80 ? 'blij' : rv.joy >= 55 ? 'tevreden' : rv.joy >= 30 ? 'nerveus' : 'paniek';
  const wiebe = rv.wiebeDist != null ? ` · Wiebe ${rv.wiebeDist} m` : '';
  return `Toeristen ${rv.joy}% ${mood}${wiebe}`;
}

// The car/boat stays in the world after the mission, but as ordinary
// traffic that the population managers may despawn.
function releaseMissionVehicle(world) {
  removeTow();
  disposeConvoy(world, chainState().convoy);
  chainState().convoy = null;
  hideBake();
  stopRondvaart(world, 'mission');
  dropPursuer(world);
  disposeLight();
  if (chainState().storyBoat) {
    const sb = chainState().storyBoat;
    chainState().storyBoat = null;
    sb.missionCar = false;
    const i = world.vehicles.indexOf(sb);
    if (i >= 0 && hoofdspeler(world).inVehicle !== sb) world.vehicles.splice(i, 1);
  }
  disposeFjordTrain(world);
  disposeHeist();
  releasePlaneStage(world);
  if (chainState().skutsje) {
    const i = world.vehicles.indexOf(chainState().skutsje);
    if (i >= 0 && chainState().skutsje.driver !== 'player') world.vehicles.splice(i, 1);
    chainState().skutsje = null;
    clearSkutsjeSail();
  }
  const chased = chainState().stage && chainState().stage.target;
  if (chased && chased.chaseTarget) { chased.missionCar = false; chased.chaseTarget = false; chased.chaseDodge = false; chased.aiOpts = null; }
  lanes.releaseLaneBikes(world);
  lanes.releaseCrowd();
  aaaOpruimen(world);
  opruimToastSet();
  stopStunt(world);
  chainState().stuntPhase = false;
  if (chainState().soloHold) { chainState().soloHold = false; world.companionHold = null; }
  if (chainState().race) {
    disposeRace(world, chainState().race);
    chainState().race = null;
  }
  const v = chainState().vehicle;
  if (!v) return;
  v.missionCar = false;
  if (v.isBoat) v.waterPoly = waterPolyAt(world.map, v.x, v.y);
  chainState().leftover = v;
  chainState().vehicle = null;
}

// def.handBack: a borrowed car or boat goes back to its owner once the
// mission is passed, and you go on on foot (rideFirst points at your own).
//   drive  the owner gets in and drives off as traffic (H1: Berend)
//   park   it stays put, locked, and goes once you are out of sight (H7, H8)
//   moor   the tour boat stays at the quay, locked; you step ashore at the start (H13)
const HANDBACK_GONE_M = 120;

function handBack(world, def, v) {
  const p = hoofdspeler(world);
  const how = def.handBack.how;
  if (!world.vehicles.includes(v) || v.wrecked || v.sinking) return;
  if (p.inVehicle === v) {
    if (how === 'moor') {
      v.driver = null; v.speed = 0; v.throttle = 0;
      p.inVehicle = null; p.water = null; p.swimming = false; p.climb = null;
      p.x = def.start.x; p.y = def.start.y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; p.gz = 0;
      const c = world.companion;
      if (c && c.inVehicle === v) { v.passenger = null; c.inVehicle = null; c.x = p.x + 1; c.y = p.y; c.water = null; c.swimming = false; }
      warpGasten(world, p, { alleen: (l) => l.inVeh === v }); // gasten in de afgemeerde boot stappen mee uit (groepwarp.js)
    } else p.exitVehicle(world.map, world);
  }
  v.missionCar = false;
  v.speed = 0;
  // somebody else's: locked until it drives off or goes
  v.driver = 'owner';
  chainState().handBack = { v, how, say: def.handBack.say, t: 0 };
  chainState().afoot = true;
}

function updateHandBack(dt, world) {
  const hb = chainState().handBack;
  if (!hb) return;
  const v = hb.v;
  if (!world.vehicles.includes(v) || v.wrecked) { chainState().handBack = null; return; }
  if (hb.t < 1.2) {
    if (isCinematicActive()) return;
    hb.t += dt;
    if (hb.t < 1.2) return;
    world.addMessage(hb.say, 4.5, { kind: 'missie' });
    if (hb.how === 'drive') {
      v.driver = null;
      if (attachToNearestRoad(v, world.map)) { chainState().handBack = null; return; }
      v.driver = 'owner';
    }
  }
  const p = hoofdspeler(world);
  if (dist(v.x, v.y, p.x, p.y) > HANDBACK_GONE_M) {
    const i = world.vehicles.indexOf(v);
    if (i >= 0) world.vehicles.splice(i, 1);
    if (chainState().leftover === v) chainState().leftover = null;
    chainState().handBack = null;
  }
}

// Where to fetch your own transport before the story's next place: after a
// hand-back (you are on foot), or for a step that needs a car of yours
// (need 'car': r-tuning; 'racecar': H9). { x, y, name } or null.
export function rideFirst(world, need = null) {
  if (!chainState()) return null;
  const p = hoofdspeler(world);
  const fits = need === 'racecar' ? (v) => rideOk(world, 'racecar', v) : need === 'car' ? isCarRide : (v) => !v.isBoat && !v.isHeli;
  if (p.inVehicle && fits(p.inVehicle)) { chainState().afoot = false; return null; }
  if (!need && (!chainState().afoot || p.inVehicle)) return null;
  let best = null, bd = Infinity;
  for (const v of world.vehicles) {
    if (!(v.isHeroCar || v.playerOwned) || v.missionCar || v.wrecked || v.sinking || v.driver || !fits(v)) continue;
    const d = dist(v.x, v.y, p.x, p.y);
    if (d < bd) { bd = d; best = v; }
  }
  if (best && !best.homeStored) return { x: best.x, y: best.y, name: best.isHeroCar ? 'de Escapade' : 'je eigen vervoer' };
  const atHome = best || (need === 'racecar' ? ownedCarTops().some((c) => isRaceCar(c.name, c.top)) : true);
  const g = atHome ? getHomeGarageForRender()[0] : null;
  return g ? { x: g.x, y: g.y, name: 'je garage thuis' } : null;
}

function removeLeftover(world) {
  const v = chainState().leftover;
  chainState().leftover = null;
  if (!v || v.driver === 'player' || v.passenger || v.isHeroCar || v.playerOwned) return;
  const i = world.vehicles.indexOf(v);
  if (i >= 0) world.vehicles.splice(i, 1);
}

// How far the Tammo/Tessa story has got for mission i: normally i itself,
// lower when missions were played out of order.
function storyStage(i) {
  const k = MISSION_STORY_ORDER.indexOf(i);
  const prior = k >= 0 ? MISSION_STORY_ORDER.slice(0, k) : [...chainState().completed].filter((j) => j !== i);
  if (prior.every((j) => chainState().completed.has(j))) return i;
  return Math.max(0, Math.min(i - 1, prior.filter((j) => chainState().completed.has(j)).length));
}

// Berend fines scratches; intact fragile cargo earns a bonus.
function rewardAdjust(def, base) {
  const r = chainState().run;
  if (!r) return { amount: 0, text: '' };
  if (def.scratchFine && r.vehDamage >= 1) {
    const fine = Math.min(Math.round(base * 0.75), Math.round(r.vehDamage * def.scratchFine));
    return { amount: -fine, text: ` (€${fine} ingehouden voor krassen)` };
  }
  if (def.fragile) {
    const bonus = Math.round(cargoLeft(def) * 1.5);
    return bonus > 0 ? { amount: bonus, text: ` en €${bonus} bonus voor heel decor` } : { amount: 0, text: '' };
  }
  return { amount: 0, text: '' };
}

// the jury's tier: the baking score, one level lower when both answers to the jury were wrong
function juryTier() {
  const order = ['top', 'goed', 'mager'];
  let i = order.indexOf(chainState().bakeTier || 'goed');
  if (chainState().tags && chainState().tags.has('fout1') && chainState().tags.has('fout2')) i = Math.min(2, i + 1);
  return order[i];
}

// V3e (#1460): def.echoRows is een lijst groepen { tag: [label, tekst] }; per groep komt de eerste keuze die eerder in het
// verhaal werd onthouden ('keuze:<tag>', def.remember) als regel op de uitslag. Geen geld en geen vertakking: de keuze klinkt alleen door.
export function echoRows(def, on) {
  const out = [];
  for (const groep of (def && Array.isArray(def.echoRows) ? def.echoRows : [])) {
    const hit = Object.keys(groep || {}).find((tag) => on(tag));
    if (hit && Array.isArray(groep[hit])) out.push(groep[hit]);
  }
  return out;
}

// what a choice or the baking score added to the reward: { amount, text, rows }
function consequenceAdjust(def) {
  let amount = 0;
  const rows = [];
  if (def.bakeBonus && chainState().bakeTier) {
    const tier = juryTier();
    amount += def.bakeBonus[tier] || 0;
    if (def.bakeRows && def.bakeRows[tier]) rows.push(def.bakeRows[tier]);
  }
  for (const tag of chainState().tags || []) {
    amount += (def.tagAdjust && def.tagAdjust[tag]) || 0;
    if (def.tagRows && def.tagRows[tag]) rows.push(def.tagRows[tag]);
  }
  rows.push(...echoRows(def, choiceOn));
  return { amount, text: amount ? (amount > 0 ? ` en €${amount} bonus` : ` (€${-amount} ingehouden)`) : '', rows };
}

function succeed(world, def) {
  const i = chainState().index;
  const mee = gastStartMee(world); // een gast startte deze opdracht: alleen met zijn eigen J telt de gastheer mee (#452)
  // #664: een haalbare tijd is een medaille-eis, geen fail-state. Binnen de tijd komt de tag 'snel' bij de
  // keuzetags, zodat de uitslag hem als regel en bonus toont (def.tagRows/def.tagAdjust, net als een keuze).
  if (mee && def.medalTime && chainState().run && chainState().run.elapsed <= def.medalTime) {
    (chainState().tags = chainState().tags || new Set()).add('snel');
  }
  chainState().checkpoints.delete(i);
  chainState().retry = null;
  stopTalk();
  // a replay pays the klusloon; the first pass the full reward
  const replay = chainState().completed.has(i);
  const volle = scaleIncome(replay ? klusloon(def.reward, def) : def.reward); // #1169: Beloning van missies (Standaard: 1)
  // #591: a heist stage the player skipped with O (skipHeistStage) pays half, like a story skip
  const base = def.heist && chainState().heistSkip ? skipReward(volle) : volle;
  closeChoice();
  closeTiming();
  // choices that matter later in the story (M23's ally, read again in M26)
  if (mee && def.remember && storyMod) for (const tag of def.remember) if (chainState().tags && chainState().tags.has(tag)) storyMod.rememberStoryChoice(tag);
  const tip =def.type === 'boat' ? rondvaartTip() : 0;
  const adj = rewardAdjust(def, base);
  const cons = consequenceAdjust(def);
  const rewardRuw = Math.max(0, base + tip + adj.amount + cons.amount);
  // 1+1=3 (#492): de groep groeit, iedereen verdient meer. De gastheer telt mee als hij
  // zelf meespeelde; keek hij toe, dan telt alleen het aantal gasten.
  const deeln = world.coopGroepDeelnemers ? world.coopGroepDeelnemers(world.mission.id) : [0];
  const aantal = deeln.filter((s) => s !== 0).length + (mee ? 1 : 0);
  const reward = metGroepsbonus(rewardRuw, aantal);
  const bonus = reward - rewardRuw;
  const reason = def.type === 'boat' ? rondvaartOutro() : def.outro || def.label;
  // Tegen elkaar (#438): de buit van de kraak gaat naar wie het meest deed, niet gelijk over iedereen.
  // 'Samen' (en alleen) betaalt precies zoals voorheen; de gastheer krijgt in 'tegen' zijn eigen deel en
  // elke gast het zijne met het gewone coopDeel per plek, dus met dezelfde gebeurtenis-id's en nooit twee keer.
  const buit = def.heist ? heistBuit(world, reward) : null;
  // alleen echt tegen elkaar als de gastheer zelf in de verdeling zit; anders de gewone uitbetaling
  const tegen = !!(buit && buit.modus === 'tegen' && Object.prototype.hasOwnProperty.call(buit.geld, 0));
  const hostDeel = tegen ? (buit.geld[0] || 0) : reward;
  if (!tegen) {
    if (mee) { noteMoney('Missies'); world.money += reward; }
    // Parallelle verhalen (#1460): de opdracht van een gastgroep betaalt zijn eigen groep (het register van de opdracht van de gastheer kent haar niet)
    if (world.coopDeel) world.coopDeel(reward, { groepsbasis: rewardRuw, groepsn: aantal, ...(chainState(world) && chainState(world).groepKeten && world.mission && world.mission.id ? { opdracht: world.mission.id } : null) }); // samen spelen (#365): de meespelende gasten krijgen hun deel, ook als de gastheer toekijkt
    if (world.coopUitslag) world.coopUitslag(true, def.label, '', reward); // en horen dat het gelukt is (#371)
  } else {
    if (mee) { noteMoney('Missies'); world.money += hostDeel; }
    if (world.coopDeel) for (const { slot, bedrag } of buitDelen(buit)) if (slot !== 0) world.coopDeel(bedrag, { slots: [slot] });
    // elke gast hoort zijn eigen bedrag uit de uitbetaling zelf (#448); de uitslag noemt geen deel dat
    // niet voor iedereen hetzelfde is
    if (world.coopUitslag) world.coopUitslag(true, def.label, '', 0);
  }
  if (mee) {
    world.stats.missionsDone++;
    if (def.heist) world.stats.heistsDone++; // #818: Kiekdoar ziet een geslaagde overval
    world.addMessage(`${def.label} geklaard! ${replay ? 'Klusloon ' : ''}+€${base}${tip ? ` en €${tip} fooi` : ''}${adj.text}${cons.text}`, 4);
    toonNasleep(world, def); // AAA akte 3 en 4: wat er daarna gebeurt (alleen tekst)
    if (def.side && !replay && storyMod && storyMod.markStoryFlag) { // #1621: een zijverhaal laat een ding achter in je verzameling, per speler
      const z = zijdingToekennen(def.id || def.mid, (v) => storyMod.storyFlag(v), (v) => storyMod.markStoryFlag(v));
      if (z.nieuw) { world.addMessage(`Nieuw in je verzameling: ${z.ding.naam}`, 4); world.addMessage(`${z.ding.bericht.van}: ${z.ding.bericht.tekst}`, 5, { kind: 'missie' }); }
    }
    if (tegen) world.addMessage(`Tegen elkaar: jouw deel van de buit is €${hostDeel}${buit.winnaar === 0 ? '. De grootste buit was van jou.' : '.'}`, 4);
    // AAA slot (akte 5 en 6): een finale krijgt een groot slotakkoord en een nasleep van een paar regels; alleen beeld en geluid bij deze speler
    if (def.slotSting) { try { stingen.push(world, def.slotSting); } catch (e) { /* een sting mag de afloop nooit raken */ } }
    if (Array.isArray(def.nasleep)) for (const t of def.nasleep) world.addMessage(t, 5, { kind: 'missie' });
    if (bonus > 0) {
      // #685: dezelfde basis en factor als de gast ziet, met het totaal erbij; de uitleg van 1+1=3
      // staat één keer bij de eerste gedeelde beloning
      const uitleg = !world.groepsbonusUitleg ? (world.groepsbonusUitleg = true, '. ' + GROEPSBONUS_UITLEG) : '';
      world.addMessage(`Groepsbonus: ${bonusDelen(rewardRuw, aantal, reward).tekst} (${aantal} spelers)${uitleg}`, 3);
    }
    const stats = runStats(world, def);
    // what the mission cost on the way (Het Loket: the entry fee), so the card is honest about a reward of 0
    if (def.costRow && !replay) stats.push(def.costRow);
    if (!replay) stats.push(...consequenceAdjust(def).rows);
    if (def.side && !replay) stats.push(...zijRijen(def.id || def.mid)); // #1621: wat het verhaal bleek te zijn en wat er daarna veranderde
    const nasleep = slotRij(def.label); // de nasleep: wie reageert, onder de beloning
    if (nasleep) stats.push(nasleep);
    if (def.dodge && chainState().dodge) stats.push(...slotLines(chainState().dodge, 'host').slice(1)); // M08: de koerier na een val
    // a flawless run earns the highest compliment there is (flavour.js has an NPC say it too)
    const r = chainState().run;
    if (r && r.hurt < 0.5 && (!r.vehicleUsed || r.vehDamage < 3) && (!r.racePos || r.racePos === 1)) {
      stats.push(['Oordeel', PERFECT_VERDICT]);
      world.lastPerfectRun = world.time;
    }
    playStoryOutro(world, i, { stage: storyStage(i), short: chainState().completed.has(i), reward: tegen ? hostDeel : reward, stats, reason, missie: def.label });
  } else {
    // de gastheer keek toe: de opdracht is klaar, maar zijn eigen verhaal, geld en vakpunten blijven waar ze waren (#452)
    world.addMessage(`${def.label} geklaard, zonder jou. Geen beloning of voortgang voor jou.`, 4);
  }
  const borrowed = def.handBack ? chainState().vehicle : null;
  // a replayed kraak has no train trip after it: their own clothes straight away
  if (def.heist && replay) setStoryOutfit(null);
  releaseMissionVehicle(world);
  if (borrowed) handBack(world, def, borrowed);
  if (mee) chainState().completed.add(chainState().index);
  chainState().run = null;
  chainState().index = nextOpenMission(i);
  sluitGastStart(world, mee); // keek de gastheer toe, dan springt zijn eigen keten terug naar waar hij was (#452)
  chainState().phase = 'idle';
  chainState().wpIndex = 0;
  disposeStageDressing(); // #963: ook de wachtkring gaat mee
  chainState().stage = null;
  if (mee) hooks.passed(world, i);
}

// achievementtracker.js after a medal run: the one-time bonus for each tier
// reached for the first time in this playthrough. Returns the amount paid.
export function payMedalBonus(world, i, medal) {
  const d = chainState() && chainState().defs[i];
  if (!d) return 0;
  const from = chainState().medalPaid[i] || 0;
  if (medal <= from) return 0;
  const bonus = scaleIncome(medalBonus(d.reward, from, medal)); // #1169
  chainState().medalPaid[i] = medal;
  if (bonus > 0) { noteMoney('Missies'); world.money += bonus; if (world.coopDeel) world.coopDeel(bonus); }
  return bonus;
}

// Bonus still to earn on mission i: [{ medal, amount }] for the tiers not yet paid.
export function medalBonusLeft(i) {
  const d = chainState() && chainState().defs[i];
  if (!d) return [];
  const out = [];
  for (let m = (chainState().medalPaid[i] || 0) + 1; m <= 3; m++) out.push({ medal: m, amount: scaleIncome(medalBonus(d.reward, m - 1, m)) }); // as payMedalBonus pays it (#1479)
  return out;
}

// After mission i: the next unfinished one in story order, else the next
// one after it (story.js may override with setNextMission).
function nextOpenMission(i) {
  const order = MISSION_STORY_ORDER;
  const open = order.find((j) => !chainState().completed.has(j));
  if (open != null) return open;
  const k = order.indexOf(i);
  return order[(k + 1) % order.length];
}

function fail(world, def, reason) {
  const pretty = reason ? reason[0].toUpperCase() + reason.slice(1) : def.label;
  const i = chainState().index;
  const mee = gastStartMee(world); // een opdracht van een gast die de gastheer niet meespeelt: geen verhaalgevolg voor hem (#452)
  if (mee) hooks.failed(world, i);
  if (mee) playStoryFail(world, i, { reason: pretty, stats: failureStats(runStats(world, def)), missie: def.label });
  if (world.coopUitslag) world.coopUitslag(false, def.label, pretty); // samen spelen (#371): de gasten horen het
  endInFailure(world, `${def.label} mislukt${reason ? ': ' + reason : ''}`);
  sluitGastStart(world, mee);
}

function endInFailure(world, text) {
  world.addMessage(text, failMessageSeconds(text));
  stopTalk();
  closeChoice();
  closeTiming();
  clearStoryProps();
  // H6 failed: out of the black again (startMission puts it back on)
  if (chainState().defs[chainState().index] && chainState().defs[chainState().index].heist) setStoryOutfit(null);
  if (world.pigeonMode) stopPigeonMode(world);
  // an aborted or skipped H15 must not leave the heli run flying on
  if (isHeliRunActive()) abortHeliRun();
  // and a failed, aborted or jumped-over M19 ride must not leave the player locked in the cab of the museum train
  if (chainState().stage) leaveRit(world, chainState().stage);
  dropPursuer(world);
  // release before the stage goes: releaseMissionVehicle reads stage.target to hand a chased vehicle back to traffic
  releaseMissionVehicle(world);
  disposeStageDressing(); // #963: ook de wachtkring gaat mee
  chainState().stage = null;
  chainState().phase = 'cooldown';
  chainState().armed = false;
  chainState().cooldownTimer = RETRY_COOLDOWN;
  chainState().wpIndex = 0;
  chainState().run = null;
  chainState().grace = null;
  chainState().resume = null;
  // #214: a retry prompt (Enter) brings you straight back instead of a long drive to the start
  chainState().retry = chainState().defs[chainState().index] && chainState().defs[chainState().index].start ? createRetryOffer(chainState().index, world.time) : null;
}

// A point `offset` metres along the road from p, towards whichever end has
// room, so the parked car doesn't spawn on top of the player at the marker.
function pointAlongRoad(road, p, offset) {
  const pts = road.pts;
  let seg = 0, t = 0, best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const cp = closestPointOnSegment(p.x, p.y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (cp.dist2 < best) { best = cp.dist2; seg = i; t = cp.t; }
  }
  const segLen = (i) => Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  let ahead = segLen(seg) * (1 - t), behind = segLen(seg) * t;
  for (let i = seg + 1; i < pts.length - 1; i++) ahead += segLen(i);
  for (let i = seg - 1; i >= 0; i--) behind += segLen(i);
  const dir = ahead >= behind ? 1 : -1;
  let left = Math.min(offset, Math.max(ahead, behind));
  let i = seg, x = p.x, y = p.y;
  while (left > 0 && i >= 0 && i < pts.length - 1) {
    const [tx, ty] = dir > 0 ? pts[i + 1] : pts[i];
    const d = Math.hypot(tx - x, ty - y);
    if (d >= left) { x += (tx - x) / d * left; y += (ty - y) / d * left; break; }
    left -= d; x = tx; y = ty; i += dir;
  }
  return { x, y };
}

function spawnMissionCar(world, def) {
  const at = pointAlongRoad(def.start.road, def.start, hoofdspeler(world).inVehicle ? 10 : 6);
  const car = spawnVehicleOnRoad(world.map, def.start.road, false, Math.random, false, false, at, false, def.vehicleModel ? { ...def.vehicleModel } : null);
  car.road = null;
  car.speed = 0;
  car.missionCar = true;
  return tagEntity(world, car, chainKey(world), groepSlots.get(chainKey(world)));
}

// a boat pose is usable when the hull is on water, at least 1.5 m clear of
// any building (houseboats), and there is ~8 m of free water ahead
function boatPoseClear(map, boat, x, y, a) {
  if (boatDryPoints(map, boat, x, y, a) > 0) return false;
  const c = Math.cos(a), s = Math.sin(a);
  const h = boat.model.len / 2 + 1.5, w = boat.model.wid / 2 + 1.5;
  const probes = [[h, 0], [-h, 0], [0, w], [0, -w], [h, w], [h, -w], [-h, w], [-h, -w], [h + 4, 0], [h + 8, 0]];
  for (const [lx, ly] of probes) {
    const px = x + lx * c - ly * s, py = y + lx * s + ly * c;
    if (map.buildingsNear(px, py, 1).some((bd) => pointInPolygon(px, py, bd.pts))) return false;
    if (Math.abs(ly) < 0.1 && lx > h && boatDryPoints(map, boat, px, py, a) > 2) return false;
  }
  return true;
}

// M11: Klaas' rubber boat (def.boatStart { x, y, angle }), the player's way over the water; gone once the mission is over
function spawnStoryBoat(world, def) {
  const b = def.boatStart;
  const boat = new Vehicle(b.x, b.y, b.angle, { ...BOAT_KINDS[b.kind || 'rubberboot'] });
  boat.isBoat = true;
  boat.missionCar = true;
  tagEntity(worldRef, boat, chainKey(worldRef), groepSlots.get(chainKey(worldRef))); // de groep van deze missie (storygroupslive.js)
  // the quay in the data is a guess of a few metres: the nearest pose with the whole hull on water and free water ahead
  const map = world.map;
  if (map && boatDryPoints(map, boat, boat.x, boat.y, boat.angle) > 0) {
    let best = null;
    for (let r = 0.5; r <= 40 && !best; r += 0.5) {
      for (let k = 0; k < 24 && !best; k++) {
        const x = b.x + Math.cos((k / 24) * Math.PI * 2) * r, y = b.y + Math.sin((k / 24) * Math.PI * 2) * r;
        for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) {
          if (boatPoseClear(map, boat, x, y, b.angle + da)) { best = { x, y, a: b.angle + da }; break; }
        }
      }
    }
    if (best) { boat.x = best.x; boat.y = best.y; boat.angle = best.a; }
  }
  if (map) ensureBoatValid(map, boat);   // (idem: nooit op een sloot of vijver)
  world.vehicles.push(boat);
  chainState().storyBoat = boat;
}

function spawnMissionBoat(def, map) {
  const b = def.boatAt;
  const boat = new Vehicle(b.x, b.y, b.angle, { ...(def.boatModel ? BOAT_KINDS[def.boatModel] : TOUR_BOAT) });
  boat.isBoat = true;
  boat.missionCar = true;
  // rondvaartBerth moors it alongside the quay; only if that spot touches the
  // shore after all, find the nearest pose with the whole hull on open water,
  // clear of houseboats and with free water ahead, towards the first waypoint
  if (map && boatDryPoints(map, boat, boat.x, boat.y, boat.angle) > 0) {
    const wp = def.waypoints && def.waypoints[0];
    const toWp = wp ? Math.atan2(wp.y - b.y, wp.x - b.x) : b.angle;
    let best = null;
    for (let r = 0.5; r <= 30 && !best; r += 0.5) {
      for (let k = 0; k < 24 && !best; k++) {
        const x = b.x + Math.cos((k / 24) * Math.PI * 2) * r, y = b.y + Math.sin((k / 24) * Math.PI * 2) * r;
        for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) {
          if (boatPoseClear(map, boat, x, y, toWp + da)) { best = { x, y, a: toWp + da }; break; }
        }
      }
    }
    if (best) { boat.x = best.x; boat.y = best.y; boat.angle = best.a; }
  }
  if (map) ensureBoatValid(map, boat);   // aan een kade of op een vaarweg, niet op een sloot (boatspots.js)
  return boat;
}

// #497: de fatbike-lanes en de kroegencrowd staan in missionlanes.js; de missieketen geeft zijn staat mee.

// the dev cheat starts a lazyStart mission without road data (the tiles may not stream in headless)
let forceStart = false;
// F3c (#1485): de eigen klok van een stap (goto + limit: de noordwal van M20, de poort van M30, de bruggen van M17) volgt de
// moeilijkheid en de hulp zoals de klok van de hele missie: Ontspannen geeft 35% meer tijd, Uitdagend 15% minder, de verhaalmodus geen klok.
export function stageLimit(st) {
  if (!st || !(st.limit > 0)) return Infinity;
  if (storyModeOn()) return Infinity;
  return scaleTimeLimit(assistTime(st.limit), cleanDifficulty(getSettings().difficulty));
}

function startMission(world, def) {
  removeLeftover(world);
  // S8c (#1484): een gesprek van daarvoor (de wandelscène van de verhuizing, h1x-flat) liep door in de stunt van M01 ("De mosterd is van
  // Oma" onder de stuntpunten). Een missie begint met een schone lei: haar eigen intro en talk komen hieronder.
  stopTalk();
  dropStoryCards(); // F3c (#1485): ook de verhaaltekst van daarvoor op de telefoon (de Kletsmaar-melding "laatste dozen")
  chainState().tags = new Set();
  chainState().posten = null; // Samen spelen (#983): de posten van een vorige poging tellen niet mee
  chainState().bakeTier = null;
  // #591: a new attempt starts without a skip from an earlier one
  chainState().heistSkip = false;
  chainState().heistSkipStage = false;
  // a start out in the province has no road data until the player is there (the tiles stream in): find the road now
  if (def.lazyStart && !def.start.road && !forceStart) {
    const spot = roadSpot(world.map, def.start.x, def.start.y, true);
    if (spot.road) Object.assign(def.start, spot);
    else {
      // no road loaded here (yet): try again in a moment instead of starting without a vehicle.
      // Stay armed (#591): the player does exactly what the message asks - wait here - so after the
      // cooldown the trigger tries again and the mission starts as soon as the road streams in.
      world.addMessage('De weg hier wordt nog geladen. Even wachten…', 3, { key: 'missie-lazy-wacht' });
      chainState().phase = 'cooldown'; chainState().cooldownTimer = RETRY_COOLDOWN;
      return;
    }
  }
  waarschuwVoorStart(world, 'missie', def.id, missieStatus(def)); // samen spelen: een melding als dit nog niet (helemaal) samen werkt; de start gaat door
  chainState().afoot = false;
  chainState().phase = 'active';
  chainState().ingestapt = false; // missiestart.js: de klok wacht tot iemand van de groep in het missievoertuig zit
  chainState().timeLeft = storyModeOn() ? Infinity : (scaleTimeLimit(assistTime(def.timeLimit), cleanDifficulty(getSettings().difficulty)) ?? Infinity); // #800; #1169: verhaalmodus kent geen tijdslimiet
  chainState().wpIndex = 0;
  chainState().stopIndex = 0;
  chainState().stopT = 0;
  chainState().cargoWarn = 100;
  chainState().boarded = false;
  chainState().hintAt = -Infinity;
  chainState().run = { elapsed: 0, kills: killCount(world), hp: world.health + world.armor, hurt: 0, damage: 0, veh: null, vehHp: 100, vehDamage: 0, vehicleUsed: false };
  chainState().windowT = 0;
  chainState().windowExtended = false;
  chainState().windowKey = -1;
  chainState().clockRate = 1;
  chainState().stuntPhase = false;
  chainState().beats = {};
  chainState().momentDone = false;
  chainState().hijacked = false;
  chainState().finishPending = false;
  // the kraak: both in black, whoever bought it (off again on the train, stationtravel.js)
  // (any other mission: the train was skipped somehow, so their own clothes again)
  setStoryOutfit(def.heist ? 'incognito' : null);
  // F3c (#1485): een nachtmissie (def.night: het uur) begint in het donker. Is het nog licht, dan springt de klok vooruit naar dat uur,
  // zoals de scènes van M11 (clockTo) en de split van M16 dat doen; is het al donker, dan blijft de klok staan. Overdag is altijd vóór
  // het uur van dezelfde nacht, dus de klok gaat nooit terug.
  if (def.night != null && typeof world.clock === 'number' && !isNight(world)) { if (missionHour(world, def.night, chainKey(world), groepSlots.get(chainKey(world)))) { world.clock = def.night; world.klokGezet = true; } refreshDayNight(world); }
  if (def.solo) {
    // the companion stays where the mission starts (H16: Tammo with the klomp)
    const p0 = hoofdspeler(world);
    world.companionHold = { x: p0.x + Math.cos(p0.angle + 2) * 1.6, y: p0.y + Math.sin(p0.angle + 2) * 1.6, face: p0.angle, pose: 'phone' };
    chainState().soloHold = true;
  }
  if (def.type === 'stunt') {
    startStunt(world, stuntOpts(def));
    bringHeroCar(world, def);
  } else if (def.type === 'deliver' && def.start.road) {
    chainState().vehicle = spawnMissionCar(world, def);
    world.vehicles.push(chainState().vehicle);
    // M01 of the new arc: the stunt first, in the bakkie, then the delivery
    if (def.stunt) { startStunt(world, stuntOpts(def)); chainState().stuntPhase = true; }
  } else if (def.type === 'boat') {
    chainState().vehicle = spawnMissionBoat(def, world.map);
    world.vehicles.push(chainState().vehicle);
    startRondvaart(world, chainState().vehicle);
  } else if (def.type === 'fatbike') {
    lanes.startLane(world, def);
    startEindAankleding(world, def);
  } else if (def.type === 'stages') {
    if (typeof def.snapSpots === 'function') def.snapSpots(world.map, def); // #1035: plekken van de missierekwisieten vallen terug op de dichtstbijzijnde vrije plek
    if (def.vehicle === 'car' && def.snapStart && !def.start.road) {
      const rs = roadSpot(world.map, def.start.x, def.start.y, true);
      if (rs && rs.road) def.start = { ...rs };
    }
    if (def.heroCar) {
      // act 5: the Escapade (the snackwagen) waits at the start of the mission
      chainState().vehicle = heroCarTo(world, def.start) || (def.start.road ? spawnMissionCar(world, def) : null);
      if (chainState().vehicle && !world.vehicles.includes(chainState().vehicle)) world.vehicles.push(chainState().vehicle);
    } else if (def.vehicle === 'car' && def.start.road) {
      chainState().vehicle = spawnMissionCar(world, def);
      world.vehicles.push(chainState().vehicle);
      if (def.tow) attachTow(chainState().vehicle); // #1342: de pinautomaat staat op een aanhanger achter de bus
    }
    if (def.boatStart) spawnStoryBoat(world, def);
    // akte 4 (Open, dicht): a boat at the start of a stages mission, `boatAt` { x, y, angle }, `boatModel` a BOAT_KINDS key
    if (def.boatAt) {
      chainState().vehicle = spawnMissionBoat(def, world.map);
      world.vehicles.push(chainState().vehicle);
    }
    disposeStageDressing(); // #963: ook de wachtkring gaat mee
    chainState().stage = null;
    chainState().stageIndex = -1;
    chainState().stagePending = true;
    // #213: a retry picks up at the last checkpoint stage, not at stage 0
    const cp = chainState().checkpoints.get(chainState().index);
    chainState().resume = cp && !chainState().completed.has(chainState().index) && checkpointUsable(def, cp) ? cp : null;
    if (!chainState().resume) chainState().checkpoints.delete(chainState().index);
  } else if (def.race === 'ring') {
    // the full ringweg is ~17.5 km: tuned-up race cars keep a lap near six minutes
    chainState().race = createRace(world, RING_ROUTE, RING_CHECKPOINTS, { topScale: 1.35, accelScale: 1.3, band: 320, jelle: true });
  } else if (def.race === 'kei') {
    chainState().race = createRace(world, KEI_ROUTE, KEI_CHECKPOINTS, { bikes: true, band: 70 });
    if (def.ownBike) companionOwnBike(world);
  }
  if (def.crowds) lanes.spawnCrowds(world, def);
  // G41: a tocht and M01's drive pick up at their last step too (resumeRunFromCheckpoint, once the intro is gone)
  if (def.type !== 'stages') {
    const cp = chainState().checkpoints.get(chainState().index);
    chainState().resume = cp && !chainState().completed.has(chainState().index) && checkpointUsable(def, cp) ? cp : null;
    if (!chainState().resume) chainState().checkpoints.delete(chainState().index);
  }
  aaaStart(world, def); // aankleding en regelkaart van een missie zonder stappen (lokaal beeld)
  const i = chainState().index;
  const code = missionCode(i);
  // Ensure every act bundle needed for this mission's script/talk/radio scenes is loading.
  const missionSceneIds = [];
  if (def.talk && def.talk.ids) missionSceneIds.push(...def.talk.ids);
  for (const s of def.stages || []) {
    if (s.script && s.script.ids) missionSceneIds.push(...s.script.ids);
    if (s.scriptTier) for (const ids of Object.values(s.scriptTier)) missionSceneIds.push(...ids);
    if (s.scriptIf) for (const q of s.scriptIf) if (q.ids) missionSceneIds.push(...q.ids);
    if (s.talk && s.talk.ids) missionSceneIds.push(...s.talk.ids);
    if (s.radioScript && s.radioScript.ids) missionSceneIds.push(...s.radioScript.ids);
    if (s.swarm && s.swarm.script && s.swarm.script.ids) missionSceneIds.push(...s.swarm.script.ids);
  }
  if (missionSceneIds.length) ensureStoryForScenes(missionSceneIds);
  const kicker = def.side ? 'Zijmissie' : 'Missie';
  const title = def.label;
  const objective = chainState().vehicle || def.dest || (def.waypoints && def.waypoints[0]) || def.start;
  const shown = playStoryIntro(world, i, { stage: storyStage(i), short: chainState().seen.has(i), kicker, title, target: objective });
  // scenevehicle.js: na de intro zit de speler in het voertuig van de missie (Berends bakkie), zijn oude voertuig blijft geparkeerd
  const naRegel = shown ? regelVoor(missionCode(i), 'intro') : null;
  armNaScene(null);
  if (naRegel) armNaScene(naRegel, (w) => ({ huidig: hoofdspeler(w).inVehicle || null, missie: chainState().vehicle || null }));
  if (!shown) {
    const who = speakerName(world);
    playMissionIntro(world, { kicker, title: `Missie: ${title}`, lines: (def.intro || []).map((text) => ({ speaker: who, text })), objective });
  }
  // H13: after the intro on the quay, a shot of the boat with the two of them aboard
  if (def.type === 'boat' && chainState().vehicle) playRondvaartBoarding(world, chainState().vehicle);
  if (def.say) world.addMessage(def.say, 5);
  // the new story: the remarks between the pair while a lane or delivery mission runs (stages carry their own talk)
  if (def.talk) playTalkScenes(def.talk.ids, def.talk, { id: `${def.label}:talk`, delay: def.talk.delay || 1 });
  chainState().seen.add(i);
}

// H5: the race is one bike each. The companion gets off the player's bike and
// stays by the start (it is also the finish) for the race; in the all-green
// moment (playEyeContact) she comes the other way on her own bike.
function companionOwnBike(world) {
  const c = world.companion;
  if (!c || c.state === 'dead') return;
  const p = hoofdspeler(world);
  if (c.inVehicle) { c.inVehicle.passenger = null; c.inVehicle = null; }
  const a = p.angle + Math.PI / 2;
  const spot = world.map.openSpotNear ? world.map.openSpotNear(p.x + Math.cos(a) * 2.5, p.y + Math.sin(a) * 2.5) : { x: p.x + Math.cos(a) * 2.5, y: p.y + Math.sin(a) * 2.5 };
  c.x = spot.x; c.y = spot.y; c.vx = 0; c.vy = 0;
  world.companionHold = { x: spot.x, y: spot.y, face: p.angle, pose: 'phone' };
  chainState().soloHold = true;
}

// Act 5: the mission car is the Escapade itself. The one in the world is moved to the start, else Henk brings a new one.
function heroCarTo(world, at) {
  let car = world.vehicles.find((v) => v.isHeroCar && !v.wrecked && !v.sinking);
  if (car && (car.driver === 'player' || dist(car.x, car.y, at.x, at.y) < 70)) { car.missionCar = true; return car; }
  if (car && placeOwnedVehicleNear(world, car, at.x, at.y)) { car.missionCar = true; return car; }
  car = spawnHeroCarNear(world.map, at.x, at.y);
  if (!car) return null;
  for (const v of world.vehicles) if (v.isHeroCar && v.wrecked) v.isHeroCar = false;
  car.missionCar = true;
  world.vehicles.push(car);
  return car;
}

// H3 is a stunt evening in the Escapade: when it is not near, Henk parks it at the square.
function bringHeroCar(world, def) {
  const p = hoofdspeler(world);
  if (p.inVehicle && !p.inVehicle.isBoat && !p.inVehicle.isBike) return;
  const c = def.stunt && def.stunt.center ? def.stunt.center : def.start;
  let car = world.vehicles.find((v) => v.isHeroCar && !v.wrecked && !v.sinking);
  if (car && dist(car.x, car.y, p.x, p.y) < 70) return;
  if (car && car.driver !== 'player') {
    if (placeOwnedVehicleNear(world, car, p.x, p.y)) { world.addMessage('Henk heeft de Escapade aan de rand van de Grote Markt gezet.', 4); return; }
  }
  car = spawnHeroCarNear(world.map, (p.x + c.x) / 2, (p.y + c.y) / 2);
  if (!car) return;
  for (const v of world.vehicles) if (v.isHeroCar && v.wrecked) v.isHeroCar = false;
  world.vehicles.push(car);
  world.addMessage('Henk heeft de Escapade aan de rand van de Grote Markt gezet.', 4);
}

// De melding als je in een andere auto zit dan die van de opdracht (M22 en M23: een gewone auto staat naast de start, de missieauto 85 m verderop met de markering).
export function wrongVehicleHint(def) {
  const wat = (def && def.vehicleName) || 'de auto van de opdracht';
  return `Dit is niet ${wat}. Stap uit en volg de markering.`;
}

function hint(world, text, say = undefined) {
  if (world.time - chainState().hintAt < HINT_INTERVAL) return;
  chainState().hintAt = world.time;
  world.addMessage(text, 2.5, { say });
}

// Returns a failure reason when the mission car/boat is gone or left behind.
function vehicleProblem(world, def) {
  const v = chainState().vehicle;
  const p = v ? teamActor(world, v, (a) => a.inVehicle === v) : hoofdspeler(world); // samen spelen (#452): de meespeler in het voertuig, anders de dichtstbijzijnde
  const vf = def.vehicleFail || {};
  if (!v || !world.vehicles.includes(v)) return vf.gone || (def.type === 'boat' ? 'de boot is foetsie' : 'de auto is foetsie');
  if (v.wrecked || v.disabled) return vf.wrecked || (def.type === 'boat' ? 'de boot ligt nu tussen de fietsen op de bodem' : 'de auto is afgeschreven, Kiekdoar heeft al foto\'s');
  if (p.inVehicle === v) { chainState().boarded = true; chainState().grace = null; chainState().graceT = null; return null; }
  const g = chainState().grace || (chainState().grace = createGrace());
  const far = dist(p.x, p.y, v.x, v.y) > ABANDON_DIST;
  // #214: leaving the vehicle behind is a warning with a clock, the way back is the marker; only a wreck or a gone vehicle fails at once
  const dt = Math.max(0, Math.min(0.25, world.time - (chainState().graceT ?? world.time)));
  chainState().graceT = world.time;
  const r = stepGrace(g, dt, far ? 'away' : 'near');
  if (r.state === 'grace') {
    const what = def.type === 'boat' ? 'de boot' : 'de auto';
    hint(world, `Ga terug naar ${what}: nog ${Math.ceil(r.left)} s`);
    return null;
  }
  if (r.state === 'fail') {
    const what = def.type === 'boat' ? 'de boot' : 'de auto';
    chainState().grace = null;
    if (vf.left) return vf.left;
    return chainState().boarded ? `je liet ${what} gewoon achter` : `je liet ${what} staan. Parkeren kost hier meer dan de auto`;
  }
  return null;
}

// H5's all-green crossing: a staged scene (missionstory.js playEyeContact) that
// pauses the race; both brake, so the player rolls on slowly. The text is the fallback.
function playMoment(world, m) {
  const p = hoofdspeler(world), v = p.inVehicle;
  const heading = v ? v.angle : p.angle;
  const staged = !isCinematicActive() && playEyeContact(world, { at: { x: p.x, y: p.y }, heading });
  if (staged && v) v.speed *= 0.3;
  if (!staged) world.addMessage(m.text, 4.5, { kind: 'missie' });
  if (m.talk) playTalkScenes(m.talk.ids, {}, { id: 'moment', delay: 0.8 });
}

// De stunt van deze missie met de moeilijkheid van de save: het doel schaalt mee (ontspannen minder, uitdagend meer, op 50 afgerond)
// en het niveau gaat mee voor de straf en de reeks (stuntscore.js).
function stuntOpts(def) {
  const niveau = cleanDifficulty(getSettings().difficulty);
  const target = def.stunt.target ? Math.round(scaleTarget(def.stunt.target, niveau, false) / 50) * 50 : def.stunt.target;
  return { ...def.stunt, target, niveau };
}

// M01's stunt part: the Grote Markt scene when the bakkie arrives, the pair talking while it goes on,
// and the chat's reaction when the points are in. Then the delivery goes on (the clock keeps running).
function updateStuntPhase(dt, world, def) {
  const b = chainState().beats || (chainState().beats = {});
  // Samen spelen (#525): the square scene starts when anyone of the group arrives, not only the
  // body of this device; a group of one is that body, exactly as before.
  const near = groepsActeurs(world).some((a) => dist(a.x, a.y, def.stunt.center.x, def.stunt.center.y) < def.stunt.radius + 10);
  if (near && !b.arrived && !isCinematicActive() && scenesReady(['M01.3'])) {
    b.arrived = true;
    playStageScene(world, { script: { ids: ['M01.3'] }, kicker: 'Grote Markt', cast: [{ key: 'jelmer', pose: 'phone', at: [3.2, 1.2] }] }, { target: null });
  }
  const s = stuntStatus();
  if (s && b.arrived && !b.talked && s.score >= s.target * 0.2) {
    b.talked = true;
    playTalkScenes(['M01.4'], {}, { id: 'M01.4', delay: 0.5 });
  }
  if (updateStunt(dt, world, chainState().timeLeft) === 'done') {
    stopStunt(world);
    chainState().stuntPhase = false;
    aaaStuntKlaar(world);
    meldRegelkaart('stuntklaar');
    if (!isCinematicActive()) {
      onStoryReady(['M01.5'], () => {
        if (!isCinematicActive()) playStageScene(world, { script: { ids: ['M01.5'] }, kicker: 'Grote Markt', cast: [{ key: 'jelmer', pose: 'cheer', at: [3.2, 1.2] }, { key: 'terras', pose: 'cheer', at: [3.6, -1.4] }] }, { target: null });
      });
    }
    world.addMessage('Punten binnen. Nu het bakkie heel naar het Boterdiep.', 4.5, { kind: 'missie' });
    saveCheckpoint(world, def, 1, 'deliver'); // G41: a failed drive starts again here, not with the stunt
  }
}

// De eis van deze stap aan wie er staat (te voet, op de fiets): null als hij voldoet,
// anders de melding. Eén speler die het goed doet is genoeg, ook als een ander het
// verkeerd doet: de stap telt voor de groep.
function checkpointBezwaar(def, q) {
  if (def.onFoot && q.inVehicle) return 'Uitstappen, jong. Het heet kroegentocht, niet kroegenrit.';
  if (chainState().race && chainState().race.bikes && !(q.inVehicle && q.inVehicle.isBike)) return 'Op de fiets, hè. Het is een fietsrace.';
  return null;
}

// Samen spelen (#525): welk lid van de groep is bij een checkpoint, en welk checkpoint is dat.
// De groep telt: staat de gast bij de kroeg, dan haalt de opdracht hem, ook als de gastheer nog
// onderweg is. `ok` kiest wie de eis van de stap haalt (te voet, op de fiets); haalt niemand die,
// dan komt de eerste die er wel staat terug, zodat de melding bij de juiste persoon komt.
// Alleen is de groep de hoofdspeler en verandert er niets.
function waypointReached(actors, def, radius, ok = null) {
  for (let k = chainState().wpIndex; k < def.waypoints.length; k++) {
    const wp = def.waypoints[k];
    let first = null;
    for (const a of actors) {
      if (!(dist(a.x, a.y, wp.x, wp.y) < radius)) continue;
      if (!ok || ok(a)) return { k, actor: a };
      first = first || a;
    }
    if (first) return { k, actor: first };
    if (!wp.via) break;
  }
  return null;
}

function reachCheckpoint(world, def, k = chainState().wpIndex) {
  chainState().wpIndex = k;
  const wp = def.waypoints[chainState().wpIndex];
  chainState().wpIndex++;
  if (!wp.via) chainState().timeLeft += wp.bonus ?? def.checkpointBonus;
  // G41: every point reached is a step to pick up from (not in a race: that starts again at the line)
  if (!chainState().race && chainState().wpIndex < def.waypoints.length) saveCheckpoint(world, def, chainState().wpIndex, 'wp');
  aaaCheckpoint(world, def, wp, { last: chainState().wpIndex >= def.waypoints.length, plek: chainState().race ? raceStandings(chainState().race).position : 0 });
  if (def.drunk && wp.name) addDrunk(world, def.drunk);
  meldRegelkaart('punt' + chainState().wpIndex); // de kaart van een tocht telt de tenten mee (AAA akte 3)
  if (wp.toast && !isCinematicActive()) {
    const eigen = hoofdspeler(world); // de toast hangt boven de speler van dit apparaat
    // AAA akte 3 (M16): de toast speelt in een kroeg-binnenset (def.toastSet) als die past; de kamer gaat weg als de toast klaar is
    opruimToastSet();
    // fade: false (F4c): de toast is een cutscene met een eigen poort (cutsceneready.js); die doet de overgang, de kamer staat er meteen
    const kamer = def.toastSet && !eigen.inVehicle ? buildStageSet(world, def.toastSet, { x: eigen.x, y: eigen.y, angle: eigen.angle }, null, { gebouwOk: true, fade: false }) : null;
    if (kamer) { chainState().toastSet = kamer; chainState().toastSetT = 0; }
    const gespeeld = playToast(world, { at: { x: eigen.x, y: eigen.y }, facing: kamer ? 0 : eigen.angle, kicker: wp.name, ...wp.toast });
    if (!gespeeld) opruimToastSet();
  }
  if (def.moment && !chainState().momentDone && chainState().wpIndex >= def.moment.at) {
    chainState().momentDone = true;
    playMoment(world, def.moment);
  }
  if (chainState().wpIndex >= def.waypoints.length) {
    if (wp.toast && isCinematicActive('mission-scene')) { chainState().finishPending = true; return; }
    if (chainState().race) {
      const { position, total } = raceStandings(chainState().race);
      chainState().run.racePos = position;
      chainState().run.raceTotal = total;
      if (position > PODIUM) {
        fail(world, def, `je werd ${position}e. Alleen het podium telt`);
        return;
      }
      world.addMessage(position === 1 ? 'Gewonnen! Eerste over de streep!' : `Finish! Je werd ${position}e van ${total}.`, 3.5);
    }
    succeed(world, def);
    return;
  }
  const next = def.waypoints.slice(chainState().wpIndex).find((q) => q.name);
  if (wp.name && next) world.addMessage(`Proost in ${wp.name}! Hup, door naar ${next.name}.`, 3);
}

// Missions that start at a pigeon spot: the spots are placed after the
// defs are built, so the start moves there on the first update that has them.
function resolveSpotStarts(world) {
  if (!chainState().heliStarts) {
    const hs = getHeliSpotsForRender()[0];
    if (hs) {
      chainState().heliStarts = true;
      for (const d of chainState().defs) if (d.startSpot === 'heli') d.start = { ...world.map.openSpotNear(hs.x + 3.5, hs.y + 1.5), road: null };
    }
  }
  if (!chainState().eeldeStart) {
    // H15 starts beside Rotor Roelf's pad on Eelde, between the pad and his kiosk
    const ep = helipadById('eelde');
    if (ep) {
      chainState().eeldeStart = true;
      for (const d of chainState().defs) if (d.startSpot === 'eelde') d.start = { x: ep.x - 7, y: ep.y + 5, road: null };
    }
  }
  if (chainState().spotStarts) return;
  const spots = getPigeonSpotsForRender();
  if (!spots.length) return;
  chainState().spotStarts = true;
  for (const d of chainState().defs) {
    const ps = d.startSpot && spots.find((q) => q.id === d.startSpot);
    if (ps) d.start = roadSpot(world.map, ps.x, ps.y);
  }
}

// #214: after a failure, Enter (or E: pad and touch send it) fades out and puts you, your vehicle and your companion at the mission's start
const RETRY_FADE_S = 0.45;

// #985 punt 16: de hint na een mislukking verdween na 40 s en dan was "opnieuw beginnen"
// alleen nog via de startmarker te vinden. Deze actie doet precies hetzelfde als Enter, en de
// Overzicht-knop gebruikt hem. Puur op de ketenstand, zodat de test hem kan naspelen.
export function retryBeschikbaar() {
  const st = chainState();
  return !!(st && st.retry && retryOverzichtLive(st.retry, st.index));
}
// Dezelfde bewakers als Enter: tijdens een cutscene, respawn, bijbaan of activiteit begint de missie niet opnieuw (anders gaan groep en
// voertuig midden in die activiteit naar de start). Geeft de reden voor de speler, of '' als het kan.
export function herstartBlokkade(world) {
  if (!world) return 'Even wachten.';
  if (isCinematicActive() || world.pendingRespawn) return 'Even wachten: er loopt een filmpje of je komt net terug.';
  const slot = gateCheck(world, 'missie'); // playergate.js
  if (!slot.ok) return slot.houder === 'bijbaan' ? 'Rond eerst je bijbaan af.' : slot.houder === 'activiteit' ? 'Rond eerst je activiteit af.' : slot.reden;
  return '';
}
export function herstartMissie(world) {
  const st = chainState();
  if (!st || !st.retry || !world) return false;
  if (st.phase !== 'idle') return false;
  if (st.retry.missionIndex !== st.index || herstartBlokkade(world)) return false;
  st.retry.fade = RETRY_FADE_S;
  respawnFade(1, 350);
  return true;
}

// Enter op de faalkaart (cinematics.js setOpnieuwHaak): de kaart en de scène weg, en dezelfde nieuwe poging als Enter na de kaart.
setOpnieuwHaak(() => {
  const st = chainState();
  // vlak na het falen staat de keten nog op 'cooldown' (de kaart staat dan juist in beeld): ook dan geldt Enter
  if (!st || !st.retry || !['idle', 'cooldown'].includes(st.phase) || st.retry.missionIndex !== st.index || st.retry.fade != null) return;
  if (isCinematicActive()) skipCinematic();
  st.retry.fade = RETRY_FADE_S;
  respawnFade(1, 350);
});

function updateRetry(dt, world, def) {
  const r = chainState().retry;
  if (!r) return;
  if (r.fade != null) {
    r.fade -= dt;
    if (r.fade > 0) return;
    // a side job, activity, scene or respawn that started during the fade: no restart and no move of the party; the offer stays (#1294)
    if (herstartBlokkade(world)) { r.fade = null; respawnFade(0, 300); return; }
    chainState().retry = null;
    recordStat(world, 'missionRetries');
    placeParty(world, def.start);
    chainState().armed = true;
    chainState().phase = 'idle';
    chainState().cooldownTimer = 0;
    respawnFade(0, 500);
    return;
  }
  if (r.missionIndex !== chainState().index) { chainState().retry = null; return; }
  if (chainState().phase !== 'idle') return;
  // na de 40 s verloopt alleen de hint met Enter; de rij Opnieuw beginnen in Overzicht blijft (retryBeschikbaar)
  if (!retryOfferLive(r, world.time)) return;
  // #591: this used to drop the offer when the player was near the start. Together with `armed = false`
  // after a failure that made a dead zone right around the marker: no offer and no re-trigger until he
  // walked a few metres away. The offer is fine close by (Enter still restarts at the start).
  if (isCinematicActive() || world.pendingRespawn || !gateCheck(world, 'missie').ok) return;
  if (!r.hintedAt || world.time - r.hintedAt > 10) {
    r.hintedAt = world.time;
    world.addMessage(`${def.label}: opnieuw beginnen? Druk op {ENTER} (of {E}).`, 4, { key: 'missie-opnieuw' });
  }
  for (const k of RETRY_KEYS) {
    if (!world.input.wasPressed(k)) continue;
    world.input.consume(k);
    r.fade = RETRY_FADE_S;
    respawnFade(1, 350);
    return;
  }
}

// #492: de missielus per groep. Elke keten in de houder is een groep; de lopende ketens doen mee en
// krijgen samen de frame-tijd. De eigen keten (van deze wereld) doet ook mee zolang die nog niet loopt,
// zodat de starttrigger blijft werken; een andere keten doet alleen mee als die loopt. Met één keten is
// de uitkomst precies zoals voorheen (dezelfde wereld, dezelfde keten, dezelfde volgorde).
export function updateMissions(dt, world) {
  updateMissionsAlgemeen(dt, world);
  if (!chainState()) return;
  const eigen = chainKey(world);
  // hergebruikte lijst (geen spread en filter-closure per frame); met één keten die al meedoet is er niets te syncen
  const sleutels = lusSleutels;
  sleutels.length = 0;
  for (const [k, st] of chains) {
    if (st && (st.phase === 'active' || st.phase === 'cooldown' || k === eigen)) sleutels.push(k);
  }
  if (!(sleutels.length === 1 && missieLus.volgorde.length === 1 && missieLus.volgorde[0] === sleutels[0])) {
    for (const k of sleutels) zetGroep(missieLus, k, true);
    for (const k of actieveGroepen(missieLus)) if (!sleutels.includes(k)) zetGroep(missieLus, k, false);
  }
  const was = world.coopGroepSleutel;
  const wasInvoer = world.input;
  tikMissielus(missieLus, dt, (sleutel, deel) => {
    world.coopGroepSleutel = sleutel;
    // een gastgroep speelt met het lichaam en de invoer van die gast; de eigen groep van de host houdt
    // gewoon de lokale speler en invoer (en met één keten is dit exact het oude beeld). Het lichaam
    // wisselt via spelersregister.metLokaalLichaam, zodat hier geen directe world.player-lezer staat.
    if (isGroepSleutel(sleutel)) {
      const lichaam = gastLichaam(world, groepSlots.get(sleutel) || 0);
      world.input = groepInvoer.get(sleutel) || wasInvoer;
      try { metLokaalLichaam(world, lichaam, () => updateMissionKern(deel, world)); }
      finally { world.input = wasInvoer; world.coopGroepSleutel = was; }
      // #1560: een toets die de opdracht dit beeld niet las, bleef in de rij en vuurde later bij het volgende doel (een gesprek of filmpje bij het
      // afstappen van een fiets); hij gaat nu terug naar de gast: E is dan gewoon in- of uitstappen
      const rest = groepInvoer.get(sleutel) ? groepInvoer.get(sleutel).neemRest() : [];
      if (rest.includes('e') && typeof world.coopGroepRest === 'function') world.coopGroepRest(groepSlots.get(sleutel) || 0);
    } else {
      try { updateMissionKern(deel, world); } finally { world.coopGroepSleutel = was; }
    }
  });
  world.input = wasInvoer;
  world.coopGroepSleutel = was;
  // #492: een gastgroep die klaar is (of wegvalt) houdt geen keten, slot of invoer meer vast. Het laatste
  // bericht (actief: false) volgt uit het ontbreken van de keten in coopnet.
  for (const sleutel of [...groepSlots.keys()]) {
    const st = chains.get(sleutel);
    if (st && st.phase !== 'idle') continue;
    const id = groepIdVanSleutel(sleutel);
    groepSlots.delete(sleutel);
    groepInvoer.delete(sleutel);
    if (id) sluitGroepKeten(chains, id);
  }
}

// De algemene tik van de opdrachtwereld (niet per groep): de dijkrace telt ook als de opdrachtstap al
// klaar is, en de gastheer-vraag, de startplekken, de verhaalprops, de teruggeef en de gepensioneerde
// racers horen bij de wereld, niet bij één keten.
function updateMissionsAlgemeen(dt, world) {
  tikDijkRun(world, dt); // de straatrace als wedstrijd (#443): het aftellen en de tussenstand, ook als de opdrachtstap al klaar is
  if (!chainState()) return;
  gastheerVraagTik(world, dt); // de gastheer kreeg "Meedoen?" bij de opdracht van een gast (#452): J of N
  resolveSpotStarts(world);
  updateStoryProps(dt);
  updateHandBack(dt, world);
  updateRetiredRacers(dt, world);
}

const _rijdend = []; // updateMissionKern: the riders of the group, reused every frame (#1287)
// Eén groep: de keten van de sleutel die de missielus net op de wereld heeft gezet.
function updateMissionKern(dt, world) {
  const def = chainState().defs[chainState().index];
  const p = hoofdspeler(world);
  // a pigeon flight only runs the stages mission that started it
  if (world.pigeonMode && !(chainState().phase === 'active' && def.type === 'stages')) return;

  updateRetry(dt, world, def);

  if (chainState().phase === 'cooldown') {
    chainState().cooldownTimer -= dt;
    if (chainState().cooldownTimer <= 0) chainState().phase = 'idle';
    syncPub(world);
    return;
  }

  if (chainState().phase === 'idle') {
    // a mission that starts at your rented boat (H14) follows it around
    if (def.startAt === 'rental') {
      const b = rentalBoat(world);
      if (b) def.start = { x: b.x, y: b.y, road: null };
    }
    const R = def.triggerRadius || TRIGGER_RADIUS;
    const d = dist(p.x, p.y, def.start.x, def.start.y);
    // 24-11 (spelbot, M05): wie zonder fiets bij de start kwam en daar op zijn eigen fiets stapte, moest eerst 8 m weg en terug; nu zet een
    // andere rit of een vervulde eis de start opnieuw op scherp (de melding herhaalt dan niet: die heeft zijn eigen pauze van 3 s)
    if (d > R + 2) { chainState().armed = true; chainState().waitFor = null; chainState().waitRepeat = null; chainState().areaWait = null; }
    else if (!chainState().armed && d < R && chainState().waitFor && startWaitChanged(world, def, chainState().waitFor)) { chainState().armed = true; chainState().waitRepeat = null; }
    // 1-12 (M05): wie op een scooter of te voet bij de start blijft staan, hoorde de regel over de fiets maar één keer en stond daarna stil zonder uitleg;
    // nu herhaalt hij zich na 20 s, hooguit drie keer (alleen bij het verkeerde voertuig: de eis heeft zijn eigen bericht en telefoontje)
    else if (!chainState().armed && d < R && chainState().waitFor && def.ride && !rideOk(world, def.ride) && !unmetRequirement(world, def)) {
      const wr = chainState().waitRepeat || (chainState().waitRepeat = { at: world.time, n: 0 });
      if (wr.n < 3 && world.time - wr.at >= 20) {
        wr.at = world.time; wr.n++;
        // de tweede keer: wie een eigen fiets heeft (de eis is voldaan) krijgt hem naast zich, gratis, in plaats van te moeten zoeken
        if (wr.n === 2 && def.ride === 'bike' && fietsBijStart(world)) wr.n = 3;
        else checkRide(world, def);
      }
    }
    if (d < R && chainState().armed) {
      // a running bijbaantje (sidejobs.js) first has to be finished or stopped
      const slot = gateCheck(world, 'missie'); // playergate.js: één regel voor wat een missiestart tegenhoudt
      if (!slot.ok) {
        chainState().armed = false;
        if (slot.houder === 'bijbaan') world.addMessage('Eerst je bijbaantje afmaken of stoppen ({ESC} > Spel)', 3);
      } else if (!checkRequirement(world, def, true)) { chainState().armed = false; chainState().waitFor = startWaitKey(world, def); }
      else if (!checkRide(world, def)) { chainState().armed = false; chainState().waitFor = startWaitKey(world, def); }
      else if (hooks.canStart(world, chainState().index)) {
        // S9 (startpoort): niet beginnen op een wereld die rond de start nog bouwt; hooguit MISSION_GATE_MAX_S wachten (loadlogic.js)
        let near = 0;
        try { near = hooks.areaNear(world) || 0; } catch (e) { near = 0; }
        const aw = chainState().areaWait;
        if (missionStartWaits({ near, waitedS: aw ? world.time - aw.at : 0 })) {
          if (!aw) { chainState().areaWait = { at: world.time }; world.addMessage('De omgeving wordt nog geladen. Even wachten…', 3, { key: 'missie-laden-wacht' }); }
        } else { chainState().areaWait = null; startMission(world, def); }
      }
    }
    syncPub(world);
    return;
  }

  trackRun(dt, world);
  // the clock starts at the race's GO, not while the grid waits
  const hier = hierNu(world);
  armStuntHud(hier.paneel); // het stuntpaneel en de introkaart pas als de stunt kan beginnen
  if ((!chainState().race || chainState().race.phase === 'race') && hier.klokLoopt) chainState().timeLeft -= dt * (chainState().clockRate || 1);
  if (chainState().timeLeft <= 0) {
    fail(world, def, def.timeUp ? def.timeUp : def.type === 'boat' ? 'tijd op. De toeristen missen hun trein naar Zwolle' : def.type === 'stunt' || chainState().stuntPhase ?'tijd op. Chat is al naar een kattenfilmpje' : 'tijd op. Zelfs de bus was sneller');
    syncPub(world);
    return;
  }

  // vangnet (29-11): een missievoertuig waar nog niemand in zat en dat een spookbestuurder of een uitgeschakelde stand heeft, is niet instapbaar
  const mv = chainState().vehicle;
  if (mv && mv.missionCar && !mv.isBoat && !chainState().boarded && !mv.wrecked && world.vehicles.includes(mv) && !groepsActeurs(world).some((a) => a.inVehicle === mv)) {
    const blok = boardBlockers(mv);
    if (blok.includes('spookbestuurder') || blok.includes('uitgeschakeld')) readyMissionVehicle(mv);
  }
  const problem = def.type === 'deliver' || def.type === 'boat' ? vehicleProblem(world, def)
    : def.type === 'stages' ? stageVehicleProblem(world, def) : raceCarProblem();
  if (problem) {
    fail(world, def, problem);
    syncPub(world);
    return;
  }
  // arriving by car is fine: a warning first, it only fails if you keep driving
  if (def.onFoot && def.type === 'fatbike' && chainState().run) {
    // Samen spelen (#525): the group walks the lane. Anyone in a car gets the warning, but the
    // mission only fails when nobody of the group is on foot; a guest driving costs the host his
    // mission not. Alone the group is one body, so the old rule stands word for word.
    const groep = groepsActeurs(world);
    const rijdend = _rijdend; // #1287: one reused list, no filter per frame
    rijdend.length = 0;
    for (let i = 0; i < groep.length; i++) if (groep[i].inVehicle) rijdend.push(groep[i]);
    if (rijdend.length) {
      chainState().run.inVehT = (chainState().run.inVehT || 0) + dt;
      if (chainState().run.inVehT < dt * 1.5) hint(world, 'Uitstappen, jong. Fatbikes ontwijk je te voet.');
      if (rijdend.length === groep.length && chainState().run.inVehT > 10) {
        fail(world, def, 'je moest lopen, niet stiekem rijden');
        syncPub(world);
        return;
      }
    } else chainState().run.inVehT = 0;
  }

  tikToastSet(dt);
  if (chainState().resume && def.type !== 'stages' && !isCinematicActive()) resumeRunFromCheckpoint(world, def);
  aaaTik(world, def, dt, { race: chainState().race, timeLeft: def.type === 'stages' ? null : chainState().timeLeft, stunt: !!chainState().stuntPhase || def.type === 'stunt', stageIndex: chainState().stageIndex, wpIndex: chainState().wpIndex });
  if (def.type === 'deliver' && chainState().stuntPhase) {
    updateStuntPhase(dt, world, def);
  } else if (def.type === 'deliver') {
    if (def.fragile) {
      const left = cargoLeft(def);
      if (left <= def.fragile.failAt) {
        fail(world, def, def.fragile.fail);
        syncPub(world);
        return;
      }
      for (const lvl of [80, 60, 45]) {
        if (left < lvl && chainState().cargoWarn > lvl) {
          chainState().cargoWarn = lvl;
          world.addMessage(lvl > 50 ? `Krak! Achterin sneuvelt iets. ${def.fragile.label}: ${Math.round(left)}%` : `Nog één klap en het ${def.fragile.label.toLowerCase()} is weg! (${Math.round(left)}%)`, 2.8);
        }
      }
    }
    const v = chainState().vehicle;
    // Samen spelen (#525): the delivery counts when the group's driver (host or guest) is in the
    // mission car; a group of one is the body of this device, exactly as before.
    const rijder = v ? teamActor(world, v, (a) => a.inVehicle === v) : p;
    if (rijder.inVehicle === v) {
      const stop = nextStop(def);
      const goal = stop || def.dest;
      if (dist(rijder.x, rijder.y, goal.x, goal.y) < (stop ? STOP_RADIUS : CHECKPOINT_RADIUS)) {
        if (!stop) succeed(world, def);
        else if (Math.abs(v.speed) > 2.5) hint(world, `Even stilstaan bij ${stop.name}, anders kan er niemand in.`, 'Even stilstaan, anders kan er niemand in.');
        else if ((chainState().stopT += dt) >= STOP_WAIT) {
          chainState().stopIndex++;
          chainState().stopT = 0;
          if (stop.bonus) chainState().timeLeft += stop.bonus;
          world.addMessage(`${stop.arrive}${stop.bonus ? ` (+${stop.bonus}s)` : ''}`, 3.5);
        }
      } else chainState().stopT = 0;
    }
  } else if (def.type === 'stunt') {
    if (updateStunt(dt, world, chainState().timeLeft) === 'done') succeed(world, def);
  } else if (def.type === 'checkpoint') {
    // the last pub's toast first, then the outro (a story scene can't start under it)
    if (chainState().finishPending) { if (!isCinematicActive()) { chainState().finishPending = false; succeed(world, def); } return; }
    if (chainState().race) {
      updateRace(dt, world, chainState().race, chainState().wpIndex);
      const r = raceStandings(chainState().race);
      if (r.finished >= PODIUM) {
        chainState().run.racePos = r.position;
        chainState().run.raceTotal = r.total;
        fail(world, def, 'het podium is al vol. Drie anderen waren eerder binnen');
        syncPub(world);
        return;
      }
    }
    if (def.crowds) lanes.updateCrowd(dt, world, def);
    // Samen spelen (#525): een checkpoint telt voor de groep, dus wie er als eerste staat
    // haalt hem, gast of hoofdspeler; de eis van de stap (te voet, op de fiets) geldt voor
    // die meespeler, en een ander die het goed doet telt ook
    const hit = waypointReached(groepsActeurs(world), def, chainState().race ? RACE_CHECKPOINT_RADIUS : CHECKPOINT_RADIUS,
      (a) => !checkpointBezwaar(def, a));
    if (hit) {
      const bezwaar = checkpointBezwaar(def, hit.actor);
      if (bezwaar) hint(world, bezwaar);
      else reachCheckpoint(world, def, hit.k);
    }
  } else if (def.type === 'fatbike') {
    lanes.updateLaneBikes(dt, world, def);
    lanes.checkLaneHits(world);
    if (chainState().eindDressing) updateMissionDressing(chainState().eindDressing, dt);
    // Samen spelen (#525): the group walks the lane, so whoever of them passes a sign reads it
    // and whoever of them reaches Oma Trijntje on foot finishes the mission.
    const groep = groepsActeurs(world);
    for (const n of def.notes || []) {
      if (chainState().notesSaid && chainState().notesSaid.has(n)) continue;
      if (!groep.some((a) => dist(a.x, a.y, n.x, n.y) <= 14)) continue;
      (chainState().notesSaid || (chainState().notesSaid = new Set())).add(n);
      world.addMessage(n.text, 4, { kind: 'missie' });
    }
    if (groep.some((a) => dist(a.x, a.y, def.dest.x, def.dest.y) < CHECKPOINT_RADIUS && !isKnockedDown(a, world))) {
      succeed(world, def);
    }
  } else if (def.type === 'stages') {
    updateStages(dt, world, def);
  } else if (def.type === 'boat') {
    const fled = updateRondvaart(dt, world);
    if (fled) {
      fail(world, def, fled);
      syncPub(world);
      return;
    }
    const boot = teamActor(world, chainState().vehicle, (a) => a.inVehicle === chainState().vehicle);
    if (boot.inVehicle === chainState().vehicle) {
      const hit = waypointReached([boot], def, CHECKPOINT_RADIUS + 2);
      if (hit) reachCheckpoint(world, def, hit.k);
    }
  }

  syncPub(world);
}

// A wrecked handed-out race car or bike ends the race.
function raceCarProblem() {
  const car = chainState().race && chainState().race.playerCar;
  if (!car || !car.wrecked) return null;
  return chainState().race.bikes ? 'je fiets ligt in de prak' : 'je racewagen is afgeschreven. Harm huilt, de pionnen juichen';
}

// --- stages: story missions built from small objectives ------------------------
// A def with type 'stages' lists objectives that run one after the other:
//   board   get into the mission car (def.vehicle: 'car')
//   goto    reach target (mode: vehicle | foot | boat | any; stop: seconds standing still)
//   hold    stay within target's radius for `time` seconds
//   garage  drive the mission car into any garage bay: new colour, police gone
//   escape  lose the police (stars: set on entering, any stage may set them)
//   pigeon  become a pigeon at pigeon spot `spot` and hover over every target
//   scene   a cutscene (lines, then an optional `big` card) at the target
//   chase   a vehicle (st.vehicle model) flees from `lead` metres ahead towards `flee`;
//           damage it by `hits` (shots or rams) and it stops and becomes the
//           mission vehicle (board it next). Fails when it gets `escape` metres
//           away, runs out of `time` or burns out.
//   choice  (akte 4, stagechoice.js) a conversation puzzle: rounds of up to three answers (keys 1-3), wrong answers can fail
//   timing  (akte 4, stagetiming.js) a few timing presses on a bar: the sluip past the cameras, the fierljep duel, the wagon jumps
//   rit     (akte 4, stagerit.js) drive the stopped train to the next platform with gas and brake
//   vault   Jelle's polsstok escape over the nearest canal (missionstory.js); fail: he misses
//   boatchase  Jelle's skûtsje sails the Diepenring from `lead` metres ahead of you; stay
//           alongside in a boat (`board` m) for `boardTime` s to jump aboard. Fails past
//           `escape` m or after `time` s (lost = the reason)
//   heli    a heli run in Rotor Roelf's demo heli (helirun.js, `variant`); passes on the final landing
//   train   (H16, def `fjordTrain`) stand at the level crossing before the goods train
//           with the Fjord gets there (fjordtrain.js); a chase with `toTrain` ends when
//           the fleeing Fjord reaches the train or `time` runs out (`loaded`; stopped first = no train stage)
//   H6 (def `heist`, heist.js): plan (the blueprint and the choice of approach; a
//           stage with `only` runs for that approach), fuse (the fuse box), lock (the
//           back door), pickpocket (the pass off a guard), laser (the grid in zaal 3),
//           crack (the case's dial), getaway (the alarm, the run to the boat and a short
//           scene), shot (the closing wide shot); `opens` a door when the stage is done
// goto `watch` { guards, cameras }: torch cones and sweeping cameras along the way
// (heist.js); goto `post`: the guards of a named post inside, `distract`: E sends them
// to the window; seen = back to where the stage started. Scene `reveal`: the empty case shot.
// More options: goto `limit` (seconds, `late` = the fail reason), `pay` (money taken when
// the stage is done, `paid` = the toast), hold `ticks` (three progress toasts) and
// `fireworks` { every: [min, max], hit, cost, hitText } (bangs that knock you down and
// cost hold time); chase `hero` (the fleeing car is Tessa's own Fjord), `clock`, `meter`,
// `half`, `lost`, `gone`, `burned`, `from` [x, y] (spawn on that road instead of the start's),
// `route` [{ at, radio, say }] (drives point to point, each one's radio report on reaching it,
// then `flee`) and `swarm` { stall, near, lines } (H18: at half the meter, or after the route
// with you within `near` m, the pigeons come down on it: missionstory.js playPigeonSwarm); def `eggs` { from, failAt, fail }: from stage `from`
// on, hard braking and knocks break the eggs.
// Pigeon options: spotTime, gulls: [min, max] seconds between diving gulls,
// flag: Jelle's banner (storyprops3d.js) whose ropes are the targets; a
// target with z must be reached at that height (+-8 m), r = its radius.
// Scene options: cam { r, h, lookZ, at } (a wide shot), dropFlag.
// Targets: { x, y } | { at: [x, y], snap } | { shop } | { garage: true } |
// { landmark, off: [dx, dy], snap, z, r } | { pigeonSpot } | { heistSpot } (heist.js) | { heli } | { helipad: id } | { rental } (your
// rented boat) | { route } (the nearest point on the Diepenring) | { shore } (the nearest
// street) | { skutsje } | { bank: [x, y] } (the water's edge near there); snap: 'walk' | 'drive'.

const STAGE_RADIUS = 7;
const HOLD_RADIUS = 3.5;
const SPOT_RADIUS = 16;
const SPOT_TIME = 0.8;
const RESPRAY_COLORS = ['#1e9e56', '#2e5f9e', '#d9b21b', '#6a2e8a', '#e8e6e0'];

// The fleeing vehicle of a chase stage: on the start road, `lead` metres on
// from the mission start, pointing away from the player where the road allows.
export function spawnChaseVehicle(world, def, st) { // (export: scripts/aiopts_sim_test.mjs)
  const from = st.from ? roadSpot(world.map, st.from[0], st.from[1], true) : null;
  const base = from && from.road ? from : def.start;
  const road = base.road;
  if (!road) return null;
  const at = pointAlongRoad(road, base, st.lead || 40);
  const p = hoofdspeler(world);
  let v = null;
  for (const pick of [0.1, 0.9]) {
    v = spawnVehicleOnRoad(world.map, road, false, () => pick, false, false, at, false, { ...st.vehicle });
    if (road.oneway || Math.cos(v.angle - Math.atan2(v.y - p.y, v.x - p.x)) > 0) break;
  }
  v.health = st.health || 190;
  if (st.hero) {
    // Tessa's own Fjord (H16): the one in the world goes, this one is it now
    for (let i = world.vehicles.length - 1; i >= 0; i--) {
      const o = world.vehicles[i];
      if (o !== v && o.isHeroCar && o.driver !== 'player' && !o.passenger) world.vehicles.splice(i, 1);
    }
    v.isHeroCar = true;
  }
  v.missionCar = true;
  v.chaseTarget = true;
  // een vluchtende wagen remt niet voor de speler (dan kaap je hem te makkelijk door ervoor te gaan
  // rijden): hij rijdt door en moet worden ingehaald of stukgeschoten. Alleen `block` laat hem staan.
  v.chaseDodge = !st.block;
  v.label = st.name || '';
  const first = st.route && st.route[0];
  const goal = (st.toTrain && fjordLoadPoint()) || (first ? { x: first.at[0], y: first.at[1] } : { x: st.flee[0], y: st.flee[1] });
  // F3v (#1460): offstage: ver van iedere speler rijdt hij op papier verder langs het wegennet (offstagerun.js), ook buiten de
  // geladen tegels; anders bleef de racer van M14 aan de rand van de geladen wereld heen en weer rijden en verloor wie niets deed nooit
  v.aiOpts = { goal: { x: goal.x, y: goal.y }, chase: true, cruise: st.cruise || 15, offstage: true };
  // waiting at the groothandel: off the road graph (so traffic AI leaves it be) until it flees
  if (st.parked) { v.parkedRoad = v.road; v.parkedAi = v.aiOpts; v.road = null; v.aiOpts = null; v.speed = 0; }
  if (!st.parked) markChaser(v, roleOfModelName(v.model && v.model.name));
  else v.chaserRole = roleOfModelName(v.model && v.model.name);
  world.vehicles.push(v);
  return v;
}

// the seconds a chase may take; timeIf: { tag: seconds } gives the ones who helped (M26: the ally of M23 closes a street) more
function chaseTime(st) {
  const help = st.timeIf && Object.entries(st.timeIf).find(([tag]) => choiceOn(tag));
  return help ? help[1] : st.time || 180;
}

// A chase `route` ({ at, radio }): the fleeing vehicle drives from point to point;
// reaching one puts its radio report on air, after the last it heads for `flee`.
export function updateChaseRoute(world, st, S, t, dt = 0) { // (export: scripts/aiopts_sim_test.mjs)
  const leg = S.leg || 0;
  const wp = st.route[leg];
  if (!wp) return;
  // there, or as close as its road gets it (it waits at the end of its plan)
  const dw = dist(t.x, t.y, wp.at[0], wp.at[1]);
  S.wpWait = dw < 50 && Math.abs(t.speed) < 1 ? (S.wpWait || 0) + dt : 0;
  if (dw > (wp.r || 22) && S.wpWait < 2) return;
  S.wpWait = 0;
  if (wp.radio && contactMod) contactMod.queueStoryContact(withValidity({ via: 'radio', from: 'rikus', mood: 'night', ...wp.radio }, MISSION_RADIO_VALID));
  if (wp.say) world.addMessage(wp.say, 3);
  S.leg = leg + 1;
  const next = st.route[S.leg];
  if (!next) S.routeDone = true;
  t.aiOpts = { ...t.aiOpts, goal: next ? { x: next.at[0], y: next.at[1] } : { x: st.flee[0], y: st.flee[1] } };
  t.planAt = 0;
}

// H18: Tammo whistles and the pigeons come down over the fireworks onto the
// fleeing trekker (missionstory.js playPigeonSwarm); it stops when the scene ends.
function startSwarm(world, def, st, S, t) {
  S.swarm = 'playing';
  const stall = resolveTarget(world, st.swarm.stall, { x: t.x, y: t.y });
  const done = () => { t.speed = 0; S.swarm = 'done'; };
  const sw = st.swarm.script && scenesReady(st.swarm.script.ids) ? storyLines(st.swarm.script.ids, st.swarm.script).map(([who, text]) => [who, text]) : st.swarm.lines;
  if (isCinematicActive() || !playPigeonSwarm(world, { limo: t, stall, lines: sw, onDone: done })) {
    world.addMessage(st.half, 3.5);
    done();
  }
}

// Flat tyres: the chased vehicle rolls to a stop and becomes the mission
// vehicle; the car the player came in goes back to being ordinary traffic.
function stopChaseVehicle(world, def, st, text = st.stopped) {
  const v = chainState().stage && chainState().stage.target;
  if (!v) { nextStage(world, def); return; }
  if (st.keep) {
    // the finale's limo: it stays where it stopped, nobody's mission car
    v.speed = 0; v.aiOpts = null; v.chaseTarget = false; v.missionCar = false;
    if (text) world.addMessage(text, 4.5);
    nextStage(world, def);
    return;
  }
  adoptVehicle(world, v, st);
  if (text) world.addMessage(text, 4.5);
  nextStage(world, def);
}

// The player jumped into the chased vehicle (H8's tanker): it is theirs,
// tyres whole, and the run goes straight on past the 'board' stage.
function hijackChase(world, def, st, v) {
  adoptVehicle(world, v, st, true);
  chainState().hijacked = true;
  chainState().boarded = true;
  world.addMessage(st.hijack, 4.5);
  if (def.stages[chainState().stageIndex + 1] && def.stages[chainState().stageIndex + 1].kind === 'board') chainState().stageIndex++;
  nextStage(world, def);
}

function adoptVehicle(world, v, st, intact = false) {
  v.road = null;
  v.aiOpts = null;
  v.plan = [];
  if (v.driver !== 'player') v.driver = null;
  v.chaseTarget = false;
  if (!st.hero && !intact) v.model = { ...v.model, maxSpeed: Math.min(v.model.maxSpeed, 15) };
  v.health = Math.max(v.health, 60);
  const old = chainState().vehicle;
  if (old && old !== v) old.missionCar = false;
  chainState().vehicle = v;
  chainState().boarded = false;
}

// H16: the Fjord drives onto the goods train at the Stationsplein
function chaseReachedTrain(world, def, st, S, t, dt) {
  const lp = fjordLoadPoint();
  if (!lp) return false;
  const d = dist(t.x, t.y, lp.x, lp.y);
  S.stuck = d < 45 && Math.abs(t.speed) < 1 ? (S.stuck || 0) + dt : 0;
  const p = hoofdspeler(world);
  const late = S.t > (st.time || 180) || dist(p.x, p.y, t.x, t.y) > (st.escape || 380);
  if (d > 14 && S.stuck < 3 && !late) return false;
  // it got there (up the ramp), or the clock ran out (it is on the train already)
  if (d > 14) loadFjordNow(world, t);
  else loadFjord(world, t);
  if (st.loaded) world.addMessage(d > 14 ? st.late || st.loaded : st.loaded, 4);
  nextStage(world, def);
  return true;
}

function stageNeedsVehicle(world, def) {
  const st = def.stages && def.stages[chainState().stageIndex];
  const v = chainState().vehicle;
  if (!st || !v || v.wrecked || v.disabled || hoofdspeler(world).inVehicle === v || meespelerInVoertuig(world, v)) return false;
  return st.kind === 'board' || st.kind === 'garage' || (st.kind === 'goto' && st.mode === 'vehicle');
}

function stageVehicleProblem(world, def) {
  const st = def.stages && def.stages[chainState().stageIndex];
  if (!st || !def.vehicle || !(st.kind === 'board' || st.kind === 'garage' || (st.kind === 'goto' && st.mode === 'vehicle'))) return null;
  // a car waiting after another objective (H16's pigeon flight) is not abandoned yet
  if (st.kind === 'board' && !chainState().boarded && chainState().stageIndex > 0) {
    const v = chainState().vehicle;
    if (v && world.vehicles.includes(v) && !v.wrecked && !v.disabled) return null;
  }
  return vehicleProblem(world, def);
}

function stageMarker(world, def) {
  const S = chainState().stage;
  const st = def.stages && def.stages[chainState().stageIndex];
  if (!S || !st) return def.start;
  if (stageNeedsVehicle(world, def)) return chainState().vehicle;
  if (st.kind === 'pigeon' && S.flying) {
    const k = S.targets.findIndex((t, j) => t && !S.spotted.has(j));
    return k >= 0 ? S.targets[k] : def.start;
  }
  if (st.kind === 'chase' && st.race && S.finish) return S.finish;
  // #1342: een garage wijst eerst naar de deur aan de straatkant, pas vlakbij naar het midden van de box
  if (st.kind === 'garage' && S.target && S.target.door) { const pl = hoofdspeler(world); return garageGuide(S.target, pl.inVehicle || pl, S); }
  // #1485: in het containerlabyrint (M13) wijst de marker naar het gat van de eerstvolgende rij stapels, niet dwars door de containers
  if (st.kind === 'goto' && def.heist && def.heist.bare && S.target) return m13Waypoint(hoofdspeler(world), S.target);
  return S.target || S.here;
}

// H6's three minutes: the stages after `window.after` up to and including `window.until`.
// Het venster dat nu loopt (missionwindow.js), of null.
const inWindow = (def) => actiefVenster(def, chainState().stageIndex, chainState().stage, { verhaalmodus: storyModeOn() });
// De tijd van een venster: dezelfde schaal voor de klok in beeld en voor de grens (eerst telde de grens zonder de stand, #800).
const vensterSecs = (W) => scaleTimeLimit(assistTime(W.secs), cleanDifficulty(getSettings().difficulty));

function stageProgressText(world, def) {
  const text = stageProgressBase(world, def);
  const W = text ? inWindow(def) : null;
  return W ? `${text} · ${W.label} ${fmtTime(vensterSecs(W) - chainState().windowT)}` : text;
}

function stageProgressBase(world, def) {
  const S = chainState().stage;
  const st = def.stages && def.stages[chainState().stageIndex];
  if (!S || !st) return null;
  const list = def.heist ? def.stages.filter((q) => !q.only || q.only === heistApproach()) : def.stages;
  const n = `${list.indexOf(st) + 1}/${list.length}`;
  if (st.kind === 'pigeon' && S.flying) return `${st.label} · ${spotProgress(S.spotted.size, S.targets.filter(Boolean).length)}`;
  if (st.kind === 'hold') return `${st.label} · ${Math.min(100, Math.round(S.hold / st.time * 100))}%`;
  if (st.kind === 'bake' && S.bake) return `${st.label} · eierbal ${bakeProgress(S.bake).round}/${S.bake.rounds}`;
  if (st.kind === 'convoy' && chainState().convoy) { const sc = convoyStatus(world, chainState().convoy); return `${st.label} · ${sc.near}/${sc.total} bij elkaar`; }
  if (st.kind === 'airgates' && planeStageProgress(st, S)) return planeStageProgress(st, S);
  if (st.kind === 'escape') {
    if (S.target && !world.wanted) return `${st.label} · ${Math.round(afstandMeespeler(world, S.target.x, S.target.y))} m`;
    return `${S.target ? 'Schud de politie af' : st.label} · ${'★'.repeat(world.wanted)}`;
  }
  if (st.kind === 'chase' && st.race && S.finish) {
    const stand = wedBaanStand(world), mijn = stand.find((r) => r.slot === 0);
    const plek = mijn && stand.length > 1 ? ` · ${mijn.plek} van ${stand.length}` : '';
    return `${st.label} · nog ${Math.round(afstandMeespeler(world, S.finish.x, S.finish.y))} m${plek}`;
  }
  if (st.kind === 'chase' && S.target && S.target.parkedRoad) return `${st.parkedLabel || st.label} · ${Math.round(afstandMeespeler(world, S.target.x, S.target.y))} m`;
  if (st.kind === 'chase' && S.target) {
    const left = `${st.meter || 'banden'} ${Math.max(0, Math.round(100 - (S.hp0 - S.target.health) / st.hits * 100))}%`;
    return `${st.label} · ${left}${st.clock ? ` · ${st.clock} ${fmtTime((st.time || 180) - S.t)}` : ''}`;
  }
  if (st.kind === 'boatchase' && S.boat) return S.hold > 0 ? `${st.label} · aan boord ${Math.min(100, Math.round(S.hold / (st.boardTime || 2.5) * 100))}%` : `${st.label} · ${Math.round(afstandMeespeler(world, S.boat.v.x, S.boat.v.y))} m`;
  if (st.light && chainState().light) return `${st.label} · gezien ${Math.round(chainState().light.exposure * 100)}%${Number.isFinite(chainState().timeLeft) ? ` · het water komt over ${fmtTime(chainState().timeLeft)}` : ''}`;
  const lim = stageLimit(st);
  if (st.kind === 'goto' && lim > 0 && Number.isFinite(lim)) return `${st.label} · ${fmtTime(lim - S.t)}`;
  if (st.kind === 'train' && fjordTrainState()) {
    const ft = fjordTrainState();
    return `${st.label} · trein nog ${Math.max(0, Math.round(ft.cross.s - ft.t.c - ft.t.halfLen))} m`;
  }
  if (def.eggs && chainState().stageIndex >= def.eggs.from && chainState().eggs != null) {
    const limit = eggLimitKmh(def);
    const kmh = Math.round(eggSpeedKmh(chainState().eggPrev));
    return `${st.label} · ${eggText(def)} · ${kmh} km/u (max ${limit})${eggSpeedWarning(kmh, limit) ? ' · rem rustig' : ''}`;
  }
  return `${st.label} (${n})`;
}

// Jelle's banner (H10) from the stage that has it, with its rope knots.
function showMissionFlag(world, def, from) {
  const ps = def.stages.find((q) => q.flag);
  if (!ps) return;
  const c = resolveTarget(world, ps.flag, from);
  const ropes = ps.targets.map((t) => resolveTarget(world, t, from)).filter(Boolean);
  if (c) showTowerFlag({ x: c.x, y: c.y, z0: ps.flag.z0, z1: ps.flag.z1, width: ps.flag.width, ropes });
}

function enterStage(world, def, k) {
  chainState().stageIndex = k;
  const st = def.stages[k];
  const prev = chainState().stage;
  // #956: twee binnensets achter elkaar (de balie, de keuze, de balie) zijn één kamer:
  // dezelfde set blijft staan in plaats van bij elke stap opnieuw in en uit te faden.
  const reuse = !!(st && st.set && prev && prev.set && prev.set.kind === st.set);
  if (!st) { disposeStageDressing(); succeed(world, def); return; }
  disposeStageDressing(reuse);
  // a stage that belongs to one answer: ifTag / unlessTag (a choice of this mission or a remembered one)
  if ((st.ifTag && !choiceOn(st.ifTag)) || (st.unlessTag && choiceOn(st.unlessTag))) { enterStage(world, def, k + 1); return; }
  const p = hoofdspeler(world), from = { x: p.x, y: p.y };
  const S = { t: 0, hold: 0, here: from, target: resolveTarget(world, st.target, from), spotted: new Set(), holds: [], started: false, flying: false, said: 0 };
  if (st.kind === 'pigeon') {
    S.targets = st.targets.map((t) => resolveTarget(world, t, from));
    S.target = resolveTarget(world, { pigeonSpot: st.spot }, from);
    S.place = st.place ? resolveTarget(world, st.place, from) : null; // de naam van het gebouw, boven het gebouw in de wereld
    S.gullT = st.gulls ? st.gulls[1] : 0;
    if (st.flag && !hasTowerFlag()) showMissionFlag(world, def, from);
  }
  if (st.showFlag && !hasTowerFlag()) showMissionFlag(world, def, from);
  if (def.fjordTrain && k === 0) spawnFjordTrain(world);
  if (def.heist) {
    if (k === 0 && startHeist(world, def.heist)) {
      placeHeistProps(world, resolveTarget(world, def.heist.fuse, from), resolveTarget(world, def.heist.vitrine, from));
      // the cameras and the guard outside stand from the start (the plan shows them)
      // along the walk from the mission's own start, wherever the player happened to trigger it
      const origin = def.start && dist(from.x, from.y, def.start.x, def.start.y) > 12 ? def.start : from;
      // each watched walk runs from the target of the stage before it (M13: crane -> container -> Lammert), not from the
      // mission start: from the start the later walks of M13 were under 12 m and got no watchers at all (#1460, kwaliteit 0.70)
      let prev = origin;
      const lastWatch = def.stages.reduce((m, q, j) => (q.watch ? j : m), -1);
      def.stages.forEach((q, j) => {
        if (j > lastWatch) return;
        const to = q.target ? resolveTarget(world, q.target, prev) : null;
        if (q.watch) guardRoute(world, prev, to, q.watch, j);
        if (to) prev = to;
      });
    }
    if (st.only && st.only !== heistApproach()) { enterStage(world, def, k + 1); return; }
    if (st.vitrine && vitrineStand()) S.target = { ...vitrineStand(), label: st.label };
    const moved = heistEnterStage(world, st, S, k);
    if (moved) S.target = moved;
    const fi = def.stages.findIndex((q) => q.kind === 'fuse');
    if (fi >= 0 && k > fi) { closeFuse(); camerasOff(); }
  }
  if (st.kind === 'chase') {
    S.target = spawnChaseVehicle(world, def, st);
    S.hp0 = S.target ? S.target.health : 0;
    // no target yet: the road is still streaming in, so the stage waits instead of failing at once (#591)
    if (!S.target) S.spawnT = 0;
  }
  if (st.kind === 'train') {
    const ft = fjordTrainState();
    if (!ft || !ft.fjord) {
      // stopped before it got on: the train leaves without it
      sendFjordTrainAway();
      chainState().stage = S;
      nextStage(world, def);
      return;
    }
    S.target = fjordCrossing();
  }
  if (st.kind === 'scene' && st.dropFlag) dropFlag();
  prepareNextScene(world, def, k, S.target || from); // F4b: de scène van de volgende stap alvast voorbereiden (set, cast, shaders)
  if (st.kind === 'chase' && st.race) S.finish = resolveTarget(world, st.finish, from);
  // #955: een race eindigt bij een finish met publiek: boog, pylonen, hekken en
  // toeschouwers, en bij de start het startdoek. Het decor gaat met de stap mee.
  if (st.kind === 'chase' && st.race && S.finish) {
    const a = Math.atan2(S.finish.y - def.start.y, S.finish.x - def.start.x);
    S.raceDecor = [
      buildRaceDecor(world, { ...S.finish, a }, { title: 'FINISH' }),
      buildRaceDecor(world, { ...def.start, a: a + Math.PI }, { title: 'START', count: 4 }),
    ].filter(Boolean);
  }
  disposePlaneStage(world);
  if (st.kind === 'plane' || st.kind === 'airgates' || st.kind === 'landplane') enterPlaneStage(world, st, S);
  if (st.kind === 'boatchase') S.boat = spawnSkutsje(world, st);
  if (st.kind === 'boatchase' && S.boat) S.target = S.boat.v;
  if (st.kind === 'hold' && st.fireworks) { S.fwT = 1.5; S.fw = []; }
  if (st.kind === 'choice') enterChoice(S);
  if (st.kind === 'timing') enterTiming(S, st, choiceOn, { mode: cleanDifficulty(getSettings().difficulty), settings: getSettings() }); // #957: ruimere zone per stand en hulp
  if (st.kind === 'rit') enterRit(world, st, S);
  if (def.eggs && k === def.eggs.from) { chainState().eggs = 100; chainState().eggWarn = 100; chainState().eggVeh = null; chainState().eggFast = false; chainState().eggMeld = false; }
  chainState().stage = S;
  // #956: een stap die zich binnen afspeelt zet de kamer om de speler (kantoor, serverkamer,
  // het Loket, Oma's keuken). In een auto slaan we hem over: dan blijft de stap in de open
  // lucht, zoals eerst. Twee dezelfde sets achter elkaar houden dezelfde kamer.
  // echt binnen (docs/BINNENSETS-21-11.md): een stap die binnen hoort stapt eerst uit het voertuig, zodat de kamer er altijd staat
  if (st.set && p.inVehicle && !reuse) { try { p.exitVehicle(world.map, world); } catch (e) { /* de stap speelt dan buiten, zoals eerst */ } }
  if (st.set && !p.inVehicle) {
    // F4c: de set komt onder het zwart van de overgang neer (stagesets.js fadeIntoSet); dan pas ruimt de sweep de kamer leeg (onShow)
    S.set = reuse ? prev.set : buildStageSet(world, st.set, p, null, { variant: st.setVariant, onShow: () => forceClearSweep() });
    S.camWorld = world;
    if (S.set && !reuse) forceClearSweep();
    chainState().binnen = S.set ? stageSetBinnen(S.set) : null; // de plek 'binnen' (missiestaat; de hold van de set houdt de speler erop)
  }
  else if (reuse && prev && prev.set) { releaseStageSetCamera(SET_TAKES); disposeStageSet(prev.set); prev.set = null; }
  // #955: de aankleding van een missie (de naspeling in Bourtange, het erf van
  // Tinus) staat om het doel van deze stap, met de kijkrichting van de speler.
  if (st.dressing) {
    // AAA akte 3: `dressingAt` zet de aankleding op een eigen plek (naast een landingsstrook), niet om het doel van de stap
    const eigen = st.dressingAt && Number.isFinite(st.dressingAt.x) && Number.isFinite(st.dressingAt.y) ? st.dressingAt : null;
    const at = eigen || S.target || S.here || from;
    // #955 (M19): `dressingAlongRail` zet het perron langs het spoor bij het doel, niet met de kijkrichting van de speler mee
    const spoor = st.dressingAlongRail ? spoorHoek(getRoutes(), at.x, at.y) : null;
    S.dressing = buildMissionDressing(world, st.dressing, { x: at.x, y: at.y, a: spoor !== null ? spoor : p.angle });
  }
  // #963: een wachtstap krijgt een echte kring met passende spullen; de ring
  // licht op terwijl de klok loopt, zodat het wachten iets te zien geeft.
  // (#956) In een binnenset staat de kamer zelf al om de speler: geen kring op de vloer.
  // #1485: een timingstap met een wachtfiguur (de bewaker onder de kraankooi van M13) krijgt die figuur ook
  // V3a (#1460): op de quicktime-stand Normaal speelt M06 het volle tikspel, op Makkelijk en Overslaan de korte handeling (Houd E)
  S.vol = !!st.kort && !kortVoorStand(st, qteStandVan(getSettings()));
  if ((st.kind === 'hold' || (st.kind === 'timing' && st.wacht) || (st.kort && st.kort.ring && !S.vol)) && S.target && !S.set) S.wait = buildWaitDressing(st, S.target, st.radius || HOLD_RADIUS, world);
  // De regelkaart (step.kaart) is lokaal en alleen beeld; een stap zonder kaart krijgt niets (startKaart geeft null).
  S.kaart = st.kaart && !S.vol ? startKaart(st, `${def.id || def.label || 'm'}:${k}`) : null;
  if (st.openCam || st.beats) beatStart(world, st, S, st.dressingAt || S.target || S.here); // AAA akte 3 en 4: alleen beeld
  if (st.stars) { world.wanted = Math.max(world.wanted, st.stars); world.wantedDecayTimer = 0; }
  if (st.calm) { world.wanted = 0; world.wantedDecayTimer = 0; }
  if (st.bonus) chainState().timeLeft += st.bonus;
  if (st.setTime) chainState().timeLeft = st.setTime;
  const say = chainState().hijacked && st.sayHijacked ? st.sayHijacked : st.say;
  if (say) world.addMessage(say, 4.5);
  if (st.radio && contactMod) contactMod.queueStoryContact(withValidity({ via: 'radio', from: 'rikus', mood: 'night', ...st.radio }, MISSION_RADIO_VALID));
  // the new arc: a radio fragment and talk from the script, and the clock that runs faster (Het Loket)
  if (st.radioScript && contactMod) {
    const rs = st.radioScript;
    onStoryReady(rs.ids, () => {
      const lines = storyLines(rs.ids, { from: rs.from, to: rs.to }).map(([who, text, o]) => [who === 'V' ? 'rikus' : who, text, { tag: o.tag, ...(who === 'jelle' ? { card: 'jelle' } : {}) }]);
      if (lines.length) contactMod.queueStoryContact(withValidity({ via: 'radio', from: 'rikus', mood: 'night', caller: rs.caller || '', lines }, MISSION_RADIO_VALID));
    });
  }
  if (st.talk) { playTalkScenes(st.talk.ids, st.talk, { id: `${def.id || def.label}:${k}`, delay: st.talk.delay || 1 }); cueStoryRadio(st.talk.ids); } // M28.2: Rikus' plaat (muzieklijst C28)
  if (st.clock) { chainState().clockRate = st.clock; world.addMessage('De klok loopt harder: Jelle heeft de rij gekocht.', 4, { kind: 'gevaar', key: 'loket-klok' }); }
  if (st.posten) { try { postenBegin(world, def, k, chainState(), (t) => resolveTarget(world, t, from)); } catch (e) { chainState().posten = null; } } // Samen spelen (#983)
  saveCheckpoint(world, def, k);
}

// #213: remember this stage as the place a new attempt starts from (see missioncheckpoint.js for which stages count)
// G41 (besluit eigenaar 11-12): elke missiestap is een hervatpunt (missioncheckpoint.js isCheckpointStage); `step` zegt wat voor stap:
// een stage, een bereikt punt van een tocht ('wp', reachCheckpoint) of de rit na de stunt van M01 ('deliver', updateStuntPhase).
function saveCheckpoint(world, def, k, step = 'stage') {
  if (!chainState().checkpoints || chainState().phase !== 'active') return;
  if (step === 'stage' && !isCheckpointStage(def, k)) return;
  const p = hoofdspeler(world), v = chainState().vehicle;
  const usable = v && world.vehicles.includes(v) && !v.wrecked && !v.disabled;
  recordCheckpoint(chainState().checkpoints, makeCheckpoint({
    missionIndex: chainState().index, stageIndex: k, step, timeLeft: chainState().timeLeft, chain: chainState(),
    player: { x: p.x, y: p.y, angle: p.angle },
    vehicle: usable ? { x: v.x, y: v.y, angle: v.angle, inside: p.inVehicle === v } : null,
    heist: def.heist ? heistResumeState() : null,
  }));
}

// Zonder lange rit terug (G41): stond het missievoertuig bij het hervatpunt niet klaar (kapot, weg of nog niet bereikt), dan komt
// het nieuwe exemplaar van de start op de weg naast het hervatpunt, niet op de startplek kilometers verderop.
function vehicleToCheckpoint(world, v, cp) {
  if (!v || !cp) return;
  if (cp.vehicle) { v.x = cp.vehicle.x; v.y = cp.vehicle.y; v.angle = cp.vehicle.angle; }
  else if (cp.player) {
    const rs = roadSpot(world.map, cp.player.x, cp.player.y, true);
    const at = rs && rs.road && Number.isFinite(rs.x) && Math.hypot(rs.x - cp.player.x, rs.y - cp.player.y) < 60 ? rs : null;
    v.x = at ? at.x : cp.player.x + Math.cos((cp.player.angle || 0) + Math.PI / 2) * 4;
    v.y = at ? at.y : cp.player.y + Math.sin((cp.player.angle || 0) + Math.PI / 2) * 4;
    if (at && Number.isFinite(at.angle)) v.angle = at.angle;
  }
  v.speed = 0; v.vx = 0; v.vy = 0;
}

// A new attempt at a mission that failed after a checkpoint: back to that stage with the time, progress and vehicle of the moment.
function resumeFromCheckpoint(world, def) {
  const cp = chainState().resume;
  chainState().resume = null;
  if (!cp) return;
  const p = hoofdspeler(world), v = chainState().vehicle;
  if (cp.player) placeParty(world, cp.player);
  if (v && !(def.heist && !(cp.vehicle && cp.vehicle.inside))) {
    vehicleToCheckpoint(world, v, cp);
    if (cp.vehicle && cp.vehicle.inside && !p.inVehicle && typeof p.enterVehicle === 'function') p.enterVehicle(v, world);
  }
  // the choices of before the checkpoint first: entering a stage reads them (ifTag, timeIf, scriptIf)
  if (cp.progress && cp.progress.tags) chainState().tags = new Set(cp.progress.tags);
  if (def.heist || def.fjordTrain) enterStage(world, def, 0);
  if (def.heist) {
    // the approach, the mode and the role points of the run so far, and every door a stage before the checkpoint opened
    restoreHeistState(cp.heist);
    for (let j = 0; j < cp.stageIndex; j++) {
      const q = def.stages[j];
      if (q && q.opens && (!q.only || q.only === heistApproach())) openHeistDoor(q.opens);
    }
    // a checkpoint of before this rule (the getaway) knew no approach: the doors of both ways stand open, as before
    if (!cp.heist) for (const id of ['achterdeur', 'glasdeur']) openHeistDoor(id);
  }
  if (chainState().phase !== 'active') return;
  enterStage(world, def, cp.stageIndex);
  applyCheckpointProgress(cp, chainState());
  chainState().boarded = chainState().boarded || !!(cp.vehicle && cp.vehicle.inside);
  world.addMessage('Je begint opnieuw bij je laatste stap.', 3.5);
}

// G41: a tocht (checkpoint run without a race) picks up at the last point it reached, M01 at the drive after the stunt.
function resumeRunFromCheckpoint(world, def) {
  const cp = chainState().resume;
  chainState().resume = null;
  if (!cp) return false;
  const p = hoofdspeler(world), v = chainState().vehicle;
  if (cp.player) placeParty(world, cp.player);
  if (v) {
    vehicleToCheckpoint(world, v, cp);
    if (cp.vehicle && cp.vehicle.inside && !p.inVehicle && typeof p.enterVehicle === 'function') p.enterVehicle(v, world);
  }
  if (cp.step === 'wp') {
    chainState().wpIndex = cp.stageIndex;
    if (def.moment && cp.stageIndex >= def.moment.at) chainState().momentDone = true;
  } else if (cp.step === 'deliver' && chainState().stuntPhase) {
    stopStunt(world);
    chainState().stuntPhase = false;
    aaaStuntKlaar(world);
  }
  applyCheckpointProgress(cp, chainState());
  world.addMessage(cp.step === 'wp' ? 'Je begint opnieuw bij het laatste punt dat je haalde.' : 'De stunt staat erin: je begint opnieuw bij de rit.', 3.5);
  return true;
}

// M06 (AAA akte 1, #962): stroomkast, slot en vitrine als korte handeling. Houd E ingedrukt bij de prop; de voortgang
// loopt in de ring boven de prop (en in de kring op de grond als de stap die heeft), loslaten of weglopen zakt hooguit
// terug en mislukken kan niet. Alleen beeld en lokale stapstand: de rolstap van Samen spelen (heistRolStap) gaat eraan vooraf.
const KORT_STRAAL = { fuse: 3.2, lock: 2.2, crack: 1.8 };
function kortStap(world, st, S, dt) {
  if (!S.kort) S.kort = maakKort(st);
  const k = S.kort, t = S.target, p = hoofdspeler(world);
  if (!k) return true;
  const binnen = !!t && !p.inVehicle && dist(p.x, p.y, t.x, t.y) < (KORT_STRAAL[st.kind] || 2);
  tikKort(k, dt, { binnen, vast: !!(world.input && world.input.isDown('e')) });
  world.missionPrompt = binnen && !k.klaar ? kortPrompt(st, k, t) : null;
  if (S.wait) updateWaitDressing(S.wait, k.voortgang);
  if (!k.klaar) return false;
  world.missionPrompt = null;
  return true;
}

function nextStage(world, def) {
  const cur = def.stages[chainState().stageIndex];
  if (def.aaa && cur && cur.kind !== 'plan' && cur.kind !== 'scene' && cur.kind !== 'board') stingen.push(world, 'stap'); // AAA akte 1: een tussenstap klinkt
  // #962: een verhaalstap die geen QTE meer is, kan zijn gevolg als tag meegeven
  // (de windvlaag van M24, de duiven en de straten van M26). De tag telt gewoon
  // mee in de uitslag (def.tagAdjust/def.tagRows), net als een keuze of een timing.
  if (cur && cur.tag) (chainState().tags = chainState().tags || new Set()).add(cur.tag);
  dropPursuer(world);
  if (chainState().light && !(def.stages[chainState().stageIndex + 1] && def.stages[chainState().stageIndex + 1].light)) disposeLight();
  // #591: a stage the player skipped with O has not been done, so it earns no role point for the loot
  if (def.heist) heistLeaveStage(world, cur, { credit: !chainState().heistSkipStage });
  if (cur && cur.pay) {
    const amt = Math.min(cur.pay, Math.max(0, Math.floor(world.money)));
    world.money -= amt;
    const short = amt < cur.pay ? (cur.payShort || ` Oma Trijntje legt de laatste €${cur.pay - amt} bij.`) : '';
    world.addMessage(`Gekocht! ${cur.paid || 'Afgerekend'}, -€${amt}.${short}`, 4, { kind: 'missie', key: 'stage-paid' });
  }
  // F4m (#1460): een timingstap die niet via zijn eigen afloop eindigt (Doel voltooien in het verhaalpaneel, een overgeslagen stap) liet zijn
  // paneel staan: in M20 hing het fierljeppaneel van stap 5 nog boven alle drie de deuren van de kruitkelder. Wie de stap verlaat, sluit het.
  if (cur && cur.kind === 'timing') closeTiming();
  enterStage(world, def, chainState().stageIndex + 1);
}

// #591: the player holds O to skip a heist stage (heist.js offers it once the stage gives trouble).
// This is a player action, not the debug hook: the stage advances, but the run pays half the reward
// and the skipped stage earns no role point for the loot distribution. The mission stays playable.
function skipHeistStage(world) {
  const def = chainState().defs[chainState().index];
  const cur = def && def.stages ? def.stages[chainState().stageIndex] : null;
  if (!cur) return false;
  if (!chainState().heistSkip) {
    chainState().heistSkip = true;
    world.addMessage('Stuk overgeslagen. De inbraak levert de halve beloning op.', 4);
  }
  chainState().heistSkipStage = true;
  try {
    if (cur.kind === 'getaway') heistSkipGetaway(world, true);
    if (world.wanted) { world.wanted = 0; world.wantedDecayTimer = 0; } // an escape stage would wait for the police otherwise
    nextStage(world, def);
  } finally {
    chainState().heistSkipStage = false;
  }
  syncPub(world);
  return true;
}

// --- H14: Jelle's skûtsje sails the Diepenring (rondvaartchase.js route) -------
const SKUTSJE_MODEL = { ...BOAT_KINDS.skutsje, maxSpeed: 8 };

// The route a boat chase follows: the Diepenring (rondvaartchase.js), or the stage's own `path` (world points,
// M11 on the Reitdiep and the Lauwersmeer): { len, at(s) -> { x, y, a }, nearest(x, y) -> s }.
const pathRoutes = new WeakMap();
function chaseRoute(st) {
  if (!st.path) return { len: ROUTE_LENGTH, at: routeAt, nearest: (x, y) => routeS(x, y).s };
  let R = pathRoutes.get(st.path);
  if (R) return R;
  const pts = st.path, cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  const at = (s) => {
    s = clamp(s, 0, len);
    let i = 0;
    while (i < pts.length - 2 && cum[i + 1] < s) i++;
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const t = (s - cum[i]) / (cum[i + 1] - cum[i] || 1);
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, a: Math.atan2(by - ay, bx - ax) };
  };
  const nearest = (x, y) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const cp = closestPointOnSegment(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (cp.dist2 < bd) { bd = cp.dist2; best = cum[i] + cp.t * (cum[i + 1] - cum[i]); }
    }
    return best;
  };
  R = { len, at, nearest };
  pathRoutes.set(st.path, R);
  return R;
}

function spawnSkutsje(world, st) {
  const p = hoofdspeler(world);
  const R = chaseRoute(st);
  const here = R.nearest(p.x, p.y);
  const dir = here + 600 < R.len ? 1 : -1;
  const s0 = clamp(here + dir * (st.lead || 45), 0, R.len);
  const q = R.at(s0);
  const v = new Vehicle(q.x, q.y, q.a + (dir < 0 ? Math.PI : 0), { ...SKUTSJE_MODEL });
  v.isBoat = true;
  v.scripted = true;
  v.missionCar = true;
  v.driver = 'jelle';
  v.label = st.name || '';
  world.vehicles.push(v);
  chainState().skutsje = v;
  return { v, s: s0, dir, speed: 2, R };
}

function updateBoatChase(dt, world, def, st, S) {
  const B = S.boat;
  if (!B) { nextStage(world, def); return; }
  const v = B.v;
  if (v.driver !== 'jelle') { fail(world, def, st.lost); return; }
  if (!world.vehicles.includes(v)) world.vehicles.push(v);
  // samen (#525): de dichtstbijzijnde meespeler bepaalt de afstand, en elke boot van de groep telt langszij
  const naaste = teamActor(world, v);
  const d = dist(naaste.x, naaste.y, v.x, v.y);
  // a chase does not wait for the player: the skûtsje keeps its pace however far behind you are
  const want = 7;
  B.speed += clamp(want - B.speed, -2 * dt, 1.4 * dt);
  B.s += B.dir * B.speed * dt;
  if (B.s <= 0 || B.s >= B.R.len) { B.s = clamp(B.s, 0, B.R.len); B.speed = 0; }
  const q = B.R.at(B.s);
  v.x = q.x; v.y = q.y;
  v.angle = q.a + (B.dir < 0 ? Math.PI : 0);
  v.speed = B.speed;
  v.driftX = 0; v.driftY = 0;
  // the mast folds aft to pass under the bridges (models3d_vehicles.js)
  const c = Math.cos(v.angle), sn = Math.sin(v.angle);
  animateSkutsjeRig(v, 0.55, [-2, 2, 6, 10].some((k) => world.map.isOnBridge(v.x + c * k, v.y + sn * k)) ? 1 : 0, world.time);
  const alongside = groepsActeurs(world).some((a) => a.inVehicle && a.inVehicle.isBoat && dist(a.x, a.y, v.x, v.y) < (st.board || 8));
  if (alongside) {
    if (!S.said) { S.said = 1; world.addMessage(st.near || 'Langszij! Hou hem vast…', 2.5); }
    S.hold += dt;
    if (S.hold >= (st.boardTime || 2.5)) { B.speed = 0; v.speed = 0; nextStage(world, def); return; }
  } else S.hold = Math.max(0, S.hold - dt * 0.5);
  if (d > (st.escape || 230) || S.t > (st.time || 180)) fail(world, def, st.lost || 'het skûtsje is ontsnapt');
}

// --- M11: the coast guard's searchlight over the marsh (stage `light`, searchlightlogic.js) ----------
// The light stays up over consecutive stages that carry the same `light`; seen too long = the end of the sneaking.
function updateLightStage(dt, world, def, st, S) {
  if (!chainState().light) chainState().light = { ctl: createSearchlight(st.light), exposure: 0, t: 0, warned: false };
  const Lt = chainState().light;
  Lt.t += dt;
  if (Lt.ctl) Lt.ctl.update(Lt.t);
  const p = hoofdspeler(world), ref = p.inVehicle || p;
  const ang = sweepAngle(st.light, Lt.t);
  const inside = inBeam(st.light, ang, ref.x, ref.y);
  const coming = inside || inBeam({ ...st.light, half: (st.light.half || 0.17) * 3 }, ang, ref.x, ref.y);
  Lt.exposure = stepExposure(Lt.exposure, dt, inside, !!p.crouching, st.light);
  if (coming && !Lt.warned) { Lt.warned = true; world.addMessage(st.light.warn || 'Het licht! Bukken ({CTRL}), of weg uit de bundel.', 2.8, { kind: 'gevaar', key: 'zoeklicht' }); }
  else if (!coming && Lt.exposure < 0.1) Lt.warned = false;
  if (Lt.exposure >= 1) {
    fail(world, def, st.light.fail || 'in het licht van de kustwacht gezien');
    return true;
  }
  return false;
}

function disposeLight() {
  if (!chainState().light) return;
  if (chainState().light.ctl) chainState().light.ctl.dispose();
  chainState().light = null;
}

// AAA akte 3 (M16): de kroegkamer van een toast gaat weg zodra de toast voorbij is (en bij het einde van de missie).
function opruimToastSet() {
  const k = chainState().toastSet;
  if (k) { disposeStageSet(k); chainState().toastSet = null; }
}
function tikToastSet(dt) {
  const k = chainState().toastSet;
  if (!k) return;
  chainState().toastSetT = (chainState().toastSetT || 0) + dt;
  if (isCinematicActive('mission-scene')) updateStageSet(k, dt);
  else if (chainState().toastSetT > 1.5) opruimToastSet();
}

// De runner of een missiemodule meldt dat er iets gebeurde waarvoor een regel van de kaart (`bij`) wacht.
export function meldRegelkaart(sleutel) {
  const S = chainState().stage;
  if (S && S.kaart) meldKaart(S.kaart, sleutel);
  aaaMeld(sleutel); // de kaart van een missie zonder stappen (def.kaart)
}

// #963: de aankleding van een wachtstap (de kring met spullen) gaat mee met de
// stap: bij de volgende stap, bij slagen en bij mislukken.
// AAA M08: een missie zonder stappen (de fatbike-wandeling) kan aan het eind een figuur en spullen krijgen (`def.eindDressing`, een
// naam uit missiedecor.js): Oma Trijntje aan de Noorderhaven. Lokaal beeld; gaat weg bij slagen, mislukken en het volgende begin.
function startEindAankleding(world, def) {
  disposeEindAankleding();
  if (!def.eindDressing || !def.dest || !def.start) return;
  try {
    const a = Math.atan2(def.dest.y - def.start.y, def.dest.x - def.start.x);
    chainState().eindDressing = buildMissionDressing(world, def.eindDressing, { x: def.dest.x, y: def.dest.y, a });
  } catch (e) { chainState().eindDressing = null; }
}
function disposeEindAankleding() {
  const k = chainState().eindDressing;
  if (k) { try { disposeMissionDressing(k); } catch (e) { /* aankleding mag de missie nooit raken */ } chainState().eindDressing = null; }
}

function disposeStageDressing(keepSet = false) {
  disposeEindAankleding();
  chainState().eggKrat = removeEggCrates(chainState().eggKrat);
  const S = chainState().stage;
  if (S && S.aaa34) beatStop(S);
  if (S && S.wait) { disposeWaitDressing(S.wait); S.wait = null; }
  if (S && S.set && !keepSet) { releaseStageSetCamera(SET_TAKES); disposeStageSet(S.set); S.set = null; chainState().binnen = null; const cw = S.camWorld; if (cw && cw.cameraOverride && cw.cameraOverride.bron === 'binnenset') cw.cameraOverride = null; } // #956: de kamer gaat mee met de stap
  if (S && S.dressing) { disposeMissionDressing(S.dressing); S.dressing = null; } // #955: de aankleding gaat mee met de stap
  if (S && S.raceDecor) { for (const g of S.raceDecor) disposeRaceDecor(g); S.raceDecor = null; }
}

// M11: a hop over the water or the coast, Klaas' cutter: the pair stands at `spec` (a stage target), on foot
function warpPlayer(world, spec) {
  const p = hoofdspeler(world);
  const t = resolveTarget(world, spec, p);
  if (!t) return;
  if (p.inVehicle) p.exitVehicle(world.map, world);
  p.x = t.x; p.y = t.y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; p.gz = 0;
  p.water = null; p.swimming = false; p.climb = null;
  const c = world.companion;
  if (c && c.state !== 'dead') {
    if (c.inVehicle) { c.inVehicle.passenger = null; c.inVehicle = null; }
    c.x = t.x + 1.6; c.y = t.y + 0.6; c.vx = 0; c.vy = 0; c.water = null; c.swimming = false;
  }
  warpGasten(world, t); // de gasten van de sessie gaan mee (groepwarp.js)
  if (spec.clock != null && typeof world.clock === 'number' && missionHour(world, spec.clock, chainKey(world), groepSlots.get(chainKey(world)))) { world.clock = spec.clock; world.klokGezet = true; }
}

// --- M10: a limo on your tail (goto stage `pursuer`) -------------------------------
// It drives the road graph after you (the chase AI of vehicle.js, goal = where you are), so a quad that
// cuts over a wierdepad or through a churchyard loses it. Caught = it stays right on you for `caughtFor` s.
// pursuer { model, behind, cruise, caught, caughtFor, shake, name, fail, close, lostText }
function spawnPursuer(world, st, back = (st.pursuer.behind || 45), poging = 1) {
  const P = st.pursuer, eigen = hoofdspeler(world), ref = eigen.inVehicle || eigen;
  const a = ref.angle || 0;
  // F3i: een eigen beginplek (P.from, M22: de straat achter de eerste bocht) bij de eerste poging, als die niet ver weg ligt
  const van = poging === 1 ? pursuerFrom(P, ref) : null;
  const sx = van ? van[0] : ref.x - Math.cos(a) * back, sy = van ? van[1] : ref.y - Math.sin(a) * back;
  // F3g: roadSpot kiest bij een bezette plek (parkeerterrein, berm) een open plek zonder weg; dan het wegpunt zelf
  let spot = roadSpot(world.map, sx, sy, true);
  if (!spot.road && world.map.nearestRoadPoint) spot = world.map.nearestRoadPoint(sx, sy, 160, true) || spot;
  if (!spot.road) return null;
  let v = null;
  for (const pick of [0.1, 0.9]) {
    v = spawnVehicleOnRoad(world.map, spot.road, false, () => pick, false, false, spot, false, { ...P.model });
    // facing the player where the road allows
    if (spot.road.oneway || Math.cos(v.angle - Math.atan2(ref.y - v.y, ref.x - v.x)) > 0) break;
  }
  v.missionCar = true;
  v.chaseDodge = true;
  v.label = P.name || '';
  v.aiOpts = pursuerOpts(P, ref, Math.hypot(ref.x - v.x, ref.y - v.y));
  markChaser(v, 'limoAchter');
  return v;
}

// Hoe ver achter je de achtervolger verschijnt bij poging n (1, 2, ...): eerst P.behind, daarna om en om dichterbij en op de plek zelf
// (de dichtstbijzijnde weg), zodat een start zonder weg achter je hem niet voorgoed kwijt is.
// F3i: de eigen beginplek van de achtervolger (P.from: [x, y]), alleen als je er niet te ver vandaan bent (dan was je een andere kant
// op en geldt gewoon "achter je"). Puur, voor de test.
export const PURSUER_FROM_MAX = 90;
export const pursuerFrom = (P, ref) => (P && Array.isArray(P.from) && ref && Math.hypot(P.from[0] - ref.x, P.from[1] - ref.y) <= PURSUER_FROM_MAX ? P.from : null);

export const pursuerSpawnBack = (P, n) => { const b = (P && P.behind) || 45; return n <= 1 ? b : [b * 0.5, 0, b][(n - 2) % 3]; };

// Hoe lang de achtervolger op je bumper mag zitten voor het "ingehaald" is: de stand schaalt het als een tijdvenster (Ontspannen ruimer, Uitdagend krapper).
export const pursuerCaughtFor = (P, mode) => scaleTimeLimit((P && P.caughtFor) || 3, mode);

// F3l: de chase-opties van de achtervolger: jouw plek als doel, recht op je af als je dichtbij bent (pursue: het voertuig of
// lichaam waar hij op jaagt, traffic.js/pursuit.js) en een cruise die meeschaalt met jouw snelheid (pursuerpace.js).
function pursuerOpts(P, ref, d) {
  const top = ref.model ? speedCap(ref) : 0;
  const cruise = pursuerCruise({ base: P.cruise || 14, refSpeed: ref.speed || Math.hypot(ref.vx || 0, ref.vy || 0), refTop: top, d, mode: cleanDifficulty(getSettings().difficulty) });
  return { goal: { x: ref.x, y: ref.y }, chase: true, cruise, pursue: ref };
}

function updatePursuer(dt, world, def, st, S) {
  const P = st.pursuer;
  // F3g (0.70): geen weg achter je (M22: midden in het weiland) gaf null en daarna nooit meer een poging: geen achtervolger
  // en dus ook geen dreiging. Nu elke tel opnieuw, om en om achter je en bij je in de buurt (pursuerRetry).
  if (S.limo === undefined || (S.limo === null && !S.lost && (S.limoRetry = (S.limoRetry || 0) - dt) <= 0)) {
    S.limoTry = (S.limoTry || 0) + 1;
    S.limo = spawnPursuer(world, st, pursuerSpawnBack(P, S.limoTry), S.limoTry);
    if (S.limo) world.vehicles.push(S.limo);
    else S.limoRetry = 1;
  }
  const v = S.limo;
  if (!v) return false;
  if (S.lost) return false;
  // wrecked, or taken out of the world: the chase is over
  if (!world.vehicles.includes(v) || v.wrecked) { S.lost = true; S.limo = null; return false; }
  const eigen = hoofdspeler(world), ref = eigen.inVehicle || eigen;
  const d = dist(ref.x, ref.y, v.x, v.y);
  S.limoD = d; // AAA M10: de afstandsmeter in de HUD (pub.limoAfstand), alleen beeld
  S.limoHoek = hoekTot(ref.angle || 0, Math.atan2(v.y - ref.y, v.x - ref.x));
  if ((S.goalT = (S.goalT || 0) - dt) <= 0) {
    S.goalT = 0.4;
    v.aiOpts = pursuerOpts(P, ref, d);
  }
  // F3l: "op je bumper" is ook raak als de bumpers elkaar net raken bij een lange auto (de limo is 5,6 m)
  S.caughtT = d < Math.max(P.caught || 7, pursueGap(v, ref) + 1.2) ? (S.caughtT || 0) + dt : Math.max(0, (S.caughtT || 0) - dt * 0.7);
  if (d < (P.close || 22) && !S.warned) { S.warned = true; meldRegelkaart('limo'); world.addMessage(P.closeText || 'De limo zit op je bumper!', 2.6, { kind: 'gevaar', key: 'pursuer-close' }); }
  else if (d > (P.close || 22) * 2) S.warned = false;
  if (S.caughtT > pursuerCaughtFor(P, cleanDifficulty(getSettings().difficulty))) {
    fail(world, def, P.fail || 'de limo haalt je in');
    return true;
  }
  // F3l: echt ontsnapt (ver weg, en dat een tijd lang): hij geeft op, ook als hij de grens van P.shake nog net niet haalt
  S.farT = pursuerFarStep(S.farT || 0, d, P.shake || 170, dt);
  if (d > (P.shake || 170) || S.farT > pursuerGiveUpAfter(getSettings().difficulty)) {
    S.lost = true;
    world.addMessage(P.lostText || 'De limo raakt je kwijt.', 3.2);
    const i = world.vehicles.indexOf(v);
    if (i >= 0) world.vehicles.splice(i, 1);
    S.limo = null;
  }
  return false;
}

// De hoek van een punt t.o.v. waar je naar kijkt, in (-pi, pi]: 0 is recht voor je, pi is recht achter je.
function hoekTot(kijk, naar) {
  let h = naar - kijk;
  while (h > Math.PI) h -= Math.PI * 2;
  while (h <= -Math.PI) h += Math.PI * 2;
  return h;
}

function dropPursuer(world) {
  const v = chainState().stage && chainState().stage.limo;
  if (!v) return;
  const i = world.vehicles.indexOf(v);
  if (i >= 0) world.vehicles.splice(i, 1);
  chainState().stage.limo = null;
}

// --- H15: the trauma heli (helirun.js) as one stage -----------------------------
function updateHeliStage(dt, world, def, st, S) {
  // Samen spelen (#525): de piloot mag een gast zijn; de stage kiest hem uit de groep.
  const p = teamActor(world, S.target, (a) => a.inVehicle && a.inVehicle.isHeli) || hoofdspeler(world);
  if (S.result) {
    if (S.result.success) nextStage(world, def);
    else fail(world, def, S.result.aborted ? 'de vlucht is afgebroken' : st.lost || 'de ballon is ontsnapt');
    return;
  }
  if (S.started || isCinematicActive()) return;
  // M12 (variant rooster) is Dijkstra's heli at Lauwersoog; the old H15 is Rotor Roelf's on Eelde
  const rooster = st.variant === 'rooster';
  if (p.inVehicle && !p.inVehicle.storyDemo) { hint(world, rooster ? 'Uitstappen: Dokter Dijkstra wacht bij de heli.' : 'Uitstappen: Rotor Roelf wacht bij zijn heli.'); return; }
  if (S.target && dist(p.x, p.y, S.target.x, S.target.y) > 30) { hint(world, st.hint || 'Naar het helidek van Rotor Roelf, op Eelde.'); return; }
  S.started = startHeliRun({ variant: st.variant, actor: p, onFinish: (res) => { S.result = res; } });
  if (heliStartVerdict(S.started, S.t, world) === 'sla-over') { world.addMessage(rooster ? 'Dijkstra vliegt zelf. Hij brengt de aktetas.' : 'Rotor Roelf vliegt zelf. Dijkstra brengt de Eierbal.', 4); nextStage(world, def); }
}

// --- M14 De dijk: de straatrace als wedstrijd tegen elkaar (#443) -----------------
// Met gasten loopt de race van de opdracht via de baanlaag (coopwedstrijdbaan.js, soort 'baan'): iedereen dezelfde auto
// van Lammert, één gezamenlijke start bij het begin van de dijk, de tussenstand op het bord en de uitslag met een
// beloning per plek in eigen geld en racepunten. Wie nee zegt of niet meedoet, kijkt mee op het bord van de race
// (coopwedstrijd3d.js). Zonder gasten blijft het de gewone race tegen de trekker-limo van Jelle: de opdracht zelf
// verandert niet, de host moet nog steeds als eerste bij de sluis zijn.
const DIJK_COUNTDOWN = 4;      // s: het gezamenlijke aftellen bij de start
const DIJK_CAP_S = 600;        // s: de wedstrijd duurt hooguit tien minuten
const DIJK_NA_EERSTE_S = 120;  // s: zoveel tijd krijgen de anderen na de eerste
const DIJK_GRID = { terug: 6, rij: 8, zij: 2.4 }; // m: de startrijen achter de lijn, om en om links en rechts
let dijkRun = null;            // de lopende wedstrijd van de straatrace (#443)

// De stap van de straatrace in de opdracht die nu loopt, of null.
function dijkStage() {
  if (!chainState() || chainState().phase !== 'active' || !chainState().defs) return null;
  const def = chainState().defs[chainState().index], st = def && def.stages && def.stages[chainState().stageIndex], S = chainState().stage;
  return st && st.kind === 'chase' && st.race && S && S.finish ? { def, st, S } : null;
}

// De wedstrijdlaag start de race: een auto per deelnemer op de startrij (dezelfde auto voor iedereen) en een aftellen.
function startDijkRace(world, sc) {
  const d = dijkStage(), basis = chainState() && chainState().vehicle;
  if (!d || !basis || basis.wrecked || !sc || !sc.baan) return false;
  const fin = d.S.finish, start = d.def.start;
  const len = Math.hypot(fin.x - start.x, fin.y - start.y) || 1;
  const ang = Math.atan2(fin.y - start.y, fin.x - start.x);
  const ux = Math.cos(ang), uy = Math.sin(ang), auto = {};
  for (let k = 0; k < sc.deeln.length; k++) {
    const dln = sc.deeln[k], terug = DIJK_GRID.terug + Math.floor(k / 2) * DIJK_GRID.rij, zij = (k % 2 ? 1 : -1) * DIJK_GRID.zij;
    const x = start.x - ux * terug - uy * zij, y = start.y - uy * terug + ux * zij;
    if (!dln.slot) {
      const p = hoofdspeler(world);
      if (p.inVehicle && p.inVehicle !== basis) p.exitVehicle(world.map, world);
      basis.x = x; basis.y = y; basis.angle = ang; basis.speed = 0; basis.road = null;
      if (world.map.spawnZ) basis.z = world.map.spawnZ(x, y);
      if (p.inVehicle !== basis) p.enterVehicle(basis, world);
      auto[0] = basis;
      continue;
    }
    const v = new Vehicle(x, y, ang, { ...basis.model });
    v.z = world.map.spawnZ ? world.map.spawnZ(x, y) : 0;
    v.road = null; v.speed = 0;
    world.vehicles.push(v);
    const l = lichaamVan(world, dln.slot);
    if (l) { l.x = x; l.y = y; l.angle = ang; l.vx = 0; l.vy = 0; }
    const inCar = bestuurInstappenIn(world, dln.slot, v);
    if (!inCar.gedaan && world.coopMeld) world.coopMeld(dln.slot, 'Je auto staat klaar: stap in en druk op {E}. Bij het aftellen gaat iedereen samen weg.');
    auto[dln.slot] = v;
  }
  const t = d.S.target;
  dijkRun = { S: d.S, def: d.def, sc, fin, len, reach: d.st.radius || 16, auto, af: DIJK_COUNTDOWN, said: null, rival: d.S.rivalHold || (t ? { x: t.x, y: t.y, angle: t.angle } : null) };
  d.S.wed = true;
  world.addMessage('Iedereen dezelfde auto, één start. Bij het aftellen gaat iedereen samen weg.', 4);
  return true;
}

// Iedereen en de trekker-limo staan stil zolang er gewacht of afgeteld wordt (startLockUntil houdt ook de gasten stil).
function holdWacht(world, S) {
  const t = S.target;
  if (t && S.rivalHold) { t.speed = 0; t.throttle = 0; t.x = S.rivalHold.x; t.y = S.rivalHold.y; t.angle = S.rivalHold.angle; }
  const v = hoofdspeler(world).inVehicle;
  if (v) { v.speed = 0; v.throttle = 0; }
  holdStartLock(world, [v, S.target], world.time + 0.25);
}
function holdDijk(world, r) {
  for (const slot in r.auto) { const v = r.auto[slot]; if (v) { v.speed = 0; v.throttle = 0; } }
  const t = r.S.target;
  if (t && r.rival) { t.speed = 0; t.throttle = 0; t.x = r.rival.x; t.y = r.rival.y; t.angle = r.rival.angle; }
  holdStartLock(world, [...Object.values(r.auto), t], world.time + 0.25);
}

// Elke frame van de host: het aftellen, de tussenstand per deelnemer en de finish. Loopt door tot iedereen binnen is,
// ook als de opdrachtstap al voorbij is.
function tikDijkRun(world, dt) {
  const r = dijkRun;
  if (!r) return;
  const n = world.coopNet, sc = n && n.wed && n.wed.sc;
  if (!sc || sc.id !== 'dijkrace') { stopDijkRun(world); return; } // de wedstrijd is klaar of gestopt
  if (r.S.wacht) { // nog wachten op Meedoen?: niemand rijdt weg
    if (n.wed.u) {
      holdDijk(world, r);
      if (!r.said) { r.said = 'wacht'; world.addMessage('Wachten op de anderen: {J} = ja, {N} = nee. Daarna samen weg.', 4); }
      return;
    }
    r.S.wacht = false;
  }
  if (r.af > 0) { // het gezamenlijke aftellen: alle auto's staan stil
    r.af -= dt;
    holdDijk(world, r);
    const sec = Math.max(0, Math.ceil(r.af - 0.5));
    if (r.said !== sec) {
      r.said = sec;
      const tekst2 = sec > 0 ? String(sec) : 'RIJDEN!';
      for (const d of sc.deeln) if (d.slot && world.coopMeld) world.coopMeld(d.slot, tekst2);
      if (r.auto[0]) world.addMessage(tekst2, sec > 0 ? 0.5 : 1.4, { key: 'dijk-count', exact: true });
    }
    if (r.af <= 0) holdStartLock(world, [], 0);
    return;
  }
  // de voortgang: de afstand tot de sluis is de etappe, de sluis zelf de finish
  for (const d of sc.deeln) {
    const v = r.auto[d.slot];
    if (!v || v.wrecked || v.sinking) continue;
    const af = Math.hypot(r.fin.x - v.x, r.fin.y - v.y), e = dijkEtappe(af, r.len, sc.cps, r.reach);
    wedHostBaan(world, d.slot, { cp: e.cp, s: e.s, klaar: e.klaar, tijd: e.klaar ? Math.max(0, sc.t - DIJK_COUNTDOWN) : null });
  }
}

// De wedstrijd is klaar (of weg): de gasten uit hun auto en de auto's van de race opruimen.
function stopDijkRun(world) {
  const r = dijkRun;
  if (!r) return;
  dijkRun = null;
  for (const d of r.sc.deeln) if (d.slot) bestuurLos(world, d.slot);
  for (const d of r.sc.deeln) {
    const v = d.slot && r.auto[d.slot], i = v ? world.vehicles.indexOf(v) : -1;
    if (i >= 0 && !v.driver && !v.passenger) world.vehicles.splice(i, 1);
  }
  if (r.S) { r.S.wed = false; r.S.rivalHold = null; }
  holdStartLock(world, [], 0);
}

// De uitslag van de wedstrijd: de host krijgt zijn plek en beloning, de gasten zijn al betaald door de wedstrijdlaag.
function eindDijkRace(world, res) {
  if (res && res.jij) {
    const jij = res.jij;
    if (jij.geld > 0) world.addMessage(`Beloning: ${euro(jij.geld)}`, 4);
    dijkPrijs(world, jij.geld, jij.xp);
  }
  stopDijkRun(world);
}

// De wedstrijd van de straatrace bij de wedstrijdlaag (multiplayerwedstrijd.js). Geen herhaling: de race hoort bij een
// opdrachtstap en een rematch zou de stap opnieuw beginnen zonder de opdracht.
registreerWedstrijd('dijkrace', {
  naam: 'De dijkrace', soort: 'baan', vak: 'race', minSpelers: 2, geenHerhaling: true,
  startNu: 'De race begint zodra iedereen gekozen heeft.', // de opdrachtstap heeft geen E bij een kassa
  opties: () => ({ cps: DIJK_CP, cpNaam: 'etappes', cap: DIJK_CAP_S, naEerste: DIJK_NA_EERSTE_S }),
  start: (w, sc) => startDijkRace(w, sc),
  blok: () => (dijkStage() ? null : 'Deze race hoort bij de opdracht De dijk.'),
  extra: () => ({ v: 'dijk' }),
  weg: (w, sc, slot) => { // een gast valt weg: hij stapt uit en zijn auto blijft staan (de rest rijdt door)
    const v = dijkRun && dijkRun.auto[slot], los = bestuurLos(w, slot);
    if (v) { v.speed = 0; v.throttle = 0; v.handbrake = true; }
    return los || !!v;
  },
  eind: (w, res) => eindDijkRace(w, res),
  solo: () => { const d = dijkStage(); if (d) d.S.net = false; return true; }, // niemand deed mee: de gewone race tegen de limo
});

// --- M14 (new story): a race to a spot against a rival on the road network. Whoever is first at `finish` wins; the
// rival drives like the fleeing vehicle of a chase (it has no route data, it follows the roads). Without a rival
// (no road to put it on) it is a drive to the finish.
function updateChaseRace(world, def, st, S, dt = 0) {
  const p = hoofdspeler(world);
  const fin = S.finish;
  if (!fin) { nextStage(world, def); return; }
  // samen spelen (#443): met gasten is de straatrace een wedstrijd tegen elkaar, via de baanlaag
  if (S.net == null) {
    const uit = wedNodigUit(world, 'dijkrace');
    S.net = !!uit.ok; S.wacht = S.net; // eerst Meedoen? (J of N, 10 s), daarna het aftellen
  }
  if (S.net) {
    if (S.wacht) { // de uitnodiging loopt: tikDijkRun houdt iedereen en de limo stil
      const W = world.coopNet && world.coopNet.wed;
      if (W && W.u) {
        if (S.rivalHold == null && S.target) S.rivalHold = { x: S.target.x, y: S.target.y, angle: S.target.angle };
        holdWacht(world, S); // iedereen (en de limo) staat stil tot de keuze er is
        if (!S.wachtSay) { S.wachtSay = true; world.addMessage('De anderen kiezen of ze meedoen. Daarna gaat het samen weg.', 4); }
        return;
      }
      S.wacht = false;
      if (!dijkRun) S.net = false; // niemand deed mee (of het starten lukte niet): de gewone race tegen de limo
    }
    if (S.net && dijkRun && dijkRun.af > 0) return; // het gezamenlijke aftellen
  }
  const t = S.target && world.vehicles.includes(S.target) && !S.target.wrecked ? S.target : null;
  if (t) {
    // F3v (#1460): het elastiek (pursuerpace.js rivalShare): voor jou rijdt hij trager, achter jou iets harder; wie niets doet krijgt
    // zijn volle cruise. Op aiOpts.cruise, dus in de verkeers-AI en op papier (offstagerun.js). Voor: de voorste meespeler (#452).
    if (t.aiOpts) {
      if (S.rivalBase == null) S.rivalBase = t.aiOpts.cruise || 15;
      const lead = afstandMeespeler(world, fin.x, fin.y) - dist(t.x, t.y, fin.x, fin.y);
      t.aiOpts.cruise = rivalCruise(S, { base: S.rivalBase, speed: (p.inVehicle || p).speed, lead, dt, mode: getSettings().difficulty });
    }
    S.rivalBest = Math.min(S.rivalBest ?? Infinity, dist(t.x, t.y, fin.x, fin.y));
    if (S.rivalBest < (st.rivalRadius || 40)) { fail(world, def, st.lost || 'de ander was eerder bij de finish'); return; }
  }
  if (dist(p.x, p.y, fin.x, fin.y) < (st.radius || 16)) {
    if (t) { t.chaseTarget = false; t.missionCar = false; t.aiOpts = { ...t.aiOpts, chase: false }; }
    if (st.won) world.addMessage(st.won, 4);
    nextStage(world, def);
  }
}

// --- H18: Durk & Douwe's fireworks rain down on a hold stage --------------------
const FW_COLORS = [[1, 0.35, 0.3], [1, 0.85, 0.3], [0.4, 0.8, 1], [0.6, 1, 0.5], [1, 0.5, 0.9]];

function updateFireworks(dt, world, def, st, S) {
  const fw = st.fireworks;
  const p = hoofdspeler(world);
  const c = S.target;
  if ((S.fwT -= dt) <= 0) {
    S.fwT = fw.every[0] + Math.random() * (fw.every[1] - fw.every[0]);
    // mostly around the player, so standing still at the stall is not enough
    const close = dist(p.x, p.y, c.x, c.y) < (st.radius || HOLD_RADIUS) * 2.5;
    const aim = close && Math.random() < 0.6 ? p : c;
    const a = Math.random() * Math.PI * 2, r = Math.random() * 5;
    S.fw.push({ x: aim.x + Math.cos(a) * r, y: aim.y + Math.sin(a) * r, t: 1.3 });
    const f = S.fw[S.fw.length - 1];
    (world.audioEvents || (world.audioEvents = [])).push({ kind: 'weapon', sub: 'incoming', x: f.x, y: f.y });
  }
  for (let i = S.fw.length - 1; i >= 0; i--) {
    const f = S.fw[i];
    f.t -= dt;
    if (f.t > 0) {
      // a whistling trail coming down, so you can see where it lands
      spawnFxSpark(f.x, 1 + f.t * 9, f.y, (Math.random() - 0.5) * 2, -6, (Math.random() - 0.5) * 2, 0.35);
      continue;
    }
    S.fw.splice(i, 1);
    (world.audioEvents || (world.audioEvents = [])).push({ kind: 'weapon', sub: 'burst', x: f.x, y: f.y, z: 1.5 });
    const [r0, g0, b0] = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      spawnFxPuff(f.x, 1.2, f.y, Math.cos(a) * 6, 2 + Math.random() * 3, Math.sin(a) * 6, 0.7, 0.25, 0.9, r0, g0, b0, 0.95, 2.4, 0);
      spawnFxSpark(f.x, 1, f.y, Math.cos(a) * 8, 3 + Math.random() * 5, Math.sin(a) * 8, 0.6);
    }
    if (!p.inVehicle && dist(p.x, p.y, f.x, f.y) < (fw.hit || 2.2) && !isKnockedDown(p, world)) {
      const a = Math.atan2(p.y - f.y, p.x - f.x);
      knockDown(p, world, { vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, vz: 3, kind: 'blast', lieFor: 1 });
      S.hold = Math.max(0, S.hold - (fw.cost || 3));
      world.addMessage(fw.hitText || 'Pang! Vol raak.', 2.2);
    }
  }
}

// --- H17: the egg meter, from the volkstuin to the stall: no hard braking --------
// def.eggs.count (M09: sixty eggs): the meter reads as eggs still whole
function eggText(def) {
  const n = def.eggs.count, vr = eggVracht(def);
  return n ? `${Math.round(chainState().eggs / 100 * n)} van ${n} ${vr.meervoud} heel` : `${vr.meter} ${Math.round(chainState().eggs)}%`;
}

function updateEggs(dt, world, def) {
  const v = hoofdspeler(world).inVehicle;
  if (!v || chainState().eggs == null || !dt) { chainState().eggVeh = null; if (!v) chainState().eggKrat = removeEggCrates(chainState().eggKrat); return; }
  // #955: alleen de eieren (M09) staan in kratten achterop; M28 heeft eigen dozen
  if (!def.eggs.vracht) chainState().eggKrat = showEggCrates(chainState().eggKrat, v, v.z || (world.map.groundHeightAt ? world.map.groundHeightAt(v.x, v.y, 0) || 0 : 0));
  const sp = Math.abs(v.speed);
  if (chainState().eggVeh === v) {
    const decel = (chainState().eggPrev - sp) / dt;
    let loss = decel > 13 ? (decel - 13) * dt * 1.4 : 0;
    // M09: de wierdepaden zitten vol gaten; de tractor mag vol gas tot 40 km/u,
    // pas daarboven en bij hard remmen/stoten breken er eieren (#824).
    if (def.eggs.rough) loss += eggSpeedLoss(sp, def.eggs.rough, dt);
    if (v.health < chainState().eggHp) loss += (chainState().eggHp - v.health) * 1.2;
    if (loss > 0.4 && !chainState().eggMeld) { chainState().eggMeld = true; meldRegelkaart('eierstoot'); } // AAA akte 2: de eierkaart toont de voorraad bij de eerste stoot
    const eierVoor = chainState().eggs;
    chainState().eggs = Math.max(0, chainState().eggs - loss);
    if (Math.floor(chainState().eggs) < Math.floor(eierVoor)) { if (eierVoor - chainState().eggs >= 3) haakFx(world, 'kratten_klets'); else haakFx(world, 'ei_breuk'); } // ronde 4: eierbreuk, bij een zware stoot de krat
  }
  chainState().eggVeh = v;
  chainState().eggPrev = sp;
  chainState().eggHp = v.health;
  // #824: waarschuw ruim vóór de breekgrens; één keer per overschrijding.
  const eggLimit = eggLimitKmh(def);
  const eggKmh = eggSpeedKmh(sp);
  if (eggSpeedWarning(eggKmh, eggLimit)) {
    if (!chainState().eggFast) {
      chainState().eggFast = true;
      world.addMessage(`Te snel: boven ${eggLimit} km/u ${eggVracht(def).breekt}. Rem rustig.`, 3.5, { kind: 'tip', missie: true, key: 'egg-speed' });
    }
  } else if (eggKmh < eggLimit - 6) chainState().eggFast = false;
  // #663: twee waarschuwingen vóór de faalgrens (75, 60, 45; M09 faalt onder 38%)
  for (const lvl of [75, 60, 45]) {
    if (chainState().eggs < lvl && chainState().eggWarn > lvl) {
      chainState().eggWarn = lvl;
      const vr = eggVracht(def);
      world.addMessage(`${lvl > 70 ? vr.krak : lvl > 50 ? vr.nogeen : def.eggs.failAt != null ? 'Nog één stoot en de missie mislukt.' : vr.laatste} ${eggText(def)}`, 2.8);
    }
  }
  if (chainState().eggs <= def.eggs.failAt) fail(world, def, eggFailText(def, chainState().eggs));
}

const MODE_HINT = {
  vehicle: 'Met de auto, hè. Die hoort erbij.',
  foot: 'Uitstappen. Dit doe je te voet.',
  boat: 'Dit gaat over het water. Pak een boot.',
};

const GROEPSTAPPEN = new Set(['goto', 'hold', 'board', 'escape', 'chase']); // stappen die de vlag iedereen zelf lezen (of die er niet voor gelden)

function modeOk(p, mode) {
  if (mode === 'foot') return !p.inVehicle;
  if (mode === 'boat') return !!(p.inVehicle && p.inVehicle.isBoat);
  if (mode === 'vehicle') return !!chainState().vehicle && p.inVehicle === chainState().vehicle;
  return true;
}

// The staging (cutscenes_akte*.js) of a stage scene: its one script scene ('M20.2'), or the slice of it that it plays ('M26.4#7-14').
// The reveal of the case (M06.3) has a hand-made camera for the whole scene (shotAll below): its staging only brings the people.
// F4b (#1460): begint de stap die naar een scène leidt, dan bouwt het spel de set en de cast van die scène alvast (buiten beeld) en linkt het
// hun shaders, terwijl de speler er nog heen loopt (missionstory.js prepareStagedScene). Zo begint de scène zonder zwarte wacht op de GPU.
// Alleen voor scènes met een regie (stagingKey); lokaal per speler, geen netwerkbericht: elke speler (ook een gast) speelt de scène zelf.
// F4c (#1460): gaat de volgende stap een binnenset in (st.set: kantoor, Loket, Oma's keuken, de kamers), dan bouwt het spel die set alvast buiten
// beeld en linkt het zijn shaders (stagesets.js prepareStageSet): de overgang naar binnen blijft dan kort zwart. Twee dezelfde sets achter elkaar
// houden dezelfde kamer (enterStage reuse): dan niets voor te bereiden.
function prepareNextScene(world, def, k, at) {
  const nx = def && def.stages && def.stages[k + 1];
  const cur = def && def.stages && def.stages[k];
  if (nx && nx.set && !(cur && cur.set === nx.set)) {
    try { prepareStageSet(nx.set, at || hoofdspeler(world), { variant: nx.setVariant || null }); } catch (e) { devWarn('missions', e); /* voorbereiden is een hulpmiddel */ }
  }
  if (!nx || nx.kind !== 'scene' || !nx.script) return;
  const key = stagingKey(nx);
  if (!key) return;
  try { prepareStagedScene(world, key, scenesReady(nx.script.ids) ? storyLines(nx.script.ids, nx.script) : [], at); } catch (e) { devWarn('missions', e); /* voorbereiden is een hulpmiddel */ }
}

function stagingKey(st) {
  const sc = st.script;
  if (!sc || sc.ids.length !== 1) return null;
  if (sc.from || sc.to) return `${sc.ids[0]}#${sc.from || 0}-${sc.to == null ? '' : sc.to}`;
  return sc.ids[0];
}

function playStageScene(world, st, S) {
  // the new arc's stage scenes say the script's lines (storytext.js)
  // a consequence picks the scene: the baking score (scriptTier) or an answer's tag (scriptIf)
  if (st.scriptTier && st.script) st = { ...st, script: { ...st.script, ids: st.scriptTier[juryTier()] || st.script.ids } };
  if (st.scriptIf && st.script) { const hit = st.scriptIf.find((q) => choiceOn(q.tag)); if (hit) st = { ...st, script: { ...st.script, ids: hit.ids } }; }
  if (st.script && scenesReady(st.script.ids)) {
    const sl = storyLines(st.script.ids, st.script);
    if (sl.length) st = { ...st, lines: sl };
  }
  const eigen = hoofdspeler(world); // de scène en de camera's horen bij de speler van dit apparaat
  const c = S.target || { x: eigen.x, y: eigen.y };
  const name = (who) => (who === 'T' ? 'Tammo' : who === 'A' ? 'Anita' : storySpeakerName(who));
  let at = st.reveal ? REVEAL.card : 0.6;
  const lines = (st.lines || []).map(([who, text]) => {
    const dur = readingTime(text, getSettings().readingTime);
    const l = { speaker: name(who), text, at, dur };
    at += dur + 0.1;
    return l;
  });
  const orbit = (a0, r, h) => (u) => {
    const a = a0 + u * 0.7;
    return { position: { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, z: h }, lookAt: { x: c.x, y: c.y, z: 1.4 }, fov: 46 };
  };
  let shot = orbit(eigen.angle + 2.4, 9, 3.2);
  if (st.reveal) {
    // the empty case (heist.js lifts the dome on REVEAL's clock)
    const v = vitrineSpot() || c;
    const roofed = (x, y) => world.map.buildingsNear(x, y, 0.5).some((b) => pointInPolygon(x, y, b.pts));
    const open = (a, r) => !roofed(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r);
    // the push-in comes from the most open side, towards the player where possible
    const toC = Math.atan2(c.y - v.y, c.x - v.x);
    let a0 = toC, bestN = -1;
    for (let k = 0; k < 16; k++) {
      const a = toC + (k / 16) * Math.PI * 2;
      const n = [1.3, 2.2, 3.4].filter((r) => open(a, r)).length * 3 - Math.min(k, 16 - k) * 0.2;
      if (n > bestN) { bestN = n; a0 = a; }
    }
    const side = [1, -1].find((sd) => open(a0 + sd * 0.9, 2.8) && open(a0 + sd * 0.5, 2.8)) ?? 1;
    // push in on the frosted dome in silence, hold while it lifts off the
    // empty cushion, close in on the card, then round to the two of them
    const card = { x: v.x + 0.05, y: v.y + 0.04 };
    const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
    const cardEnd = REVEAL.card + 1.9;
    shot = (u, t = 0) => ({ ...revealPose(t), held: true });
    const revealPose = (t) => {
      if (t < REVEAL.card) {
        const k = ease(t / REVEAL.push), h = ease((t - REVEAL.push) / (REVEAL.card - REVEAL.push));
        const r = 3.4 - 1.9 * k - 0.2 * h;
        return { position: { x: v.x + Math.cos(a0 + 0.12) * r, y: v.y + Math.sin(a0 + 0.12) * r, z: 2.1 - 0.4 * k }, lookAt: { x: v.x, y: v.y, z: 1.3 - 0.12 * h }, fov: 48 - 10 * k };
      }
      if (t < cardEnd) {
        const k = ease((t - REVEAL.card) / 0.8), r = 1.3 - 0.55 * k;
        return { position: { x: card.x + Math.cos(a0 + 0.12) * r, y: card.y + Math.sin(a0 + 0.12) * r, z: 1.68 - 0.13 * k }, lookAt: { x: card.x, y: card.y, z: 1.09 }, fov: 38 - 4 * k };
      }
      const k = ease((t - cardEnd) / 1.2), a = a0 + side * (0.35 + 0.55 * k);
      const near = Math.hypot(c.x - v.x, c.y - v.y) < 5;
      return { position: { x: v.x + Math.cos(a) * 2.8, y: v.y + Math.sin(a) * 2.8, z: 1.75 }, lookAt: { x: near ? (v.x + c.x) / 2 : v.x, y: near ? (v.y + c.y) / 2 : v.y, z: 1.2 }, fov: 50 };
    };
  } else if (st.deckCam && chainState().skutsje) {
    // on the skûtsje (H14): from just off the bow quarter, low, looking aft over the deck, so the
    // sail stands behind the cast instead of between them and the camera; a slow drift along the hull
    const b = chainState().skutsje, ca = Math.cos(b.angle), sa = Math.sin(b.angle), hl = b.model.len / 2;
    const sd = [1, -1].find((s) => isInWater(world.map, b.x + ca * (hl + 2.5) - sa * s * 3.5, b.y + sa * (hl + 2.5) + ca * s * 3.5)) ?? 1;
    shot = (u) => {
      const k = u * u * (3 - 2 * u), fw = hl + 3.2 - k * 1.4, lat = sd * (3.6 - k * 0.8);
      return { position: { x: b.x + ca * fw - sa * lat, y: b.y + sa * fw + ca * lat, z: 2.5 - k * 0.3 }, lookAt: { x: b.x + ca * 0.6, y: b.y + sa * 0.6, z: 1.7 }, fov: 50 - k * 4 };
    };
  } else if (st.cam) {
    // a wide shot from the target, looking up at cam.at (e.g. the tower)
    const look = (st.cam.at && resolveTarget(world, st.cam.at, c)) || c;
    const a0 = Math.atan2(c.y - look.y, c.x - look.x);
    shot = (u) => {
      const a = a0 + (u - 0.5) * 0.25;
      return { position: { x: look.x + Math.cos(a) * st.cam.r, y: look.y + Math.sin(a) * st.cam.r, z: st.cam.h }, lookAt: { x: look.x, y: look.y, z: st.cam.lookZ - u * 12 }, fov: 50 };
    };
    if (st.cam.crane) {
      // from the square up the tower to the banner
      shot = (u) => {
        const k = u * u * (3 - 2 * u), a = a0 - 0.3 + u * 0.35, r = st.cam.r - k * 12;
        return { position: { x: look.x + Math.cos(a) * r, y: look.y + Math.sin(a) * r, z: 2 + k * (st.cam.h - 2) }, lookAt: { x: look.x, y: look.y, z: 10 + k * (st.cam.lookZ - 10) }, fov: 48 - k * 6 };
      };
    }
    if (st.dropFlag) {
      // slow motion after the falling banner, down to the keien
      shot = (u, t) => {
        const q = flagFocus() || { x: look.x, y: look.y, z: 30 };
        const a = a0 + 0.35 + t * 0.03;
        return { position: { x: q.x + Math.cos(a) * 30, y: q.y + Math.sin(a) * 30, z: Math.max(4, q.z * 0.7 + 3) }, lookAt: { x: q.x, y: q.y, z: Math.max(0.5, q.z) }, fov: 46 };
      };
    }
  }
  // with actors: Tammo and Tessa where you stand (on the target for a wide
  // shot), plus the stage's cast; the camera shots above lead where given
  if (lines.length && !world.pigeonMode) {
    const wide = !!st.cam;
    const lookTo = (wide && st.cam.at && resolveTarget(world, st.cam.at, c)) || c;
    const staged = playCastScene(world, {
      at: wide ? c : { x: eigen.x, y: eigen.y }, lines: st.lines, cast: st.cast || [],
      kicker: st.kicker || '', title: st.title || '', big: wide ? '' : st.big || '', lookTo, solo: !!st.solo, staging: stagingKey(st), lead: st.reveal ? REVEAL.card : 0.6,
      deck: st.target && st.target.skutsje ? chainState().skutsje : null,
      shot: st.reveal || wide || st.deckCam ? shot : null, shotLines: wide ? st.shotLines || 1 : 0, shotAll: !!st.reveal,
      poses: st.dropFlag || st.showFlag ? (t, cur) => ({ T: 'lookup', A: cur && cur.who === 'A' ? (st.dropFlag ? 'cheer' : 'point') : 'lookup' }) : null,
      props: [...(st.props || []), ...(st.knots ? [{ kind: 'point', name: 'knots', at: flagKnotsFocus }] : [])],
      update: st.dropFlag || st.showFlag ? (t, dt) => updateStoryProps(st.dropFlag ? dt * 0.45 : dt) : st.reveal ? heistRevealUpdate : null,
    });
    if (staged) return true;
  }
  const ok = playCinematic({
    id: 'mission-scene', priority: 3, duration: at + 0.4, pause: true, letterbox: true, skippable: true, hideHud: true,
    kicker: st.kicker || '', title: st.title || '', cardFor: 2.5, lines,
    shot: st.reveal ? (u, t) => { heistRevealUpdate(t, 0); return shot(u, t); } : shot,
    onStart: () => { world.cinematicHideNav = true; },
    onEnd: () => { world.cinematicHideNav = false; },
  });
  if (ok && st.big && !st.cam) {
    playCinematic({ id: 'mission-scene', priority: 3, duration: 3.6, pause: true, letterbox: true, skippable: true, hideHud: true, big: st.big, queue: true, shot: orbit(eigen.angle + 3.1, 5, 2.2), onStart: () => { world.cinematicHideNav = true; }, onEnd: () => { world.cinematicHideNav = false; } });
  }
  return ok;
}

function updateStages(dt, world, def) {
  const p = hoofdspeler(world);
  if (def.tow) updateTow();
  if (chainState().stagePending) {
    if (isCinematicActive()) return;
    chainState().stagePending = false;
    if (chainState().resume) resumeFromCheckpoint(world, def);
    else enterStage(world, def, 0);
    if (chainState().phase !== 'active') return;
  }
  const st = def.stages[chainState().stageIndex];
  const S = chainState().stage;
  if (!st || !S) return;
  S.t += dt;
  // #956: de kamer van deze stap blijft staan zolang de stap duurt; bij een keuzegesprek
  // houdt hij de speler bij zijn stoel (anders loopt hij door de muur naar buiten).
  if (S.set) {
    updateStageSet(S.set, dt);
    // echt binnen: de kamercamera blijft in de kamer, onder het plafond, zonder pan (binnenset.js); een cutscene gaat voor.
    // F3m: held as a camera take of cinematics.js (stagesets.js holdStageSetCamera); set directly in cameraOverride it was gone before every render
    // F4c: pas als de set staat (onder het zwart van de overgang); tijdens de duik blijven de speler en de camera waar ze waren
    if (stageSetShown(S.set)) holdStageSetCamera(S.set, SET_TAKES);
    if (S.set.hold && stageSetShown(S.set)) {
      p.x = S.set.hold.x; p.y = S.set.hold.y; p.angle = S.set.hold.angle;
      p.vx = 0; p.vy = 0; p.vz = 0;
    }
  }
  if (S.dressing) updateMissionDressing(S.dressing, dt);
  if (S.aaa34) beatTik(world, st, S, dt); // AAA akte 3 en 4: openingsbeeld en tussenbeats (alleen beeld)
  if (S.kaart) toonRegelkaart(world, S.kaart, dt); // alleen beeld: geen invloed op de stap, de beloning of de voortgang
  if (S.wait) tickWaitFigure(S.wait, dt); // de wachtfiguur (wacht.figuur): idle-animatie, ook alleen beeld
  const W = inWindow(def);
  if (W && !isCinematicActive() && !(def.heist && heistSendingBack())) {
    const k = vensterSleutel(def, W);
    if (chainState().windowKey !== k) { chainState().windowKey = k; chainState().windowT = 0; chainState().windowExtended = false; } // een volgend venster begint opnieuw
    chainState().windowT += dt;
    const wSecs = vensterSecs(W);
    // the first time it runs out the companion puts the cameras on repeat once more
    if (chainState().windowT > wSecs && W.extra && !chainState().windowExtended) {
      chainState().windowExtended = true;
      chainState().windowT = wSecs - W.extra;
      world.addMessage(W.extend, 4.5);
    } else if (chainState().windowT > wSecs) { fail(world, def, W.late); return; }
  }
  if (def.eggs && chainState().stageIndex >= def.eggs.from) {
    updateEggs(dt, world, def);
    if (chainState().phase !== 'active') return;
  }
  // seen by a guard or camera: the stage waits while you're sent back; O held: skip it
  if (def.heist) {
    const h = updateHeist(dt, world, st, S);
    if (h === 'skip') { skipHeistStage(world); return; } // #591: the player's own skip, not the debug hook
    if (h) return;
  }
  if (def.boatStart && chainState().storyBoat && chainState().stageIndex <= (def.boatUntil ?? 3) && (chainState().storyBoat.wrecked || chainState().storyBoat.sinking || !world.vehicles.includes(chainState().storyBoat))) {
    fail(world, def, 'de rubberboot is gezonken. Klaas wil hem niet zo terug');
    return;
  }
  if (st.light && updateLightStage(dt, world, def, st, S)) return;
  const v = chainState().vehicle;
  const inCar = !!v && p.inVehicle === v;
  // Samen spelen (#983): met meer spelers lopen de posten van een groep stappen tegelijk (alleen verandert er niets)
  if (st.posten) { let pr = null; try { pr = postenTik(world, def, chainState().stageIndex, chainState(), dt, modeOk, S); } catch (e) { chainState().posten = null; } if (pr === 'volgende') { nextStage(world, def); return; } }
  // samen spelen (#452): een stap met de vlag iedereen wacht op elke meespeler bij het doel (goto, hold en escape lezen de vlag zelf)
  if (st.iedereen && !GROEPSTAPPEN.has(st.kind) && !groepKlaar(world, st, S.target)) { hint(world, WACHT_OP_ANDEREN); return; }
  switch (st.kind) {
    case 'board':
      if (inCar || meespelerInVoertuig(world, v) || (def.snapStart && !chainState().vehicle)) nextStage(world, def);
      else if (v && p.inVehicle && p.inVehicle !== v && !p.inVehicle.isBoat === !v.isBoat) hint(world, wrongVehicleHint(def)); // 4-12: in een andere auto stap je niet vooruit; de melding wijst de missieauto aan
      break;
    case 'goto': {
      if (!S.target) { nextStage(world, def); break; }
      if (st.pursuer && updatePursuer(dt, world, def, st, S)) break;
      if (st.limit && S.t > stageLimit(st)) { fail(world, def, st.late || 'te laat'); break; }
      const gr = st.radius || STAGE_RADIUS;
      const g = doelStand(world, S.target, gr, st.mode, modeOk, st.iedereen), q = g.actor; // een meespeler in het doel is genoeg (met st.iedereen: allemaal)
      if (st.mud && dist(q.x, q.y, S.target.x, S.target.y) < gr * 2) sinkInMud(world, dt, 1.2);
      if (g.status === 'buiten') { S.hold = 0; break; }
      if (g.status === 'modus') { hint(world, MODE_HINT[st.mode] || ''); break; }
      if (g.status === 'wacht') { S.hold = 0; hint(world, WACHT_OP_ANDEREN); break; }
      if (st.stop && q.inVehicle && Math.abs(q.inVehicle.speed) > 2) { S.hold = 0; hint(world, 'Even stilstaan.'); break; }
      if ((S.hold += dt) >= (st.stop || 0)) nextStage(world, def);
      break;
    }
    case 'hold': {
      if (!S.target) { nextStage(world, def); break; }
      if (st.fireworks) updateFireworks(dt, world, def, st, S);
      if (chainState().phase !== 'active') break;
      if (st.mud) sinkInMud(world, dt, 4);
      const g = doelStand(world, S.set ? (stageSetShown(S.set) ? kamerDoel(S.target, S.set, st.radius || HOLD_RADIUS) : verschoveDoel(S.target, S.set.shift)) : S.target, st.radius || HOLD_RADIUS, st.mode, modeOk, st.iedereen); // een meespeler bij het doel houdt de klok gaande (met st.iedereen: allemaal)
      if (g.status === 'modus') { hint(world, MODE_HINT[st.mode] || ''); break; }
      if (g.status === 'wacht') hint(world, WACHT_OP_ANDEREN);
      if (g.status !== 'binnen') { S.hold = Math.max(0, S.hold - dt * 0.5); if (S.wait) updateWaitDressing(S.wait, st.time ? S.hold / st.time : 0); break; }
      S.hold += dt;
      if (S.wait) updateWaitDressing(S.wait, st.time ? Math.min(1, S.hold / st.time) : 1);
      const third = Math.floor(S.hold / st.time * 3);
      if (third > S.said && third < 3) { S.said = third; world.addMessage(st.ticks ? st.ticks[third - 1] : `Klik. Camera ${third} van 3 gaat op zwart.`, 2.4); }
      if (S.hold >= st.time) { if (S.wait) haakFx(world, 'wacht_klaar'); nextStage(world, def); } // ronde 4: het wachten is klaar
      break;
    }
    case 'pand': // #1163: een stap die in een pand speelt (pandopdracht.js): naar binnen, daar iets doen, weer naar buiten
      if (updatePandStage(dt, world, st, S) === 'done') nextStage(world, def);
      break;
    case 'bake':
      if (updateBakeStage(dt, world, def, st, S)) nextStage(world, def);
      break;
    case 'convoy': {
      const r = updateConvoyStage(dt, world, def, st, S);
      if (r === 'fail') fail(world, def, st.lost || 'de colonne is uiteengevallen');
      else if (r === 'done') nextStage(world, def);
      break;
    }
    case 'fuse': {
      if (!S.target) { nextStage(world, def); break; }
      const rf = heistRolStap(world, st, S); // Samen spelen (#438): de kluisrol doet de stroomkast
      if (rf === 'klaar') { nextStage(world, def); break; }
      if (rf === 'wacht') break;
      if (p.inVehicle) { hint(world, MODE_HINT.foot || ''); break; }
      if (st.kort && !S.vol) { if (kortStap(world, st, S, dt)) nextStage(world, def); break; }
      if (updateFuse(dt, world, S.target, world.input)) nextStage(world, def);
      break;
    }
    case 'plan':
      if (updatePlanStage(dt, world, st, S, def)) nextStage(world, def);
      break;
    case 'lock': {
      const r = heistRolStap(world, st, S); // Samen spelen (#438): de loper peutert de deur open
      if (r === 'klaar') { nextStage(world, def); break; }
      if (r === 'wacht') break;
      if (p.inVehicle) { hint(world, MODE_HINT.foot || ''); break; }
      if (st.kort && !S.vol) { if (kortStap(world, st, S, dt)) nextStage(world, def); break; }
      if (updateLock(dt, world, S.target)) nextStage(world, def);
      break;
    }
    case 'pickpocket': {
      const r = heistRolStap(world, st, S); // Samen spelen (#438): de loper rolt het pasje
      if (r === 'klaar') { nextStage(world, def); break; }
      if (r === 'wacht') break;
      if (updatePickpocket(dt, world)) nextStage(world, def);
      break;
    }
    case 'laser': {
      const r = heistRolStap(world, st, S); // Samen spelen (#438): de kluisrol gaat door de lasers
      if (r === 'klaar') { nextStage(world, def); break; }
      if (r === 'wacht') break;
      if (updateLasers(dt, world, S.target)) nextStage(world, def);
      break;
    }
    case 'crack': {
      const r = heistRolStap(world, st, S); // Samen spelen (#438): de kluisrol draait de kluis open
      if (r === 'klaar') { nextStage(world, def); break; }
      if (r === 'wacht') break;
      if (st.kort && !S.vol) { if (p.inVehicle) { hint(world, MODE_HINT.foot || ''); break; } if (kortStap(world, st, S, dt)) nextStage(world, def); break; }
      if (updateCrack(dt, world, S.target)) nextStage(world, def);
      break;
    }
    case 'getaway':
      if (updateGetaway(dt, world, st, S)) {
        if (heistBoat()) chainState().vehicle = heistBoat();
        nextStage(world, def);
      }
      break;
    case 'shot':
      if (!S.started) {
        if (isCinematicActive()) break;
        S.started = true;
        playEndingShot(world, st, () => { S.shotDone = true; });
      } else if (S.shotDone) nextStage(world, def);
      break;
    case 'garage': {
      // samen (#525): elke meespeler met een stilstaande auto in de garage telt, niet alleen de hoofdspeler
      let site = null, gv = null;
      for (const a of groepsActeurs(world)) {
        const av = a && a.inVehicle;
        if (!av || Math.abs(av.speed || 0) > 1.5) continue;
        const s = garageInside(world, a);
        if (s) { site = s; gv = av; break; }
      }
      if (!site) { S.hold = 0; break; }
      if ((S.hold += dt) < 1.2) break;
      repaintVehicle(world, gv, RESPRAY_COLORS[Math.floor(Math.random() * RESPRAY_COLORS.length)]);
      world.wanted = 0;
      world.wantedDecayTimer = 0;
      world.addMessage('Nieuwe kleur, nieuwe kans. Gratis. De pliesie kent hem niet meer.', 4);
      nextStage(world, def);
      break;
    }
    case 'escape': {
      if (!S.target) { if (world.wanted === 0 && S.t > 1) nextStage(world, def); break; }
      // H6: lose the police, then moor at the quay (target, within `dock` m, still in the boat)
      const dk = st.dock || STAGE_RADIUS;
      const q = teamActor(world, S.target, (a, d) => d < dk && !!a.inVehicle && !!a.inVehicle.isBoat); // de boot van een meespeler legt aan
      const boat = q.inVehicle && q.inVehicle.isBoat ? q.inVehicle : null;
      const docked = !!boat && dist(q.x, q.y, S.target.x, S.target.y) < dk;
      if (!docked) break;
      if (world.wanted > 0) { hint(world, 'Nog pliesie achter ons. Eerst afschudden, dan pas aanleggen.'); break; }
      boat.speed *= 0.5;
      nextStage(world, def);
      break;
    }
    case 'chase': {
      const t = S.target;
      if (st.race) { updateChaseRace(world, def, st, S, dt); break; }
      if (S.swarm) { if (S.swarm === 'done') stopChaseVehicle(world, def, st); break; }
      if (!t) {
        // #591: the road under the start was not streamed in yet. Give the streaming a few seconds
        // (the flags and markers are already there), and only then fail with a reason that is true.
        const stap = chaseSpawnStep(S, dt);
        if (stap === 'try') {
          S.target = spawnChaseVehicle(world, def, st);
          if (S.target) { S.hp0 = S.target.health; break; }
        }
        if (stap === 'fail') { fail(world, def, st.gone || 'de tankwagen is niet gekomen: de weg was hier niet geladen'); break; }
        // #591: geen technische wachtmelding van de metgezel (met stem) maar dezelfde tekst als bij de
        // start; de key houdt hem op één regel en er is geen opname nodig (#647, voice_coverage).
        world.addMessage('De weg hier wordt nog geladen. Even wachten…', 2.5, { key: 'missie-lazy-wacht' });
        break;
      }
      if (!world.vehicles.includes(t)) { fail(world, def, st.gone || 'de tankwagen is foetsie'); break; }
      if (t.wrecked || t.disabled) { fail(world, def, st.burned || 'de tankwagen staat in de fik. Zonde van al dat vet'); break; }
      if (st.hijack && p.inVehicle === t) { hijackChase(world, def, st, t); break; }
      const d = afstandMeespeler(world, t.x, t.y); // de dichtstbijzijnde meespeler (#452)
      if (t.parkedRoad) {
        // it does not wait for you for ever: after CHASE_WAIT_MAX s it flees on its own (a chase never waits for the player),
        // plus the time the drive to it takes (M07: the groothandel is 750 m from the start; 6 s was unwinnable)
        if (S.d0 == null) S.d0 = d;
        if (d > st.parked && t.health >= S.hp0 && S.t < chaseWaitMax(S.d0, st)) break;
        t.road = t.parkedRoad;
        t.aiOpts = t.parkedAi;
        t.parkedRoad = null;
        t.planAt = 0;
        S.goAt = S.t;
        if (st.go) world.addMessage(st.go, 4);
      }
      // #955: stuck for good (a dead end, a wall): the crew bails out, like with flat tyres, and the run goes on to the board stage
      if (st.vast && chaseStuckStep(S, t, dt, d)) { stopChaseVehicle(world, def, st, st.vast); break; }
      // boxed in: it stands still with you right on it for a moment, and that is a stop as well
      if (st.block) {
        S.blockT = Math.abs(t.speed) < 1 && d < 10 ? (S.blockT || 0) + dt : 0;
        if (S.blockT > 2.5) { if (st.swarm) startSwarm(world, def, st, S, t); else stopChaseVehicle(world, def, st); break; }
      }
      if (st.swarm && st.swarm.close && d < st.swarm.close) S.closeT = (S.closeT || 0) + dt;
      if (st.route) updateChaseRoute(world, st, S, t, dt);
      if (st.swarm && (S.hp0 - t.health >= st.hits / 3 || (S.closeT || 0) >= (st.swarm.closeFor || Infinity) || (S.routeDone && d < (st.swarm.near || 150)))) { startSwarm(world, def, st, S, t); break; }
      if (S.hp0 - t.health >= st.hits) { stopChaseVehicle(world, def, st); break; }
      if (st.toTrain && chaseReachedTrain(world, def, st, S, t, dt)) break;
      if (d > (st.escape || 380) || S.t - (S.goAt || 0) > chaseTime(st)) { fail(world, def, st.lost || 'de tankwagen is ontsnapt, richting Friesland'); break; }
      if (S.hp0 - t.health >= st.hits / 2 && !S.half && !st.swarm) { S.half = true; world.addMessage(st.half || 'Hij slingert! Nog even, de banden zijn bijna op.', 2.5); }
      break;
    }
    case 'boatchase':
      updateBoatChase(dt, world, def, st, S);
      break;
    case 'train': {
      const r = updateFjordTrain(dt, world);
      if (r === 'lost') { fail(world, def, st.lost); break; }
      if (r !== 'caught' && r !== 'taken') break;
      const fv = fjordTrainState() && fjordTrainState().fjord;
      if (fv) adoptVehicle(world, fv, { hero: true });
      world.addMessage(r === 'taken' ? st.taken : st.caught, 4.5);
      nextStage(world, def);
      break;
    }
    case 'plane':
    case 'airgates':
    case 'landplane': {
      // #940: de eerste stap is instappen. Een actieve missie of een activiteit
      // kan de E van het instappen hebben opgegeten; bij dit vliegtuig telt hij
      // hoe dan ook, anders zit de missie muurvast.
      if (st.kind === 'plane' && world.input && !p.inVehicle && world.input.wasPressed('e') && tryBoardPlane(world)) world.input.consume('e');
      const r = updatePlaneStage(dt, world, st, S);
      if (r === 'next') nextStage(world, def);
      else if (r && r.fail) fail(world, def, r.fail);
      break;
    }
    case 'heli':
      updateHeliStage(dt, world, def, st, S);
      break;
    case 'vault':
      if (!S.started) {
        if (isCinematicActive()) break;
        const at = S.target || { x: p.x, y: p.y };
        // Samen spelen (#525): de polsstokscène begint pas als de hele groep bij de gracht
        // staat; wie achterloopt krijgt de wachtmelding in plaats van de scène te missen.
        if (!groepKlaar(world, { iedereen: true }, at, 40)) { hint(world, WACHT_OP_ANDEREN); break; }
        if (st.script && !scenesReady(st.script.ids)) {
          S.storyWait = (S.storyWait || 0) + dt;
          if (S.storyWait < 2.5) break;
        }
        S.started = true;
        const vlines = st.script && scenesReady(st.script.ids) ? storyLines(st.script.ids, st.script) : st.lines;
        if (!playVaultScene(world, { at, lines: vlines, landing: st.landing, fail: !!st.fail })) { world.addMessage(st.fail ? 'Jelle springt met een polsstok… en ligt in het water.' : 'Jelle springt met een polsstok over de gracht. Moai.', 4); nextStage(world, def); }
      } else if (!isCinematicActive('mission-vault')) nextStage(world, def);
      break;
    case 'scene':
      if (!S.started) {
        if (isCinematicActive()) break;
        if (st.script && !scenesReady(st.script.ids)) {
          S.storyWait = (S.storyWait || 0) + dt;
          if (S.storyWait < 2.5) break;
        }
        S.started = true;
        // #962: een scène die de plek van een timingbalk heeft ingenomen geeft de goede tag zelf (er valt niets meer te missen)
        if (st.tagGood) (chainState().tags = chainState().tags || new Set()).add(st.tagGood);
        // the hour of the scene (M11: dusk, then night on the sandbank), set before the shot is made
        if (st.clockTo != null && typeof world.clock === 'number' && missionHour(world, st.clockTo, chainKey(world), groepSlots.get(chainKey(world)))) { world.clock = st.clockTo; world.klokGezet = true; }
        if (!playStageScene(world, st, S)) { if (st.big) world.addMessage(st.big, 4); if (st.warp) warpPlayer(world, st.warp); nextStage(world, def); }
      } else if (!isCinematicActive('mission-scene')) { if (st.warp) warpPlayer(world, st.warp); nextStage(world, def); }
      break;
    case 'pigeon':
      updatePigeonStage(dt, world, def, st, S);
      break;
    case 'rit': {
      const r = updateRit(dt, world, st, S, hint);
      if (r === 'done') { leaveRit(world, S); nextStage(world, def); }
      else if (r && r.fail) fail(world, def, r.fail);
      break;
    }
    case 'timing': {
      // after the presses a stage with vaultJump shows the real pole vault (landing when won, splash when not) before it goes on
      if (S.duelJump) {
        S.duelT = (S.duelT || 0) + dt;
        if (S.duelJump.over || S.duelT > 25) { S.duelJump.dispose(); S.duelJump = null; nextStage(world, def); }
        break;
      }
      const r = updateTiming(dt, world, st, S);
      if (r === 'done') {
        const tag = timingTag(st, S);
        if (tag) (chainState().tags = chainState().tags || new Set()).add(tag);
        const jump = st.vaultJump ? playDuelJump(world, { at: S.target || { x: p.x, y: p.y }, fail: S.hits < (S.goodAt ?? st.goodAt ?? st.rounds.length) }) : null;
        if (jump) { S.duelJump = jump; S.duelT = 0; jump.done.then(() => { jump.over = true; }); } else nextStage(world, def);
      } else if (r && r.fail) fail(world, def, r.fail);
      break;
    }
    case 'choice': {
      const r = updateChoice(dt, world, st, S);
      if (r === 'done') {
        // an answer can carry a tag: the mission pays and tells its consequence (def.tagAdjust, def.tagRows, st.scriptIf)
        (chainState().tags = chainState().tags || new Set());
        st.rounds.forEach((rd, k) => { const o = rd.options[S.picks[k]]; if (o && o.tag) chainState().tags.add(o.tag); });
        // the number of wrong answers as tags ('<countTag>1' from one wrong answer, '<countTag>2' from two): the intake of M18 gets warier with each
        for (let w = 1; w <= S.wrong; w++) if (st.countTag) chainState().tags.add(st.countTag + w);
        nextStage(world, def);
      } else if (r && r.fail) fail(world, def, r.fail);
      break;
    }
    default:
      nextStage(world, def);
  }
}

// Act 5 (M22): the meadow is mud. A car in it slows down; `k` is how hard per second.
function sinkInMud(world, dt, k) {
  const v = hoofdspeler(world).inVehicle;
  if (!v || Math.abs(v.speed) < 0.05) return;
  v.speed *= Math.max(0, 1 - k * dt);
  v.driftX = (v.driftX || 0) * 0.9;
  v.driftY = (v.driftY || 0) * 0.9;
}

// Act 5: the baking round (bakeround.js). The stage is on while a member of the group stands in the kitchen
// or at the stall: a guest at the stove counts too, and his ingredients count as the host's presses (#525).
function updateBakeStage(dt, world, def, st, S) {
  const title = st.recipe === 'practice' ? "Oma's keuken: de oefenronde" : 'Gronings Ontzet: bak de eierbal';
  if (!S.bake) S.bake = createBake({ order: st.recipe === 'practice' ? RECIPE_PRACTICE : RECIPE_CONTEST, lastOrder: st.lastRecipe === 'contest' ? RECIPE_CONTEST : null, ...bakeRegels(qteStandVan(getSettings()), st.rounds || 1) }); // #962: Normaal / Makkelijk / Overslaan
  const stop = () => {
    hideBake(); S.shown = false;
    if (world.coopStagePanel) world.coopStagePanel = null;
    vergeetBakeDruk(world); // de wachtrij van deze bakstand leeg (coopgast.js bezit world.coopPaneel)
  };
  if (!S.target) { stop(); return true; }
  // de groep telt: een gast bij het fornuis of de kraam kan de ronde doen, ook als de gastheer wegloopt (#525)
  const g = doelStand(world, S.target, st.radius || HOLD_RADIUS, st.mode, modeOk);
  if (g.status !== 'binnen') {
    stop();
    hint(world, g.status === 'modus' ? (MODE_HINT[st.mode] || '') : (st.farHint || ''));
    return false;
  }
  if (!S.shown) { S.shown = true; showBake(S.bake, title); }
  // de stand van de bakronde gaat naar de gasten; hun toets komt als de zijne terug (#525)
  if (world.coopNet && world.coopNet.role === 'host') world.coopStagePanel = bakePanel(S.bake, title);
  const druk = neemBakeDruk(world, S.bake.seq);
  const res = updateBake(S.bake, world.input, title, druk[0] || null);
  if (res === 'round' && S.bake.switched && S.bake.round === S.bake.rounds - 1) world.addMessage(st.lastText || `Eierbal ${S.bake.round} van ${S.bake.rounds} is goud. Door!`, 4); // M25: de laatste bal zoals morgen
  else if (res === 'round') world.addMessage(`Eierbal ${S.bake.round} van ${S.bake.rounds} is goud. Door!`, 2);
  else if (res === 'wrong' || res === 'redo') world.addMessage(S.bake.last, 3);
  if (res === 'done') {
    stop();
    const bad = S.bake.wrongs + S.bake.redos * 3;
    if (st.recipe === 'contest') chainState().bakeTier = bad === 0 ? 'top' : bad < 3 ? 'goed' : 'mager';
    world.addMessage(st.recipe === 'contest' ? (bad === 0 ? 'Alle eierballen zijn goud, geen enkele mislukt. De jury gaat dit proeven.' : bad < 3 ? 'De eierballen zijn goud. Een paar mislukten, de jury merkt het niet.' : 'De eierballen zijn goud, na veel gedoe. De jury heeft het gezien.') : 'Alle eierballen zijn goud.', 3);
    return true;
  }
  return false;
}

// Besluit eigenaar 11-12 (M23 korter): de doorrit van een etappe (convoyrules.js pointBeforeEnd, skipAheadDue). Bij het begin het punt
// skipAhead.keep meter voor het doel langs de weg (roadgraph) en de tegels daar alvast; na skipAhead.after seconden rijden, met de colonne
// bij elkaar en de speler in de snackwagen, staat de snackwagen op dat punt (main.js toont het laadscherm van een sprong) en de colonne
// er weer achter, de limo ook als die al kwam. Samen spelen: wie in de snackwagen zit gaat mee; de andere gasten die meedoen reizen mee
// met de groep (groepwarp.js), wie niet meedoet blijft staan. Alleen als wie het spel opende zelf in de snackwagen zit. true: gedaan.
function skipAhead(world, st, S, v, lead, c) {
  const p = hoofdspeler(world), sk = st.skipAhead;
  if (!v || !S.target || !world.map) { S.skipDone = true; return false; }
  if (!S.skip) {
    const path = roadPath(snapRoad(lead.x, lead.y), snapRoad(S.target.x, S.target.y));
    const pt = pointBeforeEnd(path, sk.keep);
    if (!pt) { S.skipDone = true; return false; }
    S.skip = { ...pt, askedT: -Infinity };
  }
  // de tegels rond het punt: alvast opvragen (en opnieuw als ze intussen uit het geheugen gingen), springen pas als ze er zijn
  const ready = tilesIn(world.map, [[S.skip.x, S.skip.y]], 400);
  if (!ready && S.t - S.skip.askedT > 5) { S.skip.askedT = S.t; withTiles(world.map, [[S.skip.x, S.skip.y]], () => {}, { radius: 400, token: 'colonne' }).catch(() => {}); }
  const sc = convoyStatus(world, c, lead);
  if (!skipAheadDue({ t: S.t, after: sk.after, near: sc.near, total: sc.total, speed: v.speed, inCar: lead.inVehicle === v && p.inVehicle === v,
    ready: ready && !isCinematicActive(), distLead: dist(lead.x, lead.y, S.target.x, S.target.y), distPoint: dist(S.skip.x, S.skip.y, S.target.x, S.target.y) })) return false;
  S.skipDone = true;
  const { x, y, angle } = S.skip;
  const gz = world.map.groundHeightAt ? world.map.groundHeightAt(x, y, 0) || 0 : 0;
  disposeConvoy(world, c);
  resetVehicle(v, x, y, angle, gz);
  v.road = null;
  p.x = v.x; p.y = v.y; p.angle = angle; p.gz = gz;
  warpGasten(world, { x: v.x, y: v.y }, { meeVoertuig: v });
  const at = { x: v.x, y: v.y, angle };
  chainState().convoy = startConvoy(world, undefined, at);
  if (S.limoDone) spawnLimo(world, chainState().convoy, at);
  world.addMessage(sk.text || 'De colonne rijdt door.', 4);
  return true;
}

// Act 5 (M23): the column. The first convoy stage brings the friends (and Jelle's limo after limoAfter seconds);
// each stage ends when the leader is at the target and most of the column is with him. 'fail' when it falls apart.
function updateConvoyStage(dt, world, def, st, S) {
  const v = chainState().vehicle;
  // samen (#525): de colonne volgt de meespeler die in de missieauto zit; zonder gast is dat de hoofdspeler
  const lead = v ? teamActor(world, v, (a) => a.inVehicle === v) : hoofdspeler(world);
  if (!chainState().convoy) chainState().convoy = startConvoy(world, undefined, lead);
  const c = chainState().convoy;
  // the ally chosen at the start (M23) can hold Jelle's limo back for a while (limoAfterIf: { tag: seconds })
  const held = st.limoAfterIf && Object.entries(st.limoAfterIf).find(([tag]) => choiceOn(tag));
  const limoAfter = held ? held[1] : st.limoAfter;
  if (!S.limoDone && limoAfter && S.t > limoAfter) { S.limoDone = true; if (spawnLimo(world, c, lead)) world.addMessage('Jelles limo komt op de colonne af.', 3.5); }
  const r = updateConvoy(dt, world, c, (text) => world.addMessage(text, 2.5, { key: 'colonne-lag' }), lead);
  if (r && r.split) { world.addMessage(`${r.split} is te ver achter: de colonne valt uiteen.`, 3.5); return 'fail'; }
  if (st.skipAhead && !S.skipDone && skipAhead(world, st, S, v, lead, c)) return null;
  if (v && lead.inVehicle !== v && dist(lead.x, lead.y, v.x, v.y) > 12) { hint(world, st.carHint || ''); return null; }
  if (!S.target || dist(lead.x, lead.y, S.target.x, S.target.y) >= (st.radius || STAGE_RADIUS)) return null;
  const sc = convoyStatus(world, c, lead);
  if (sc.total && sc.near < Math.ceil(sc.total * 0.7)) { hint(world, `Wacht op de colonne: ${sc.near} van ${sc.total} bij elkaar.`); return null; }
  return 'done';
}

function updatePigeonStage(dt, world, def, st, S) {
  const p = hoofdspeler(world);
  const f = getPigeonFlight();
  if (!S.flying) {
    if (isCinematicActive()) return;
    if (p.inVehicle) { hint(world, 'Uitstappen bij de duiven. Een duif rijdt geen auto.'); return; }
    const spot = S.target;
    if (startPigeonMode(world, spot ? { x: spot.x, y: spot.y } : null)) { S.flying = true; return; }
    if (S.t > 8) fail(world, def, 'de duiven wilden vandaag niet meewerken');
    return;
  }
  if (!f) {
    if (S.spotted.size < S.targets.filter(Boolean).length) fail(world, def, 'je werd weer mens voordat alles op de foto stond');
    return;
  }
  if (f.intro) return;
  if (st.gulls && (S.gullT -= dt) <= 0) {
    S.gullT = st.gulls[0] + Math.random() * (st.gulls[1] - st.gulls[0]);
    summonDiveGull(st.gullText);
  }
  // geen enkel doel gevonden (een landmark ontbreekt): de stap slaagt niet zonder foto's maar valt netjes om (review 21-11)
  if (!S.targets.some(Boolean)) { stopPigeonMode(world); fail(world, def, 'de duivenspots konden niet worden gevonden'); return; }
  S.targets.forEach((t, k) => {
    if (!t || S.spotted.has(k)) return;
    const high = Number.isFinite(t.z) ? Math.abs(f.z - t.z) < 8 : f.z - f.ground < 80;
    const near = dist(f.x, f.y, t.x, t.y) < (t.r || SPOT_RADIUS) && high;
    S.holds[k] = near ? (S.holds[k] || 0) + dt : 0;
    if (S.holds[k] >= (st.spotTime || SPOT_TIME)) {
      S.spotted.add(k);
      if (st.flag) cutFlagRope(k);
      const text = st.verb ? st.verb.replace('%s', t.label) : `Klik! ${t.label} staat op de foto`;
      world.addMessage(`${text} (${S.spotted.size}/${S.targets.filter(Boolean).length})`, 2.6);
      meldRegelkaart('foto' + S.spotted.size); // de regelkaart van M04 telt mee (AAA akte 1)
    }
  });
  tickPigeonGuide(dt, world, { targets: S.targets, spotted: S.spotted, holds: S.holds, spotTime: st.spotTime || SPOT_TIME, radius: SPOT_RADIUS, place: S.place, world3d: !st.flag }, f);
  if (S.spotted.size >= S.targets.filter(Boolean).length) {
    // een eindmoment: de ring en het belletje van het laatste ding krijgen even de ruimte voor de duif landt
    if (!S.endT) world.addMessage(`${spotProgress(S.spotted.size, S.spotted.size)}. Goed gevlogen!`, 3);
    S.endT = (S.endT || 0) + dt;
    if (S.endT < 1.6) return;
    stopPigeonMode(world);
    nextStage(world, def);
  }
}

// --- debug / test hooks (story dev mode and the automated story test) -----------

export const missionDebug = {
  state: () => (chainState() ? {
    index: chainState().index, phase: chainState().phase, stage: chainState().stageIndex, wp: chainState().wpIndex, completed: [...chainState().completed],
    armed: !!chainState().armed, retry: !!chainState().retry, heistSkip: !!chainState().heistSkip,
    stageInfo: chainState().stage ? { t: Math.round(chainState().stage.t * 10) / 10, flying: chainState().stage.flying, target: chainState().stage.target && { x: Math.round(chainState().stage.target.x), y: Math.round(chainState().stage.target.y) } } : null,
    player: worldRef && { x: Math.round(worldRef.player.x), y: Math.round(worldRef.player.y), inVehicle: !!worldRef.player.inVehicle },
  } : null),
  // G41: the checkpoint the next attempt of the current mission would pick up from (scripts/missiecheckpoint_audit_test.mjs)
  checkpoint: () => (chainState() ? chainState().checkpoints.get(chainState().index) || null : null),
  // starts mission i right here, requirements and the trigger ring aside
  start(world, i) {
    if (!chainState() || !chainState().defs[i] || chainState().phase === 'active') return false;
    const def = chainState().defs[i];
    chainState().index = i;
    const p = hoofdspeler(world);
    if (!p.inVehicle && dist(p.x, p.y, def.start.x, def.start.y) > 30) { p.x = def.start.x; p.y = def.start.y; }
    // a lazyStart mission needs road data the streaming has not brought yet: look wider for it, the cheat has the player on the spot
    if (def.lazyStart && !def.start.road) {
      const far = world.map.nearestRoadPoint(def.start.x, def.start.y, 600, true);
      if (far && far.road) Object.assign(def.start, far);
    }
    forceStart = true;
    try { startMission(world, def); } finally { forceStart = false; }
    syncPub(world);
    return chainState().phase === 'active';
  },
  // wins whatever stage the mission is in (a scene, a vault, the intro still pending): independent of the path
  // the player took, so the spelbot's cheat ladder ends here (#186)
  win(world) {
    if (!chainState() || chainState().phase !== 'active') return false;
    const def = chainState().defs[chainState().index];
    if (world.pigeonMode) stopPigeonMode(world);
    chainState().stagePending = false;
    chainState().resume = null;
    if (isCinematicActive()) skipCinematic();
    succeed(world, def);
    syncPub(world);
    return true;
  },
  lose(world) {
    if (!chainState() || chainState().phase !== 'active') return false;
    fail(world, chainState().defs[chainState().index], 'afgebroken in de testmodus');
    syncPub(world);
    return true;
  },
  // #591: the player's own O-skip of a heist stage, for the story test and the bot (half reward, no loot point)
  skipStage(world) {
    if (!chainState() || chainState().phase !== 'active') return false;
    if (!chainState().defs[chainState().index].heist) return false;
    return skipHeistStage(world);
  },
  // finishes the current objective: the next stage, checkpoint or stop
  complete(world) {
    if (!chainState() || chainState().phase !== 'active') return false;
    const def = chainState().defs[chainState().index];
    if (def.type === 'stages') {
      if (chainState().stagePending) { chainState().stagePending = false; enterStage(world, def, 0); }
      const cur = def.stages[chainState().stageIndex];
      // a cutscene stage plays by itself (skippable); don't jump past it
      if (cur && (cur.kind === 'scene' || cur.kind === 'vault' || cur.kind === 'shot')) { syncPub(world); return true; }
      if (cur && (cur.kind === 'plane' || cur.kind === 'airgates' || cur.kind === 'landplane') && debugCompletePlaneStage(world, cur, chainState().stage)) { syncPub(world); return true; }
      if (cur && cur.kind === 'getaway') {
        heistSkipGetaway(world, false);
        if (heistBoat()) chainState().vehicle = heistBoat();
      }
      if (cur && cur.kind === 'chase' && cur.toTrain && chainState().stage && chainState().stage.target && fjordLoadPoint()) {
        // it makes it to the train: the Fjord goes up the ramp now
        loadFjordNow(world, chainState().stage.target);
        nextStage(world, def);
        syncPub(world);
        return true;
      }
      if (cur && cur.kind === 'train') {
        // there in time: the train stops at the crossing, the Fjord is back on the street
        const c = fjordCrossing();
        const p = hoofdspeler(world);
        if (c && !world.pigeonMode) {
          const pv = p.inVehicle;
          if (pv) { pv.x = c.x + 12; pv.y = c.y + 6; pv.speed = 0; }
          p.x = c.x + 12; p.y = c.y + 6;
        }
        updateFjordTrain(0, world);
        const fv = catchFjordTrainNow(world);
        if (fv) adoptVehicle(world, fv, { hero: true });
        nextStage(world, def);
        syncPub(world);
        return true;
      }
      if (cur && cur.kind === 'chase') {
        // flat tyres now, and the player right next to the stopped vehicle
        const t = chainState().stage && chainState().stage.target;
        stopChaseVehicle(world, def, cur);
        const p = hoofdspeler(world);
        if (t && !world.pigeonMode) {
          const pv = p.inVehicle;
          const x = t.x - Math.cos(t.angle) * 10, y = t.y - Math.sin(t.angle) * 10;
          if (pv) { pv.x = x; pv.y = y; pv.speed = 0; }
          p.x = x; p.y = y;
        }
        syncPub(world);
        return true;
      }
      if (cur && cur.kind === 'fuse') { closeFuse(); camerasOff(); }
      if (cur && cur.kind === 'boatchase' && chainState().stage && chainState().stage.boat) chainState().stage.boat.speed = 0;
      if (cur && cur.kind === 'heli' && isHeliRunActive()) abortHeliRun();
      if (cur && cur.kind === 'rit') leaveRit(world, chainState().stage);
      if (chainState().phase !== 'active') { syncPub(world); return true; }
      if (chainState().stage && def.stages[chainState().stageIndex] && def.stages[chainState().stageIndex].kind === 'pigeon' && world.pigeonMode) stopPigeonMode(world);
      if (world.wanted) { world.wanted = 0; world.wantedDecayTimer = 0; }
      if (chainState().phase === 'active') nextStage(world, def);
    } else if ((def.type === 'checkpoint' || def.type === 'boat') && !chainState().race) {
      // all waypoints reached, the outro waits for the last toast (updateMissions)
      if (!chainState().finishPending) reachCheckpoint(world, def);
    } else if (def.type === 'deliver' && chainState().stuntPhase) {
      // the stunt part counts as done: on to the delivery
      stopStunt(world);
      chainState().stuntPhase = false;
      saveCheckpoint(world, def, 1, 'deliver'); // G41: zoals updateStuntPhase
    } else if (def.type === 'deliver' && nextStop(def)) {
      chainState().stopIndex++;
    } else succeed(world, def);
    syncPub(world);
    return true;
  },
  // moves the player (and whatever they drive) to the current marker
  teleport(world) {
    if (!chainState()) return false;
    const m = chainState().pub.marker;
    const p = hoofdspeler(world);
    if (world.pigeonMode) return false;
    const v = p.inVehicle;
    if (v) { v.x = m.x; v.y = m.y; v.speed = 0; }
    p.x = m.x; p.y = m.y;
    void 0;
    return true;
  },
  // Samen spelen (#452): the mission carries on at the same place in the chain when the game changes hands. Starts mission i
  // and enters stage `deel` (a waypoint for a checkpoint run) with the time that was left; `plek: false` leaves the player
  // where he stands, so a guest who becomes host does not jump back to the start of the mission.
  // Best effort by design: the state a stage builds for itself (a scene, the vault, the heist doors) starts fresh.
  // `vreemd`: the mission was the previous host's, not a step of this player's own story (#1474). It runs like a mission a guest
  // started (gastStart): only with his own J (the choice he made as a guest, coopmeedoen.js zetErf) does it pay him and count in his
  // story; without it his own chain springs back to his own next mission when it ends.
  hervat(world, i, deel = 0, tijd = null, { plek = false, vreemd = false } = {}) {
    if (!chainState() || !chainState().defs[i] || chainState().phase === 'active') return false;
    const p = hoofdspeler(world), was = p && Number.isFinite(p.x) ? { x: p.x, y: p.y } : null;
    const terug = () => { if (!plek && was && p && !p.inVehicle) { p.x = was.x; p.y = was.y; } };
    const eigenIndex = chainState().index, eigenWp = chainState().wpIndex;
    if (!this.start(world, i)) {
      terug();
      if (vreemd && chainState().phase !== 'active') { chainState().index = eigenIndex; chainState().wpIndex = eigenWp; chainState().phase = 'idle'; chainState().armed = true; syncPub(world); } // niet begonnen: de eigen keten blijft staan
      return false;
    }
    terug();
    if (vreemd) chainState().gastStart = { id: `${i}|${String(chainState().defs[i].label || '').slice(0, 48)}`, eigenIndex };
    const def = chainState().defs[chainState().index];
    let k = Math.max(0, Math.floor(Number(deel) || 0));
    // a plan screen or a menu stage builds its own state and cannot be entered cold: resume at the stage before it
    while (k > 0 && def.stages && def.stages[k] && (def.stages[k].kind === 'plan' || def.stages[k].kind === 'choice')) k--;
    if (def.type === 'stages' && k > 0 && def.stages && def.stages[k]) {
      chainState().stagePending = false;
      if (def.heist || def.fjordTrain) enterStage(world, def, 0); // what those stages build for themselves stands from stage 0
      if (chainState().phase === 'active') enterStage(world, def, k);
    } else if ((def.type === 'checkpoint' || def.type === 'boat') && k > 0 && def.waypoints && k < def.waypoints.length) {
      chainState().wpIndex = k;
    }
    if (chainState().phase === 'active' && Number.isFinite(tijd) && tijd > 0 && Number.isFinite(chainState().timeLeft)) chainState().timeLeft = Math.max(tijd, 15);
    syncPub(world);
    return chainState().phase === 'active';
  },
};

// The 3D markers live in missionmarker3d.js (a leaf, so scene3d.js need not import this module).
export { MARKER_COLOR_ACTIVE, buildMissionMarker3D, updateMissionMarker3D, buildWaypointDotMesh3D } from './missionmarker3d.js';


