// #1616: de pointerlock vraagt eerst de rauwe muis en valt terug op de gewone lock als dat niet ondersteund wordt.
import { requestRawLock } from '../game/js/rawmouse.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

const calls = [];
const el1 = { requestPointerLock(o) { calls.push(o); return Promise.resolve(); } };
await requestRawLock(el1);
ok(calls.length === 1 && calls[0] && calls[0].unadjustedMovement === true, 'eerst de rauwe stand');

const c2 = [];
const el2 = { requestPointerLock(o) { c2.push(o); return o ? Promise.reject(Object.assign(new Error('x'), { name: 'NotSupportedError' })) : Promise.resolve('gewoon'); } };
const r2 = await requestRawLock(el2);
ok(c2.length === 2 && c2[1] === undefined && r2 === 'gewoon', 'NotSupportedError: terugval op de gewone lock');

const el3 = { requestPointerLock(o) { return Promise.reject(Object.assign(new Error('x'), { name: 'SecurityError' })); } };
let gegooid = false;
try { await requestRawLock(el3); } catch (e) { gegooid = e.name === 'SecurityError'; }
ok(gegooid, 'een andere weigering blijft een weigering (input.js telt hem mee)');

const c4 = [];
const el4 = { requestPointerLock(o) { c4.push(o); if (o) throw new TypeError('geen opties'); return undefined; } };
requestRawLock(el4);
ok(c4.length === 2 && c4[1] === undefined, 'een browser die opties weigert (gooit) krijgt de gewone lock');

ok(requestRawLock(null) === undefined && requestRawLock({}) === undefined, 'zonder element of API: niets');
console.log(fails ? `${fails} mislukt` : 'rawmouse_test: alles ok');
process.exit(fails ? 1 : 0);
