// golf4-g1 (audit voertuigen B8): signals count: a sharp turn without a signal gets an agent's word (no fine), hazard lights give room.
//   node scripts/signalcheck_test.mjs
import { signalTick, hazardRoom, HAZARD_ROOM } from '../game/js/signalcheck.js';
import { updateOffences, resetOffences, OFFENCE_FINE } from '../game/js/offences.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };

// a 90 degree turn over 2 s at 8 m/s
const turn = (signal, speed = 8) => {
  const s = {}, v = { angle: 0, speed, indicator: null }; let hit = 0, t = 0;
  signalTick(s, 0.05, v, t);
  for (let i = 0; i < 40; i++) { t += 0.05; v.angle += (Math.PI / 2) / 40; if (signal && i === 0) v.indicator = 'left'; if (signalTick(s, 0.05, v, t)) hit++; }
  return hit;
};
ok(turn(false) === 1, 'a junction turn without a signal is noticed once');
ok(turn(true) === 0, 'with a signal: nothing');
ok(turn(false, 1) === 0, 'at a walking pace it is no turn');
const bend = (() => { const s = {}, v = { angle: 0, speed: 14 }; let hit = 0, t = 0; signalTick(s, 0.05, v, 0); for (let i = 0; i < 400; i++) { t += 0.05; v.angle += 0.004; if (signalTick(s, 0.05, v, t)) hit++; } return hit; })();
ok(bend === 0, 'a long gentle bend in the road is not a turn');
ok(hazardRoom({ indicator: 'hazard' }) === HAZARD_ROOM && hazardRoom({ indicator: 'left' }) === 1 && hazardRoom(null) === 1, 'hazard lights give traffic more room');
ok(readFileSync(new URL('../game/js/vehicle/traffic.js', import.meta.url), 'utf8').includes('hazardRoom(o)'), 'the following rule of the traffic uses it (source scan)');

// in the offences: the word costs nothing and gives no star
ok(OFFENCE_FINE.zonderKnipper === 0, 'no fine for a missing signal');
const msgs = [];
const road = { type: 'primary', speed: 13.9, width: 6, pts: [[-50, 0], [500, 0]] };
const car = { speed: 8, x: 30, y: 0, angle: 0 };
const w = { time: 100, money: 500, health: 100, wanted: 0, addMessage: (t) => msgs.push(t), map: { roadsNear: () => [road] }, player: { x: 30, y: 0, inVehicle: car }, vehicles: [car], pedestrians: [{ isCop: true, x: 40, y: 5, state: 'wander' }] };
resetOffences();
for (let i = 0; i < 40; i++) { car.angle += (Math.PI / 2) / 40; updateOffences(0.05, w, {}); w.time += 0.05; }
ok(msgs.some((m) => /knipperen/.test(m)) && w.money === 500 && w.wanted === 0, 'the agent says it: no money, no star');
console.log(`signalcheck_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
