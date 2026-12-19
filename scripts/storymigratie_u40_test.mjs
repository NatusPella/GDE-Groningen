// Migratie en eigenschappen van de zeventien speelbare stappen van H5, H9 en H15 (u40, 29-11, game/js/storyarc_u40_h5h9h15.js):
//   - elke stap is een toegevoegde activiteit zonder beloning, kosten of ontgrendeling, met een bijbaan die bestaat en een aantal rondes
//   - ze staan in de volgorde van hun hoofdstuk (H5 achter het Oogstfeest, H9 achter de vogelhut, H15 tussen de horloge-, jas- en briefstap)
//   - een oude save raakt niets kwijt, loopt nooit vast, speelt nooit iets wat hij al deed; een nieuw spel speelt alle stappen
//   - de bijbaan van elke stap hoort bij een vak dat op dat moment open is (poort per akte)
// node scripts/storymigratie_u40_test.mjs
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, chapterLineMigrate } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { vakVanBaan, BAAN_IDS } from '../game/js/loopbaan.js';
import { progressFrom, worldOpen, newGate } from '../game/js/unlockgate.js';
import { oudeVolgorde } from './lib/oude_volgorde.mjs';
import { HOGELAND_NIEUW } from './lib/hogeland_nieuw.mjs';
import { isAgentStep } from './lib/agent_stappen.mjs';

// mijn zeventien stappen: alle stappen met een agent-voorvoegsel h5y-, h9y- en h15y- (scripts/lib/agent_stappen.mjs)
const U40_NIEUW = STEPS.map((s) => s.id).filter((id) => /^h(5|9|15)y-/.test(id));
const NIEUW_NA_RELEASE = [...HOGELAND_NIEUW, ...STEPS.map((s) => s.id).filter(isAgentStep)];

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);

ok(U40_NIEUW.length === 17 && U40_NIEUW.every((id) => idx(id) >= 0), 'alle zeventien stappen staan in de lijst', U40_NIEUW.filter((id) => idx(id) < 0).join());
ok(U40_NIEUW.every((id) => ADDED_STEPS.includes(id)), 'het zijn toegevoegde stappen (ADDED_STEPS)');
ok(U40_NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.goal.type === 'sideJob' && Number.isInteger(s.goal.rounds) && s.goal.rounds >= 2 && s.goal.rounds <= 4; }),
  'elke stap is een activiteit zonder beloning, kosten of ontgrendeling met 2 tot 4 rondes van een bijbaan');
ok(U40_NIEUW.every((id) => BAAN_IDS.includes(STEP_BY_ID.get(id).goal.job)), 'elke bijbaan staat in de vakkentabel (loopbaan.js BAAN_VAK)', U40_NIEUW.filter((id) => !BAAN_IDS.includes(STEP_BY_ID.get(id).goal.job)).join());
ok(U40_NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return Array.isArray(s.lead) && s.lead[1].length > 30 && !/winter|sneeuw|ijs\b/i.test(s.lead[1]); }), 'elke stap heeft een leesbaar leadbericht, zonder winterwoord');

// volgorde
const rij = STEPS.map((s) => s.id);
ok(rij.slice(idx('h5-oogstfeest'), idx('h5-oogstfeest') + 8).filter((id) => !/^h5d-/.test(id)).join() === 'h5-oogstfeest,h5y-wieden,h5y-hooi,h5y-bieten,h5y-kraam,h5y-erf', 'H5: vijf stappen achter het Oogstfeest');
ok(rij.slice(idx('h9-vogelhut'), idx('h9-vogelhut') + 8).filter((id) => !/^h9g-/.test(id)).join() === 'h9-vogelhut,h9y-veer,h9y-loods,h9y-strand,h9y-eems,h9y-binnen,h9y-rondvaart', 'H9: zes stappen achter de vogelhut');
ok(rij.slice(idx('h15-horloge'), idx('F2') + 1).join() === 'h15-horloge,h15y-geld,h15-jas,h15y-stoelen,h15-brief,d15x-tamtes,h15y-loket,h15y-zitting,h15y-uitnodigingen,h15y-nachttaxi,F2', 'H15: zes stappen tussen horloge, jas, brief en de eerste bak');

// de poort per akte: het vak van de bijbaan is open op de stap zelf
{
  const bad = [];
  for (const id of U40_NIEUW) {
    const vak = vakVanBaan(STEP_BY_ID.get(id).goal.job);
    const pr = progressFrom({ stepId: id, gate: newGate() });
    if (!worldOpen(vak, pr)) bad.push(`${id}:${vak}`);
  }
  ok(!bad.length, 'het vak van elke bijbaan is open op de stap zelf', bad.join());
}

// oude saves: de uitgebrachte volgorde zonder alles wat later is toegevoegd
const OUD = oudeVolgorde(STEPS).map((s) => s.id).filter((id) => !NIEUW_NA_RELEASE.includes(id));
const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s && s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  for (const id of chapterLineMigrate(done, [], (i) => passed.has(i))) done.add(id);
  return { done, mp: (i) => passed.has(i), passed };
};
const volgende = (st, skip = null) => nextStoryStep((id) => st.done.has(id), st.mp, () => true, skip);
const voltooi = (st, s) => { st.done.add(s.id); if (s.kind === 'mission') st.passed.add(missionIndexOf(s.mission)); };

let verloren = 0, vast = 0, terug = 0;
for (let k = 0; k <= OUD.length; k++) {
  const st = stand(k);
  for (const id of OUD.slice(0, k)) if (STEP_BY_ID.has(id) && !stepDone(idx(id), (x) => st.done.has(x), st.mp)) verloren++;
  const seen = new Set();
  let s = volgende(st), guard = 0;
  while (s && !s.end && guard++ < STEPS.length + 5) {
    if (seen.has(s.id) || st.done.has(s.id)) { vast++; break; }
    seen.add(s.id);
    if (OUD.indexOf(s.id) >= 0 && OUD.indexOf(s.id) < k) terug++;
    voltooi(st, s);
    s = volgende(st);
  }
  if (!(s && s.end !== undefined)) vast++;
}
ok(verloren === 0, 'een oude save raakt niets kwijt', verloren);
ok(vast === 0, 'elke oude save speelt door tot het einde zonder vast te lopen of iets te herhalen', vast);
ok(terug === 0, 'een oude save krijgt nooit een stap die hij al deed', terug);

// een save voorbij het hoofdstuk telt de nieuwe stappen als gedaan, een save ervoor speelt ze
{
  const gezien = (st) => { const g = []; for (let q = volgende(st), k = 0; q && !q.end && k++ < 300; q = volgende(st)) { g.push(q.id); voltooi(st, q); } return g; };
  const voorH5 = gezien(stand(OUD.indexOf('M10') + 1)), naH5 = gezien(stand(OUD.indexOf('M13') + 1));
  ok(U40_NIEUW.filter((id) => id.startsWith('h5y-')).every((id) => voorH5.includes(id)), 'een oude save na M10 speelt het boerenwerk van H5 nog');
  ok(U40_NIEUW.filter((id) => id.startsWith('h5y-')).every((id) => !naH5.includes(id)), 'een oude save na M13 telt het boerenwerk van H5 als gedaan');
  const voorH9 = gezien(stand(OUD.indexOf('M15') + 1)), naH9 = gezien(stand(OUD.indexOf('M18') + 1));
  ok(U40_NIEUW.filter((id) => id.startsWith('h9y-')).every((id) => voorH9.includes(id)), 'een oude save na M15 speelt het kustwerk van H9 nog');
  ok(U40_NIEUW.filter((id) => id.startsWith('h9y-')).every((id) => !naH9.includes(id)), 'een oude save na M18 telt het kustwerk van H9 als gedaan');
}
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M22') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...U40_NIEUW])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
}
// een nieuw spel speelt alle stappen in de volgorde van de lijst
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const gezien = [];
  for (let s = volgende(st), g = 0; s && !s.end && g++ < STEPS.length + 5; s = volgende(st)) { gezien.push(s.id); voltooi(st, s); }
  ok(U40_NIEUW.every((id) => gezien.includes(id)) && gezien.join() === rij.join(), 'een nieuw spel loopt door alle stappen in de volgorde van de lijst', gezien.length);
}

console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_u40_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
