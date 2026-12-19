// Het interieurminimum per zaak (#1694, #1554): elke soort en variant heeft op een gewone hal (60 m2 of meer) minstens wat erbij hoort
// (interiorminimum.js), met vier seeds en drie maten. Vond een echte fout: de keukenwand van een café en restaurant haalde de bar weg.
//   node scripts/interior_minimum_test.mjs
import './node3d.mjs';
import { variantMatrix } from './interieur_dekking_audit.mjs';
import { building } from './interior_fixtures.mjs';
import { planInterior } from '../game/js/interiorrules.js';
import { mulberry32 } from '../game/js/rng.js';
import { minimumFor, minimumGaps, MIN_HALL_AREA, MINIMUM } from '../game/js/interiorminimum.js';
import { ITEM_TYPES } from '../game/js/interiorlayout.js';

let bad = 0, n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ' (' + info + ')' : '')); } };

ok(Object.values(MINIMUM).every((eisen) => eisen.every((any) => any.length && any.every((t) => ITEM_TYPES.includes(t)))), 'elke eis noemt bestaande itemtypen');
ok(minimumGaps({ items: [{ type: 'counter' }] }, 'winkel', 'kapper').length === 4, 'een kale kamer mist de eisen van een kapper', minimumGaps({ items: [{ type: 'counter' }] }, 'winkel', 'kapper').join());
ok(minimumGaps({ items: [] }, 'woning', null).length === 0 && minimumFor('woning').length === 0, 'een soort zonder eisen mist niets');

const maten = [[8, 10], [10, 12], [14, 16]];
let gecontroleerd = 0;
for (const r of variantMatrix()) {
  const naam = r.kind + (r.sub ? '/' + r.sub : '');
  for (const [w, d] of maten) {
    if (w * d < MIN_HALL_AREA) continue;
    for (let s = 1; s <= 4; s++) {
      const x = building(r.kind, r.sub, w, d, mulberry32(s * 31));
      const p = planInterior(x.b, { spot: x.spot, upper: false });
      if (!p.ok) continue; // een hal die te klein of niet te betreden is, valt buiten het minimum
      gecontroleerd++;
      const gaten = minimumGaps(p.layout, r.kind, r.sub);
      ok(!gaten.length, `${naam} ${w}x${d} seed ${s} mist`, gaten.join(' en '));
    }
  }
}
ok(gecontroleerd > 100, 'er zijn genoeg varianten gecontroleerd', String(gecontroleerd));
console.log(`interior_minimum_test: ${n - bad}/${n} ok (${gecontroleerd} plannen)`);
process.exit(bad ? 1 : 0);
