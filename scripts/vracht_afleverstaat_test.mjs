// golf4-g1 (audit vracht 8): the delivery statement after unloading: one card with the lines of settle().
//   node scripts/vracht_afleverstaat_test.mjs
import { afleverStaat, afleverZin, staatTekst } from '../game/js/afleverstaat.js';
import { settle, makeBoard } from '../game/js/vrachtbeurs.js';
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL', name); } };
const o = makeBoard(5, 5, 'groningen')[0];
const schoon = settle(o, { timeS: o.deadlineS * 0.5, damagePct: 0 });
let st = afleverStaat(schoon, { prijs: o.price });
ok(st.rijen[0].l.startsWith('Prijs') && st.rijen.some((r) => r.l.startsWith('Ruim op tijd')) && st.rijen.at(-1).totaal && st.netto === schoon.pay, 'a clean early delivery: price, bonus and the net');
ok(!st.rijen.some((r) => /Te laat|Schade|Boetes/.test(r.l)), 'no lines for what did not happen');
const slecht = settle(o, { timeS: o.deadlineS + 240, damagePct: 40 });
st = afleverStaat(slecht, { prijs: o.price, schadePct: 40, controle: 30, kbonus: 12 });
ok(st.rijen.some((r) => /Te laat: \d+ min/.test(r.l)) && st.rijen.some((r) => /Schade aan de lading: 40%/.test(r.l)) && st.rijen.some((r) => r.l === 'Konvooibonus') && st.rijen.some((r) => r.l === 'Boetes onderweg' && r.n === '-€30'), 'late, damage, convoy and fines each have a line');
ok(st.netto === Math.max(0, slecht.pay + 12 - 30), 'the net is price minus cuts, plus convoy, minus the inspection fine');
ok(afleverStaat(settle(o, { timeS: 10 }), { prijs: o.price, urgentie: 'spoed' }).rijen[0].l.includes('spoed'), 'a rush is named on the price line');
ok(afleverStaat(null).rijen.length === 2 && afleverStaat(undefined).netto === 0, 'no result: an empty statement, no crash');
ok(/Reinder/.test(afleverZin({ late: 3 }, 0, 0)) && afleverZin({ late: 0, bonus: 5 }) !== afleverZin({ late: 0, bonus: 0 }), 'Reinder says one sentence that fits');
ok(staatTekst(st).includes('Op je rekening'), 'the one-line text');
ok(readFileSync(new URL('../game/js/sidejob_vracht.js', import.meta.url), 'utf8').includes('afleverStaat(uitslag'), 'the side job shows it (source scan)');
console.log(`vracht_afleverstaat_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
