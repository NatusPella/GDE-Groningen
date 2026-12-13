// Duiken leesbaar: adem en waarschuwingen (#1637).   node scripts/duikstatus_test.mjs
import fs from 'node:fs';
import { duikMeter, ademWaarschuwing, ADEM_DREMPELS } from '../game/js/duikstatus.js';
import { makeDive, stepDive, DIVE } from '../game/js/dive.js';
let fails = 0; const ok = (c, n, i = '') => { if (!c) { fails++; console.log('FAIL ' + n + ' ' + i); } };
ok(duikMeter(null) === null && duikMeter(makeDive()) === null, 'aan de oppervlakte geen meter');
const m = duikMeter({ depth: 3.4, air: 0.5 });
ok(m.pct === 50 && m.stand === 'laag' && m.diepte === 3 && m.seconden === Math.ceil(0.5 * DIVE.air) && /m diep/.test(m.label), 'meter bij de helft', JSON.stringify(m));
ok(duikMeter({ depth: 2, air: 0.9 }).stand === 'ruim' && duikMeter({ depth: 2, air: 0.2 }).stand === 'kritiek', 'standen');
ok(ademWaarschuwing(0.6, 0.45) === ADEM_DREMPELS[0].tekst && ademWaarschuwing(0.3, 0.2) === ADEM_DREMPELS[1].tekst, 'waarschuwing bij het passeren van een drempel');
ok(ademWaarschuwing(0.45, 0.4) === null && ademWaarschuwing(0.3, 0.5) === null && ademWaarschuwing(NaN, 0.2) === null, 'geen waarschuwing zonder drempel of bij stijgen');
// een hele duik op de echte regels: precies twee waarschuwingen, daarna 'breathless'
{
  const d = makeDive(); const w = []; let voor = d.air;
  for (let i = 0; i < 2000 && !d.forced; i++) { stepDive(d, { down: true, up: false }, 6, 0.1); const t = ademWaarschuwing(voor, d.air); if (t) w.push(t); voor = d.air; }
  ok(w.length === 2 && d.forced, 'een duik geeft twee waarschuwingen voor de adem op is', JSON.stringify(w));
}
ok(/ademWaarschuwing\(/.test(fs.readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8')), 'player.js geeft de waarschuwing');
console.log(fails ? `duikstatus_test: ${fails} fout(en)` : 'duikstatus_test: ok'); process.exit(fails ? 1 : 0);
