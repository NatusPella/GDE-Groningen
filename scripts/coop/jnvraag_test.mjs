// Audit 13-12, bevinding 5: één J/N-druk beantwoordt hoogstens één vraag, de oudste eerst. node scripts/coop/jnvraag_test.mjs
import assert from 'node:assert/strict';
import { jnAntwoord, jnKlaar, zetInloop, VERS_MS, INLOOP_MS } from '../../game/js/jnvraag.js';
zetInloop(0); // de eerste delen testen de rij, zonder inlooptijd; het laatste deel (B058) de inlooptijd zelf

const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.has(k), consume: (k) => s.delete(k), druk(k) { s.add(k); } }; };
const w = { input: toets() };
let t = 1000;
// twee vragen open: stemming (eerst) en handel (later). Elke frame vragen ze allebei de druk aan.
assert.equal(jnAntwoord(w, 'stem', t), null); t += 16;
assert.equal(jnAntwoord(w, 'handel', t), null); t += 16;
w.input.druk('j');
// de handel wordt in dit frame EERST gepolld (volgorde van de modules is willekeurig): de stemming heeft toch voorrang
assert.equal(jnAntwoord(w, 'handel', t), null, 'de jongste vraag krijgt de druk niet');
assert.equal(jnAntwoord(w, 'stem', t), 'j', 'de oudste vraag krijgt hem');
assert.equal(w.input.wasPressed('j'), false, 'de druk is verbruikt');
t += 16;
assert.equal(jnAntwoord(w, 'handel', t), null, 'zonder nieuwe druk geen antwoord op de handel');
w.input.druk('n');
assert.equal(jnAntwoord(w, 'handel', t), 'n', 'de volgende druk is voor de volgende vraag (de stemming is beantwoord en weg)');
// een vraag die verlopen of gesloten is valt uit de rij
const w2 = { input: toets() }; t = 5000;
jnAntwoord(w2, 'oud', t); jnAntwoord(w2, 'nieuw', t + 10);
t += VERS_MS + 100; // 'oud' wordt niet meer aangevraagd
w2.input.druk('j');
assert.equal(jnAntwoord(w2, 'nieuw', t), 'j', 'een gesloten vraag houdt de rij niet op');
// jnKlaar: afmelden
const w3 = { input: toets() }; jnAntwoord(w3, 'a', 1); jnAntwoord(w3, 'b', 2); jnKlaar(w3, 'a'); w3.input.druk('n');
assert.equal(jnAntwoord(w3, 'b', 3), 'n');
// zonder invoer: niets
assert.equal(jnAntwoord({}, 'x', 1), null);
console.log('jnvraag_test: ok');
// B058: een vraag die plots verschijnt telt een druk pas INLOOP_MS later; de druk blijft staan en telt daarna gewoon
{ const x = { input: toets() }; let n = 10000;
  assert.equal(jnAntwoord(x, 'stoppen', n, 5, INLOOP_MS), null); x.input.druk('j'); n += 100;
  assert.equal(jnAntwoord(x, 'stoppen', n, 5, INLOOP_MS), null, 'binnen de inlooptijd telt J niet (net koppeling gehouden)');
  assert.equal(x.input.wasPressed('j'), true, 'en de druk is niet verbruikt');
  n += INLOOP_MS;
  assert.equal(jnAntwoord(x, 'stoppen', n, 5, INLOOP_MS), 'j', 'daarna telt dezelfde druk wel');
  assert.equal(INLOOP_MS >= 300 && INLOOP_MS <= 600, true, 'zelfde orde als VRAAG_INLOOP_MS van de controller');
  zetInloop(INLOOP_MS); { const y = { input: toets() }; jnAntwoord(y, 'v', 1); y.input.druk('n'); assert.equal(jnAntwoord(y, 'v', 2), null, 'zonder expliciete waarde geldt de standaard'); zetInloop(0); } }
// voorrang: de overname van het spel gaat voor een oudere stemming
{ const x = { input: toets() }; jnAntwoord(x, 'stem', 1); jnAntwoord(x, 'wissel', 2, 1); x.input.druk('j');
  assert.equal(jnAntwoord(x, 'stem', 3), null); assert.equal(jnAntwoord(x, 'wissel', 3, 1), 'j'); console.log('jnvraag_test: voorrang ok'); }
