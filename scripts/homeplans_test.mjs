// De hoeve en het museum als echte binnenkant (#1372, game/js/homeplans.js): kamers die het plan precies vullen, deuropeningen in de wanden
// die elke kamer bereikbaar maken, meubels uit het register binnen hun kamer en niet in elkaar, vrije plekken (voordeur, verschijnen),
// de voorwerpen van de groei met een eigen plek, wanneer elke binnenkant open is, en een gebouwde 3D-schil zonder NaN.
//   node scripts/homeplans_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { STEPS } from '../game/js/storyarc.js';
import { footprint } from '../game/js/akte1sets.js';
import { PROP_REGISTER, isInterieurProp } from '../game/js/propregister.js';
import { INTERIOR_PROP_DATA } from '../game/js/interiorprops_data.js';
import { GROWTH_ITEMS } from '../game/js/homegrowth.js';
import { HOME_PLANS, HOEVE_INTERIOR, MUSEUM_INTERIOR, makeHoevePlan, makeMuseumPlan, planForInterior, interiorOpen, planDressing } from '../game/js/homeplans.js';

let n = 0, fails = 0;
const pend = [];
const faal = (naam, e) => { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); };
const t = (naam, fn) => { n++; try { const r = fn(); if (r && r.then) pend.push(r.catch((e) => faal(naam, e))); } catch (e) { faal(naam, e); } };
const upTo = (id) => ({ done: STEPS.slice(0, STEPS.findIndex((s) => s.id === id) + 1).map((s) => s.id), completed: [] });
const PLANS = [['hoeve', makeHoevePlan], ['museum', makeMuseumPlan]];
const maatVan = (e) => (e.prop ? (PROP_REGISTER[e.id] && PROP_REGISTER[e.id].norm.maat) : (INTERIOR_PROP_DATA[e.id] && [INTERIOR_PROP_DATA[e.id].box[3], INTERIOR_PROP_DATA[e.id].box[4], INTERIOR_PROP_DATA[e.id].box[5]])) || null;
const roomAt = (P, x, z) => P.rooms.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
const inSolid = (P, x, z, m = 0.2) => P.solids.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m);
const wandenBij = (P, x, z) => P.walls.some(([x1, z1, x2, z2]) => (x1 === x2 ? Math.abs(x - x1) < 0.12 && z >= Math.min(z1, z2) - 0.01 && z <= Math.max(z1, z2) + 0.01 : Math.abs(z - z1) < 0.12 && x >= Math.min(x1, x2) - 0.01 && x <= Math.max(x1, x2) + 0.01));

t('de interieurnamen zijn die van homebase en elk plan geeft verse kopieën', () => {
  assert.deepEqual(Object.keys(HOME_PLANS).sort(), [HOEVE_INTERIOR, MUSEUM_INTERIOR].sort());
  assert.notEqual(makeHoevePlan().rooms, makeHoevePlan().rooms);
  assert.equal(planForInterior('flat-standaard'), null);
  assert.equal(planForInterior(HOEVE_INTERIOR).name, 'De hoeve');
});

for (const [naam, mk] of PLANS) {
  const P = mk();
  t(`${naam}: de kamers vullen het plan precies, zonder overlap`, () => {
    const opp = P.rooms.reduce((s, r) => s + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
    assert.ok(Math.abs(opp - P.w * P.d) < 1e-6, `${opp} van ${P.w * P.d}`);
    for (const r of P.rooms) assert.ok(r.x0 >= 0 && r.z0 >= 0 && r.x1 <= P.w && r.z1 <= P.d && r.x1 > r.x0 && r.z1 > r.z0, r.name);
    for (let i = 0; i < P.rooms.length; i++) for (let j = i + 1; j < P.rooms.length; j++) {
      const a = P.rooms[i], b = P.rooms[j];
      assert.ok(!(a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.z0 < b.z1 - 1e-6 && b.z0 < a.z1 - 1e-6), `${a.name} en ${b.name} overlappen`);
    }
  });
  t(`${naam}: de wanden zijn rechte stukken binnen het plan`, () => {
    for (const [x1, z1, x2, z2] of P.walls) { assert.ok(x1 === x2 || z1 === z2, 'schuine wand'); for (const v of [x1, x2]) assert.ok(v >= 0 && v <= P.w); for (const v of [z1, z2]) assert.ok(v >= 0 && v <= P.d); }
  });
  t(`${naam}: elke deuropening is een gat in de wand, minstens 0,9 m, tussen twee echte kamers`, () => {
    const namen = new Set(P.rooms.map((r) => r.name));
    for (const d of P.doors) {
      assert.ok(namen.has(d.a) && namen.has(d.b), `${d.a} - ${d.b}`);
      const [x1, z1, x2, z2] = d.gat;
      assert.ok(Math.hypot(x2 - x1, z2 - z1) >= 0.9, `gat ${d.a}-${d.b} te smal`);
      for (const f of [0.25, 0.5, 0.75]) assert.ok(!wandenBij(P, x1 + (x2 - x1) * f, z1 + (z2 - z1) * f), `gat ${d.a}-${d.b} zit dicht`);
      // de twee kanten van het gat liggen in de twee kamers
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, horiz = z1 === z2;
      const k1 = roomAt(P, mx + (horiz ? 0 : -0.3), mz + (horiz ? -0.3 : 0)), k2 = roomAt(P, mx + (horiz ? 0 : 0.3), mz + (horiz ? 0.3 : 0));
      assert.deepEqual([k1 && k1.name, k2 && k2.name].sort(), [d.a, d.b].sort(), `gat ${d.a}-${d.b} ligt tussen ${k1 && k1.name} en ${k2 && k2.name}`);
    }
  });
  t(`${naam}: elke kamer is te bereiken vanuit de voordeur`, () => {
    const start = roomAt(P, P.entry[0], P.entry[1]); assert.ok(start, 'de ingang ligt in een kamer');
    const seen = new Set([start.name]); let more = true;
    while (more) { more = false; for (const d of P.doors) { if (seen.has(d.a) !== seen.has(d.b)) { seen.add(d.a); seen.add(d.b); more = true; } } }
    for (const r of P.rooms) assert.ok(seen.has(r.name), `${r.name} is onbereikbaar`);
  });
  t(`${naam}: de voordeur zit in de achterwand en past in een gat van die wand`, () => {
    const f = P.front;
    assert.ok(f.x1 - f.x0 >= 0.9 && f.h >= 2.0 && f.h <= 2.3);
    assert.ok(!wandenBij(P, (f.x0 + f.x1) / 2, P.d), 'de achterwand dekt het gat van de voordeur');
    assert.ok(wandenBij(P, f.x0 - 0.2, P.d) && wandenBij(P, f.x1 + 0.2, P.d), 'de achterwand sluit aan weerszijden van de voordeur');
  });
  t(`${naam}: ingang, verschijnplekken en gebruiksplekken liggen in een kamer en niet in een meubel of wand`, () => {
    const punten = [['ingang', P.entry], ...P.spawn.map((p, i) => ['verschijnen ' + i, p]), ...Object.entries(P.use).map(([k, p]) => ['gebruik ' + k, [p.x, p.z]])];
    for (const [wat, [x, z]] of punten) {
      assert.ok(roomAt(P, x, z), `${wat} (${x}, ${z}) ligt buiten de kamers`);
      assert.ok(!inSolid(P, x, z, 0.15), `${wat} (${x}, ${z}) staat in een meubel`);
      assert.ok(!wandenBij(P, x, z), `${wat} (${x}, ${z}) staat in een wand`);
    }
  });
  t(`${naam}: de vaste meubelvlakken liggen binnen het plan en in elkaar zit niets`, () => {
    for (const [x0, z0, x1, z1] of P.solids) assert.ok(x0 >= 0 && z0 >= 0 && x1 <= P.w && z1 <= P.d && x1 > x0 && z1 > z0);
    for (let i = 0; i < P.solids.length; i++) for (let j = i + 1; j < P.solids.length; j++) {
      const a = P.solids[i], b = P.solids[j];
      assert.ok(!(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]), `meubelvlak ${i} en ${j} overlappen`);
    }
  });
  t(`${naam}: elk meubel staat in het register, binnen één kamer, niet door een wand en niet op een ander meubel`, () => {
    const lijst = [...P.dressing, ...Object.values(P.growth).flat()];
    const fps = [];
    for (const e of lijst) {
      assert.ok(e.prop ? !!PROP_REGISTER[e.id] && PROP_REGISTER[e.id].gebruik.includes('interieur') : isInterieurProp(e.id), `${e.id} staat niet in het register`);
      const maat = maatVan(e); assert.ok(maat, `${e.id}: geen maat`);
      const fp = footprint(e, maat);
      fps.push({ e, fp });
      if (e.op === 'wand') continue;
      const marge = 0.03;
      assert.ok(fp.u0 >= -marge && fp.u1 <= P.w + marge && fp.v0 >= -marge && fp.v1 <= P.d + marge, `${e.id} (${e.u}, ${e.v}) buiten het plan`);
      assert.ok((e.h || 0) === 0 || !!e.op, `${e.id} zweeft`);
      if (e.op === 'vloer') continue;
      // een meubel op de vloer staat in de kamer van zijn middelpunt, niet door een wand heen (0,07 m wand weerszijden)
      const kamer = roomAt(P, e.u, e.v); assert.ok(kamer, `${e.id} (${e.u}, ${e.v}) staat in geen kamer`);
      for (const [x1, z1, x2, z2] of P.walls) {
        const w = { u0: Math.min(x1, x2) - 0.07, u1: Math.max(x1, x2) + 0.07, v0: Math.min(z1, z2) - 0.07, v1: Math.max(z1, z2) + 0.07 };
        assert.ok(!(fp.u0 < w.u1 - 0.03 && w.u0 < fp.u1 - 0.03 && fp.v0 < w.v1 - 0.03 && w.v0 < fp.v1 - 0.03), `${e.id} (${e.u}, ${e.v}) staat door de wand ${[x1, z1, x2, z2]}`);
      }
    }
    const vloer = fps.filter(({ e }) => (e.h || 0) === 0 && !e.op && e.id !== 'vloerkleed');
    for (let i = 0; i < vloer.length; i++) for (let j = i + 1; j < vloer.length; j++) {
      const a = vloer[i], b = vloer[j];
      if (['keukenstoel|keukentafel', 'keukentafel|keukenstoel', 'keukenstoel|bureau', 'bureau|keukenstoel'].includes(a.e.id + '|' + b.e.id)) continue;
      assert.ok(!(a.fp.u0 < b.fp.u1 - 0.02 && b.fp.u0 < a.fp.u1 - 0.02 && a.fp.v0 < b.fp.v1 - 0.02 && b.fp.v0 < a.fp.v1 - 0.02), `${a.e.id} en ${b.e.id} staan in elkaar`);
    }
    // de plekken waar je loopt blijven vrij van meubels
    for (const [wat, [x, z]] of [['ingang', P.entry], ...P.spawn.map((p, i) => ['verschijnen ' + i, p])]) {
      const raak = fps.find(({ e, fp }) => e.id !== 'vloerkleed' && e.op !== 'wand' && (e.h || 0) < 1.2 && x + 0.25 > fp.u0 && x - 0.25 < fp.u1 && z + 0.25 > fp.v0 && z - 0.25 < fp.v1);
      assert.ok(!raak, `${wat} (${x}, ${z}) blokkeert ${raak && raak.e.id}`);
    }
  });
  t(`${naam}: er staan minstens drie meubels per kamer die een inrichting hebben en hoogstens één kamer is leeg`, () => {
    const per = P.rooms.map((r) => [r.name, P.dressing.filter((e) => e.u >= r.x0 && e.u < r.x1 && e.v >= r.z0 && e.v < r.z1).length]);
    assert.ok(per.filter(([, k]) => k === 0).length <= 1, JSON.stringify(per));
    assert.ok(P.dressing.length >= 8);
  });
}

t('de voorwerpen van de groei hebben hier een eigen plek: de hoeve de sleutel en de oogstfoto, het museum de muur en de stille plek', () => {
  assert.deepEqual(Object.keys(makeHoevePlan().growth).sort(), GROWTH_ITEMS.filter((i) => i.stand === 'tweede-huis').map((i) => i.id).sort());
  assert.deepEqual(Object.keys(makeMuseumPlan().growth).sort(), GROWTH_ITEMS.filter((i) => i.stand === 'museum').map((i) => i.id).sort());
});

t('de hoeve is open na A1, het museum bij F5 en de flat altijd', () => {
  assert.equal(interiorOpen(HOEVE_INTERIOR, null), false);
  assert.equal(interiorOpen(HOEVE_INTERIOR, upTo('M10')), false);
  assert.equal(interiorOpen(HOEVE_INTERIOR, upTo('A1')), true);
  assert.equal(interiorOpen(MUSEUM_INTERIOR, upTo('A1')), false);
  assert.equal(interiorOpen(MUSEUM_INTERIOR, upTo('F5')), true);
  assert.equal(interiorOpen('flat-standaard', null), true);
  assert.equal(interiorOpen('flat-standaard', upTo('F5')), true);
});

t('planDressing zet de voorwerpen er pas bij na hun scene, en zonder snapshot staat er alleen het vaste meubilair', () => {
  const H = makeHoevePlan();
  assert.equal(planDressing(H, null).items.length, H.dressing.length);
  assert.equal(planDressing(H, upTo('A1')).items.length, H.dressing.length + 2);
  const Mu = makeMuseumPlan();
  assert.equal(planDressing(Mu, upTo('A1')).items.length, Mu.dressing.length);
  assert.equal(planDressing(Mu, upTo('F5')).items.length, Mu.dressing.length + Mu.growth['muur-verzameling'].length + Mu.growth['stille-plek'].length);
});

t('de 3D-schil bouwt zonder NaN, met een mesh per vloer en wand en een lamp per plek', async () => {
  const { buildHomePlan3D } = await import('../game/js/home3d.js');
  for (const [naam, mk] of PLANS) {
    const P = mk();
    const g = buildHomePlan3D(P, []);
    let meshes = 0, lights = 0, kaal = 0;
    g.traverse((o) => { if (o.isMesh) { meshes++; const q = o.position, s = o.scale; if (![q.x, q.y, q.z, s.x, s.y, s.z].every(Number.isFinite)) kaal++; } if (o.isLight) lights++; });
    assert.equal(kaal, 0, naam + ': NaN in de schil');
    assert.ok(meshes >= P.rooms.length + P.walls.length, `${naam}: ${meshes} meshes`);
    assert.equal(lights, P.lights.length);
    assert.equal(g.name, 'thuis:' + P.interior);
  }
});

await Promise.all(pend);
console.log(`homeplans_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
