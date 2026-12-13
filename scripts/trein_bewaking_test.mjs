// golf4-g1 (audit bus en trein T3, G7): the speed monitoring of the train steps in: a bell after 3 s over the limit, the brake after 6 s, released under the limit.
//   node scripts/trein_bewaking_test.mjs
import { newCab, stepBewaking, cabCtl, BEW_BEL_S, BEW_REM_S } from '../game/js/treincabine.js';
import { bewakingFault } from '../game/js/machinistrules.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
const draai = (cab, s, v, lim) => { const ev = []; for (let t = 0; t < s * 10; t++) ev.push(...stepBewaking(cab, 0.1, v, lim)); return ev; };

let cab = newCab(); cab.lever = 4;
ok(draai(cab, 20, 30, 0).length === 0 && !cab.bewRem, 'no limit: nothing');
ok(draai(cab, 20, 20, 25).length === 0, 'under the limit: nothing');
ok(draai(cab, 2, 28, 25).length === 0, 'two seconds over: not yet');
let ev = draai(cab, 2, 28, 25);
ok(ev.filter((e) => e.kind === 'bew-bel').length === 1 && !cab.bewRem, 'three seconds over: the bell, once');
ev = draai(cab, BEW_REM_S - BEW_BEL_S + 0.5, 28, 25);
ok(ev.some((e) => e.kind === 'bew-rem') && cab.bewRem && cab.lever === 0 && cab.count === 1, 'six seconds over: the monitoring brakes by itself and counts as a fault');
const ctl = cabCtl(cab, false);
ok(ctl.power === 0 && ctl.brakeF === 1 && !ctl.emergency, 'no power and the service brake full, no emergency stop');
ok(draai(cab, 5, 27, 25).length === 0 && cab.bewRem, 'still over the limit: the brake stays on');
ev = draai(cab, 1, 24, 25);
ok(ev.some((e) => e.kind === 'bew-los') && !cab.bewRem && cab.bewT === 0, 'under the limit: released');
cab = newCab(); draai(cab, 2.5, 28, 25); draai(cab, 1, 20, 25); ev = draai(cab, 2.5, 28, 25);
ok(ev.length === 0, 'a short sprint over the limit in between resets the count');
const svc = { faults: [], safetyPen: 0, finished: false };
bewakingFault(svc, 10);
ok(svc.faults.length === 1 && svc.faults[0].kind === 'bewaking' && svc.safetyPen > 0, 'a safety fault in the service');
ok(readFileSync(new URL('../game/js/traindrive.js', import.meta.url), 'utf8').includes('stepBewaking(cab, dt, t.v, dienstLimiet())'), 'traindrive feeds the limit of the service (source scan)');
console.log(`trein_bewaking_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
