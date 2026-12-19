// De soort van een overweg (#1460, docs/WEGEN-REALISME.md): OSM crossing:barrier/light/bell wint van de oude regel per weg
// (railway.js), en stad_spoor.mjs geeft die soort mee aan elke weg over de overweg.
//   node scripts/overweg_soort_test.mjs
import './node3d.mjs';
const RW = await import('../game/js/railway.js');
const { levelCrossingKind } = await import('../game/js/roadrules.js');

let n = 0, fails = 0;
const ok = (c, m, d = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (d !== '' ? ' ' + d : '')); } };

const major = { cat: 'major', width: 8, oneway: false };
const normal = { cat: 'normal', width: 7, oneway: false };
// zonder tags: de oude regel (een drukke weg met twee richtingen krijgt volle bomen)
ok(RW.crossingFullBarrier(major) && !RW.crossingFullBarrier(normal), 'zonder tags: volle bomen op een drukke weg');
// met tags: de tag wint
ok(RW.crossingFullBarrier({ ...normal, barrier: 'full' }), 'crossing:barrier=full op een gewone weg: volle bomen');
ok(!RW.crossingFullBarrier({ ...major, barrier: 'half' }), 'crossing:barrier=half op een drukke weg: halve bomen');
ok(!RW.crossingHasBoom({ ...normal, barrier: 'no' }) && RW.crossingHasBoom(normal), 'crossing:barrier=no: geen bomen');
ok(!RW.crossingHasLight({ ...normal, light: false }) && RW.crossingHasLight(normal), 'crossing:light=no: geen knipperlichten');
ok(!RW.crossingHasBell({ roads: [{ ...normal, bell: false }] }) && RW.crossingHasBell({ roads: [normal] }), 'crossing:bell=no: geen bel');
// van tag naar wegveld, zoals stad_spoor.mjs het doet
{
  const k = levelCrossingKind({ 'crossing:barrier': 'no', 'crossing:light': 'no', 'crossing:bell': 'no', 'crossing:saltire': 'yes' });
  const road = { ...normal, barrier: k.barrier, light: k.light, bell: k.bell };
  ok(!RW.crossingHasBoom(road) && !RW.crossingHasLight(road) && !RW.crossingHasBell({ roads: [road] }), 'onbewaakte overweg: alleen het andreaskruis');
}
// de bron houdt de overwegtags (fetch_corridor.py KEEP)
{
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('./world/fetch_corridor.py', import.meta.url), 'utf8');
  ok(['crossing:barrier', 'crossing:light', 'crossing:bell', 'maxspeed:conditional', 'oneway:bicycle'].every((k) => src.includes(`"${k}"`)), 'de extract houdt de overweg- en wegregeltags');
}

// de overwegen van de provincie (#1712): dezelfde bouw als de stad (stad_spoor.mjs buildLevelCrossings) op lange rechte
// stukken spoor en weg, met de bakens op 240/160/80 m rechts van het verkeer naar de overweg, ook voorbij een wegeinde
{
  const { buildLevelCrossings } = await import('./world/stad_spoor.mjs');
  const rails = [{ pts: [[0, -2000], [0, 2000]] }];
  // een weg buiten de kom (60 km/h), in twee stukken op een knoop 100 m voor de overweg
  const roadA = { cat: 'minor', type: 'unclassified', kom: 0, width: 5, pts: [[-400, 0], [-100, 0]] };
  const roadB = { cat: 'minor', type: 'unclassified', kom: 0, width: 5, pts: [[-100, 0], [400, 0]] };
  const kom = { cat: 'minor', type: 'residential', kom: 1, width: 5, pts: [[-400, 900], [400, 900]] };
  const node = (x, y, tags = {}) => { const p = [x, y]; p.kind = levelCrossingKind({ railway: 'level_crossing', ...tags }); return p; };
  const lcs = buildLevelCrossings([node(0, 0, { 'crossing:barrier': 'half' }), node(0, 900)], rails, [roadA, roadB, kom]);
  ok(lcs.length === 2, 'twee overwegen op lange stukken spoor en weg', lcs.length);
  const c = lcs.find((q) => Math.abs(q.y) < 1);
  const r = c && c.roads[0];
  ok(r && r.barrier === 'half', 'de soort van de knoop gaat mee');
  const bk = (r && r.beacons) || [];
  ok(bk.length === 6, 'zes bakens: drie per kant', JSON.stringify(bk));
  const west = bk.filter((b) => b[0] < 0).sort((a, b) => a[0] - b[0]);
  ok(west.length === 3 && Math.abs(west[0][0] + 240) < 0.2 && west[0][3] === 3 && Math.abs(west[2][0] + 80) < 0.2 && west[2][3] === 1, 'west: 3 strepen op 240 m, 1 op 80 m (voorbij het wegeinde op -100)', JSON.stringify(west));
  // verkeer van west naar oost (heading 0) heeft rechts y < 0
  ok(west.every((b) => b[1] < 0 && Math.abs(b[2]) < 1e-3), 'rechts van het verkeer naar de overweg');
  const k = lcs.find((q) => Math.abs(q.y - 900) < 1);
  ok(k && !k.roads[0].beacons, 'binnen de kom (30 km/h): geen bakens');
  const { applyCityRoutes } = await import('../game/js/corridorrail.js');
  const map = { levelCrossings: [{ x: 0, y: 3, roads: [] }], railRoutes: [] };
  applyCityRoutes(map, { routes: [], levelCrossings: lcs });
  ok(map.levelCrossings.length === 2, 'de provincie vult de stad aan zonder dubbele overweg', map.levelCrossings.length);
}

console.log(`overweg_soort_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
