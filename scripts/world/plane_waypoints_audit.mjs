// Audit van de waypoints van de vliegtuigmissies op de ECHTE kaart (#1377, eigenaar 29-11: "De waypoints met het vliegtuig zijn ook niet logisch").
// Gevlogen route: M15 (Laag over het graan: strook bij Midwolda, vijf poorten, terug landen). Per poort: coordinaat, hoogte (boven de grond), straal, band.
//  (a) de plek ligt bij de genoemde plek (strook bij Midwolda, kermis van Winschoten);
//  (b) de volgorde is vliegbaar: elke bocht haalbaar met de draaicirkel van het vliegtuig op reissnelheid (arcadeplane.js), geen zigzag;
//  (c) de hoogte: boven daken en molens langs de route, onder het plafond;
//  (d) de aankomstregel is ruim: >= 80 m horizontaal en een band van >= 40 m voor een luchtpoort;
//  (e) de gids toont het VOLGENDE punt met een hoogteverschil (airguide.js, altmarker.js);
//  (g) de bot vliegt het hele pad met het echte vliegmodel, met en zonder wind (en op de echte grondhoogte als de kaart er is).
// Zonder game/world met de provincie: de pure controles draaien, de kaartcontroles zijn een SKIP.
//   node scripts/world/plane_waypoints_audit.mjs
import fs from 'node:fs';
import '../node3d.mjs';
import assert from 'node:assert/strict';
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const A = await import('../../game/js/arcadeplane.js');
const PC = await import('../../game/js/planecontrol.js');
const L = await import('../../game/js/botlogic.js');
const { judgeGate } = await import('../../game/js/planestage.js');
const MN = await import('../../game/js/missions_nieuw.js');
const AM = await import('../../game/js/altmarker.js');
const AG = await import('../../game/js/airguide.js');
const { worldToWgs } = await import('../../game/js/rdnew.js');

const defs = MN.buildNieuwDefs({ map: { meta: { landmarks: [] } }, walk: (x, y) => ({ x, y, road: null }), drive: (x, y) => ({ x, y, road: null }) });
const m15 = defs.find((d) => d.label === 'Laag over het graan');
const stripSpec = m15.stages[0].strip;
const gates = m15.stages[1].gates;
const strip = PC.makeStrip(stripSpec);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const deg = (r) => Math.round((r * 180) / Math.PI);
const near = (p, lat, lon, km) => { const [a, o] = worldToWgs(p.x, p.y); return Math.hypot((a - lat) * 111.2, (o - lon) * 66.8) <= km; };
const CRUISE = 45; // m/s: de snelheid waarmee de bot en de speler de poorten vliegen
const TURN_R = CRUISE / A.PLANE.turnRate; // draaicirkel bij volle rolhoek (m)

// --- (a) plekken ---
ok(near(stripSpec, 53.199, 7.015, 1.2), 'de strook ligt bij Midwolda');
ok(gates.slice(1).every((g) => near(g, 53.1444, 7.0356, 0.9)), 'de poorten 2 tot en met 5 liggen bij de kermis van Winschoten');

// --- (b) volgorde en bochten ---
const path = [strip.point(strip.length * 0.45), ...gates, strip.point(strip.length * 0.45)];
const rows = [];
for (let i = 1; i < path.length - 1; i++) {
  const a = path[i - 1], b = path[i], c = path[i + 1];
  const h1 = Math.atan2(b.y - a.y, b.x - a.x), h2 = Math.atan2(c.y - b.y, c.x - b.x);
  const turn = Math.abs(wrap(h2 - h1));
  const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
  const tangent = TURN_R * Math.tan(Math.min(turn, 3.0) / 2); // zoveel meter voor de poort moet de bocht al beginnen
  rows.push({ i, turn: deg(turn), l1: Math.round(l1), l2: Math.round(l2), tangent: Math.round(tangent) });
  if (i < path.length - 2) ok(turn < (100 * Math.PI) / 180, `poort ${i}: geen scherpe bocht (${deg(turn)} graden)`);
  ok(tangent < Math.min(l1, l2) * 0.9 || turn < 0.3, `poort ${i}: de draaicirkel (${Math.round(TURN_R)} m) past: bocht van ${deg(turn)} graden heeft ${Math.round(tangent)} m nodig, de benen zijn ${Math.round(l1)} en ${Math.round(l2)} m`);
}
for (let i = 2; i < gates.length; i++) {
  const a = gates[i - 2], b = gates[i - 1], c = gates[i];
  const d1 = Math.atan2(b.y - a.y, b.x - a.x), d2 = Math.atan2(c.y - b.y, c.x - b.x);
  ok(Math.abs(wrap(d2 - d1)) < (60 * Math.PI) / 180, `poorten ${i - 1} tot ${i + 1}: geen zigzag`);
}

// --- (c) hoogte en (d) straal ---
gates.forEach((g, k) => {
  ok(g.lo < g.hi && g.hi <= A.PLANE.ceiling, `poort ${k + 1}: een echte hoogteband`);
  ok(g.r >= 80, `poort ${k + 1}: de aankomstring is ruim genoeg voor een vliegtuig (${g.r} m, minimaal 80 m)`);
  ok(g.hi - g.lo >= 40, `poort ${k + 1}: de hoogteband is minstens 40 m (${g.lo}..${g.hi})`);
  ok(g.label && g.label.length > 3, `poort ${k + 1}: een label in de speltekst`);
  const t = AM.gateAltTarget(g);
  const lo = AM.altReadout(g.lo - 30, t, 400);
  ok(lo.arrow === 'omhoog' && /hoger/.test(lo.deltaText), `poort ${k + 1}: de gids zegt hoger als je te laag zit`);
});
ok(gates[gates.length - 1].hi >= 100, 'de laatste poort laat je opklimmen voor de bocht terug');

// --- (e) de gids toont het volgende punt met afstand, peiling en hoogteverschil ---
{
  const me = { x: gates[0].x - 600, y: gates[0].y, z: 20, angle: 0, speed: CRUISE };
  const g = AG.airGuide(me, { x: gates[0].x, y: gates[0].y, name: gates[0].label }, { alt: (gates[0].lo + gates[0].hi) / 2 });
  ok(g.dist > 500 && /Rechtdoor|Draai/.test(g.title), 'de gids geeft afstand en richting naar het volgende punt');
  const rd = AM.altReadout(me.z, AM.gateAltTarget(gates[0]), g.dist);
  ok(rd && /km|m/.test(rd.distText), 'de afstand in 3D staat erbij');
}

// --- (g) de bot vliegt het hele pad met het echte vliegmodel ---
function flight(groundAt, wind) {
  const start = strip.point(strip.length * 0.45);
  const p = A.makePlane(start.x, start.y, groundAt(start.x, start.y), strip.heading);
  const ctl = { thr: 0, flaps: 0, gear: true };
  const DT = 1 / 30;
  let t = 0, gi = 0, phase = null, landed = false, gemist = '', state = { closest: Infinity, agl: 0 };
  const hits = [];
  while (t < 700) {
    const agl = p.z - groundAt(p.x, p.y);
    const g = gates[gi];
    const o = g ? { agl, goal: { x: g.x, y: g.y }, alt: (g.lo + g.hi) / 2, mode: 'fly' } : { agl, goal: start, alt: 30, mode: 'land', strip: stripSpec, phase };
    if (wind) o.wind = wind;
    const keys = L.planeKeys(p, o);
    if (!g) phase = keys.phase;
    A.stepPlane(p, { ...PC.planeInput((k) => keys.has(k), ctl, DT), ...(wind ? { wind } : {}) }, DT, groundAt, (x, y) => strip.contains(x, y));
    t += DT;
    if (p.crashed) break;
    if (g) {
      const gagl = p.z - groundAt(g.x, g.y);
      const r = judgeGate(g, state, Math.hypot(p.x - g.x, p.y - g.y), gagl);
      if (r === 'pass') { hits.push({ i: gi, t: Math.round(t), agl: Math.round(gagl) }); gi++; state = { closest: Infinity, agl: 0 }; } else if (r) { gemist = `poort ${gi + 1} ${r}`; break; }
    } else if (p.onGround && p.speed < 2 && strip.contains(p.x, p.y)) { landed = true; break; }
  }
  return { p, gi, landed, gemist, t, hits };
}
const flat = () => 0;
for (const [naam, wind] of [['windstil', null], ['wind oost 7 m/s', { x: 7, y: 0 }]]) {
  const f = flight(flat, wind);
  ok(!f.gemist && f.gi === gates.length, `bot (${naam}): alle ${gates.length} poorten gehaald ${f.gemist}`);
  ok(f.landed && !f.p.crashed, `bot (${naam}): geland op de strook na ${Math.round(f.t)} s`);
}

const table = () => {
  console.log(' poort  x         y         agl-band   straal  label');
  gates.forEach((g, k) => console.log(` ${k + 1}   ${String(Math.round(g.x)).padStart(8)} ${String(Math.round(g.y)).padStart(8)}   ${g.lo}..${g.hi}   ${g.r}   ${g.label}`));
  for (const r of rows) console.log(` bocht ${r.i}: ${r.turn} graden, benen ${r.l1}/${r.l2} m, nodig ${r.tangent} m`);
};

// --- de kaartcontroles ---
const root = new URL('../../game/world/', import.meta.url);
if (!fs.existsSync(new URL('index-provincie.json', root))) {
  table();
  console.log(`plane_waypoints_audit: ${n} pure controles gehaald, kaartcontroles SKIP (geen game/world met de provincie)`);
  process.exit(0);
}
const S = await import('../../game/js/tilestore.js');
const TW = await import('../../game/js/tileworld.js');
const PW = await import('../../game/js/provinceworld.js');
const G = await import('../../game/js/gdt.js');
const AP = await import('../../game/js/airprofile.js');
const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
const line = (a, b, step = 60) => { const Ln = Math.hypot(b.x - a.x, b.y - a.y), out = []; for (let s = 0; s <= Ln; s += step) out.push({ x: a.x + (b.x - a.x) * s / Ln, y: a.y + (b.y - a.y) * s / Ln, s }); return out; };
const allPts = [];
for (let i = 1; i < path.length; i++) allPts.push(...line(path[i - 1], path[i], 120));
const keys = new Set();
for (const p of allPts) for (const dx of [-120, 0, 120]) for (const dy of [-120, 0, 120]) { const k = G.tileKey(...G.tileIndexOf(p.x + dx, p.y + dy)); if (T.index.tiles[k]) keys.add(k); }
await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
map.tileQueue.run(1e9);
const gz = (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) : 0);
let viol = 0, warn = 0;
// hoogte langs de route: na elke poort klimt of daalt de piloot met 10 procent naar de hoogte van de volgende poort (de bot klimt 6 m/s)
const mids = [0, ...gates.map((g) => Math.max(g.lo + 3, (g.lo + g.hi) / 2)), 60];
const GRAD = 0.1;
for (let i = 1; i < path.length; i++) {
  const a = path[i - 1], b = path[i];
  const Lb = Math.hypot(b.x - a.x, b.y - a.y);
  const z0 = mids[i - 1], z1 = mids[i];
  for (const q of line(a, b, 40)) {
    const agl = z1 > z0 ? Math.min(z1, z0 + q.s * GRAD) : Math.max(z1, z0 - q.s * GRAD);
    const top = AP.topAt(map, q.x, q.y, 25);
    const lastLeg = i === path.length - 1, firstLeg = i === 1;
    if (top.ready && top.top > 0 && !lastLeg && agl < top.top + 8) {
      const msg = `  ! been ${i}: op ${Math.round(q.s)} m vlieg je ${Math.round(agl)} m boven de grond; er staat ${Math.round(top.top)} m (${Math.round(q.x)}, ${Math.round(q.y)})`;
      if (Math.hypot(q.x - gates[0].x, q.y - gates[0].y) < 60) { /* de paal met het spandoek staat hier */ } else if (firstLeg) { warn++; if (warn < 4) console.log(msg + ' (opstijgbaan: waarschuwing)'); } else { viol++; console.log(msg); }
    }
  }
}
for (const [k, g] of gates.entries()) {
  const top = AP.topAt(map, g.x, g.y, 25);
  if (top.ready && k > 0) ok((g.lo + g.hi) / 2 > top.top + 10, `poort ${k + 1}: het midden (${(g.lo + g.hi) / 2} m) hangt boven het hoogste dak in het hart van de ring (${Math.round(top.top)} m)`);
}
ok(viol === 0, `de route vliegt boven daken en molens (${viol} overtredingen)`);
const fm = flight(gz, null);
ok(!fm.gemist && fm.gi === gates.length && fm.landed && !fm.p.crashed, `bot op de echte kaart (met de grondhoogte): ${fm.gemist || 'alle poorten gehaald en geland'} na ${Math.round(fm.t)} s`);
table();
console.log(`plane_waypoints_audit: ${n} controles gehaald`);
