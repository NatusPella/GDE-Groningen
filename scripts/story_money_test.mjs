// Geldcurve van het verhaal (#1391): het verhaalgeld loopt over alle hoofdstukken, geen grind-muur, het werkbewijs (M03, 150 euro) blijft haalbaar en een speler die
// alleen het verhaal speelt komt nergens vast te zitten. Gebruikt de bestaande geldsimulatie (scripts/lib/playtime_money.mjs) op de live stappen.
//   node scripts/story_money_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { STEP_PAY, stepPay } from '../game/js/story_pay.js';
import { simulateMoney, PROFILES, wishlist } from './lib/playtime_money.mjs';
import { loadLive } from './lib/playtime_live.mjs';
import { CHAPTER_ORDER } from './lib/playtime_model.mjs';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };
const { table, STEPS } = loadLive();
const { VEHICLE_STOCK } = await import('../game/js/shopdata.js');
const { PERCELEN } = await import('../game/js/percelen.js');
const wish = wishlist({ VEHICLE_STOCK, PERCELEN });
const payOf = (s) => (s.kind === 'mission' ? s.reward || 0 : stepPay(s));
const byChapter = {};
for (const s of STEPS) { const ch = table[s.id].ch; byChapter[ch] = (byChapter[ch] || 0) + payOf(s); }
const total = Object.values(byChapter).reduce((a, b) => a + b, 0);

t('elke betaalde activiteit is een live activiteit zonder missie', () => {
  const ids = new Map(STEPS.map((s) => [s.id, s]));
  for (const id of Object.keys(STEP_PAY)) { assert.ok(ids.has(id), `STEP_PAY ${id}: stap bestaat niet`); assert.equal(ids.get(id).kind, 'activity', `${id} is een missie: die betaalt zijn eigen beloning`); assert.ok(STEP_PAY[id] > 0 && STEP_PAY[id] <= 300, `${id}: bedrag`); }
});

t('elk hoofdstuk van H1 tot en met H16 betaalt iets, en geen hoofdstuk meer dan 20 procent van het verhaalgeld', () => {
  for (const ch of CHAPTER_ORDER.filter((c) => c !== 'nazomer')) assert.ok((byChapter[ch] || 0) > 0, `hoofdstuk ${ch} betaalt niets`);
  for (const [ch, v] of Object.entries(byChapter)) assert.ok(v / total <= 0.2, `hoofdstuk ${ch} betaalt ${Math.round((v / total) * 100)} procent van ${total}`);
});

t('H13 tot en met H16 betalen hoogstens 50 procent van het verhaalgeld (was 59)', () => {
  const late = [13, 14, 15, 16].reduce((s, c) => s + (byChapter[c] || 0), 0);
  assert.ok(late / total <= 0.5, `${Math.round((late / total) * 100)} procent in H13 tot H16`);
});

for (const profile of PROFILES) {
  t(`geldcurve ${profile.id}: nooit onder nul, werkbewijs haalbaar, eerste auto binnen 5 uur, eerste perceel binnen 40 uur`, () => {
    const m = simulateMoney({ steps: STEPS, rows: table, profile, wish });
    assert.ok(m.laagste === null || m.laagste >= 0, `saldo voor een aankoop ${m.laagste}`);
    const auto = m.gekocht.find((b) => b.id === 'mug'); // 4 -> 5 uur (30-11): M03 (het werkbewijs van 150 euro, de simulatie spaart er nu voor) staat door de diepte-stappen van H1 en H2 (29-11) op 4,2 uur in plaats van 2 uur; de auto volgt direct na M03 (4,6 uur)
    assert.ok(auto && auto.uur <= 5, `eerste auto na ${auto && auto.uur} uur`);
    const perceel = m.gekocht.find((b) => b.id === 'perceel1'); assert.ok(perceel && perceel.uur <= 40, `eerste perceel na ${perceel && perceel.uur} uur`);
    assert.ok(m.timeline.every((x) => x.geld >= 0), 'het saldo gaat nergens onder nul');
  });
}

t('het werkbewijs (150 euro) is haalbaar met alleen minimale beloningen', () => {
  const m = simulateMoney({ steps: STEPS, rows: table, profile: PROFILES[0], wish, rewardKey: 'minReward' });
  assert.ok(m.laagste === null || m.laagste >= 0, `laagste saldo ${m.laagste}`);
  const cost = STEPS.filter((s) => s.cost && !s.optional).reduce((a, s) => a + s.cost, 0);
  assert.ok(cost <= 400, `verplichte kosten ${cost}: geen grind-muur`);
});

t('het verhaal betaalt per uur redelijk (200 tot 2500 euro per verhaaluur) en vult de geldwinkels niet vanzelf (verhaal alleen koopt niet alles)', () => {
  const hours = Object.values(table).filter((r) => r.live && r.ch !== 'nazomer').reduce((s, r) => s + r.typ, 0) / 60;
  const perHour = total / hours;
  assert.ok(perHour >= 200 && perHour <= 2500, `${Math.round(perHour)} euro per uur`);
  const m = simulateMoney({ steps: STEPS, rows: table, profile: PROFILES[0], wish });
  assert.ok(m.nietGekocht.length >= 1, 'wie alleen het verhaal speelt heeft niet de hele verlanglijst: er blijft iets te sparen');
});

console.log(`story_money_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
