// De binnenkant van de hoeve en het museum, de levende kant (#1372; de plattegronden en het lopen zijn puur in homeplans.js). Bij de voordeur buiten
// (de hoeve: het erf van Hoeve Zeldenrust, het museum: bij het Groninger Museum) komt een E-prompt "Naar binnen" zodra de thuisstand er is (hoeve na A1,
// museum na F5, homeplans.js interiorOpen). E: even zwart, dan hangt de binnenkant 55 m boven de ingang (buildHomePlan3D, zoals de flat boven de
// toren hangt), loop je er rond tegen wanden en meubels en brengt E bij de voordeur van binnen je weer naar buiten. home.js roept dit aan voor de prompt,
// de E-toets, de camera, de tik en inHomeFlat (geen gebouwbotsing, geen voertuig, geen overval zolang je binnen bent); zonder cirkelimport.
// Samen spelen: de binnenkant is van jezelf (lokaal gebouwd, niets over het net, geen beloning of voortgang); een medespeler ziet je bij de ingang en
// loopt er niet in. Valt iemand weg of laadt hij, dan verdwijnt de binnenkant en staat hij bij de voordeur; de flat in Paddepoel blijft altijd bezoekbaar.
import { getScene } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { respawnFade } from './respawn.js';
import { isCinematicActive } from './cinematics.js';
import { playerBusy } from './busy.js';
import { isInWater } from './util.js';
import { wgsToWorld } from './rdnew.js';
import { buildHomePlan3D, disposeHomeExterior } from './home3d.js';
import { growthSnapNow } from './homegrowthlive.js';
import { addFolk, updateFolk } from './homeplanfolk3d.js';
import { PLAN_ENTRANCES, planForInterior, planDressing, planStage, planToLocal, planToWorld, clampToPlan, planDoorUse, entranceNear, entryPoint, interiorOpen } from './homeplans.js';

const WALL_CAM_ABOVE = 0.7;   // m boven de bovenkant van de muren: de camera kijkt van boven in de ruimte, de voorkant z = 0 is open
const CAM_ARM = 0.85;
const S = { inside: null, busy: false, entries: null, map: null };

// Het midden van een ingang in de wereld (het erf of de landmark), of null.
export function planCenter(w, interior) {
  const e = PLAN_ENTRANCES[interior], m = w && w.map;
  if (!e || !m) return null;
  if (e.wgs) { const [x, y] = wgsToWorld(e.wgs[0], e.wgs[1]); return { x, y }; }
  const l = ((m.meta && m.meta.landmarks) || []).find((q) => q.name === e.landmark);
  return l ? { x: l.x, y: l.y } : null;
}
// De voordeuren in de wereld: een punt buiten water en gebouwen (vast, dus gelijk voor elke speler). Alleen onthouden als de speler dichtbij is: ver weg zijn de
// tegels nog niet geladen en lijkt alles vrij (de eerste versie onthield zo een punt midden in de bebouwing).
const CACHE_R = 250;
export function planEntries(w) {
  if (!w || !w.map) return {};
  if (S.map !== w.map) { S.map = w.map; S.entries = {}; }
  const m = w.map, p = hoofdspeler(w);
  const free = (x, y) => { const wet = (() => { try { return isInWater(m, x, y); } catch (e) { return false; } })(); if (wet) return false; return !(m.buildingsNear && m.buildingsNear(x, y, 4).length); };
  const out = {};
  for (const interior of Object.keys(PLAN_ENTRANCES)) {
    if (S.entries[interior]) { out[interior] = S.entries[interior]; continue; }
    const c = planCenter(w, interior);
    if (!c || !p || Math.hypot(c.x - p.x, c.y - p.y) > CACHE_R) continue;
    const e = entryPoint(c.x, c.y, free, { tot: 120 });
    if (e) { S.entries[interior] = e; out[interior] = e; }
  }
  return out;
}

const ground = (w, x, y) => (w.map && w.map.groundHeightAt ? w.map.groundHeightAt(x, y, 0) || 0 : 0);
export const inHomePlan = () => !!S.inside;
export const homePlanState = () => (S.inside ? { interior: S.inside.interior, stage: { ...S.inside.st } } : null);

function why(w) {
  const p = hoofdspeler(w);
  if (p.inVehicle || p.swimming) return 'Eerst uitstappen';
  if (w.wanted > 0) return 'Met de politie op je hielen ga je niet naar binnen. Eerst ze kwijt!';
  if (playerBusy(w, ['mission', 'sideJob', 'challenge']).busy) return 'Eerst je bijbaan afmaken';
  if (w.pigeonMode || w.heliRun || w.pendingRespawn || isCinematicActive()) return 'Nu even niet';
  return '';
}

// De E-prompt: buiten bij een open voordeur "Naar binnen", binnen bij de voordeur "Naar buiten". Zelfde vorm als homePrompt in home.js.
export function homePlanPrompt(w) {
  if (S.busy) return null;
  const p = hoofdspeler(w);
  if (S.inside) {
    const { lx, lz } = planToLocal(S.inside.st, p.x, p.y);
    if (!planDoorUse(S.inside.plan, lx, lz)) return null;
    const [x, y] = planToWorld(S.inside.st, S.inside.plan.use.door.x, S.inside.plan.use.door.z);
    return { id: 'homeplan-uit', x, y, h: S.inside.st.floorY + 1.3, key: 'E', label: 'Naar buiten', sub: PLAN_ENTRANCES[S.inside.interior].naam, ring: true };
  }
  if (p.inVehicle) return null;
  const e = entranceNear(planEntries(w), p.x, p.y, growthSnapNow());
  if (!e) return null;
  const blok = why(w);
  return { id: 'homeplan-in', x: e.x, y: e.y, h: ground(w, e.x, e.y) + 2.4, key: 'E', label: e.label, sub: blok || e.sub, ring: true, dim: !!blok, interior: e.interior };
}

function fadeThen(fn, hold = 380) {
  if (S.busy) return false;
  S.busy = true;
  respawnFade(1, 320);
  setTimeout(() => {
    try { fn(); } catch (e) { console.error('homeplan', e); }
    setTimeout(() => { respawnFade(0, 420); S.busy = false; }, 120);
  }, hold);
  return true;
}

function resetWalker(p, x, y, gz, angle) {
  if (p.water && p.leaveWater) p.leaveWater();
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; p.gz = gz; p.angle = angle;
  p.vault = null; p.climb = null; p.sofaSeat = null;
}

// De binnenkant op het podium bouwen en de speler bij de voordeur zetten. force: voor de beeldrun en de tests (de verhaalpoort niet toetsen).
export function enterHomePlanNow(w, interior, { force = false, snap = undefined } = {}) {
  if (S.inside) return false;
  const plan = planForInterior(interior), door = planEntries(w)[interior], scene = getScene();
  if (!plan || !door || !scene) return false;
  const sn = snap === undefined ? growthSnapNow() : snap;
  if (!force && !interiorOpen(interior, sn)) return false;
  const st = planStage(plan, door, ground(w, door.x, door.y));
  const g = buildHomePlan3D(plan, planDressing(plan, sn).items);
  g.position.set(st.ox, st.floorY, st.oy);
  scene.add(g);
  // de bewoners (#1162): Oma, Lammert, Tinus lopen rond in hun eigen huis; lokaal, per speler
  const folk = addFolk(g, plan, [...interior].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
  S.inside = { interior, plan, st, group: g, folk, outside: { x: door.x, y: door.y, angle: door.angle } };
  const [x, y] = planToWorld(st, plan.entry[0], plan.entry[1]);
  resetWalker(hoofdspeler(w), x, y, st.floorY + 0.02, -Math.PI / 2);
  w.camYaw = -Math.PI / 2;
  return true;
}

export function leaveHomePlanNow(w) {
  const i = S.inside;
  if (!i) return false;
  const scene = getScene();
  if (scene) scene.remove(i.group);
  disposeHomeExterior(i.group);
  S.inside = null;
  const p = hoofdspeler(w);
  resetWalker(p, i.outside.x, i.outside.y, ground(w, i.outside.x, i.outside.y), i.outside.angle + Math.PI);
  w.camYaw = p.angle;
  return true;
}

// E: naar binnen of naar buiten (true als de toets hier iets deed).
export function homePlanInteract(w) {
  const input = w.input;
  if (!input || S.busy || !(input.wasPressed('e') || input.wasPressed('f'))) return false;
  const pr = homePlanPrompt(w);
  if (!pr) return false;
  input.consume('e'); input.consume('f');
  if (pr.id === 'homeplan-in') {
    const blok = why(w);
    if (blok) { w.addMessage(blok, 3); return true; }
    fadeThen(() => { if (!why(w)) enterHomePlanNow(w, pr.interior); });
  } else fadeThen(() => leaveHomePlanNow(w));
  return true;
}

// Elke beeld: binnen blijven (wanden, meubels), op de vloer staan, en weg zodra er iets anders gebeurt (een voertuig, een duif, een sprong ver weg).
export function updateHomePlan(dt, w) {
  const i = S.inside;
  if (!i) return;
  const p = hoofdspeler(w);
  const { lx, lz } = planToLocal(i.st, p.x, p.y);
  const weg = lx < -1.5 || lx > i.plan.w + 1.5 || lz < -1.5 || lz > i.plan.d + 1.5;
  if (p.inVehicle || w.pigeonMode || weg || !Number.isFinite(p.x + p.y)) { leaveHomePlanNow(w); return; }
  const c = clampToPlan(i.plan, lx, lz);
  const [x, y] = planToWorld(i.st, c.lx, c.lz);
  p.x = x; p.y = y; p.gz = i.st.floorY + 0.02; p.z = Math.max(0, Math.min(p.z || 0, 2));
  updateFolk(i.folk, dt);
}

// De volgcamera (world.camAdjust, three.js-assen): boven de muren en niet achter de voordeurwand; zoals de flat een stukje dichterbij.
export function homePlanCamera(x, y, z, ex, ey, ez) {
  const i = S.inside;
  if (!i) return null;
  const nx = ex + (x - ex) * CAM_ARM, nz = ez + (z - ez) * CAM_ARM;
  const min = i.st.floorY + (i.plan.wallH || 2.5) + WALL_CAM_ABOVE;
  return [nx, Math.max(ey + (y - ey) * CAM_ARM, min), nz];
}

