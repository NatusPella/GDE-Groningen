// #1648 (audit2-economie 10): een bijbaan met een vaste diensttijd (brugdienst: 90 s, geen reistijd) betaalt per uur binnen de norm van moneynorm.js.
// De beste dienst (12 schepen, geen klachten, volle fooi) plus 25 s om naar de post te lopen en de uitleg te lezen mag het uurplafond niet halen.
//   node scripts/bijbaan_dienstnorm_test.mjs
import assert from 'node:assert/strict';
import { startRonde, rondeResultaat, loonSchatting } from '../game/js/bijbaanregels.js';
import { SIDEJOB_PAY_MULT } from '../game/js/economy.js';
import { NORM } from './lib/economiesim.mjs';

const OVERHEAD_S = 25;
const r = startRonde('brugdienst', 1, () => 0.5);
const dienst = r.s.length;
assert.equal(dienst, 90, 'de dienst duurt 90 s (anders dit model nakijken)');
Object.assign(r.s, { passed: 12, complaints: 0, wait: 0 });
const res = rondeResultaat(r);
const loon = Math.round(res.base * SIDEJOB_PAY_MULT) + res.tip;
const perUur = (loon * 3600) / (dienst + OVERHEAD_S);
assert.equal(loonSchatting('brugdienst')[1], loon, 'de schatting volgt result()');
assert.ok(perUur <= NORM.plafond, `brugdienst: €${Math.round(perUur)} per uur, boven het plafond €${NORM.plafond}`);
assert.ok(perUur >= NORM.bijbaanMin, `brugdienst: €${Math.round(perUur)} per uur, onder de bijbaannorm €${NORM.bijbaanMin}`);
// een slechte dienst (2 schepen, 3 klachten) levert minder dan de helft
const slecht = startRonde('brugdienst', 1, () => 0.5); Object.assign(slecht.s, { passed: 2, complaints: 3, wait: 99 });
const sr = rondeResultaat(slecht);
assert.ok(Math.round(sr.base * SIDEJOB_PAY_MULT) + sr.tip < loon / 2, 'slecht spel loont veel minder');
console.log(`bijbaan_dienstnorm_test: ok (brugdienst €${Math.round(perUur)} per uur)`);
