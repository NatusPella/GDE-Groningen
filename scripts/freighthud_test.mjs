// Vracht: urgentie en etappes (#1630).   node scripts/freighthud_test.mjs
import fs from 'node:fs';
import { urgentie, etappes, ETAPPE_MAX_S, ETAPPE_MIN_S } from '../game/js/freighthud.js';
let fails = 0; const ok = (c, n, i = '') => { if (!c) { fails++; console.log('FAIL ' + n + ' ' + i); } };
ok(urgentie({ deadlineS: 600, verstrekenS: 100 }).stand === 'ruim' && urgentie({ deadlineS: 600, verstrekenS: 100 }).tekst === 'nog 9 min', 'ruim');
ok(urgentie({ deadlineS: 600, verstrekenS: 500 }).stand === 'krap', 'krap in de laatste vijfde');
ok(urgentie({ deadlineS: 600, verstrekenS: 700 }).stand === 'laat' && /te laat/.test(urgentie({ deadlineS: 600, verstrekenS: 700 }).tekst), 'te laat');
ok(urgentie({}).stand === 'onbekend' && urgentie({ deadlineS: 600, verstrekenS: NaN }).tekst === '', 'onbekend zonder gegevens');
ok(etappes(0).etappes === 0 && etappes(600).etappes === 1 && etappes(ETAPPE_MAX_S).etappes === 1, 'korte rit is één etappe');
for (const s of [2200, 3600, 3 * 3600, 10800 + 1, 7 * 3600]) {
  const e = etappes(s);
  ok(e.elkS <= ETAPPE_MAX_S && (e.etappes === 1 || e.elkS >= ETAPPE_MIN_S / 1.5), 'etappe binnen de grens ' + s, JSON.stringify(e));
  ok(Math.abs(e.etappes * e.elkS - s) <= e.etappes, 'etappes tellen op tot de rit ' + s);
}
ok(etappes(3 * 3600).etappes === 6, 'drie uur is zes etappes van een halfuur');
const src = fs.readFileSync(new URL('../game/js/sidejob_vracht.js', import.meta.url), 'utf8');
ok(/urgentie\(/.test(src), 'sidejob_vracht.js toont de urgentie');
console.log(fails ? `freighthud_test: ${fails} fout(en)` : 'freighthud_test: ok'); process.exit(fails ? 1 : 0);
