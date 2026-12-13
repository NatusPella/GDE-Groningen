// #1418: de modulaire rijder op een motor of schakelbrommer (speler, verkeer en een medespeler bij Samen spelen) zit op het echte zadel,
// met de handen aan de grepen, de voeten op de steunen en de knieen om de tank, niet met de dijen door tank en kuip of de heup onder het
// zadel. De helm zit op het hoofd, niet in de nek of op de rug (de offset van het eigen model op het gedraaide hoofdbot).
//   node scripts/motorrijder_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const S = await import('../game/js/seating3d.js');
const V = await import('../game/js/models3d_vehicles.js');
const P = await import('../game/js/models3d_people.js');
const { needsRiderSync } = await import('../game/js/fatbikerider.js');
const { MOTORBIKE_MODELS, GEARED_MOPED_MODEL } = await import('../game/js/motomodels.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

let fails = 0, n = 0;
const ok = (c, msg, info = '') => { n++; if (!c) { fails++; console.log('FAIL', msg + (info ? ` (${info})` : '')); } };
const f2 = (p) => `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`;

// tank, kuip en motorblok zoals buildMotorbikeGeometry ze tekent: [cx, cy, lengte, hoogte, breedte, draaiing om z]
const BOXES = {
  sport: { tank: [0.16, 0.82, 0.48, 0.2, 0.3, -0.1], kuip: [0.52, 0.76, 0.5, 0.36, 0.34, -0.18], blok: [-0.02, 0.38, 0.44, 0.34, 0.3, 0] },
  naked: { tank: [0.16, 0.82, 0.48, 0.24, 0.28, 0.04], blok: [-0.02, 0.38, 0.44, 0.34, 0.3, 0] },
  enduro: { tank: [0.16, 0.82, 0.48, 0.24, 0.28, 0.04], blok: [-0.02, 0.38, 0.44, 0.34, 0.3, 0] },
  toer: { tank: [0.16, 0.82, 0.48, 0.24, 0.28, 0.04], blok: [-0.02, 0.38, 0.44, 0.34, 0.3, 0] },
  old: { tank: [0.16, 0.82, 0.48, 0.24, 0.28, 0.04], blok: [-0.02, 0.38, 0.44, 0.34, 0.3, 0] },
  geared: { tank: [0.0, 0.62, 0.36, 0.17, 0.24, 0.06], blok: [-0.02, 0.36, 0.3, 0.26, 0.24, 0] },
};
// afstand met teken van punt p tot een gedraaide doos (negatief: erin)
function sd(p, b) {
  const [cx, cy, sx, sy, sz, rz] = b, c = Math.cos(-rz), s = Math.sin(-rz);
  const dx = p.x - cx, dy = p.y - cy, lx = dx * c - dy * s, ly = dx * s + dy * c;
  const q = [Math.abs(lx) - sx / 2, Math.abs(ly) - sy / 2, Math.abs(p.z) - sz / 2];
  return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0);
}

const MODELS = [...Object.entries(MOTORBIKE_MODELS), ['geared', GEARED_MOPED_MODEL]];
for (const [naam, model] of MODELS) {
  const v = { isScooter: true, model: { ...model }, speed: 6 };
  const seat = S.vehicleSeat(v, true), ride = V.motorbikeRide(v.model);
  ok(!!ride && seat.rider && seat.saddle === ride.saddle && !!seat.grip && !!seat.feet, `${naam}: de rijplek heeft zadel, grepen en steunen`, JSON.stringify(seat));
  for (const female of [false, true]) for (const seed of [99, 7, 1234, 5, 77, 31337]) {
    const tag = `${naam} (${female ? 'vrouw' : 'man'} ${seed})`;
    const veh = new THREE.Group(); veh.rotation.y = 0.6; veh.position.set(4, 0.2, -3); veh.userData.vehicleRef = v;
    const m = M.buildModularPerson(seed, { female }); veh.add(m);
    for (let i = 0; i < 3; i++) S.placeSeatedLocal(m, seat, 1 + i * 0.02);
    veh.updateMatrixWorld(true);
    const B = m.userData.qBones, by = m.userData.qIdxBy;
    const at = (nm) => { const p = new THREE.Vector3(); B[by[nm]].getWorldPosition(p); return veh.worldToLocal(p); };
    const hips = at('Hips'), chest = at('Chest');
    ok(Number.isFinite(hips.x + hips.y + chest.y), `${tag}: geldige botstand`);
    // de heup op het zadel (eerst 15 cm eronder: het zadel van het eigen model), niet erboven zwevend
    ok(hips.y > ride.saddle + 0.02 && hips.y < ride.saddle + 0.14, `${tag}: de heup op het zadel`, `heup y ${hips.y.toFixed(2)}, zadel ${ride.saddle}`);
    for (const k of ['L', 'R']) {
      const sz = k === 'R' ? 1 : -1;
      // de handpalm op de greep (de pols HAND_PALM ervoor)
      const w = at('Wrist' + k), g = new THREE.Vector3(ride.grip.x, ride.grip.y, sz * ride.grip.z);
      ok(w.distanceTo(g) < 0.13, `${tag}: hand ${k} aan de greep`, `pols ${f2(w)}, greep ${f2(g)}`);
      // de enkel op de steun
      const ft = at('Foot' + k), pg = new THREE.Vector3(ride.feet.x, ride.feet.y, sz * ride.feet.z);
      ok(ft.distanceTo(pg) < 0.06, `${tag}: voet ${k} op de steun`, `voet ${f2(ft)}, steun ${f2(pg)}`);
      // de dij en het scheenbeen: hun hartlijn niet in tank, kuip of motorblok, de knie naast de tank
      const knee = at('LowerLeg' + k), up = at('UpperLeg' + k);
      let diep = Infinity, waar = '';
      for (const [a, b] of [[up, knee], [knee, ft]]) for (let t = 0.15; t <= 1.001; t += 0.05) {
        const p = a.clone().lerp(b, t);
        for (const [bn, box] of Object.entries(BOXES[naam])) { const d = sd(p, box); if (d < diep) { diep = d; waar = bn + ' bij ' + f2(p); } }
      }
      ok(diep > 0.005, `${tag}: been ${k} niet door tank, kuip of blok`, `${(diep * 100).toFixed(1)} cm, ${waar}`);
      ok(Math.abs(knee.z) > BOXES[naam].tank[4] / 2 + 0.03 || knee.y < BOXES[naam].tank[1] - BOXES[naam].tank[3] / 2 - 0.05, `${tag}: knie ${k} naast de tank`, f2(knee));
      ok(Math.sign(knee.z) === sz, `${tag}: knie ${k} aan zijn eigen kant`);
    }
    // de borst niet in tank of kuip
    for (const [bn, box] of Object.entries(BOXES[naam])) ok(sd(chest, box) > 0.08, `${tag}: borst niet in ${bn}`, f2(chest));
    // een sportmotor: voorover over de tank; een oude motor: rechtop
    const lean = Math.atan2(chest.x - hips.x, chest.y - hips.y);
    if (naam === 'sport') ok(lean > 0.45, `${tag}: voorover op de sportmotor`, `${(lean * 57.3).toFixed(0)} graden`);
    if (naam === 'old') ok(lean < 0.45, `${tag}: rechtop op de oude motor`, `${(lean * 57.3).toFixed(0)} graden`);
  }
}

// de helm op een modulaire mens: op het hoofd (boven de nek, voor de rug), niet in de nek of op de rug; ook na een andere houding
for (const female of [false, true]) for (const seed of [3, 42, 808]) {
  const tag = `helm (${female ? 'vrouw' : 'man'} ${seed})`;
  const v = { isScooter: true, model: { ...MOTORBIKE_MODELS.sport }, speed: 4 };
  const veh = new THREE.Group(); veh.userData.vehicleRef = v;
  const m = M.buildModularPerson(seed, { female }); veh.add(m);
  // eerst een rijhouding (het hoofd gekanteld), dan de helm: hij moet toch recht op het hoofd komen
  for (let i = 0; i < 3; i++) S.placeSeatedLocal(m, S.vehicleSeat(v, true), 1 + i * 0.02);
  const wrap = V.attachHelmet(m, 0xe8e6e0);
  ok(!!wrap && m.userData.helmet === wrap && wrap.parent === m.userData.head, `${tag}: de helm hangt aan het hoofd`);
  veh.updateMatrixWorld(true);
  const B = m.userData.qBones, by = m.userData.qIdxBy;
  const at = (nm) => { const p = new THREE.Vector3(); B[by[nm]].getWorldPosition(p); return veh.worldToLocal(p); };
  const shell = wrap.children[0], c = new THREE.Vector3(); shell.getWorldPosition(c); veh.worldToLocal(c);
  const head = at('Head'), neck = at('Neck'), chest = at('Chest');
  ok(c.y > head.y + 0.05, `${tag}: de helm boven het hoofdbot`, `helm ${f2(c)}, hoofd ${f2(head)}`);
  ok(c.y > neck.y + 0.12 && c.y > chest.y + 0.25, `${tag}: niet in de nek of op de rug`, `helm ${f2(c)}, nek ${f2(neck)}`);
  ok(Math.abs(c.z) < 0.05, `${tag}: midden op het hoofd`, f2(c));
  // het vizier (+x van de helm) kijkt naar voren, in de richting waarin het hoofd kijkt
  const fwd = new THREE.Vector3(1, 0, 0).transformDirection(shell.matrixWorld);
  const headFwd = new THREE.Vector3().subVectors(c, at('Neck')).setY(0);
  ok(fwd.x > 0.6, `${tag}: het vizier naar voren`, f2(fwd));
  void headFwd;
  // de helm gaat weer af
  m.userData.head.remove(m.userData.helmet); m.userData.helmet = null;
  ok(!m.userData.head.children.includes(wrap), `${tag}: de helm gaat weer af`);
}

// het verkeer: een motor of brommer van een ander zet zijn modulaire rijder net als een fiets (scene3d.js, needsRiderSync)
ok(needsRiderSync({ isScooter: true, model: { motorbike: 'sport' } }, 20), 'een motor in het verkeer zet zijn rijder dichtbij');
ok(needsRiderSync({ isScooter: true, model: { moped: true, geared: true } }, 20), 'een schakelbrommer ook');
ok(!needsRiderSync({ isScooter: true, model: { motorbike: 'sport' } }, 80), 'ver weg niet');
ok(!needsRiderSync({ isScooter: true, model: {} }, 10), 'een step niet (staat, eigen houding)');
P.setModularPlayerLooks(true);
{
  const v = { id: 9, isScooter: true, model: { ...MOTORBIKE_MODELS.naked }, x: 0, y: 0, angle: 0, speed: 5 };
  const mesh = V.buildVehicleMesh(v);
  const rider = mesh.children.find((c) => c.userData && c.userData.qRig);
  ok(!!rider, 'de eigen rijder van een motor is een modulaire mens (zoals in het spel)');
  if (rider) {
    ok(!!rider.userData.helmet && rider.userData.helmet.name === 'helmet-frame', 'de rijder heeft een helm op maat van het modulaire hoofd');
    ok(S.syncBikeRiderPedals(mesh, v, 1), 'syncBikeRiderPedals zet een motorrijder');
    mesh.updateMatrixWorld(true);
    const p = new THREE.Vector3(); rider.userData.qBones[rider.userData.qIdxBy.Hips].getWorldPosition(p); mesh.worldToLocal(p);
    ok(p.y > 0.86, 'de verkeersrijder zit op het zadel', f2(p));
  }
}
P.setModularPlayerLooks(false);

console.log(`motorrijder: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
