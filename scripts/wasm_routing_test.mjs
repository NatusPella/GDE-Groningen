// De aansluiting van de A*-kernen (ADR 0076) op de echte aanroepers: routing.js (findWalkPath, planLandRoute) en roadgraph.js (roadPathNear), met de
// WASM-kern aan en uit (de JS-lus) op dezelfde seed-gebaseerde wegen. De routes moeten gelijk zijn. Zonder .wasm: alleen de JS-aanroepen.
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rng, loadKernels } from './lib/wasmtest.mjs';
import { WASM_FILE } from './lib/wasmsrc.mjs';
import { initWasm, wasmStatus } from '../game/js/wasm/loader.js';
import { wasmCalls } from '../game/js/wasm/graphwasm.js';

const hasWasm = await loadKernels();
const bytes = hasWasm ? fs.readFileSync(WASM_FILE) : null;
const setWasm = async (on) => { await initWasm({ bytes: on ? bytes : new Uint8Array(0), force: true }); assert.equal(wasmStatus().status, on ? 'wasm' : 'js'); };
const R = rng(31337), rr = (a, b) => a + (b - a) * R();
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };

// ------------------------------------------------------------------ roadgraph.js roadPathNear
const RG = await import('../game/js/roadgraph.js');
{
  const rows = [];
  for (let i = 0; i < 40; i++) {
    let x = rr(0, 4000), y = rr(0, 4000), a = rr(0, 6.28), pts = [];
    for (let k = 0; k < 12; k++) { pts.push([Math.round(x * 2) / 2, Math.round(y * 2) / 2]); a += rr(-0.5, 0.5); x += Math.cos(a) * rr(30, 120); y += Math.sin(a) * rr(30, 120); }
    rows.push({ pts, kind: 1 + Math.floor(R() * 7), w: 6, oneway: R() < 0.2, bridge: false });
  }
  // dwarsverbindingen zodat het een net wordt
  for (let i = 0; i < 60; i++) { const a = rows[Math.floor(R() * 40)].pts, b = rows[Math.floor(R() * 40)].pts; rows.push({ pts: [a[Math.floor(R() * a.length)], b[Math.floor(R() * b.length)]], kind: 7, w: 5, oneway: false, bridge: false }); }
  ok(RG.setRoadNet(rows), 'wegennet gebouwd');
  const cases = [];
  for (let t = 0; t < 400; t++) {
    const x1 = rr(0, 4500), y1 = rr(0, 4500), x2 = x1 + rr(-2500, 2500), y2 = y1 + rr(-2500, 2500);
    const from = RG.snapRoad(x1, y1, 5000), to = RG.snapRoad(x2, y2, 5000);
    if (from && to) cases.push([from, to, [5, 60, 2500][t % 3]]);
  }
  ok(cases.length > 300, 'genoeg paren');
  await setWasm(false);
  const js = cases.map(([f, t, m]) => JSON.stringify(RG.roadPathNear(f, t, m)));
  let calls0 = wasmCalls.near;
  if (hasWasm) {
    await setWasm(true);
    const ws = cases.map(([f, t, m]) => JSON.stringify(RG.roadPathNear(f, t, m)));
    ok(wasmCalls.near - calls0 > 250, 'roadPathNear gebruikt de WASM-kern (' + (wasmCalls.near - calls0) + ' aanroepen)');
    for (let i = 0; i < js.length; i++) ok(js[i] === ws[i], 'roadPathNear gelijk voor geval ' + i);
  }
  ok(js.filter((s) => s !== 'null' && s.length > 40).length > 150, 'de gevallen leveren echte routes');
}

// ------------------------------------------------------------------ routing.js astar (via findWalkPath en planLandRoute)
{
  const { TileWorld } = await import('../game/js/tileworld.js');
  const G = await import('../game/js/gdt.js');
  const RT = await import('../game/js/routing.js');
  // een straatnet van rasterstraten met wat willekeurig weggelaten stukken en eenrichtingswegen
  const rows = []; let gid = 0;
  for (let i = 0; i <= 14; i++) for (let j = 0; j < 14; j++) {
    if (R() < 0.12) continue;
    const ow = R() < 0.12;
    rows.push({ gid: gid++, pts: [[i * 50, j * 50], [i * 50, j * 50 + 50]], cat: R() < 0.2 ? 'foot' : 'normal', type: R() < 0.2 ? 'footway' : 'residential', width: 6, name: 'Straat', ...(ow ? { oneway: true } : {}) });
    if (R() < 0.12) continue;
    rows.push({ gid: gid++, pts: [[j * 50, i * 50], [j * 50 + 50, i * 50]], cat: 'normal', type: R() < 0.1 ? 'primary' : 'residential', width: 6, name: 'Laan' });
  }
  const tiles = [{ i: 0, j: 0, sections: [{ type: G.SECTION.ROADS, rows }] }];
  const world = TileWorld.fromTiles({ sections: [{ type: G.SECTION.META, json: { counts: { roads: rows.length }, meta: {} } }] }, tiles);
  const pairs = [];
  for (let t = 0; t < 150; t++) pairs.push([rr(0, 700), rr(0, 700), rr(0, 700), rr(0, 700)]);
  const run = () => pairs.map(([a, b, c, d], t) => {
    const w = RT.findWalkPath(world, a + 330, b + 75, c + 330, d + 75);
    const dr = RT.planLandRoute(world, 'drive', { x: a + 330, y: b + 75 }, { x: c + 330, y: d + 75 });
    return JSON.stringify([w && w.pts, w && w.legs && w.legs.length, dr && (dr.pts || dr)]);
  });
  await setWasm(false);
  const js = run();
  if (hasWasm) {
    await setWasm(true);
    const c0 = wasmCalls.astar;
    const ws = run();
    ok(wasmCalls.astar - c0 > 100, 'routing.js astar gebruikt de WASM-kern (' + (wasmCalls.astar - c0) + ' aanroepen)');
    for (let i = 0; i < js.length; i++) ok(js[i] === ws[i], 'routing astar gelijk voor paar ' + i);
  }
  ok(js.filter((s) => s.length > 60).length > 60, 'er zijn echte routes gevonden (' + js.filter((s) => s.length > 60).length + ')');
}
console.log(`wasm_routing_test: ${checks} controles, ${hasWasm ? 'WASM tegen de JS-lus (gelijke routes)' : 'alleen JS (geen .wasm gebouwd)'}`);
