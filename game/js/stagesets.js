// #956: a mission stage that plays indoors gets a real room around the player instead of a
// conversation in the open air. Four sets here, plus kroeg, woonkamer and garage (roomspec.js, rooms3d.js):
//   kantoor      the intake at Wiebelwerk (M18): the player stands at the visitor's side,
//                the account manager behind the desk, a colleague at work;
//   serverkamer  the server room (M18): the same long hall that builds the scene of M18.3;
//   loket        the Loket of the Stadhuis (M03): the counter with three windows, the queue
//                rope and the number screen, the clerk behind the glass;
//   omakeuken    Oma Trijntje's kitchen at the Noorderhaven (M25): the stove, the table with
//                the five ingredients and the recipe card by the window.
//
// The set stands on the map's floor height and is turned to the east (+u = +x), like the
// indoor scenes (cutscenehost.js keeps an indoor set square). A stage with a hold keeps the
// player at his chair or at the counter (`hold`) so he cannot walk out through a wall; the
// wait stage in the server room leaves him free (the hall is wide enough).
//
// The layout (stageSetLayout) is pure and tested; drawing needs three.js and the scene.
import * as THREE from 'three';
import { getScene, warmProgramsOf, objectGpuReady } from './scene3d.js';
import { START } from './cutsceneready.js';
import { registerNoticeHold } from './notifyqueue.js';
import { registerNarrative } from './narrative.js';
import { devWarn } from './devwarn.js';
import { buildOffice, buildServerRoom } from './office3d.js';
import { buildLoket, LOKET } from './loket3d.js';
import { loketRij, loketRijAnim } from './akte1_plan.js';
import { buildOmaKitchen, OMA_KEUKEN } from './omakeuken3d.js';
import { buildPersonMesh, releasePersonGeometry } from './models3d_people.js';
import { animateActor } from './actoranim.js';
import { NPC } from './missionstory.js';
import { buildRoom } from './rooms3d.js';
import { ROOMS, ROOM_KINDS, isRoomKind, roomLayout, roomBaseHeight } from './roomspec.js';
import { isInsideBuilding } from './pedgeom.js';
import { isInWater } from './util.js';
import { addClearZone, removeClearZone } from './clearzone.js';
import { findSetSpot, setClearZone, roomCameraPose, hasRoomCamera, binnenStaat, setFootprint, SET_DIMS } from './binnenset.js';
import { resolveRealSet } from './realsetrun.js';
import { isRealSet, hallCameraPose, restorePlace, localToWorld } from './realsets.js';
import { hoofdspeler } from './players.js';
import { volumeOfRoom, CUT_FLOOR } from './interiorvolume.js';
import { openInteriorVolume, closeInteriorVolume } from './interiorisolation.js';

// kantoor, serverkamer, Loket en Oma's keuken, plus de kamers uit roomspec.js (kroeg, woonkamer, garage)
export const STAGE_SETS = ['kantoor', 'serverkamer', 'loket', 'omakeuken', ...ROOM_KINDS];

// Where the room goes: in the office the player stands 0.55 m before the middle (between the
// door and the visitor's chair, not on the table); the server room is centred on the player;
// at the Loket the player stands 0.8 m before the middle so the counter is a few metres
// ahead; in Oma's kitchen he stands 0.6 m before the middle, at the table.
// The player faces +x (the desk, the counter or the stove), as in the indoor scenes.
export function stageSetLayout(kind, player) {
  if (!STAGE_SETS.includes(kind) || !player) return null;
  if (isRoomKind(kind)) return roomLayout(kind, player);
  const x = Number.isFinite(player.x) ? player.x : 0;
  const y = Number.isFinite(player.y) ? player.y : 0;
  if (kind === 'kantoor') return { kind, x: x + 0.55, y, hold: { x, y, angle: 0 }, facing: 0 };
  if (kind === 'loket') return { kind, x: x + 0.8, y, hold: { x, y, angle: 0 }, facing: 0 };
  if (kind === 'omakeuken') return { kind, x: x + 0.6, y, hold: { x, y, angle: 0 }, facing: 0 };
  return { kind, x, y, hold: null, facing: 0 };
}

// F4c (#1460): de figuren van een set (puur bouwwerk, nog niet in de scène). Gedeeld door buildStageSet en prepareStageSet.
function setPeople(kind, variant = null) {
  const people = [];
  if (kind === 'kantoor') {
    // the account manager behind the desk (local 3.25 / -0.4), a colleague at work
    people.push({ mesh: buildPerson('accountmanager', [3.25, -0.4], Math.PI), anim: () => 'talk', gaze: 0 });
    people.push({ mesh: buildPerson('student', [1.2, 2.4], 250 * Math.PI / 180), anim: (t) => (Math.sin(t * 0.8) > 0 ? 'phone' : 'look'), gaze: 0 });
  } else if (kind === 'loket') {
    // the clerk behind the middle window, and one person still in the queue
    people.push({ mesh: buildPerson('loketbediende', [LOKET.clerkU, 0], Math.PI), anim: () => 'talk', gaze: 0 });
    people.push({ mesh: buildPerson('student', [-2.7, 2.5], 0.4), anim: (t) => (Math.sin(t * 0.6) > 0 ? 'phone' : 'idle'), gaze: 0 });
    // AAA akte 1 (M03): de rij zelf, zes mensen die wachten (akte1_plan.js loketRij): vier voor je, twee achter je
    for (const q of loketRij()) {
      const m = buildPersonMesh(q.shirt, q.skin, { seed: q.seed, variant: q.variant });
      m.position.set(q.u, 0, q.v);
      m.rotation.y = -q.face;
      people.push({ mesh: m, anim: (t) => loketRijAnim(q, t), gaze: 0 });
    }
  } else if (kind === 'omakeuken') {
    // Oma at the stove (she keeps an eye on the pan), Mem at the table
    people.push({ mesh: buildPerson('trijntje', [OMA_KEUKEN.stoveU - 0.85, 0.5], 0), anim: () => 'talk', gaze: 0 });
    people.push({ mesh: buildPerson('mem', [OMA_KEUKEN.tableU + 0.2, -1.75], -0.7), anim: (t) => (Math.sin(t * 0.7) > 0.2 ? 'talk' : 'idle'), gaze: 0 });
  }
  if (isRoomKind(kind)) {
    // figuren op hun plek in de kamer (roomspec.js houdt ze uit het meubilair)
    ((variant && ROOMS[kind].varianten && ROOMS[kind].varianten[variant]) || ROOMS[kind].npcs).forEach((q, i) => people.push({ mesh: buildPerson(q.key, [q.u, q.v], q.face), anim: (t) => (i === 0 ? 'talk' : (Math.sin(t * 0.7 + i) > 0.2 ? 'talk' : 'idle')), gaze: 0 }));
  }
  return people;
}

// De losse kamer van een set op `layout`, op vloerhoogte `base`.
function setKit(kind, layout, base) {
  return isRoomKind(kind) ? buildRoom(kind, layout.x, layout.y, base) : kind === 'kantoor' ? buildOffice(layout.x, layout.y, base)
    : kind === 'serverkamer' ? buildServerRoom(layout.x, layout.y, base)
      : kind === 'loket' ? buildLoket(layout.x, layout.y, base)
        : buildOmaKitchen(layout.x, layout.y, base);
}

function buildPerson(key, at, face) {
  const look = NPC[key];
  const m = buildPersonMesh(look.shirt, look.skin, look);
  m.position.set(at[0], 0, at[1]);
  m.rotation.y = -face;
  return m;
}

function disposePerson(m) {
  m.removeFromParent();
  m.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry && typeof o.geometry.userData.personRefs === 'number') releasePersonGeometry(o);
    else if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of mats) if (mat && mat.dispose) mat.dispose();
  });
}

// De stap in een echt pand (realsets.js): de figuren (kit-coördinaten) en de plek van de speler (layout.hold) moeten in de hal van een pand
// bij de speler passen; dan staat de kit-groep daar (op de vloer van het pand, gedraaid zoals het anker) en wordt de speler erheen gezet.
// null: geen pand, geen interieur of de wereld is er niet (de aanroeper bouwt de losse kamer).
function realStage(world, kind, player, layout, people, deps = null) {
  if (!world || world.noRealSets || !layout || !layout.hold) return null;
  const hold = [layout.hold.x - layout.x, layout.hold.y - layout.y];
  const points = people.map((p) => ({ f: p.mesh.position.x, s: p.mesh.position.z })).concat([{ f: hold[0], s: hold[1] }]);
  const r = resolveRealSet(world, kind, { x: player.x, y: player.y }, points, [], deps);
  if (!r.ok) return null;
  const [hx, hy] = localToWorld(r.anchor, hold[0], hold[1]);
  const kitGroup = new THREE.Group();
  kitGroup.position.set(r.anchor.x, r.base, r.anchor.y);
  kitGroup.rotation.y = -r.anchor.facing;
  const pl = { kind, x: r.anchor.x, y: r.anchor.y, hold: { x: hx, y: hy, angle: r.anchor.facing }, facing: r.anchor.facing };
  return {
    kitGroup, layout: pl, base: r.base, shift: { x: hx - player.x, y: hy - player.y },
    handle: { plan: r.plan, b: r.b, gid: r.gid, world, origin: { x: player.x, y: player.y }, release: r.release },
  };
}

// The room for this stage, or null when the scene or the map is not there. `targetScene` is
// for the test: without a running game there is no scene to put the room in yet.
// opts.gebouwOk (en altijd bij de kroeg): een kamer die een kroeg voorstelt mag in een gebouw staan (de kroeg zit in dat gebouw); alleen water keurt hem af.
// F3t (#1485): de kruitkelder niet meer: de kamer staat op straathoogte, dus de gevel, de deur en de dakrand van een echt Bourtanger huis
// staken de kelder in (M20 deur 1). Hij zoekt nu een vrije plek op de binnenplaats (findSetSpot) en de houdstap meet het verschoven doel mee.
// F4m (#1460): de laatst gebouwde set zolang hij staat; alleen lezen, voor de doorspeeltest (scripts/qa/binnenset_doorspeel.mjs) die de overgang,
// de kamercamera en de houdplek in een echte missie meet.
let lastSet = null;
export const currentStageSet = () => lastSet;
export function buildStageSet(world, kind, player, targetScene = null, opts = {}) {
  let layout = stageSetLayout(kind, player);
  const scene = targetScene || getScene();
  if (!layout || !scene) return null;
  let base = 0;
  try {
    if (world && world.map && world.map.groundHeightAt) base = world.map.groundHeightAt(layout.x, layout.y, 50) || 0;
  } catch (e) { base = 0; }
  let noKit = false; // geen plek voor de losse kamer: alleen een echt pand kan nog (hieronder)
  let shift = null; // hoe ver de kamer is verschoven t.o.v. de speler (de hold-stap meet het doel mee, binnenset.js verschoveDoel)
  if (isRoomKind(kind)) {
    // de nieuwe kamers: passen ze niet (grond onbekend, water of een gebouw in de voetafdruk),
    // dan geen kamer en speelt de stap in de open lucht, zoals voor de sets bestonden
    const m = world && world.map;
    const fitAt = (lay) => roomBaseHeight(kind, lay, {
      groundAt: m && m.groundHeightAt ? (x, y) => m.groundHeightAt(x, y, 50) : () => 0,
      blockedAt: m ? (x, y) => (!(opts.gebouwOk || kind === 'kroeg') && typeof m.buildingsNear === 'function' && isInsideBuilding(m, x, y)) || isInWater(m, x, y) : null,
    });
    let fit = fitAt(layout);
    if (!fit) {
      // echt binnen: past de kamer hier niet, dan op de dichtstbijzijnde plek eromheen die wel past; de speler wordt daarheen gezet
      // (de hold van de set houdt hem er) in plaats van de stap buiten te laten spelen (binnenset.js findSetSpot)
      const spot = opts.noSearch ? null : findSetSpot(player.x, player.y, (x, y) => !!fitAt(stageSetLayout(kind, { x, y, angle: player.angle })));
      if (!spot) {
        // geen plek voor de losse kamer: misschien wel een echt pand (hieronder); zo niet, dan niets (de stap speelt buiten)
        if ((targetScene && opts.real !== true) || opts.noReal || !isRealSet(kind)) return null;
        noKit = true;
      } else {
        layout = stageSetLayout(kind, { x: spot.x, y: spot.y, angle: player.angle });
        fit = fitAt(layout);
        shift = { x: spot.x - player.x, y: spot.y - player.y };
      }
    }
    if (fit) base = fit.z;
  }
  const people = setPeople(kind, opts.variant || null);
  // echte-wereld-set (realsets.js): een kamer in een ECHT pand bij de speler, met de figuren van deze stap erin, en de speler daarheen; past er
  // geen pand of is er geen interieur (of een testscène zonder wereld), dan de losse kamer hieronder, met een logregel
  const real = (!targetScene || opts.real === true) && !opts.noReal && isRealSet(kind) ? realStage(world, kind, player, layout, people, opts.realDeps || null) : null;
  if (!real && noKit) { for (const p of people) disposePerson(p.mesh); return null; }
  const kit = real ? { group: real.kitGroup } : setKit(kind, layout, base);
  const group = new THREE.Group();
  group.add(kit.group);
  for (const p of people) kit.group.add(p.mesh);
  const set = real
    ? { kind, layout: real.layout, base: real.base, variant: opts.variant || null, group, kit, people, t: 0, hold: real.layout.hold, shift: real.shift, zone: false, real: real.handle }
    : { kind, layout, base, variant: opts.variant || null, group, kit, people, t: 0, hold: layout.hold, shift, zone: false };
  set.scene = scene;
  set.onShow = typeof opts.onShow === 'function' ? opts.onShow : null;
  set.shown = false;
  lastSet = set; // F4m: de laatst gebouwde set (alleen lezen, currentStageSet)
  // F4c: de overgang naar binnen (fadeIntoSet). Zonder DOM (test), met een eigen scène of op verzoek (opts.fade: false, de toast van M16 die zelf een
  // cutscene start met een eigen poort) staat de set er meteen.
  if (opts.fade !== false && !targetScene && fadeIntoSet(set)) return set;
  showSet(set);
  return set;
}

// De set neerzetten: in de scène, en voor de losse kamer de lege zone en het binnenvolume (de wereld wijkt en tekent niets in de kamer).
// Bij de overgang gebeurt dit pas onder volledig zwart, zodat je de kamer niet tijdens de duik ziet verschijnen.
function showSet(set) {
  if (!set || set.shown || !set.kit) return;
  set.shown = true;
  set.scene.add(set.group);
  if (!set.real) {
    const { kind, layout, base } = set;
    // echt binnen: de wereld blijft buiten de kamer (voetgangers, verkeer en losse props wijken; de sweep ruimt ze op)
    const zone = setClearZone(kind, layout);
    if (zone) addClearZone(zone.id, zone.pts, zone.r, zone.closed);
    set.zone = !!zone;
    // en de vaste wereldlagen (meubilair, bomen, stadsprops, lantaarns) tekenen niets binnen de kamer (interiorisolation.js)
    const fp = setFootprint(kind, layout), dim = SET_DIMS[kind];
    // floor (F3p): de kamer heeft een eigen vloer op `base`; de straatlagen eronder (wegdek, stoep, markering) snijden zich ook weg
    if (fp) openInteriorVolume('binnenset', { ...volumeOfRoom(fp.cx, fp.cy, fp.hw, fp.hd, 0, base + CUT_FLOOR, base + dim.h + 0.4), floor: base });
  }
  if (set.onShow) { try { set.onShow(set); } catch (e) { devWarn('stagesets', e); } }
}

// Staat de set er (en mag de missie de speler erin houden en de kamercamera nemen)? Tijdens de duik naar zwart nog niet: de speler blijft
// tot het zwart staat waar hij was, anders zag je hem tijdens de duik naar de stoel springen.
export function stageSetShown(set) { return !!(set && set.shown); }

// Every frame: the server room's leds and the people in the room live.
export function updateStageSet(set, dt) {
  if (!set) return;
  set.t += dt;
  if (set.kit && typeof set.kit.frame === 'function') set.kit.frame(set.t);
  for (const p of set.people) animateActor(p.mesh, { anim: p.anim(set.t), speed: 0, gaze: p.gaze, t: set.t, dt });
}

// De kamercamera van deze set op dit moment (binnenset.js), of null (geen hold: de speler loopt vrij rond).
export function stageSetCamera(set) {
  if (!set || !hasRoomCamera(set.kind, set.layout)) return null;
  if (set.real) return hallCameraPose(set.real.plan, set.layout, set.base || 0, set.t);
  return roomCameraPose(set.kind, set.layout, set.base || 0, set.t);
}

// F3m (0.70): the room camera is a camera take of cinematics.js (#728), like Beppe's room (F3k). updateCinematics sets
// world.cameraOverride every frame (null without a scene or a take) and runs AFTER the mission tick: a room camera the mission put in
// cameraOverride itself was gone before every render. The follow camera then stood behind the player, outside the walls, looking through
// the back of the shell (only visible from inside) onto the street. A cutscene goes first (the take only draws without a scene), and so
// does another take (an act 3/4 beat): this one waits until it is done. interior: the camera stands inside on purpose, the film camera
// guard of scene3d.js does not lift it over a roof (the pub and the powder cellar may stand inside a building).
// takes: { start(id, shot, opts), stop(id), active(id?), scene() } (cinematics.js startCameraTake, stopCameraTake, cameraTakeActive,
// isCinematicActive).
export const SET_CAMERA_TAKE = 'binnenset';
let takeSet = null; // the set the running take belongs to: a new set (the next stage) gets a take of its own
export function setCameraPose(set) {
  const pose = set && set.kit ? stageSetCamera(set) : null;
  return pose ? { ...pose, interior: true } : null;
}
export function holdStageSetCamera(set, takes) {
  if (!takes) return false;
  if (!setCameraPose(set)) { takes.stop(SET_CAMERA_TAKE); return false; }
  if (takes.active(SET_CAMERA_TAKE) && takeSet === set) return true;
  // a scene stops the take (cinematics.js begin) and draws itself: do not start next to it (that removed the scene's letterbox)
  if ((takes.active() && !takes.active(SET_CAMERA_TAKE)) || (takes.scene && takes.scene())) return false;
  takeSet = set;
  return !!takes.start(SET_CAMERA_TAKE, () => setCameraPose(set), { letterbox: false, hideHud: false });
}
export function releaseStageSetCamera(takes) {
  takeSet = null;
  if (takes) takes.stop(SET_CAMERA_TAKE);
}

// De plek 'binnen' voor missiestaat en save.
export function stageSetBinnen(set) {
  return set ? binnenStaat(set.kind, set.variant, set.layout) : null;
}

export function disposeStageSet(set) {
  if (!set) return;
  if (lastSet === set) lastSet = null;
  endSetFade(set);
  if (set.zone) { removeClearZone('binnenset'); set.zone = false; }
  if (set.real) {
    // echt pand: de speler komt terug op zijn beginplek (of vlak buiten de deur) en het pand valt onder de gewone afstandsregels
    const h = set.real;
    try {
      const p = h.world ? hoofdspeler(h.world) : null;
      const at = p ? restorePlace(h.plan, h.origin, p) : null;
      if (at) {
        p.x = at.x; p.y = at.y; p.vx = 0; p.vy = 0;
        if (typeof at.angle === 'number') p.angle = at.angle;
        const m = h.world.map;
        if (m && m.groundHeightAt) p.gz = m.groundHeightAt(at.x, at.y, 50) || 0;
      }
    } catch (e) { console.error('echte set terugzetten', e); }
    h.release();
    set.real = null;
  }
  if (set.shown) closeInteriorVolume('binnenset'); // een set die nooit stond (weg tijdens de duik) heeft geen volume geopend
  if (set.kit && typeof set.kit.dispose === 'function') set.kit.dispose();
  for (const p of set.people) disposePerson(p.mesh);
  set.group.removeFromParent();
  set.people.length = 0;
  set.kit = null;
}

// #955: the transition indoors, under the HUD (z-index 12, the choice panel sits at 15). Without a DOM (test) nothing happens.
// F4c (#1460): eerst sprong het beeld hard naar zwart en vervaagde dan (0,45 s). Nu dezelfde regel als het begin van een cutscene (cutsceneready.js
// START): een duik uit het laatste spelbeeld (fadeOutMs), onder volledig zwart komt de set neer en de speler op zijn plek, het zwart blijft
// minstens minBlackMs en tot de shaders en texturen van de set klaar zijn (scene3d.js objectGpuReady; hoogstens maxBlackMs), dan terug (fadeInMs).
// Nooit een duik die halverwege omkeert (flits). Is de set in de stap ervoor voorbereid (prepareStageSet), dan is hij meteen klaar: kort zwart.
// De set komt pas neer als het zwart ook echt dicht is (k, de gemeten dekking van de laag): de CSS-overgang begint pas bij het volgende beeld en
// een traag beeld rekt hem op (gemeten in Electron: op de klok alleen stond de kamer er al bij 76 % zwart). maxOutLagMs: hoogstens zoveel later toch.
export const SET_FADE = Object.freeze({ fadeOutMs: START.fadeOutMs, fadeInMs: START.fadeInMs, minBlackMs: START.minBlackMs, maxBlackMs: 3000, closedK: 0.98, maxOutLagMs: 400 });
export function setFadeStart(now) { return { phase: 'out', t0: now, blackAt: 0, inAt: 0 }; }
// Puur: een stap van de overgang. ready: de set staat en zijn shaders zijn klaar; k: de dekking van de zwarte laag nu (0-1; zonder meting 1).
// Geeft 'show' (zet de set neer: het beeld is net helemaal zwart), 'in' (begin terug uit zwart), 'done' (klaar) of null (niets te doen).
const MOVED_K = 0.02; // de laag beweegt: de duik is echt begonnen
export function setFadeStep(f, now, ready, p = SET_FADE, k = 1) {
  if (!f) return null;
  if (f.phase === 'out') {
    // F4m (#1460): de laag is nog niet begonnen (k nog 0). In een doorgespeelde M03 kwam het eerste beeld na de start van de duik pas 1,9 s
    // later (een koude echte hal); de klok was toen al voorbij fadeOutMs + maxOutLagMs en de set kwam neer bij 0 % zwart: een harde sprong naar
    // binnen. Zolang de laag niet beweegt, begint de duik pas nu (hoogstens maxBlackMs na de echte start; daarna de oude regel).
    if (!(k > MOVED_K) && !f.moved) {
      if (f.start === undefined) f.start = f.t0;
      if (now - f.start < p.maxBlackMs) { f.t0 = now; return null; }
    } else f.moved = true;
    const t = now - f.t0;
    if (t < p.fadeOutMs || (!(k >= p.closedK) && t < p.fadeOutMs + p.maxOutLagMs)) return null;
    f.phase = 'black'; f.blackAt = now;
    return 'show';
  }
  if (f.phase === 'black') {
    const held = now - f.blackAt;
    if (!((ready && held >= p.minBlackMs) || held >= p.maxBlackMs)) return null;
    f.phase = 'in'; f.inAt = now;
    return 'in';
  }
  if (f.phase === 'in' && now - f.inAt >= p.fadeInMs) { f.phase = 'done'; return 'done'; }
  return null;
}

let fadeEl = null;
let fading = null; // de set waarvan de overgang nu loopt
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const hasDom = () => typeof document !== 'undefined' && !!document.body && typeof document.createElement === 'function' && typeof requestAnimationFrame === 'function';
function fadeTo(k, ms) {
  try {
    if (!fadeEl) {
      fadeEl = document.createElement('div');
      fadeEl.id = 'stage-set-fade';
      fadeEl.style.cssText = 'position:fixed;inset:0;z-index: var(--ds-laag-overgang);background:var(--ds-c-glas);opacity:0;pointer-events:none';
      document.body.appendChild(fadeEl);
      void getComputedStyle(fadeEl).opacity; // eerst de begintoestand (0) vastleggen: anders sprong de allereerste duik zonder overgang naar zwart
    }
    // linear: een ease-curve gaf in een traag beeld (47 ms) een stap van bijna de helft naar zwart
    fadeEl.style.transition = `opacity ${Math.max(0, ms)}ms linear`;
    fadeEl.style.opacity = String(k);
  } catch (e) { devWarn('stagesets', e); /* zonder DOM werkt de kamer ook */ }
}
const fadeLevel = () => { try { return fadeEl ? Number(getComputedStyle(fadeEl).opacity) : 1; } catch (e) { return 1; } };
// Begint de overgang; false zonder DOM (dan zet de aanroeper de set meteen neer).
function fadeIntoSet(set) {
  if (!hasDom()) return false;
  // de shaders van de set alvast (buiten de scène) laten compileren en linken, tijdens de duik
  try { warmProgramsOf(set.group); } catch (e) { devWarn('stagesets', e); }
  if (fading && fading !== set) endSetFade(fading, false);
  fading = set;
  set.fade = setFadeStart(nowMs());
  fadeTo(1, SET_FADE.fadeOutMs);
  const tick = () => {
    if (fading !== set || !set.fade || !set.kit) return;
    let r = null;
    try { r = setFadeStep(set.fade, nowMs(), set.shown && objectGpuReady(set.group), SET_FADE, set.fade.phase === 'out' ? fadeLevel() : 1); } catch (e) {
      // een fout in de meting: de set staat er toch en het beeld komt terug (nooit zwart blijven hangen)
      devWarn('stagesets', e); showSet(set); endSetFade(set); releasePreparedSet(); return;
    }
    if (r === 'show') showSet(set);
    if (r === 'in') fadeTo(0, SET_FADE.fadeInMs);
    if (r === 'done') { fading = null; releasePreparedSet(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return true;
}
// De overgang stopt (de set gaat weg, of een nieuwe set neemt hem over): het zwart gaat terug, tenzij een volgende set het overneemt.
function endSetFade(set, back = true) {
  if (!set || fading !== set) return;
  fading = null;
  set.fade = null;
  if (back) fadeTo(0, SET_FADE.fadeInMs);
}
// Loopt er een overgang naar binnen? Meldingen die niet bij de scène horen wachten zolang (notifyqueue.js hold 'binnenset'), en een kaart die
// al staat stapt opzij (narrative.js heldBack, kind 'set').
export const stageSetFading = () => !!fading;
registerNoticeHold('binnenset', stageSetFading);
registerNarrative('set', { active: stageSetFading });

// F4c: de set van de VOLGENDE stap alvast voorbereiden, zoals cutscenehost.js prepareScript voor een cutscene (F4b): de kamer en de figuren
// worden buiten de scène gebouwd en hun shaders gelinkt terwijl de speler er nog heen loopt. De kopie blijft tot de overgang klaar is (dan
// houdt de echte set de programma's vast) of hoogstens PREPARE_KEEP_MS. Lokaal per speler, alleen beeld.
export const PREPARE_KEEP_MS = 120000;
let preparedSet = null; // { key, group, kit, people, timer }
export const preparedStageSet = () => (preparedSet ? preparedSet.key : null);
function releasePreparedSet() {
  const pr = preparedSet;
  if (!pr) return;
  preparedSet = null;
  if (pr.timer) clearTimeout(pr.timer);
  try {
    if (pr.kit && typeof pr.kit.dispose === 'function') pr.kit.dispose();
    for (const p of pr.people) disposePerson(p.mesh);
    pr.group.removeFromParent();
  } catch (e) { devWarn('stagesets', e); }
}
export function prepareStageSet(kind, at, { variant = null } = {}) {
  if (!STAGE_SETS.includes(kind) || !at || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return false;
  const key = kind + (variant ? ':' + variant : '');
  if (preparedSet && preparedSet.key === key) return true;
  if (fading) return false; // een overgang loopt en heeft de vorige kopie nog nodig
  releasePreparedSet();
  const layout = stageSetLayout(kind, { x: at.x, y: at.y, angle: 0 });
  if (!layout) return false;
  let kit = null, people = [];
  const group = new THREE.Group();
  group.name = 'setprep-' + key;
  try {
    people = setPeople(kind, variant);
    kit = setKit(kind, layout, 0);
    group.add(kit.group);
    for (const p of people) kit.group.add(p.mesh);
  } catch (e) {
    devWarn('stagesets', e);
    try { if (kit && kit.dispose) kit.dispose(); for (const p of people) disposePerson(p.mesh); } catch (er) { devWarn('stagesets', er); }
    return false;
  }
  let ok = false;
  try { ok = warmProgramsOf(group); } catch (e) { devWarn('stagesets', e); }
  if (!ok) { try { if (kit.dispose) kit.dispose(); for (const p of people) disposePerson(p.mesh); } catch (e) { devWarn('stagesets', e); } return false; }
  preparedSet = { key, group, kit, people, timer: typeof setTimeout === 'function' ? setTimeout(releasePreparedSet, PREPARE_KEEP_MS) : null };
  return true;
}
