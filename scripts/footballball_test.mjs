// Test van de balbeweging in beeld (29-11): rollen zonder slippen, de dribbel aan de voet, het spoor en de veren van net en paal.   node scripts/footballball_test.mjs
import assert from 'node:assert/strict';
const B = await import('../game/js/footballball.js');
let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };

t('rollen zonder slippen: het contactpunt staat stil, voor elke richting en snelheid', () => {
  for (const v of [{ x: 3, z: 0 }, { x: 0, z: -7 }, { x: -2, z: 5 }, { x: 11, z: 11 }]) {
    const c = B.contactVelocity(v, 0.11);
    assert.ok(Math.hypot(c.x, c.y, c.z) < 1e-9, JSON.stringify(c));
  }
});
t('de draaiing volgt de afgelegde weg: na d meter is de hoek d / r, in kleine stapjes en in een keer gelijk', () => {
  const r = 0.11, v = { x: 8, z: 0 }, d = 0.88;   // 0,88 m = 8 rad: de hoek is d / r (modulo 2 pi bij de quaternion)
  const q = B.quatIdentity(); for (let i = 0; i < 120; i++) B.spinStep(q, v, (d / 8) / 120, r);
  const q2 = B.quatIdentity(); B.spinStep(q2, v, d / 8, r);
  for (const k of ['x', 'y', 'z', 'w']) assert.ok(Math.abs(q[k] - q2[k]) < 1e-6, k);
  const hoek = 2 * Math.atan2(Math.hypot(q.x, q.y, q.z), q.w), want = ((d / r) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  assert.ok(Math.abs(hoek - want) < 1e-6 || Math.abs(hoek - (2 * Math.PI - want)) < 1e-6, `hoek ${hoek} verwacht ${want}`);
  assert.ok(Math.abs(Math.hypot(q.x, q.y, q.z, q.w) - 1) < 1e-9, 'genormaliseerd');
});
t('een stilstaande bal draait niet en vreemde invoer geeft geen NaN', () => {
  const q = B.quatIdentity(); B.spinStep(q, { x: 0, z: 0 }, 0.016, 0.11); assert.deepEqual(q, B.quatIdentity());
  for (const v of [{ x: NaN, z: 1 }, { x: 1, z: Infinity }]) { const p = B.quatIdentity(); B.spinStep(p, v, 0.016, 0.11); for (const k of ['x', 'y', 'z', 'w']) assert.ok(Number.isFinite(p[k]), k); }
});
t('een bal die naar +x rolt draait om de z-as (negatief: vooruit over de top)', () => {
  const q = B.quatIdentity(); B.spinStep(q, { x: 5, z: 0 }, 0.05, 0.11);
  assert.ok(q.z < 0 && Math.abs(q.x) < 1e-9 && Math.abs(q.y) < 1e-9, JSON.stringify(q));
});
t('dribbel: 0 bij stilstaan, begrensd, beweegt wel', () => {
  assert.equal(B.dribbleOffset(0, 1), 0);
  let max = 0; for (let i = 0; i < 400; i++) for (const s of [1, 4, 8]) { const o = B.dribbleOffset(s, i * 0.013); assert.ok(o >= 0 && o <= B.DRIBBLE_MAX + 1e-9); max = Math.max(max, o); }
  assert.ok(max > 0.1, 'er is beweging');
});
t('spoor: alleen bij een harde bal, een vaste buffer, dooft uit, dekking neemt af', () => {
  const tr = B.makeTrail(8);
  for (let i = 0; i < 30; i++) B.trailPush(tr, i, 0, 0.3, 5);
  assert.equal(tr.n, 0, 'trage bal: geen spoor');
  for (let i = 0; i < 30; i++) B.trailPush(tr, i, 0, 0.3, 20);
  assert.equal(tr.n, 8); assert.equal(tr.x.length, 8);
  const a = B.trailAt(tr, 0), z = B.trailAt(tr, 7); assert.ok(a.x === 29 && a.a > z.a && z.a >= 0);
  for (let i = 0; i < 6; i++) B.trailPush(tr, 0, 0, 0, 1);
  assert.equal(tr.n, 0); assert.equal(tr.on, false);
  assert.equal(B.trailPush(B.makeTrail(0), 0, 0, 0, 30), 0, 'cap 0: geen spoor');
});
t('veer: slaat uit na een klap, dooft binnen enkele seconden uit en is eindig', () => {
  const net = B.makeSpring({ freq: 11, damp: 2.6 });
  assert.equal(B.springStep(net, 0.016), 0, 'rust zonder klap');
  B.springHit(net, 1); let max = 0, last = 1;
  for (let i = 0; i < 400; i++) { const v = B.springStep(net, 1 / 60); assert.ok(Number.isFinite(v)); max = Math.max(max, Math.abs(v)); last = v; }
  assert.ok(max > 0.5 && last === 0, `max ${max} laatste ${last}`);
  assert.ok(B.netBulge(0.5, 0.5, 0.5, 0.5) === 1 && B.netBulge(0.9, 0.1, 0.5, 0.5) === 0);
});
console.log(`footballball_test: ${n} groepen ok`);
