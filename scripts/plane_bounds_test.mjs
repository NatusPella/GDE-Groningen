// Kwaliteitsronde 0.70, S11 (#1478): het vliegtuig in vrije vlucht. Het botste nergens tegen (alleen de vliegschool gaf de daken mee)
// en vloog dwars door de Martinitoren; en er was geen kaartrand. Nu: daken en landmarks zijn hard (crash, of in de rustige stand een
// stuiter terug de lucht in), en bij de rand draait de Kist zelf terug. Met het echte stepPlane (arcadeplane.js).
//   node scripts/plane_bounds_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const B = await import('../game/js/planebounds.js');
const AP = await import('../game/js/arcadeplane.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok', naam); };

// de Martinitoren als gebouw in de tegels: een kleine voetafdruk, lage h, de echte top komt uit de landmark-naam
const toren = { pts: [[-5, -5], [5, -5], [5, 5], [-5, 5]], bounds: [-5, -5, 5, 5], h: 3, landmark: 'Martinitoren' };
const map = { buildingsNear: (x, y) => (Math.abs(x) < 20 && Math.abs(y) < 20 ? [toren] : []) };
const grond = () => 0;

t('de oppervlakte onder het vliegtuig kent de toren (97 m) en verder de grond', () => {
  const s = B.planeSurfaceFn(map, grond);
  assert.equal(s(0, 0), 97);
  assert.equal(s(30, 0), 0);
  assert.equal(B.planeSurfaceFn({}, grond)(0, 0), 0, 'een kaart zonder gebouwen');
});

t('op 60 m hoogte door de toren: crash (Standaard)', () => {
  const p = AP.makePlane(-40, 0, 60, 0);
  Object.assign(p, { onGround: false, speed: 40, throttle: 0.8 });
  const s = B.planeSurfaceFn(map, grond);
  for (let i = 0; i < 60 && !p.crashed; i++) AP.stepPlane(p, { throttle: 0.8 }, 1 / 30, s, () => false);
  assert.ok(p.crashed, 'tegen de toren');
  const q = AP.makePlane(-40, 0, 60, 0);
  Object.assign(q, { onGround: false, speed: 40, throttle: 0.8 });
  for (let i = 0; i < 60 && !q.crashed; i++) AP.stepPlane(q, { throttle: 0.8 }, 1 / 30, grond, () => false);
  assert.ok(!q.crashed && q.x > 5, 'zonder daken vloog hij erdoorheen (de oude fout)');
});

t('kaartrand: binnen de zone draait de koers naar het midden, en verder dan de harde grens kom je niet', () => {
  const rand = [0, 0, 10000, 10000];
  const midden = B.planeEdgeStep({ x: 5000, y: 5000, heading: 0 }, rand, 0.1);
  assert.equal(midden.rand, false); assert.equal(midden.heading, 0);
  let p = { x: 9800, y: 5000, heading: 0 }; // vlak bij de oostrand, koers oost
  for (let i = 0; i < 100; i++) { const e = B.planeEdgeStep(p, rand, 0.1); p = { ...p, ...e }; }
  assert.ok(Math.abs(Math.atan2(Math.sin(p.heading - Math.PI), Math.cos(p.heading - Math.PI))) < 0.2, `na 10 s koers terug naar binnen (${p.heading.toFixed(2)})`);
  const buiten = B.planeEdgeStep({ x: 12000, y: -50, heading: 0 }, rand, 0.1);
  assert.ok(buiten.x <= 10000 - B.PLANE_EDGE_HARD && buiten.y >= B.PLANE_EDGE_HARD && buiten.rand);
});

t('planeflight.js gebruikt beide alleen in de lucht', () => {
  const src = fs.readFileSync(new URL('../game/js/planeflight.js', import.meta.url), 'utf8');
  assert.match(src, /inDeLucht \? planeSurfaceFn\(w\.map, grond\) : grond/);
  assert.match(src, /const e = planeEdgeStep\(p, kaartRand\(w\.map\), dt\);/);
});

console.log(`plane_bounds_test: ${n} ok`);
