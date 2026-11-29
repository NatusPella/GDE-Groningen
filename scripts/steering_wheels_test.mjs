// De voorwielen sturen mee (29-11): voor elk voertuigtype met wielen bestaat een stuurgroep, het wiel draait om de
// verticale as de goede kant op (zoals de Vehicle zelf draait), de rolas blijft horizontaal en de uitslag is redelijk
// (ca. 25-35 graden stilstaand, kleiner bij snelheid). Pure geometrie op de echte voertuigmodellen, geen browser.
//   node scripts/steering_wheels_test.mjs   (eenmalig: cd desktop && npm run stage; three in desktop/vendor-cache)
import './node3d.mjs';
const THREE = await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh, updateVehicleWheelSpin, wheelSteerAngle } = await import('../game/js/models3d_vehicles.js');
const VM = await import('../game/js/vehicle.js');
const { Vehicle } = VM;
const { carModel, applyFleetFlags, MIDIBUS_MODEL } = await import('../game/js/trafficfleet.js');
const { MOTORBIKE_MODELS, GEARED_MOPED_MODEL } = await import('../game/js/motomodels.js');
const PR = await import('../game/js/propregister.js');
const { syncVoertuigBediening } = await import('../game/js/voertuigbediening.js');
const { tekensnelheid } = await import('../game/js/coopentities3d.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const deg = (r) => (r * 180) / Math.PI;

// --- de pure hoekfunctie ---
check('hoek: stilstaand rechts is 25-35 graden de ene kant', deg(Math.abs(wheelSteerAngle(1, 0))) >= 25 && deg(Math.abs(wheelSteerAngle(1, 0))) <= 35);
check('hoek: links en rechts zijn elkaars spiegel', wheelSteerAngle(0.6, 7) === -wheelSteerAngle(-0.6, 7) && wheelSteerAngle(1, 0) * wheelSteerAngle(-1, 0) < 0);
check('hoek: recht vooruit is nul', wheelSteerAngle(0, 12) === 0);
check('hoek: bij snelheid kleiner, maar nog zichtbaar (>8 graden)', Math.abs(wheelSteerAngle(1, 30)) < Math.abs(wheelSteerAngle(1, 0)) && deg(Math.abs(wheelSteerAngle(1, 30))) > 8);
check('hoek: achteruit telt als snelheid', wheelSteerAngle(1, -10) === wheelSteerAngle(1, 10));
check('hoek: NaN en te grote stand geven geen NaN', wheelSteerAngle(NaN, NaN) === 0 && Math.abs(wheelSteerAngle(9, 0)) === Math.abs(wheelSteerAngle(1, 0)));

// --- de voertuigen ---
const cases = [];
const add = (naam, model, flags = {}, verwacht = 'sturen') => cases.push({ naam, model, flags, verwacht });
for (const k of ['hatch', 'sedan', 'wagon', 'van', 'sport', 'suv', 'roestbak', 'elektrisch', 'tokkie', 'taxi', 'delivery', 'cashvan', 'truck', 'newsvan', 'ambulance']) {
  const model = carModel(k, () => 0.3);
  const f = {}; const probe = { }; applyFleetFlags(probe, k); Object.assign(f, { isTaxi: probe.isTaxi, isAmbulance: probe.isAmbulance, isCashVan: probe.isCashVan, isNewsVan: probe.isNewsVan });
  add('verkeer ' + k, model, f);
}
add('politie', VM.POLICE_MODEL, { isPolice: true });
add('snackwagen', VM.FOODTRUCK_MODEL);
add('held-auto', VM.HERO_CAR_MODEL, { isHeroCar: true });
add('midibus', MIDIBUS_MODEL, { isBus: true });
add('stadsbus (gelede)', VM.TRAFFIC_MODELS().find((m) => m.name === 'bus'), { isBus: true });
add('bus zonder aanhanger', { ...VM.TRAFFIC_MODELS().find((m) => m.name === 'bus'), trailer: 0, len: 11.2 }, { isBus: true });
add('tractor', VM.TRACTOR_MODEL);
add('quad', VM.QUAD_MODEL);
for (const [k, m] of Object.entries(VM.MACHINE_MODELLEN)) add('machine ' + k, m);
for (const [k, m] of Object.entries(MOTORBIKE_MODELS)) add('motor ' + k, m, { isScooter: true });
add('brommer met versnelling', GEARED_MOPED_MODEL, { isScooter: true });
add('bakfiets', { ...VM.TRAFFIC_MODELS().find((m) => m.name === 'bike' && !m.fat), cargo: 'kist' }, { isBike: true });
// fiets, step en brommer: het voorwiel én de stuurstang worden samen gezet door voertuigbediening.js (dichtbij)
add('fiets', VM.TRAFFIC_MODELS().find((m) => m.name === 'bike' && !m.fat), { isBike: true }, 'bediening');
add('step', VM.TRAFFIC_MODELS().find((m) => m.name === 'scooter' && !m.moped), { isScooter: true }, 'bediening');
add('brommer', VM.MOPED_MODEL, { isScooter: true }, 'bediening');
for (const [k, e] of Object.entries(PR.VOERTUIG_REGISTER)) {
  if (!e.model) continue;
  const f = {}; for (const [a, b] of Object.entries(e)) if (/^is[A-Z]/.test(a)) f[a] = b;
  add('register ' + k, e.model, f);
}

const maak = (c) => {
  const v = Object.assign(new Vehicle(0, 0, 0, c.model), c.flags);
  return { v, mesh: buildVehicleMesh(v) };
};
const dirAs = (w) => { // de wereldrichting van de rolas (lokaal z) en de rijrichting (lokaal x) van een wiel
  const e = w.matrixWorld.elements;
  const as = new THREE.Vector3(e[8], e[9], e[10]).normalize();
  // de rijrichting volgt uit de as (omhoog x as), niet uit lokaal x: dat draait met het rollen mee
  return { as, voor: new THREE.Vector3(as.z, 0, -as.x).normalize() };
};

for (const c of cases) {
  check(c.naam + ': model bestaat', !!c.model);
  if (!c.model) continue;
  const { v, mesh } = maak(c);
  const ud = mesh.userData;
  check(c.naam + ': heeft wielen', Array.isArray(ud.wheels) && ud.wheels.length >= 2, String(ud.wheels && ud.wheels.length));
  if (!ud.wheels) continue;
  if (c.verwacht === 'bediening') {
    // dichtbij zet voertuigbediening het voorwiel; dan stuurt het mee
    const world = { vehicles: [v] };
    v.x = 100; v.y = 100; v.steer = 1;
    const meshes = new Map([[v.id, mesh]]);
    for (let i = 0; i < 30; i++) { updateVehicleWheelSpin(mesh, 3, 1 / 60, 1); syncVoertuigBediening(world, meshes, 100, 100, 1 / 60); }
    check(c.naam + ': dichtbij stuurt het voorwiel', !!ud.frontWheels && Math.abs(ud.frontWheels[0].rotation.y) > 0.3);
    continue;
  }
  const fw = ud.frontWheels;
  check(c.naam + ': heeft een stuurgroep (frontWheels)', Array.isArray(fw) && fw.length >= 1);
  if (!fw || !fw.length) continue;
  check(c.naam + ': stuurwielen zijn wielen van dit voertuig', fw.every((w) => ud.wheels.includes(w)));
  check(c.naam + ': niet alle wielen sturen', fw.length < ud.wheels.length);
  const vierwieler = ud.wheels.length >= 4;
  if (vierwieler) {
    const zs = fw.map((w) => Math.sign(w.position.z)).sort();
    check(c.naam + ': een stuurwiel links en een rechts', zs[0] === -1 && zs[zs.length - 1] === 1, zs.join());
  }
  // de voorste as (de maaidorser stuurt met de achterwielen)
  const xs = ud.wheels.map((w) => w.position.x);
  const xStuur = c.model.name === 'maaidorser' ? Math.min(...xs) : Math.max(...xs);
  check(c.naam + ': de stuurwielen zitten op de stuuras', fw.every((w) => Math.abs(w.position.x - xStuur) < 0.06));
  // draaien: rechts (+1) en links (-1), stilstaand en rollend
  const maxHoek = deg(Math.abs(wheelSteerAngle(1, 0, ud.steerMax || undefined)));
  check(c.naam + ': volle uitslag stilstaand is redelijk (12-35 graden)', maxHoek >= 12 && maxHoek <= 35, maxHoek.toFixed(1));
  for (const stuur of [1, -1]) {
    for (let i = 0; i < 90; i++) updateVehicleWheelSpin(mesh, 0, 1 / 60, stuur);
    const rot = fw.map((w) => w.rotation.y);
    check(c.naam + ': stuur ' + stuur + ' zet beide wielen even ver (rotatie om y)', rot.every((r) => Math.abs(r - rot[0]) < 1e-6) && Math.abs(Math.abs(rot[0]) - Math.abs(wheelSteerAngle(1, 0, ud.steerMax || undefined))) < 0.02, rot.join());
    check(c.naam + ': stuur ' + stuur + ' draait de goede kant (links tegengesteld aan rechts)', Math.sign(rot[0]) === -stuur, String(rot[0]));
  }
  // de rolas blijft horizontaal en het wiel rolt door onder het sturen; de wereldkant klopt met wat de Vehicle doet
  for (const stuur of [1, -1]) {
    const hoek = 0.7;
    const sim = Object.assign(new Vehicle(0, 0, hoek, { maxSpeed: 30, accel: 8, brake: 15, turnRate: 2.5, ...c.model }), c.flags);
    sim.speed = 8; sim.driver = 'player';
    const a0 = sim.angle;
    for (let i = 0; i < 20; i++) sim.applyControls(1 / 60, 0.2, stuur, 0);
    const gier = Math.sign(sim.angle - a0); // + = hoek neemt toe
    mesh.rotation.y = -hoek; // zoals scene3d.js: de romp draait met -angle om y
    mesh.rotation.order = 'YZX';
    for (let i = 0; i < 90; i++) updateVehicleWheelSpin(mesh, 8, 1 / 60, stuur);
    mesh.updateMatrixWorld(true);
    const w = fw[0], rol0 = w.rotation.z;
    const { as, voor } = dirAs(w);
    check(c.naam + ': rolas blijft horizontaal bij sturen', Math.abs(as.y) < 1e-6, as.y.toFixed(6));
    // de rijrichting van het wiel in wereldkaart (x, y = z van three) tegenover de romp: draait het wiel mee met de gier?
    const romp = new THREE.Vector3(Math.cos(hoek), 0, Math.sin(hoek));
    const wielHoek = Math.atan2(voor.z, voor.x) - Math.atan2(romp.z, romp.x);
    const wielDraai = Math.sign(Math.atan2(Math.sin(wielHoek), Math.cos(wielHoek)));
    check(c.naam + ': wiel draait de kant van de gier (stuur ' + stuur + ')', gier === wielDraai && gier === stuur, `gier ${gier} wiel ${wielDraai}`);
    updateVehicleWheelSpin(mesh, 8, 1 / 60, stuur);
    check(c.naam + ': wiel rolt door onder het sturen', w.rotation.z !== rol0);
    check(c.naam + ': Euler-volgorde YZX (sturen buiten, rollen binnen)', w.rotation.order === 'YZX');
  }
  // bij snelheid kleiner
  for (let i = 0; i < 90; i++) updateVehicleWheelSpin(mesh, 25, 1 / 60, 1);
  check(c.naam + ': bij 90 km/u een kleinere uitslag dan stilstaand', Math.abs(fw[0].rotation.y) < Math.abs(wheelSteerAngle(1, 0, ud.steerMax || undefined)) - 0.05, String(fw[0].rotation.y));
  // en terug naar rechtdoor
  for (let i = 0; i < 90; i++) updateVehicleWheelSpin(mesh, 5, 1 / 60, 0);
  check(c.naam + ': recht vooruit zet de wielen recht', fw.every((w) => Math.abs(w.rotation.y) < 0.01));
  // geen wiel dat niet stuurt draait om y
  check(c.naam + ': de andere wielen blijven recht', ud.wheels.filter((w) => !fw.includes(w)).every((w) => w.rotation.y === 0));
}

// --- Samen spelen: de gast leidt de hoek uit de stuurstand van de snapshot (stuur) en de snelheid af; zonder snapshot-snelheid
//     valt de snelheid terug op de verplaatsing (tekensnelheid), dus ook een voertuig dat de host verzet toont zijn sturen.
{
  const c = cases.find((x) => x.naam === 'verkeer truck');
  const { mesh } = maak(c);
  const ud = {};
  check('gast: gemelde snelheid wordt gebruikt', tekensnelheid(ud, 0, 0, 0, 7, 0.05) === 7);
  for (let i = 0; i < 60; i++) updateVehicleWheelSpin(mesh, tekensnelheid(ud, 0, 0, 0, 7, 1 / 60), 1 / 60, -0.8);
  check('gast: de vrachtwagen stuurt links uit de snapshot-stand', mesh.userData.frontWheels[0].rotation.y > 0.2, String(mesh.userData.frontWheels[0].rotation.y));
}

console.log(bad ? `${bad} van ${n} controles mislukt` : `OK: ${n} controles over ${cases.length} voertuigen`);
process.exit(bad ? 1 : 0);
