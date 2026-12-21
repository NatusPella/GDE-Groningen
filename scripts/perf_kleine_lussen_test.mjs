// Perf-restpunten (#1591): dedupeVehicles via een raster geeft hetzelfde als de oude paarsgewijze lus, de dedupe-guard
// en de huisdieren-cache ontleden de opslag alleen bij een wijziging.   node scripts/perf_kleine_lussen_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { dedupeVehicles } = await import('../game/js/vehicle.js');
const { dedupeDue, DEDUPE_MAX_SKIPS } = await import('../game/js/dedupeguard.js');
const { loadPetOwnershipVersioned, saveBezit } = await import('../game/js/dierenbezit.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// de oude lus, als referentie
function oud(vehicles) {
  let removed = 0;
  const first = new Map();
  for (let i = 0; i < vehicles.length; i++) if (!first.has(vehicles[i])) first.set(vehicles[i], i);
  for (let i = vehicles.length - 1; i >= 0; i--) {
    const v = vehicles[i];
    if (first.get(v) < i) { vehicles.splice(i, 1); removed++; continue; }
    if (v.driver === 'player' || v.wrecked || v.isBoat) continue;
    for (let j = 0; j < i; j++) {
      const o = vehicles[j];
      if (o.driver === 'player' || o.wrecked || o.isBoat) continue;
      if (Math.abs(o.x - v.x) > 0.6 || Math.abs(o.y - v.y) > 0.6 || (o.model && v.model && o.model.name !== v.model.name) || o.label !== v.label) continue;
      if (Math.abs(Math.atan2(Math.sin(o.angle - v.angle), Math.cos(o.angle - v.angle))) > 0.3) continue;
      vehicles.splice(i, 1); removed++;
      break;
    }
  }
  return removed;
}
let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
for (let ronde = 0; ronde < 40; ronde++) {
  const lijst = [];
  for (let i = 0; i < 120; i++) {
    const o = { x: Math.round(rnd() * 12 * 10) / 10 - 6, y: Math.round(rnd() * 8 * 10) / 10 - 4, angle: rnd() < 0.5 ? 0 : rnd() * 0.5, model: { name: rnd() < 0.8 ? 'a' : 'b' }, label: rnd() < 0.9 ? 'T' : 'U' };
    if (rnd() < 0.05) o.driver = 'player'; if (rnd() < 0.05) o.wrecked = true; if (rnd() < 0.03) o.isBoat = true;
    lijst.push(o);
    if (rnd() < 0.05) lijst.push(o); // dezelfde verwijzing twee keer
  }
  const A = lijst.slice(), B = lijst.slice();
  const ra = oud(A), rb = dedupeVehicles(B);
  ok(ra === rb && A.length === B.length && A.every((v, i) => v === B[i]), 'raster geeft precies de oude uitkomst (ronde ' + ronde + ')');
}
// guard
const g = { len: -1, skips: 0 };
ok(dedupeDue(g, 10), 'eerste keer');
g.len = 10;
ok(!dedupeDue(g, 10), 'zelfde lengte: overslaan');
ok(dedupeDue(g, 11), 'groter: doorlopen');
g.len = 11; dedupeDue(g, 8); ok(g.len === 8, 'kleiner: onthouden');
ok(dedupeDue(g, 9), 'weer groter dan het laagste punt');
g.len = 9; g.skips = 0; let draaide = 0; for (let i = 0; i < DEDUPE_MAX_SKIPS; i++) if (dedupeDue(g, 9)) draaide++;
ok(draaide === 1, 'de vaste verversing draait eens per ' + DEDUPE_MAX_SKIPS);
// cache
let gets = 0, raw = JSON.stringify({ versie: 1, dieren: [] });
const st = { getItem: () => { gets++; return raw; }, setItem: (key, value) => { raw = value; } };
const cache = {};
const b1 = loadPetOwnershipVersioned(st, 'k', cache), b2 = loadPetOwnershipVersioned(st, 'k', cache);
ok(b1 === b2 && gets === 1, 'zelfde versie: geen nieuwe opslagopvraag');
ok(saveBezit(st, 'k', { versie: 1, dieren: [], dag: 5 }), 'opslaan slaagt');
const b3 = loadPetOwnershipVersioned(st, 'k', cache);
ok(b3 !== b1 && b3.dag === 5 && gets === 2, 'na opslaan opnieuw gelezen');
ok(loadPetOwnershipVersioned(null, 'k', cache).dieren.length === 0, 'geen opslag: leeg bezit');
ok(loadPetOwnershipVersioned(st, 'k', cache).dag === 5, 'andere opslag gebruikt geen oude cache');
// Een wijziging uit een ander venster komt via storage binnen.
{
  let storageEvent;
  globalThis.window = { addEventListener: (type, fn) => { if (type === 'storage') storageEvent = fn; } };
  try {
    const B = await import('../game/js/dierenbezit.js?storage-test');
    const local = {};
    const before = B.loadPetOwnershipVersioned(st, 'k', local);
    raw = JSON.stringify({ versie: 1, dieren: [], dag: 6 });
    storageEvent({ key: 'ander' });
    ok(B.loadPetOwnershipVersioned(st, 'k', local) === before, 'andere sleutel laat cache staan');
    storageEvent({ key: 'k' });
    ok(B.loadPetOwnershipVersioned(st, 'k', local).dag === 6, 'gewijzigde sleutel vernieuwt cache');
    raw = null;
    storageEvent({ key: null });
    ok(B.loadPetOwnershipVersioned(st, 'k', local).dag === undefined, 'gewiste opslag vernieuwt cache');
  } finally { delete globalThis.window; }
}
const petsSrc = fs.readFileSync(new URL('../game/js/pets.js', import.meta.url), 'utf8');
ok(/loadPetOwnershipVersioned\(st, KEYS\.dieren, S\.cache\)/.test(petsSrc), 'pets.js gebruikt de cache');
console.log(`perf_kleine_lussen_test: ${n} ok`);
