// De polsstok en het zweven aan de speler gehangen (#1667): met een nepspeler, een nepkaart en een nepinvoer.
//   node scripts/bewegenlive_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const { polsStap, zweefStap } = await import('../game/js/bewegenlive.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
const kaart = { surfaceAt: (x) => ({ z: x >= 2 && x <= 5 ? -1.5 : 0 }), groundHeightAt: () => 0, elev: null, terrainOn: false, roadsNear: () => [], buildingsNear: () => [], waterNear: () => [], propsNear: () => [], treesNear: () => [], greenNear: () => [] };
const speler = (o = {}) => ({ x: 1, y: 0, z: 0, gz: 0, vz: 0, vx: 0, vy: 0, angle: 0, radius: 0.4, inVehicle: null, vault: null, ...o });
const wereld = (keys, o = {}) => ({ map: kaart, camYaw: 0, time: 0, paused: false, input: { isDown: (k) => keys.has(k) }, addMessage: () => {}, audioEvents: [], ...o });

t('zweven alleen hoog, vallend en met Spatie vast', () => {
  const keys = new Set([' ']);
  const w = wereld(keys);
  let p = speler({ z: 10, vz: -5 });
  assert.equal(zweefStap(p, w, 1 / 60, { angle: 0 }), true);
  assert.ok(p.vz >= -2.2 - 1e-9 && p.zweeft);
  assert.equal(w.audioEvents.length >= 1, true, 'geluid bij het openen');
  p = speler({ z: 2, vz: -5 });
  assert.equal(zweefStap(p, w, 1 / 60, null), false, 'te laag');
  p = speler({ z: 10, vz: -5 });
  assert.equal(zweefStap(p, wereld(new Set()), 1 / 60, null), false, 'zonder Spatie val je gewoon');
  p = speler({ z: 10, vz: 3 });
  assert.equal(zweefStap(p, w, 1 / 60, null), false, 'stijgend is geen zweven');
  p = speler({ z: 10, vz: -5, inVehicle: {} });
  assert.equal(zweefStap(p, w, 1 / 60, null), false);
});
t('zweven stopt na de maximale tijd en houdt de val onder de schadegrens', () => {
  const w = wereld(new Set([' ']));
  const p = speler({ z: 500, vz: -9 });
  let i = 0; while (zweefStap(p, w, 0.1, null) && i++ < 1000);
  assert.ok(i >= 249 && i < 260, `rond 25 s, was ${i}`);
  const q = speler({ z: 30, vz: -20 });
  zweefStap(q, w, 1 / 60, null);
  assert.ok(q.vz >= -2.2 - 1e-9);
});
t('een polsstok: vasthouden laadt, loslaten springt over de sloot', () => {
  const keys = new Set(['x']);
  const w = wereld(keys);
  const p = speler();
  for (let i = 0; i < 60; i++) assert.equal(polsStap(p, w, 1 / 60, { angle: 0 }), false);
  assert.ok(p.polsLaad > 0.9);
  keys.delete('x');
  // hoek 0 is +x in de spelwereld (cos, sin); de sloot ligt in +x van 2 tot 5
  assert.equal(polsStap(p, w, 1 / 60, { angle: 0 }), true);
  assert.ok(p.vault && p.vault.tx > 5, `landing ${p.vault && p.vault.tx}`);
  assert.ok(p.polsWacht > 0);
});
t('een tik springt niet, een lopende cooldown ook niet, een voertuig ook niet', () => {
  const keys = new Set(['x']);
  const w = wereld(keys);
  let p = speler();
  polsStap(p, w, 0.05, null); keys.delete('x');
  assert.equal(polsStap(p, w, 1 / 60, null), false);
  keys.add('x'); p = speler({ inVehicle: {} });
  for (let i = 0; i < 60; i++) polsStap(p, w, 1 / 60, null);
  keys.delete('x');
  assert.equal(polsStap(p, w, 1 / 60, null), false);
});
t('een te korte sprong in het water: melding en niet springen', () => {
  const keys = new Set(['x']);
  let melding = '';
  const w = wereld(keys, { addMessage: (m) => { melding = m; } });
  const p = speler({ x: 1.5 });
  // net genoeg lading voor een korte boog
  for (let i = 0; i < 15; i++) polsStap(p, w, 1 / 60, { angle: 0 });
  keys.delete('x');
  const r = polsStap(p, w, 1 / 60, { angle: 0 });
  assert.equal(r, false); assert.match(melding, /haal je niet/);
});
console.log(`${n} groepen ok`);
