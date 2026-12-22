// #1602 punt 11: per tijdvak neemt een gast maar een begrensd bedrag aan beloningen en aantal boetes van de gastheer aan.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { maakGastPlafond, gastPlafond, BELONING_PER_VENSTER, BELONING_VENSTER_MS, BOETES_PER_VENSTER, BOETE_VENSTER_MS } from '../game/js/coopplafond.js';

const p = maakGastPlafond();
assert.equal(p.beloning(1000000, 0), 1000000);
assert.equal(p.beloning(1000000, 1000), BELONING_PER_VENSTER - 1000000);
assert.equal(p.beloning(500, 2000), 0, 'het tijdvak is vol');
assert.equal(p.beloning(500, BELONING_VENSTER_MS + 1), 500, 'na het tijdvak weer ruimte');
assert.equal(p.beloning(-5, BELONING_VENSTER_MS + 2), 0);
assert.equal(p.beloning(NaN, BELONING_VENSTER_MS + 3), 0);
for (let i = 0; i < BOETES_PER_VENSTER; i++) assert.equal(p.boete(i), true);
assert.equal(p.boete(100), false);
assert.equal(p.boete(BOETE_VENSTER_MS + 100), true);
const w1 = {}, w2 = {};
assert.equal(gastPlafond(w1), gastPlafond(w1));
assert.notEqual(gastPlafond(w1), gastPlafond(w2));
// Bedrading: beloning en beide boeteberichten lopen door het plafond.
const net = fs.readFileSync(new URL('../game/js/coopnet.js', import.meta.url), 'utf8');
assert.equal((net.match(/gastPlafond\(world\)\.(beloning|boete)\(/g) || []).length, 3);
console.log('coopplafond_test: ok');
