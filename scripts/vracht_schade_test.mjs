// golf4-g1 (audit vracht #3): the written damage rules are connected: a bump costs load (a fragile one twice as hard) and the truck itself, a damaged truck is slower.
//   node scripts/vracht_schade_test.mjs
import { crashCost, newDriver, addDamage, repairCost, damageSpeedFactor } from '../game/js/vrachtrijden.js';
import { shockDamage } from '../game/js/vrachtgedrag.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
const mid = () => 0.5;
const gewoon = crashCost(5, 'normal', mid, shockDamage), breekbaar = crashCost(12, 'fragile', mid, shockDamage), zacht = crashCost(4.6, 'fragile', mid, shockDamage);
ok(gewoon.cargo >= 8 && gewoon.cargo <= 16, 'a small bump keeps the old 8 to 16 percent');
ok(breekbaar.cargo > crashCost(12, 'normal', mid, shockDamage).cargo, 'a fragile load takes a hard stop harder than a plain one');
ok(zacht.cargo >= 8, 'never below the floor');
ok(breekbaar.truck === Math.round(breekbaar.cargo / 3) && breekbaar.truck > 0, 'the truck takes a third');
const d = newDriver();
ok(repairCost(d) === 0, 'an undamaged truck costs nothing to repair');
addDamage(d, breekbaar.truck);
ok(repairCost(d) > 0 && damageSpeedFactor(d) < 1, 'after a bump "Repareer" costs something and the truck is slower');
for (let i = 0; i < 40; i++) addDamage(d, 20);
ok(damageSpeedFactor(d) >= 0.7 - 1e-9 && d.damagePct === 100, 'a wreck is at 70 percent of its speed at worst');
const s = readFileSync(new URL('../game/js/sidejob_vracht.js', import.meta.url), 'utf8');
ok(s.includes('crashCost(') && s.includes('addDamage(d.driver') && s.includes('damageSpeedFactor(d.driver)'), 'the haul uses them (source scan)');
console.log(`vracht_schade_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
