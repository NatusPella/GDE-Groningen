// De routelijn op de Grote Markt loopt niet door een pand (#1178, G24): de test op de GESTREAMDE tegelwereld (de kaart die het spel gebruikt,
// met het provincienet), niet op de stadskaart van route_markt_start_test. Voor de fix begon de route bij (147, 48) met een lijn van 51 m door
// het pand (133, 8)-(154, 40) zonder doorgang: clearLead koos een punt halverwege het rechte stuk speler -> weg. Zonder gebouwde wereld: SKIP.
//   node scripts/route_markt_tegels_test.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { laadBootWereld } from './lib/bootwereld.mjs';
import { worldDirUrl } from './lib/worldlocator.mjs';

const roadFile = new URL('provincie-roads.json.gz', worldDirUrl());
const W = fs.existsSync(roadFile) ? await laadBootWereld() : null;
if (!W) { console.log('SKIP route_markt_tegels_test: geen game/world met tegels en provincienet (GAME_WORLD)'); process.exit(0); }
const { map } = W;
await W.laadRond(140, 20, 700);
const R = await import('../game/js/routing.js');
const RG = await import('../game/js/roadgraph.js');
RG.setRoadNet(RG.decodeRoadNet(JSON.parse(zlib.gunzipSync(fs.readFileSync(roadFile)).toString('utf8'))));

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok    ' + naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL  ' + naam + '\n      ' + (e.message || e)); } };
const DRIVE = { isBike: false, isBoat: false };

let k = 0;
const routeVan = (px, py) => {
  k++;
  R.updateRouting(0.1, { map, time: k * 100, health: 100, player: { x: px, y: py, inVehicle: DRIVE }, storyGuide: { x: -22.92, y: -491.56 - k * 0.001, name: 'het Boterdiep', step: 'x' + k }, addMessage: () => {} });
  return R.getActiveRoute();
};

for (const [naam, x, y] of [['noordwest op de Markt (G24)', 147, 48], ['midden op de Markt na de stunt', 150, 41.7], ['oostkant van de Markt', 168.69, 70.04]]) {
  t(`${naam}: geen stuk van de eerste 100 m raakt een gevel`, () => {
    const r = routeVan(x, y);
    assert.ok(r && r.pts.length > 2, 'er is een route');
    let L = 0;
    for (let i = 1; i < r.pts.length && L < 100; i++) {
      const [ax, ay] = r.pts[i - 1], [bx, by] = r.pts[i];
      L += Math.hypot(bx - ax, by - ay);
      assert.ok(!R.lineHitsBuilding(map, ax, ay, bx, by), `stuk ${i} (${[ax, ay].map(Math.round)} naar ${[bx, by].map(Math.round)}) raakt een gevel`);
    }
  });
}

console.log(`route_markt_tegels_test: ${n - fails}/${n} ok`);
