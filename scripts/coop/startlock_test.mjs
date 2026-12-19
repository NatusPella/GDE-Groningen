// Samen spelen (#1607, audit-samenspelen K4): het aftellen van een wedstrijd houdt alleen de wagens van de deelnemers stil.
//   node scripts/coop/startlock_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { holdStartLock, startLocked } from '../../game/js/startlock.js';
let n = 0;
const t = (name, f) => { f(); n++; };
const w = { time: 10 };
const rij = { id: 'deelnemer' }, voorbij = { id: 'omstander' };

t('zonder lock staat niemand vast', () => {
  assert.equal(startLocked(w, rij), false);
  assert.equal(startLocked(null, rij), false);
});
t('de lock raakt alleen de wagens van de deelnemers', () => {
  holdStartLock(w, [rij, null], w.time + 0.25);
  assert.equal(startLocked(w, rij), true);
  assert.equal(startLocked(w, voorbij), false, 'een ander voertuig in de wereld blijft rijden');
});
t('de lock verloopt met de tijd en wordt gewist bij 0', () => {
  w.time = 11;
  assert.equal(startLocked(w, rij), false);
  holdStartLock(w, [rij], w.time + 0.25);
  holdStartLock(w, [rij], 0);
  assert.equal(startLocked(w, rij), false);
  assert.equal(w.startLockVehicles, null);
});
t('zonder lijst (oude aanroeper) geldt de lock voor elk voertuig', () => {
  const o = { time: 1, startLockUntil: 2 };
  assert.equal(startLocked(o, voorbij), true);
});
t('player.js en heliflight.js lezen de lock via startLocked, niet als losse tijdwaarde', () => {
  for (const f of ['player.js', 'heliflight.js']) {
    const bron = fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8');
    assert.match(bron, /startLocked\(/, f);
    assert.doesNotMatch(bron.replace(/\/\/.*$/gm, ''), /startLockUntil\s*>\s*(world|w)\.time/, f);
  }
});
// regatta.js telt sinds #1636 af met een vrije aanloop (te vroeg over de lijn kost seconden, zeilwedstrijd.js): niemand staat stil, dus geen startlock
t('elke wedstrijd die aftelt geeft zijn deelnemers door', () => {
  for (const f of ['ringrace.js', 'pg_bruggenrace.js', 'pg_skutsje.js', 'heliringwedstrijd.js', 'missions.js']) {
    const bron = fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(bron, /startLockUntil\s*=\s*(?!0\s*;)[^\s;]/, f + ' zet nog een losse wereldlock');
    assert.match(bron, /holdStartLock\(/, f);
  }
});
console.log(`startlock_test: ${n}/${n} ok`);
