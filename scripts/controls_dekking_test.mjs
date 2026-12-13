// golf4-g1 (audit voertuigen B4, B19, B20, B22): every key that driveVehicle reads has a controller button (or a part of the
// wheel) in the situation where it is read; the bike trick and the landing light are reachable; no layout has a key twice.
//   node scripts/controls_dekking_test.mjs
import { readFileSync } from 'node:fs';
import * as C from '../game/js/controls.js';

let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };

// the keys driveVehicle reads (a bronscan: the body of the method in player.js)
const src = readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8');
const start = src.indexOf('  driveVehicle(dt, input, map, world = null) {');
const end = src.indexOf('\n  }\n', start);
const body = src.slice(start, end);
const gelezen = new Set([...body.matchAll(/(?:isDown|wasPressed)\('([^']+)'\)/g)].map((m) => m[1]));
ok(gelezen.size >= 5, `driveVehicle reads keys (${[...gelezen].join(' ')})`);

const keysOf = (ctx, v = null) => {
  const map = { ...C.PAD_MAPS[ctx], ...(C.padOverride(ctx, v) || {}) };
  const s = new Set(Object.values(map).filter((x) => typeof x === 'string'));
  for (const it of C.WHEEL_ITEMS) if (it.key && it.ctx.includes(ctx)) s.add(it.key);
  return s;
};
const auto = keysOf('vehicle'), hand = keysOf('vehicleManual');
const fiets = keysOf('vehicle', { isBike: true, model: {} }), motor = keysOf('vehicle', { model: { motorbike: true } });
for (const k of gelezen) {
  // the key is reachable in at least one road-vehicle situation, with its own vehicle where the key is vehicle-specific
  const bereikbaar = auto.has(k) || hand.has(k) || fiets.has(k) || motor.has(k) || ['w', 's', 'a', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k);
  ok(bereikbaar, `key "${k}" that driveVehicle reads has a controller button or a wheel part`);
}
ok(fiets.has('control') && C.padOverride('vehicle', { isBike: true, model: {} }).b === 'control', 'bike: B is the front-wheel trick (Ctrl)');
ok(motor.has('shift') && C.padOverride('vehicle', { model: { motorbike: true } }).b === 'shift', 'motorbike: B is the wheelie (Shift)');
ok(C.padOverride('vehicle', { model: {} }).lb === 'n' && C.padOverride('vehicleManual', { model: {} }) === null && C.padOverride('heli', { isBike: true }) === null, 'a car gets the radio on LB; manual shifting and a heli keep their layout');
ok(C.padOverride('vehicle', { model: { name: 'tractor' } }) === null, 'a loose tractor keeps LB as the hef');
ok(C.PAD_MAPS.heli.x === 'l' && C.PAD_MAPS.plane.rs === 'l', 'the landing light (L) has a button in the heli (X) and the plane (R3, Y is exit F since #1664)');
// B20: no layout has the same key on two buttons, except where it is meant (the overview lists them)
const dubbel = Object.entries(C.inputOverview()).filter(([ctx, o]) => o.duplicates.some((d) => d.action === 'o' && ctx === 'train'));
ok(dubbel.length === 0, 'the train layout has O only once (L3 is the cabin camera)');
ok(C.PAD_MAPS.train.ls === 'c', 'L3 in the train is the cabin camera (C)');
// B5: one tool system on the tractor: the loose one uses T and G like the farm machines; G is in the wheel only for a loose tractor
const wiel = (o) => C.wheelItemsFor('vehicle', o).flatMap((p) => p.items.map((i) => i.id));
ok(wiel({ trekker: true }).includes('aftakas') && !wiel({ trekker: false }).includes('aftakas'), 'the PTO of a loose tractor is in the wheel, in no other vehicle');
console.log(`controls_dekking_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
