// Snelheidsafhankelijke LOD-wissel (#1423, #1548): bij snelheid schuiven de grenzen naar buiten en wordt de band breder.
//   node scripts/lodspeed_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lodChoice, lodError, lodSpeedFactor, lodSpecAtSpeed, LOD_SPEED_MAX_FACTOR } from '../game/js/lodlevels.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const V = { grenzen: [42, 100], band: 8, weg: 450 };

ok(lodSpeedFactor(0) === 1 && lodSpeedFactor(10) === 1 && lodSpeedFactor(NaN) === 1, 'stil of onbekend: niets verandert');
ok(lodSpecAtSpeed(V, 5) === V, 'zonder snelheid dezelfde opgave (geen kopie)');
ok(Math.abs(lodSpeedFactor(60) - LOD_SPEED_MAX_FACTOR) < 1e-9, 'het maximum begrenst');
let prev = 1;
for (let s = 0; s <= 80; s += 0.5) { const f = lodSpeedFactor(s); ok(f >= prev - 1e-12, 'monotoon'); prev = f; }
const fast = lodSpecAtSpeed(V, 30);
ok(fast.grenzen[0] > V.grenzen[0] && fast.grenzen[1] > V.grenzen[1] && fast.band > V.band && fast.weg > V.weg, 'grenzen, band en weg groeien');
ok(lodSpecAtSpeed(V, 30) === fast, 'gecachet: dezelfde kopie');
ok(lodError(fast) === null, 'een geldige opgave blijft geldig');
ok(lodChoice(50, V).a === 1 && lodChoice(50, fast).a === 0, 'op 50 m staat bij snelheid het volle model er nog');
const bandStil = V.band, bandSnel = fast.band;
ok(bandSnel / bandStil >= 1.3, 'de overgang is bij snelheid breder (even lang in seconden)');
const src = fs.readFileSync(new URL('../game/js/lod3d.js', import.meta.url), 'utf8');
ok(/lodChoice\(d \?\? 0, lodSpecAtSpeed\(this\.spec, viewSpeed\)\)/.test(src), 'DitherLOD gebruikt de snelheidsopgave');
const sc = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
ok(/setLodViewSpeed\(focusSpeed\)/.test(sc), 'de spellus zet de snelheid');
console.log(`lodspeed_test: ${n} ok`);
