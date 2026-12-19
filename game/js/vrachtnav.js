// Navigation for the truck run (#1574): follow a route (a list of points in world metres) and tell the driver what comes next: how far is left,
// when the next turn comes and which way, whether he left the route, and when he arrives. Also the choice between the fast route (with toll) and the
// toll-free one. Pure: no DOM, no THREE, no clock, no storage. The route itself comes from the road graph (navgraph.js / routeribbon.js); this module
// only reads it. The text goes to the board and the map line; sidejob_vracht.js hangs it on the job's `view`. scripts/vrachtnav_test.mjs.
//
// Samen spelen: the route belongs to the driver (his own order); a second player in the same truck sees the same line because it is drawn from the
// driver's job state (the doel-event of coopbijbaan.js).
import { TOL_PER_RIT } from './vrachtkosten.js';
import { AVG_SPEED } from './vrachtbeurs.js';

const getal = (v) => (Number.isFinite(v) ? v : 0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const OFF_ROUTE_M = 35;      // m: further from the line than this and the driver is off the route
export const TURN_MIN_DEG = 35;     // a bend sharper than this is announced as a turn
export const ANNOUNCE_AT = Object.freeze([500, 200, 60]);   // m: the distances at which the next turn is spoken
export const ARRIVE_M = 25;

// The route as a list of cumulative distances: { pts, cum, length }. Points that are not finite are dropped, double points are merged.
export function makeRoute(points) {
  const pts = [];
  for (const p of Array.isArray(points) ? points : []) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    const q = pts[pts.length - 1];
    if (q && Math.hypot(p.x - q.x, p.y - q.y) < 0.5) continue;
    pts.push({ x: p.x, y: p.y });
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts, cum, length: cum[cum.length - 1] || 0 };
}

// The turns of a route: [{ at (m along), deg (signed, positive = left), dir }].
export function turnsOf(route) {
  const out = [];
  const { pts, cum } = route;
  for (let i = 1; i < pts.length - 1; i++) {
    const a1 = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
    const a2 = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
    const deg = (wrap(a2 - a1) * 180) / Math.PI;
    if (Math.abs(deg) >= TURN_MIN_DEG) out.push({ at: cum[i], deg: Math.round(deg), dir: Math.abs(deg) > 150 ? 'keren' : deg > 0 ? 'links' : 'rechts' });
  }
  return out;
}

// Project a position on the route: the distance along it (m) and the sideways distance to it.
export function project(route, pos) {
  const { pts, cum } = route;
  if (!pos || pts.length < 2) return { s: 0, off: pts.length ? Math.hypot(pos.x - pts[0].x, pos.y - pts[0].y) : 0 };
  let best = { s: 0, off: Infinity };
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i].x, ay = pts[i].y, bx = pts[i + 1].x, by = pts[i + 1].y;
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const f = len2 > 0 ? Math.max(0, Math.min(1, ((pos.x - ax) * dx + (pos.y - ay) * dy) / len2)) : 0;
    const off = Math.hypot(pos.x - (ax + dx * f), pos.y - (ay + dy * f));
    if (off < best.off) best = { s: cum[i] + f * Math.sqrt(len2), off };
  }
  return best;
}

// The state of the navigation at a position: progress, what is left, the next turn and the arrival. `speed` (m/s) gives the time left; without
// it the average speed of a run is used. `lastS` keeps the progress from running backwards when the route crosses itself.
export function follow(route, pos, { speed = 0, lastS = 0 } = {}) {
  if (!route || route.pts.length < 2) return { ok: false, remaining: 0, etaS: 0, offRoute: false, arrived: true, next: null, s: 0, text: '' };
  const pr = project(route, pos);
  const s = Math.max(pr.s, Math.min(getal(lastS), route.length));
  const remaining = Math.max(0, route.length - s);
  const turns = turnsOf(route);
  const next = turns.find((t) => t.at > s + 5) || null;
  const v = Math.max(getal(speed), AVG_SPEED * 0.6);
  const offRoute = pr.off > OFF_ROUTE_M;
  const arrived = remaining <= ARRIVE_M && !offRoute;
  const nextDist = next ? Math.max(0, next.at - s) : null;
  return { ok: true, s, off: pr.off, remaining, etaS: Math.round(remaining / v), offRoute, arrived, next: next ? { ...next, dist: nextDist } : null, text: instruction({ offRoute, arrived, next: next ? { dir: next.dir, dist: nextDist } : null, remaining }) };
}

const meters = (m) => (m >= 1000 ? `${Math.round(m / 100) / 10} km` : `${Math.round(m / 10) * 10} m`);

// The words for the board and the voice. Turns are spoken at the ANNOUNCE_AT distances; in between the board shows the distance to the next one.
export function instruction({ offRoute, arrived, next, remaining }) {
  if (arrived) return 'Je bent er.';
  if (offRoute) return 'Je rijdt van de route af: ik reken een nieuwe uit.';
  if (!next) return `Volg de weg, nog ${meters(remaining)}.`;
  const verb = next.dir === 'keren' ? 'keer om' : next.dir === 'links' ? 'sla linksaf' : 'sla rechtsaf';
  if (next.dist <= 30) return `Nu: ${verb}.`;
  return `Over ${meters(next.dist)} ${verb}.`;
}

// Which announcement level the driver is at (0 = none yet, 1..3 at 500, 200, 60 m), so the voice speaks each level once.
export function announceLevel(dist) {
  if (!Number.isFinite(dist)) return 0;
  let lvl = 0;
  ANNOUNCE_AT.forEach((d, i) => { if (dist <= d) lvl = i + 1; });
  return lvl;
}

// A new route is needed when the driver is off the route for a while: `offS` is how long he has been off it.
export const needsReroute = (state, offS) => !!(state && state.offRoute) && getal(offS) >= 3;

// The choice at the start of a run: the fast route with toll or the toll-free one (a bit longer, a bit slower). Prices come from vrachtkosten.js.
export function routeOptions(km) {
  const k = Math.max(0, getal(km));
  return [
    { id: 'snel', name: 'Snelste route', km: Math.round(k * 10) / 10, toll: k >= 8 ? TOL_PER_RIT : 0, etaS: Math.round((k * 1000) / AVG_SPEED) },
    { id: 'tolvrij', name: 'Tolvrije route', km: Math.round(k * 1.12 * 10) / 10, toll: 0, etaS: Math.round((k * 1.12 * 1000) / (AVG_SPEED * 0.95)) },
  ];
}

// The label on the sign above the road for a destination: "Assen 32 km" or "Assen 800 m".
export const signLabel = (name, meterLeft) => `${name} ${meters(Math.max(0, getal(meterLeft)))}`;

// De afslagstem (#1574): de zinnen die de navigatiestem uitspreekt, op het moment dat een niveau van announceLevel wordt bereikt. Gesproken tekst
// schrijft getallen uit (een stem leest "500 m" niet goed voor); het bord houdt de korte vorm van instruction(). De opdrachtenlijst voor het inspreken
// komt uit deze functie (scripts/vrachtnav_lijst.mjs), zodat tekst en clip nooit uiteenlopen. Geen geluid hier: een clip bestaat pas na de opname.
const AFSLAG_SPREEK = Object.freeze({ 1: 'over vijfhonderd meter', 2: 'over tweehonderd meter', 3: 'over zestig meter' });
const WERKWOORD = Object.freeze({ links: 'sla linksaf', rechts: 'sla rechtsaf', keren: 'keer om' });
export function spreekZin({ level = 0, dir = 'links', nu = false, arrived = false, offRoute = false } = {}) {
  if (arrived) return 'Je bent er.';
  if (offRoute) return 'Je rijdt van de route af. Ik reken een nieuwe uit.';
  const w = WERKWOORD[dir] || WERKWOORD.links;
  if (nu) return `Nu: ${w}.`;
  const voor = AFSLAG_SPREEK[level];
  return voor ? `${voor[0].toUpperCase()}${voor.slice(1)}: ${w}.` : '';
}
// Alle zinnen die de stem kan zeggen, zonder dubbelen.
export function alleSpreekZinnen() {
  const uit = new Set([spreekZin({ arrived: true }), spreekZin({ offRoute: true })]);
  for (const dir of Object.keys(WERKWOORD)) {
    uit.add(spreekZin({ nu: true, dir }));
    for (const level of Object.keys(AFSLAG_SPREEK)) uit.add(spreekZin({ level: Number(level), dir }));
  }
  return [...uit];
}
