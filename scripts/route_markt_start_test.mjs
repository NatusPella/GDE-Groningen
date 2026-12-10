// De route begint bij de speler, niet door een gevel (1-12, M01): na de stunt staat het bakkie midden op de Grote Markt. De dichtstbijzijnde
// autoweg lag 50 m verderop achter een pand; de lijn begon daar los van de bus en liep door het gebouw (de spelbot stond er twee keer 100 s
// vast, #1178). Nu kiest het begin van de route de dichtstbijzijnde weg waar de rechte lijn geen gevel raakt. De echte routeplanner op de
// echte stadskaart; zonder game/world met het provincienet is er geen test (SKIP).
//   node scripts/route_markt_start_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { worldDirUrl } from './lib/worldlocator.mjs';

const roadFile = new URL('provincie-roads.json.gz', worldDirUrl());
if (!fs.existsSync(roadFile)) { console.log('SKIP geen game/world met het provincienet (scripts/world/build_province.mjs)'); process.exit(0); }
const { loadCityWorld } = await import('./lib/loadworld.mjs');
const R = await import('../game/js/routing.js');
const RG = await import('../game/js/roadgraph.js');
const map = (await loadCityWorld()).map;
RG.setRoadNet(RG.decodeRoadNet(JSON.parse(zlib.gunzipSync(fs.readFileSync(roadFile)).toString('utf8'))));

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };

const DRIVE = { isBike: false, isBoat: false };
const BOTERDIEP = { x: -22.92, y: -491.56 };
const routeVan = (px, py) => {
  R.updateRouting(0.1, { map, time: 0, health: 100, player: { x: px, y: py, inVehicle: DRIVE }, storyGuide: { x: BOTERDIEP.x, y: BOTERDIEP.y, name: 'het Boterdiep', step: 'x' }, addMessage: () => {} });
  return R.getActiveRoute();
};

for (const [naam, x, y] of [['midden op de Markt na de stunt', 150, 41.7], ['oostkant van de Markt', 168.69, 70.04], ['noordwest op de Markt', 147, 48]]) {
  t(`${naam}: de lijn begint bij de bus en raakt geen gevel op het eerste stuk`, () => {
    const r = routeVan(x, y);
    assert.ok(r && r.pts.length > 2, 'er is een route');
    // het eerste stuk (tot 80 m) van de lijn mag geen gevel raken
    let L = 0, k = 1;
    while (k < r.pts.length && L < 80) { L += Math.hypot(r.pts[k][0] - r.pts[k - 1][0], r.pts[k][1] - r.pts[k - 1][1]); k++; }
    const eerste = Math.hypot(r.pts[0][0] - x, r.pts[0][1] - y);
    assert.ok(eerste < 120, `de lijn begint ${eerste.toFixed(0)} m van de bus`);
    assert.ok(eerste < 6 || !R.lineHitsBuilding(map, x, y, r.pts[0][0], r.pts[0][1]), 'de bus ziet het begin van de lijn zonder gevel ertussen');
    for (let i = 1; i < k; i++) assert.ok(!R.lineHitsBuilding(map, r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1]), `stuk ${i} (${r.pts[i - 1].map(Math.round)} naar ${r.pts[i].map(Math.round)}) raakt een gevel`);
  });
}

console.log(`route_markt_start_test: ${n - fails}/${n} ok`);
