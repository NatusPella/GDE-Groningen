// Migratie van de zes speelbare slotstappen (29-11, 40-uurbrief): h13y-balen, h13y-kermis, h14y-brug, h14y-melk, h16y-suiker, h16y-school.
// Een save van vlak vóór deze stappen raakt niets kwijt, loopt nooit vast en speelt niets opnieuw: wat hij nog voor zich had speelt hij (ook de nieuwe bijbaanstappen),
// wat hij voorbij was telt als gedaan, zonder beloning, kosten of vlag. Regels: storyarc.js stepDone (added, mootAfter). node scripts/storymigratie_u40_slot_test.mjs
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { oudeVolgorde } from './lib/oude_volgorde.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const NIEUW = ['h13y-balen', 'h13y-kermis', 'h14y-brug', 'h14y-melk', 'h16y-suiker', 'h16y-school'];
const idx = (id) => STEPS.findIndex((s) => s.id === id);

ok(NIEUW.every((id) => ADDED_STEPS.includes(id)), 'alle zes zijn toegevoegde stappen (ADDED_STEPS)');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.goal.type === 'sideJob' && s.goal.rounds >= 2 && s.lead[1].length > 60 && s.done[1].length > 20; }), 'elke stap is een bijbaanstap met minstens twee rondes, een appje vooraf en erna, zonder beloning, kosten of vlag');
ok(idx('J2') < idx('h13y-balen') && idx('h13y-balen') < idx('W2') && idx('T3') < idx('h13y-kermis') && idx('h13y-kermis') < idx('M16'), 'H13: de balenrit na J2 vóór W2, de draaimolen na T3 vóór M16');
ok(idx('M17') < idx('h14y-brug') && idx('h14y-brug') < idx('M18') && idx('M18') < idx('h14y-melk') && idx('h14y-melk') < idx('J5'), 'H14: de brugdienst na M17, de melkrit na M18');
ok(idx('h14-kanaal') > idx('h14-perron') && idx('h14-terapel') === idx('h14-kanaal') + 1 && idx('T4') === idx('h14-terapel') + 1, 'H14: perron, kanaalfeest, Ter Apel en de bus naar Bourtange blijven aaneen (niet aangeraakt)');
ok(idx('M24') < idx('h16y-suiker') && idx('h16y-suiker') < idx('M25') && idx('M25') < idx('h16y-school') && idx('h16y-school') < idx('M26'), 'H16: de bietenrit na M24, de schoolrit na M25');
ok(NIEUW.every((id) => { const j = STEP_BY_ID.get(id).goal.job; return typeof j === 'string' && j.length > 3; }), 'elke stap noemt een bijbaan');

const OUD = oudeVolgorde(STEPS).map((s) => s.id).filter((id) => !NIEUW.includes(id));
ok(OUD.length === STEPS.length - NIEUW.length && new Set(OUD).size === OUD.length && OUD.every((id) => STEP_BY_ID.has(id)), 'de oude volgorde bevat elke oude stap precies één keer', OUD.length);
const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  return { done, mp: (i) => passed.has(i), passed };
};
const volgende = (st) => nextStoryStep((id) => st.done.has(id), st.mp, () => true);
const voltooi = (st, s) => { st.done.add(s.id); if (s.kind === 'mission') st.passed.add(missionIndexOf(s.mission)); };
let verloren = 0, vast = 0, terug = 0; const gespeeld = new Set();
for (let k = 0; k <= OUD.length; k++) {
  const st = stand(k);
  for (const id of OUD.slice(0, k)) if (!stepDone(idx(id), (x) => st.done.has(x), st.mp)) verloren++;
  const seen = new Set();
  let s = volgende(st), guard = 0;
  while (s && !s.end && guard++ < STEPS.length + 5) {
    if (seen.has(s.id) || st.done.has(s.id)) { vast++; break; }
    seen.add(s.id);
    if (OUD.indexOf(s.id) >= 0 && OUD.indexOf(s.id) < k) terug++;
    if (NIEUW.includes(s.id)) gespeeld.add(s.id);
    voltooi(st, s);
    s = volgende(st);
  }
  if (!(s && s.end !== undefined)) vast++;
}
ok(verloren === 0, 'een oude save raakt niets kwijt', verloren);
ok(vast === 0, 'elke oude save speelt door tot het einde zonder vast te lopen of een stap te herhalen', vast);
ok(terug === 0, 'een oude save krijgt nooit een stap te spelen die hij al deed', terug);
ok(NIEUW.every((id) => gespeeld.has(id)), 'een oude save die er nog voor staat speelt elke nieuwe stap', [...gespeeld].join());
{
  const st = stand(OUD.indexOf('M17') + 1);
  ok(['h13y-balen', 'h13y-kermis'].every((id) => stepDone(idx(id), (x) => st.done.has(x), st.mp)), 'een save voorbij M17 heeft de stappen van H13 als gedaan');
  const st2 = stand(OUD.indexOf('M26') + 1);
  ok(NIEUW.every((id) => stepDone(idx(id), (x) => st2.done.has(x), st2.mp)), 'een save voorbij M26 heeft alle zes als gedaan');
  const st3 = stand(OUD.indexOf('M19') + 1);
  ok(volgende(st3) && !NIEUW.slice(0, 4).includes(volgende(st3).id), 'een save na M19 krijgt de oudere slotstappen niet meer', volgende(st3) && volgende(st3).id);
}
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M30') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...NIEUW])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
}
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const gezien = [];
  for (let s = volgende(st), g = 0; s && !s.end && g++ < STEPS.length + 5; s = volgende(st)) { gezien.push(s.id); voltooi(st, s); }
  ok(gezien.join() === STEPS.map((s) => s.id).join(), 'een nieuw spel loopt alle stappen door in de volgorde van STEPS, ook de zes nieuwe', gezien.length);
}
console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_u40_slot_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
