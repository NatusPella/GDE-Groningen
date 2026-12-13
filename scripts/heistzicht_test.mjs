// #989: de gezien-meter van de heist (puur): vult in het zicht, loopt leeg erbuiten, gezien bij vol; de regelwidget toont hem.
//   node scripts/heistzicht_test.mjs
import fs from 'node:fs';
import { gezienStap, gezienInvoer, GEZIEN_VUL_S, GEZIEN_LEEG_S, GEZIEN_LETOP } from '../game/js/heistzicht.js';
import { limietVorm } from '../game/js/regelwidget.js';

let n = 0, fails = 0;
const ok = (c, naam) => { n++; if (!c) { fails++; console.log('FAIL', naam); } };

// vullen: niet meteen gezien, wel na GEZIEN_VUL_S
let m = 0, gezien = false, t = 0;
while (!gezien && t < 5) { const r = gezienStap(m, true, 1 / 60); m = r.m; gezien = r.gezien; t += 1 / 60; }
ok(gezien && Math.abs(t - GEZIEN_VUL_S) < 0.05, 'in het zicht: gezien na ongeveer ' + GEZIEN_VUL_S + ' s');
ok(!gezienStap(0, true, 0.1).gezien && gezienStap(0, true, 0.1).m > 0, 'één kort moment in het zicht is nog niet gezien');
// leeglopen
let l = 0.5; for (let i = 0; i < 60 * GEZIEN_LEEG_S; i++) l = gezienStap(l, false, 1 / 60).m;
ok(l === 0, 'uit het zicht loopt de meter leeg');
ok(gezienStap(0, false, 1).m === 0 && gezienStap(NaN, true, NaN).m === 0, 'nooit onder nul en NaN-veilig');
ok(gezienStap(0.99, true, 1).gezien === true && gezienStap(0.99, true, 1).m === 1, 'vol is gezien');
// de widgetvorm
const v0 = limietVorm(gezienInvoer(0.3)), v1 = limietVorm(gezienInvoer(GEZIEN_LETOP + 0.05)), v2 = limietVorm(gezienInvoer(1));
ok(v0.stand === 'ok' && v1.stand === 'let-op' && v2.stand === 'over', 'meter: ok, bijna gezien, gezien');
ok(v1.woord === 'bijna gezien' && v2.woord === 'gezien' && /Gezien/.test(v1.alt), 'woorden en tekstalternatief zeggen gezien, niet te snel');
ok(v1.icoon === 'oog', 'het oog-icoon');
// bedrading
const heist = fs.readFileSync(new URL('../game/js/heist.js', import.meta.url), 'utf8');
ok(/gezienStap\(H\.gezien, !!ziener, dt\)/.test(heist) && /UI\.gezienMeter/.test(heist), 'heist.js voedt de meter per beeld');
console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
