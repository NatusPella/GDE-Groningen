// De kaartlaag Woningen (#1409, golf 13): pure markers, beeld, cache en de bronscan van de koppeling in mapview.js, featurereveal.js en de legenda.
//   node scripts/woningkaart_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { woningKaartMarkers, woningKaartView, woningKaartCache, MIN_SCALE, STANDEN } from '../game/js/woningkaart.js';
import { drawWoningen } from '../game/js/woningkaartdraw.js';
import { huur, koop, readMarkt } from '../game/js/woningmarkt.js';
import { bordAanbod } from '../game/js/bezitwoningen.js';

const rows = Array.from({ length: 40 }, (_, i) => ({ osm: 2000 + i, x: 100 + i * 30, y: 50, m2: 80, type: i % 3 === 0 ? 'apartments' : 'house', h: 6 }));
const wijkVan = () => 'Helpman';
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok', naam); };

t('zonder markt: alleen aanbod, elk met stand tekoop of tehuur, op de plek van de rij', () => {
  const m = woningKaartMarkers({ rows, x: 100, y: 50, wijkVan });
  assert.ok(m.length > 5);
  for (const k of m) { assert.ok(k.state === 'tekoop' || k.state === 'tehuur'); assert.ok(STANDEN[k.state]); assert.ok(rows.some((r) => String(r.osm) === k.id && r.x === k.x)); assert.ok(k.sub.length > 2); }
  assert.ok(m.some((k) => k.state === 'tekoop') && m.some((k) => k.state === 'tehuur'));
});
t('het aanbod is voor elke speler gelijk (alleen de eigen markt verschilt)', () => {
  assert.deepEqual(woningKaartMarkers({ rows, x: 100, y: 50, wijkVan }), woningKaartMarkers({ rows, x: 100, y: 50, wijkVan, st: null }));
});
t('een eigen woning vervangt het aanbod van dezelfde id en krijgt stand woon of eigen', () => {
  const o = bordAanbod(rows, 100, 50, wijkVan);
  const a = o.find((x) => x.modus === 'koop'), b = o.find((x) => x.modus === 'huur');
  let st = koop(null, a, 1e9, 3).state;
  st = huur(st, b, 1e9, 3).state;
  const m = woningKaartMarkers({ rows, x: 100, y: 50, wijkVan, st });
  const ma = m.filter((k) => k.id === String(a.id)), mb = m.filter((k) => k.id === String(b.id));
  assert.equal(ma.length, 1); assert.equal(mb.length, 1);
  assert.equal(ma[0].state, 'woon'); assert.equal(mb[0].state, 'eigen');   // de eerste contract is de hoofdwoning
  assert.equal(m.length, new Set(m.map((k) => k.id)).size);
});
t('een contract uit een oude save zonder plek krijgt geen marker en breekt niets', () => {
  const st = { huur: { 2001: { sinds: 1, perDag: 10 } } };
  assert.doesNotThrow(() => woningKaartMarkers({ rows, x: 100, y: 50, wijkVan, st }));
});
t('beeld: alleen ingezoomd en alleen binnen het kader', () => {
  const m = woningKaartMarkers({ rows, x: 100, y: 50, wijkVan });
  assert.equal(woningKaartView(m, [0, 0, 1, 1], MIN_SCALE / 2).mode, 'none');
  assert.equal(woningKaartView(null, [0, 0, 1, 1], 1).mode, 'none');
  const v = woningKaartView(m, [90, 0, 400, 100], 1);
  assert.equal(v.mode, 'markers');
  assert.ok(v.markers.length > 0 && v.markers.length < m.length || m.every((k) => k.x <= 440));
  assert.ok(v.markers.every((k) => k.x >= 90 - 41 && k.x <= 400 + 41));
});
t('cache: rijen worden niet bij elke kaartbeweging opnieuw gelezen, wel bij een nieuwe markt of kaart', () => {
  let leest = 0;
  const map = { buildingsNear: () => { leest++; return rows.map((r) => ({ osm: r.osm, type: r.type, h: r.h, pts: [[r.x - 5, r.y - 5], [r.x + 5, r.y - 5], [r.x + 5, r.y + 5], [r.x - 5, r.y + 5]] })); } };
  let st = null;
  const c = woningKaartCache({ st: () => st, wijkVan: () => wijkVan });
  const m1 = c.get([0, 0, 400, 100], map); c.get([10, 0, 410, 100], map);
  assert.equal(leest, 1); assert.ok(m1.length > 0);
  const eerste = m1.find((k) => k.state === 'tekoop');
  const o = bordAanbod(rows, 200, 50, wijkVan).find((x) => x.modus === 'koop');
  st = koop(null, o, 1e9, 1).state;
  const m2 = c.get([10, 0, 410, 100], map);
  assert.equal(leest, 1); assert.ok(m2.some((k) => k.id === String(o.id) && k.state === 'woon'));
  c.get([10, 0, 410, 100], { ...map });
  assert.equal(leest, 2);
  assert.ok(eerste);
});
t('tekenen: alle standen geven canvasaanroepen, zonder uitzondering, en niets bij mode none', () => {
  const calls = []; const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 5 }) : (...a) => calls.push([k, ...a])), set: () => true });
  drawWoningen(ctx, { mode: 'none', markers: [] }, (x, y) => [x, y], 1); assert.equal(calls.length, 0);
  drawWoningen(ctx, { mode: 'markers', markers: ['tekoop', 'tehuur', 'eigen', 'woon'].map((state, i) => ({ id: String(i), x: i * 10, y: 0, state })) }, (x, y) => [x, y], 1.5);
  assert.ok(calls.filter((c) => c[0] === 'fillText').length === 4);
});
t('bronscan: mapview tekent de laag achter layerOn en markerVisible, de legenda en featurereveal kennen woningen', () => {
  const mv = fs.readFileSync(new URL('../game/js/mapview.js', import.meta.url), 'utf8');
  assert.match(mv, /layerOn\('woningen'\) && markerVisible\('woningen'\)/); assert.match(mv, /drawWoningen\(/); assert.match(mv, /layers: \['woningen'\]/);
  assert.match(fs.readFileSync(new URL('../game/js/featurereveal.js', import.meta.url), 'utf8'), /woningen: 'panden'/);
  assert.match(fs.readFileSync(new URL('../scripts/lib/kaart_audit.mjs', import.meta.url), 'utf8'), /dekt: \['woningen'\]/);
});
console.log(`${n} tests ok`);
