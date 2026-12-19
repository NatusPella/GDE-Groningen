// "Sorry, hier" tegen een bellende getuige door een gast (#1692, ADR 0069): de getuige is van de host, het geld en de plek zijn van de gast.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import { figures } from '../../game/js/coopclient.js';
import { sorryHost, sorryAntwoord, sorryEvent, SORRY_EMMER_S } from '../../game/js/multiplayersorry.js';
import { sorryPlan, SORRY_FEE } from '../../game/js/praatterug.js';

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL ' + name); throw e; } };

// pure regels: de host rekent met de gast, niet met zichzelf
const mkCall = () => ({ kind: 'shot', ped: { x: 10, y: 0, state: 'call' } });
const sust = (call) => (speler, geld, sterren) => { const p = sorryPlan(call, speler, geld, sterren); if (p.ok) call.ped.state = 'wander'; return p; };
const stuurLijst = () => { const l = []; return { l, stuur: (s, b) => l.push([s, b]) }; };

t('de host sust de getuige voor een gast met genoeg geld, bij de getuige', () => {
  const call = mkCall(), { l, stuur } = stuurLijst(), w = { time: 100 };
  const a = sorryHost(w, 1, sorryEvent(500), { lichaam: { x: 9, y: 0 }, wantedVan: () => 0, sust: sust(call), stuur });
  assert.deepEqual(a, { k: 'sorryant', w: 'ok', fee: SORRY_FEE.shot });
  assert.equal(call.ped.state, 'wander', 'de getuige belt niet meer'); assert.equal(l[0][0], 1, 'het antwoord gaat naar die gast');
});
t('te weinig geld, te ver, te laat: de getuige blijft bellen en er is geen verlies', () => {
  for (const [geld, lichaam, ster, why] of [[10, { x: 9, y: 0 }, 0, 'arm'], [500, { x: 90, y: 0 }, 0, 'ver'], [500, { x: 9, y: 0 }, 2, 'telaat']]) {
    const call = mkCall(), { stuur } = stuurLijst();
    const a = sorryHost({ time: 1 }, 2, sorryEvent(geld), { lichaam, wantedVan: () => ster, sust: sust(call), stuur });
    assert.equal(a.w, why); assert.equal(call.ped.state, 'call');
  }
});
t('het gezocht-niveau is dat van de gast: de host zelf zonder sterren verandert dat niet', () => {
  const call = mkCall(), { stuur } = stuurLijst(); let gevraagd = null;
  sorryHost({ time: 1 }, 3, sorryEvent(500), { lichaam: { x: 9, y: 0 }, wantedVan: (w, s) => { gevraagd = s; return 1; }, sust: sust(call), stuur });
  assert.equal(gevraagd, 3); assert.equal(call.ped.state, 'call', 'de gast heeft een ster: te laat');
});
t('geen telefoontje: antwoord geen; kapotte of te snelle berichten krijgen niets', () => {
  const { l, stuur } = stuurLijst(), w = { time: 5 };
  const dep = { lichaam: { x: 0, y: 0 }, sust: () => null, stuur };
  assert.equal(sorryHost(w, 1, sorryEvent(500), dep).w, 'geen');
  assert.equal(sorryHost(w, 1, sorryEvent(500), dep), null, 'te snel achter elkaar');
  w.time += SORRY_EMMER_S + 0.1; assert.ok(sorryHost(w, 1, sorryEvent(500), dep));
  assert.equal(sorryHost(w, 0, sorryEvent(500), dep), null, 'plek 0 stuurt dit niet');
  assert.equal(sorryHost(w, 1, null, dep), null); assert.equal(l.length, 2);
  assert.equal(sorryHost({ time: 50 }, 1, { k: 'sorry', g: 'x' }, { ...dep, sust: () => { throw new Error('nooit'); }, lichaam: null }).w, 'geen', 'zonder lichaam geen sorry');
});
t('de gast betaalt pas bij ok, hoogstens wat hij heeft; geen telefoontje betekent praten', () => {
  const msgs = [], w = { money: 500, addMessage: (m) => msgs.push(m) };
  assert.deepEqual(sorryAntwoord(w, { w: 'ok', fee: 120 }), { gedaan: true, praat: false });
  assert.equal(w.money, 380); assert.ok(/120/.test(msgs[0]));
  const arm = { money: 30, addMessage: (m) => msgs.push(m) }; sorryAntwoord(arm, { w: 'ok', fee: 120 }); assert.equal(arm.money, 0, 'een ok bij te weinig geld (nagemaakt bericht) kost hoogstens wat hij heeft, nooit onder nul');
  const w2 = { money: 500, addMessage: (m) => msgs.push(m) };
  assert.deepEqual(sorryAntwoord(w2, { w: 'geen' }), { gedaan: false, praat: true }); assert.equal(w2.money, 500);
  sorryAntwoord(w2, { w: 'arm', fee: 120 }); sorryAntwoord(w2, { w: 'ver' }); sorryAntwoord(w2, { w: 'telaat' });
  assert.equal(w2.money, 500, 'een weigering kost niets'); assert.equal(msgs.length, 5);
  assert.deepEqual(sorryAntwoord(w2, { w: 'rommel' }), { gedaan: false, praat: false });
});

// over het net: de gast zegt sorry, de host sust de getuige, de gast betaalt zelf
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => ({ wasPressed: () => false, isDown: () => false, axis: () => [0, 0], consume: () => false });
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), vehicles: [], ...extra });
function sessie() {
  const hw = mkWorld();
  N.startHost(hw, INFO, { seed: 5, max: 4 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 3 });
  N.addGuest(hw, link.a);
  const gw = mkWorld({ money: 600, health: 100, player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 } });
  N.startClient(gw, link.b, INFO, {});
  const step = (secs) => { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); gw.time += 1 / 60; hw.time += 1 / 60; } };
  step(2);
  return { hw, gw, step };
}
t('over het net: de host sust zijn getuige voor de gast en de gast betaalt zijn eigen geld, de host niets', () => {
  const { hw, gw, step } = sessie();
  const call = mkCall(); hw.money = 1000;
  const lichaam = figures(hw)[1]; assert.ok(lichaam, 'de host kent het lichaam van de gast'); lichaam.x = 8; lichaam.y = 0;
  hw.coopGetuigeSust = sust(call);
  assert.equal(typeof gw.coopSorryStuur, 'function'); assert.ok(gw.coopSorryStuur(gw.money));
  step(1);
  assert.equal(call.ped.state, 'wander', 'de getuige van de host is gesust');
  assert.equal(gw.money, 600 - SORRY_FEE.shot, 'de gast betaalde zelf'); assert.equal(hw.money, 1000, 'de host betaalde niets');
  assert.ok(gw.messages.some((m) => /120/.test(m)), 'de gast kreeg de melding');
});
t('over het net: geen telefoontje roept de lokale praat-terugval van de gast aan; een oude host antwoordt niet', () => {
  const { hw, gw, step } = sessie();
  let praat = 0; gw.coopSorryPraat = () => { praat++; };
  hw.coopGetuigeSust = () => null; gw.coopSorryStuur(gw.money); step(1);
  assert.equal(praat, 1); assert.equal(gw.money, 600);
  const o = sessie(); o.gw.coopSorryStuur(1); assert.doesNotThrow(() => o.step(0.5)); // host zonder haak: antwoord 'geen' of niets, nooit een crash
});

// bedrading
const src = (f) => fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8');
t('bedrading: coopnet, pedestrians en praatteruglive kennen de sorry van een gast', () => {
  assert.ok(src('coopnet.js').includes("'sorry': (world, body, van, n) =>") && src('coopnet.js').includes("'sorryant': (world, body, van, n) =>"));
  assert.ok(src('pedestrians.js').includes('export function witnessSorryGast'));
  const p = src('praatteruglive.js'); assert.ok(p.includes('coopSorryStuur') && p.includes('witnessSorryGast') && p.includes('SORRY_WACHT_S'));
  assert.ok(!src('praatterug.js').includes('alleen de host kan de getuige echt'), 'de oude hostbeperking staat niet meer in de uitleg');
});
console.log(`sorry_gast_test: ${n} tests ok`);
