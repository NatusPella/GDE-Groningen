// P28: het opstartfoutscherm: oorzaak en vervolgstap in de regel, een echte knop onder de regel, geen witte knop.
//   node scripts/laadfout_test.mjs
import { readFileSync } from 'node:fs';
import { loadErrorLine } from '../game/js/loaderror.js';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const r = (p) => readFileSync(new URL('../game/' + p, import.meta.url), 'utf8');

const l = loadErrorLine('Het laden duurt te lang');
ok(/mislukt/.test(l) && /Het laden duurt te lang\./.test(l) && /Opnieuw laden/.test(l) && /meld/i.test(l), 'foutregel: oorzaak, vervolgstap en melden', l);
ok(!/Fout bij laden/.test(l) && /\.\./.test(l) === false, 'geen technisch "Fout bij laden:" en geen dubbele punt');
ok(/mislukt: Iets\./.test(loadErrorLine('Iets.')) && loadErrorLine('').length > 40, 'punt wordt niet verdubbeld, lege oorzaak krijgt een tekst');

const main = r('js/main.js');
const fn = main.slice(main.indexOf('function showBootFailure'), main.indexOf('function armBootWatchdog'));
ok(/className = 'ds-z-knop'/.test(fn), 'de herlaadknop is een ds-z-knop');
ok(!/var\(--ds-c-wit\)/.test(fn) && !/style\.cssText/.test(fn), 'geen inline witte stijl meer');
ok(/#loading \.bt-load/.test(fn), 'de knop hangt in het laadblok (boven de schermvullende .bt-laag)');
const html = r('index.html');
ok(!/#loading\.ready \.ld-bar, #loading\.ready \.ld-status/.test(html), 'statusregel wordt niet meer op 55% gedimd');
ok(/\.ld-status\.error \{[^}]*line-clamp: unset/.test(html), 'een foutregel wordt niet op twee regels afgekapt');

console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
