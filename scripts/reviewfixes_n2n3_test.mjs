// Codereview 21-11 N2 en N3 (#1068): stationFit stopt met tellen zodra een kandidaat niet meer kan winnen, en
// retrimTree (tilegreenery.js) vraagt alleen "in het water?" (inWaterAt) in plaats van de afstand tot elke oever.
// Beide moeten precies hetzelfde antwoord geven als eerst, met minder werk.   node scripts/reviewfixes_n2n3_test.mjs
// Met een gebouwde wereld (GAME_WORLD, game/world of desktop/build/game/world) ook over echte bomen en echt water.
import { stationFit, inWaterAt, waterDistance, nearRailAt, onGroundRoad, inBuildingAt } from '../game/js/propfilter.js';
import { closestPointOnSegment } from '../game/js/util.js';
import { worldDir } from './lib/worldlocator.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// een vaste toevalsreeks, zodat een fout te herhalen is
let seed = 1468;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const bounds = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
const box = (x, y, w, h, extra = {}) => { const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]; return { pts, bounds: bounds(pts), ...extra }; };
const line = (pts, extra = {}) => ({ pts, bounds: bounds(pts), ...extra });
let probes = 0;
const zoek = (rows) => (x, y, r) => { probes++; return rows.filter((o) => x >= o.bounds[0] - r && x <= o.bounds[2] + r && y >= o.bounds[1] - r && y <= o.bounds[3] + r); };

// een drukke stationsbuurt: een spoor met een knik, wegen, huizen en water op willekeurige plekken
function buurt() {
  const rails = [line([[-150, rnd() * 10], [0, rnd() * 20 - 10], [150, rnd() * 40 - 20]])];
  if (rnd() < 0.5) rails.push(line([[-150, 6 + rnd() * 4], [150, 6 + rnd() * 30]]));
  const roads = [], buildings = [], water = [], flat = [];
  for (let i = 0, k = Math.floor(rnd() * 8); i < k; i++) roads.push(line([[-150, rnd() * 160 - 80], [150, rnd() * 160 - 80]], { width: 4 + rnd() * 6, cat: 'normal' }));
  for (let i = 0, k = Math.floor(rnd() * 60); i < k; i++) buildings.push(box(rnd() * 240 - 120, rnd() * 160 - 80, 6 + rnd() * 20, 6 + rnd() * 14, { type: 'house' }));
  for (let i = 0, k = Math.floor(rnd() * 4); i < k; i++) water.push(box(rnd() * 240 - 120, rnd() * 160 - 80, 10 + rnd() * 60, 5 + rnd() * 30));
  for (let i = 0, k = Math.floor(rnd() * 3); i < k; i++) flat.push(box(rnd() * 240 - 120, rnd() * 160 - 80, 10 + rnd() * 40, 5 + rnd() * 20));
  return { roadsNear: zoek(roads), buildingsNear: zoek(buildings), waterNear: zoek(water), flatWaterNear: zoek(flat), railNear: zoek(rails) };
}

// de oude stationFit (voor de wijziging), letterlijk: elke kandidaat telt al zijn steekpunten
function stationFitOud(map, item, len = 32, wid = 12) {
  if (!map || !map.railNear) return null;
  if (map.buildingsNear) for (const b of map.buildingsNear(item.x, item.y, 60)) if (b.type === 'train_station') return 'tile';
  let best = null;
  for (const r of map.railNear(item.x, item.y, 40)) {
    const P = r.pts;
    if (!P || P.length < 2) continue;
    for (let i = 0; i + 1 < P.length; i++) {
      const cp = closestPointOnSegment(item.x, item.y, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]);
      const d = Math.sqrt(cp.dist2);
      if (!best || d < best.d) best = { d, x: cp.x, y: cp.y, tx: P[i + 1][0] - P[i][0], ty: P[i + 1][1] - P[i][1] };
    }
  }
  if (!best) return null;
  const L = Math.hypot(best.tx, best.ty) || 1, tx = best.tx / L, ty = best.ty / L, nx = -ty, ny = tx, a0 = Math.atan2(ty, tx);
  const off0 = wid / 2 + 6.5;
  let pick = null;
  for (const shift of [0, -12, 12, -24, 24, -36, 36, -48, 48, -64, 64]) for (const extra of [0, 4, 8, 14]) for (const s of [-1, 1]) {
    const off = off0 + extra;
    const cx = best.x + tx * shift + s * nx * off, cy = best.y + ty * shift + s * ny * off, a = s < 0 ? a0 : a0 + Math.PI;
    const c = Math.cos(a), sn = Math.sin(a);
    let hits = 0;
    for (let u = -len / 2; u <= len / 2; u += 4) for (let v = -wid / 2; v <= wid / 2; v += 3) {
      const x = cx + u * c - v * sn, y = cy + u * sn + v * c;
      if (nearRailAt(map, x, y, 2.4) || onGroundRoad(map, x, y, 0.3) || inBuildingAt(map, x, y, 0.2) || waterDistance(map, x, y, 1) === 0) hits++;
    }
    const cost = hits * 10 + Math.abs(shift) * 0.05 + extra * 0.1;
    if (!pick || cost < pick.cost) pick = { cost, x: cx, y: cy, angle: a };
  }
  return pick && { x: pick.x, y: pick.y, len, wid, angle: pick.angle };
}

// --- N2: 300 buurten, elk een station op een willekeurig punt bij het spoor
let same = 0, oudProbes = 0, nieuwProbes = 0, oudMs = 0, nieuwMs = 0;
for (let k = 0; k < 300; k++) {
  const map = buurt();
  const item = { x: rnd() * 120 - 60, y: rnd() * 30 - 10 };
  probes = 0; let t0 = performance.now();
  const a = stationFitOud(map, item);
  oudMs += performance.now() - t0; oudProbes += probes;
  probes = 0; t0 = performance.now();
  const b = stationFit(map, item);
  nieuwMs += performance.now() - t0; nieuwProbes += probes;
  if (JSON.stringify(a) === JSON.stringify(b)) same++;
  else if (fails < 5) ok(false, `stationFit gelijk aan de oude (buurt ${k})`, `${JSON.stringify(a)} tegen ${JSON.stringify(b)}`);
}
ok(same === 300, 'stationFit: 300 van 300 buurten dezelfde plek en hoek als eerst', same);
ok(nieuwProbes < oudProbes * 0.6, 'stationFit: minstens 40 % minder rastervragen', `${oudProbes} -> ${nieuwProbes}`);
console.log(`stationFit: ${oudProbes} -> ${nieuwProbes} rastervragen (${Math.round((1 - nieuwProbes / oudProbes) * 100)} % minder), ${(oudMs / 300).toFixed(2)} -> ${(nieuwMs / 300).toFixed(2)} ms per station`);
ok(stationFit({ railNear: () => [] }, { x: 0, y: 0 }) === null, 'stationFit: geen spoor geeft null');

// --- N3: inWaterAt is hetzelfde als waterDistance(...) === 0
let wSame = 0, wTotal = 0;
for (let k = 0; k < 40; k++) {
  const map = buurt();
  for (let i = 0; i < 400; i++) {
    const x = rnd() * 260 - 130, y = rnd() * 180 - 90;
    for (const reach of [0.5, 1]) { wTotal++; if (inWaterAt(map, x, y, reach) === (waterDistance(map, x, y, reach) === 0)) wSame++; }
  }
}
ok(wSame === wTotal, 'inWaterAt: gelijk aan waterDistance === 0 op willekeurige punten', `${wSame}/${wTotal}`);
ok(inWaterAt(null, 0, 0) === false && inWaterAt({}, 0, 0) === false, 'inWaterAt: zonder kaart of water onwaar');
const rand = { waterNear: () => [box(0, 0, 10, 10)], flatWaterNear: () => [] };
ok(inWaterAt(rand, 10, 5) === (waterDistance(rand, 10, 5, 0.5) === 0), 'inWaterAt: op de oever hetzelfde als eerst');

// --- met de gebouwde wereld: echte bomen tegen echt water (wat retrimTree per gestreamde tegel vraagt)
const dir = worldDir();
const { heeftTegels, leesTegelRijen, greeneryMap } = await import('./lib/tegelrijen.mjs');
if (heeftTegels(dir)) {
  const rows = await leesTegelRijen(dir);
  const map = await greeneryMap(rows);
  const trees = rows.trees.filter((_, i) => i % 5 === 0);
  let diff = 0, wet = 0;
  let t0 = performance.now();
  for (const t of trees) if (waterDistance(map, t.x, t.y, 0.5) === 0) wet++;
  const oud = performance.now() - t0;
  t0 = performance.now();
  for (const t of trees) if (inWaterAt(map, t.x, t.y, 0.5)) wet--;
  const nieuw = performance.now() - t0;
  for (const t of trees.slice(0, 50000)) if (inWaterAt(map, t.x, t.y, 0.5) !== (waterDistance(map, t.x, t.y, 0.5) === 0)) diff++;
  ok(wet === 0 && diff === 0, 'echte wereld: dezelfde bomen in het water', `${wet} ${diff}`);
  console.log(`echte wereld: ${trees.length} bomen, water ${oud.toFixed(0)} -> ${nieuw.toFixed(0)} ms (${(oud * 1000 / trees.length).toFixed(2)} -> ${(nieuw * 1000 / trees.length).toFixed(2)} us per boom)`);
} else console.log('reviewfixes_n2n3: geen gebouwde wereld, alleen de nagebootste buurten');

console.log(`reviewfixes_n2n3: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
