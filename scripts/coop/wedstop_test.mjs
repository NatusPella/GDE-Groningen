// Audit 13-12 / ADR 0069: Backspace van de host stopt een baanwedstrijd (heli-ringtocht, regatta, ringrace) niet voor iedereen.
// node scripts/coop/wedstop_test.mjs
import assert from 'node:assert/strict';
import '../node3d.mjs';
import { maakBaan, meldBaan } from '../../game/js/coopwedstrijdbaan.js';
import { wedHostStopRegel, wedHostVerlaat, wedHostLiveStopRegel, registreerWedstrijd } from '../../game/js/multiplayerwedstrijd.js';

const wereld = (deeln) => ({ coopNet: { wed: { sc: maakBaan('ringrace', deeln.map((slot) => ({ slot, naam: 'S' + slot })), { cps: 3 }) } } });
const sc = (w) => w.coopNet.wed.sc;

let w = wereld([0, 1, 2]);
assert.equal(wedHostStopRegel(w, false), 'negeer', 'een host die niet meedoet stopt niets voor de gasten');
assert.equal(wedHostStopRegel(w, true), 'zelf', 'een host die meedoet stopt alleen zichzelf zolang gasten racen');
assert.equal(wedHostVerlaat(w), true); assert.equal(sc(w).weg[0], true, 'zijn plek valt weg');
assert.equal(wedHostStopRegel(w, true), 'zelf', 'de anderen racen nog');
assert.equal(sc(w).fase, 'bezig', 'de wedstrijd loopt door voor de gasten');
// de gasten zijn klaar of weg: dan is de host de laatste en stopt zijn toets de wedstrijd
w = wereld([0, 1]);
meldBaan(sc(w), 1, { cp: 3, klaar: true });
assert.equal(wedHostStopRegel(w, true), 'allen', 'niemand anders racet nog: de stop eindigt de wedstrijd');
w = wereld([0]);
assert.equal(wedHostStopRegel(w, true), 'allen', 'alleen de host: de solo-race stopt');
assert.equal(wedHostStopRegel({ coopNet: null }, true), 'allen', 'zonder online wedstrijd: gewoon stoppen');
// padel (live wedstrijd): de host geeft alleen zijn eigen stoel op zolang gasten meespelen
{
  const { livePadel } = await import('../../game/js/padelmatch.js');
  registreerWedstrijd('padelstop', { naam: 'Padel', live: livePadel });
  const sim = { fase: 'bezig', n: 0, stoelen: [{ slot: 0, weg: false }, { slot: 1, weg: false }, { slot: null }, { slot: null }] };
  const wl = { coopNet: { wed: { id: 'padelstop', lv: sim, deeln: [{ slot: 0 }, { slot: 1 }] } } };
  assert.equal(wedHostLiveStopRegel(wl, sim), 'zelf', 'een gast speelt nog: alleen de eigen stoel van de host valt weg');
  assert.equal(sim.stoelen[0].weg, true); assert.equal(sim.stoelen[1].weg, false, 'de gast speelt door');
  sim.stoelen[1].weg = true;
  assert.equal(wedHostLiveStopRegel(wl, sim), 'allen', 'geen gast meer: de wedstrijd stopt');
  assert.equal(wedHostLiveStopRegel({ coopNet: null }, sim), 'allen');
}
console.log('wedstop_test: ok');
