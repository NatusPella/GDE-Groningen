// Samen spelen (#1633): de tweede knoppenbyte van het invoerbericht. Pure codec-test en een test met host en gast over het testtransport.
//   node scripts/multiplayer_knopbyte2_test.mjs
import assert from 'node:assert/strict';
import { encodeInput, decodeInput, INPUT_EXTRA_VERSION } from '../game/js/net/codec.js';
import { createLink } from '../game/js/net/memtransport.js';
import * as N from '../game/js/coopnet.js';
import { driveExtra, driveTaps, DRIVE_X_CRUISE, resetDriveButtons } from '../game/js/multiplayerdrivebuttons.js';

let n = 0; const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };

t('zonder extra bits is het bericht precies 16 bytes, zoals voor deze uitbreiding (oude host en nieuwe gast)', () => {
  const b = encodeInput(1, 2, 0, { mx: 0.5, my: -1, buttons: 6, yaw: 1 });
  assert.equal(b.length, 16);
  const m = decodeInput(b); assert.equal(m.buttons, 6); assert.equal(m.extra, 0);
});
t('met extra bits komt er een 17e byte met versie en bits; een oudere lezer van 16 bytes ziet dezelfde velden', () => {
  const b = encodeInput(3, 4, 0, { mx: 0, my: 1, buttons: 66, yaw: 0.5, extra: DRIVE_X_CRUISE });
  assert.equal(b.length, 17); assert.equal(b[16] >> 4, INPUT_EXTRA_VERSION);
  const m = decodeInput(b); assert.equal(m.extra, DRIVE_X_CRUISE); assert.equal(m.buttons, 66);
  const oud = decodeInput(b.slice(0, 16)); assert.equal(oud.buttons, 66); assert.equal(oud.extra, 0, 'zonder 17e byte: geen extra');
});
t('een onbekende versie geeft geen extra bits (vooruit compatibel) en bits boven de nibble worden afgekapt', () => {
  const b = encodeInput(1, 1, 0, { extra: 1 }); b[16] = (7 << 4) | 1;
  assert.equal(decodeInput(b).extra, 0);
  assert.equal(encodeInput(1, 1, 0, { extra: 0xff })[16] & 0x0f, 0x0f);
});
t('de knop flipt bij elke druk; de host maakt er een tik van, de eerste byte van een rit is de basislijn', () => {
  const st = {}, keep = {};
  const druk = { wasPressed: (k) => k === '-' }, geen = { wasPressed: () => false };
  assert.equal(driveTaps(keep, 0, { extra: driveExtra(st, geen) })['-'], undefined, 'basislijn');
  assert.equal(driveTaps(keep, 0, { extra: driveExtra(st, druk) })['-'], true, 'eerste druk');
  assert.equal(driveTaps(keep, 0, { extra: driveExtra(st, geen) })['-'], undefined, 'vastgehouden bit is geen nieuwe druk');
  assert.equal(driveTaps(keep, 0, { extra: driveExtra(st, druk) })['-'], true, 'tweede druk (terug naar 0)');
  resetDriveButtons(st); assert.equal(st.extra, 0);
});

const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const mkWorld = () => ({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, vehicles: [], pedestrians: [] });
t('host en gast over het testtransport: de druk van de gast komt als extra bit bij de host aan', () => {
  const hw = mkWorld(); N.startHost(hw, INFO, { seed: 5 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 2 });
  N.addGuest(hw, link.a);
  const gw = mkWorld(); N.startClient(gw, link.b, INFO, {});
  let druk = false;
  gw.input = { axis: () => [0, 0], isDown: () => false, wasPressed: (k) => druk && k === '-', consume() {} };
  gw.coopInVoertuig = true; gw.coopBestuurder = true;
  const stap = (s) => { for (let k = 0; k < s; k++) { N.tickCoopNet(hw, 1 / 60); if (gw.coopNet) { gw.coopInVoertuig = true; gw.coopBestuurder = true; N.tickCoopNet(gw, 1 / 60); } link.advance(1 / 60); hw.time += 1 / 60; gw.time += 1 / 60; } };
  stap(120);
  const fig = () => Object.values(hw.coopFigures || {}).find((f) => f && f.input);
  assert.ok(fig(), 'de gast heeft een figuur met invoer bij de host');
  assert.equal(fig().input.extra | 0, 0);
  druk = true; stap(1); druk = false; stap(30);
  assert.equal(fig().input.extra, DRIVE_X_CRUISE, 'het bit staat aan bij de host');
  druk = true; stap(1); druk = false; stap(30);
  assert.equal(fig().input.extra | 0, 0, 'een tweede druk zet het weer uit');
});
console.log(n + ' tests ok');
