// G29 (#1460): de flitspalen staan elke sessie op dezelfde plek. Tot 11-12 koos flitspaal.js de wegen en het punt met
// Math.random, zodat een paal die je gisteren zag vandaag ergens anders stond (en een gast andere palen zag dan de gastheer).
// De keuze hangt nu aan de weg zelf (kiesFlitspunten): dezelfde wegen geven dezelfde palen, ook in een andere volgorde.
//   node scripts/flitspaal_plek_test.mjs
import './node3d.mjs';

const { kiesFlitspunten } = await import('../game/js/flitspaal.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// een raster van rechte wegen, 600 m uit elkaar, met elk 8 punten
const roads = [];
for (let gx = 0; gx < 6; gx++) for (let gy = 0; gy < 6; gy++) {
  const x0 = gx * 600, y0 = gy * 600, pts = [];
  for (let i = 0; i < 8; i++) pts.push([x0 + i * 20, y0 + (gx % 2) * i * 3]);
  roads.push({ cat: gx % 3 ? 'normal' : 'major', type: 'tertiary', vmax: 50, speed: 50 / 3.6, pts }); // vmax: de wettelijke limiet (roadrules.js)
}
const sleutel = (cams) => cams.map((c) => `${c.x.toFixed(2)},${c.y.toFixed(2)},${c.angle.toFixed(3)}`).sort().join('|');

const echt = Math.random;
Math.random = () => { throw new Error('Math.random bij de keuze van de flitspalen'); };
let a, b, c;
try {
  a = kiesFlitspunten(roads);
  b = kiesFlitspunten(roads);
  c = kiesFlitspunten(roads.slice().reverse());
  ok(true, 'geen Math.random');
} catch (e) { ok(false, 'geen Math.random', e.message); }
finally { Math.random = echt; }

ok(a && a.length >= 8 && a.length <= 12, 'tussen 8 en 12 palen', a && a.length);
ok(a && sleutel(a) === sleutel(b), 'twee keer kiezen geeft dezelfde palen');
ok(a && sleutel(a) === sleutel(c), 'een andere volgorde van de wegen geeft dezelfde palen');
ok(a && a.every((cam) => roads.some((r) => r.pts.slice(1, -1).some(([x, y]) => x === cam.x && y === cam.y))), 'elk punt ligt op een weg, niet op het eerste of laatste punt');
ok(a && a.every((cam) => cam.limitKmh > 49 && cam.limitKmh < 51 && cam.lastFine === -Infinity && cam.warned === false), 'de limiet en de stand van een verse paal');

console.log(`flitspaal_plek_test: ${n - bad}/${n} goed`);
if (bad) process.exit(1);
