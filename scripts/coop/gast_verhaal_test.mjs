// Samen spelen, geen host-only in het verhaal (#1559, besluit eigenaar 13-12): een gast heeft dezelfde verhaalregels als de host.
// Pure regels, geen Electron; de gast is `client: true`.
//   node scripts/coop/gast_verhaal_test.mjs
import assert from 'node:assert/strict';
import { openingGastVrij, GAST_OPENING_WACHT_S, openingBlockers, openingIsNext } from '../../game/js/openingstart.js';
import { STEP_MULTIPLAYER, stepMultiplayerRule } from '../../game/js/storymultiplayer.js';
import { bridgeBlockers } from '../../game/js/storybridge.js';
import { homeGrowth } from '../../game/js/homegrowth.js';
import { STEPS } from '../../game/js/storyarc.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };

t('een gast blijft niet op de opening hangen: na de wachttijd is de stap gedaan', () => {
  assert.equal(openingGastVrij({ client: true, wachtS: GAST_OPENING_WACHT_S + 1 }), true);
  assert.equal(openingGastVrij({ client: true, wachtS: 1 }), false);
  assert.equal(openingGastVrij({ client: true, wachtS: NaN }), false);
});
t('de host wordt niet vrijgegeven: zijn opening wacht op zijn eigen voorwaarden', () => {
  assert.equal(openingGastVrij({ client: false, wachtS: 9999 }), false);
});
t('de gast krijgt de opening van de wereld niet (blokkade blijft), dus de vrijgave is nodig', () => {
  assert.ok(openingBlockers({ started: true, client: true, dataReady: true, sinceCinematicS: 99 }).some((x) => /meespeler/.test(x)));
  assert.equal(openingIsNext({ stepIsOpening: true, client: true, dataReady: true }), false);
});
t('bruggen blokkeren host en gast gelijk (geen hostrecht)', () => {
  const basis = { started: true, session: true };
  assert.deepEqual(bridgeBlockers({ ...basis, client: false }).filter((x) => x !== 'meespeler'), bridgeBlockers({ ...basis, client: true }).filter((x) => x !== 'meespeler'));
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
