// Vrachtrijden (#1573): rij- en rusttijden, vermoeidheid, tanken, boetes en schade. Pure test.
//   node scripts/vrachtrijden_test.mjs
import assert from 'node:assert/strict';
import * as R from '../game/js/vrachtrijden.js';

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };
const rij = (d, s, v = 15) => { const ev = []; for (let i = 0; i < s; i++) ev.push(...R.tick(d, 1, { speed: v })); return ev; };
const sta = (d, s, spot) => { const ev = []; for (let i = 0; i < s; i++) ev.push(...R.tick(d, 1, { speed: 0, spot })); return ev; };

t('begin: uitgerust, tank 70 procent', () => {
  const d = R.newDriver();
  assert.equal(R.fatigue(d), 0); assert.equal(R.mustBreak(d), false);
  assert.ok(Math.abs(R.fuelFraction(d) - 0.7) < 1e-9);
});
t('vermoeidheid groeit met rijden, waarschuwing bij 80 procent, verplicht bij 100', () => {
  const d = R.newDriver();
  const ev = rij(d, R.DRIVE_MAX_S + 5);
  assert.deepEqual(ev.filter((e) => e === 'warn' || e === 'forced'), ['warn', 'forced']);
  assert.ok(R.mustBreak(d) && R.fatigue(d) > 0.8);
  assert.match(R.restHint(d), /Verplichte pauze/);
});
t('pauze op een parkeerplaats: rijtijd weer nul, dag blijft; stilstaan op de weg telt niet', () => {
  const d = R.newDriver();
  rij(d, 1000);
  sta(d, 500, null);
  assert.ok(d.driveS >= 1000, 'op de weg staan is geen pauze');
  const f0 = R.fatigue(d);
  const ev = sta(d, R.BREAK_S, 'bay');
  assert.ok(ev.includes('break') && !ev.includes('fullrest'));
  assert.equal(d.driveS, 0); assert.ok(d.dayS >= 1000); assert.ok(R.fatigue(d) < f0);
});
t('volledige rust bij een truckstop met bed zet ook de dag terug', () => {
  const d = R.newDriver();
  rij(d, 1100);
  assert.equal(sta(d, R.BREAK_S, 'rest').includes('fullrest'), false, 'te kort voor een volledige rust');
  const ev = sta(d, R.FULL_REST_S, 'rest');
  assert.ok(ev.includes('fullrest')); assert.equal(d.dayS, 0); assert.equal(d.fullRests, 1);
});
t('dagrijtijd: boven de limiet melding en boete bij controle', () => {
  const d = R.newDriver();
  let dag = [];
  for (let i = 0; i < 6; i++) { dag.push(...rij(d, 1000)); sta(d, R.BREAK_S, 'bay'); }
  assert.ok(dag.includes('dayover'));
  assert.ok(R.dayOver(d));
  assert.ok(R.inspect(d).some((f) => f.id === 'dag'));
});
t('effecten: onder 0,6 niets, boven 0,9 slingert hij, reactie vertraagt', () => {
  let max = 0; for (let i = 0; i < 400; i++) max = Math.max(max, Math.abs(R.fatigueEffects(0.5, i / 3).sway));
  assert.equal(max, 0);
  let m2 = 0; for (let i = 0; i < 400; i++) m2 = Math.max(m2, Math.abs(R.fatigueEffects(1, i / 3).sway));
  assert.ok(m2 > 0.05);
  assert.ok(R.fatigueEffects(1).reaction > R.fatigueEffects(0).reaction);
  assert.equal(R.fatigueEffects(1).microsleep, true);
  assert.equal(R.fatigueEffects(NaN).sway, 0);
});
t('brandstof: verbruik per km, zwaarder en bergop meer, nooit onder nul', () => {
  const a = R.newDriver({ fuelL: 100 }), b = R.newDriver({ fuelL: 100 }), c = R.newDriver({ fuelL: 100 });
  const la = R.burn(a, 10000), lb = R.burn(b, 10000, { payloadT: 24 }), lc = R.burn(c, 10000, { slope: 0.05 });
  assert.ok(lb > la && lc > la);
  const d = R.newDriver({ fuelL: 1 });
  R.burn(d, 1e7);
  assert.equal(d.fuelL, 0); assert.ok(R.isDry(d));
  assert.equal(R.burn(d, NaN), 0);
});
t('tanken: kost litres x prijs, beperkt door geld en laadruimte', () => {
  const d = R.newDriver({ fuelL: 100 });
  const full = R.refuel(d, 1);
  assert.equal(d.fuelL, d.tankL); assert.ok(full.cost > 400);
  const e = R.newDriver({ fuelL: 0 });
  const arm = R.refuel(e, 1, null, 50);
  assert.ok(arm.cost <= 50 && arm.litres > 0 && arm.litres < 30);
  const dear = R.newDriver({ fuelL: 0 }), cheap = R.newDriver({ fuelL: 0 });
  assert.ok(R.refuel(dear, 1.08, 100).cost > R.refuel(cheap, 0.95, 100).cost);
  assert.deepEqual(R.refuel(R.newDriver(), 1, 50, 0), { litres: 0, cost: 0 });
});
t('boetes: snelheid met tolerantie, controle op doorrijden en overlading, deterministisch', () => {
  assert.equal(R.speedFine(20, 19), 0);
  assert.ok(R.speedFine(24, 19) > R.FINE_SPEED_BASE);
  assert.equal(R.speedFine(30, 0), 0);
  const d = R.newDriver(); rij(d, R.DRIVE_MAX_S + 1);
  assert.ok(R.inspect(d, { payloadT: 30 }).map((f) => f.id).sort().join() === 'overladen,rijtijd');
  assert.equal(R.inspectionHere(5), R.inspectionHere(5));
  const hits = Array.from({ length: 1200 }, (_, i) => R.inspectionHere(i)).filter(Boolean).length;
  assert.ok(hits > 40 && hits < 200, String(hits));
  assert.equal(R.addFine(d, 100), 100); assert.equal(d.fines, 100); assert.equal(R.addFine(d, -5), 0);
});
t('schade en reparatie: begrensd, kost geld, traag bij veel schade', () => {
  const d = R.newDriver();
  R.addDamage(d, 30); R.addDamage(d, 200);
  assert.equal(d.damagePct, 100);
  assert.equal(R.repairCost(d), 600); assert.ok(R.damageSpeedFactor(d) < 0.75);
  assert.equal(R.repair(d, 100).ok, false); assert.equal(d.damagePct, 100);
  assert.deepEqual(R.repair(d, 1000), { ok: true, cost: 600 }); assert.equal(d.damagePct, 0);
});
t('readDriver: rommel wordt begrensd', () => {
  const d = R.readDriver({ tankL: 1e9, fuelL: -4, driveS: 'x', fines: 1e12, damagePct: 500 });
  assert.equal(d.tankL, 1200); assert.equal(d.fuelL, 0); assert.equal(d.driveS, 0); assert.equal(d.fines, 1e7); assert.equal(d.damagePct, 100);
  assert.equal(R.readDriver(null).tankL, R.TANK_L);
});
t('Realistischer-schakelaar: schaal verlengt de rijtijd', () => {
  const d = R.newDriver({ scale: 2 }); rij(d, R.DRIVE_MAX_S + 5);
  assert.equal(R.mustBreak(d), false);
});
t('applyRealism: de instelling zet de schaal, ook op een bewaarde bestuurder, en terug', () => {
  const d = R.newDriver(); rij(d, R.DRIVE_MAX_S + 5); assert.equal(R.mustBreak(d), true);
  R.applyRealism(d, true); assert.equal(d.scale, R.REALISTIC_SCALE); assert.equal(R.mustBreak(d), false, 'twee keer zo lang');
  R.applyRealism(d, false); assert.equal(d.scale, 1); assert.equal(R.mustBreak(d), true);
  const bewaard = R.readDriver(JSON.parse(JSON.stringify(R.applyRealism(d, true) && d))); R.applyRealism(bewaard, false); assert.equal(bewaard.scale, 1);
});
console.log(`vrachtrijden_test: ${n} tests`);
