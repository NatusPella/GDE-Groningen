// De vertrekborden in het spel (#1740): de plekken met een haltenaam en de tekst uit de echte dienstregeling op de spelklok.
//   node scripts/stationbord_live_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
register('./lib/threemock_loader.mjs', import.meta.url);
const B = await import('../game/js/stationbord3d.js');
const data = JSON.parse(fs.readFileSync(new URL('../game/data/dienstregeling_groningen.json', import.meta.url), 'utf8'));

const plekken = B.bordPlekken();
assert.ok(plekken.length >= 10, 'genoeg haltes met een bord');
assert.equal(new Set(plekken.map((p) => p.board)).size, plekken.length, 'een bord per halte');
assert.equal(B.nabijeBorden(1e7, 1e7).length, 0);
assert.ok(B.nabijeBorden(plekken[0].x, plekken[0].y).includes(plekken[0]));
assert.ok(B.nabijeBorden(plekken[0].x, plekken[0].y).length <= B.BORD_MAX);
const world = { calendar: { day: 1 }, dayNight: { hour: 14 } };
const met = plekken.filter((p) => B.bordRegels(world, p, data).length > 0).length;
assert.ok(met >= plekken.length / 2, `de meeste haltes hebben vertrekken (${met} van ${plekken.length})`);
console.log(`stationbord_live_test: ok (${plekken.length} borden, ${met} met vertrekken)`);
