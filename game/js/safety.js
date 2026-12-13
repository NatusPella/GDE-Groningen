import { hoofdspeler } from './players.js';
// Soft-lock safety nets: "Vastgelopen? Zet me vrij" (pause menu), "Missie
// stoppen", and watchdogs that clear overlays, flags and positions that
// would otherwise leave the player stuck until a reload.
import { isInWater } from './util.js';
import { cinematicState, skipCinematic, skipAllCinematics, isCinematicActive } from './cinematics.js';
import { isShopOpen, closeShopMenu } from './shopui.js';
import { isPhoneOpen, isPauseMenuOpen, isMapOpen } from './pausestate.js';
import { failActiveMission, cancelActiveMission, setVehicleResetter } from './missions.js';
import { isMissionActive } from './missionquery.js';
import { respawnPlayer } from './world.js';
import { stopBalloonRide } from './balloonride.js';
import { respawnFade } from './respawn.js';
import { playerBusy } from './busy.js';
import { isActivityActive } from './activities.js';
import { REST_S, hangendeTeken, restMelding, telRest, CAMERA_REST_S, hangendeCamera } from './scenerest.js';
import { cinematicLimit } from './cinelimit.js';
import { nieuwVast, stapVast, vastHint, VAST_TOETSEN } from './vastlopen.js';
import { getDevice } from './inputdevice.js';
import { pandScan, zetBuiten } from './pandwacht.js';
import { logError } from './errorlog.js';
import { abortHeliRun } from './helirun.js';
import { quitPadel } from './padel.js';
import { stopVillageMini } from './dorpsuitjes.js';
import { quitTrainDrive } from './traindrive.js';
import { quitRunningActivities } from './busy.js';
import { abortPostgameChallenge } from './postgame.js';
import { skipStoryContact } from './storycontact.js';
import { runReset } from './lifecycle.js';

const RESPAWN_MAX_S = 25;
const FALL_LIMIT = -16; // the deepest road (the aqueduct) is at -11 m

let world = null;
let cineSeen = null;
let cineT = 0;
let camT = 0; // P28 (B3): seconden dat een cameraOverride zonder eigenaar staat
let sceneT = 0;    // hoeveel de scène zelf heeft afgespeeld (cinematics.js t), los van de wandklok
let sceneAt = 0;
let respawnSeen = null;
let respawnT = 0;
let deadT = 0;
let lastSafe = null;
let safeScanT = 0;
const pandStaat = { n: 0 }; // P28: opeenvolgende scans in een voetafdruk (pandwacht.js)
// per teken van een achtergebleven scène: hoe vaak het al opviel (#435)
const restTeller = new Map();
const vast = nieuwVast(); // een voertuig dat klem zit met gas ingedrukt (#985)

export function initSafety(w) {
  world = w;
  w.safetyActions = { unstuck: () => unstuck(w), releaseAll: () => releaseAll(w), bringToGoal: () => bringToGoal(w), canBringToGoal: () => !!(w.storyActions && w.storyActions.canRescue && w.storyActions.canRescue()), abortMission: () => abortMission(w), cancelMission: () => cancelMission(w), missionActive: () => isMissionActive() };
}

// "Missie stoppen" in the pause menu (#390, after its confirmation): not a failure, the mission can be started again
function cancelMission(w = world) {
  if (!isMissionActive()) return false;
  return cancelActiveMission(w);
}

function abortMission(w = world) {
  if (!isMissionActive()) return false;
  return failActiveMission(w, 'Missie afgebroken', 'Afgebroken');
}

const finite = (...v) => v.every((n) => Number.isFinite(n));

// Nearest spot on an ordinary street (not a path, viaduct or bridge) you can
// walk away from; falls back to any open spot, then a landmark.
function safeSpot(map, x, y) {
  const inMap = finite(x, y);
  const road = inMap ? map.nearestRoadPoint(x, y, 600, true, true) : null;
  let spot = road && !road.road.bridge ? map.findOpenSpawn(road.x, road.y, 60) : null;
  if (!spot && inMap) spot = map.findOpenSpawn(x, y, 800);
  if (!spot && lastSafe) spot = { ...lastSafe };
  if (!spot) {
    // P28 (B23): de uiterste plek is thuis (spawnPoint), niet het ruwe punt of een willekeurig herkenningspunt; met een regel in het foutrapport
    const lm = world.spawnPoint || (map.meta.landmarks || [])[0];
    console.warn(`[safety] safeSpot: geen open plek bij ${Math.round(x)},${Math.round(y)}; terugval op thuis`);
    spot = map.findOpenSpawn(lm.x, lm.y, 400) || { x: lm.x, y: lm.y };
  }
  if (spot.road && spot.road.pts && spot.road.pts.length > 1) {
    let best = Infinity, ang = 0;
    const pts = spot.road.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      const d = (mx - spot.x) ** 2 + (my - spot.y) ** 2;
      if (d < best) { best = d; ang = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]); }
    }
    spot.angle = ang;
  }
  return spot;
}

export function resetWalker(a, x, y, gz) {
  a.x = x; a.y = y;
  a.vx = 0; a.vy = 0;
  a.z = 0; a.vz = 0;
  if ('gz' in a) a.gz = gz;
  if (a.water && a.leaveWater) a.leaveWater(); // also the dive state (depth, air): it survived "Vastgelopen" (audit state machines 13-12, nr. 34)
  a.water = null; a.swimming = false; a.swimTilt = 0;
  a.climb = null; a.climbSpot = null; a.canClimbOut = false; a.waterTime = 0;
  a.vault = null;
  if ('shoveX' in a) { a.shoveX = 0; a.shoveY = 0; }
}

export function placeCompanion(w, x, y, angle) {
  const c = w.companion;
  if (!c) return;
  if (c.inVehicle && c.inVehicle !== hoofdspeler(w).inVehicle) { c.inVehicle.passenger = null; c.inVehicle = null; }
  if (c.state === 'dead') { c.state = 'alive'; c.health = 100; }
  if (c.inVehicle) return;
  let at = null;
  for (const r of [1, 2, 3.5]) {
    for (const side of [1, -1, 2, 0]) {
      const a = angle + side * Math.PI / 2;
      const [cx, cy] = w.map.escapeBuilding(x + Math.cos(a) * r, y + Math.sin(a) * r);
      if (!isInWater(w.map, cx, cy)) { at = [cx, cy]; break; }
    }
    if (at) break;
  }
  if (!at) at = [x, y];
  resetWalker(c, at[0], at[1], 0);
  c.angle = angle;
}

setVehicleResetter((...a) => resetVehicle(...a)); // de doorrit van M23 (missions.js) zet het voertuig hiermee neer

export function resetVehicle(v, x, y, angle, gz) {
  v.x = x; v.y = y; v.angle = angle;
  v.speed = 0; v.driftX = 0; v.driftY = 0; v.yawVel = 0; v.steer = 0;
  v.z = gz; v.vz = 0; v.pitch = 0; v.roll = 0; v.airborne = false;
  v.susPitch = 0; v.susRoll = 0; v.susHeave = 0;
  v.rollingFree = false; v.throttle = 0; v.handbrake = false;
}

// Closes whatever overlay could hold input and resets camera, time scale and
// the transient states a stuck scene can leave behind.
function clearTransient(w) {
  skipAllCinematics();
  if (isShopOpen()) closeShopMenu();
  clearSceneLeftovers(w);
  if (!w.pendingRespawn) respawnFade(0);
  w.timeScale = 1;
  if (!isPhoneOpen()) w.uiPaused = false;
  w.input.reset();
}

// Flags and classes a cutscene sets and its end clears; only called with no scene running.
function clearSceneLeftovers(w) {
  w.cameraOverride = null;
  w.cinematicHidePlayers = false;
  w.cinematicHideNav = false;
  document.body.classList.remove('cine-hide-hud', 'intro-montage');
}

// Alles weghalen wat de speler vasthoudt, in een vaste volgorde en elk los beschermd: een fout in een minigame mag de rest niet tegenhouden
// (softlockvangnet 01-12; de volgorde van savegame.js applySaveRaw). Raakt geen voortgang, geld of missie.
export function releaseAll(w = world) {
  if (!w) return false;
  const run = (name, fn) => { try { fn(); } catch (e) { console.error('[safety] releaseAll', name, e); } };
  run('cinematics', () => skipAllCinematics());
  run('pigeon', () => { if (w.pigeonMode && w.pigeonActions) w.pigeonActions.stop(); });
  run('balloon', () => { if (w.balloonRide) stopBalloonRide(w, { force: true }); });
  run('heli', () => abortHeliRun());
  run('padel', () => quitPadel(w));
  run('village', () => stopVillageMini());
  run('activities', () => quitRunningActivities(w));
  run('challenge', () => abortPostgameChallenge());
  run('sidejob', () => { if (w.sideJobActions && w.sideJobActions.active()) w.sideJobActions.stop(); });
  run('shop', () => { if (isShopOpen()) closeShopMenu({ save: false }); });
  run('train', () => quitTrainDrive(w));
  run('contact', () => skipStoryContact());
  runReset('stuck', w); // what modules registered themselves (lifecycle.js): the photo mode, the wheels
  w.minigameUntil = 0;
  return true;
}

// "Vastgelopen? Breng me bij het doel": eerst alles vrij, dan de speler bij het doel van de stap (story.js storyRescue).
function bringToGoal(w = world) {
  if (!w) return false;
  if (w.pendingRespawn) forceRespawn(w); // P28 (B18): een hangende respawn is geen reden om de knop te weigeren
  releaseAll(w);
  clearTransient(w);
  const ok = !!(w.storyActions && w.storyActions.rescue && w.storyActions.rescue());
  if (ok) { const p = hoofdspeler(w); w.camYaw = p.angle; placeCompanion(w, p.x, p.y, p.angle); w.addMessage('Je staat bij het doel', 3); }
  return ok;
}

function unstuck(w = world) {
  if (!w) return false;
  if (w.pendingRespawn) forceRespawn(w); // P28 (B18): het menu telt de respawnwachter niet mee, dus de knop forceert de respawn zelf
  releaseAll(w);
  if (w.pigeonMode && w.pigeonActions) w.pigeonActions.stop();
  // een ballonrit op water met een lege tank kent geen uitweg (E werkt daar niet, de brander is stil): de noodknop stapt met geweld uit (gate 0.67)
  if (w.balloonRide) stopBalloonRide(w, { force: true });
  clearTransient(w);
  const p = hoofdspeler(w);
  const map = w.map;
  const v = p.inVehicle;
  const spot = safeSpot(map, p.x, p.y);
  const angle = Number.isFinite(spot.angle) ? spot.angle : p.angle;
  const gz = map.groundHeightAt ? map.groundHeightAt(spot.x, spot.y, 0) || 0 : 0;
  if (v && !v.isBoat && !v.wrecked && !v.sinking && !v.disabled && w.vehicles.includes(v)) {
    const [vx, vy] = map.escapeBuilding(spot.x, spot.y, (v.halfWid || 1) + 0.4);
    resetVehicle(v, vx, vy, angle, gz);
    p.x = v.x; p.y = v.y; p.angle = angle; p.gz = gz; p.z = 0; p.vz = 0;
  } else {
    if (v) {
      v.driver = null; v.speed = 0; v.throttle = 0;
      if (w.companion && w.companion.inVehicle === v) { v.passenger = null; w.companion.inVehicle = null; }
      p.inVehicle = null;
    }
    resetWalker(p, spot.x, spot.y, gz);
    p.angle = angle;
  }
  w.camYaw = p.angle;
  placeCompanion(w, p.x, p.y, p.angle);
  w.addMessage('Vrijgezet: je staat weer op straat', 3);
  lastSafe = { x: spot.x, y: spot.y };
  return true;
}

// --- watchdogs ----------------------------------------------------------------------

function watchCinematic(dt, w) {
  const c = cinematicState();
  if (!c) {
    cineSeen = null;
    // a scene that ended with an error can leave the players hidden
    // (a padel match, the bumper cars, a heli run or a post-game challenge hide them on purpose and draw their own)
    const owned = playerBusy(w, ['padel', 'activityGame', 'heliRun', 'challenge']).busy || document.body.classList.contains('foto-actief'); // de fotomodus verbergt de HUD zelf (#435)
    // welk teken hangt er nog? (#435: de melding zegt welke vlag bleef staan)
    const teken = hangendeTeken({
      hidePlayers: !!w.cinematicHidePlayers,
      hideNav: !!w.cinematicHideNav,
      hud: document.body.classList.contains('cine-hide-hud'),
    });
    // P28 (B3): een cameraOverride waarvan niemand meer de eigenaar is (een minigame die met een fout stopte) wordt na CAMERA_REST_S losgelaten
    camT = hangendeCamera({ override: w.cameraOverride, cinematic: false, bezig: owned || playerBusy(w).busy || !!w.pigeonMode || !!w.padelGame || isActivityActive() || !!w.trainDriving, gepauzeerd: !!w.paused || isPauseMenuOpen() || isMapOpen(), trein: !!w.trainCam }) ? camT + dt : 0;
    if (camT > CAMERA_REST_S) { console.warn('[safety] cameraOverride zonder eigenaar losgelaten'); logError('warn', '[safety] cameraOverride zonder eigenaar losgelaten'); w.cameraOverride = null; camT = 0; }
    cineT = !owned && teken.length ? cineT + dt : 0;
    if (cineT > REST_S) {
      // één regel per teken per sessie: elf keer dezelfde waarschuwing zegt niets (#435)
      if (telRest(restTeller, teken) === 1) console.warn(restMelding(teken));
      clearSceneLeftovers(w);
      cineT = 0;
    }
    return;
  }
  if (c !== cineSeen) { cineSeen = c; cineT = 0; sceneT = 0; sceneAt = (cinematicState() && cinematicState().t) || 0; }
  if (isPauseMenuOpen() || isMapOpen()) return;
  cineT += dt;
  // Tel de voortgang van de scène zelf, niet de wandklok (#515). Een gast die langzamer loopt, een game die
  // even hapert of een scène met een eigen tempo heeft meer echte seconden nodig dan zijn duur; op de wandklok
  // sprong zo'n scène er dus spontaan uit ("de cutscene sloeg onverwacht over" in de playtest van 22-10).
  const nu = (cinematicState() && cinematicState().t) || 0;
  sceneT += Math.max(0, nu - sceneAt);
  sceneAt = nu;
  const limit = cinematicLimit(c);
  // De harde grens blijft als vangnet: een scène waarvan de klok echt stilstaat, ruimen we na twee minuten
  // extra alsnog op, anders houdt een vastloper het spel voor altijd vast.
  if (sceneT > limit || cineT > limit + 120) {
    console.warn('[safety] cinematic ran too long, skipping', c.id, { sceneT: Math.round(sceneT), cineT: Math.round(cineT) });
    skipCinematic();
    cineSeen = null; cineT = 0; sceneT = 0; sceneAt = 0;
  }
}

function watchRespawn(dt, w) {
  const pr = w.pendingRespawn;
  if (!pr) {
    respawnSeen = null; respawnT = 0;
    deadT = w.health <= 0 ? deadT + dt : 0;
    if (deadT > 8 && !w.pigeonMode) { deadT = 0; console.warn('[safety] dead without respawn'); w.health = 1; respawnPlayer(w, {}); }
    return;
  }
  deadT = 0;
  if (pr !== respawnSeen) { respawnSeen = pr; respawnT = 0; }
  if (isPauseMenuOpen() || isMapOpen()) return;
  respawnT += dt;
  if (respawnT > RESPAWN_MAX_S) {
    console.warn('[safety] respawn scene ran too long, forcing respawn');
    forceRespawn(w);
  }
}

// De respawn nu afdwingen (de wachter na RESPAWN_MAX_S, en de noodknoppen in het menu: P28 B18).
function forceRespawn(w) {
  const pr = w.pendingRespawn;
  respawnSeen = null; respawnT = 0;
  if (!pr) return false;
  if (isCinematicActive()) skipCinematic();
  const opts = { ...pr, announced: true };
  w.pendingRespawn = null;
  respawnPlayer(w, opts);
  respawnFade(0);
  w.cameraOverride = null; w.timeScale = 1;
  return true;
}

function watchPlayer(dt, w) {
  const p = hoofdspeler(w);
  const v = p.inVehicle;
  if (w.pigeonMode || w.pendingRespawn) return;
  const bad = !finite(p.x, p.y) || (v && !finite(v.x, v.y)) || (p.gz ?? 0) + (p.z ?? 0) < FALL_LIMIT || (v && (v.z ?? 0) < FALL_LIMIT && !v.sinking);
  if (bad) { console.warn('[safety] player out of the world, unstuck'); unstuck(w); return; }
  if (v && !w.vehicles.includes(v) && !v.sinking) {
    // the car you sat in was removed from the world under you
    p.inVehicle = null;
    resetWalker(p, p.x, p.y, p.gz || 0);
  }
  // klem in een voertuig met het gas ingedrukt: eerst een hint, dan met Backspace of de claxon vrijzetten
  const inp = w.input;
  const stap = stapVast(vast, dt, {
    inVoertuig: !!v && !v.isBoat && !v.isHeli && !v.isTrain, snelheid: v ? v.speed : 0,
    gas: !!inp && (inp.isDown('w') || inp.isDown('arrowup')), // alleen vooruit: wie bij rood licht op S staat, zit niet vast
    bezig: isCinematicActive() || isShopOpen() || isPauseMenuOpen() || isMapOpen() || isPhoneOpen() || playerBusy(w, ['padel', 'activityGame', 'heliRun', 'challenge']).busy,
    houdt: !!inp && VAST_TOETSEN.some((k) => inp.isDown(k)), // Backspace of de claxon (op de pad X): menu-meta 0.70
  });
  if (stap.hint) w.addMessage(vastHint(getDevice()), 7);
  if (stap.vrij) { unstuck(w); return; }
  safeScanT -= dt;
  if (safeScanT <= 0) {
    safeScanT = 2;
    const street = !(w.map.offStreetLevel && w.map.offStreetLevel(p.x, p.y));
    // P28 (B2): te voet in een voetafdruk zonder interieur (na een plaatsing vóór de tegels, of een duw): naar buiten zetten en loggen
    const bezig = isCinematicActive() || isShopOpen() || isPauseMenuOpen() || isMapOpen() || isPhoneOpen() || playerBusy(w, ['padel', 'activityGame', 'heliRun', 'challenge']).busy;
    if (pandScan(pandStaat, w.map, p, { voet: !v && !p.water && !p.swimming && !p.climb, binnen: !!w.insideBuilding, gz: p.gz, bezig }) === 'weg') {
      const r = zetBuiten(w.map, p); pandStaat.n = 0;
      logError('warn', `[safety] speler stond in een voetafdruk zonder interieur op ${r.van.x.toFixed(1)}, ${r.van.y.toFixed(1)}; naar buiten gezet (${r.naar.x.toFixed(1)}, ${r.naar.y.toFixed(1)})`);
    }
    if (!v && !p.water && Math.abs(p.gz || 0) < 0.3 && street && !isInWater(w.map, p.x, p.y)) lastSafe = { x: p.x, y: p.y };
  }
}

export function updateSafety(dt, w) {
  world = w;
  if (!document.body.classList.contains('game-started')) return;
  // frame time (clamped): on a slow machine the limits stretch with the scenes
  try {
    watchCinematic(dt, w);
    watchRespawn(dt, w);
    if (!w.paused) watchPlayer(dt, w);
  } catch (e) {
    console.error('[safety]', e);
  }
}

