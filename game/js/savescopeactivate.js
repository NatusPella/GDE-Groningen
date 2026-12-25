// Boot: eerst de slot-opslag (IndexedDB) gereed maken, daarna gaan de werksleutels van de voortgang naar
// de save die opent (savescope.js). Door top-level await in deze module (direct na storagekeys.js in main.js)
// is zowel de opslag als de voortgang per save gereed vóór elke andere module zijn opslag leest.
import './oudmigratie.js'; // de eerste-versie-migratie schrijft de save voordat we de lijst lezen
import { initSlotStore, getActiveSlotStorage, flushSlotWrites } from './slotstore.js';
import { pickLatest, listSlots } from './saveslots.js';
import { activateScope, readOwner } from './savescope.js';

// Exported so tests can run the exact real startup order in Node without touching global localStorage.
export async function activateBootScope({ ls = (typeof localStorage !== 'undefined' ? localStorage : null), backend = undefined, force = false } = {}) {
  const init = await initSlotStore({ ls, backend, force });
  // When IndexedDB was previously migrated but is temporarily unavailable, NEVER touch work keys
  // or fall back to empty/stale localStorage slots.
  if (init.mode === 'unavailable' || !ls) return { init, want: 0, wissel: null };
  const want = pickLatest(null);
  let wissel = null;
  if (want >= 1) {
    // de gedeelde inhoud van voor deze wijziging hoort bij de laatst bewaarde save, ook als het nieuwe spel er nu naast komt
    let legacy = 0;
    if (readOwner(ls) == null) {
      const best = listSlots(null).filter((x) => x.summary).sort((a, b) => b.summary.savedAt - a.summary.savedAt)[0];
      legacy = best ? best.n : want; // geen save: het nieuwe spel neemt de gedeelde inhoud over (niets blijft onder 0 liggen)
    }
    const stashLs = getActiveSlotStorage();
    wissel = activateScope(ls, want, legacy, stashLs || ls);
    if (stashLs && stashLs._isIdbAdapter && typeof stashLs.flush === 'function') await stashLs.flush();
    else await flushSlotWrites();
    if (wissel && wissel.failed) console.warn('save-voortgang: wisselen is niet gelukt (opslag vol of geblokkeerd); de bewaarde voortgang blijft zoals hij was');
  }
  return { init, want, wissel };
}

if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
  try {
    await activateBootScope({ ls: localStorage });
  } catch (e) { console.warn('save-voortgang: wisselen mislukt', e); }
}
