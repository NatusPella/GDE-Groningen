// De landingsregel van de heli (heliflight.js) volgt de kleurenstand (audit2 bevinding 18, golf5-h4): geen vaste hexwaarden meer
// voor groen, geel, oranje en rood, maar de sleutels van markerColors() (a11y.js). node scripts/heli_kleurstatus_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PALETTES } from '../game/js/a11y.js';

const s = readFileSync(new URL('../game/js/heliflight.js', import.meta.url), 'utf8');
const a = s.indexOf('function landingStatus('), b = s.indexOf('function updateFlightCard(');
assert.ok(a > 0 && b > a, 'landingStatus gevonden');
const body = s.slice(a, b);
assert.doesNotMatch(body, /#[0-9a-fA-F]{6}/, 'landingStatus: geen vaste kleuren');
const sleutels = new Set([...body.matchAll(/'(ok|danger|mission|job)'\]/g)].map((m) => m[1]));
assert.deepEqual([...sleutels].sort(), ['danger', 'job', 'mission', 'ok'], 'alle vier de statuskleuren komen uit het palet');
for (const [naam, pal] of Object.entries(PALETTES)) for (const k of sleutels) assert.ok(/^#[0-9a-f]{6}$/i.test(pal[k]), `${naam}.${k}`);
assert.match(s, /const hc = pal\[color \|\| \(v\.health < 35 \? 'danger' : 'ok'\)\]/);
// in elke kleurenstand blijven het groen (ok) en het rood (danger) van de regel uit elkaar
for (const [naam, pal] of Object.entries(PALETTES)) assert.notEqual(pal.ok, pal.danger, naam + ': ok en danger verschillen');
console.log('heli_kleurstatus_test: ok');
