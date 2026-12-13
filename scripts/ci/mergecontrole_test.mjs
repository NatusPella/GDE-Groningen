// #1505: de mergecontrole geeft één regel per falende poort, en elke poort verwijst naar een bestaand script.
import { existsSync } from 'node:fs';
import { POORTEN, kortFout, samenvatting } from './mergecontrole.mjs';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };
for (const [naam, args] of POORTEN) ok(existsSync(new URL('../../' + args[0], import.meta.url)), `poort ${naam}: ${args[0]} bestaat`);
ok(samenvatting([{ naam: 'a', ok: true }, { naam: 'b', ok: true }]).split('\n').length === 1, 'groen is één regel');
const s = samenvatting([{ naam: 'a', ok: true }, { naam: 'b', ok: false, kort: 'x' }, { naam: 'c', ok: false, kort: 'y' }]).split('\n');
ok(s.length === 3 && s[1] === 'FAIL b: x', 'rood: kop plus één regel per falende poort');
ok(kortFout('ok\nFAIL iets stuk\nnog wat\n').startsWith('FAIL iets stuk'), 'kortFout pakt de FAIL-regels');
ok(kortFout('a\nb\nc\nd\ne').split(' | ').length === 3, 'zonder FAIL: de laatste drie regels');
console.log(fails ? `${fails} mislukt` : 'mergecontrole_test: alles ok');
process.exit(fails ? 1 : 0);
