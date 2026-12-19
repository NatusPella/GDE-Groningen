// De vaste lijndienst en de echte bussen (#1375): lijnbussen.js, puur.   node scripts/lijnbussen_test.mjs
import assert from 'node:assert/strict';
import { prepareLine } from '../game/js/busroutes.js';
import { dienstVanLijn } from '../game/js/scheduledline.js';
import { busOpLijn, haltes, ritVanBus, haltetekst } from '../game/js/lijnbussen.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')); process.exitCode = 1; } };
// een rechte lijn van 3 km met vier haltes, de weg loopt langs de x-as
const line = prepareLine({ id: 'L1', ref: '1', pts: [[0, 0], [1500, 0], [3000, 0]], stops: [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 2000, y: 0 }, { x: 3000, y: 0 }] });
const dienst = dienstVanLijn(line, { eersteS: 6 * 3600, intervalS: 600 });

t('een bus op de weg hoort bij de lijn, een bus ernaast niet', () => {
  assert.ok(line && line.stops.length >= 4);
  assert.ok(Math.abs(busOpLijn(line, { x: 500, y: 3 }).s - 500) < 1);
  assert.equal(busOpLijn(line, { x: 500, y: 60 }), null); assert.equal(busOpLijn(line, { x: NaN, y: 0 }), null); assert.equal(busOpLijn(null, { x: 0, y: 0 }), null);
});
t('per halte de eerste bus die nog komt, met een eta; voorbij is voorbij; zonder bussen eta null', () => {
  const h = haltes(line, [{ id: 'a', x: 500, y: 0, speed: 10 }, { id: 'b', x: 1500, y: 0, speed: 10 }]);
  assert.equal(h[0].bus, null, 'de beginhalte is voorbij voor beide');
  assert.equal(h[1].bus, 'a'); assert.equal(h[1].eta, 50);
  assert.equal(h[2].bus, 'b', 'b komt het eerst aan halte 3'); assert.equal(h[2].eta, 50);
  assert.equal(h[3].bus, 'b');
  assert.ok(haltes(line, []).every((x) => x.eta === null));
  const stil = haltes(line, [{ id: 'c', x: 0, y: 0, speed: 0 }]); assert.ok(stil[1].eta > 0 && Number.isFinite(stil[1].eta), 'een stilstaande bus krijgt een schatting');
  assert.deepEqual(haltes(null, []), []);
});
t('de bus die het dichtst bij het begin staat rijdt de volgende rit, verder op de lijn een eerdere', () => {
  const bussen = [{ id: 'a', x: 100, y: 0 }, { id: 'b', x: 2500, y: 0 }, { id: 'zij', x: 100, y: 500 }];
  const nu = 6 * 3600 + 700;                       // de volgende vertrek is k=2 (6:20)
  const a = ritVanBus(dienst, line, bussen, bussen[0], nu), b = ritVanBus(dienst, line, bussen, bussen[1], nu);
  assert.equal(a.k, 2); assert.equal(b.k, 1); assert.equal(b.om, 6 * 3600 + 600);
  assert.equal(ritVanBus(dienst, line, bussen, bussen[2], nu), null, 'een bus naast de lijn rijdt geen rit');
  assert.equal(ritVanBus(dienst, line, bussen, { id: 'x', x: 50, y: 0 }, nu), null, 'een bus die niet in de lijst staat telt niet');
  assert.equal(ritVanBus(dienst, line, [{ id: 'a', x: 2900, y: 0 }, { id: 'b', x: 2800, y: 0 }, { id: 'c', x: 2700, y: 0 }], { id: 'a', x: 2900, y: 0 }, 6 * 3600 + 10).k, 0, 'nooit onder rit 0');
});
t('de tekst bij een halte: bus eraan, over minuten, rooster of niets', () => {
  assert.equal(haltetekst({ bus: 'a', eta: 10 }), 'De bus komt eraan.');
  assert.match(haltetekst({ bus: 'a', eta: 300 }), /over 5 minuten/); assert.match(haltetekst({ bus: 'a', eta: 60 }), /over 1 minuut\./);
  assert.match(haltetekst({ bus: null, eta: null }, { om: 6 * 3600 + 600 }), /om 6:10/); assert.equal(haltetekst({ bus: null }), 'Nu geen bus.');
});
console.log(`lijnbussen_test: ${n} ok`);
