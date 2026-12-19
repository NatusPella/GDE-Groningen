// Programma-sleutels en dubbele materialen begrensd (v077, #1460, scripts/perf/programkeys.mjs): de voertuigen uit het register, een
// modulaire mens en de automatenlaag van de stations mogen samen niet meer shaderprogramma's vragen dan de grens in
// scenebudget_limits.json (programmas), en de automatenlaag deelt zijn materialen en het badgeprogramma van de horeca.
// Deterministisch en zonder GPU; de echte telling in het spel blijft renderer.info.programs (scripts/perf/programs.mjs).
//   node scripts/programkeys_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
const { VOERTUIG_REGISTER } = await import('../game/js/propregister.js');
const { programCensus, mergeCensus, programKey } = await import('./perf/programkeys.mjs');
const M = await import('../game/js/modularpeople.js');
const SP = await import('../game/js/ticketmachines3d.js');
const { bobBadgeMaterial } = await import('../game/js/bobbadge3d.js');
const limits = JSON.parse(fs.readFileSync(new URL('./perf/scenebudget_limits.json', import.meta.url), 'utf8')).programmas;

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
ok(!!limits, 'scenebudget_limits.json heeft grenzen voor de programma-sleutels');

// 1. de sleutel zelf: wat three onderscheidt, onderscheidt programKey ook
{
  const box = new THREE.BoxGeometry(1, 1, 1);
  const a = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: 0xff0000 }));
  const b = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: 0x00ff00 }));
  const c = new THREE.InstancedMesh(box, a.material, 2);
  const d = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
  ok(programKey(a, a.material) === programKey(b, b.material), 'een andere kleur is hetzelfde programma');
  ok(programKey(a, a.material) !== programKey(c, c.material), 'instancing is een ander programma');
  ok(programKey(a, a.material) !== programKey(d, d.material), 'dubbelzijdig is een ander programma');
}

// 2. voertuigen en een mens: het aantal programma's over alles samen
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
const lijst = [];
for (const [id, e] of Object.entries(VOERTUIG_REGISTER)) {
  if (e.lod) continue;
  lijst.push(programCensus(buildVehicleMesh({ id: 'pk-' + id, health: 100, model: { ...e.model }, isTaxi: !!e.isTaxi, isPolice: !!e.isPolice })));
}
lijst.push(programCensus(M.buildModularPerson(1000, { female: false, skin: 0xa8754f, shirt: 0x3f6ea8 })));
lijst.push(programCensus(M.buildModularPerson(1001, { female: true, skin: 0xa8754f, shirt: 0x3f6ea8 })));
const alles = mergeCensus(lijst);
console.log(`voertuigen en mensen: ${alles.keys.size} programma's, ${alles.materials} materialen (${alles.dupes} dubbel)`);
ok(alles.keys.size <= limits.voertuigenEnMensen, `voertuigen en mensen: hooguit ${limits.voertuigenEnMensen} programma's`, `${alles.keys.size}`);

// 3. de automatenlaag: zeven gedeelde materialen voor alle automaten, twee programma's, waarvan de badge die van de horeca is
{
  const spots = []; for (let i = 0; i < 50; i++) spots.push(SP.machineSpot(i * 10, i * 3, i * 0.1));
  const laag = programCensus(SP.buildMachineLayer(spots));
  const oud = new THREE.Group(); for (let i = 0; i < 50; i++) oud.add(SP.buildMachine(i * 10, i * 3, i * 0.1));
  const los = programCensus(oud);
  console.log(`50 automaten: materialen ${los.materials} -> ${laag.materials}, programma's ${los.keys.size} -> ${laag.keys.size}`);
  ok(laag.materials <= limits.stationLaag.materialen, `automatenlaag: hooguit ${limits.stationLaag.materialen} materialen`, `${laag.materials}`);
  ok(laag.keys.size <= limits.stationLaag.programmas, `automatenlaag: hooguit ${limits.stationLaag.programmas} programma's`, `${laag.keys.size}`);
  const h = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), bobBadgeMaterial(Object.assign(new THREE.Texture(), { colorSpace: THREE.SRGBColorSpace })), 1);
  ok(laag.keys.has(programKey(h, h.material)), 'de stationbadge gebruikt het programma van de horecabadge');
}
console.log(`programkeys_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
