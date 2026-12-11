// De wereld kent je (G44, #1499): herkenning op straat en radionieuws over wat je deed. node scripts/worldecho_test.mjs
import { ECHOES, FAME_LINES, FAME_MIN, activeEchoes, echoActive, makeRecogState, canRecognize, recogChance, pickRecognition, noteRecognized,
  newEchoNews, fillName, RECOG_GAP_S, RECOG_MAX_DIST, RECOG_PED_COOLDOWN_S } from '../game/js/worldecho.js';
import { STEPS } from '../game/js/storyarc.js';
import { VAK_IDS } from '../game/js/loopbaan.js';
import { createFlow, noteDynamicNews, planNews, newsDueNow, planBreak, DYNAMIC_KEEP_S, DYNAMIC_EARLY_S } from '../game/js/radioflow.js';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const stepIds = new Set(STEPS.map((s) => s.id));
const doneUpTo = (id) => { const k = STEPS.findIndex((s) => s.id === id); return new Set(STEPS.slice(0, k + 1).map((s) => s.id)); };

// --- data ---------------------------------------------------------------------------------------------------------------------------
const ids = new Set();
for (const e of ECHOES) {
  ok(!ids.has(e.id), 'unieke id', e.id); ids.add(e.id);
  const t = e.trigger || {};
  if (t.naStap) ok(stepIds.has(t.naStap), 'echo hangt aan een bestaande stap', e.id + ' ' + t.naStap);
  if (t.loopbaan) ok(VAK_IDS.includes(t.loopbaan.vak), 'echo hangt aan een bestaand vak', e.id);
  if (e.tot) ok(stepIds.has(e.tot) && STEPS.findIndex((s) => s.id === e.tot) > STEPS.findIndex((s) => s.id === t.naStap), 'tot ligt na de trigger', e.id);
  ok(Array.isArray(e.roep) && e.roep.length >= 1, 'elke echo roept iets', e.id);
  for (const r of e.roep) {
    ok(r.length <= 80, 'een roep past in een bel (<= 80 tekens)', r);
    ok(!/de Grunn/i.test(r) && !/de Grunn/i.test(e.nieuws || ''), 'nooit "de Grunn"', e.id);
    ok(/[.!?]$/.test(fillName(r, 'Tammo')), 'een roep eindigt als zin', r);
  }
  if (t.naStap) ok(typeof e.nieuws === 'string' && e.nieuws.length > 30 && e.nieuws.length < 220, 'een verhaalecho heeft een nieuwsregel', e.id);
}
ok(ECHOES.filter((e) => e.trigger.naStap).length >= 25, 'minstens 25 missies met een echo');
ok(ECHOES.some((e) => e.roep.some((r) => r.includes('{naam}'))), 'voorbijgangers roepen je naam');
for (const f of FAME_LINES) ok(f.includes('{naam}'), 'een algemene herkenning noemt je naam', f);

// --- welke echo's gelden ------------------------------------------------------------------------------------------------------------
ok(activeEchoes({ done: new Set(), niveaus: {} }).length === 0, 'nieuw spel: niemand kent je');
const naM01 = activeEchoes({ done: doneUpTo('M01'), niveaus: {} }).map((e) => e.id);
ok(naM01.includes('e_bakkie') && !naM01.includes('e_pinnen'), 'na M01 kennen ze het bakkie, nog niet de pinautomaat', naM01.join());
const naM06 = activeEchoes({ done: doneUpTo('M06'), niveaus: {} }).map((e) => e.id);
ok(naM06.includes('e_museum') && !naM06.includes('e_onschuldig'), 'na de museumkraak ben je verdacht');
const naM18 = activeEchoes({ done: doneUpTo('M18'), niveaus: {} }).map((e) => e.id);
ok(!naM18.includes('e_museum') && naM18.includes('e_onschuldig'), 'na M18 ben je onschuldig en geen verdachte meer');
// ook met de huidige stap (citystate-ctx) in plaats van een gedaan-lijst
ok(echoActive(ECHOES.find((e) => e.id === 'e_bakkie'), { stapId: 'M02', niveaus: {} }), 'stapId-ctx: voorbij M01');
ok(!echoActive(ECHOES.find((e) => e.id === 'e_bakkie'), { stapId: 'M01', niveaus: {} }), 'stapId-ctx: nog in M01');
// een kan-stap die eerder ligt laat het verhaal niet teruglopen: met done telt wat gedaan is
ok(activeEchoes({ done: doneUpTo('M19'), niveaus: {} }).length > 15, 'na M19 een flinke lijst');
ok(activeEchoes({ done: new Set(), niveaus: { taxi: 2 } }).some((e) => e.id === 'e_taxi'), 'taxirang 2: herkend als taxichauffeur');
ok(!activeEchoes({ done: new Set(), niveaus: { taxi: 1 } }).some((e) => e.id === 'e_taxi'), 'taxirang 1: nog niet');
// verhaalvolgorde: de laatste daad staat achteraan
const ord = activeEchoes({ done: doneUpTo('M26'), niveaus: { taxi: 3 } });
ok(ord[0].id === 'e_taxi' && ord[ord.length - 1].id === 'e_ontzet', 'loopbaan eerst, de laatste missie achteraan', ord.map((e) => e.id).join());

// --- herkenning ---------------------------------------------------------------------------------------------------------------------
ok(recogChance(0) === 0 && recogChance(1) > 0 && recogChance(100) <= 0.5, 'kans groeit met je daden, met een plafond');
const g = makeRecogState();
const pl = { x: 0, y: 0, speed: 1.4 };
const ped = { x: 6, y: 0, state: 'wander', speechUntil: 0 };
ok(canRecognize(g, 100, ped, pl), 'een wandelaar op 6 m mag roepen');
ok(!canRecognize(g, 100, { ...ped, x: RECOG_MAX_DIST + 1 }, pl), 'te ver weg');
ok(!canRecognize(g, 100, { ...ped, x: 1 }, pl), 'te dichtbij');
ok(!canRecognize(g, 100, ped, { ...pl, speed: 20 }), 'wie scheurt wordt niet herkend');
ok(!canRecognize(g, 100, ped, pl, { wanted: 2 }), 'niet met sterren');
ok(!canRecognize(g, 100, { ...ped, isCop: true }, pl), 'een agent roept niet');
ok(!canRecognize(g, 100, { ...ped, speechUntil: 101 }, pl), 'niet wie al praat');
const echoes = activeEchoes({ done: doneUpTo('M26'), niveaus: {} });
const pick = pickRecognition(g, echoes, 'Tessa', 0.5);
ok(pick && pick.text && !pick.text.includes('{naam}'), 'de naam is ingevuld', pick && pick.text);
noteRecognized(g, ped, 100, pick.template);
ok(!canRecognize(g, 100 + RECOG_GAP_S - 1, { ...ped, _recogAt: -1e9 }, pl), 'nooit een koor: wachttijd na een herkenning');
ok(canRecognize(g, 100 + RECOG_GAP_S + 1, { ...ped, _recogAt: -1e9 }, pl), 'daarna weer');
ok(!canRecognize(g, 100 + RECOG_GAP_S + 1, ped, pl), 'dezelfde voorbijganger roept niet meteen weer');
ok(canRecognize(g, 100 + RECOG_PED_COOLDOWN_S + 1, ped, pl), 'pas veel later');
// geen herhaling binnen de laatste regels; de nieuwste daad weegt het zwaarst
{
  const g2 = makeRecogState();
  const seen = [];
  for (let i = 0; i < 6; i++) { const p = pickRecognition(g2, echoes, 'Tammo', (i * 0.37) % 1); seen.push(p.template); noteRecognized(g2, null, i * 100, p.template); }
  ok(new Set(seen).size === seen.length, 'zes herkenningen, zes verschillende regels', seen.join(' | '));
  const tel = {};
  for (let i = 0; i < 1000; i++) { const p = pickRecognition(makeRecogState(), echoes, 'Tammo', i / 1000); tel[p.id] = (tel[p.id] || 0) + 1; }
  ok((tel.e_ontzet || 0) > (tel.e_bakkie || 0) * 2, 'de laatste daad (Ontzet) vaker dan de eerste (bakkie)', JSON.stringify(tel));
  ok((tel.fame || 0) > 0, 'ook algemene herkenning na ' + FAME_MIN + ' daden');
  const een = pickRecognition(makeRecogState(), activeEchoes({ done: doneUpTo('M01'), niveaus: {} }), 'Tammo', 0.99);
  ok(een.id === 'e_bakkie', 'met één daad nog geen algemene roem');
}
ok(pickRecognition(makeRecogState(), [], 'Tammo', 0.3) === null, 'zonder daden geen herkenning');

// --- nieuws over wat je deed -------------------------------------------------------------------------------------------------------
{
  const known = new Set();
  ok(newEchoNews(known, { done: doneUpTo('M05'), niveaus: {} }, true).length === 0, 'bij het laden is het oude nieuws geen nieuws');
  ok(newEchoNews(known, { done: doneUpTo('M05'), niveaus: {} }).length === 0, 'niets nieuws: geen bulletin');
  const metM09 = new Set([...doneUpTo('M05'), 'M09']);
  const nieuw = newEchoNews(known, { done: metM09, niveaus: {} });
  ok(nieuw.length === 1 && nieuw[0].id === 'echo-e_eieren', 'M09 gehaald: het eiernieuws', JSON.stringify(nieuw));
  ok(newEchoNews(known, { done: metM09, niveaus: {} }).length === 0, 'en maar één keer');
}

// --- radio: vers nieuws komt in het volgende bulletin ----------------------------------------------------------------------------------
{
  const rng = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const flow = createFlow();
  const ch = 'gmusic';
  ok(planNews(flow, { now: 0, channel: ch }, rng) === null, 'niet meteen bij het opstarten');
  ok(noteDynamicNews(flow, { id: 'echo-e_eieren', text: 'Eieren heel aangekomen.' }, 10), 'melden lukt');
  ok(!noteDynamicNews(flow, { id: 'echo-e_eieren', text: 'Eieren heel aangekomen.' }, 11), 'dezelfde melding telt één keer');
  ok(newsDueNow(flow, { now: 12, channel: ch }), 'vers nieuws vervroegt het bulletin');
  const b = planNews(flow, { now: 12, channel: ch }, rng);
  ok(b && b.items[0].cat === 'jij' && b.items[0].text.startsWith('Eieren'), 'het bulletin opent met wat je deed', JSON.stringify(b && b.items));
  ok(b.items.length >= 2, 'en daarna het gewone nieuws');
  ok(!newsDueNow(flow, { now: 13, channel: ch }), 'daarna weer het gewone ritme');
  noteDynamicNews(flow, { id: 'tick-1', text: 'Een achtervolging.' }, 20);
  ok(!newsDueNow(flow, { now: 20 + DYNAMIC_EARLY_S - 70, channel: ch }) || 20 - 12 >= DYNAMIC_EARLY_S, 'niet twee bulletins vlak na elkaar');
  ok(newsDueNow(flow, { now: 12 + DYNAMIC_EARLY_S + 1, channel: ch }), 'na de minimale pauze wel');
  const f2 = createFlow();
  noteDynamicNews(f2, { id: 'oud', text: 'Oud nieuws.' }, 0);
  ok(!newsDueNow(f2, { now: DYNAMIC_KEEP_S + 5, channel: ch }), 'oud nieuws vervalt');
  // geblokkeerd (missie, filmpje): niets
  const f3 = createFlow();
  noteDynamicNews(f3, { id: 'x', text: 'Iets.' }, 0);
  ok(planBreak(f3, { now: 100, channel: ch, blocked: true }, rng) === null, 'niet tijdens een missie of filmpje');
  ok(planBreak(f3, { now: 100, channel: ch }, rng).kind === 'news', 'daarna als nieuws');
}

console.log(fails ? `worldecho_test: ${fails} van ${n} FOUT` : `worldecho_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
