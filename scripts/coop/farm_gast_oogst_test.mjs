// Samen spelen (#1565, ADR 0069): een gast oogst en levert zijn eigen oogst via Land en bedrijf, net als wie het spel opende.
// Eerst kon hij een volle schuur niet leeg krijgen ("lever je in je eigen spel af"): boeren liep dan vast.
//   node scripts/coop/farm_gast_oogst_test.mjs
import assert from 'node:assert/strict';
import '../node3d.mjs';

const Live = await import('../../game/js/boerderijlive.js');
const Bezit = await import('../../game/js/bezitlive.js');
const LB = await import('../../game/js/loopbaanlive.js');
const Lp = await import('../../game/js/loopbaan.js');
const B = await import('../../game/js/boerderij.js');
const { renderBoerderijPanel } = await import('../../game/js/boerderijui.js');

const opslag = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
};
const handlers = {};
const el = {
  innerHTML: '',
  dataset: {},
  addEventListener: (k, f) => {
    handlers[k] = f;
  },
  querySelector: () => null,
  querySelectorAll: () => [],
};
const camel = (x) =>
  x
    .trim()
    .replace(/^\[data-|\]$/g, '')
    .replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const klik = (data) =>
  handlers.click({
    target: { closest: (sel) => (sel.split(',').some((x) => camel(x) in data) ? { dataset: data } : null) },
  });

const st = opslag();
Bezit.initBezit({ opslag: st });
Live.initBoerderij({ opslag: st });
Live.zetBoerderijVoorTest(null, st);
Bezit.zetBezitVoorTest(null, st);
LB.zetProfielVoorTest(Lp.nieuwProfiel(), opslag());
const gast = { coopRole: 'client', money: 5000, clock: 8, addMessage() {}, coopDeel: null };

renderBoerderijPanel(el, gast);
klik({ bd: 'loon' });
klik({ mc: 'loon', taak: 'ploegen' });
klik({ mc: 'loon', taak: 'zaaien' });
assert.equal(B.fase(Live.getBoerderij()), 'groeit', 'de gast ploegt en zaait met zijn eigen loonwerker');
B.tikUren(Live.getBoerderij(), 100);
klik({ mc: 'loon', taak: 'oogsten' });
assert.ok(Live.getBoerderij().schuur.kg > 0, 'de oogst staat in zijn schuur');
assert.match(el.innerHTML, /data-mc="loon-lever"/, 'een gast ziet de knop om zijn oogst af te leveren');
assert.doesNotMatch(el.innerHTML, /in je eigen spel/);
const geld = gast.money;
klik({ mc: 'loon-lever' });
assert.equal(Live.getBoerderij().schuur.kg, 0, 'de schuur is leeg');
assert.ok(gast.money > geld, 'het geld gaat naar de gast zelf');
assert.match(el.innerHTML, /kg afgeleverd/);

klik({ bd: 'velden' });
assert.doesNotMatch(el.innerHTML, /in je eigen spel/, 'de tekst "doe je in je eigen spel" is weg');
console.log('farm_gast_oogst_test: ok');
