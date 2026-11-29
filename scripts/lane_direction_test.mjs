// Rijrichting per baan: links van de middenlijn één richting, rechts de andere (rechts rijden), op gemaakte wegen,
// op het spawnen van verkeer en op de echte wegen (de stad uit de OSM-lagen; SKIP zonder data/cache/province).
//   node scripts/lane_direction_test.mjs
import './node3d.mjs';
import { layoutProblems, dualProblems, auditRoads } from './lane_direction_audit.mjs';

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// gemaakte tweerichtingswegen: elke verdeling van 1 tot 4 stroken per richting is monotoon
for (let f = 1; f <= 4; f++) for (let b = 1; b <= 4; b++) {
  const r = { width: (f + b) * 3.25 + 0.4, oneway: false, lanesFwd: f, lanesBwd: b, laneW: 3.25 };
  ok(layoutProblems(r).length === 0, `layout ${f}+${b} monotoon`, layoutProblems(r).join(';'));
}
for (let f = 1; f <= 5; f++) ok(layoutProblems({ width: f * 3.25 + 1, oneway: true, lanesFwd: f, lanesBwd: 0, laneW: 3.25 }).length === 0, `eenrichting ${f} stroken`);

// verkeer op een 2x2-weg: oost op, de voorwaartse auto rechts (y+), de tegenligger links van de weg (y-)
{
  const V = await import('../game/js/vehicle.js');
  const map = { buildingsNear: () => [], roads: [] };
  const road = { pts: [[0, 0], [100, 0], [200, 0]], cat: 'major', type: 'primary', width: 14, oneway: false, lanesFwd: 2, lanesBwd: 2, laneW: 3.25, lanes: 4 };
  const spawn = (want) => { let k = 0; const seq = [0.3, 0.5, 0.5]; return V.spawnVehicleOnRoad(map, road, false, () => (k < 3 ? seq[k++] : 0.5), false, false, null, false, null, want); };
  const east = spawn(0), west = spawn(Math.PI);
  ok(east.dir === 1 && east.y > 3 && east.y < 6.5, 'voorwaarts verkeer in de rechter baan (y+)', `y=${east.y}`);
  ok(west.dir === -1 && west.y < -3 && west.y > -6.5, 'tegenliggers links van de middenlijn (y-)', `y=${west.y}`);
  ok(Math.abs(east.y + west.y) < 1e-6, 'symmetrisch om de middenlijn');
}

// de echte wegen
const dataOk = await (async () => {
  try {
    const { haveProvince } = await import('./world/build_province.mjs');
    return haveProvince();
  } catch { return false; }
})();
if (!dataOk) console.log('SKIP echte wegen: geen data/cache/province');
else {
  const { loadCityWorld } = await import('./lib/loadworld.mjs');
  const map = (await loadCityWorld()).map;
  const a = auditRoads(map.roads);
  ok(a.wide >= 20, 'er zijn wegen met >= 4 stroken', a.wide);
  ok(a.bad.length === 0, 'alle wegen met >= 4 stroken hebben een monotone rijrichting', a.bad.slice(0, 3).map((b) => (b.r.name || b.r.ref) + ': ' + b.p.join(',')).join(' | '));
  ok(a.dual.pairs >= 300, 'gescheiden rijbanen gevonden', a.dual.pairs);
  ok(a.dual.wrongSide.length === 0, 'elke tegenrijbaan ligt links van de rijrichting (rechts rijden)', a.dual.wrongSide.slice(0, 3).join(' | '));
  ok(a.dual.same.length <= 3, 'hoogstens een paar rijbanen met een buur in dezelfde richting zonder tegenligger', a.dual.same.join(' | '));
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
