// Loopbaanketens (#1393, 29-11): elke u40-stap heeft een rol, de hoofdlijn loopt ongehinderd door zonder 'dieper', een gekozen keten komt in zijn volgorde
// aan de beurt, wat al gespeeld is blijft gedaan, en de uren (hoofdlijn minstens 20, alles samen minstens 40).
//   node scripts/career_chains_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { STEPS, nextStoryStep, stepDone, setChainMode, chainHeld } from '../game/js/storyarc.js';
import { CHAIN_STEPS, CHAIN_IDS, isChainStep, chainSteps, chainLoopbaanOf, chainOfVak, TEMPO_OPTIONAL, chainFlagOnly } from '../game/js/career_chains_data.js';
import { chainOn, startChain, stopChain, chainProgress } from '../game/js/career_chains.js';
import { freshCareerChoiceProfile } from '../game/js/career_choice_save.js';
import { summarizeTracks } from './lib/playtime_model.mjs';
import { loadLive } from './lib/playtime_live.mjs';
import { CAREER_CHOICE_MOMENTS, CHAIN_DURATION } from '../game/js/career_choice_data.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); } };
const PREFIX = /^h(3x|4y|5y|6x|7x|8x|9y|10x|11y|12y|13y|14y|15y|16y)-|^dlx-/; // dlx-: de Lucht-keten (29-11); de d10x-, d11x- en d16x-stappen zijn hoofdlijn zonder ketenrij
// V1b (kwaliteitsronde 0.70): de klusjes van het eerste uur en het middenstuk staan als keten 'klusjes' naast de u40-stappen
const u40 = STEPS.filter((s) => PREFIX.test(s.id) || TEMPO_OPTIONAL.includes(s.id)).map((s) => s.id);

// loopt het verhaal vanaf een nieuw spel: elke stap die aan de beurt komt wordt gespeeld; geeft de bezochte stappen
function walk(active, startDone = []) {
  const done = new Set(startDone), seen = [];
  setChainMode({ active: (lb) => active.has(lb) });
  try {
    for (let g = 0; g < STEPS.length + 5; g++) {
      const nx = nextStoryStep((id) => done.has(id), () => false, () => true);
      if (!nx || nx.finale || nx.end) { seen.push(nx && nx.finale ? 'FINALE' : 'EINDE'); break; }
      seen.push(nx.id); done.add(nx.id);
    }
  } finally { setChainMode(null); }
  return seen;
}

t('elke u40-stap heeft een rol, een loopbaan en een reden, en elke rij hoort bij een stap', () => {
  assert.deepEqual(u40.filter((id) => !CHAIN_STEPS[id]), []);
  assert.deepEqual(Object.keys(CHAIN_STEPS).filter((id) => !u40.includes(id)), []);
  for (const e of Object.values(CHAIN_STEPS)) {
    assert.ok(['hoofdlijn', 'keten'].includes(e.rol), e.id);
    assert.ok(CHAIN_IDS.includes(e.loopbaan), e.id);
    assert.ok(e.reden && e.reden.length > 5, e.id + ' mist een reden');
    assert.ok(e.rang === null || (e.rang >= 1 && e.rang <= 6), e.id + ' rang');
  }
});

t('de volgorde in een keten volgt de volgorde van de stappen', () => {
  for (const lb of CHAIN_IDS) {
    const idx = chainSteps(lb, { alles: true }).map((id) => STEPS.findIndex((s) => s.id === id));
    assert.deepEqual(idx, [...idx].sort((a, b) => a - b), `${lb}: volgorde klopt niet met STEPS`);
  }
});

t('zonder keuze: de hoofdlijn slaat elke ketenstap over en loopt door tot de finale', () => {
  const seen = walk(new Set());
  assert.equal(seen[seen.length - 1], 'FINALE');
  assert.deepEqual(seen.filter((id) => isChainStep(id)), []);
  assert.deepEqual(STEPS.map((s) => s.id).filter((id) => !isChainStep(id) && !seen.includes(id)), [], 'een hoofdlijnstap wordt niet bezocht');
});

t('met alle ketens aan bezoekt het verhaal elke stap precies een keer (het oude gedrag)', () => {
  const seen = walk(new Set(CHAIN_IDS));
  assert.equal(seen[seen.length - 1], 'FINALE');
  assert.deepEqual(seen.slice(0, -1), STEPS.map((s) => s.id));
});

t('een keten die later aangaat komt in zijn volgorde aan de beurt, ook als de hoofdlijn er al voorbij is', () => {
  // de hoofdlijn is klaar; nu kiest de speler 'dieper' voor water
  const hoofd = walk(new Set()).slice(0, -1);
  setChainMode({ active: (lb) => lb === 'water' });
  try {
    const done = new Set(hoofd);
    const volgorde = [];
    for (let g = 0; g < 30; g++) {
      const nx = nextStoryStep((id) => done.has(id), () => true, () => true);
      if (!nx || nx.finale || nx.end || !isChainStep(nx.id)) break;
      volgorde.push(nx.id); done.add(nx.id);
    }
    assert.deepEqual(volgorde, chainSteps('water'));
  } finally { setChainMode(null); }
});

t('een stap die al gespeeld is blijft gedaan, en een gepasseerde missie maakt een ketenstap niet moot', () => {
  const k = STEPS.findIndex((s) => s.id === 'h7x-lijn');
  const gespeeld = (id) => id === 'h7x-lijn';
  const laterMissie = STEPS.slice(k + 1).find((s) => s.kind === 'mission');
  assert.ok(laterMissie);
  const passed = () => true;
  setChainMode({ active: () => false });
  try {
    assert.equal(stepDone(k, gespeeld, passed), true, 'gespeeld blijft gedaan');
    const k2 = STEPS.findIndex((s) => s.id === 'h7x-nachttaxi');
    assert.equal(stepDone(k2, () => false, passed), false, 'niet gespeeld, wel een latere missie: blijft open voor de keten');
    assert.ok(chainHeld(STEPS[k2]) && !chainHeld(STEPS[STEPS.findIndex((s) => s.id === 'h7x-spoor')]));
  } finally { setChainMode(null); }
  // zonder modus (tests, oude tools) is het gedrag zoals voorheen
  assert.equal(chainHeld(STEPS[k]), false);
});

t('de vlag per speler: aan, uit, tolerant bij een oud profiel', () => {
  const p = freshCareerChoiceProfile();
  assert.equal(chainOn(p, 'boer'), false);
  startChain(p, 'boer', 5);
  assert.equal(chainOn(p, 'boer'), true); assert.equal(p.ketens.boer.sinds, 5);
  startChain(p, 'bestaatniet'); assert.equal(chainOn(p, 'bestaatniet'), false);
  stopChain(p, 'boer'); assert.equal(chainOn(p, 'boer'), false);
  const oud = { v: 1, keuzes: {}, laterBeslissen: [] };           // een profiel van voor de ketens
  assert.equal(chainOn(oud, 'water'), false);
  startChain(oud, 'water'); assert.equal(chainOn(oud, 'water'), true);
  assert.equal(chainOn(null, 'water'), false);
  const prog = chainProgress('water', (id) => id === chainSteps('water')[0]);
  assert.equal(prog.klaar, 1); assert.equal(prog.volgende, chainSteps('water')[1]);
});

t('vakken horen bij een ketenloopbaan', () => {
  assert.equal(chainOfVak('landbouw'), 'boer'); assert.equal(chainOfVak('taxi'), 'vervoer'); assert.equal(chainOfVak('water'), 'water');
  assert.equal(chainOfVak('horeca'), 'horeca'); assert.equal(chainOfVak('voetbal'), 'voetbal'); assert.equal(chainOfVak('padel'), 'bezig'); assert.equal(chainOfVak('onbekend'), 'overig');
  assert.equal(chainLoopbaanOf('h7x-lijn'), 'vervoer');
});

t('de uren: hoofdlijn minstens 20 uur typisch, alles samen minstens 40 uur typisch', () => {
  const { table } = loadLive();
  const s = summarizeTracks(table, CHAIN_STEPS);
  assert.ok(s.hoofdlijn.typ >= 20, `hoofdlijn ${s.hoofdlijn.typ} uur`);
  assert.ok(s.totaal.typ >= 40, `alles samen ${s.totaal.typ} uur`);
  assert.ok(Math.abs((s.hoofdlijn.typ + s.verdieping.typ) - s.totaal.typ) <= 0.101, 'hoofdlijn plus verdieping is het totaal (elk apart afgerond: 0,1 uur marge)');
  const som = Object.values(s.perLoopbaan).reduce((x, v) => x + v.typ, 0);
  assert.ok(Math.abs(som - s.verdieping.typ) < 0.5, 'de loopbanen tellen op tot de verdieping');
});

// kwaliteitsronde 0.70 (S6): de loopbaankeuzekaart belooft alleen de echte keten, met de duur uit het model (geen VOORBEELDSET meer)
t('de keuzekaart volgt de echte ketens', () => {
  const { table, STEPS } = loadLive();
  const ids = new Set(STEPS.map((s) => s.id));
  for (const m of CAREER_CHOICE_MOMENTS) {
    assert.ok(ids.has(m.stap), `${m.loopbaan}/${m.moment}: stap ${m.stap} bestaat`);
    for (const id of m.volgendeStappen) assert.ok(ids.has(id) && isChainStep(id), `${m.loopbaan}: vervolgstap ${id} bestaat en is een ketenstap`);
    if (m.volgendeStappen.length) assert.deepEqual(m.volgendeStappen, chainSteps(chainOfVak(m.loopbaan)), `${m.loopbaan}: de kaart belooft de keten die Dieper start`);
    else assert.equal(m.duurTyp, 0, `${m.loopbaan}: geen keten, geen tijd`);
  }
  const r5 = (x) => Math.round(x / 5) * 5;
  for (const [keten, [mn, ty, mx]] of Object.entries(CHAIN_DURATION)) {
    const st = chainSteps(keten);
    const som = (k) => r5(st.reduce((a, id) => a + ((table[id] || {})[k] || 0), 0));
    assert.ok(st.length > 0, `${keten}: de keten heeft stappen`);
    assert.deepEqual([mn, ty, mx], [som('min'), som('typ'), som('max')], `${keten}: de duur op de kaart klopt met het speelduurmodel (werk CHAIN_DURATION bij)`);
  }
});

// V1b: de klusjes houden de hoofdlijn niet tegen, alleen de vlag zet ze aan, en ze dragen geen scène die later nodig is
t('klusjes (V1b): vrije keuze, alleen met de vlag, M02 komt eerder', () => {
  assert.ok(TEMPO_OPTIONAL.length >= 10, 'klusjes');
  for (const id of TEMPO_OPTIONAL) { const s = STEPS.find((x) => x.id === id); assert.ok(s && s.kind === 'activity', id); assert.ok(!s.beat && !s.unlocks && !s.homeScene && !s.contact, id + ' draagt verhaal'); }
  assert.equal(chainFlagOnly('klusjes'), true); assert.equal(chainFlagOnly('water'), false);
  const vrij = walk(new Set());
  for (const id of TEMPO_OPTIONAL) assert.ok(!vrij.includes(id), id + ' houdt de hoofdlijn tegen');
  assert.ok(vrij.indexOf('M02') < STEPS.findIndex((s) => s.id === 'M02'), 'M02 eerder in de rij');
  const alles = walk(new Set(['klusjes']));
  for (const id of TEMPO_OPTIONAL) assert.ok(alles.includes(id), id + ' met de vlag');
});

console.log(`career_chains_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
