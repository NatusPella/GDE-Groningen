// De zoektocht naar een route van de verkeers-AI (vehicle/traffic.js findRoute) onthoudt per zoekopdracht of een weg bruikbaar is en of een
// hoekpunt een kruispunt is (perf L, #1460: tot 15 ms per zoekopdracht, anderhalve seconde na anderhalve seconde voor een achtervolger).
// Op de echte tegels van de A7 moet een gevonden route aaneensluiten (elke stap vertrekt waar de vorige aankwam, de laatste eindigt op het
// doel), twee keer dezelfde vraag dezelfde route geven. De vergelijking met het oude algoritme (341 routes
// identiek) is eenmalig gedaan bij de wijziging; de zoektocht zelf is deterministisch.
//   node scripts/trafficroute_test.mjs   (zonder gebouwde wereld: SKIP)
import './node3d.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findWorld } from './lib/worldlocator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wereld = process.env.GAME_WORLD || findWorld(ROOT);
if (!wereld) { console.log('SKIP trafficroute_test: geen gebouwde wereld (GDE_PREBUILT_WORLD)'); process.exit(0); }
const { laadRit } = await import('./perf/trafficgraph_drive.mjs');
const { rij, world, TR } = await laadRit({ wereld, route: 'a7' });
TR.setTrafficHost({ busLaneUser: () => false, busSpawnPoint: () => null, lanePoint: null, laneOffset: null, maxCurvature: null, lateralGrip: null, attachToNearestRoad: null });
let at = null;
await rij({ maxFrames: 9000, perFrame: async (f, w, p) => { at = p; } });

let n = 0;
const ok = (v, wat, info = '') => { assert.ok(v, `${wat} ${info}`); n++; };
let seed = 424242; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const roads = world.roadsNear(at.x, at.y, 1500).filter((r) => r.cat !== 'foot' && r.cat !== 'cycle' && r.pts.length >= 3);
ok(roads.length > 50, 'genoeg wegen rond de speler', String(roads.length));
const mk = (r, k, d) => ({ road: r, segIdx: k, dir: d, x: r.pts[k][0], y: r.pts[k][1], plan: [], model: { wid: 1.9, len: 4.5 }, isBus: false, isBike: false, isScooter: false, isPolice: false });
const sig = (v) => JSON.stringify([v.plan.map((t) => [t.road._ord, t.dir, t.idx, t.uturn, t.from._ord, t.at]), v.routeEnd && [v.routeEnd.road._ord, v.routeEnd.idx]]);
TR.trafficRoadGraph(world);
let gevonden = 0, tijd = 0, max = 0;
for (let i = 0; i < 150; i++) {
  const r = roads[Math.floor(rnd() * roads.length)];
  const k = Math.floor(rnd() * (r.pts.length - 1)), d = rnd() < 0.5 ? 1 : -1;
  if (k + d < 0 || k + d >= r.pts.length) continue;
  const a = rnd() * 6.283, dist = 300 + rnd() * 2200;
  const gx = r.pts[k][0] + Math.cos(a) * dist, gy = r.pts[k][1] + Math.sin(a) * dist;
  const v1 = mk(r, k, d), v2 = mk(r, k, d);
  const t = performance.now();
  const f1 = TR.trafficFindRoute(v1, world, gx, gy);
  const ms = performance.now() - t;
  const f2 = TR.trafficFindRoute(v2, world, gx, gy);
  assert.equal(f1, f2, `zelfde vraag, zelfde antwoord (${i})`); n++;
  if (!f1) continue;
  gevonden++; tijd += ms; max = Math.max(max, ms);
  assert.equal(sig(v1), sig(v2), `zelfde vraag, zelfde route (${i})`); n++;
  const plan = v1.plan;
  for (let s = 1; s < plan.length; s++) ok(plan[s].from === plan[s - 1].road, 'elke stap vertrekt waar de vorige aankwam', `${i}/${s}`);
  ok(v1.routeEnd && v1.routeEnd.road && Number.isFinite(v1.routeEnd.x), 'de route kent zijn doel', String(i));
}
ok(gevonden >= 40, 'er zijn genoeg routes gevonden', String(gevonden));
console.log(`${gevonden} routes gevonden, gemiddeld ${(tijd / gevonden).toFixed(2)} ms, langste ${max.toFixed(1)} ms`);
console.log(`trafficroute_test ok (${n} checks)`);
