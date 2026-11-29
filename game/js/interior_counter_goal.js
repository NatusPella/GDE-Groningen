// Waypoint naar de balie (wens eigenaar 29-11: "Misschien moet het waypoint van al die dingen bij de balie zijn (binnen) ipv aan de gevel?").
// Pure regels, geen three.js, geen wereld: een doelpunt aan de gevel van een pand met een interieur wordt in twee stappen een doel:
//   stage 'door'    de speler is nog buiten en ver weg: het doel is de ingang (de deur), de route leidt daarheen;
//   stage 'counter' de speler staat bij de deur (DOOR_SWITCH_M) of is binnen: het doel is de balie, kassa of bar binnen, op vloerhoogte.
// Een pand zonder interieur (of zonder balie) laat het doel zoals het was: de gevel of pui. Het kompas, de pijl op de minikaart, de
// routelijn en de 3D-baken lezen hetzelfde gestapte punt (goal.js stageGoalPoint); de kaartpin blijft staan waar de speler klikte.
// Samen spelen: lokaal, per speler. Binnen of buiten is de eigen stand van elke speler; er gaat niets over het net en niets in een save.
// scripts/interior_counter_goal_test.mjs.
import { toWorld } from './interiorframe.js';

// de plekken van layout.use waar je iets doet bij de balie (dezelfde lijst als interiors.js shopEntryAt)
export const COUNTER_USE = ['kopen', 'bestellen', 'balie', 'kappen'];
export const DOOR_SWITCH_M = 5;       // m: zo dichtbij de deur schakelt het doel door naar de balie
export const DOOR_SWITCH_BACK_M = 7;  // m: pas verder weg dan dit gaat het weer naar de deur (geen flipperend doel)
export const FIND_RADIUS_M = 7;       // m: een doel binnen zoveel meter van het pand hoort bij dat pand

const finite = (v) => Number.isFinite(v);

// Het ingangs- en baliepunt van een plan (interiorrules.js planInterior): null zonder balie.
// -> { door: {x,y}, counter: {x,y}, spot: 'kopen'|..., u, v }   (wereldcoördinaten; v loopt het pand in)
export function entryOfPlan(plan) {
  if (!plan || !plan.frame || !plan.layout || !Array.isArray(plan.layout.use)) return null;
  const s = plan.layout.use.find((u) => COUNTER_USE.includes(u.id));
  if (!s) return null;
  const fr = plan.frame;
  const [cx, cy] = toWorld(fr, s.u, s.v);
  if (![cx, cy, fr.ox, fr.oy].every(finite)) return null;
  return { door: { x: fr.ox, y: fr.oy }, counter: { x: cx, y: cy }, spot: s.id, u: s.u, v: s.v };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// De stager: lookup(x, y) -> null of { door, counter, inside, floorZ?, name? } voor het pand bij dat punt (interiors.js counterEntryNear).
// stage(doel, speler) -> het doel zelf (geen pand) of een kopie met x, y (en z) van de deur of de balie, `stage` en `facade` (het oude punt).
// Houdt per pand één bit bij (hysterese); één stager per spel.
export function makeStager(lookup) {
  const mem = new Map();
  return function stage(t, p) {
    if (!t || !finite(t.x) || !finite(t.y) || typeof lookup !== 'function') return t;
    let e = null;
    try { e = lookup(t.x, t.y); } catch (err) { e = null; }
    if (!e || !e.door || !e.counter) return t;
    const key = Math.round(e.door.x * 2) + ':' + Math.round(e.door.y * 2);
    const wasCounter = mem.get(key) === true;
    const onFoot = !!p && !p.inVehicle && finite(p.x) && finite(p.y);
    const near = !!e.inside || (onFoot && dist(p, e.door) <= (wasCounter ? DOOR_SWITCH_BACK_M : DOOR_SWITCH_M));
    mem.set(key, near);
    const at = near ? e.counter : e.door;
    const out = { ...t, x: at.x, y: at.y, stage: near ? 'counter' : 'door', facade: { x: t.x, y: t.y } };
    if (near && finite(e.floorZ)) out.z = e.floorZ;
    return out;
  };
}

// De gedeelde stager van het spel: interiors.js zet de zoekfunctie (counterEntryNear) bij het starten; tot dan blijft elk doel zoals het was.
let lookupFn = null;
export function setCounterLookup(fn) { lookupFn = typeof fn === 'function' ? fn : null; }
export const stageGoalPoint = makeStager((x, y) => (lookupFn ? lookupFn(x, y) : null));
