// Scene-budget (v076, #1460): harde bovengrenzen op het aantal knopen en meshes per object, en op wat de matrixwandeling van three.js
// doorloopt. Deterministisch en zonder GPU of tijdmeting; sluit aan bij de ADR 0074/0075-keten (het gat zit in het aantal scene-objecten).
//   node scripts/scenebudget_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const { census, vehicleCensus, walkNodes, sceneCensus, checkSceneCensus } = await import('./perf/nodecensus.mjs');
const limits = JSON.parse(fs.readFileSync(new URL('./perf/scenebudget_limits.json', import.meta.url), 'utf8'));
const { holdSkeleton } = await import('../game/js/skeletonhold.js');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// 1. voertuigen: bovengrens per model (gemeten 18-12: auto's 9 tot 23 knopen, fietsen en scooters 24 tot 28)
const rows = await vehicleCensus();
for (const r of rows) {
  const bike = /fiets|bike|step|bromfiets/.test(r.id);
  ok(r.nodes <= (bike ? 30 : 24), `${r.id}: knopen binnen budget`, `${r.nodes}`);
  ok(r.meshes <= (bike ? 14 : 22), `${r.id}: meshes binnen budget`, `${r.meshes}`);
  ok(r.mats <= 16, `${r.id}: materialen binnen budget`, `${r.mats}`);
}

// 2. een modulaire mens: een SkinnedMesh en een begrensd aantal knopen; verre mensen (vastgehouden pose) lopen de botten niet meer mee
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
const p = M.buildModularPerson(1000, { female: false, skin: 0xa8754f, shirt: 0x3f6ea8 });
const c = census(p);
ok(c.meshes === 1 && c.nodes <= 40, 'mens: een mesh en hooguit 40 knopen', JSON.stringify(c));
const scene = new THREE.Scene();
scene.add(p);
const vol = walkNodes(p);
holdSkeleton(p, true);
const vast = walkNodes(p);
ok(vol === c.nodes, 'mens in beweging: de hele boom loopt mee', `${vol}`);
ok(vast <= 4, 'mens met vastgehouden pose: hooguit 6 knopen in de wandeling (botten uit)', `${vast}`);
// de eerstvolgende echte update zet de botten weer aan en rekent ze door
holdSkeleton(p, false);
ok(walkNodes(p) === c.nodes, 'na het loslaten loopt de hele boom weer mee');
p.position.set(5, 0, 3);
scene.updateMatrixWorld(true);
const hand = p.userData.qBones[p.userData.qBones.length - 1];
const w0 = hand.matrixWorld.elements[12];
holdSkeleton(p, true);
p.position.x = 9; scene.updateMatrixWorld(true);
ok(hand.matrixWorld.elements[12] === w0, 'vastgehouden: botmatrices ongewijzigd (zelfde achterstand als de vastgehouden huid)');
holdSkeleton(p, false); scene.updateMatrixWorld(true);
ok(Math.abs(hand.matrixWorld.elements[12] - w0 - 4) < 1e-4, 'losgelaten: botten volgen de mens weer in één stap');

// 3. een straat met 60 mensen, 2/3 ver (vastgehouden): het totaal aan knopen in de wandeling
const straat = new THREE.Group();
const mensen = [];
for (let i = 0; i < 60; i++) { const q = M.buildModularPerson(2000 + i, { female: i % 2 === 1, skin: 0xa8754f, shirt: 0x3f6ea8 }); straat.add(q); mensen.push(q); }
const voor = walkNodes(straat);
mensen.forEach((q, i) => holdSkeleton(q, i % 3 !== 0));
const na = walkNodes(straat);
ok(na <= voor * 0.45, 'straat van 60 mensen: de wandeling wordt minstens 55% korter', `${voor} -> ${na}`);
console.log(`knopen in de wandeling: ${voor} -> ${na} (60 mensen, 40 vastgehouden)`);
// 4. de scene-telling en de grenzen per soort: een scène boven de grens wordt afgekeurd, een scène in rust niet
{
  const sc = new THREE.Scene();
  const bx = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  for (let i = 0; i < 20; i++) { const g = new THREE.Group(); g.name = 'building'; g.add(bx(), bx()); sc.add(g); }
  const goed = sceneCensus(sc);
  ok(goed.kinds.building.groups === 20 && goed.kinds.building.meshes === 40 && goed.walk === 61, 'sceneCensus telt groepen, meshes en wandeling', JSON.stringify(goed));
  ok(checkSceneCensus({ ...goed, held: goed.groups }, limits).length === 0, 'een kleine scène in rust is binnen de grenzen');
  const zwaar = { ...goed, meshes: limits.totaal.meshes + 1, walk: limits.totaal.walk + 1, held: 0 };
  ok(checkSceneCensus(zwaar, limits).length === 3, 'te veel meshes, wandeling en geen vastgehouden groepen: drie afkeuringen', checkSceneCensus(zwaar, limits).join('; '));
  const dik = { ...goed, held: goed.groups, kinds: { building: { groups: 1, nodes: 99, meshes: 99, walk: 99, held: 0 } } };
  ok(checkSceneCensus(dik, limits).length === 1, 'een gebouw van 99 knopen per groep wordt afgekeurd');
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
