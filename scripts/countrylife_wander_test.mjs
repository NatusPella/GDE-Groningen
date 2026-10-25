// Een grazend dier kiest geen doel op de weg (#502). De weide mag tot de
// rijbaan lopen; het doel van de wandeling niet.
import assert from 'node:assert/strict';
import './node3d.mjs';
const { animalTarget, fleeDirection } = await import('../game/js/countryside.js');

let n = 0;
const t = (name, f) => { f(); n++; console.log(`ok ${name}`); };
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const dier = { x: 5, y: 5, hx: 5, hy: 5, rect: [0, 0, 10, 10], spread: 10 };
const geenSpan = () => false;

t('geen enkel doel ligt in de wegband', () => {
  const rnd = seeded(7);
  for (let i = 0; i < 200; i++) {
    const p = animalTarget(dier, rnd, (x) => x >= 3, geenSpan);
    assert.ok(p, 'binnen vier pogingen een doel');
    assert.ok(p[0] >= 3, `doel x=${p[0].toFixed(2)} ligt op de weg`);
  }
});

t('een doel waarvoor je de weg moet oversteken telt niet', () => {
  const rnd = seeded(11);
  for (let i = 0; i < 200; i++) {
    const p = animalTarget(dier, rnd, () => true, () => true);
    // alleen een doel binnen twee meter mag nog (dan valt er niets over te steken)
    assert.ok(!p || Math.hypot(p[0] - dier.x, p[1] - dier.y) <= 2.0001, `doel ${p}`);
  }
});

t('zonder begaanbaar doel blijft het oude doel staan', () => {
  assert.equal(animalTarget(dier, seeded(3), () => false, geenSpan), null);
});

t('de vluchtrichting wijkt uit naar de vrije kant', () => {
  // recht weg van de auto (oost) is de weg op; alleen een kwartslag links is vrij
  const clear = (x, y) => y > dier.y + 5;
  const [fx, fy] = fleeDirection(dier, 1, 0, clear);
  assert.ok(fy > 0.9, `vluchtte naar (${fx.toFixed(2)}, ${fy.toFixed(2)})`);
});

t('is alles geblokkeerd, dan vlucht hij toch van de auto weg', () => {
  const [fx, fy] = fleeDirection(dier, 2, 0, () => false);
  assert.ok(fx > 0.99 && Math.abs(fy) < 1e-9);
});

console.log(`countrylife_wander_test: ${n}/${n} ok`);
