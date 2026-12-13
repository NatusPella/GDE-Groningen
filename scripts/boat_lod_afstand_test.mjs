// Bootmodellen op 5, 20 en 60 m (#1376, audit vervoer-water-lucht): de romp bestaat in elke maat zonder gaten of NaN, en het LOD-niveau hangt af van de afstand tot de RAND van de romp,
// niet tot het midden: een schip van 50 m op 20 m afstand toont zijn boeg nog in het volle niveau. Puur wat zonder beeld kan: geometrie en afstanden; hoe het eruitziet is niet beoordeeld.
//   node scripts/boat_lod_afstand_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { BOAT_KINDS } = await import('../game/js/boattypes.js');
const { buildShipMesh } = await import('../game/js/models3d_vehicles.js');
const { lodLevelsForFade } = await import('../game/js/lodregistry.js');

let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 4).join(' | ')); } };
// vijf maten: sloep (5,5 m), skutsje (15 m), sleper (26 m), spits (38,5 m), kempenaar (50 m) en het zeeschip (86 m)
const MATEN = ['sloep', 'skutsje', 'zeeSleper', 'spits', 'kempenaar', 'zeeVracht'];
const bouw = (k) => { const model = BOAT_KINDS[k]; return buildShipMesh({ id: 7, model, isBoat: true }); };

for (const k of MATEN) {
  t(`${k}: de romp is een echte lijst driehoeken zonder NaN en past bij de opgegeven maat`, () => {
    const g = bouw(k), model = BOAT_KINDS[k];
    let driehoeken = 0, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const p = o.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) for (let a = 0; a < 3; a++) { const v = [p.getX(i), p.getY(i), p.getZ(i)][a]; assert.ok(Number.isFinite(v), 'NaN in de geometrie'); min[a] = Math.min(min[a], v); max[a] = Math.max(max[a], v); }
      if (!String(o.name).startsWith('lod:')) driehoeken += o.geometry.index ? o.geometry.index.count / 3 : p.count / 3;
    });
    assert.ok(driehoeken >= 40, `te weinig driehoeken: ${driehoeken}`);
    const lang = max[0] - min[0], breed = max[2] - min[2];
    assert.ok(lang >= model.len * 0.85 && lang <= model.len * 1.35, `lengte ${lang.toFixed(1)} tegen ${model.len}`);
    assert.ok(breed >= model.wid * 0.7 && breed <= model.wid * 1.8, `breedte ${breed.toFixed(1)} tegen ${model.wid}`);
    assert.ok(g.userData.lod && g.userData.lod.kind === 'boat', 'de romp heeft zijn LOD-niveaus');
    assert.ok(g.userData.lodRadius >= 0 && g.userData.lodRadius <= model.len / 2);
  });
}
// de rekenregel van updateLodObjects: afstand tot de rand = afstand tot het midden min de straal
const niveau = (d, straal) => { const rand = Math.max(0, d - straal); return Math.min(...lodLevelsForFade('boat', rand, { levels: 3, slack: 0 })); };
for (const [k, vanRand] of [['sloep', 5], ['kempenaar', 5], ['zeeVracht', 5], ['spits', 20], ['kempenaar', 20], ['zeeVracht', 20]]) {
  t(`${k}: op ${vanRand} m van de boeg staat de romp in het volle niveau (niet in het lichtere niveau van het midden)`, () => {
    const m = BOAT_KINDS[k], straal = Math.max(0, m.len / 2 - 3), vanMidden = vanRand + m.len / 2;
    assert.equal(niveau(vanMidden, straal), 0, `${k}: de rand is ${vanRand} m weg, het midden ${vanMidden} m`);
  });
}
t('op 60 m van de rand is een groot schip nog te zien (geen cull) en zit in een lager niveau dan op 5 m', () => {
  const m = BOAT_KINDS.kempenaar, straal = m.len / 2 - 3;
  assert.ok(lodLevelsForFade('boat', 60 + m.len / 2 - straal, { levels: 3, slack: 0 }).length >= 1);
  assert.ok(niveau(60 + m.len / 2, straal) >= niveau(5 + m.len / 2, straal));
});
console.log(`boat_lod_afstand_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
