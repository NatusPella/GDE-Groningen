// Verkeer en voetgangers rond een gast ver van de gastheer (#1603 bevinding 17 en 26): de afstand loopt tot de dichtstbijzijnde focus.
//   node scripts/foci_afstand_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { afstandTotDichtstbij } from '../game/js/coopfoci.js';

let n = 0;
const t = (naam, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const pedAfstand = (w, p) => afstandTotDichtstbij(w, p.x, p.y, w.player);
t('afstandTotDichtstbij: alleen de gastheer: gewone afstand', () => {
  const w = { player: { x: 0, y: 0 } };
  assert.equal(Math.round(pedAfstand(w, { x: 300, y: 400 })), 500);
});
t('afstandTotDichtstbij: een gast ver van de host trekt de voetganger binnen bereik', () => {
  const w = { player: { x: 0, y: 0 }, coopFoci: [{ x: 0, y: 0, host: true }, { x: 2000, y: 0 }] };
  assert.ok(pedAfstand(w, { x: 2050, y: 30 }) < 220, 'bij de gast: binnen 220 m, dus een route');
  assert.ok(pedAfstand(w, { x: 1000, y: 0 }) > 220, 'ver van beiden: geen route');
});
t('de routeplanner van voetgangers gebruikt die afstand (bronscan)', () => {
  assert.ok(lees('game/js/pedroutes.js').includes('afstandTotDichtstbij(world, ped.x, ped.y, hoofdspeler(world)) > 220'));
});
t('vastgelopen verkeer wordt niet weggehaald voor de ogen van een gast (bronscan)', () => {
  for (const f of ['game/js/vehicle.js', 'game/js/vehicle/buspop.js']) {
    const src = lees(f);
    assert.ok(!src.includes('stuckClearable(world, v, Math.hypot(v.x - player.x'), `${f}: stuckClearable krijgt de focusafstand`);
    assert.ok(/stuckClearable\(world, v, (host\.)?focusAfstand\(/.test(src), `${f}: focusAfstand doorgegeven`);
  }
});
console.log(`foci_afstand_test: ${n}/${n} ok`);
