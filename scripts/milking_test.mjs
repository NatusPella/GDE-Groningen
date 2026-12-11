// Melktijd: koeien lopen naar het hek van de wei (G44, #1499): node scripts/milking_test.mjs
import fs from 'node:fs';
import './node3d.mjs';
import { milkingPull, herdGate } from '../game/js/parcelambience.js';
const { animalTarget } = await import('../game/js/countryside.js');

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };

ok(milkingPull(6.2) === 1 && milkingPull(17.8) === 1, 'om zes uur en aan het eind van de middag: melktijd');
ok(milkingPull(12) === 0 && milkingPull(2) === 0 && milkingPull(22) === 0, 'de rest van de dag grazen ze');
ok(milkingPull(5.3) > 0 && milkingPull(5.3) < 1, 'het begint geleidelijk');
ok(milkingPull(30.2) === milkingPull(6.2) && milkingPull(-17.8) === milkingPull(6.2), 'het uur wordt rondgezet');

const h = { rect: [0, 0, 40, 30], seed: 12345 };
const g = herdGate(h);
ok(g[0] >= 0 && g[0] <= 40 && g[1] >= 0 && g[1] <= 30 && (g[0] < 5 || g[0] > 35) && (g[1] < 5 || g[1] > 25), 'het hek ligt in een hoek van de wei', g.join());
ok(herdGate(h).join() === g.join(), 'altijd dezelfde hoek');
const corners = new Set(Array.from({ length: 40 }, (_, i) => herdGate({ rect: h.rect, seed: i * 977 }).join()));
ok(corners.size === 4, 'niet elke wei heeft het hek op dezelfde plek', corners.size);

// het doel: met melktijd bij het hek, anders vrij in de graascirkel
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const cow = { kind: 'cow', rect: [0, 0, 40, 30], hx: 20, hy: 15, spread: 15, gate: g };
const yes = () => true;
let atGate = 0, atGateNoon = 0;
for (let i = 0; i < 400; i++) {
  const t = animalTarget(cow, rnd, yes, 1); if (t && Math.hypot(t[0] - g[0], t[1] - g[1]) < 5) atGate++;
  const u = animalTarget(cow, rnd, yes, 0); if (u && Math.hypot(u[0] - g[0], u[1] - g[1]) < 5) atGateNoon++;
}
ok(atGate === 400, 'melktijd: elk nieuw doel ligt bij het hek', atGate);
ok(atGateNoon < 80, 'buiten melktijd niet', atGateNoon);
ok(animalTarget({ ...cow, gate: null }, rnd, yes, 1) !== null, 'een dier zonder hek graast gewoon');
const t = animalTarget(cow, rnd, (x, y) => Math.hypot(x - g[0], y - g[1]) > 6, 1);
ok(t === null || Math.hypot(t[0] - g[0], t[1] - g[1]) > 6, 'een geblokkeerd hek: nooit de weg of de sloot op');

// G46 (in beeld gezien): een hek in de sloot (de hoek van de graasrechthoek bij een schuin kavel). Dan schuift het doel naar binnen, de
// kant van het hek op: dichter bij het hek dan het midden van de kudde, en nooit in het geblokkeerde stuk.
{
  const sloot = (x, y) => Math.hypot(x - g[0], y - g[1]) > 6;
  let richting = 0, n2 = 0;
  for (let i = 0; i < 300; i++) {
    const t = animalTarget(cow, rnd, sloot, 1);
    if (!t) continue;
    n2++;
    ok(sloot(t[0], t[1]), 'een doel in de sloot', t.join());
    if (Math.hypot(t[0] - g[0], t[1] - g[1]) < Math.hypot(cow.hx - g[0], cow.hy - g[1]) * 0.75) richting++;
  }
  ok(n2 > 250 && richting / n2 > 0.9, 'een geblokkeerd hek: de koe loopt toch die kant op', `${richting} van ${n2}`);
}

const p3 = fs.readFileSync(new URL('../game/js/parcelambience3d.js', import.meta.url), 'utf8');
ok(p3.includes("if (m.kind === 'cow') a.gate = A.herdGate(h);"), 'alleen koeien krijgen een hek');

console.log(fails ? `milking_test: ${fails} van ${n} FOUT` : `milking_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
