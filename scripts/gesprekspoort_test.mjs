// Geen timer bij gesprekken (#1655): node scripts/gesprekspoort_test.mjs. Pure test op game/js/gesprekspoort.js en de aanhaking in cinematics.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeGesprekspoort } from '../game/js/gesprekspoort.js';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };
const lines = [
  { at: 1, dur: 2, text: 'eerste' },
  { at: 3.2, dur: 2, text: 'tweede', voice: 'x.mp3' },
  { at: 5.4, dur: 0.5, text: 'ha!' },
  { at: 6, dur: 2, text: 'laatste' },
];
// uit: de klok loopt gewoon door
let p = makeGesprekspoort();
let r = p.step(lines, 2.9, 3.1, { actief: false });
ok(r.t === 3.1 && !r.wacht && !p.wacht, 'uit: geen wachtpoort');
// aan: de klok blijft aan het eind van een regel zonder opname staan
p = makeGesprekspoort();
r = p.step(lines, 2.9, 3.1, { actief: true });
ok(r.wacht && r.t < 3 && r.t > 2.9 && p.wacht && p.index === 0, 'aan: wacht aan het eind van regel 0');
r = p.step(lines, r.t, r.t + 0.016, { actief: true });
ok(r.wacht && p.wacht, 'blijft wachten zonder toets');
const w = r.t;
r = p.step(lines, w, w + 0.016, { actief: true, druk: true });
ok(!r.wacht && r.t > w && !p.wacht, 'een toets laat de scène doorlopen');
r = p.step(lines, w + 0.016, 3.0, { actief: true });
ok(!r.wacht, 'dezelfde regel wacht niet twee keer');
// een regel met opname wacht niet, een flits ook niet
r = p.step(lines, 5.1, 5.3, { actief: true });
ok(!r.wacht && r.t === 5.3, 'een regel met opname loopt met zijn stem mee');
r = p.step(lines, 5.8, 6.1, { actief: true });
ok(!r.wacht, 'een flits van een halve seconde wacht niet');
r = p.step(lines, 7.9, 8.1, { actief: true });
ok(r.wacht && p.index === 3, 'de laatste regel wacht ook');
p.reset();
ok(!p.wacht, 'reset wist de stand');
// kapotte invoer
ok(!makeGesprekspoort().step(null, 0, 1, { actief: true }).wacht, 'geen regels: geen poort');
ok(!makeGesprekspoort().step(lines, 0, NaN, { actief: true }).wacht, 'een NaN klok wacht niet');
// de aanhaking: cinematics.js gebruikt hem alleen bij Geen timer, buiten Samen spelen, met een toets of klik
const c = readFileSync(new URL('../game/js/cinematics.js', import.meta.url), 'utf8');
ok(/gesprekspoort\.js/.test(c) && /\.step\(active\.lines/.test(c), 'cinematics.js bedient de wachtpoort');
ok(/readingTime === 'geen'/.test(c) && /coopRole/.test(c.slice(c.indexOf('gesprekspoort'))), 'alleen bij Geen timer en niet in Samen spelen');
console.log(`gesprekspoort_test: ${n} controles ok`);
