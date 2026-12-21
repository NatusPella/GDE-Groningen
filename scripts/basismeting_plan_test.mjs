// Het meetplan voor de stille basismeting (#1613): vorm, volgorde en de stilteregel. Draait niets.
import assert from 'node:assert/strict';
import { basismetingPlan, stilheid, meetRecord } from './perf/basismeting_plan.mjs';

const plan = basismetingPlan({ gameDir: 'desktop/build/game', out: '.scr/basis', rondes: 2 });
assert.deepEqual(plan.map((s) => s.id), ['fps-laad', 'norm', 'ladder', 'heap-gc', 'laadcheck']);
assert.ok(plan.every((s) => s.exclusief && s.cmd[0] === 'node' && s.duurMin > 0), 'elke stap is exclusief en heeft een commando');
assert.ok(plan[0].cmd.includes('--rounds=2') && plan[0].cmd.includes('--exclusief'), 'fpslaad krijgt de rondes en --exclusief');
assert.equal(plan.find((s) => s.id === 'heap-gc').env.GDE_JS_FLAGS, '--trace-gc');
assert.throws(() => basismetingPlan({}), /nodig/);
assert.ok(stilheid({ procs: ['chrome.exe'], cpuPct: 3, vrijGB: 50 }).stil);
const druk = stilheid({ procs: ['electron.exe', 'Electron'], cpuPct: 40, vrijGB: 2 });
assert.ok(!druk.stil && druk.redenen.length === 3, druk.redenen.join());
const rec = meetRecord({ commit: 'abc', stap: 'norm', stil: druk, datum: '2026-12-21' });
assert.equal(rec.machineStil, false);
console.log('basismeting_plan_test: ok');
