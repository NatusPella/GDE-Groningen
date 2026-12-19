// golf4-g1 (audit voertuigen B2, B3, B21): one speeding margin, the sign beside the meter, offences for a guest at the wheel, the siren exemption.
//   node scripts/speedlimit_offences_test.mjs
import { limitKmh, limitSign, limitRoad, SPEED_MARGIN_KMH } from '../game/js/speedlimit.js';
import { guestOffences, gastVerkeersboete, OFFENCE_KINDS, OFFENCE_FINE, speedingBy } from '../game/js/offences.js';
import { SPEED_MARGIN_KMH as CAMERA_MARGIN } from '../game/js/flitspaalrules.js';
import { exempt, sirenExempt } from '../game/js/trafficlaw.js';

let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };

// B3: one margin for the agent and the camera, and the sign shows the road's own limit on 5 km/h steps
ok(SPEED_MARGIN_KMH === CAMERA_MARGIN, 'camera and agent share one margin');
ok(speedingBy(19, 30) && !speedingBy(14, 30), 'the agent fines above the shared margin only');
// #1460: the sign is the road's legal limit (roadrules.js: the tag, else the NL default), no longer the AI's class speed times 3.6
const R50 = { cat: 'normal', type: 'tertiary', vmax: 50 };
ok(limitKmh(R50) === 50 && limitKmh({ cat: 'normal', type: 'residential' }) === 30 && limitKmh({ cat: 'normal', type: 'residential', speed: 11 }) === 30 && limitKmh(null) === 0, 'sign number from the road');
ok(limitKmh({ cat: 'cycle', type: 'cycleway' }) === 0 && limitKmh({ cat: 'normal', type: 'weird', speed: 2 }) === 0, 'a road without a believable limit shows no sign');
ok(limitKmh({ cat: 'major', type: 'secondary' }, { builtUp: false }) === 80 && limitKmh({ cat: 'major', type: 'secondary' }, { builtUp: true }) === 50, 'the built-up area decides the default');
ok(limitSign({ speedMs: 10, road: R50 }).state === 'ok', 'under the limit: ok');
ok(limitSign({ speedMs: 70 / 3.6, road: R50 }).state === 'over', 'over the limit inside the margin: nobody fines yet');
ok(limitSign({ speedMs: 100 / 3.6, road: R50 }).state === 'boete', 'over the margin: fine');
ok(!limitSign({ speedMs: 5, road: R50, mode: 'fiets' }).show, 'a bike has no sign');
ok(limitSign({ speedMs: 100 / 3.6, road: R50, exempt: true }).state === 'ok', 'an exempt vehicle is never red');
const lr = { t: 0 }; let calls = 0; const find = () => { calls++; return R50; };
limitRoad(lr, 0.1, find, 0, 0); limitRoad(lr, 0.1, find, 0, 0); ok(calls === 1, 'the road lookup runs four times a second');

// B21: the exemption is the siren, not the car
const w0 = { player: { x: 0, y: 0 }, players: undefined, health: 100 };
ok(sirenExempt({ isPolice: true, sirenOn: true }) && !sirenExempt({ isPolice: true }) && !sirenExempt({ sirenOn: true }) && !sirenExempt({ isBus: true }), 'only a police car or ambulance with its lights on is exempt');
ok(typeof exempt === 'function', 'exempt exported');

// B2: a guest at the wheel is fined by the host's agent, once per pause, and pays himself
const road = { cat: 'major', type: 'primary', vmax: 50, speed: 13.9, width: 6, pts: [[-50, 0], [500, 0]] };
const mk = () => {
  const car = { speed: 100 / 3.6, x: 30, y: 0, angle: 0, coopBestuurder: 2 };
  const sent = [];
  return { car, sent, w: {
    time: 100, money: 500, health: 100, wanted: 0, addMessage: () => {}, map: { roadsNear: () => [road] },
    player: { x: 30, y: 0 }, vehicles: [car], pedestrians: [{ isCop: true, x: 40, y: 5, state: 'wander' }],
    coopNet: { role: 'host' }, coopRijders: { 2: { slot: 2, v: car } },
    coopVerkeersboete: (slot, kind) => sent.push({ slot, kind }),
  } };
};
let { car, sent, w } = mk();
let total = 0;
for (let i = 0; i < 40; i++) { car.x += 0.5; total += guestOffences(0.1, w, {}).length; w.time += 0.1; }
ok(sent.length === 1 && sent[0].slot === 2 && sent[0].kind === 'teHard', 'the guest speeding is reported once to that guest');
ok(w.money === 500, 'the host pays nothing for the guest');
({ car, sent, w } = mk()); w.pedestrians = [];
for (let i = 0; i < 40; i++) { car.x += 0.5; guestOffences(0.1, w, {}); w.time += 0.1; }
ok(sent.length === 0, 'no agent near: no fine');
({ car, sent, w } = mk()); car.isPolice = true; car.sirenOn = true;
for (let i = 0; i < 40; i++) { car.x += 0.5; guestOffences(0.1, w, {}); w.time += 0.1; }
ok(sent.length === 0, 'a guest in a police car with the siren on is exempt');
({ car, sent, w } = mk()); w.coopNet = { role: 'client' };
for (let i = 0; i < 40; i++) { car.x += 0.5; guestOffences(0.1, w, {}); w.time += 0.1; }
ok(sent.length === 0, 'a guest\'s own game never fines other guests');
// two guests have their own pause and counters
({ car, sent, w } = mk()); const car2 = { ...car, y: 0.5, coopBestuurder: 3 }; w.coopRijders[3] = { slot: 3, v: car2 };
for (let i = 0; i < 40; i++) { car.x += 0.5; car2.x += 0.5; guestOffences(0.1, w, {}); w.time += 0.1; }
ok(sent.filter((s) => s.slot === 2).length === 1 && sent.filter((s) => s.slot === 3).length === 1, 'every guest has his own pause');
// the guest side
ok(OFFENCE_KINDS.join() === Object.keys(OFFENCE_FINE).join(), 'wire kinds index the fine table');
const gw = { money: 300, health: 100, addMessage: () => {} };
ok(gastVerkeersboete(gw, 'bestaatniet') === 0 && gw.money === 300, 'an unknown kind costs nothing');
const paid = gastVerkeersboete(gw, 'roodLicht');
ok(paid > 0 && gw.money < 300, 'the guest pays from his own money');
import { readFileSync } from 'node:fs';
const hud = readFileSync(new URL('../game/js/hud_panel.js', import.meta.url), 'utf8');
ok(hud.includes('limitSign(') && /sp-limiet/.test(hud), 'the HUD shows the limit sign beside the meter (source scan)');
console.log(`speedlimit_offences_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
