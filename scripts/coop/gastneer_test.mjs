// S13 (kwaliteitsronde 0.70): een gast kan neergaan en staat fatsoenlijk weer op. Pure regels (coopgastneer.js) en de echte
// koppeling over een geheugentransport (coopnet.js): schade tot 0, 'neer' naar de host, het lichaam ligt, 'opgestaan' met de
// boete bij sterren (economy.js deathFine, S1), en het verkeer dat een lopende gast aanrijdt.
import assert from 'node:assert/strict';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import * as G from '../../game/js/coopgastneer.js';
import { deathFine } from '../../game/js/economy.js';
import { scaleFine } from '../../game/js/difficulty.js';

let n = 0;
const t = (name, f) => { f(); n++; };

// ------------------------------------------------------------------ pure regels
t('aanrijden: pas boven 5,5 m/s, met de formule van de host', () => {
  assert.equal(G.aanrijSchade(5), 0);
  assert.equal(G.aanrijSchade(12), 24);
});
t('duwUitVoertuig: een lichaam in de romp gaat eruit, ernaast niet', () => {
  const v = { x: 0, y: 0, angle: 0, halfLen: 2.2, halfWid: 0.9 };
  const d = G.duwUitVoertuig(0.5, 0.3, 0.35, v);
  assert.ok(d && Math.abs(d.y - 1.25) < 1e-6 && d.ny > 0.99, JSON.stringify(d));
  assert.equal(G.duwUitVoertuig(0, 3, 0.35, v), null);
});
t('gastNeerTik: een auto op 12 m/s rijdt een lopende gast aan (één klap per seconde), een stilstaande auto duwt alleen', () => {
  const f = { slot: 1, x: 0, y: 1.9, gz: 0 };
  const auto = { x: 0, y: 0, angle: Math.PI / 2, speed: 12, halfLen: 2.2, halfWid: 0.9 };
  const w = { time: 10, vehicles: [auto] }, klappen = [];
  const haken = { schade: (slot, d, z) => klappen.push([slot, d, z]) };
  G.gastNeerTik(w, 1 / 60, { 1: f }, haken);
  assert.deepEqual(klappen, [[1, 24, 'verkeer']]);
  f.x = 0; f.y = 1.9; w.time += 0.2; G.gastNeerTik(w, 1 / 60, { 1: f }, haken);
  assert.equal(klappen.length, 1, 'binnen een seconde geen tweede klap');
  const geparkeerd = { x: 0, y: 0, angle: 0, speed: 0, halfLen: 2.2, halfWid: 0.9 };
  const g = { slot: 2, x: 0.2, y: 0.2, gz: 0 };
  G.gastNeerTik({ time: 0, vehicles: [geparkeerd] }, 1 / 60, { 2: g }, haken);
  assert.equal(klappen.length, 1); assert.ok(Math.abs(g.y) >= 1.24, 'opzij geduwd: ' + g.y);
  const inBus = { slot: 3, x: 0, y: 0.5, gz: 0, inVeh: auto };
  G.gastNeerTik({ time: 0, vehicles: [auto] }, 1 / 60, { 3: inBus }, haken);
  assert.equal(klappen.length, 1, 'wie in het voertuig zit, wordt niet aangereden');
});
t('gastSchade: armor eerst, op 0 neer met één bericht; daarna telt schade niet meer', () => {
  const w = { health: 50, armor: 10, time: 3, messages: [], addMessage(m) { this.messages.push(m); } }, verstuurd = [];
  G.gastSchade(w, 30, (b) => verstuurd.push(b));
  assert.equal(w.armor, 0); assert.equal(w.health, 30); assert.equal(verstuurd.length, 0);
  G.gastSchade(w, 30, (b) => verstuurd.push(b));
  assert.equal(w.health, 0); assert.deepEqual(verstuurd, [{ k: 'neer' }]); assert.ok(w.coopNeer && w.messages.includes('Flauwgevallen'));
  G.gastSchade(w, 30, (b) => verstuurd.push(b));
  assert.equal(verstuurd.length, 1, 'niet twee keer neer');
});
t('gastOpgestaan: zonder sterren de rekening van de dokter (G40), met sterren de boete van de host (deathFine, geschaald)', () => {
  const w = { money: 1000, health: 0, coopNeer: { t: 0 }, addMessage() {} };
  const rekening = Math.floor(scaleFine(deathFine(0, 1000, null)));
  assert.ok(rekening > 0 && rekening <= 100);
  assert.equal(G.gastOpgestaan(w, { wanted: 0 }), rekening); assert.equal(w.money, 1000 - rekening); assert.equal(w.health, 100); assert.equal(w.coopNeer, null);
  w.money = 1000;
  const leeg = { money: 0, health: 0, coopNeer: { t: 0 }, addMessage() {} };
  assert.equal(G.gastOpgestaan(leeg, { wanted: 0 }), 0, 'zonder geld kost het niets');
  const verwacht = Math.floor(scaleFine(deathFine(2, 1000, null)));
  assert.ok(verwacht > 0);
  w.health = 0; assert.equal(G.gastOpgestaan(w, { wanted: 2 }), verwacht); assert.equal(w.money, 1000 - verwacht);
});
t('G41 voor een gast: met m: 1 (tijdens een missie) kost opstaan en opgepakt worden niets, ook met sterren', () => {
  const w = { money: 1000, health: 0, coopNeer: { t: 0 }, messages: [], addMessage(m) { this.messages.push(m); } };
  assert.equal(G.gastOpgestaan(w, { wanted: 3, m: 1 }), 0); assert.equal(w.money, 1000); assert.equal(w.health, 100);
  assert.ok(w.messages.includes(G.NEER_TEKST.missie));
  assert.equal(G.gastGepaktBoete(w, { wanted: 2, m: 1 }), 0); assert.equal(w.money, 1000); assert.ok(w.messages.includes(G.GEPAKT_TEKST.missie));
  const buiten = G.gastGepaktBoete(w, { wanted: 2 });
  assert.ok(buiten > 0 && w.money === 1000 - buiten, 'buiten een missie blijft de boete');
  assert.equal(G.missieGroep({ activiteit: 'missie' }), true); assert.equal(G.missieGroep({ activiteit: 'bijbaan' }), false); assert.equal(G.missieGroep(null), false);
});
t('gastNeerHost legt vast of de gast in een missie zat; staOp stuurt dan m: 1 mee', () => {
  const w = { time: 0, coopWanted: { 2: 3 }, addMessage() {} }, fig = { slot: 2, naam: 'Gast' }, gemeld = [];
  G.gastNeerHost(w, fig, { inMissie: (s) => s === 2 });
  assert.equal(fig.neerInMissie, true);
  w.time = G.NEER_S + 0.1;
  G.gastNeerTik(w, 1 / 60, { 2: fig }, { meld: (slot, body) => gemeld.push([slot, body]) });
  assert.deepEqual(gemeld, [[2, { k: 'opgestaan', wanted: 3, m: 1 }]]);
  assert.equal(fig.neerInMissie, false);
});
t('terugval: een oude host antwoordt niet, de gast staat na 10 s zelf op zonder boete', () => {
  const w = { money: 500, health: 0, coopNeer: { t: 0 }, time: 5, addMessage() {} };
  assert.equal(G.gastNeerTerugval(w), false);
  w.time = 11; assert.equal(G.gastNeerTerugval(w), true); assert.equal(w.health, 100); assert.equal(w.money, 500);
});

// ------------------------------------------------------------------ de echte koppeling: host en gast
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

t('een gast gaat neer door politiekogels: hij ligt bij iedereen, staat na 4 s op bij de groep en betaalt met sterren de boete', () => {
  const { hw, gw, step } = sessie();
  const fig = hw.coopFigures[1];
  assert.ok(fig, 'de gast heeft een lichaam bij de host');
  fig.x = 40; fig.y = 0;
  hw.coopWanted = { 1: 2 };
  for (let i = 0; i < 4; i++) { hw.coopSchade(1, 30); step(0.2); }
  assert.equal(gw.health, 0, 'de gast staat niet meer op 1');
  assert.ok(gw.coopNeer, 'de gast ligt');
  step(0.3);
  assert.ok(fig.coopDown && G.ligtNeerGast(fig), 'de host legt zijn lichaam neer');
  assert.equal(hw.coopWanted[1], 0, 'de sterren zijn weg');
  assert.ok(hw.messages.some((m) => /is neergegaan/.test(m)));
  step(4.5);
  assert.ok(!fig.coopDown, 'opgestaan');
  assert.ok(Math.hypot(fig.x - hw.player.x, fig.y - hw.player.y) < 10, 'bij de groep: ' + fig.x + ',' + fig.y);
  assert.equal(gw.health, 100); assert.equal(gw.coopNeer, null);
  const boete = Math.floor(scaleFine(deathFine(2, 2000, null)));
  assert.equal(gw.money, 2000 - boete, 'dezelfde boete als de host (deathFine)');
  assert.ok(gw.messages.some((m) => /Boete \(gezocht\)/.test(m)));
});
t('een auto rijdt een lopende gast aan: schade over het net, bij genoeg klappen neer en zonder sterren met de rekening van de dokter weer op (G40)', () => {
  const { hw, gw, step } = sessie();
  const fig = hw.coopFigures[1];
  fig.x = 30; fig.y = 1.9; fig.input = null;
  const auto = { x: 30, y: 0, angle: Math.PI / 2, speed: 20, halfLen: 2.2, halfWid: 0.9 };
  hw.vehicles.push(auto);
  for (let i = 0; i < 3; i++) { fig.x = 30; fig.y = 1.9; fig.aanrijAt = -1e9; step(0.3); }
  assert.ok(gw.health < 100, 'de klap telt bij de gast: ' + gw.health);
  for (let i = 0; i < 4 && !gw.coopNeer; i++) { fig.x = 30; fig.y = 1.9; fig.aanrijAt = -1e9; step(0.3); }
  assert.ok(gw.coopNeer, 'aangereden tot hij neerging');
  hw.vehicles.length = 0;
  step(5);
  assert.equal(gw.health, 100); assert.equal(gw.money, 2000 - Math.floor(scaleFine(deathFine(0, 2000, null))), 'zonder sterren de rekening van de dokter');
  assert.ok(gw.messages.some((m) => /Rekening van de dokter/.test(m)));
});

t('G41 over het net: een gast die meedoet in een missiegroep gaat neer met sterren en betaalt niets; opgepakt worden ook niet', () => {
  const { hw, gw, step } = sessie();
  assert.ok(hw.coopGroepStart({ id: 'm|1', activiteit: 'missie', label: 'Test', deelnemers: [0, 1] }), 'een missiegroep met de gast');
  const fig = hw.coopFigures[1];
  fig.x = 40; fig.y = 0;
  hw.coopWanted = { 1: 2 };
  for (let i = 0; i < 4; i++) { hw.coopSchade(1, 30); step(0.2); }
  assert.ok(gw.coopNeer, 'de gast ligt');
  step(5);
  assert.equal(gw.health, 100); assert.equal(gw.money, 2000, 'tijdens een missie geen boete');
  assert.ok(gw.messages.includes(G.NEER_TEKST.missie));
  hw.coopGepakt(1, 3); step(0.3);
  assert.equal(gw.money, 2000, 'opgepakt tijdens een missie: geen boete');
  assert.ok(gw.messages.includes(G.GEPAKT_TEKST.missie));
});
t('buiten een missie: opgepakt worden over het net kost de boete van de eigen aanhouding', () => {
  const { hw, gw, step } = sessie();
  hw.coopGepakt(1, 2); step(0.3);
  assert.ok(gw.money < 2000, 'boete betaald: ' + gw.money);
  assert.ok(gw.messages.some((m) => /^Gepakt door de politie\. Boete: €/.test(m)));
});

console.log(`gastneer_test: ${n} tests ok`);
