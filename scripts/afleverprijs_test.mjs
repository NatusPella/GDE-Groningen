// Laten brengen kost iets naar afstand (#1626).   node scripts/afleverprijs_test.mjs
import fs from 'node:fs';
import { afleverPrijs, afleverTekst, GRATIS_TOT_M, MAX_AFLEVERPRIJS } from '../game/js/afleverprijs.js';
let fails = 0; const ok = (c, n, i = '') => { if (!c) { fails++; console.log('FAIL ' + n + ' ' + i); } };
ok(afleverPrijs(0) === 0 && afleverPrijs(GRATIS_TOT_M) === 0 && afleverPrijs(NaN) === 0 && afleverPrijs(-5) === 0, 'vlakbij en onzin is gratis');
ok(afleverPrijs(GRATIS_TOT_M + 100) === 3 && afleverPrijs(1000) === 23, 'drie euro per honderd meter', String(afleverPrijs(1000)));
ok(afleverPrijs(1e6) === MAX_AFLEVERPRIJS, 'een plafond');
let prev = 0; for (let d = 0; d < 20000; d += 137) { const p = afleverPrijs(d); ok(p >= prev, 'monotoon ' + d); prev = p; }
ok(afleverTekst(0) !== afleverTekst(5), 'de tekst volgt de prijs');
const src = fs.readFileSync(new URL('../game/js/safehuizen.js', import.meta.url), 'utf8');
ok(/brengPrijs\(o, d\)/.test(src) && /afleverTekst\(prijs\)/.test(src), 'de garage van het safehuis rekent naar afstand');
console.log(fails ? `afleverprijs_test: ${fails} fout(en)` : 'afleverprijs_test: ok'); process.exit(fails ? 1 : 0);
