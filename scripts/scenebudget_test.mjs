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
// 4. hero-landmarks (ADR 0077, docs/LANDMARKS-HERO.md): het totaalbudget van de hero-modellen. Hooguit 3 op niveau 0, de rest op niveau 1;
// samen <= 250 000 driehoeken in beeld, en het residente slechtste geval <= 40 MB (de ruwe som van alle modellen is geen budget). Het detail staat in landmarks_hero_test.mjs.
{
  const HL = await import('./lib/herotest_lib.mjs');
  const HD = await import('../game/js/landmarks/herolod.js');
  const pos = [];
  let bytes = 0;
  const done = new Set();
  for (const { entry, fp } of HL.instances()) {
    const k = HL.modelKey(fp);
    const a = HL.buildModel(entry, fp, 0).tris, b = HL.buildModel(entry, fp, 1).tris;
    pos.push({ x: fp.x, y: fp.y, a, b });
    if (!done.has(k)) { done.add(k); bytes += (a + b + 900) * HL.BYTES_PER_TRI; }
  }
  // het slechtste geval: de camera bij een landmark; wat binnen het massaniveau (400 m) ligt, de drie zwaarste op niveau 0, de rest op niveau 1, silhouetten tot 1,5 km
  let inView = 0;
  for (const c of pos) {
    const d = (p) => Math.hypot(p.x - c.x, p.y - c.y);
    const near = pos.filter((p) => d(p) < HD.LOD1_DIST).sort((p, q) => q.a - p.a), mid = pos.filter((p) => d(p) >= HD.LOD1_DIST && d(p) < HD.LOD2_DIST);
    inView = Math.max(inView, near.reduce((sum, p, r) => sum + (r < HD.MAX_HERO0 ? p.a : p.b), 0) + mid.length * 800);
  }
  ok(inView <= HD.TRI_BUDGET, 'hero-landmarks: 3 op niveau 0 en de rest binnen 400 m op niveau 1 binnen het driehoekenbudget', `${inView}`);
  // de residente set volgens de bouwcache (herolod.js): hooguit 4 x niveau 0, het massaniveau binnen L1_BYTES, de verre niveaus
  const top4 = pos.map((p) => p.a).sort((x, y) => y - x).slice(0, 4).reduce((s, v) => s + v, 0) * HL.BYTES_PER_TRI;
  const res = top4 + Math.min(pos.reduce((s, p) => s + p.b, 0) * HL.BYTES_PER_TRI, HD.L1_BYTES) + pos.length * 60 * HL.BYTES_PER_TRI;
  ok(res <= HD.BYTES_BUDGET, `hero-landmarks: het residente slechtste geval binnen ${HD.BYTES_BUDGET / 1048576} MB`, `${(res / 1048576).toFixed(1)} MB (ruwe som ${(bytes / 1048576).toFixed(1)} MB, geen budget)`);
  console.log(`hero-landmarks: ${HL.instances().length} gebouwen, slechtste beeld ${inView} driehoeken, geometrie ${(bytes / 1048576).toFixed(1)} MB`);
}
// 4b. de scene-telling en de grenzen per soort: een scène boven de grens wordt afgekeurd, een scène in rust niet
{
  const sc = new THREE.Scene();
  const bx = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
  for (let i = 0; i < 20; i++) { const g = new THREE.Group(); g.name = 'building'; g.add(bx(), bx()); sc.add(g); }
  const goed = sceneCensus(sc);
  ok(goed.kinds.building.groups === 20 && goed.kinds.building.meshes === 40 && goed.walk === 61, 'sceneCensus telt groepen, meshes en wandeling', JSON.stringify(goed));
  ok(checkSceneCensus({ ...goed, held: goed.groups }, limits).length === 0, 'een kleine scène in rust is binnen de grenzen');
  ok(['meshes', 'nodes', 'walk'].every((k) => checkSceneCensus({}, limits).some((s) => s.includes(k))) && checkSceneCensus(null, limits).length === 1, 'ontbrekende tellingen worden afgekeurd');
  ok(checkSceneCensus({ ...goed, walk: NaN }, limits).some((s) => s.includes('walk')), 'een ongeldige wandeling wordt afgekeurd');
  ok(checkSceneCensus({ ...goed, held: undefined }, limits).some((s) => s.includes('groepsaantallen')), 'een ontbrekende telling van vastgehouden groepen wordt afgekeurd');
  ok(checkSceneCensus({ ...goed, kinds: null }, limits).some((s) => s.includes('per soort')), 'een ontbrekende soorttelling wordt afgekeurd');
  ok(checkSceneCensus({ ...goed, kinds: { building: { groups: 2, nodes: NaN } } }, limits).some((s) => s.includes('ongeldige groepstelling')), 'een ongeldige groepstelling wordt afgekeurd');
  const zwaar = { ...goed, meshes: limits.totaal.meshes + 1, walk: limits.totaal.walk + 1, held: 0 };
  ok(checkSceneCensus(zwaar, limits).length === 3, 'te veel meshes, wandeling en geen vastgehouden groepen: drie afkeuringen', checkSceneCensus(zwaar, limits).join('; '));
  const dik = { ...goed, held: goed.groups, kinds: { building: { groups: 1, nodes: 99, meshes: 99, walk: 99, held: 0 } } };
  ok(checkSceneCensus(dik, limits).length === 1, 'een gebouw van 99 knopen per groep wordt afgekeurd');
}
// 5. v077 (#1460): de wandeling volgt three r160 echt: een bewegende groep geeft `force` door, een vlag op zijn kind spaart dan niets
{
  const g = new THREE.Group(), k = new THREE.Group();
  k.add(new THREE.Object3D(), new THREE.Object3D());
  g.add(k);
  k.matrixWorldAutoUpdate = false;
  ok(walkNodes(g) === 4, 'een kind met matrixWorldAutoUpdate false onder een bewegende groep loopt toch mee', `${walkNodes(g)}`);
  g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = false;
  ok(walkNodes(g) === 1, 'onder een vaste groep wel niet (het kind wordt niet bezocht)', `${walkNodes(g)}`);
}
// 6. een verborgen bestuurder in een rijdende auto (holdHiddenFigure): zijn botten lopen niet mee; zichtbaar weer wel, met de juiste matrices
{
  await import('../game/js/player.js');
  const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
  const { holdHiddenFigure } = await import('../game/js/skeletonhold.js');
  const sc = new THREE.Scene(); sc.matrixAutoUpdate = false;
  const auto = buildVehicleMesh({ id: 'c-fig', health: 100, model: { name: 'sedan', len: 4.4, wid: 1.8, color: '#3060a0' } });
  const df = M.buildModularPerson(3000, { female: false, skin: 0xa8754f, shirt: 0x3f6ea8 });
  (auto.userData.body || auto).add(df);
  sc.add(auto);
  const vol = walkNodes(sc);
  df.visible = false; holdHiddenFigure(df);
  const vast = walkNodes(sc);
  ok(vol - vast >= 30, 'verborgen bestuurder: minstens 30 knopen minder in de wandeling van de auto', `${vol} -> ${vast}`);
  auto.position.set(12, 0, -4); auto.rotation.y = 0.7;
  df.visible = true; holdHiddenFigure(df);
  ok(walkNodes(sc) === vol, 'weer zichtbaar: de hele boom loopt weer mee');
  sc.updateMatrixWorld();
  const hand = df.userData.qBones[df.userData.qBones.length - 1];
  const echt = hand.matrixWorld.clone();
  hand.updateWorldMatrix(true, false);
  ok(echt.equals(hand.matrixWorld), 'na het loslaten kloppen de botmatrices in dezelfde frame (de auto reed intussen door)');
  globalThis.window.__perfOffDyn = new Set(['figuurvast']);
  df.visible = false; holdHiddenFigure(df);
  ok(walkNodes(sc) === vol, '?perfoff=figuurvast: de oude stand (verborgen bestuurder loopt mee)');
  delete globalThis.window.__perfOffDyn;
  console.log(`auto met verborgen bestuurder: ${vol} -> ${vast} knopen in de wandeling`);
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
