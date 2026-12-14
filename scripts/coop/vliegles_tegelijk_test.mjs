// Samen spelen (#1607, audit-samenspelen B7): twee vlieglessen tegelijk delen geen landingsbaan. De baan hoort bij het
// lesvliegtuig (v.lesStrip), niet bij de wereld (w.planeStrip): een gast die een les begint of stopt wisselt de baan van
// een ander niet om. Bronscan (de vliegloop heeft een volledige wereld nodig) plus een eigen controle op de strip-wissel.
//   node scripts/coop/vliegles_tegelijk_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lees = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const school = lees('../../game/js/vliegschool.js'), vlucht = lees('../../game/js/planeflight.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
ok(/function opBaan\(w, x, y, v\)/.test(vlucht), 'opBaan kijkt naar het toestel');
ok(vlucht.includes('v.lesStrip !== undefined ? v.lesStrip : w.planeStrip'), 'de baan van het toestel gaat voor die van de wereld');
ok(vlucht.includes('opBaan(w, x, y, v)'), 'de vliegloop geeft het toestel mee');
// de gastkant zet w.planeStrip niet meer (anders wisselen twee gasten elkaar uit en herstelt de laatste een verouderde baan)
const gastStart = school.slice(school.indexOf('function gastStartLes'), school.indexOf('function gastEindig'));
ok(!/w\.planeStrip\s*=/.test(gastStart), 'gastStartLes verandert de baan van de wereld niet');
ok(gastStart.includes('v.lesStrip = g.strip'), 'gastStartLes geeft het toestel zijn eigen baan');
const gastEind = school.slice(school.indexOf('function gastEindig'), school.indexOf('// De gastheer stuurt het bord'));
ok(!/w\.planeStrip\s*=/.test(gastEind), 'gastEindig herstelt geen baan van de wereld');
ok(school.includes('v.lesStrip !== undefined ? v.lesStrip : w.planeStrip'), 'de meting van een les leest de baan van het eigen toestel');
console.log(`vliegles_tegelijk_test: ${n} controles ok`);
