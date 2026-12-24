// De ruiten van voertuigen (#1460): doorzichtig en licht overdag, 's nachts dichter, per variant gedeelde waarden, geen extra materiaal per voertuig.
//   node scripts/voertuig_ruiten_test.mjs   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
import fs from 'node:fs';
await import('three');
await import('../game/js/player.js');
const G = await import('../game/js/voertuigglas.js');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');
const { Vehicle } = await import('../game/js/vehicle.js');
const C = await import('../game/js/cabin3d.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };

// 1. de parameters (puur)
const S = G.GLAS_VARIANTEN.standaard, T = G.GLAS_VARIANTEN.getint, D = G.GLAS_VARIANTEN.donker;
check('standaard: dekking overdag tussen 0,28 en 0,40', S.dag >= 0.28 && S.dag <= 0.4, String(S.dag));
check('standaard: dekking overdag lager dan de oude 0,62', S.dag < 0.62);
for (const [naam, V] of Object.entries(G.GLAS_VARIANTEN)) {
  check(`${naam}: 's nachts dichter dan overdag`, V.nacht > V.dag, `${V.dag} -> ${V.nacht}`);
  check(`${naam}: nooit ondoorzichtig`, V.nacht < 0.95 && V.dag > 0.1);
  check(`${naam}: dekking loopt gelijkmatig tussen dag en nacht`, G.glasDekking(naam, 0.5) > V.dag && G.glasDekking(naam, 0.5) < V.nacht);
}
check('getint is donkerder dan standaard, donker dichter dan getint', T.dag > S.dag && D.dag > T.dag);
check('daglicht NaN telt als dag', G.glasDekking('standaard', NaN) === S.dag);
let prev = 0;
for (let k = 0; k <= 1.001; k += 0.1) { const o = G.glasDekking('standaard', 1, k); check(`schade ${k.toFixed(1)}: dekking stijgt niet terug`, o >= prev - 1e-9); check(`schade ${k.toFixed(1)}: onder de grens`, o <= G.DAMAGED_GLASS_MAX_OPACITY + 1e-9); prev = o; }
check('beschadigd glas is donkerder dan heel glas', G.glasDekking('standaard', 1, 1) > S.dag + 0.2);
check('daglichtstap: rond op 0,1', G.glasDaglicht(0.43) === 0.4 && G.glasDaglicht(2) === 1 && G.glasDaglicht(-1) === 0);
const vv = (model, fl = {}) => Object.assign(new Vehicle(0, 0, 0, model), fl);
check('variant: gewone auto is standaard', G.glasVariant(vv({ name: 'sedan', len: 4.3, wid: 1.8, color: '#445566' })) === 'standaard');
check('variant: bestelbus getint', G.glasVariant(vv({ name: 'van', len: 5, wid: 2, color: '#ddd' })) === 'getint');
check('variant: ambulance getint', G.glasVariant(vv({ name: 'van', len: 5.6, wid: 2, color: '#f1d21c' }, { isAmbulance: true })) === 'getint');
check('variant: geldwagen donker', G.glasVariant(vv({ name: 'cashvan', len: 5, wid: 2, color: '#eee' })) === 'donker');
check('variant: taxi, politie en bus standaard', ['taxi', 'police', 'bus'].every((m) => G.glasVariant(vv({ name: m, len: 4.5, wid: 1.8, color: '#fff' })) === 'standaard'));

// 2. de gebouwde voertuigen: de waarden per variant zijn gedeeld, het aantal materialen per voertuig is niet gestegen
const types = [
  [{ name: 'hatch', len: 3.8, wid: 1.7, color: '#c7c9cc' }, {}], [{ name: 'sedan', len: 4.3, wid: 1.8, color: '#4a4d52' }, {}], [{ name: 'suv', len: 4.7, wid: 1.95, color: '#23262a' }, {}],
  [{ name: 'taxi', len: 4.6, wid: 1.8, color: '#e8c93a' }, { isTaxi: true }], [{ name: 'van', len: 5, wid: 2, color: '#d9d9d9' }, {}],
  [{ name: 'van', len: 5.6, wid: 2, color: '#f1d21c' }, { isAmbulance: true }], [{ name: 'cashvan', len: 5, wid: 2, color: '#e8e6e0' }, {}],
  [{ name: 'truck', len: 8.5, wid: 2.5, color: '#e8e6e0' }, {}], [{ name: 'bus', len: 11.2, wid: 2.55, trailer: 6.8, color: '#132a44' }, { isBus: true }],
];
const waarden = new Set();
const meshes = [];
for (const [model, fl] of types) {
  const v = vv(model, fl), mesh = buildVehicleMesh(v);
  const m = (mesh.userData.body || mesh.userData.deurBody).material[1];
  const variant = G.glasVariant(v);
  check(`${model.name}${fl.isAmbulance ? '/ambulance' : ''}: glas transparant en schrijft geen diepte`, m.transparent === true && m.depthWrite === false);
  check(`${model.name}: dekking is die van de variant (${variant})`, Math.abs(m.opacity - G.GLAS_VARIANTEN[variant].dag) < 1e-9, String(m.opacity));
  check(`${model.name}: geen alphaTest (geen gaten of z-fighting)`, !(m.alphaTest > 0));
  waarden.add(`${m.opacity.toFixed(3)}|${m.color.getHex()}`);
  meshes.push([v, mesh]);
}
check('hooguit drie waarden voor negen voertuigen (een per variant)', waarden.size <= 3, [...waarden].join(' '));
const mats = (mesh) => { const s = new Set(); mesh.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) s.add(m); }); return s.size; };
check('hatch: niet meer materialen dan voor de wijziging (11)', mats(meshes[0][1]) <= 11, String(mats(meshes[0][1])));

// 3. dag en nacht in het spel (syncCabins): 's nachts dichter, terug bij daglicht, schade telt mee, een wrak houdt zijn open glas
const [v0, m0] = meshes[1];
const mp = new Map([[v0.id, m0]]);
const gl = m0.userData.body.material[1], l1 = m0.userData.lods.m1.material[1];
C.syncCabins({ vehicles: [v0] }, mp, 0, 0, 0);
check('nacht: het glas is dichter', Math.abs(gl.opacity - S.nacht) < 1e-9, String(gl.opacity));
check('nacht: ook de lichtere LOD volgt', Math.abs(l1.opacity - gl.opacity) < 1e-9);
C.syncCabins({ vehicles: [v0] }, mp, 0, 0, 1);
check('dag: het glas is weer helder', Math.abs(gl.opacity - S.dag) < 1e-9, String(gl.opacity));
const op = gl.opacity;
C.syncCabins({ vehicles: [v0] }, mp, 0, 0, 1);
check('geen wijziging bij dezelfde daglichtstap', gl.opacity === op);
v0.damage = { glass: 1 };
C.syncCabins({ vehicles: [v0] }, mp, 0, 0, 1);
check('schade: donkerder maar onder de grens', gl.opacity > S.dag + 0.2 && gl.opacity <= G.DAMAGED_GLASS_MAX_OPACITY + 1e-9, String(gl.opacity));
v0.damage = null;
C.syncCabins({ vehicles: [v0] }, mp, 0, 0, 1);
check('schade hersteld: weer helder', Math.abs(gl.opacity - S.dag) < 1e-9, String(gl.opacity));
const vw = vv({ name: 'sedan', len: 4.3, wid: 1.8, color: '#4a4d52' }, { wrecked: true });
const mw = buildVehicleMesh(vw);
C.syncCabins({ vehicles: [vw] }, new Map([[vw.id, mw]]), 0, 0, 0);
const gw = mw.userData.body.material[1];
check('wrak: glas blijft open (doorzichtig, geen dekking van de dag)', gw.opacity <= 0.3, String(gw.opacity));
// verre voertuigen: geen werk
const vf = vv({ name: 'sedan', len: 4.3, wid: 1.8, color: '#4a4d52' }), mf = buildVehicleMesh(vf);
vf.x = 500; C.syncCabins({ vehicles: [vf] }, new Map([[vf.id, mf]]), 0, 0, 0);
check('ver weg (voorbij het bereik): glas blijft ongemoeid', Math.abs(mf.userData.body.material[1].opacity - S.dag) < 1e-9);

// 4. de bron: scene3d geeft het daglicht door, geparkeerde auto's volgen de dag, en geen z-fighting-trucs
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
check('scene3d geeft lightBase.daylight aan syncCabins', /syncCabins\(world, vehicleMeshes, player\.x, player\.y, lightBase\.daylight\)/.test(src('scene3d.js')));
check('parked3d: de gedeelde glasmaterialen volgen de dag', /zetGlasDaglicht\(g, dag, 0\)/.test(src('parked3d.js')));
check('het glas is op de romp vastgelegd: geen eigen programma (geen ShaderMaterial in voertuigglas.js)', !/ShaderMaterial|onBeforeCompile/.test(src('voertuigglas.js')));

// 5. achter de ruit zit geen dichte plaat (#1739): een straal door een achterruit komt pas in de laadruimte iets tegen, en achter
// het zijglas van de bussen zit hooguit een enkele stoel of stijl (de binnenplaat van het deurblad dekte eerder 25 tot 46 % af)
const THREE = await import('three');
const straal = new THREE.Raycaster();
const geraakt = (mesh, van, richting) => { straal.set(new THREE.Vector3(...van), new THREE.Vector3(...richting)); return straal.intersectObject(mesh, true).filter((h) => h.object.visible && !h.object.name.startsWith('lod')); };
for (const [naam, model, fl] of [['bestelbus', { name: 'van', len: 5, wid: 2, color: '#d9d9d9' }, {}], ['geldwagen', { name: 'cashvan', len: 5.2, wid: 2, color: '#e8e6e0' }, {}], ['snackwagen', { name: 'foodtruck', len: 5.4, wid: 2.1, color: '#2f6fb0' }, {}]]) {
  const mesh = buildVehicleMesh(vv(model, fl));
  mesh.updateMatrixWorld(true);
  for (const s of [1, -1]) for (const dy of [-0.15, 0, 0.15]) {
    const hits = geraakt(mesh, [-model.len / 2 - 2, 1.68 + dy, s * model.wid / 4], [1, 0, 0]);
    const glas = hits.find((h) => h.face.materialIndex === 1), dicht = hits.find((h) => h.face.materialIndex !== 1);
    check(`${naam}: achterruit ${s} (${dy}) heeft glas met ruimte erachter`, !!glas && !!dicht && dicht.point.x > glas.point.x + 1, dicht ? dicht.point.x.toFixed(2) : 'niets');
  }
}
for (const [naam, model] of [['midibus', { name: 'midibus', len: 8, wid: 2.4, color: '#132a44' }], ['streekbus', { name: 'bus', solo: true, len: 12, wid: 2.55, color: '#132a44' }]]) {
  const mesh = buildVehicleMesh(vv(model, { isBus: true }));
  mesh.updateMatrixWorld(true);
  let glas = 0, dicht = 0;
  for (let x = -model.len / 2 + 0.3; x < model.len / 2 - 0.3; x += 0.1) for (let y = 1.2; y < 2.5; y += 0.1) {
    const hits = geraakt(mesh, [x, y, 4], [0, 0, -1]);
    if (!hits[0] || hits[0].face.materialIndex !== 1) continue;
    glas++;
    const achter = hits.find((h) => h.face.materialIndex !== 1);
    if (achter && achter.point.z > -(model.wid / 2 - 0.2)) dicht++;
  }
  check(`${naam}: achter het zijglas hooguit 8 % iets dichts`, glas > 200 && dicht / glas < 0.08, `${dicht}/${glas}`);
}

console.log(bad ? `${bad} van ${n} mislukt` : `voertuig_ruiten_test: alles goed (${n} controles)`);
process.exit(bad ? 1 : 0);
