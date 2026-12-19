// Kaart delen bij Samen spelen (playtest 19-12, game/js/fogshare.js): de berichtvorm met versie, de groottegrens, het
// erbij leggen (nooit iets kwijt), het doorsturen door wie het spel opende (niet terug naar de afzender) en de wachttijd.
//   node scripts/fogshare_test.mjs
import assert from 'node:assert/strict';
import { buildShareMessage, readShareMessage, onKaartdeel, shareMyMap, KAARTDEEL_V, MAX_KAART_CHARS, DELEN_WACHT_S } from '../game/js/fogshare.js';
import { setFogMaskForTest, getFogMask, shareFogPayload, fogRevealed } from '../game/js/fogmasklive.js';
import { createFogMask, revealCircle, encodeMask } from '../game/js/fogmask.js';

let n = 0;
const t = (naam, f) => { f(); n++; };

const eigen = createFogMask();
revealCircle(eigen, 0, 0, 500);
const ander = createFogMask();
revealCircle(ander, 8000, 3000, 900);

t('bericht: soort, versie en alleen de cellen', () => {
  const m = buildShareMessage(encodeMask(ander));
  assert.equal(m.k, 'kaartdeel');
  assert.equal(m.v, KAARTDEEL_V);
  assert.deepEqual(Object.keys(m.kaart).sort(), ['h', 'res', 'rle', 'v', 'w', 'x0', 'y0']);
  assert.ok(JSON.stringify(m).length < 4000, 'een gewone kaart is klein');
});
t('geen bericht zonder masker of boven de grens', () => {
  assert.equal(buildShareMessage(null), null);
  assert.equal(buildShareMessage({ ...encodeMask(ander), rle: 'A'.repeat(MAX_KAART_CHARS + 1) }), null);
});
t('lezen: andere versie, vreemde vorm of te groot geeft null', () => {
  const m = buildShareMessage(encodeMask(ander));
  assert.ok(readShareMessage(m));
  assert.equal(readShareMessage({ ...m, v: 2 }), null);
  assert.equal(readShareMessage({ k: 'kaartdeel', v: 1 }), null);
  assert.equal(readShareMessage({ ...m, kaart: { ...m.kaart, rle: 'A'.repeat(MAX_KAART_CHARS + 1) } }), null);
  assert.equal(readShareMessage(null), null);
});
t('ontvangen legt erbij en haalt niets weg', () => {
  setFogMaskForTest(eigen);
  const berichten = [];
  const world = { addMessage: (m) => berichten.push(m) };
  const nieuw = onKaartdeel(world, 0, buildShareMessage(encodeMask(ander)));
  assert.ok(nieuw > 100);
  assert.ok(fogRevealed(0, 0), 'het eigen stuk blijft');
  assert.ok(fogRevealed(8000, 3000), 'het gedeelde stuk staat erbij');
  assert.equal(berichten.length, 1);
  assert.equal(onKaartdeel(world, 0, buildShareMessage(encodeMask(ander))), 0, 'twee keer hetzelfde voegt niets toe');
  assert.equal(berichten.length, 1, 'geen melding als er niets bij kwam');
  assert.equal(onKaartdeel(world, 0, { k: 'kaartdeel', v: 9 }), 0, 'een onbekende versie verandert niets');
});
t('wie het spel opende stuurt door naar de anderen, niet terug', () => {
  setFogMaskForTest(createFogMask());
  const naar = [];
  const hub = { sessions: new Map([[1, {}], [2, {}], [3, {}]]), announce: (b, s) => { naar.push(s); return true; } };
  onKaartdeel({ coopNet: { role: 'host', hub } }, 2, buildShareMessage(encodeMask(ander)));
  assert.deepEqual(naar, [1, 3]);
});
t('delen: alleen bij Samen spelen, met een wachttijd', () => {
  setFogMaskForTest(eigen);
  assert.match(shareMyMap({}), /Samen spelen/);
  const verstuurd = [];
  const world = { coopNet: { role: 'client', session: { sendEvent: (b) => { verstuurd.push(b); return true; } } } };
  assert.match(shareMyMap(world, 1000), /gedeeld met de groep/);
  assert.equal(verstuurd.length, 1);
  assert.equal(verstuurd[0].k, 'kaartdeel');
  assert.deepEqual(readShareMessage(verstuurd[0]), shareFogPayload());
  assert.match(shareMyMap(world, 1000 + DELEN_WACHT_S / 2), /net gedeeld/);
  assert.equal(verstuurd.length, 1);
  const naar = [];
  const host = { coopNet: { role: 'host', hub: { announce: (b) => { naar.push(b.k); return true; } } } };
  assert.match(shareMyMap(host, 1000 + DELEN_WACHT_S + 1), /gedeeld/);
  assert.deepEqual(naar, ['kaartdeel']);
  assert.equal(getFogMask(), eigen, 'delen verandert de eigen kaart niet');
});

console.log(`fogshare_test: ${n}/${n} ok`);
