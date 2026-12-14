// Spookrijder voor de ringrace en de Hogelandrit (#1686): opnemen, bewaren bij een snellere rit, afspelen op dezelfde tijd.
//   node scripts/spookrit_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spookStart, spookStap, spookKlaar } from '../game/js/spookrit.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
// een rit van `totaal` seconden langs de x-as met een vaste snelheid
const rij = (s, totaal, snelheid) => { for (let x = 0; x <= totaal + 1e-9; x += 1 / 30) spookStap(s, x, x * snelheid, 3, 0.5); };

t('de eerste rit heeft geen spook en wordt bewaard', () => {
  const opslag = mem();
  const s = spookStart(opslag, 'ringrace-solo');
  assert.equal(s.ghost, null);
  assert.equal(spookStap(s, 1, 10, 3, 0), null);
  rij(s, 40, 20);
  assert.equal(spookKlaar(opslag, s, 40), true);
  assert.equal(spookKlaar(opslag, s, 40), false, 'een rit bewaart maar een keer');
  assert.equal(spookStart(opslag, 'andere-rit').ghost, null, 'een andere rit heeft zijn eigen spook');
});

t('de volgende rit speelt het spook af op dezelfde tijd', () => {
  const opslag = mem();
  const a = spookStart(opslag, 'hogelandrit'); rij(a, 60, 10); spookKlaar(opslag, a, 60);
  const b = spookStart(opslag, 'hogelandrit');
  assert.ok(b.ghost, 'het spook is geladen');
  const p = spookStap(b, 30, 0, 0, 0);
  assert.ok(Math.abs(p.x - 300) < 1, `spook na 30 s op x=300, was ${p.x}`);
  assert.equal(spookStap(b, 90, 0, 0, 0), null, 'na zijn eindtijd is het spook weg');
});

t('alleen een snellere rit vervangt het spook; een trage niet', () => {
  const opslag = mem();
  const a = spookStart(opslag, 'r'); rij(a, 50, 10); assert.equal(spookKlaar(opslag, a, 50), true);
  const trager = spookStart(opslag, 'r'); rij(trager, 70, 7); assert.equal(spookKlaar(opslag, trager, 70), false);
  const sneller = spookStart(opslag, 'r'); rij(sneller, 45, 11); assert.equal(spookKlaar(opslag, sneller, 45), true);
  assert.equal(spookStart(opslag, 'r').ghost.total, 45);
});

t('rare invoer breekt niets en een kapotte opslag geeft geen spook', () => {
  const s = spookStart(mem(), 'r');
  assert.equal(spookStap(null, 1, 1, 1, 1), null);
  assert.equal(spookStap(s, NaN, 1, 1, 1), null);
  assert.equal(spookStap(s, 1, NaN, 1, 1), null);
  assert.equal(spookKlaar(mem(), null, 10), false);
  assert.equal(spookKlaar(mem(), s, 0), false);
  const stuk = { getItem: () => { throw new Error('geblokkeerd'); }, setItem: () => { throw new Error('geblokkeerd'); } };
  assert.equal(spookStart(stuk, 'r').ghost, null);
});

t('de ringrace en de Hogelandrit gebruiken het spook (bronscan) en een gast rijdt er geen', () => {
  const lees = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  for (const f of ['ringrace.js', 'streekuitdaginglive.js']) {
    const bron = lees(f);
    assert.ok(/spookStart\(/.test(bron) && /spookStap\(/.test(bron) && /spookKlaar\(/.test(bron), f);
    assert.ok(/showGhostCar\(null\)/.test(bron), f + ' ruimt het spook op');
  }
  assert.ok(!/spook/i.test(lees('streekuitdaginglive.js').split('function gastStart')[1] || ''), 'de gastkant doet niets met het spook');
});

console.log(`spookrit_test: ${n}/${n}`);
