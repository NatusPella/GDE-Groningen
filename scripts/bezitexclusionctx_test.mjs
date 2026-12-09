// S12 (#1482): bezitlive.setExclusionContext werd nergens aangeroepen, dus de uitsluitlijst kreeg een lege context en je kon het pand
// van een missiedoel of je eigen huis kopen. Nu is de standaardcontext de lopende wereld (bezitexclusionctx.js).
//   node scripts/bezitexclusionctx_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../game/js/bezitexclusionctx.js';
import * as FX from '../game/js/businessexclusion.js';
import { registerMissionQueries, setHomePlace } from '../game/js/missionquery.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };

const defs = [{ id: 'm1', target: { at: [100, 100] } }, { id: 'm2', start: { x: 500, y: 500 } }];
const done = new Set();
registerMissionQueries({ getMissionDefs: () => defs, isMissionCompleted: (i) => done.has(i) });
setHomePlace(() => ({ x: 900, y: 900, name: 'Thuis' }));
const pand = (x, y) => ({ osm: 1, x, y, m2: 100, type: 'retail' });

t('een missiedoel dat nog komt is niet te koop', () => {
  C.__resetForTest();
  const e = FX.excluded(pand(105, 100), C.exclusionContextNow());
  assert.ok(e && e.code === 'missie', JSON.stringify(e));
});
t('na de opdracht komt het pand vrij', () => {
  done.add(0); C.__resetForTest();
  assert.equal(FX.excluded(pand(105, 100), C.exclusionContextNow()), null);
  assert.equal(FX.excluded(pand(505, 500), C.exclusionContextNow()).code, 'missie', 'de andere opdracht loopt nog');
});
t('je eigen huis is niet te koop', () => {
  assert.equal(FX.excluded(pand(905, 900), C.exclusionContextNow()).code, 'eigen');
});
t('een gewoon pand blijft te koop', () => {
  assert.equal(FX.excluded(pand(3000, 3000), C.exclusionContextNow()), null);
});
t('een voorziening dichtbij geeft haar soort', () => {
  const all = [{ kind: 'police', x: 10, y: 10 }, { kind: 'hospital', x: 50, y: 50 }];
  assert.equal(C.facilityAt(12, 10, 15, all), 'police');
  assert.equal(C.facilityAt(200, 200, 15, all), null);
  assert.equal(FX.excluded(pand(12, 10), { facilityAt: (x, y, r) => C.facilityAt(x, y, r, all) }).code, 'hulpdienst');
});
t('bezitlive gebruikt de lopende wereld als standaard', () => {
  const src = readFileSync(new URL('../game/js/bezitlive.js', import.meta.url), 'utf8');
  assert.match(src, /let exclusionContext = exclusionContextNow;/);
});

console.log(fails ? `bezitexclusionctx_test: ${fails} van ${n} mislukt` : `bezitexclusionctx_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
