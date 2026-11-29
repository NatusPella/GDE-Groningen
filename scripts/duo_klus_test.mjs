// De dagafsluiting "Laatste klus? Voor vandaag." klinkt hoogstens één keer per speler en alleen bij een missie die de dag
// echt afsluit; een vroege missie hoort nooit twee keer hetzelfde paar binnen de laatste drie. Simulatie met de echte
// functies (stageLines, isLastMissionOfDay, het verhaalgeheugen) over meerdere speelvolgordes.
//   node scripts/duo_klus_test.mjs
import './node3d.mjs';
const { stageLines, commitDayClose, resetDuoMemory } = await import('../game/js/missionstory.js');
const { registerStoryQueries } = await import('../game/js/storyquery.js');
const { isLastMissionOfDay } = await import('../game/js/calendar.js');
const { STEPS, MISSION_IDS } = await import('../game/js/storyarc.js');
const { chooseDuo, rememberDuo, DAY_CLOSE_FLAG, dayCloseDue } = await import('../game/js/missionduo.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const T = (ls) => (ls || []).map((l) => l[1]).join(' | ');
const KLUS = /laatste klus\?/i, REST = /tegen de rest/i;

// een speler = een eigen verhaalgeheugen met vlaggen (zoals state.flags in story.js)
let flags;
const newPlayer = () => { flags = new Set(); resetDuoMemory(); registerStoryQueries({ storyFlag: (k) => flags.has(k), markStoryFlag: (k) => flags.add(k) }); };
const stepOf = (i) => STEPS.find((s) => s.kind === 'mission' && s.mission === MISSION_IDS[i]);
const idx = (id) => MISSION_IDS.indexOf(id);
const order = STEPS.filter((s) => s.kind === 'mission').map((s) => idx(s.mission)).filter((i) => i >= 0);

// speel één missie (intro, eventueel een poging opnieuw, outro); geeft de gehoorde duo-regels terug
function play(i, stage, { retry = 0, again = false } = {}) {
  const heard = [];
  const intro = stageLines(i, stage, 'intro');
  if (intro) { commitDayClose(); heard.push(T(intro)); }
  for (let r = 0; r < retry; r++) { const l = stageLines(i, stage, 'intro'); heard.push(T(l)); commitDayClose(); }
  heard.push(T(stageLines(i, stage, 'outro')));
  if (again) heard.push(T(stageLines(i, stage, 'intro')));
  return heard.join(' || ');
}
const countKlus = (log) => log.filter((t) => KLUS.test(t)).length;

const scenarios = {
  'in volgorde van het verhaal': () => order.map((i) => [i, i]),
  'vroege missies buiten volgorde (stage 0)': () => order.map((i) => [i, 0]),
  'omgekeerde volgorde': () => [...order].reverse().map((i, k) => [i, k % 4]),
  'allemaal vroeg op de laatste stage': () => order.map((i) => [i, 7]),
};
const report = {};
for (const [name, mk] of Object.entries(scenarios)) {
  for (const extra of [{}, { retry: 2 }, { again: true }]) {
    newPlayer();
    const log = [];
    for (const [i, stage] of mk()) {
      const before = flags.has(DAY_CLOSE_FLAG);
      const t = play(i, stage, extra);
      log.push(t);
      // nooit buiten dagafsluiting: een missie die de dag niet afsluit zegt de regel niet (stage >= i)
      const step = stepOf(i);
      if (KLUS.test(t) && stage >= i) ok(step && isLastMissionOfDay(step.id), `${name}: regel alleen bij dagafsluiting`, MISSION_IDS[i]);
      ok(!REST.test(t), `${name}: de outro zegt "tegen de rest" niet vaker dan de intro-regel`, MISSION_IDS[i]);
      ok(!(before && KLUS.test(t)), `${name}: na één keer klinkt hij niet opnieuw`, MISSION_IDS[i]);
    }
    const k = countKlus(log);
    ok(k <= 1, `${name} ${JSON.stringify(extra)}: hoogstens één keer "Laatste klus"`, String(k));
    report[name + JSON.stringify(extra)] = k;
  }
}
// in volgorde hoort hij precies één keer (M01 sluit de eerste dag)
newPlayer();
const inOrder = order.map((i) => play(i, i));
ok(countKlus(inOrder) === 1, 'in volgorde: precies één keer');
ok(!KLUS.test(inOrder[0]) && !KLUS.test(inOrder[2]), 'niet bij de allereerste missies (M01, M03)');
ok(KLUS.test(inOrder[3]), 'wel bij de eerste dagafsluiting na enkele klussen');

// opnieuw proberen na laden: de vlag zit in het verhaalgeheugen en blijft; een tweede speler heeft een eigen vlag
newPlayer();
play(order[3], order[3]);
const flagsHost = new Set(flags);
newPlayer(); // de gast: eigen voortgang, hoort hem als eigen eerste keer
ok(KLUS.test(play(order[3], order[3])), 'een tweede speler hoort hem zelf ook één keer (per speler)');
flags = new Set(flagsHost); resetDuoMemory(); // hostwissel: dezelfde voortgang van die speler, geheugen blijft
ok(!KLUS.test(play(order[4], order[4])), 'na een hostwissel klinkt hij niet opnieuw');

// een oude save zonder veld: de vlag ontbreekt = nog niet gehoord
newPlayer();
ok(dayCloseDue(true, flags.has(DAY_CLOSE_FLAG)) === true && dayCloseDue(false, false) === false && dayCloseDue(true, true) === false, 'dayCloseDue');

// de vroege missies: geen dagregel, en hetzelfde paar niet twee keer binnen de laatste drie
for (const stageFor of [() => 0, () => 7, (k) => k % 3]) {
  newPlayer();
  const picks = [];
  order.forEach((i, k) => {
    const stage = Math.min(stageFor(k), i - 1 < 0 ? 0 : i - 1);
    if (stage >= i) return;
    const t = T(stageLines(i, stage, 'intro')) + ' || ' + T(stageLines(i, stage, 'outro'));
    ok(!KLUS.test(t) && !REST.test(t), 'een vroege missie belooft niets over vandaag', MISSION_IDS[i]);
    picks.push(T(stageLines(i, stage, 'intro').filter((l) => l[0] === 'T' || l[0] === 'A')));
  });
  for (let k = 3; k < picks.length; k++) ok(!picks.slice(k - 3, k).includes(picks[k]) || picks[k] === '', 'dezelfde duo-regel niet binnen de laatste 3 missies', picks[k]);
}
// chooseDuo zelf, vele reeksen
let recent = [];
const seq = [];
for (let k = 0; k < 200; k++) { const p = chooseDuo({ stage: k % 8, stages: 8, poolLen: 4, variant: k * 7, recent }); ok(!recent.includes(p.key), 'chooseDuo kiest niet uit de laatste drie', p.key); recent = rememberDuo(recent, p.key); seq.push(p.key); }
const freq = {}; for (const k of seq) freq[k] = (freq[k] || 0) + 1;
ok(Object.values(freq).every((c) => c < 80), 'geen enkele regel domineert', JSON.stringify(freq));

console.log('Laatste klus per speelvolgorde:', JSON.stringify(report));
console.log(`${n - fails}/${n} duo_klus`);
process.exit(fails ? 1 : 0);
