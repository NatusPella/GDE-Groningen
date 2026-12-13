// Vrachtgedrag (#1572): massa, remweg, hellingen en achteruithulp. De hulp wordt echt gesimuleerd met semitrailer.js.
//   node scripts/vrachtgedrag_test.mjs
import assert from 'node:assert/strict';
import * as V from '../game/js/vrachtgedrag.js';
import { newTrailer, couple, stepTrailer, fifthWheel, JACKKNIFE_ANGLE } from '../game/js/semitrailer.js';
import { trailerAtDock, dockHulp } from '../game/js/freightdock.js';

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };
const base = { maxSpeed: 24, accel: 3.6, brake: 12, turnRate: 1.5 };

t('massa: zwaarder is trager, remt slechter en draait wijder', () => {
  const leeg = V.massHandling(base, V.totalMass('zeil', 0)), vol = V.massHandling(base, V.totalMass('zeil', 24));
  assert.ok(vol.accel < leeg.accel && vol.brake < leeg.brake && vol.turnRate < leeg.turnRate);
  assert.ok(vol.accel >= 0.4 && vol.brake >= 2);
  assert.equal(V.totalMass('zeil', 20, false), V.TRACTOR_T);
  assert.ok(V.massHandling(base, NaN).accel > 0);
});
t('helling: omhoog minder optrekken en toppunt, omlaag slechter remmen', () => {
  const vlak = V.massHandling(base, 30), op = V.massHandling(base, 30, { slope: 0.1 }), af = V.massHandling(base, 30, { slope: -0.1 });
  assert.ok(op.accel < vlak.accel && op.maxSpeed < vlak.maxSpeed);
  assert.ok(af.brake < vlak.brake);
});
t('gevaarlijke en overmaatse lading hebben een snelheidslimiet', () => {
  assert.equal(V.massHandling(base, 30, { kind: 'oversize' }).maxSpeed, 15);
  assert.equal(V.massHandling(base, 30, { kind: 'dangerous' }).maxSpeed, 19);
  assert.equal(V.massHandling(base, 30, { kind: 'normal' }).maxSpeed, 24);
});
t('remweg: kwadratisch in snelheid, langer bij vermoeidheid, veilige snelheid keert terug', () => {
  const a = V.stoppingDistance(10, 6), b = V.stoppingDistance(20, 6);
  assert.ok(b > 3 * a);
  assert.ok(V.stoppingDistance(15, 6, { fatigue: 1 }) > V.stoppingDistance(15, 6));
  const v = V.safeSpeed(40, 6);
  assert.ok(Math.abs(V.stoppingDistance(v, 6) - 40) < 0.5, String(v));
  assert.equal(V.safeSpeed(-5, 6), 0);
  assert.equal(V.stoppingDistance(NaN, NaN), 0);
});
t('schok: kleine remmanoeuvre kost niets, harde klap wel, breekbaar meer', () => {
  assert.equal(V.shockDamage(2), 0);
  assert.ok(V.shockDamage(8) > 0);
  assert.ok(V.shockDamage(8, 'fragile') > V.shockDamage(8));
  assert.ok(V.shockDamage(1e9) <= 40);
});

// De achteruithulp: een echte simulatie. Trekker met een vaste wielbasis, oplegger via stepTrailer, de hulp stuurt.
function simuleer(startOpzij, startHoek, level = V.ASSIST.steer) {
  const dock = { x: 0, y: 0, angle: 0 };
  const tr = newTrailer('zeil', 0, 0, 0);
  // de oplegger staat voor de deur, de achterkant 22 m uit de gevel en `startOpzij` zijwaarts; de trekker ervoor
  const L = tr.spec.len - 1.2, ang = startHoek;
  tr.angle = ang; tr.kx = 22 + Math.cos(ang) * L; tr.ky = startOpzij + Math.sin(ang) * L;
  const tractor = { x: tr.kx + Math.cos(ang) * 1.6 + 0, y: tr.ky + Math.sin(ang) * 1.6, angle: ang, speed: -1.6 };
  tr.coupled = true;
  const dt = 0.05;
  let res = null;
  for (let i = 0; i < 4000; i++) {
    res = V.reverseAdvice(tractor, tr, dock, level);
    if (res.done) return { ok: true, i, res, tr };
    const steer = res.steer * 0.55; // maximale stuurhoek in rad
    tractor.angle += (tractor.speed / 4) * Math.tan(steer) * dt;
    tractor.x += Math.cos(tractor.angle) * tractor.speed * dt;
    tractor.y += Math.sin(tractor.angle) * tractor.speed * dt;
    stepTrailer(tr, tractor, dt, 1.6);
    if (tr.jackknifed) return { ok: false, why: 'inklapper', i, res };
  }
  return { ok: false, why: 'tijd', res };
}
t('hulp: recht achteruit komt tegen de deur', () => { const r = simuleer(0, 0); assert.ok(r.ok, JSON.stringify(r.why)); });
t('hulp: 3 m naast de deur komt er met stuurhulp, zonder inklapper', () => {
  for (const o of [3, -3, 1.5, -1.5]) { const r = simuleer(o, 0); assert.ok(r.ok, `opzij ${o}: ${r.why} ${JSON.stringify(r.res && { w: r.res.w, u: r.res.u, psi: r.res.psi })}`); assert.ok(Math.abs(r.res.w) < 1.6, `w ${r.res.w}`); }
});
t('hulp: scheef beginnen (0,3 rad) lukt ook', () => {
  for (const h of [0.3, -0.3]) { const r = simuleer(0, h); assert.ok(r.ok, `hoek ${h}: ${r.why}`); }
});
t('hulp: uit en hints sturen niet', () => {
  const tr = newTrailer('zeil', 30, 3, 0), tk = { x: 31.6, y: 3, angle: 0, speed: -1 };
  assert.equal(V.reverseAdvice(tk, tr, { x: 0, y: 0, angle: 0 }, V.ASSIST.off).steer, 0);
  assert.equal(V.reverseAdvice(tk, tr, { x: 0, y: 0, angle: 0 }, V.ASSIST.off).text, '');
  assert.equal(V.reverseAdvice(tk, tr, { x: 0, y: 0, angle: 0 }, V.ASSIST.hints).steer, 0);
  assert.ok(V.reverseAdvice(tk, tr, { x: 0, y: 0, angle: 0 }, V.ASSIST.hints).text.length > 5);
  assert.deepEqual(V.reverseAdvice(null, tr, null).done, false);
});
t('onbekende opleggersoort', () => { assert.equal(V.knownTrailer('koel'), true); assert.equal(V.knownTrailer('raket'), false); });
console.log(`vrachtgedrag_test: ${n} tests`);
