// Test: loopbaan-keuzemomenten - gedrag en simulatie (#1393, 29-11).
//
// Pure simulatie: elk loopbaanmoment biedt beide keuzes, verder-keuze laat het verhaal
// ongehinderd doorlopen, dieper-keuze start de juiste keten, geen blokkade, geen herhaling.

import './node3d.mjs';
import {
  CAREER_CHOICE_MOMENTS,
  getMomentsForStep,
  getMomentsForCareer,
  getMoment,
  validateCareerMoments,
} from '../game/js/career_choice_data.js';

import {
  shouldShowCareerChoice,
  handleCareerChoice,
  momentKey,
  getLaterMoments,
  isCareerChainCompleted,
  getCareerChainDuration,
  isCalmCareerMoment,
  careerIntroNote,
  careerIntroHint,
  careerChoiceOptions,
} from '../game/js/career_choice.js';

import {
  freshCareerChoiceProfile,
  recordChoice,
  getSeenMoments,
  getLaterList,
  markChainCompleted,
} from '../game/js/career_choice_save.js';

function assert(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
}

function testValidation() {
  console.log('Test: validateCareerMoments...');

  const errors = validateCareerMoments();
  assert(errors.length === 0, `Validatie fouten: ${errors.join(', ')}`);

  console.log('  ✓ Alle momenten zijn geldig');
}

function testKoppeltabel() {
  console.log('Test: koppeltabel queries...');

  // Test getMomentsForStep
  const momentsM02 = getMomentsForStep('M02');
  assert(momentsM02.length > 0, 'M02 moet momenten hebben');
  assert(momentsM02[0].loopbaan === 'klus', 'M02 moet klus introduceren');

  // Test getMomentsForCareer
  const landbouwMoments = getMomentsForCareer('landbouw');
  assert(landbouwMoments.length > 0, 'Landbouw moet momenten hebben');

  // Test getMoment
  const taxiIntro = getMoment('taxi', 'intro');
  assert(taxiIntro !== null, 'Taxi moet een intro-moment hebben');
  assert(taxiIntro.stap === 'M06', 'Taxi intro moet bij M06 zijn');

  console.log('  ✓ Koppeltabel queries werken');
}

function testMomentKey() {
  console.log('Test: momentKey...');

  const moment1 = { stap: 'M10', loopbaan: 'landbouw', moment: 'intro' };
  const key1 = momentKey(moment1);
  assert(key1 === 'M10-landbouw-intro', 'Intro key klopt niet');

  const moment2 = { stap: 'A1', loopbaan: 'landbouw', moment: 'rang', rang: 2 };
  const key2 = momentKey(moment2);
  assert(key2 === 'A1-landbouw-rang-rang2', 'Rang key klopt niet');

  console.log('  ✓ momentKey genereert correcte sleutels');
}

function testHandleChoice() {
  console.log('Test: handleCareerChoice...');

  const moment = {
    stap: 'M10',
    loopbaan: 'landbouw',
    moment: 'intro',
    volgendeStappen: ['h5-oogst', 'h6-seizoen'],
    duurMin: 60,
    duurTyp: 180,
    duurMax: 360,
  };

  // Test 'verder' keuze
  const result1 = handleCareerChoice({ moment, keuze: 'verder' });
  assert(result1.ok === true, 'Verder keuze moet ok zijn');
  assert(result1.action === 'continue', 'Verder keuze moet continue action hebben');

  // Test 'dieper' keuze
  const result2 = handleCareerChoice({ moment, keuze: 'dieper' });
  assert(result2.ok === true, 'Dieper keuze moet ok zijn');
  assert(result2.action === 'deepen', 'Dieper keuze moet deepen action hebben');
  assert(result2.volgendeStappen.length === 2, 'Dieper keuze moet volgende stappen hebben');

  // Test 'later' keuze
  const result3 = handleCareerChoice({ moment, keuze: 'later' });
  assert(result3.ok === true, 'Later keuze moet ok zijn');
  assert(result3.action === 'postpone', 'Later keuze moet postpone action hebben');

  // Test ongeldige keuze
  const result4 = handleCareerChoice({ moment, keuze: 'invalid' });
  assert(result4.ok === false, 'Ongeldige keuze moet niet ok zijn');

  console.log('  ✓ handleCareerChoice werkt voor alle keuzes');
}

function testSaveLoad() {
  console.log('Test: opslag (save/load)...');

  const profiel = freshCareerChoiceProfile();
  assert(profiel.v === 1, 'Versie moet 1 zijn');
  assert(Object.keys(profiel.keuzes).length === 0, 'Nieuwe profiel moet lege keuzes hebben');
  assert(profiel.laterBeslissen.length === 0, 'Nieuwe profiel moet lege laterBeslissen hebben');

  const moment = {
    stap: 'M10',
    loopbaan: 'landbouw',
    moment: 'intro',
  };

  // Test recordChoice
  recordChoice(profiel, moment, 'dieper');

  const key = momentKey(moment);
  assert(profiel.keuzes[key] !== undefined, 'Keuze moet opgeslagen zijn');
  assert(profiel.keuzes[key].keuze === 'dieper', 'Keuze moet "dieper" zijn');
  assert(profiel.keuzes[key].voltooid === false, 'Keuze moet niet voltooid zijn');

  // Test "later" keuze
  recordChoice(profiel, moment, 'later');
  assert(profiel.laterBeslissen.includes(key), 'Later keuze moet in laterBeslissen staan');

  // Test definitieve keuze na "later"
  recordChoice(profiel, moment, 'verder');
  assert(!profiel.laterBeslissen.includes(key), 'Definitieve keuze moet uit laterBeslissen gehaald zijn');

  // Test markChainCompleted
  markChainCompleted(profiel, moment);
  assert(profiel.keuzes[key].voltooid === true, 'Keten moet voltooid zijn');

  console.log('  ✓ Opslag werkt correct');
}

function testSimulatie() {
  console.log('Test: simulatie verhaal met keuzemomenten...');

  const profiel = freshCareerChoiceProfile();
  const mockLoopbaanProfiel = {
    landbouw: { niveau: 1, xp: 50 },
    taxi: { niveau: 2, xp: 150 },
    bus: { niveau: 1, xp: 60 },
  };

  // Simuleer M10 (landbouw intro)
  const moment1 = shouldShowCareerChoice({
    stapId: 'M10',
    profiel,
    loopbaanProfiel: mockLoopbaanProfiel,
    gezieneMomenten: getSeenMoments(profiel),
    laterBeslissen: getLaterList(profiel),
  });

  assert(moment1 !== null, 'M10 moet een keuzemoment hebben');
  assert(moment1.loopbaan === 'landbouw', 'M10 moment moet landbouw zijn');
  assert(moment1.moment === 'intro', 'M10 moment moet intro zijn');

  // Kies 'verder'
  const result1 = handleCareerChoice({ moment: moment1, keuze: 'verder' });
  recordChoice(profiel, moment1, 'verder');

  // Zelfde moment moet niet opnieuw verschijnen
  const moment1b = shouldShowCareerChoice({
    stapId: 'M10',
    profiel,
    loopbaanProfiel: mockLoopbaanProfiel,
    gezieneMomenten: getSeenMoments(profiel),
    laterBeslissen: getLaterList(profiel),
  });

  assert(moment1b === null, 'M10 moment mag niet opnieuw verschijnen na keuze');

  // Simuleer A1 (landbouw rang 2)
  const moment2 = shouldShowCareerChoice({
    stapId: 'A1',
    profiel,
    loopbaanProfiel: mockLoopbaanProfiel,
    gezieneMomenten: getSeenMoments(profiel),
    laterBeslissen: getLaterList(profiel),
  });

  // Moet null zijn omdat niveau 1 is, niet 2
  assert(moment2 === null, 'A1 rang-moment moet null zijn als niveau < 2');

  // Update niveau naar 2
  mockLoopbaanProfiel.landbouw.niveau = 2;

  const moment2b = shouldShowCareerChoice({
    stapId: 'A1',
    profiel,
    loopbaanProfiel: mockLoopbaanProfiel,
    gezieneMomenten: getSeenMoments(profiel),
    laterBeslissen: getLaterList(profiel),
  });

  assert(moment2b !== null, 'A1 rang-moment moet verschijnen als niveau >= 2');
  assert(moment2b.rang === 2, 'A1 rang-moment moet rang 2 zijn');

  console.log('  ✓ Simulatie verhaal werkt correct');
}

function testLaterBeslissen() {
  console.log('Test: later beslissen...');

  const profiel = freshCareerChoiceProfile();

  // Gebruik echte momenten uit de koppeltabel
  const landbouwIntro = getMoment('landbouw', 'intro');
  const waterIntro = getMoment('water', 'intro');

  if (!landbouwIntro || !waterIntro) {
    console.log('  ⚠ Overgeslagen (geen landbouw of water intro in koppeltabel)');
    return;
  }

  // Kies 'later' voor beide momenten
  recordChoice(profiel, landbouwIntro, 'later');
  recordChoice(profiel, waterIntro, 'later');

  const laterList = getLaterMoments({
    laterBeslissen: getLaterList(profiel),
  });

  assert(laterList.length === 2, `Later lijst moet 2 momenten hebben, is ${laterList.length}`);

  // Kies definitief voor moment1
  recordChoice(profiel, landbouwIntro, 'verder');

  const laterList2 = getLaterMoments({
    laterBeslissen: getLaterList(profiel),
  });

  assert(laterList2.length === 1, `Later lijst moet 1 moment hebben na definitieve keuze, is ${laterList2.length}`);

  if (laterList2.length > 0) {
    assert(laterList2[0].loopbaan === 'water', 'Overgebleven moment moet water zijn');
  }

  console.log('  ✓ Later beslissen werkt correct');
}

function testDurations() {
  console.log('Test: speelduur berekeningen...');

  const moment = {
    duurMin: 60,
    duurTyp: 180,
    duurMax: 360,
  };

  assert(getCareerChainDuration(moment, 'min') === 60, 'Min duur moet 60 zijn');
  assert(getCareerChainDuration(moment, 'typ') === 180, 'Typ duur moet 180 zijn');
  assert(getCareerChainDuration(moment, 'max') === 360, 'Max duur moet 360 zijn');

  console.log('  ✓ Speelduur berekeningen kloppen');
}

// #1531: een kennismaking is een rustige melding, een echte beslissing houdt de keuzekaart
function testRustigeIntro() {
  console.log('test: rustige kennismaking (#1531)');
  const intro = CAREER_CHOICE_MOMENTS.filter((m) => m.moment === 'intro');
  const rest = CAREER_CHOICE_MOMENTS.filter((m) => m.moment !== 'intro');
  assert(intro.length > 0, 'er zijn kennismakingsmomenten');
  for (const m of intro) {
    assert(isCalmCareerMoment(m), `intro ${m.loopbaan} is rustig`);
    const note = careerIntroNote(m);
    assert(note && note.tekst.length > 20, `intro ${m.loopbaan} heeft een melding`);
    const zinnen = note.tekst.split(/(?<=\.)\s+/);
    assert(zinnen.every((z) => z.split(/\s+/).length <= 18), `intro ${m.loopbaan}: korte zinnen`);
    assert(/Overzicht/.test(note.tekst) && /verhaal wacht/.test(note.tekst), 'de melding zegt waar het staat en dat het verhaal wacht');
  }
  for (const m of rest) assert(!isCalmCareerMoment(m), `${m.moment} houdt de keuzekaart`);
  assert(careerIntroNote(null) === null, "geen moment, geen melding");
  console.log('  ok');
}

// #1531 (besluit 13-12): elke kennismaking begint met een natuurlijke hint van een bekende, met plek en eerste klus; de kaart heeft twee keuzes
async function testHintEnKaart() {
  console.log('test: hint in de wereld en twee keuzes (#1531)');
  for (const m of CAREER_CHOICE_MOMENTS.filter((x) => x.moment === 'intro')) {
    for (const char of ['tammo', 'anita']) {
      const h = careerIntroHint(m, char);
      assert(h && h.vak === m.loopbaan, `hint voor ${m.loopbaan}`);
      assert(h.wie === (char === 'tammo' ? 'Anita' : 'Tammo'), 'de hint komt van de partner');
      assert(/Eerste bijbaan:/.test(h.tekst) && /Begin|Overzicht/.test(h.tekst), `hint ${m.loopbaan} noemt plek en klus`);
      assert(h.tekst.split(/(?<=\.)\s+/).every((z) => z.split(/\s+/).length <= 40), `hint ${m.loopbaan}: geen muur van tekst`);
    }
  }
  // de markering in de wereld: een vak met een startbaan heeft die baan echt (sidejobs.js) en de hint wijst naar de kaart
  const { SIDE_JOBS } = await import('../game/js/sidejobs.js');
  const { vakVanBaan } = await import('../game/js/loopbaan.js');
  for (const m of CAREER_CHOICE_MOMENTS.filter((x) => x.moment === 'intro')) {
    const h = careerIntroHint(m, 'tammo');
    if (!h.baan) continue;
    assert(SIDE_JOBS.some((j) => j.id === h.baan) && vakVanBaan(h.baan) === m.loopbaan, `${m.loopbaan}: de startbaan ${h.baan} bestaat en hoort bij het vak`);
    assert(/op je kaart/.test(h.tekst), `${m.loopbaan}: de hint wijst naar de kaart`);
  }
  assert(careerIntroHint(null) === null, 'geen moment, geen hint');
  for (const m of CAREER_CHOICE_MOMENTS) {
    const opties = careerChoiceOptions(m, 'Uitleg.');
    assert(opties.length === 2, 'twee keuzes, geen drie');
    assert(opties[0].keuze === 'dieper' && opties[0].primair && opties[0].hotkey === '1', 'hoofdkeuze: nu beginnen op toets 1');
    assert(opties[1].keuze === 'later' && !opties[1].primair && opties[1].hotkey === '2', 'tweede keuze: straks op toets 2');
    assert(handleCareerChoice({ moment: m, keuze: 'later' }).ok && handleCareerChoice({ moment: m, keuze: 'dieper' }).ok, 'beide keuzes werken');
  }
  console.log('  ok');
}

// Draai alle tests
console.log('=== Test: loopbaan-keuzemomenten ===\n');
testRustigeIntro();
await testHintEnKaart();

testValidation();
testKoppeltabel();
testMomentKey();
testHandleChoice();
testSaveLoad();
testSimulatie();
testLaterBeslissen();
testDurations();

console.log('\n✅ Alle tests geslaagd');
