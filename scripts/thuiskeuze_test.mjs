// De hoeve en het museum als thuis (#1372, #1373 B10): thuiskeuze.js, puur.   node scripts/thuiskeuze_test.mjs
import assert from 'node:assert/strict';
import { resetHomes, homeOf, activeHome, readHomeState } from '../game/js/homebase.js';
import { thuisKeuzes, syncThuisKeuze, kiesThuis, laatVerhaalKiezen, HOEVE_THUIS, MUSEUM_THUIS } from '../game/js/thuiskeuze.js';

let n = 0;
const t = (naam, f) => { try { resetHomes(); f(); n++; } catch (e) { console.error('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 5).join(' | ')); process.exitCode = 1; } };
const snap = (...gedaan) => ({ done: gedaan, completed: gedaan });

t('zonder verhaalstappen is alleen de flat open en blijft het thuis', () => {
  const k = thuisKeuzes(snap()); assert.deepEqual(k.map((x) => [x.id, x.open, x.actief]), [['paddepoel', true, true], [HOEVE_THUIS, false, false], [MUSEUM_THUIS, false, false]]);
  assert.deepEqual(syncThuisKeuze(snap()), []); assert.equal(homeOf(HOEVE_THUIS), null);
});
t('na A1 is de hoeve open en wordt ze nooit vanzelf thuis; kiezen pint haar, de flat blijft kiesbaar', () => {
  const s = snap('M03', 'A1');
  assert.equal(thuisKeuzes(s).find((x) => x.id === HOEVE_THUIS).open, true);
  assert.equal(activeHome(readHomeState(null), 'M20').id !== HOEVE_THUIS, true, 'een open hoeve overschrijft het thuis niet');
  const r = kiesThuis(null, s, HOEVE_THUIS, 'M20');
  assert.equal(r.ok, true); assert.equal(r.state.pinned, true); assert.equal(activeHome(r.state, 'M25').id, HOEVE_THUIS, 'het verhaal verhuist je niet meer');
  assert.equal(thuisKeuzes(s, r.state).find((x) => x.id === HOEVE_THUIS).actief, true);
  assert.equal(thuisKeuzes(s, r.state)[0].actief, false);
  const terug = kiesThuis(r.state, s, 'paddepoel', 'M25'); assert.equal(activeHome(terug.state, 'M25').id, 'paddepoel');
  const los = laatVerhaalKiezen(r.state, 'M25'); assert.equal(los.pinned, false);
  assert.equal(homeOf(HOEVE_THUIS).interior, 'hoeve-woonkeuken'); assert.equal(homeOf(HOEVE_THUIS).sleeps, true);
});
t('een dicht huis kiezen verandert niets; het museum opent na F5', () => {
  const r = kiesThuis(null, snap('M03'), MUSEUM_THUIS, 'M10'); assert.equal(r.ok, false); assert.equal(r.reden, 'dicht'); assert.equal(r.state.pinned, false);
  const ok = kiesThuis(null, snap('M03', 'A1', 'F5'), MUSEUM_THUIS, 'M30'); assert.equal(ok.ok, true); assert.equal(activeHome(ok.state, 'M30').id, MUSEUM_THUIS);
});
t('rommel als invoer geeft een veilige stand', () => {
  assert.equal(thuisKeuzes(undefined, 'rommel').length, 3); assert.equal(kiesThuis('x', null, 'bestaatniet').ok, false);
});
console.log(`thuiskeuze_test: ${n} ok`);
