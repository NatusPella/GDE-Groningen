// Zwembadwater (game/js/poolwater.js): de caustic-formule is tegelbaar en begrensd, een golfje groeit en dooft, het water bouwt (zonder renderer).
//   node scripts/poolwater_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { causticAt, ripple, buildPoolWater } = await import('../game/js/poolwater.js');
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok  ' + naam); };
t('caustics: tussen 0 en 1, tegelbaar, bewegen in de tijd en hebben heldere lijnen', () => {
  let max = 0, diff = 0;
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const c = causticAt(i / 40, j / 40, 1); assert.ok(c >= 0 && c <= 1); max = Math.max(max, c); diff += Math.abs(c - causticAt(i / 40, j / 40, 2)); }
  assert.ok(max > 0.5 && diff > 1, `${max} ${diff}`);
  assert.ok(Math.abs(causticAt(0, 0.3, 0) - causticAt(1, 0.3, 0)) < 1e-9, 'tegelbaar in u');
});
t('golfje: groeit en wordt doorzichtig', () => { assert.ok(ripple(1).r > ripple(0).r && ripple(1).a < ripple(0).a && ripple(5).a === 0); });
t('het water bouwt en beweegt zonder fout', () => {
  const grp = new THREE.Group(); const w = buildPoolWater(grp, { len: 25, wid: 12.5, lanes: 5, waterH: 0.82 });
  for (let i = 0; i < 200; i++) w.update(i / 60, { x: 3, z: 1, speed: 2 }, 2);
  w.update(5, null, 0); assert.ok(grp.children.length >= 8);
});
console.log(n + ' tests groen');
