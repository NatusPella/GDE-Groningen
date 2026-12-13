// Audit 13-12 / ADR 0069: Backspace van de host stopt een baanwedstrijd (heli-ringtocht, regatta, ringrace) niet voor iedereen.
// node scripts/coop/wedstop_test.mjs
import assert from 'node:assert/strict';
import '../node3d.mjs';
import { maakBaan, meldBaan } from '../../game/js/coopwedstrijdbaan.js';
import { wedHostStopRegel, wedHostVerlaat } from '../../game/js/multiplayerwedstrijd.js';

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
console.log('wedstop_test: ok');
