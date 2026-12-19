// Onderdoor rijden zonder GPU (#1460, playtest 19-12: "na het onderdoor rijden onder een autobrug stond het scherm een paar seconden stil").
// Lijst alle onderdoorgangen van de gebouwde wereld (een dek of brug boven een weg, een vlakke brug met een straat eronder, een tunnel)
// en laat bij elk een auto langs de as van de onderweg rijden, 60 stappen per seconde, door de echte kernmodules: het hoogtemodel
// (surfaceAt per wiel, de camera met grond en plafond), de botsingen (gebouwen, keerwanden, leuningen), de wegvragen, het tegelstromen
// (de planning en het tegelbudget, geen GPU), het verkeer, de route naar een doel voorbij de onderdoorgang, de minimapvraag en de
// geluidsvragen (brug of tunnel onder de wielen). Per stap: de CPU-tijd per module, het totaal, de allocaties en de GC-pauzes.
// Uitkomst: per onderdoorgang p50/p95/max per beeld-equivalent en de duurste module, en een ranglijst van de duurste onderdoorgangen.
//   GAME_WORLD=<map met index-provincie.json> node scripts/perf/onderdoor_hitch.mjs [--max=N] [--only=naam] [--json=uit.json] [--speed=14] [--top=15]
// Zonder wereld: SKIP. De zuivere delen (lijst samenvoegen, pad langs de as, percentielen, ranglijst) dekt scripts/onderdoor_hitch_test.mjs.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const DT = 1 / 60;
export const LEAD_M = 120;      // zoveel meter voor en na de onderdoorgang rijdt de auto
export const MERGE_M = 60;      // kruisingen van dezelfde boven- en onderweg binnen zoveel meter zijn één onderdoorgang
export const BUDGET_P95_MS = 4; // tijdsbudget per beeld-equivalent (p95) voor de duurste onderdoorgangen (onderdoor_hitch_test)

const nameOf = (r) => (r && (r.name || r.ref || r.type)) || '?';

// Pure: kruisingen (auditRaisedCrossings, auditFlatBridges) en tunnelstukken samenvoegen tot onderdoorgangen.
// rows: [{ kind: 'viaduct'|'vlak'|'tunnel', upper, lower, x, y }] -> [{ id, kind, name, upper, lower, x, y }]
export function mergeUnderpasses(rows, mergeM = MERGE_M) {
  const out = [];
  for (const r of rows) {
    const same = out.find((o) => o.kind === r.kind && o.upper === r.upper && o.lower === r.lower && Math.hypot(o.x - r.x, o.y - r.y) < mergeM);
    if (same) continue;
    out.push({ ...r, name: r.kind === 'tunnel' ? `tunnel ${nameOf(r.lower)}` : `${nameOf(r.upper)} over ${nameOf(r.lower)}` });
  }
  out.forEach((o, i) => { o.id = `${o.kind}-${i}-${Math.round(o.x)},${Math.round(o.y)}`; });
  return out;
}

// Pure: het pad van de auto langs de as van de onderweg (een polyline), van lead m voor tot lead m na het punt (x, y) dat het dichtst
// bij de onderdoorgang ligt, in stappen van step m. Geeft [{ x, y, a }] (a: rijrichting) of [] bij een weg zonder lengte.
export function pathAlong(pts, x, y, lead = LEAD_M, step = 14 * DT) {
  if (!pts || pts.length < 2) return [];
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  if (!(L > 0)) return [];
  let best = Infinity, s0 = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], ay = pts[i][1], dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay, l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    const d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
    if (d < best) { best = d; s0 = cum[i] + t * (cum[i + 1] - cum[i]); }
  }
  const a = Math.max(0, s0 - lead), b = Math.min(L, s0 + lead);
  const out = [];
  let k = 0;
  for (let s = a; s <= b + 1e-9; s += step) {
    while (k < pts.length - 2 && cum[k + 1] < s) k++;
    const seg = cum[k + 1] - cum[k] || 1, t = Math.max(0, Math.min(1, (s - cum[k]) / seg));
    const ax = pts[k][0], ay = pts[k][1], bx = pts[k + 1][0], by = pts[k + 1][1];
    out.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t, a: Math.atan2(by - ay, bx - ax) });
  }
  return out;
}

// Pure: percentiel van een lijst getallen (q in [0, 1]).
export function pct(list, q) {
  if (!list.length) return 0;
  const s = Float64Array.from(list).sort();
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}

// Pure: samenvatting van één rit: ms per stap (totaal, en core: de modules van de onderdoorgang zelf) en per module
// -> { p50, p95, max, coreP95, coreMax, worstModule, modules: { naam: { max, sum } } }
export function summarizeRun(steps, modules) {
  const tot = steps.map((s) => s.ms);
  const mods = {};
  for (const [name, list] of Object.entries(modules)) {
    let max = 0, sum = 0;
    for (const v of list) { if (v > max) max = v; sum += v; }
    mods[name] = { max: +max.toFixed(2), sum: +sum.toFixed(1) };
  }
  const worst = Object.entries(mods).sort((a, b) => b[1].max - a[1].max)[0];
  const core = steps.filter((s) => Number.isFinite(s.core)).map((s) => s.core);
  return { coreP95: +pct(core, 0.95).toFixed(2), coreMax: +Math.max(0, ...core).toFixed(2), steps: steps.length, p50: +pct(tot, 0.5).toFixed(2), p95: +pct(tot, 0.95).toFixed(2), max: +Math.max(0, ...tot).toFixed(2), worstModule: worst ? worst[0] : null, worstModuleMs: worst ? worst[1].max : 0, modules: mods };
}

// Pure: ranglijst, duurste eerst (max per beeld, dan p95).
export const rankRuns = (runs) => runs.slice().sort((a, b) => b.max - a.max || b.p95 - a.p95);

// ------------------------------------------------------------------------------------------------ meting op de echte wereld

// Is er een gebouwde wereld (game/world, GAME_WORLD of GDE_PREBUILT_WORLD)?
export async function heeftWereld() {
  const { worldDir } = await import('../lib/worldlocator.mjs');
  return fs.existsSync(path.join(worldDir(), 'index-provincie.json'));
}

// De meting. o: { max, only (deel van de naam), at ([[x, y], ...]: alleen de onderdoorgang het dichtst bij elk punt), speed (m/s),
// traffic (false: zonder verkeer), trace, profileSlow (ms), log (functie of null) }. Geeft { ranked, perModule, count } of null zonder wereld.
// Per stap telt 'core' de modules van de onderdoorgang zelf (alles behalve het verkeer en het tegelstromen, die hun eigen budget hebben).
export async function measureUnderpasses(o = {}) {
  const TRACE = !!o.trace;
  const MAX = o.max ?? 1e9, ONLY = o.only || '', SPEED = o.speed || 14, TRAFFIC = o.traffic !== false;
  const log = o.log === null ? () => {} : o.log || console.log;
  await import('../node3d.mjs');
  if (!(await heeftWereld())) return null;
  let seed = 12345;
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const { loadGameWorld } = await import('../worldload.mjs');
  const t0 = performance.now();
  const T = await loadGameWorld();
  const map = T.world;
  log(`wereld geladen in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  const A = await import('../world/underpass_audit.mjs');
  const { gridItems } = await import('../../game/js/spatialgrid.js');
  const roads = [...gridItems(map.roadGrid)];
  const rows = [];
  for (const r of A.auditRaisedCrossings(map)) rows.push({ kind: 'viaduct', upper: r.upper, lower: r.lower, x: r.x, y: r.y });
  for (const f of await A.auditFlatBridges(map, { roadsOf: roads })) rows.push({ kind: 'vlak', upper: f.bridge, lower: f.lower, x: f.x, y: f.y });
  for (const s of (map.elev && map.elev.segs) || []) if (s.covered && !s.rail) rows.push({ kind: 'tunnel', upper: null, lower: s.r, x: (s.ax + s.bx) / 2, y: (s.ay + s.by) / 2 });
  let list = mergeUnderpasses(rows, MERGE_M).filter((u) => u.kind !== 'tunnel' || true);
  // een tunnel is één onderdoorgang per weg
  const seenTunnel = new Set();
  list = list.filter((u) => { if (u.kind !== 'tunnel') return true; if (seenTunnel.has(u.lower)) return false; seenTunnel.add(u.lower); return true; });
  if (ONLY) list = list.filter((u) => u.name.toLowerCase().includes(ONLY.toLowerCase()));
  if (o.at) list = o.at.map(([x, y]) => list.slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]).filter(Boolean);
  list = list.slice(0, MAX);
  log(`onderdoorgangen: ${list.length} (${list.filter((u) => u.kind === 'viaduct').length} onder een dek, ${list.filter((u) => u.kind === 'vlak').length} onder een vlakke brug, ${list.filter((u) => u.kind === 'tunnel').length} tunnels)`);

  // de modules
  const E = await import('../../game/js/elevation.js');
  const V = await import('../../game/js/vehicle.js');
  const TL = await import('../../game/js/trafficlights.js');
  const BR = await import('../../game/js/bridgerails.js');
  const RT = await import('../../game/js/routing.js');
  const { aoWindow } = await import('../../game/js/bakedao.js');
  const { frameBudget } = await import('../../game/js/framebudget.js'); // het levende meetpunt van het spel: met een open beeld werken de wegengraaf en de routegraaf in stukken, zoals in het spel
  const world = {
    map, vehicles: [], pedestrians: [], bullets: [], particles: [], time: 0, wanted: 0, props: [], stats: {},
    player: { x: 0, y: 0, z: 0, gz: 0, inVehicle: null, radius: 0.35, health: 100 }, addMessage() {},
  };
  try { TL.initTrafficLights(world); } catch (e) { log('verkeerslichten: ' + e.message); }
  // GC-pauzes
  const gcs = [];
  const { PerformanceObserver } = await import('node:perf_hooks');
  const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) gcs.push([e.startTime, e.duration]); });
  obs.observe({ entryTypes: ['gc'] });

  const cars = roads.filter((r) => r.cat === 'major' || r.cat === 'normal' || r.cat === 'minor');
  const runs = [];
  const errors = new Map();
  const PROFILE_SLOW = +(o.profileSlow || 0);
  let prof = null;
  if (PROFILE_SLOW > 0) {
    const insp = await import('node:inspector/promises');
    prof = new insp.Session();
    prof.connect();
    await prof.post('Profiler.enable');
    await prof.post('Profiler.setSamplingInterval', { interval: 200 });
  }
  for (const u of list) {
    const P = pathAlong(u.lower.pts, u.x, u.y, LEAD_M, SPEED * DT);
    if (P.length < 10) continue;
    // de auto van de speler: een gewone auto op de onderweg
    let v = null;
    try { v = V.spawnVehicleOnRoad(map, cars.includes(u.lower) ? u.lower : cars[0], false, Math.random, false, false, { x: P[0].x, y: P[0].y }); } catch (e) { v = null; }
    if (!v) continue;
    v.driver = 'player';
    world.player.inVehicle = v;
    world.vehicles = world.vehicles.filter((q) => q.driver !== 'player');
    world.vehicles.push(v);
    // het doel: 600 m voorbij de onderdoorgang in de rijrichting (de route moet onder de brug door)
    const last = P[P.length - 1];
    try { RT.setUserWaypoint(last.x + Math.cos(last.a) * 480, last.y + Math.sin(last.a) * 480, 'doel'); } catch (e) { /* zonder route */ }
    // de tegels rond het begin binnen, het verkeer en de routegraaf op gang (telt niet mee)
    v.x = P[0].x; v.y = P[0].y; v.angle = P[0].a; v.z = 0; v.surf = null;
    world.player.x = v.x; world.player.y = v.y;
    for (let k = 0; k < 120; k++) { map.follow(v.x, v.y, { vx: 0, vy: 0 }, 8); if (k % 10 === 0) await new Promise((r) => setImmediate(r)); }
    for (let k = 0; k < 400; k++) { try { RT.updateRouting(DT, world); } catch (e) { break; } }
    // het verkeer en zijn wegengraaf eerst op gang: de eerste opbouw van de graaf is de start van het spel, geen onderdoorgang
    if (TRAFFIC) for (let k = 0; k < 30; k++) { try { if (k === 0) V.manageTrafficPopulation(world, { target: 30, spawnMin: 25, spawnMax: 160, despawnDist: 220 }); for (const q of world.vehicles) if (q !== v && !q.isBoat && !q.parked) V.updateTrafficAI(q, DT, map, world, Math.random); } catch (e) { break; } }
    const steps = [], mods = {};
    const time = (name, fn) => { const a = performance.now(); try { fn(); } catch (e) { if (!errors.has(name)) errors.set(name, e.message); } const ms = performance.now() - a; (mods[name] || (mods[name] = [])).push(ms); return ms; };
    let lastHeap = process.memoryUsage().heapUsed, allocMB = 0;
    const camSt = { z: 0, ribbon: null };
    for (let i = 0; i < P.length; i++) {
      if (prof) await prof.post('Profiler.start');
      const p = P[i], frameT = performance.now();
      frameBudget.openFrame();
      v.x = p.x; v.y = p.y; v.angle = p.a; v.speed = SPEED;
      world.player.x = v.x; world.player.y = v.y; world.time += DT;
      let ms = 0;
      ms += time('hoogte (surfaceAt, wielen)', () => V.settleVehicleHeight(v, map, DT));
      ms += time('botsing gebouwen', () => V.resolveVehicleBuildingCollision(v, map, DT));
      v.x = p.x; v.y = p.y;
      ms += time('keerwanden en leuningen', () => { E.resolveElevWalls(map.elev, v.x, v.y, v.z || 0, 1.2, map.terrainOn ? map.terrainFrame : null); BR.resolveRailings(v.x, v.y, 1.2, map); });
      ms += time('water onder de auto', () => V.checkVehicleWater(v, map, world));
      v.x = p.x; v.y = p.y;
      ms += time('camera (grond, plafond)', () => {
        const cx = v.x - Math.cos(v.angle) * 7, cy = v.y - Math.sin(v.angle) * 7;
        camSt.z = (v.z || 0) + 3;
        map.groundHeightAt(cx, cy, (v.z || 0) + 1.5);
        Math.min(map.ceilingAt(cx, cy, (v.z || 0) + 0.5), map.ceilingAt(v.x, v.y, (v.z || 0) + 0.5));
      });
      ms += time('wegvragen (dichtstbijzijnde weg, brug, tunnel)', () => { map.nearestRoadPoint(v.x, v.y, 60, true); map.roadsNear(v.x, v.y, 30); map.isOnBridge(v.x, v.y); map.coveredAt(v.x, v.y); map.offLevelAt && map.offLevelAt(v.x, v.y); });
      ms += time('minimap (queryView)', () => map.queryView(v.x - 150, v.y - 150, v.x + 150, v.y + 150, false));
      ms += time('licht (aoWindow)', () => aoWindow.sample(v.x, v.y));
      ms += time('tegelstromen (planning, 2 ms budget)', () => map.follow(v.x, v.y, { vx: Math.cos(v.angle) * SPEED, vy: Math.sin(v.angle) * SPEED }, 2));
      const core = ms;
      if (TRAFFIC && i % 90 === 0) ms += time('verkeer: populatie', () => V.manageTrafficPopulation(world, { target: 30, spawnMin: 25, spawnMax: 160, despawnDist: 220 }));
      if (TRAFFIC) ms += time('verkeer: lichten', () => TL.updateTrafficLights(DT, world));
      if (TRAFFIC) ms += time('verkeer: AI', () => {
        for (const q of world.vehicles) {
          if (q === v || q.isBoat || q.parked) continue;
          const a = performance.now();
          V.updateTrafficAI(q, DT, map, world, Math.random);
          const d = performance.now() - a;
          if (TRACE && d > 20) log(`    traag: AI ${d.toFixed(0)} ms, ${q.road ? nameOf(q.road) : '-'}${q.road && q.road.z ? ' (dek)' : ''}, plan ${q.plan ? q.plan.length : 0}`);
        }
      });
      if (TRAFFIC) ms += time('verkeer: botsingen', () => { for (const q of world.vehicles) { if (q === v || q.isBoat || q.parked) continue; V.resolveVehicleBuildingCollision(q, map, DT); } V.resolveVehicleVehicleCollisions(world.vehicles, world); });
      v.x = p.x; v.y = p.y;
      const runs0 = RT.getRoutingStats().runs;
      const msR = time('route (GPS)', () => RT.updateRouting(DT, world));
      ms += msR;
      if (TRACE && msR > 20) log(`    traag: route ${msR.toFixed(0)} ms, ${RT.getRoutingStats().runs - runs0}x opnieuw berekend (laatste ${RT.getRoutingStats().lastMs.toFixed(0)} ms)`);
      const h = process.memoryUsage().heapUsed;
      if (h > lastHeap) allocMB += (h - lastHeap) / 1e6;
      lastHeap = h;
      frameBudget.closeFrame(DT * 1000);
      steps.push({ ms, core: core - mods['tegelstromen (planning, 2 ms budget)'].at(-1) + msR, at: frameT, end: performance.now() });
      if (prof) {
        const { profile } = await prof.post('Profiler.stop');
        if (ms >= PROFILE_SLOW) {
          // eigen tijd per functie in dit ene trage beeld (--profile-slow=<ms>)
          const byId = new Map(profile.nodes.map((n) => [n.id, n])), self = new Map();
          profile.samples.forEach((id, k) => { const n = byId.get(id), f = n.callFrame, key = `${f.functionName || '(anoniem)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`; self.set(key, (self.get(key) || 0) + (profile.timeDeltas[k] || 0) / 1000); });
          log(`    profiel van een beeld van ${ms.toFixed(0)} ms: ` + [...self].filter(([k]) => !/^\((idle|program|garbage collector)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, t]) => `${k} ${t.toFixed(1)}`).join(' | '));
        }
      }
      // de promises van het tegelstromen (decoderen op de hoofdthread zonder pool) lopen tussen de beelden, zoals in het spel
      if (i % 6 === 5) await new Promise((r) => setImmediate(r));
    }
    const S = summarizeRun(steps, mods);
    const t1 = steps[0].at, t2 = steps[steps.length - 1].end;
    const g = gcs.filter(([s]) => s >= t1 && s <= t2);
    S.gcMaxMs = +Math.max(0, ...g.map((q) => q[1])).toFixed(2);
    S.gcCount = g.length;
    S.allocMBperS = +(allocMB / (steps.length * DT)).toFixed(1);
    runs.push({ id: u.id, kind: u.kind, name: u.name, x: Math.round(u.x), y: Math.round(u.y), ...S });
    log(`  ${u.name} (${Math.round(u.x)},${Math.round(u.y)}): p95 ${S.p95} ms, max ${S.max} ms (${S.worstModule} ${S.worstModuleMs}), onderdoor-modules p95 ${S.coreP95} ms, gc ${S.gcMaxMs} ms`);
  }
  obs.disconnect();
  if (prof) prof.disconnect();
  for (const [k, m] of errors) log(`let op: module ${k} gaf een fout: ${m}`);
  const ranked = rankRuns(runs);
  // som over alle ritten per module: welke module de pieken geeft
  const per = {};
  for (const r of runs) for (const [k, m] of Object.entries(r.modules)) { const e = per[k] || (per[k] = { max: 0, sum: 0 }); e.max = Math.max(e.max, m.max); e.sum += m.sum; }
  return { ranked, perModule: per, count: list.length, errors: Object.fromEntries(errors) };
}

async function main() {
  const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const JSON_OUT = arg('json', ''), TOP = +arg('top', 15);
  const at = arg('at', '') ? arg('at').split(';').map((q) => q.split(',').map(Number)) : null;
  const res = await measureUnderpasses({ max: +arg('max', 1e9), only: arg('only', ''), at, speed: +arg('speed', 14), traffic: !process.argv.includes('--geen-verkeer'), trace: process.argv.includes('--trace'), profileSlow: +arg('profile-slow', 0) });
  if (!res) { console.log('SKIP onderdoor_hitch: geen game/world (zet GAME_WORLD)'); return; }
  const { ranked, perModule: per } = res;
  console.log(`\nduurste onderdoorgangen (max per beeld-equivalent, p95, duurste module):`);
  for (const r of ranked.slice(0, TOP)) console.log(`  ${String(r.max).padStart(7)} ms  p95 ${String(r.p95).padStart(5)}  ${r.name} bij ${r.x},${r.y}  [${r.worstModule} ${r.worstModuleMs} ms, onderdoor-modules p95 ${r.coreP95} ms]`);
  console.log('\nper module (max over alle ritten, totaal):');
  for (const [k, m] of Object.entries(per).sort((a, b) => b[1].max - a[1].max)) console.log(`  ${k.padEnd(48)} max ${m.max.toFixed(1).padStart(7)} ms  totaal ${(m.sum / 1000).toFixed(2)} s`);
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ runs: ranked, perModule: per }, null, 1));
  return ranked;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
