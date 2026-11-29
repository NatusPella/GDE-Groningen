// Migratie van de Waddenkust-stappen (29-11, #1381): tien reisstappen met een scène, h9-pont tot en met h9-vogelhut, staan achter de ballon (L2) en vóór de dubbele date (J4).
// Wat hier vastligt (zelfde regels als scripts/storymigratie_h7h10_test.mjs, de ADDED_STEPS-aanpak van storyarc.js; geen bestaande stapvolgorde verandert):
//   - een oude save raakt nooit iets kwijt, wordt nooit teruggezet naar iets wat hij al deed en loopt nooit vast
//   - de nieuwe stappen geven geen geld, geen ontgrendeling, geen mijlpaalvlag en kosten niets; elke stap heeft zijn scène in script.json
//   - een nieuw spel speelt ze allemaal, in de volgorde van de lijst
// node scripts/storymigratie_wadden_test.mjs
import fs from 'node:fs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, passedBetweenSteps, chapterLineMigrate } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { isAgentStep } from './lib/agent_stappen.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));


const NIEUW = ['h9-pont', 'h9-kip', 'h9-afslag', 'h9-zandbank', 'h9-reddingspost', 'h9-wadgids', 'h9-zeehonden', 'h9-dijkgraaf', 'h9-veer', 'h9-vogelhut'];
const OUD = 'M00 M01 M02 N1 N2 N3 N4 W1 M03 M04 M05 M06 M07 M08 N10 N8 T1 M09 N5 K1 M10 A1 N11 N12 N6 N7 T2 M11 K2 M12 J1 M13 K3 M14 J2 W2 T3 M15 M16 A2 J3 M17 J4 M18 N9 J5 M19 J6 V1 V2 V3 T4 M20 M21 F1 M22 F2 M23 M24 M25 M26 F3 F4 F5 E M27 M28 M29 T5 M30 F6'.split(' ');

const rij = STEPS.map((s) => s.id).filter((id) => !isAgentStep(id)); // stappen met een agent-voorvoegsel (scripts/lib/agent_stappen.mjs) staan er tussendoor
ok(rij.slice(rij.indexOf('L2'), rij.indexOf('J4') + 1).join() === 'L2,' + NIEUW.join() + ',J4', 'de Waddenkust-stappen staan in hun volgorde tussen L2 en J4');
ok(NIEUW.every((id) => ADDED_STEPS.includes(id) && idx(id) >= 0), 'de tien stappen zijn toegevoegde stappen (ADDED_STEPS)');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.goal.type === 'reis' && s.goal.scene === id && s.scenes.includes(id) && s.lead && s.lead[1].length > 20 && s.mootAfter === 'M17'; }), 'de stappen zijn reisstappen zonder beloning, kosten of ontgrendeling, met een eigen scène en een lead-bericht');
ok(NIEUW.every((id) => script.scenes.some((q) => q.id === id && q.step === id && q.lines.length >= 10)), 'elke stap heeft zijn scène in script.json (bron: docs/verhaal/nieuw/09-script-wadden.md)');
ok(OUD.every((id) => STEP_BY_ID.has(id)) && NIEUW.every((id) => !OUD.includes(id)), 'de uitgebrachte volgorde bestaat nog en de nieuwe stappen zitten er niet in');

const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  for (const id of chapterLineMigrate(done, [], (i) => passed.has(i))) done.add(id); // een oude save wordt bij het laden één keer in de oude volgorde gelezen (storyarc.js chapterLineMigrate, H11 tot en met H16)
  return { done, mp: (i) => passed.has(i), passed };
};
const volgende = (st) => nextStoryStep((id) => st.done.has(id), st.mp, () => true);
const voltooi = (st, s) => { st.done.add(s.id); if (s.kind === 'mission') st.passed.add(missionIndexOf(s.mission)); };

// 1. niets gaat verloren en niets blijft hangen
let verloren = 0, vast = 0, terug = 0;
for (let k = 0; k <= OUD.length; k++) {
  const st = stand(k);
  for (const id of OUD.slice(0, k)) if (!stepDone(idx(id), (x) => st.done.has(x), st.mp)) verloren++;
  const seen = new Set();
  let s = volgende(st), guard = 0;
  while (s && !s.end && guard++ < STEPS.length + 5) {
    if (seen.has(s.id) || st.done.has(s.id)) { vast++; break; }
    seen.add(s.id);
    if (OUD.indexOf(s.id) >= 0 && OUD.indexOf(s.id) < k) terug++;   // de volgende stap is nooit iets wat deze oude save al deed
    voltooi(st, s);
    s = volgende(st);
  }
  if (!(s && s.end !== undefined)) vast++;
}
ok(verloren === 0, 'een oude save raakt niets kwijt: elke gedane stap blijft gedaan', verloren);
ok(vast === 0, 'elke oude save speelt door tot het einde zonder vast te lopen of een stap te herhalen', vast);
ok(terug === 0, 'een oude save krijgt nooit een stap te spelen die hij al deed', terug);

// 4. de nieuwe stappen geven geen mijlpaalvlag
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M17') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...NIEUW])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
}
// 5. een oude save voorbij de ballon (L2 stond er niet) krijgt de Waddenkust niet meer als hij al verder was; een save ervoor krijgt ze wel
{
  const voor = stand(OUD.indexOf('M12') + 1), na = stand(OUD.indexOf('M18') + 1);
  const gezien = (st) => { const g = []; for (let q = volgende(st), k = 0; q && !q.end && k++ < 200; q = volgende(st)) { g.push(q.id); voltooi(st, q); } return g; };
  { const g = gezien(voor); ok(NIEUW.every((id) => g.includes(id)), 'een oude save na M12 speelt de Waddenkust nog', NIEUW.filter((id) => !g.includes(id)).join() + ' | ' + g.slice(0, 8).join()); }
  ok(NIEUW.every((id) => !gezien(na).includes(id)), 'een oude save na M18 telt de Waddenkust als gedaan en speelt hem niet meer');
}
// 6. een nieuw spel speelt alle nieuwe stappen, in de volgorde van de lijst
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const gezien = [];
  for (let s = volgende(st), g = 0; s && !s.end && g++ < STEPS.length + 5; s = volgende(st)) { gezien.push(s.id); voltooi(st, s); }
  ok(NIEUW.every((id) => gezien.includes(id)) && gezien.join() === STEPS.map((s) => s.id).join(), 'een nieuw spel loopt door alle stappen in de volgorde van de lijst, de Waddenkust inbegrepen', gezien.length);
}

console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_wadden_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
