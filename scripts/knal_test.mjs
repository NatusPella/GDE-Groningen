// Dieren horen een knal (#1627, bevinding 13): elk schot, ook van een gast, jaagt dieren in de buurt weg.   node scripts/knal_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { noteKnal, knalVlucht, KNAL_TTL_S, KNAL_RING, KNAL_FACTOR } from '../game/js/knal.js';
import { SPECIES } from '../game/js/dierenplan.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const w = { time: 10 };
ok(knalVlucht(w, 'ree', 0, 0) === null, 'zonder knal blijft het dier staan');
noteKnal(w, 0, 0, 10);
const f = knalVlucht(w, 'ree', 20, 0, 10.5);
ok(f && f.ux > 0.99 && Math.abs(f.uy) < 1e-9 && f.speed > 0, 'een ree op 20 m rent van de knal weg (een stappende speler had hem pas bij 32 m gehoord)');
ok(knalVlucht(w, 'ree', SPECIES.ree.flee * KNAL_FACTOR + 5, 0, 10.5) === null, 'ver weg: niets gehoord');
ok(knalVlucht(w, 'ree', 20, 0, 10 + KNAL_TTL_S + 1) === null, 'na de tijd is de knal stil');
ok(knalVlucht(w, 'onzin', 1, 1, 10.5) === null, 'onbekende soort: geen fout');
ok(knalVlucht({}, 'ree', 1, 1) === null && noteKnal(null, 1, 1) === 0 && noteKnal(w, NaN, 1) === 0 && w.knallen.length === 1, 'rare invoer is veilig');
// de dichtstbijzijnde knal bepaalt de richting; elke schutter telt (host en gast)
const m = { time: 0 };
noteKnal(m, 50, 0, 0); noteKnal(m, -5, 0, 0);
const g = knalVlucht(m, 'koe', 0, 0, 1);
ok(g && g.ux > 0, 'de knal van -5 (een gast) is dichterbij en jaagt de koe naar +x');
for (let i = 0; i < 30; i++) noteKnal(m, i, i, 1);
ok(m.knallen.length === KNAL_RING, 'de ring blijft klein');
// bedrading
const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
ok(/noteKnal\(world, p\.x, p\.y\)/.test(lees('game/js/combat.js')), 'combat.js: elk schot (ook van een gast via ctx) noteert een knal');
ok(/knalVlucht\(ctx\.world, a\.kind/.test(lees('game/js/provinceanimals.js')), 'ree, vos en haas horen hem');
const wl = lees('game/js/wildlife.js');
ok(/knalVlucht\(world, soort/.test(wl) && /knalVlucht\(world, 'reiger'/.test(wl), 'koe, schaap en reiger horen hem');
console.log(`knal_test: ${n} ok`);

// #1627: de gastheer meldt een knal aan de gasten, niet vaker dan eens per halve seconde.
{
  const { readFileSync } = await import('node:fs');
  const gemeld = [];
  const w = { time: 10, coopSchotKnal: (x, y) => gemeld.push([x, y]) };
  noteKnal(w, 1, 2, 10); noteKnal(w, 3, 4, 10.1); noteKnal(w, 5, 6, 10.7);
  if (gemeld.length !== 2) { console.log('FOUT knal melden', gemeld.length); process.exitCode = 1; }
  if (!/'knal': \(world, body/.test(readFileSync(new URL('../game/js/coopnet.js', import.meta.url), 'utf8'))) { console.log('FOUT knal niet bij de gast'); process.exitCode = 1; }
}
