// Kwaliteitsronde 0.70 (#1481): waar de zes ritten van sidejob_bijbaan.js in de wereld gebeuren (ridespots.js) en de
// aanhangerwiskunde van de balenwagen en het gesleepte wrak. Met een nepkaart: boerderijen, een school, een fabriek en een weg.
//   node scripts/ridespots_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../game/js/ridespots.js';

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', e.message.split('\n')[0]); } };
const vak = (x, y, type, s = 10) => ({ type, pts: [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s], [x - s, y - s]] });
// een rechte weg langs y = 0; de gebouwen staan 30 m ernaast
function kaart(gebouwen) {
  return {
    buildingsNear: (x, y, r) => gebouwen.filter((b) => { const c = R.centroid(b.pts); return Math.abs(c.x - x) <= r && Math.abs(c.y - y) <= r; }),
    nearestRoadPoint: (x, y, r) => (Math.abs(y) <= r ? { x, y: 0, road: { cat: 'road' } } : null),
  };
}

t('boerderijen tussen rMin en rMax, dichtstbijzijnde eerst, met het wegpunt ervoor', () => {
  const m = kaart([vak(300, 30, 'farmhouse'), vak(500, 30, 'barn'), vak(400, 30, 'house'), vak(100, 30, 'farm'), vak(2000, 30, 'farm')]);
  const s = R.buildingStops(m, R.FARM_TYPES, { x: 0, y: 0 }, 200, 900);
  assert.deepEqual(s.map((q) => Math.round(q.x)), [300, 500], 'een woonhuis, te dichtbij en te ver tellen niet');
  assert.equal(s[0].y, 0, 'de stop ligt op de weg');
  assert.equal(Math.round(s[0].gebouw.y), 30, 'en kent het gebouw');
});
t('zonder weg in de buurt of zonder geladen kaart: geen stop (de rit valt terug op een straatpunt)', () => {
  assert.deepEqual(R.buildingStops(kaart([vak(300, 200, 'farm')]), R.FARM_TYPES, { x: 0, y: 0 }, 100, 900), []);
  assert.deepEqual(R.buildingStops(null, R.FARM_TYPES, { x: 0, y: 0 }, 100, 900), []);
  assert.deepEqual(R.buildingStops({}, R.FARM_TYPES, { x: 0, y: 0 }, 100, 900), []);
});
t('stops liggen uit elkaar (apart) en niet op een al gekozen plek', () => {
  const m = kaart([vak(300, 30, 'farm'), vak(330, 30, 'barn'), vak(700, 30, 'farm')]);
  const s = R.buildingStops(m, R.FARM_TYPES, { x: 0, y: 0 }, 200, 900, { apart: 80 });
  assert.deepEqual(s.map((q) => Math.round(q.x)), [300, 700]);
  const s2 = R.buildingStops(m, R.FARM_TYPES, { x: 0, y: 0 }, 200, 900, { taken: [{ x: 300, y: 0 }] });
  assert.deepEqual(s2.map((q) => Math.round(q.x)), [700]);
});
t('farmChain: een keten boerderijen, elke stap 220-600 m verder, nooit twee keer dezelfde', () => {
  const m = kaart([vak(300, 30, 'farm'), vak(650, 30, 'farm'), vak(1000, 30, 'cowshed'), vak(1400, 30, 'farm')]);
  const k = R.farmChain(m, { x: 0, y: 0 }, 3);
  assert.deepEqual(k.map((q) => Math.round(q.x)), [300, 650, 1000]);
  assert.equal(R.farmChain(kaart([]), { x: 0, y: 0 }, 3).length, 0, 'geen boerderijen: lege keten');
});
t('nearestOfType vindt de school en de fabriek', () => {
  const m = kaart([vak(900, 30, 'school'), vak(1200, 30, 'industrial')]);
  assert.equal(Math.round(R.nearestOfType(m, R.SCHOOL_TYPES, { x: 0, y: 0 }, 1600).x), 900);
  assert.equal(Math.round(R.nearestOfType(m, R.FACTORY_TYPES, { x: 0, y: 0 }, 1600).x), 1200);
  assert.equal(R.nearestOfType(m, R.SCHOOL_TYPES, { x: 0, y: 0 }, 500), null);
});
t('aanhanger: staat recht achter de trekker en volgt de bocht zonder los te raken', () => {
  const v = { x: 0, y: 0, angle: 0, model: { len: 4 } };
  const bar = 4.45, tr = R.trailerBehind(v, bar);
  assert.ok(Math.abs(tr.x - -(2 + 0.3 + bar)) < 1e-9 && Math.abs(tr.y) < 1e-9);
  // een kwartcirkel van 20 m straal
  for (let k = 1; k <= 200; k++) {
    const a = (k / 200) * Math.PI / 2;
    v.x = 20 * Math.sin(a); v.y = 20 - 20 * Math.cos(a); v.angle = a;
    const h = R.hitchOf(v);
    R.pullTrailer(tr, h, bar);
    assert.ok(Math.abs(Math.hypot(h.x - tr.x, h.y - tr.y) - bar) < 1e-6, 'de dissel blijft even lang');
    assert.ok(Number.isFinite(tr.angle));
  }
  const diff = Math.atan2(Math.sin(v.angle - tr.angle), Math.cos(v.angle - tr.angle));
  assert.ok(diff > 0 && diff < 0.6, 'de wagen loopt in de bocht iets achter: ' + diff);
});
t('een baal valt naast de wagen, niet erop', () => {
  const tr = { x: 10, y: 5, angle: 0.4 };
  for (const side of [1, -1]) for (let k = 0; k < 6; k++) {
    const p = R.baleDrop(tr, side, k);
    const lx = -Math.sin(tr.angle), ly = Math.cos(tr.angle);
    const zij = (p.x - tr.x) * lx + (p.y - tr.y) * ly;
    assert.ok(Math.abs(Math.abs(zij) - 2.2) < 1e-9 && Math.sign(zij) === side, 'zijwaarts 2,2 m');
  }
});
t('de sleepwagen stopt voor het wrak, niet erin', () => {
  const w = { x: 0, y: 0, angle: 0, model: { len: 4.3 } };
  const s = R.towStop(w, 5.4);
  assert.ok(s.x > 4.3 / 2 + 5.4 / 2, 'voor de neus');
});
// de bron: de zes ritten gebruiken deze plekken, één gedeelde hulp en geven hun rekwisieten aan een gast
t('bron: sidejob_bijbaan.js gebruikt de wereldhaken, de gedeelde hulp en ruimt op', () => {
  const src = fs.readFileSync(new URL('../game/js/sidejob_bijbaan.js', import.meta.url), 'utf8');
  for (const s of ['helperActie(c, h)', 'hulpRonde(', 'hulpMogelijk(', 'ritAan(c)', 'ritUit(c)', 'W().doelen', 'W().gebeurtenis', 'W().tik']) assert.ok(src.includes(s), s);
  const w = fs.readFileSync(new URL('../game/js/sidejob_rideworld.js', import.meta.url), 'utf8');
  for (const id of ['fietssoep', 'taxinacht', 'balenrit', 'berging', 'schoolrit', 'melkrit']) assert.match(w, new RegExp(`^const ${id} = \{`, 'm'), id);
  assert.match(w, /export function ritRekwisieten/);
});

console.log(`ridespots_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
