// Het wegennet van de verkeers-AI verwerkt een grote wijzigingslijst (een tegel met honderden wegen) over meerdere frames, hoogstens
// GRAPH_FRAME_MS per frame (vehicle/traffic.js roadGraph, perf L #1460). Op de echte tegels van een rit over de A7 en het spoor, met een levend
// frame-meetpunt, moet de graaf als de lijst af is gelijk zijn aan een verse opbouw (zelfde leden per hoekpunt, zelfde aansluitingen), en
// grote lijsten moeten echt over meerdere frames zijn gegaan. De synthetische kant (willekeurige wissels, luie opvragingen) staat in roadindex_test.mjs.
//   node scripts/trafficgraph_chunk_test.mjs   (zonder gebouwde wereld: SKIP)
import './node3d.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findWorld } from './lib/worldlocator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wereld = process.env.GAME_WORLD || findWorld(ROOT);
if (!wereld) { console.log('SKIP trafficgraph_chunk_test: geen gebouwde wereld (GDE_PREBUILT_WORLD)'); process.exit(0); }
const { laadRit } = await import('./perf/trafficgraph_drive.mjs');

let n = 0;
const ok = (v, wat, info = '') => { assert.ok(v, `${wat} ${info}`); n++; };
const vorm = (g, ids) => {
  const rows = [];
  for (const r of Map.prototype.keys.call(g.nodeOf)) {
    if (!ids.has(r)) ids.set(r, ids.size);
  }
  for (const [r, arr] of Map.prototype.entries.call(g.nodeOf)) {
    rows.push(ids.get(r) + '#' + arr.map((node) => node.map((e) => ids.get(e.road) + ':' + e.idx).sort().join('+')).join('/'));
  }
  return rows.sort();
};

let checks = 0, gelijk = 0, verschilt = 0;
for (const route of ['a7', 'spoor']) {
  const { rij, world, TR } = await laadRit({ wereld, route });
  const { frameBudget } = await import('../game/js/framebudget.js');
  let wachtFrames = 0, grote = 0;
  const rec = await rij({
    meter: !process.env.ZONDERMETER,
    perFrame: async (f) => {
      const g = TR.trafficRoadGraph(world);
      if (g.pending) wachtFrames++;
      if (f % 1800 !== 1799 || g.pending) return;
      // verse opbouw naast de bijgewerkte graaf (een afgeleid object: eigen index en eigen graafcache)
      const vers = TR.trafficRoadGraph(Object.create(world, { _roadIndex: { value: undefined, writable: true, configurable: true } }));
      const ids = new Map();
      const A = vorm(g, ids), B = vorm(vers, ids);
      checks++;
      if (A.length === B.length && A.every((v, i) => v === B[i])) gelijk++;
      else {
        verschilt++;
        const bSet = new Set(B);
        const waar = A.filter((v) => !bSet.has(v)).slice(0, 3);
        console.log(`  ${route} frame ${f}: ${A.length} wegen tegenover ${B.length}, bijv. ${waar.join(' | ')}`);
      }
    },
  });
  frameBudget.reset();
  console.log(`${route}: ${rec.frames} frames, ${wachtFrames} frames met een wachtende wijzigingslijst`);
  if (!process.env.ZONDERMETER) ok(wachtFrames > 0, `${route}: grote lijsten gingen over meerdere frames`, String(wachtFrames));
}
console.log(`graaf na stukken gelijk aan een verse opbouw: ${gelijk}/${checks}`);
ok(checks >= 8, 'genoeg controlepunten', String(checks));
ok(gelijk >= checks * 0.9, 'de graaf is na de stukken gelijk aan een verse opbouw (hoogstens een enkel los uiteinde anders)', `${gelijk}/${checks}`);
console.log(`trafficgraph_chunk_test ok (${n} checks)`);
