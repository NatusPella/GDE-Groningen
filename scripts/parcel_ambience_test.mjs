// Landelijkheid op percelen (weiland-leven, #1438): gedrag, geen bronregex. Pure ontwerpfuncties op een synthetisch perceel en op de echte wereld
// (als game/world er is), en de tekenlaag met een nepscene: begrensd aantal, niets op gekochte percelen, krimp bij aankoop, geen opslag.
import fs from 'node:fs';
import path from 'node:path';
import './node3d.mjs';
import { worldDir } from './lib/worldlocator.mjs';

const A = await import('../game/js/parcelambience.js');
const PI = await import('../game/js/parcelindex.js');
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };

// ---- een synthetisch perceel: 400 x 160 m, gedraaid
const rect = (cx, cy, w, h, a) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
const poly = rect(1000, 2000, 400, 160, 0.3);
const P = { id: 'ptest00000001', kind: 'a', ha: 6.4, x: 1000, y: 2000 };
const d1 = A.designParcel(P, poly), d2 = A.designParcel(P, poly);
ok(d1 && d1.plots.length > 0, 'een perceel van 6,4 ha krijgt kavels');
ok(JSON.stringify(d1) === JSON.stringify(d2), 'ontwerp is deterministisch');
ok(A.designParcel({ ...P, ha: 1.2 }, poly) === null, 'onder 2 ha geen ontwerp');
ok(A.designParcel(P, null) === null, 'zonder omtrek geen ontwerp');
ok(d1.plots.length <= A.MAX_PLOTS, 'hoogstens MAX_PLOTS kavels');
for (const q of d1.plots) {
  const cs = Math.cos(d1.a), sn = Math.sin(d1.a);
  for (const [u, v] of [[q.u0, q.v0], [q.u1, q.v0], [q.u0, q.v1], [q.u1, q.v1]]) ok(A.insideInset(u * cs - v * sn, u * sn + v * cs, poly, 2), 'hoek van kavel ligt binnen het perceel');
}
ok(d1.plots.some((q) => q.role === 'crop'), 'een akker heeft een gewaskavel');
const W = A.designParcel({ ...P, id: 'pweide0000001', kind: 'w' }, poly);
ok(W.plots.some((q) => q.role === 'graze') && W.herds.length >= 1 && W.herds.every((h) => h.n >= 2 && h.n <= A.MAX_HERD), 'een weide heeft een graasplek met een begrensde kudde');
ok(A.balePositions(W.plots.find((q) => q.role === 'hay') || W.plots[0], W.a).length <= 10, 'hoogstens 10 balen per kavel');

// ---- de gewasfase is een pure functie van (kavel, speltijd): monotoon binnen een cyclus, rotatie tussen cycli
const crop = d1.plots.find((q) => q.role === 'crop');
const N = crop.cycle, startH = (((-crop.off) % N) + N) % N * 24;   // begin van een cyclus (dag 0 van de cyclus)
let lastStage = -1, cropName = null;
const sawStages = new Set(), sawWork = new Set();
for (let h = 0; h < N * 24; h += 0.5) {
  const tH = startH + h, st = A.plotState(crop, tH);
  ok(Number.isFinite(st.todo.ground) && Number.isFinite(st.done.ground), 'grondkleur is een getal');
  if (st.work) sawWork.add(st.work);
  const pl = st.todo.plant;
  if (pl) {
    ok(pl.stadium >= lastStage, `stadium daalt niet (${lastStage} -> ${pl.stadium} op uur ${h})`);
    lastStage = Math.max(lastStage, pl.stadium); cropName = cropName || pl.crop;
    ok(pl.crop === cropName, 'gewas wisselt niet binnen een cyclus');
    sawStages.add(pl.stadium);
  }
}
ok([0, 1, 2, 3].every((s) => sawStages.has(s)), 'alle vier de groeistadia komen voorbij in een cyclus');
ok(sawWork.has('ploegen') && sawWork.has('zaaien') && sawWork.has('oogsten'), 'ploegen, zaaien en oogsten komen voorbij');
const c0 = A.plotState(crop, startH + 4 * 24).todo.plant, c1 = A.plotState(crop, startH + (N + 4) * 24).todo.plant;
ok(c0 && c1 && c0.crop !== c1.crop, 'gewasrotatie: de volgende cyclus een ander gewas');
ok(JSON.stringify(A.plotState(crop, 123.4)) === JSON.stringify(A.plotState(crop, 123.4)), 'zelfde speltijd geeft dezelfde staat (host en gast)');
ok(A.worldHours(1, 0) === 0 && A.worldHours(3, 6) === 54, 'speltijd uit kalenderdag en klok');
const hay = W.plots.find((q) => q.role === 'hay');
if (hay) { const s0 = (((-hay.off) % hay.cycle) + hay.cycle) % hay.cycle * 24; ok(!A.plotState(hay, s0 + 1).todo.bales && A.plotState(hay, s0 + 3 * 24 + 6).todo.bales, 'balen liggen na het persen'); }

// ---- de boer: begrensd, overdag, nooit op gekochte percelen, stil bij een drukke speler
const designs = new Map([[d1.id, d1], [W.id, W]]);
const player = { x: 1000, y: 2000 };
let anyWork = 0;
for (let day = 1; day <= 40; day++) for (const hr of [3, 7, 9, 12, 15, 18, 20, 23]) {
  const tH = A.worldHours(day, hr), f = A.activeFarmers(designs, player, tH);
  ok(f.length <= A.MAX_FARMERS, 'hoogstens drie boeren');
  if (hr < 7.5 || hr > 18.5) ok(f.length === 0, 'geen boer in de nacht');
  anyWork += f.length;
  ok(A.activeFarmers(designs, player, tH, { busy: true }).length === 0, 'geen boer in een missie of cutscene');
  ok(A.activeFarmers(designs, player, tH, { isOwned: () => true }).length === 0, 'geen boer op een gekocht perceel');
  ok(JSON.stringify(f) === JSON.stringify(A.activeFarmers(new Map([...designs].reverse()), player, tH)), 'boeren zijn onafhankelijk van de volgorde');
  for (const w of f) { const q = [...designs.values()].flatMap((d) => d.plots).find((p) => p.key === w.key); ok(Math.hypot(w.x - q.cx, w.y - q.cy) <= Math.hypot(q.len, q.wid) / 2 + 1, 'boer werkt op zijn kavel'); }
}
ok(anyWork > 0, 'over veertig dagen werkt er wel eens iemand');
ok(A.activeFarmers(designs, { x: 90000, y: 90000 }, A.worldHours(5, 12)).length === 0, 'te ver weg: geen boer');
ok(!A.decorVisible('x', { isOwned: () => true }) && A.decorVisible('x', {}) && !A.decorVisible('x', { negotiating: () => true }), 'decor weg bij bezit en bij onderhandelen');

// ---- de tekenlaag met een nepscene
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
let drawn = null;
try {
  const T = await import('../game/js/parcelambience3d.js');
  const wp = rect(1700, 2000, 400, 160, 0.3);
  const ixFile = { v: 1, kinds: ['w', 'a', 'b'], access: ['weg', 'pad', 'wegNabij', 'padNabij', 'geen'], places: [], rows: [[P.id, 1000, 2000, 640, 1, 0, 1000, 2000], [W.id, 1700, 2000, 640, 0, 0, 1700, 2000]] };
  const parcels = PI.createParcelIndex(ixFile);
  const shapes = { [P.id]: poly, [W.id]: wp };
  const fake = { parcels: { inRect: (x0, y0, x1, y1) => parcels.inRect(x0, y0, x1, y1), shapeOf: (id) => shapes[id], hasShapes: () => true } };
  const owned = new Set(), added = [], removed = [];
  const scene = new THREE.Scene();
  const warmed = [];
  const amb = T.createAmbience({ scene, warm: (o) => warmed.push(o), getIndex: () => fake, isOwned: (id) => owned.has(id), groundAt: () => 0, blocked: () => false, busy: () => false, reduced: () => true,
    makeAnimal: (kind, v, x, y) => ({ kind, x, y }), addAnimals: (l) => { added.push(...l); return true; }, removeAnimals: (l) => { removed.push(...l); } });
  const view = { x: 1350, y: 2000, day: 5, clock: 12 };
  for (let i = 0; i < 4; i++) amb.update(3, view);
  const s1 = amb.stats();
  // F4g (#1460): de laag ontstaat na de opwarm bij de start: de groep en elke latere plantmesh gaan meteen naar de opwarm
  ok(warmed[0] === amb.group, 'de laag gaat bij het maken naar de opwarm (env.warm)');
  const late = amb.group.children.filter((o) => o.isInstancedMesh).slice(4);
  ok(late.every((m) => warmed.includes(m)), 'elke plantmesh die later bijkomt gaat ook naar de opwarm');
  drawn = s1;
  ok(s1.quads > 0 && s1.quads <= T.QUAD_CAP, 'kavels als stroken, begrensd');
  ok(s1.plants <= T.PLANT_CAP, 'planten begrensd');
  ok(s1.farmers <= A.MAX_FARMERS && s1.tractors <= 4 + A.MAX_FARMERS, 'machines begrensd');
  ok(added.length > 0 && added.length <= 2 * A.MAX_HERD * 2, 'vee begrensd en gezet');
  owned.add(P.id); owned.add(W.id);
  amb.update(2.6, view);   // de eerstvolgende tik ziet de aankoop
  const mid = amb.stats();
  ok(mid.fades > 0, 'bij aankoop krimpt het decor eerst (geen pop)');
  for (let i = 0; i < 6; i++) amb.update(1, view);
  const s2 = amb.stats();
  ok(s2.quads === 0 && s2.plants === 0 && s2.bales === 0 && s2.shrubs === 0 && s2.tractors === 0 && s2.herds === 0, `na aankoop niets meer van dat perceel (${JSON.stringify(s2)})`);
  ok(removed.length === added.length, 'het vee gaat weer weg');
  amb.dispose();
} catch (e) { fail++; console.log('FAIL tekenlaag in node: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }

// ---- de echte wereld
const out = worldDir();
if (out && fs.existsSync(path.join(out, 'bezit-percelen.json')) && fs.existsSync(path.join(out, 'bezit-vormen.json'))) {
  const ix = PI.createParcelIndex(JSON.parse(fs.readFileSync(path.join(out, 'bezit-percelen.json'), 'utf8')));
  ix.attachShapes(JSON.parse(fs.readFileSync(path.join(out, 'bezit-vormen.json'), 'utf8')));
  let big = 0, designed = 0, plotsMax = 0, herdMax = 0, noShape = 0, onlyRough = 0;
  for (const p of ix.all()) {
    if (p.ha < A.MIN_HA || p.kind === 'b') continue;
    big++;
    const pl = ix.shapeOf(p.id);
    if (!pl) { noShape++; continue; }
    const d = A.designParcel(p, pl);
    if (!A.designNotEmpty(d)) continue;
    designed++;
    plotsMax = Math.max(plotsMax, d.plots.length);
    herdMax = Math.max(herdMax, d.herds.reduce((s, h) => s + h.n, 0));
    if (!d.plots.some((q) => q.role !== 'rough')) onlyRough++;
    if (designed % 97 === 0) { const cs = Math.cos(d.a), sn = Math.sin(d.a); for (const q of d.plots) for (const [u, v] of [[q.u0, q.v0], [q.u1, q.v1]]) ok(A.insideInset(u * cs - v * sn, u * sn + v * cs, pl, 1.5), `kavel ${q.key} ligt in zijn perceel`); }
  }
  ok(big > 5000, 'de wereld heeft duizenden percelen boven 2 ha');
  ok(designed / Math.max(1, big - noShape) >= 0.995, `minstens 99,5% van de percelen boven 2 ha krijgt een niet-leeg ontwerp (${designed} van ${big - noShape})`);
  ok(plotsMax <= A.MAX_PLOTS && herdMax <= 2 * A.MAX_HERD, 'aantallen per perceel begrensd');
  ok(onlyRough === 0, 'elk ontwerp heeft meer dan alleen ruw gras');
  console.log(`wereld: ${designed} van ${big} percelen > 2 ha met ontwerp, hoogstens ${plotsMax} kavels en ${herdMax} dieren per perceel`);
} else console.log('SKIP wereldcontrole: geen game/world met Bezit-index');
if (drawn) console.log(`tekenlaag: ${JSON.stringify(drawn)}`);
console.log(fail ? `${fail} van ${n} mislukt` : `OK ${n} controles`);
process.exit(fail ? 1 : 0);
