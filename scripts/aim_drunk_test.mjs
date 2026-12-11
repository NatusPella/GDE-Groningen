// Mikhulp, vizier en dronken zijn (G2, #1460: hier was geen test voor). Puur: een nepwereld, three via de mock, een DOM-stub.
//   scopeaim.js: het oog en het schot van het jachtgeweer liggen op dezelfde lijn, zodat het schot onder het vizier landt.
//   aimassist.js aimFireAngle: zonder doel of met de mikhulp uit gaat het schot recht; een doel vlak naast het vizier buigt het
//     hooguit HIP_BEND (0,07 rad); een kogel gaat nooit naar een doel achter je.
//   drunk.js: drinken stapelt tot 1, houdt 25 s vast en zakt daarna; Instellingen "Dronken effecten" Uit zet het effect op 0;
//     een respawn maakt je nuchter; sturen en lopen wijken alleen af als je dronken bent.
// Samen spelen: alle drie zijn van de speler achter dit scherm (hoofdspeler); niets gaat over het net.
//   node scripts/aim_drunk_test.mjs
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REGISTER = new URL('./lib/threemock_register.mjs', import.meta.url).href;
if (!process.env.GDE_THREEMOCK) {
  const r = spawnSync(process.execPath, ['--import', REGISTER, fileURLToPath(import.meta.url)], { stdio: 'inherit', env: { ...process.env, GDE_THREEMOCK: '1' } });
  process.exit(r.status === null ? 1 : r.status);
}

const store = new Map();
const BLOCKED = new Set(['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']);
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { if (BLOCKED.has(k)) return; store.set(k, String(v)); }, // gde-settings e.d. nooit bewaren (setSetting schrijft 200 ms later)
  removeItem: (k) => { store.delete(k); },
};

globalThis.document = globalThis.document || {};
(await import('./lib/domstub.mjs')).domStub(); // drunk.js tekent een vignet
globalThis.document.getElementById = () => null;
const assert = (await import('node:assert/strict')).default;
const { scopeEye, scopeShot } = await import('../game/js/scopeaim.js');
const { aimFireAngle } = await import('../game/js/aimassist.js');
const D = await import('../game/js/drunk.js');
const S = await import('../game/js/settings.js');

let n = 0;
const t = (naam, fn) => { fn(); n++; };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

t('vizier: schot vertrekt uit het oog en vliegt langs de kijkrichting', () => {
  const p = { x: 10, y: -4 };
  for (const yaw of [0, 1, -2.5]) {
    const e = scopeEye(p, yaw, 2);
    const s = scopeShot(p, yaw, 2, 80);
    assert.ok(near(e.z, 3.35), 'ooghoogte 1,35 m boven de voeten');
    assert.ok(near(Math.hypot(e.x - p.x, e.y - p.y), 0.35), 'oog 0,35 m voor het gezicht');
    assert.deepEqual([s.x, s.y, s.z], [e.x, e.y, e.z]);
    assert.ok(near(Math.atan2(s.vy, s.vx), Math.atan2(Math.sin(yaw), Math.cos(yaw))) && near(Math.hypot(s.vx, s.vy), 80));
  }
});

const MUUR = { bounds: [4, -2, 6, 2], pts: [[4, -2], [6, -2], [6, 2], [4, 2], [4, -2]] };
const wereld = (peds, muren = []) => {
  const player = { x: 0, y: 0, inVehicle: null };
  return { time: 1, player, players: [player], pedestrians: peds, vehicles: [], map: { buildingsNear: () => muren }, wanted: 0 };
};
const ped = (x, y, extra = {}) => ({ x, y, state: 'walk', gz: 0, ...extra });
const wapen = { range: 40, speed: 55 };

t('mikhulp: zonder doel, zonder bereik of uitgezet gaat het schot recht', () => {
  assert.equal(aimFireAngle(wereld([]), 0.3, wapen), 0.3);
  assert.equal(aimFireAngle(wereld([ped(10, 0.5)]), 0, { speed: 55 }), 0, 'een wapen zonder bereik (gooien) buigt niet');
  S.setSetting('autoAim', false);
  assert.equal(S.getSettings().autoAim, false);
  assert.equal(aimFireAngle(wereld([ped(10, 0.5)]), 0, wapen), 0, 'mikhulp uit');
  S.setSetting('autoAim', true);
});

t('mikhulp: een doel vlak naast het vizier buigt het schot, hooguit 0,07 rad', () => {
  const klein = aimFireAngle(wereld([ped(10, 0.3)]), 0, wapen); // ongeveer 0,03 rad naast
  assert.ok(near(klein, Math.atan2(0.3, 10), 1e-6), 'buigt precies naar het doel: ' + klein);
  const groot = aimFireAngle(wereld([ped(10, 1.2)]), 0, wapen); // ongeveer 0,12 rad naast: in de kegel, maar de buiging is begrensd
  assert.ok(near(groot, 0.07, 1e-9), 'begrensd op 0,07: ' + groot);
  assert.equal(aimFireAngle(wereld([ped(-10, 0)]), 0, wapen), 0, 'een doel achter je telt niet');
  assert.equal(aimFireAngle(wereld([ped(10, 0.3, { state: 'dead' })]), 0, wapen), 0, 'een dode voetganger telt niet');
  assert.equal(aimFireAngle(wereld([ped(60, 1)]), 0, wapen), 0, 'buiten bereik telt niet');
  assert.equal(aimFireAngle(wereld([ped(10, 0.3)], [MUUR]), 0, wapen), 0, 'een doel achter een muur trekt niet');
});

const dw = (extra = {}) => ({ time: 100, drunk: 0, health: 100, paused: false, player: { x: 0, y: 0, inVehicle: null }, pedestrians: [], addMessage() {}, ...extra });

t('dronken: stapelen tot 1, 25 s vasthouden, daarna zakken; respawn maakt nuchter', () => {
  const w = dw();
  w.players = [w.player];
  D.addDrunk(w, 0.6); D.addDrunk(w, 0.6);
  assert.equal(w.drunk, 1, 'nooit boven 1');
  w.time = 120; D.updateDrunk(10, w);
  assert.equal(w.drunk, 1, 'binnen 25 s na het laatste glas zakt het niet');
  w.time = 130; D.updateDrunk(15, w);
  assert.ok(near(w.drunk, 1 - 15 / 150, 1e-9), 'zakt met 1/150 per seconde: ' + w.drunk);
  assert.ok(D.drunkLevel() > 0.8);
  w.pendingRespawn = true; D.updateDrunk(0.1, w);
  assert.equal(w.drunk, 0); assert.equal(D.drunkLevel(), 0);
  w.pendingRespawn = false;
});

t('dronken: Uit in de instellingen zet het effect op 0, nuchter stuurt en loopt recht', () => {
  const w = dw();
  w.players = [w.player];
  assert.equal(D.drunkSteer(w, { speed: 10 }), 0, 'nuchter: geen slinger');
  assert.deepEqual(D.drunkMove(w, { angle: 1 }, 0.016), { angle: 1 }, 'nuchter: lopen recht');
  D.addDrunk(w, 1); D.updateDrunk(0.016, w);
  w.time = 101.3;
  assert.notEqual(D.drunkSteer(w, { speed: 10 }), 0, 'dronken: het stuur slingert');
  assert.equal(D.drunkSteer(w, { speed: 0.5 }), 0, 'stilstaand slingert niets');
  S.setSetting('drunkFx', 'uit'); D.updateDrunk(0.016, w);
  assert.equal(D.drunkLevel(), 0, 'Dronken effecten: Uit');
  assert.equal(D.drunkSteer(w, { speed: 10 }), 0);
  S.setSetting('drunkFx', 'aan');
  D.clearDrunk(w); D.updateDrunk(0.016, w);
  assert.equal(D.drunkLevel(), 0);
});

console.log(`aim_drunk_test: ${n}/5 ok`);
process.exit(0); // setSetting zet een bewaartimer
