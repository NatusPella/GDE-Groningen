// #1416: niveau 1 van bestelbus, ambulance en stationwagen houdt de vorm: elke 12-cm-cel van het volle model ligt ook (op een
// kleine marge na) in niveau 1 (geen uitgeholde neus of wiel), en niveau 1 voegt er niet veel bij (geen veeg buiten de romp).
// Vroeger kapte de bovengrens lodMax (1300 tot 1500 driehoeken) de romp met vertexclustering: een bestelbus haalde 0,70.
//   node scripts/vehiclelod_shape_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
await import('three');
await import('../game/js/player.js');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');

const CELL = 0.12;
function voxels(geo) {
  const p = geo.attributes.position.array, s = new Set(), n = 6;
  for (let i = 0; i < p.length; i += 9) {
    for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
      const w = n - u - v, k = (j) => Math.floor((p[i + j] * u + p[i + 3 + j] * v + p[i + 6 + j] * w) / n / CELL);
      s.add(`${k(0)},${k(1)},${k(2)}`);
    }
  }
  return s;
}
const gevallen = {
  bestelbus: { model: { name: 'van', len: 5, wid: 2, color: '#d9d9d9' } },
  ambulance: { model: { name: 'van', len: 5.2, wid: 2, color: '#f1d21c' }, isAmbulance: true },
  stationwagen: { model: { name: 'wagon', len: 4.5, wid: 1.8, color: '#6e937c' } },
  foodtruck: { model: { name: 'foodtruck', len: 5.4, wid: 2.1, color: '#2f6fb0' } },
};
// de kleuren van een geometrie (vertexkleur per hoekpunt, afgerond)
function kleuren(geo) {
  const c = geo.attributes.color, s = new Set();   // getX: een genormaliseerde kleur (Uint8) komt zo als 0..1 terug
  for (let i = 0; i < c.count; i++) s.add(`${Math.round(c.getX(i) * 50)},${Math.round(c.getY(i) * 50)},${Math.round(c.getZ(i) * 50)}`);
  return s;
}
for (const [naam, spec] of Object.entries(gevallen)) {
  const mesh = buildVehicleMesh({ id: 'shape-' + naam, health: 100, ...spec });
  const l = mesh.userData.lods;
  assert.ok(l, naam + ': heeft LOD-niveaus');
  const a = voxels(l.body.geometry), b = voxels(l.m1.geometry);
  let gedekt = 0;
  for (const k of a) if (b.has(k)) gedekt++;
  const dekking = gedekt / a.size, extra = (b.size - gedekt) / b.size;
  assert.ok(dekking >= 0.93, `${naam}: niveau 1 dekt ${dekking.toFixed(2)} van het volle model (min 0,93)`);
  assert.ok(extra <= 0.25, `${naam}: ${extra.toFixed(2)} van niveau 1 ligt buiten het volle model (max 0,25)`);
  // geen veeg: elke kleur van niveau 1 komt uit het volle model (de rood-witte blokken van de ambulance werden een roze band, de
  // vertexclustering middelde de kleuren van een cel); de wielen van niveau 1 zijn eigen kleuren (band en velgschijf)
  const k0 = kleuren(l.body.geometry), wiel = new Set(['1,1,1', '15,16,17']);
  if (mesh.userData.deurenDicht) for (const k of kleuren(mesh.userData.deurenDicht.geometry)) k0.add(k);   // de dichte deuren gaan ook in niveau 1
  const vreemd = [...kleuren(l.m1.geometry)].filter((k) => !k0.has(k) && !wiel.has(k));
  assert.ok(vreemd.length === 0, `${naam}: niveau 1 heeft ${vreemd.length} gemengde kleuren (${vreemd.slice(0, 4).join(' ')})`);
  console.log(`ok ${naam}: dekking ${dekking.toFixed(2)}, ${l.tris.join('/')} driehoeken`);
}
