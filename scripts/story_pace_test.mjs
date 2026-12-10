// Mijlpaalritme (#1391): elke 2 tot 3 uur een herkenbare mijlpaal; geen gat van meer dan 3,5 uur, ook niet met de nieuwe stappen van alle agents
// (het model telt ze live mee, scripts/lib/playtime_live.mjs). Controleert ook dat elke beloning naar iets verwijst dat het spel kent.
//   node scripts/story_pace_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { PACE_MILESTONES, PACE_MAX_GAP_HOURS, milestoneCard } from '../game/js/story_pace.js';
import { AREAS, chapterOf, chapterLabel, CHAPTERS } from '../game/js/storysteps.js';
import { bouwMoment, MAX_WOORDEN } from '../game/js/bigmoment.js';
import { STEPS as ARC_STEPS } from '../game/js/storyarc.js';
import { milestoneGaps, targetGaps, rowsWithoutChains } from './lib/playtime_model.mjs';
import { CHAIN_STEPS } from '../game/js/career_chains_data.js';
import { loadLive } from './lib/playtime_live.mjs';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };
const { table, STEPS } = loadLive();
const { VEHICLE_STOCK } = await import('../game/js/shopdata.js');
const { PERCELEN } = await import('../game/js/percelen.js');
const { VAKKEN } = await import('../game/js/loopbaan.js');

t('de doeluren van de lijst hebben geen gat van meer dan 3,5 uur (van uur 0 tot het slot)', () => {
  const g = targetGaps(PACE_MILESTONES);
  assert.ok(g.maxGap <= PACE_MAX_GAP_HOURS, `gat van ${g.maxGap} uur: ${g.gaps.join(', ')}`);
  assert.ok(PACE_MILESTONES[PACE_MILESTONES.length - 1].uur >= 40, 'de lijst loopt door tot het 40-uurdoel');
});

t('de mijlpalen volgens het model (live stappen, typisch) hebben geen gat van meer dan 3,5 uur en staan op een bestaande stap', () => {
  const live = new Set(STEPS.map((s) => s.id));
  for (const m of PACE_MILESTONES) assert.ok(live.has(m.step), `mijlpaal ${m.id}: stap ${m.step} bestaat niet (meer) in storyarc.js`);
  const g = milestoneGaps(table, PACE_MILESTONES);
  assert.ok(g.maxGap <= PACE_MAX_GAP_HOURS, `gat van ${g.maxGap} uur tussen twee mijlpalen (uren: ${g.hours.map((h) => h.uur).join(', ')}; totaal ${g.total})`);
  const uren = g.hours.map((h) => h.uur);
  for (let i = 1; i < uren.length; i++) assert.ok(uren[i] >= uren[i - 1], `mijlpaal ${g.hours[i].id} staat vóór ${g.hours[i - 1].id} in het verhaal`);
});

t('de hoofdlijn (zonder ketenstappen) heeft geen gat van meer dan 3,5 uur tussen de mijlpalen die erbij horen, en een mijlpaal met keten ligt op een ketenstap van die loopbaan', () => {
  for (const m of PACE_MILESTONES) {
    const c = CHAIN_STEPS[m.step];
    if (m.keten) assert.ok(c && c.rol === 'keten' && c.loopbaan === m.keten, `mijlpaal ${m.id}: stap ${m.step} is geen ketenstap van ${m.keten}`);
    else assert.ok(!c || c.rol === 'hoofdlijn', `mijlpaal ${m.id}: stap ${m.step} is een ketenstap, zet keten: '${c && c.loopbaan}' erbij`);
  }
  const g = milestoneGaps(rowsWithoutChains(table, CHAIN_STEPS), PACE_MILESTONES.filter((m) => !m.keten));
  assert.ok(g.maxGap <= PACE_MAX_GAP_HOURS, `hoofdlijn: gat van ${g.maxGap} uur (${g.gaps.join(', ')})`);
  assert.ok(g.total >= 20, `de hoofdlijn is ${g.total} uur: minstens 20`);
});

t('een gat boven 3,5 uur wordt gezien (de bewaking zelf)', () => {
  const g = targetGaps([{ uur: 1 }, { uur: 5.2 }, { uur: 6 }]);
  assert.ok(g.maxGap > PACE_MAX_GAP_HOURS);
  const rows = { a: { live: true, ch: 1, typ: 60 }, b: { live: true, ch: 1, typ: 300 } };
  assert.ok(milestoneGaps(rows, [{ id: 'x', step: 'a' }]).maxGap > PACE_MAX_GAP_HOURS);
});

t('elke mijlpaal heeft een unieke id, een naam en een beloning die het spel kent', () => {
  const seen = new Set();
  for (const m of PACE_MILESTONES) {
    assert.ok(!seen.has(m.id), 'dubbele id ' + m.id); seen.add(m.id);
    assert.ok(m.naam && m.naam.length > 3 && m.beloning && m.beloning.tekst, `mijlpaal ${m.id} mist naam of beloning`);
    const b = m.beloning;
    if (b.soort === 'voertuig') assert.ok(VEHICLE_STOCK[b.id] && VEHICLE_STOCK[b.id].price, `${m.id}: voertuig ${b.id} bestaat niet of heeft geen prijs`);
    else if (b.soort === 'perceel') assert.ok(PERCELEN.some((p) => p.id === b.id), `${m.id}: perceel ${b.id} bestaat niet`);
    else if (b.soort === 'rang') { assert.ok(VAKKEN.some((v) => v.id === b.id), `${m.id}: vak ${b.id} bestaat niet`); assert.ok(b.rang >= 1 && b.rang <= 6, `${m.id}: rang`); }
    else if (b.soort === 'kaart') assert.ok(AREAS.includes(b.id), `${m.id}: gebied ${b.id} bestaat niet`);
    else if (b.soort === 'vergunning') { const k = /^standplaats-(\d+)$/.exec(b.id); assert.ok(k && +k[1] >= 1 && +k[1] <= 16, `${m.id}: standplaats 1 tot 16`); }
    else assert.fail(`${m.id}: onbekende soort ${b.soort}`);
  }
  assert.ok(new Set(PACE_MILESTONES.map((m) => m.beloning.soort)).size === 5, 'alle vijf soorten beloning komen voor (rang, kaart, voertuig, perceel, vergunning)');
});

// V4c (kwaliteitsronde 0.70): een hoofdstukkaart per mijlpaal, met het hoofdstuk in plaats van een akte-nummer, en zonder beloofde beloning
t('hoofdstukkaart per mijlpaal: naam, hoofdstuk, past op de kaart, geen akte en geen belofte', () => {
  for (const m of PACE_MILESTONES) {
    const ch = chapterOf(m.step);
    const c = milestoneCard(m.step, ch, (CHAPTERS[ch] || {}).title);
    assert.ok(c && c.titel === m.naam && c.klein === 'Mijlpaal', m.id);
    assert.ok(ch == null || c.regelNl.startsWith(ch === 'nazomer' ? 'De nazomer' : `Hoofdstuk ${ch}: `), m.id + ': ' + c.regelNl);
    assert.ok(!/akte|deel d/i.test(c.regelNl + c.titel), m.id + ' noemt een akte');
    assert.ok(!c.regelNl.includes(m.beloning.tekst), m.id + ' belooft een beloning die het spel nog niet geeft');
    const k = bouwMoment({ soort: 'mijlpaal', klein: c.klein, titel: c.titel, regelNl: c.regelNl });
    assert.ok(k.soort === 'mijlpaal' && !k.schermvullend && k.regelNl.split(/s+/).length <= MAX_WOORDEN && !k.regelNl.endsWith('…'), m.id + ': ' + k.regelNl);
  }
  assert.equal(milestoneCard('bestaat-niet'), null);
});
// F3g (kwaliteitsronde 0.70): de mijlpaal geeft echt iets (#1391): een kleine bonus, één keer, alleen als de stap echt gehaald is, en de geldcurve telt hem
const { MILESTONE_BONUS, milestoneBonusFor } = await import('../game/js/story_pace.js');
const { STEP_PAY } = await import('../game/js/story_pay.js');
const fsB = await import('node:fs');
t('mijlpaalbonus: klein, één keer per mijlpaal, in de geldcurve', () => {
  assert.ok(MILESTONE_BONUS > 0 && MILESTONE_BONUS <= Math.max(...Object.values(STEP_PAY)), 'de bonus is niet groter dan de grootste verhaalbetaling');
  for (const m of PACE_MILESTONES) assert.equal(milestoneBonusFor(m.step), MILESTONE_BONUS, m.id);
  assert.equal(milestoneBonusFor('bestaat-niet'), 0);
  const story = fsB.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8');
  const blok = story.slice(story.indexOf("if (card && !state.flags.has('mijlpaal:' + card.id)) {"), story.indexOf('if (!quiet && step.kind === \'activity\' && step.done)'));
  assert.ok(blok.includes("state.flags.add('mijlpaal:' + card.id)") && blok.includes('scaleIncome(MILESTONE_BONUS)') && blok.includes('world.money += bonus'), 'story.js betaalt de bonus bij de kaart, met de inkomensfactor en achter de vlag');
  const beforeBlok = story.slice(story.lastIndexOf('if (!quiet && !skipped) {', story.indexOf("if (card && !state.flags.has('mijlpaal:")), story.indexOf("if (card && !state.flags.has('mijlpaal:"));
  assert.ok(beforeBlok.length > 0 && beforeBlok.length < 300, 'niet bij overslaan of een migratie (quiet)');
  const money = fsB.readFileSync(new URL('./lib/playtime_money.mjs', import.meta.url), 'utf8');
  assert.equal((money.match(/milestoneBonusFor\((s|x)\.id\)/g) || []).length, 2, 'de geldcurve telt de bonus in de stap en in de vooruitblik');
});
t('elke stap heeft een hoofdstuklabel zonder akte-nummer, en de labels lopen op in de volgorde van het verhaal', () => {
  let vorige = 0;
  for (const s of ARC_STEPS) {
    const l = chapterLabel(s.id);
    assert.ok(l && !/akte|deel d/i.test(l), s.id + ': ' + l);
    const ch = chapterOf(s.id), nr = ch === 'nazomer' ? 17 : ch;
    // bekende uitzondering: de kermisrit A2 staat in het plan (storysteps.js) in H10, het verhaal speelt hem na M16 (H13)
    if (s.id === 'A2') { assert.equal(ch, 10); continue; }
    assert.ok(nr >= vorige, `${s.id}: hoofdstuk ${ch} na ${vorige}`);
    vorige = nr;
  }
});

console.log(`story_pace_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
