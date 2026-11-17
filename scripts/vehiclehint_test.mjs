// #985 punt 46: het vastloop-hintje. Puur, dus zonder wereld of HUD na te spelen.
//   node scripts/vehiclehint_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { maakStuckStand, stepStuck, STUCK_AFTER_S, STUCK_MIN_KMH, STUCK_TEKST } from '../game/js/vehiclehint.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); console.log('ok   ' + naam); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + e.message.split('\n')[0]); } };
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
// een reeks frames van 1/60 s met dezelfde invoer
const frames = (stand, gas, speed, seconden) => {
  let gemeld = 0;
  for (let i = 0; i < seconden * 60; i++) if (stepStuck(stand, { gas, speed, dt: 1 / 60 })) gemeld++;
  return gemeld;
};

t('gasgeven zonder bewegen meldt na vier seconden, één keer', () => {
  const s = maakStuckStand();
  assert.equal(frames(s, true, 0, STUCK_AFTER_S - 0.5), 0, 'voor de drempel stil');
  const eerste = frames(s, true, 0, 1);
  assert.equal(eerste, 1, 'precies één melding');
  assert.equal(frames(s, true, 0, 10), 0, 'en daarna niet opnieuw');
});

t('rijden is geen vastlopen', () => {
  const s = maakStuckStand();
  assert.equal(frames(s, true, 15, 20), 0);
  assert.equal(s.t, 0);
});

t('gas los is geen vastlopen, ook al sta je stil', () => {
  const s = maakStuckStand();
  assert.equal(frames(s, false, 0, 20), 0);
});

t('na een stukje rijden mag de hint opnieuw', () => {
  const s = maakStuckStand();
  frames(s, true, 0, STUCK_AFTER_S + 0.5);
  assert.equal(frames(s, true, 12, 1), 0, 'even rijden');
  assert.equal(frames(s, true, 0, STUCK_AFTER_S + 0.5), 1, 'opnieuw vast: weer één melding');
});

t('net boven de stilstaand-grens telt als rijden', () => {
  const s = maakStuckStand();
  const netBoven = (STUCK_MIN_KMH + 1) / 3.6;
  assert.equal(frames(s, true, netBoven, 10), 0);
});

t('zonder dt of zonder stand gebeurt er niets', () => {
  assert.equal(stepStuck(null, { gas: true, speed: 0, dt: 1 }), false);
  const s = maakStuckStand();
  assert.equal(stepStuck(s, { gas: true, speed: 0, dt: 0 }), false);
  assert.equal(stepStuck(s, { gas: true, speed: 0 }), false);
});

t('de tekst zegt waar de uitweg zit, in het Nederlands', () => {
  assert.match(STUCK_TEKST, /Vastgelopen\? Zet me vrij/);
  assert.match(STUCK_TEKST, /\{ESC\}/);
  assert.doesNotMatch(STUCK_TEKST, /[Ee]scape menu/);
});

t('de speler gebruikt de regel in het voertuig-blok', () => {
  const p = read('player.js');
  assert.match(p, /import \{ maakStuckStand, stepStuck, STUCK_TEKST \} from '\.\/vehiclehint\.js'/);
  assert.match(p, /stepStuck\(this\.stuck, \{ gas: throttle !== 0, speed: v\.speed, dt \}\)/);
  assert.match(p, /this\.stuck = maakStuckStand\(\)/);
  assert.match(p, /key: 'voertuig-vast'/);
});

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
