// Samen spelen, de bus vanuit de gast (#1631, B12): wat ziet en kan een gast in een stadsbus, gemodelleerd met host en gast over het testtransport.
// Het register (coopstatus.js) zegt dat lijn 3 en de streekbus werken; hier staat bewezen wat de gast daarvan merkt: het voertuig dat hij bestuurt, de rol
// die hij krijgt, de teksten (geen "alleen de opener") en de snapshot van de bus naar de gast.   node scripts/multiplayer_bus_gast_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { createLink } from '../game/js/net/memtransport.js';
import * as N from '../game/js/coopnet.js';
import * as B from '../game/js/coopbestuur.js';
import { BIJBAAN_REGELS, BIJBAAN_TEKST, gastMagStarten } from '../game/js/coopbijbaan.js';
import { samenStatus, toelichtingVan, WERKT } from '../game/js/coopstatus.js';
import { rolVan, maakBusCoop, startDienst } from '../game/js/buscoop.js';

let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };

t('het register, de regel en de tekst zeggen over bus en streekbus hetzelfde: elke speler start, niemand krijgt "alleen de opener"', () => {
  for (const id of ['bus', 'lijn']) {
    assert.equal(samenStatus('bijbaan', id), WERKT, id + ': register zegt werkt');
    assert.equal(gastMagStarten(id), true, id + ': de code staat een gast toe');
    assert.notEqual(BIJBAAN_REGELS[id].gastStart, false, id + ': geen gastStart false');
    assert.ok(!/opener|wie het spel opende/i.test(toelichtingVan('bijbaan', id) || ''), id + ': de toelichting zegt niet dat alleen de opener het kan');
    assert.ok(BIJBAAN_REGELS[id].betaaltZelf, id + ': de baan betaalt elke aan boord zelf');
  }
  assert.match(BIJBAAN_TEKST.alleenOpener('De boerderij'), /boerderij/i, 'de opener-tekst bestaat nog voor een baan met gastStart false');
  assert.equal(gastMagStarten('boerderij'), true, 'sinds besluit eigenaar 21-12 (B13) start ook een gast de boerderijbaan');
});

t('de rol van een gast in de bus: hulpje bij de dienst, geen late instap in een lopende dienst', () => {
  const coop = maakBusCoop();
  startDienst(coop, { chauffeur: 0, aanboord: [1, 2] });
  assert.equal(rolVan(coop, 1), 'hulpje', 'de gast aan boord is hulpje (deuren en kaartjes)');
  assert.equal(rolVan(coop, 0), 'chauffeur');
  assert.equal(rolVan(coop, 2), 'passagier', 'een derde speler is passagier met een eigen deel per halte');
  assert.equal(rolVan(coop, 7), 'kijkt mee', 'wie niet aan boord is, doet niet mee en kijkt mee');
});

const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const bus = (id, x, y) => ({ id, x, y, angle: 0, speed: 0, halfLen: 5.5, halfWid: 1.3, model: { name: 'bus', len: 11, wid: 2.6 }, isBus: true });
const haken = () => ({
  vind: (x, y, lijst) => lijst.filter((v) => Math.hypot(v.x - x, v.y - y) < 6)[0] || null, vindProp: null, rijProp: null, misdaad() {},
  enter(l, v) { if (v.driver) return; v.driver = 'player'; v.parked = false; l.inVehicle = v; },
  exit(l) { const v = l.inVehicle; v.driver = null; l.inVehicle = null; l.x = v.x + 3; l.y = v.y; },
  drive(l, dt, inv) { const v = l.inVehicle; v.speed = 0; l.x = v.x; l.y = v.y; }, los: () => ({ ok: true, wacht: false }), droog: () => true,
});
const mkWorld = (extra = {}) => {
  const w = { player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita', radius: 0.4 },
    coop: { local: false }, coopFigures: {}, vehicles: [], pedestrians: [], money: 0, wanted: 0, time: 0, paused: false, coopMeld() {}, messages: [], addMessage(m) { this.messages.push(m); }, ...extra };
  w.coopFigures[1] = { slot: 1, x: 1, y: 1, angle: 0, char: 'rik', naam: 'Rik', vx: 0, vy: 0, input: { mx: 0, my: 0, buttons: 0, yaw: 0 } };
  return w;
};

t('over het testtransport: een gast die een vrije bus bij de halte pakt, rijdt hem en weet het; de snapshot brengt de bus naar de gast', () => {
  B.zetBestuurHaken(haken());
  const hw = mkWorld({ vehicles: [bus(9, 2, 1)] }); hw.coop = { local: true }; hw.input = { axis: () => [0, 0], isDown: () => false };
  N.startHost(hw, INFO, { seed: 5 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 });
  N.addGuest(hw, link.a);
  const gw = mkWorld(); gw.coop = { local: true }; gw.input = { axis: () => [0, 0], isDown: () => false, wasPressed: () => false };
  N.startClient(gw, link.b, INFO, {});
  const step = (s) => { for (let k = 0; k < 60 * s; k++) { N.tickCoopNet(hw, 1 / 60); if (gw.coopNet) N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); hw.time += 1 / 60; gw.time += 1 / 60; } };
  step(2);
  assert.equal(N.gastGebruik(gw), true); step(1);
  assert.equal(hw.vehicles[0].coopBestuurder, 1, 'de host ziet de gast als bestuurder van de bus');
  assert.equal(gw.coopInVoertuig, true); assert.equal(gw.coopBestuurder, true, 'de gast weet dat hij de bus bestuurt');
  assert.ok(gw.messages.some((m) => /Je rijdt/.test(m)), 'de gast krijgt de melding van de bestuurder');
  // wat de gast van de bus weet: de entiteit uit de snapshot (id, plek) en zijn eigen plek in de bus
  const b = (gw.coopHost.voertuigen || []).find((v) => v.id === 9);
  assert.ok(b, 'de bus staat in de snapshot bij de gast');
  assert.equal(b.soort, 'bus'); assert.equal(b.len, 11, 'de gast ziet een lange bus, geen auto');
  assert.ok(b.look && b.look.len === 11, 'ook het uiterlijk (lengte en kleur) komt mee');
  assert.ok(Number.isFinite(b.snelheid) && Number.isFinite(b.stuur), 'snelheid en stuurstand komen mee voor de tekening');
  // de bus rijdt bij de host: de gast ziet hem later op de nieuwe plek
  hw.vehicles[0].x = 30; hw.vehicles[0].y = 5; hw.vehicles[0].speed = 6; step(1);
  const b2 = gw.coopHost.voertuigen.find((v) => v.id === 9);
  assert.ok(Math.abs(b2.x - 30) < 1.5 && Math.abs(b2.y - 5) < 1.5, 'de gast ziet de bus op de nieuwe plek: ' + b2.x + ',' + b2.y);
});
console.log(n + ' tests ok');
