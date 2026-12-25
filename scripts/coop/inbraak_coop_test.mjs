// Inbreken (#1401, ADR 0068) over het net: elke speler kan inbreken. Een GAST breekt in: de open woning komt bij de host en bij de andere
// spelers (MISC_INBRAAK in het EXTRA-bericht), het gezocht-niveau na het telefoontje is alleen dat van de gast, en de host kan zelf ook inbreken.
import assert from 'node:assert/strict';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import { standInbraak } from '../../game/js/coopextra.js';
import { wisInbraak, genomenVan, inbraakRateOk, INBRAAK_EMMER, zetInbraak, inbraakMap, codeerInbraak, leesInbraak, verwerkInbraak, I_OPEN, I_NEER, MAX_INBRAAK, inbraakEvent } from '../../game/js/multiplayerinbraak.js';
import { tasTik } from '../../game/js/inbraaktas.js';

let n = 0;
const t = (name, f) => { f(); n++; };

t('pure regels: omhoog zetten, coderen en lezen, een kapot stukje', () => {
  const w = {};
  assert.equal(zetInbraak(w, 77, I_OPEN), true); assert.equal(zetInbraak(w, 77, I_OPEN), false, 'niets nieuws');
  assert.equal(zetInbraak(w, 77, I_NEER), true); assert.equal(zetInbraak(w, 77, I_OPEN), false, 'nooit terug van neer naar open');
  zetInbraak(w, 5, I_OPEN);
  assert.deepEqual([...leesInbraak(codeerInbraak(inbraakMap(w)))], [[77, I_NEER], [5, I_OPEN]]);
  assert.deepEqual([...leesInbraak(codeerInbraak(new Map()))], []);
  assert.equal(leesInbraak(Uint8Array.of(3, 0, 0)), null);
  for (let i = 0; i < MAX_INBRAAK + 9; i++) zetInbraak(w, 1000 + i, I_OPEN);
  assert.ok(inbraakMap(w).size <= MAX_INBRAAK, 'de lijst blijft begrensd');
});
t('verwerkInbraak: alleen een gast (plek 1+), politie zet alleen het niveau van die gast', () => {
  const w = { wanted: 0, coopWanted: {} }, zet = (wr, slot, v) => { wr.coopWanted[slot] = v; };
  assert.equal(verwerkInbraak(w, 0, inbraakEvent('open', 9), { zetWantedVan: zet }), false, 'plek 0 stuurt geen event');
  assert.equal(verwerkInbraak(w, 1, { a: 'open' }, {}), false, 'zonder pandzaad');
  assert.equal(verwerkInbraak(w, 2, inbraakEvent('politie', 9), { zetWantedVan: zet, wantedVan: (wr, s) => wr.coopWanted[s] | 0 }), true);
  assert.equal(w.coopWanted[2], 3); assert.equal(w.wanted, 0, 'het niveau van de host blijft'); assert.equal(w.coopWanted[1], undefined, 'een andere gast blijft schoon');
});

const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => ({ wasPressed: () => false, isDown: () => false, axis: () => [0, 0], consume: () => false });
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), vehicles: [], ...extra });
function sessie() {
  const hw = mkWorld();
  N.startHost(hw, INFO, { seed: 5, max: 4 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 3 });
  N.addGuest(hw, link.a);
  const gw = mkWorld({ money: 2000, health: 100, player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 } });
  N.startClient(gw, link.b, INFO, {});
  const step = (secs) => { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); gw.time += 1 / 60; hw.time += 1 / 60; } };
  step(2);
  return { hw, gw, step };
}

t('een gast breekt in: de host kent de open woning en een andere gast en de host zien hem ook (EXTRA-bericht)', () => {
  const { hw, gw, step } = sessie();
  assert.equal(typeof gw.coopInbraakStuur, 'function', 'de gast kan melden');
  gw.coopInbraakStuur('open', 4242); zetInbraak(gw, 4242, I_OPEN);
  step(1);
  assert.equal(inbraakMap(hw).get(4242), I_OPEN, 'de host kent de woning');
  step(2);
  const l = standInbraak(gw.coopExtra, gw.time);
  assert.ok(l && l.get(4242) === I_OPEN, 'het EXTRA-bericht draagt de woning: ' + JSON.stringify(l && [...l]));
});
t('de host breekt in: de gast ziet de open woning en de neergeslagen bewoner', () => {
  const { hw, gw, step } = sessie();
  zetInbraak(hw, 9001, I_OPEN); step(3);
  assert.equal((standInbraak(gw.coopExtra, gw.time) || new Map()).get(9001), I_OPEN);
  zetInbraak(hw, 9001, I_NEER); step(3);
  assert.equal((standInbraak(gw.coopExtra, gw.time) || new Map()).get(9001), I_NEER, 'de bewoner ligt neer, ook voor de gast');
});
t('het gezocht-niveau is per speler: de gast die inbreekt krijgt de politie, de host niet', () => {
  const { hw, gw, step } = sessie();
  hw.coopWanted = hw.coopWanted || {};
  gw.coopInbraakStuur('politie', 4242); step(1);
  assert.ok((hw.coopWanted[1] | 0) >= 3, 'de gast heeft sterren: ' + JSON.stringify(hw.coopWanted));
  assert.equal(hw.wanted | 0, 0, 'de host heeft er geen');
});
t('een oudere host negeert het event: niets stort in', () => {
  const { gw, step } = sessie();
  assert.doesNotThrow(() => { gw.coopInbraakStuur('open', 1); step(0.5); });
});

// audit 13-12, bevindingen 1, 2, 19
t('wisInbraak: de naklank vervalt en de tas van de vorige stand betaalt niet meer uit', () => {
  const w = { inbraakEpoch: 0, inbraakTas: { epoch: 0, stukken: [1], deur: { x: 0, y: 0 } }, inbraakNaklank: new Map([[1, 2]]) };
  wisInbraak(w);
  assert.equal(w.inbraakNaklank.size, 0);
  assert.equal(tasTik(w, { x: 9999, y: 0 }), 0); assert.equal(w.inbraakTas, null);
});
t('wisInbraak: open woningen en genomen buit van de vorige stand vervallen, en de epoch loopt op', () => {
  const w = {}; zetInbraak(w, 11, I_OPEN); genomenVan(w, 11).add(0);
  const ep = w.inbraakEpoch | 0;
  wisInbraak(w);
  assert.equal(inbraakMap(w).size, 0, 'geen open woning meer'); assert.equal(genomenVan(w, 11).size, 0, 'de buit is weer vol');
  assert.equal(w.inbraakEpoch, ep + 1);
});
t('genomenVan: dezelfde Set per pandzaad, ook als het gebouwobject opnieuw gemaakt wordt', () => {
  const w = {}; genomenVan(w, 5).add(2);
  assert.equal(genomenVan(w, 5).has(2), true, 'een herladen tegel geeft de buit niet terug');
  assert.equal(genomenVan(w, 6).has(2), false);
});
t('een gast kan de lijst niet leegspammen: de emmer is begrensd en vult bij met de klok', () => {
  const w = { time: 100 };
  let ok = 0; for (let i = 0; i < 50; i++) if (verwerkInbraak(w, 1, inbraakEvent('open', 1000 + i), {})) ok++;
  assert.equal(ok, INBRAAK_EMMER, 'hoogstens een volle emmer');
  assert.ok(inbraakMap(w).size <= INBRAAK_EMMER);
  assert.equal(inbraakRateOk(w, 2, 100), true, 'een andere gast heeft zijn eigen emmer');
  w.time = 110; assert.equal(verwerkInbraak(w, 1, inbraakEvent('open', 5000), {}), true, 'na tien seconden weer ruimte');
  const z = { time: 0 }; for (let i = 0; i < 20; i++) inbraakRateOk(z, 1, 0);
  assert.equal(inbraakRateOk(z, 1, 0), false, 'ook bij tijd 0 blijft de emmer leeg (één klok)');
});

console.log(`inbraak_coop_test: ${n} tests ok`);
