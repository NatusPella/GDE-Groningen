// Idle-guard van de geparkeerde laag (#1590): pure regels en de bedrading in parked3d.js.
//   node scripts/parkedsyncguard_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parkedSyncNeeded, PARKED_IDLE_MOVE_M, PARKED_IDLE_MAX_FRAMES } from '../game/js/parkedsyncguard.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const last = { x: 10, y: 10, size: 50, frames: 0 };
ok(parkedSyncNeeded(null, { x: 0, y: 0, size: 0, open: 0 }), 'eerste keer: doorlopen');
ok(!parkedSyncNeeded(last, { x: 10, y: 10, size: 50, open: 0 }), 'speler stil, zelfde aantal, niets te bakken: overslaan');
ok(parkedSyncNeeded(last, { x: 10, y: 10, size: 50, open: 1 }), 'er staat een brok te bakken: doorlopen');
ok(parkedSyncNeeded(last, { x: 10, y: 10, size: 51, open: 0 }), 'andere aantal slapende auto\'s: doorlopen');
ok(parkedSyncNeeded(last, { x: 10 + PARKED_IDLE_MOVE_M + 0.1, y: 10, size: 50, open: 0 }), 'speler beweegt: doorlopen');
ok(parkedSyncNeeded(last, { x: NaN, y: 10, size: 50, open: 0 }), 'onbekende positie: veilig doorlopen');
ok(parkedSyncNeeded({ ...last, frames: PARKED_IDLE_MAX_FRAMES }, { x: 10, y: 10, size: 50, open: 0 }), 'na het maximum aantal beelden altijd weer doorlopen');
const src = fs.readFileSync(new URL('../game/js/parked3d.js', import.meta.url), 'utf8');
ok(/const seenCars = new Set\(\)/.test(src) && /seen\.clear\(\)/.test(src) && !/const seen = new Set\(\)/.test(src.slice(src.indexOf('export function syncParkedLayer'))), 'hergebruikte Set in plaats van een nieuwe per beeld');
ok(src.indexOf('fadeNow.value = nowS') < src.indexOf('parkedSyncNeeded(lastSync'), 'fadeNow wordt elk beeld gezet, voor de guard');
console.log(`parkedsyncguard_test: ${n} ok`);
