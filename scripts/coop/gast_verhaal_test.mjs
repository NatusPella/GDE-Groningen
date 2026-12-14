// Samen spelen, geen host-only in het verhaal (#1559, besluit eigenaar 13-12): een gast heeft dezelfde verhaalregels als de host.
// Pure regels, geen Electron; de gast is `client: true`.
//   node scripts/coop/gast_verhaal_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openingRaaktWereld, openingBlockers, openingIsNext } from '../../game/js/openingstart.js';
import { STEP_MULTIPLAYER, stepMultiplayerRule } from '../../game/js/storymultiplayer.js';
import { bridgeBlockers } from '../../game/js/storybridge.js';
import { homeGrowth } from '../../game/js/homegrowth.js';
import { STEPS } from '../../game/js/storyarc.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };

t('een gast speelt de opening lokaal: geen meespeler-blokkade en geen noodoplossing van 20 s', () => {
  const rustig = { started: true, client: true, dataReady: true, sinceCinematicS: 99 };
  assert.deepEqual(openingBlockers(rustig), []);
  assert.deepEqual(openingBlockers({ ...rustig, gate: true }).length, 1, 'de wachtkamer houdt hem wel tegen');
  assert.equal(openingBlockers({ ...rustig, cinematicActive: true, startActive: true }).length, 1, 'de vlucht-in van zijn spelstart gaat voor');
  assert.deepEqual(openingBlockers({ ...rustig, client: false, cinematicActive: true, startActive: true }), [], 'de host neemt de vlucht-in over, zoals voorheen');
  assert.equal(openingIsNext({ stepIsOpening: true, client: true, dataReady: true }), false);
});
t('een gast laat de klok en de plek van de gezamenlijke wereld ongemoeid', () => {
  assert.equal(openingRaaktWereld({ client: true }), false);
  assert.equal(openingRaaktWereld({ client: false }), true);
});
t('story.js kent de noodoplossing niet meer en gebruikt de regel voor klok en plek', () => {
  const story = fs.readFileSync(new URL('../../game/js/story.js', import.meta.url), 'utf8');
  assert.ok(!/openingGastVrij/.test(story));
  assert.ok(story.includes('raaktWereld && thuis') && story.includes('!raaktWereld || typeof world.clock'));
});
t('bruggen spelen voor host en gast gelijk, ook in een sessie (geen blokkade meer)', () => {
  const basis = { started: true, dataReady: true, sinceCinematicS: 99, sinceDeathS: 99 };
  assert.deepEqual(bridgeBlockers({ ...basis, session: true, client: false }), []);
  assert.deepEqual(bridgeBlockers({ ...basis, session: true, client: true }), []);
});
t('de stap shop telt het winkelbezoek van de speler zelf, niet van wie het spel opende', () => {
  const r = STEP_MULTIPLAYER.shop;
  assert.ok(!/telt het winkelbezoek van wie het spel opende|telt voor deze stap niet mee/.test(r.gast), r.gast);
  const winkels = fs.readFileSync(new URL('../../game/js/shops.js', import.meta.url), 'utf8');
  assert.ok(/shopVisits\[type\] = \(shopVisits\[type\] \|\| 0\) \+ 1/.test(winkels), 'het bezoek wordt per apparaat geteld, dus per speler');
});
t('elke verhaalstapsoort heeft een Samen-regel met beloning en wegval', () => {
  for (const [soort, r] of Object.entries(STEP_MULTIPLAYER)) { assert.ok(r.gast && r.beloning && r.wegval, soort); assert.equal(stepMultiplayerRule({ goal: { type: soort } }).soort, soort); }
});
t('de thuisstand hangt aan de eigen voortgang van de speler, niet aan wie het spel opende', () => {
  const eigen = { done: STEPS.slice(0, STEPS.findIndex((s) => s.id === 'M03') + 1).map((s) => s.id), completed: [] };
  assert.equal(homeGrowth(eigen).stand, 'opgeknapt');
  assert.equal(homeGrowth({ done: [], completed: [] }).stand, 'kaal');
});

console.log(`gast_verhaal_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
