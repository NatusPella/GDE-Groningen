// Migratie van de kennismakingen van de zijbogen per gebied (19-12, #1381 #1382): vier kan-stappen met een scène en een nieuw bijfiguur. De jutter (h9g-jutter) staat
// achter h9-veer, de donkerteller (h9g-donker) achter h9-vogelhut, de rijdende winkel (h7g-winkel) en de aardappelteler (h7g-pieper) achter N7.
// Wat hier vastligt (zelfde regels als scripts/storymigratie_westerkwartier_test.mjs; geen bestaande stapvolgorde verandert):
//   - een oude save raakt nooit iets kwijt, wordt nooit teruggezet naar iets wat hij al deed en loopt nooit vast
//   - de nieuwe stappen geven geen geld, geen ontgrendeling, geen mijlpaalvlag en kosten niets; elke stap heeft zijn scène in script.json
//   - een nieuw spel speelt ze allemaal, in de volgorde van de lijst
// node scripts/storymigratie_zijbogen_test.mjs
import fs from 'node:fs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, passedBetweenSteps, chapterLineMigrate } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));


const NIEUW = ['h9g-jutter', 'h9g-donker', 'h7g-winkel', 'h7g-pieper'];
const KUST = ['h9g-jutter', 'h9g-donker'], LAND = ['h7g-winkel', 'h7g-pieper'];
const OUD = 'M00 M01 M02 N1 N2 N3 N4 W1 M03 M04 M05 M06 M07 M08 N10 N8 T1 M09 N5 K1 M10 A1 N11 N12 N6 N7 T2 M11 K2 M12 J1 M13 K3 M14 J2 W2 T3 M15 M16 A2 J3 M17 J4 M18 N9 J5 M19 J6 V1 V2 V3 T4 M20 M21 F1 M22 F2 M23 M24 M25 M26 F3 F4 F5 E M27 M28 M29 T5 M30 F6'.split(' ');

const rij = STEPS.map((s) => s.id);
ok(rij[rij.indexOf('h9-veer') + 1] === 'h9g-jutter', 'de jutter staat direct achter h9-veer');
ok(rij[rij.indexOf('h9-vogelhut') + 1] === 'h9g-donker', 'de donkerteller staat direct achter h9-vogelhut');
ok(rij.slice(rij.indexOf('N7') + 1, rij.indexOf('N7') + 3).join() === LAND.join(), 'de rijdende winkel en de aardappelteler staan direct achter N7');
ok(NIEUW.every((id) => ADDED_STEPS.includes(id) && idx(id) >= 0), 'de vier stappen zijn toegevoegde stappen (ADDED_STEPS)');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.goal.type === 'reis' && s.goal.scene === id && s.scenes.includes(id) && s.lead && s.lead[1].length > 20 && s.mootAfter === (KUST.includes(id) ? 'M17' : 'M11') && s.elective === true; }), 'de stappen zijn reisstappen zonder beloning, kosten of ontgrendeling, met een eigen scène en een lead-bericht');
ok(NIEUW.every((id) => script.scenes.some((q) => q.id === id && q.step === id && q.lines.length >= 10)), 'elke stap heeft zijn scène in script.json (bron: docs/verhaal/nieuw/09-script-zijbogen.md)');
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
// 5. een oude save voorbij de mootAfter-missie krijgt de stap niet meer; een save ervoor krijgt hem wel
{
  const gezien = (st) => { const g = []; for (let q = volgende(st), k = 0; q && !q.end && k++ < 400; q = volgende(st)) { g.push(q.id); voltooi(st, q); } return g; };
  { const g = gezien(stand(OUD.indexOf('M10') + 1)); ok(LAND.every((id) => g.includes(id)), 'een oude save voor M11 speelt de winkel en de aardappelteler nog', LAND.filter((id) => !g.includes(id)).join()); }
  ok(LAND.every((id) => !gezien(stand(OUD.indexOf('M12') + 1)).includes(id)), 'een oude save na M11 telt de winkel en de aardappelteler als gedaan');
  { const g = gezien(stand(OUD.indexOf('M15') + 1)); ok(KUST.every((id) => g.includes(id)), 'een oude save voor M17 speelt de jutter en de donkerteller nog', KUST.filter((id) => !g.includes(id)).join()); }
  ok(KUST.every((id) => !gezien(stand(OUD.indexOf('M18') + 1)).includes(id)), 'een oude save na M17 telt de jutter en de donkerteller als gedaan');
}
// 6. een nieuw spel speelt alle nieuwe stappen, in de volgorde van de lijst
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const gezien = [];
  for (let s = volgende(st), g = 0; s && !s.end && g++ < STEPS.length + 5; s = volgende(st)) { gezien.push(s.id); voltooi(st, s); }
  ok(NIEUW.every((id) => gezien.includes(id)) && gezien.join() === STEPS.map((s) => s.id).join(), 'een nieuw spel loopt door alle stappen in de volgorde van de lijst, de zijbogen inbegrepen', gezien.length);
}

console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_zijbogen_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
