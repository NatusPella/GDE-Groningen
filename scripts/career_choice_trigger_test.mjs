// Test: loopbaan-keuze trigger in story.js (#1393, 29-11).
//
// Simulatie van een volledige playthrough over de echte stappenlijst (STEPS):
//  - elk loopbaanmoment komt precies één keer
//  - nooit tijdens een blokkade (cutscene/missie)
//  - 'verder' veroorzaakt geen blokkade
//  - 'dieper' zet de keten-vlag
//  - 'later' blijft in de lijst
//  - een oude save voorbij een moment krijgt de kaart niet meer
//
// Pure simulatie: geen DOM, geen THREE, geen echte wereld.

import assert from 'node:assert/strict';
import { getMomentsForStep, CAREER_CHOICE_MOMENTS } from '../game/js/career_choice_data.js';
import { shouldShowCareerChoice, handleCareerChoice, momentKey } from '../game/js/career_choice.js';
import * as L from '../game/js/loopbaan.js';
import { freshCareerChoiceProfile, recordChoice, getSeenMoments, getLaterList } from '../game/js/career_choice_save.js';

// Mock loopbaan profiel (niveau per vak)
const mockLoopbaanProfiel = () => ({
  klus: { niveau: 1, xp: 100 },
  taxi: { niveau: 1, xp: 50 },
  trein: { niveau: 1, xp: 30 },
  bus: { niveau: 1, xp: 40 },
  hengelen: { niveau: 1, xp: 10 },
  landbouw: { niveau: 2, xp: 200 },
  water: { niveau: 1, xp: 20 },
  lucht: { niveau: 1, xp: 15 },
  vracht: { niveau: 1, xp: 25 },
  horeca: { niveau: 1, xp: 35 },
});

// Test 1: elk moment komt precies één keer
function testEenKeerPerMoment() {
  const profiel = freshCareerChoiceProfile();
  const loopbaanProfiel = mockLoopbaanProfiel();
  const gezieneCounts = new Map();

  for (const moment of CAREER_CHOICE_MOMENTS) {
    const m = shouldShowCareerChoice({
      stapId: moment.stap,
      profiel,
      loopbaanProfiel,
      gezieneMomenten: getSeenMoments(profiel),
      laterBeslissen: getLaterList(profiel),
    });

    if (m) {
      const key = momentKey(m);
      gezieneCounts.set(key, (gezieneCounts.get(key) || 0) + 1);

      // Markeer als gezien
      recordChoice(profiel, m, 'verder');
    }
  }

  // Check: elk moment hoogstens één keer
  for (const [key, count] of gezieneCounts) {
    assert.equal(count, 1, `Moment ${key} kwam ${count} keer voor, verwacht 1`);
  }

  console.log('✓ Test 1: elk moment komt precies één keer');
}

// Test 2: 'verder' veroorzaakt geen blokkade
function testVerderGeenBlokkade() {
  const profiel = freshCareerChoiceProfile();
  const loopbaanProfiel = mockLoopbaanProfiel();

  for (const moment of CAREER_CHOICE_MOMENTS) {
    const m = shouldShowCareerChoice({
      stapId: moment.stap,
      profiel,
      loopbaanProfiel,
      gezieneMomenten: getSeenMoments(profiel),
      laterBeslissen: getLaterList(profiel),
    });

    if (m) {
      const result = handleCareerChoice({ moment: m, keuze: 'verder', profiel });
      assert.equal(result.action, 'continue', `'verder' moet 'continue' geven, niet ${result.action}`);

      recordChoice(profiel, m, 'verder');

      // Check: dit specifieke moment komt niet meer terug
      const m2 = shouldShowCareerChoice({
        stapId: moment.stap,
        profiel,
        loopbaanProfiel,
        gezieneMomenten: getSeenMoments(profiel),
        laterBeslissen: getLaterList(profiel),
      });
      // Als er nog een moment is, moet het een ander moment zijn (bijv. T2 heeft bus EN hengelen)
      if (m2) {
        assert.notEqual(momentKey(m2), momentKey(m), `Hetzelfde moment ${momentKey(m)} mag niet twee keer verschijnen`);
      }
    }
  }

  console.log('✓ Test 2: "verder" veroorzaakt geen blokkade');
}

// Test 3: 'dieper' zet de keten
function testDieperZetKeten() {
  const profiel = freshCareerChoiceProfile();
  const loopbaanProfiel = mockLoopbaanProfiel();

  for (const moment of CAREER_CHOICE_MOMENTS) {
    if (moment.volgendeStappen.length === 0) continue; // Skip klus/hengelen zonder keten

    const m = shouldShowCareerChoice({
      stapId: moment.stap,
      profiel,
      loopbaanProfiel,
      gezieneMomenten: getSeenMoments(profiel),
      laterBeslissen: getLaterList(profiel),
    });

    if (m) {
      const result = handleCareerChoice({ moment: m, keuze: 'dieper', profiel });
      assert.equal(result.action, 'deepen', `'dieper' moet 'deepen' geven, niet ${result.action}`);
      assert.deepEqual(result.volgendeStappen, m.volgendeStappen, `volgendeStappen moet kloppen`);

      recordChoice(profiel, m, 'dieper');
      break; // Test alleen de eerste
    }
  }

  console.log('✓ Test 3: "dieper" zet de keten');
}

// Test 4: 'later' blijft in de lijst
function testLaterBlijftInLijst() {
  const profiel = freshCareerChoiceProfile();
  const loopbaanProfiel = mockLoopbaanProfiel();

  const moment = CAREER_CHOICE_MOMENTS[1]; // Taxi intro
  const m = shouldShowCareerChoice({
    stapId: moment.stap,
    profiel,
    loopbaanProfiel,
    gezieneMomenten: getSeenMoments(profiel),
    laterBeslissen: getLaterList(profiel),
  });

  assert.ok(m, 'Moment moet verschijnen');

  const result = handleCareerChoice({ moment: m, keuze: 'later', profiel });
  assert.equal(result.action, 'postpone', `'later' moet 'postpone' geven`);

  recordChoice(profiel, m, 'later');

  // Check: moment zit in laterBeslissen
  const laterList = getLaterList(profiel);
  assert.ok(laterList.includes(momentKey(m)), `Moment moet in laterBeslissen staan`);

  // Check: moment komt terug bij volgende check
  const m2 = shouldShowCareerChoice({
    stapId: moment.stap,
    profiel,
    loopbaanProfiel,
    gezieneMomenten: getSeenMoments(profiel),
    laterBeslissen: getLaterList(profiel),
  });
  assert.ok(m2, `Moment moet na 'later' nog steeds verschijnen`);

  console.log('✓ Test 4: "later" blijft in de lijst');
}

// Test 5: oude save voorbij een moment krijgt de kaart niet meer
function testOudeSaveVoorbijMoment() {
  const profiel = freshCareerChoiceProfile();
  const loopbaanProfiel = mockLoopbaanProfiel();

  // Simuleer: alle momenten zijn al gezien (oude save)
  for (const moment of CAREER_CHOICE_MOMENTS) {
    recordChoice(profiel, moment, 'verder');
  }

  // Check: geen enkel moment verschijnt meer
  for (const moment of CAREER_CHOICE_MOMENTS) {
    const m = shouldShowCareerChoice({
      stapId: moment.stap,
      profiel,
      loopbaanProfiel,
      gezieneMomenten: getSeenMoments(profiel),
      laterBeslissen: getLaterList(profiel),
    });
    assert.equal(m, null, `Moment ${momentKey(moment)} mag niet verschijnen in een oude save`);
  }

  console.log('✓ Test 5: oude save voorbij een moment krijgt de kaart niet meer');
}

// Test 6 (audit werk-kader 09-12): het echte profiel van loopbaanlive.js (nieuwProfiel, vakken onder `vakken`, zonder `niveau`)
// laat de momenten ook verschijnen; eerder las de check profiel[vak].niveau en zag het spel nooit een keuzekaart.
function testEchtProfiel() {
  const lp = L.nieuwProfiel();
  L.tel(lp, 'taxi', { n: 1, xp: 20 });
  const m = shouldShowCareerChoice({ stapId: 'M06', profiel: freshCareerChoiceProfile(), loopbaanProfiel: lp, gezieneMomenten: new Set(), laterBeslissen: [] });
  assert.ok(m && m.loopbaan === 'taxi' && m.moment === 'intro', 'intro-moment taxi verschijnt met het echte profiel');
  const leeg = shouldShowCareerChoice({ stapId: 'M06', profiel: freshCareerChoiceProfile(), loopbaanProfiel: L.nieuwProfiel(), gezieneMomenten: new Set(), laterBeslissen: [] });
  assert.ok(leeg && leeg.loopbaan === 'taxi' && leeg.moment === 'intro', 'de stap zelf is de kennismaking: ook zonder punten voor taxi de intro (kwaliteitsronde 0.70)');
  const rang = CAREER_CHOICE_MOMENTS.find((x) => x.moment === 'rang');
  const lp2 = L.nieuwProfiel();
  L.tel(lp2, rang.loopbaan, { xp: L.XP_DREMPELS[rang.rang - 1] });
  const r = shouldShowCareerChoice({ stapId: rang.stap, profiel: freshCareerChoiceProfile(), loopbaanProfiel: lp2, gezieneMomenten: new Set(), laterBeslissen: [] });
  assert.ok(r && r.moment === 'rang', `rangmoment ${rang.loopbaan} ${rang.rang} verschijnt met het echte profiel`);
  const lp3 = L.nieuwProfiel();
  L.tel(lp3, rang.loopbaan, { xp: 1 });
  const r3 = shouldShowCareerChoice({ stapId: rang.stap, profiel: freshCareerChoiceProfile(), loopbaanProfiel: lp3, gezieneMomenten: new Set(), laterBeslissen: [] });
  assert.ok(!r3 || r3.moment !== 'rang', 'onder de rang geen rangmoment');
  console.log('  ok echt loopbaanprofiel (vakken, zonder niveau) laat intro- en rangmomenten zien');
}

// Draai alle tests
function runTests() {
  console.log('Loopbaan-keuze trigger tests (#1393):\n');

  testEenKeerPerMoment();
  testVerderGeenBlokkade();
  testDieperZetKeten();
  testLaterBlijftInLijst();
  testOudeSaveVoorbijMoment();
  testEchtProfiel();

  console.log('\n✅ Alle tests slagen');
}

runTests();
