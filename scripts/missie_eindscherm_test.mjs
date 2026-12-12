// Het eindscherm van een missie (#1529, epic #1542): de cijfertegels onder de gele band zijn groot en contrastrijk (WCAG AA) en schalen met het scherm.
// Zuiver: leest de tokens en de stijlregels als tekst; de beeldcontrole in drie resoluties (1280x800, 1920x1080, 3840x2160) is een aparte stap.
//   node scripts/missie_eindscherm_test.mjs
import fs from 'node:fs';
import { kernCijfers, KERN_MAX } from '../game/js/missionstats.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

const tokens = read('ds-tokens.css');
const token = (name) => { const m = tokens.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`)); return m ? m[1] : null; };
const lum = (hex) => {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

const inkt = token('--ds-c-ink-inkt'), papier = token('--ds-c-ink-papier'), geel = token('--ds-c-ink-geel'), zacht = token('--ds-c-inkt-zacht');
ok(inkt && papier && geel && zacht, 'de tokens bestaan');
ok(ratio(inkt, papier) >= 7, 'cijfer: inkt op papier haalt AAA', ratio(inkt, papier).toFixed(1));
ok(ratio(inkt, geel) >= 7, 'sleutelcijfer en label: inkt op geel haalt AAA', ratio(inkt, geel).toFixed(1));
ok(ratio(zacht, papier) >= 4.5, 'label: zachte inkt op papier haalt AA', ratio(zacht, papier).toFixed(1));

const css = read('bigmoment.css');
const regel = (sel) => (css.match(new RegExp(`^#cine \\.cine-banner\\.bm-vervangen \\.cb-stats${sel} \\{[^}]*\\}`, 'm')) || [''])[0];
const tegel = regel(' div'), getal = regel(' b'), label = regel(' span'), sleutel = regel(' div:first-child');
const minPx = (decl, prop) => { const m = decl.match(new RegExp(`${prop}:\\s*clamp\\((\\d+)px`)); return m ? Number(m[1]) : 0; };
ok(minPx(getal, 'font-size') >= 34 && /clamp\([^)]*vw/.test(getal), 'het getal is minstens 34 px en schaalt mee (4K krijgt een groter getal)');
ok(minPx(label, 'font-size') >= 17, 'het label is minstens 17 px');
ok(/flex-direction:\s*column/.test(tegel) && /border:\s*3px/.test(tegel), 'elk cijfer is een eigen tegel (label boven, getal onder, dikke rand)');
ok(/var\(--ds-c-ink-geel\)/.test(sleutel), 'het belangrijkste cijfer is gemarkeerd (eerste tegel geel)');
ok(/var\(--ds-c-ink-papier\)/.test(tegel) && /var\(--ds-c-ink-inkt\)/.test(getal), 'tegels gebruiken de ds-tokens (papier en inkt), geen losse kleuren');
ok(!/#[0-9a-f]{3,6}\b/i.test(tegel + getal + label + sleutel), 'geen hardgecodeerde kleur in de tegels');
// het belangrijkste cijfer staat voorop: kernCijfers zet positie, medaille, punten en tijd vooraan
const stats = [['Schade voertuig', '10%'], ['Tijd', '1:23'], ['Positie', '1/5'], ['Verwondingen', '0%']];
const kern = kernCijfers(stats);
ok(kern.length === KERN_MAX && kern[0][0] === 'Positie', 'de eerste tegel is de belangrijkste waarde', kern.map((r) => r[0]).join());

console.log(`missie_eindscherm_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
