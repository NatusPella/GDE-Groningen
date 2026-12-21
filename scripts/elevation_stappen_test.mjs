// Het hoogtemodel van een tegel in stappen (#1713, elevation.js beginElevation): dezelfde segmenten, taluds, muren en uitsnedes als
// in één aanroep, ook als een tweede tegel of het weghalen ertussen komt, en de wegen staan als "nog bezig" gemeld tot het klaar is.
//   node scripts/elevation_stappen_test.mjs
import './node3d.mjs';

const { GameMap } = await import('../game/js/mapdata.js');
const { shrinkElevation, beginElevation } = await import('../game/js/elevation.js');
const extendElevation = (map, roads) => { const run = beginElevation(map, roads); run.finish(); return run.added; };

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const ramp = (x0, x1, z0, z1, k = 9) => Array.from({ length: k }, (_, i) => [x0 + (x1 - x0) * i / (k - 1), z0 + (z1 - z0) * i / (k - 1)]);
const road = (P, extra) => ({ pts: P.map((q) => [q[0], q[1]]), z: P.map((q) => q[2]), type: 'trunk', cat: 'major', width: 12, speed: 22, oneway: false, roundabout: false, name: 'Weg', bridge: false, ...extra });
const talud = (y, top) => [[-200, y, 0], ...ramp(-160, -40, 0, top).map(([x, z]) => [x, y, z]), [40, y, top], ...ramp(56, 140, top - 0.5, 0, 4).map(([x, z]) => [x, y, z])];
const defs = [
  road(talud(0, 6), { bridge: true, layer: 1 }),
  road(talud(16, 4), { name: 'Talud' }),
  road(talud(-30, -4), { name: 'Bak' }),
  { pts: [[0, -200], [0, 200]], type: 'residential', cat: 'normal', width: 6.5, speed: 11, oneway: false, roundabout: false, name: 'Onderstraat', bridge: false },
];
const maak = () => {
  const m = new GameMap({ meta: { bounds: [-300, -300, 300, 300] }, roads: defs.map((r) => ({ ...r, z: undefined })), buildings: [], water: [], green: [], trees: [] });
  m.roads.forEach((r, i) => { r.z = defs[i].z && defs[i].z.slice(); });
  return m;
};
const plat = (o) => { const { seg, r, ...rest } = o; return JSON.stringify({ ...rest, seg: seg ? `${seg.r.name}:${seg.i}` : undefined }); };
const stand = (m) => JSON.stringify([
  m.elev.segs.map((s) => [s.r.name, s.i, s.pieces || null]),
  m.elev.walls.map(plat), m.elev.skirts.map(plat), m.elev.floors.map(plat), m.elev.brkWalls.map(plat), m.elev.cuts.length, m.elev.version,
]);

const A = maak();
const k = extendElevation(A, A.roads.slice(0, 2));
extendElevation(A, A.roads.slice(2));
ok(k > 0 && A.elev.walls.length > 0 && A.elev.cuts.length > 0, 'de referentie heeft muren en een uitsnede', `${k} ${A.elev.walls.length} ${A.elev.cuts.length}`);

{
  const B = maak();
  const run = beginElevation(B, B.roads.slice(0, 2));
  ok(run.added === k && B.elevPending.has(B.roads[0]) && B.elev.walls.length === 0, 'voor de eerste stap: segmenten erin, muren nog niet, wegen gemeld');
  let steps = 1;
  while (run.step()) steps++;
  ok(steps === k * 2, 'een stap per segment, eerst indelen dan muren', `${steps} / ${k * 2}`);
  ok(B.elevPending.size === 0 && run.step() === false, 'klaar: niemand meer gemeld, een stap erna doet niets');
  extendElevation(B, B.roads.slice(2));
  ok(stand(B) === stand(A), 'in stappen geeft hetzelfde model');
}
{
  const B = maak();
  const run = beginElevation(B, B.roads.slice(0, 2));
  run.step(); run.step(); run.step();
  extendElevation(B, B.roads.slice(2)); // een tweede tegel komt ertussen: die maakt eerst de eerste af
  ok(run.step() === false, 'de onderbroken run is al afgemaakt');
  ok(stand(B) === stand(A), 'met een tweede tegel ertussen hetzelfde model');
}
{
  const B = maak(), C = maak();
  extendElevation(C, C.roads); shrinkElevation(C, C.roads);
  const run = beginElevation(B, B.roads);
  run.step();
  shrinkElevation(B, B.roads); // de tegel valt weg terwijl zijn muren nog gebouwd worden
  ok(run.step() === false && B.elevPending.size === 0, 'weghalen halverwege: niets blijft open');
  ok(B.elev.segs.length === 0 && B.elev.walls.length === C.elev.walls.length && B.elev.walls.length === 0, 'en er blijft geen muur achter');
}
ok(beginElevation(maak(), []).step() === false, 'zonder wegen is er niets te doen');

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
