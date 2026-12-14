// Inbreken (#1401, golf13): buit eerlijk delen. Twee inbrekers in dezelfde woning pakken niets dubbel: wat de een neemt, is voor de ander weg
// (de host houdt de genomen plekken bij en stuurt ze als MISC_INBRAAKBUIT mee). Pure regels, over het net (memtransport) en een bronscan.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import { standInbraakBuit } from '../../game/js/coopextra.js';
import { genomenVan, zetInbraak, inbraakMap, codeerBuit, leesBuit, voegBuitSamen, verwerkInbraak, inbraakEvent, I_OPEN, BUIT_PLEKKEN } from '../../game/js/multiplayerinbraak.js';
import { BUIT_MAX_PER_WONING } from '../../game/js/inbraakregels.js';

let n = 0;
const t = (name, f) => { f(); n++; };

t('de maskers passen bij het aantal buitplekken', () => assert.ok(BUIT_PLEKKEN >= BUIT_MAX_PER_WONING && BUIT_PLEKKEN <= 8));
t('coderen en lezen: een Set van plekken wordt een mask en terug', () => {
  const w = {}; genomenVan(w, 77).add(0); genomenVan(w, 77).add(3); genomenVan(w, 5).add(4); genomenVan(w, 9);
  const m = leesBuit(codeerBuit(w));
  assert.deepEqual([...m], [[77, 0b1001], [5, 0b10000]], 'een lege Set telt niet mee');
  assert.deepEqual([...leesBuit(codeerBuit({}))], []);
  assert.equal(leesBuit(Uint8Array.of(2, 0, 0)), null, 'kapot stuk');
  const v = {}; assert.equal(voegBuitSamen(v, 77, 0b1001), 2); assert.equal(voegBuitSamen(v, 77, 0b1011), 1, 'alleen wat nieuw is');
  assert.deepEqual([...genomenVan(v, 77)].sort(), [0, 1, 3]);
});
t('verwerkInbraak buit: alleen in een open woning, geldige plek, eigen emmer', () => {
  const w = { time: 0 };
  assert.equal(verwerkInbraak(w, 1, inbraakEvent('buit', 50, 2)), false, 'een dichte woning heeft geen buit om te pakken');
  zetInbraak(w, 50, I_OPEN);
  assert.equal(verwerkInbraak(w, 1, inbraakEvent('buit', 50, 2)), true);
  assert.ok(genomenVan(w, 50).has(2));
  assert.equal(verwerkInbraak(w, 1, { k: 'inbraak', a: 'buit', s: 50, i: 99 }), false, 'plek buiten bereik');
  assert.equal(verwerkInbraak(w, 1, { k: 'inbraak', a: 'buit', s: 50, i: 'x' }), false);
  for (let i = 0; i < 6; i++) verwerkInbraak(w, 2, inbraakEvent('buit', 50, i % 5));
  assert.equal(verwerkInbraak(w, 2, inbraakEvent('open', 51)), true, 'buit-spam houdt het openmaken van een gast niet tegen');
  assert.equal(inbraakEvent('open', 5).i, undefined);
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
t('een gast pakt buit: de host en daarmee elke speler ziet de plek genomen', () => {
  const { hw, gw, step } = sessie();
  zetInbraak(hw, 4242, I_OPEN); zetInbraak(gw, 4242, I_OPEN);
  gw.coopInbraakStuur('buit', 4242, 1); genomenVan(gw, 4242).add(1);
  step(1);
  assert.ok(genomenVan(hw, 4242).has(1), 'de host kent de grep van de gast');
  step(2);
  const m = standInbraakBuit(gw.coopExtra, gw.time);
  assert.ok(m && m.get(4242) === 0b10, 'het EXTRA-bericht draagt de genomen plek: ' + JSON.stringify(m && [...m]));
});
t('de host pakt buit: de gast krijgt de plek als genomen', () => {
  const { hw, gw, step } = sessie();
  genomenVan(hw, 8001).add(0); genomenVan(hw, 8001).add(2); step(3);
  const m = standInbraakBuit(gw.coopExtra, gw.time);
  assert.equal(m && m.get(8001), 0b101);
  voegBuitSamen(gw, 8001, m.get(8001));
  assert.deepEqual([...genomenVan(gw, 8001)].sort(), [0, 2]);
});
t('bronscan: inbraakBuitNeem meldt de grep en de plek van een ander is leeg', () => {
  const b = fs.readFileSync(new URL('../../game/js/inbraak.js', import.meta.url), 'utf8');
  assert.match(b, /deel\(w, 'buit', ls\.plan\.seed, spot\.k\)/);
  assert.match(b, /standInbraakBuit\(w\.coopExtra/);
  assert.match(b, /h\.genomen\.has\(spot\.k\)\) \{ meld\(w, INBRAAK_TEKST\.leeg, 2\.4\); if \(spot\) spot\.leeg = true/);
});
console.log(`inbraakbuit_test: ${n} stappen ok`);
