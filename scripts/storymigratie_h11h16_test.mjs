// Migratie van H11 tot en met H16 en het slot (28-11, #1380 tot en met #1387, #1397): de verplaatste missies en activiteiten van het slot
// (M07, M08, M04, M06, M11 ... M26, F1 ... F5) en de nieuwe stappen (h11-mem, h11-inschrijving, h12-hoving, h12-henk, h13-bankje, h14-perron,
// h15-horloge, h15-jas, h15-brief, h16-oudwoude). Wat hier vastligt (nooit een bestaande migratie wijzigen):
//   - een nieuw spel loopt de hele hoofdlijn door in de volgorde van STEPS, zonder iets over te slaan (de vlag 'hoofdstuklijn' staat in een nieuw spel)
//   - een oude save (zonder die vlag) wordt één keer gelezen in de volgorde van de release ervoor (game/js/storylegacy.js): wat hij al voorbij was
//     telt als gedaan, wat hij nog voor zich had blijft open, en hij loopt nooit vast of herhaalt niets
//   - een oude save raakt nooit iets kwijt, en krijgt van de nieuwe stappen geen geld, geen ontgrendeling en geen mijlpaalvlag
//   - een oude save die Beppe's overlijden al achter zich had (de oude regel na M06) leeft weer tot het slot (beppe_boog_test.mjs)
// node scripts/storymigratie_h11h16_test.mjs
import fs from 'node:fs';
import { SKIP_HOGELAND, HOGELAND_NIEUW } from './lib/hogeland_nieuw.mjs';
import { isAgentStep } from './lib/agent_stappen.mjs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, chapterLineMigrate, CHAPTER_LINE_FLAG } from '../game/js/storyarc.js';
import { LEGACY_ORDER, LEGACY_ANCHOR, LEGACY_SCAN, LEGACY_MOVED, legacyPos } from '../game/js/storylegacy.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));

const NIEUW = ['h11-mem', 'h11-inschrijving', 'h12-hoving', 'h12-henk', 'h13-bankje', 'h14-perron', 'h15-horloge', 'h15-jas', 'h15-brief', 'h16-oudwoude', 'h16-vrijdag', 'h16-bankje'];
const LIJN = ['M07', 'M08', 'h11-mem', 'h11-inschrijving', 'h12-hoving', 'M04', 'h12-henk', 'M06', 'h16-oudwoude', 'M11', 'M13', 'K3', 'M14', 'J2', 'W2', 'h13-bankje', 'T3', 'M16', 'A2', 'M17', 'M18', 'J5', 'M19', 'h14-perron', 'T4', 'M20', 'M21',
  'F1', 'M22', 'h15-horloge', 'h15-jas', 'h15-brief', 'F2', 'M23', 'M24', 'M25', 'M26', 'F3', 'F4', 'F5', 'h16-vrijdag', 'h16-bankje', 'E']; // canon eigenaar 11-12: Oudwoude volgt M06, de speelbare epiloog staat voor E

// --- de volgorde van de lijn
{
  const STAPPEN = STEPS.filter((s) => !HOGELAND_NIEUW.includes(s.id) && !isAgentStep(s.id));
  const a = STAPPEN.findIndex((s) => s.id === LIJN[0]);
  ok(a >= 0 && STAPPEN.slice(a, a + LIJN.length).map((s) => s.id).join() === LIJN.join(), 'H11 tot en met H16 en het slot staan aaneen in de volgorde van de hoofdstuklijn');
  ok(STAPPEN.slice(a + LIJN.length).map((s) => s.id).join() === 'M27,M28,M29,T5,M30,F6', 'de nazomer volgt direct op het slot');
  ok(LIJN.filter((id) => !NIEUW.includes(id)).every((id) => STEP_BY_ID.get(id).part), 'elke stap van het slot houdt zijn deel (de kaarten en de recap per deel blijven kloppen)');
  ok(new Set(STEPS.map((s) => s.id)).size === STEPS.length, 'geen stap staat twee keer');
}
// --- de nieuwe stappen
ok(NIEUW.every((id) => ADDED_STEPS.includes(id) && idx(id) >= 0), 'de nieuwe stappen zijn toegevoegde stappen (ADDED_STEPS)');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && !s.waive; }), 'de nieuwe stappen geven geen geld, geen kosten, geen ontgrendeling');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return ['reis', 'home', 'afscheid'].includes(s.goal.type) && s.scenes.includes(id) && script.scenes.some((q) => q.id === id && q.step === id && q.lines.length >= 4); }), 'elke nieuwe stap heeft zijn scène in script.json (bron: docs/verhaal/nieuw/09-script-h11h16.md)');
ok(NIEUW.filter((id) => STEP_BY_ID.get(id).goal.type !== 'afscheid').every((id) => STEP_BY_ID.get(id).lead && STEP_BY_ID.get(id).lead[1].length > 20), 'de stappen met een doel op de kaart hebben een lead');
ok(NIEUW.every((id) => LEGACY_ANCHOR[id] && LEGACY_SCAN.has(id) && legacyPos(id) != null), 'elke nieuwe stap heeft een plek in de oude volgorde (storylegacy.js)');
ok(['K3', 'J2', 'W2', 'T3', 'J5', 'T4', 'F1', 'F2', 'F3', 'F4', 'F5'].every((id) => LEGACY_MOVED.has(id) && LEGACY_ORDER.includes(id)), 'de verplaatste activiteiten staan in de oude volgorde en een verplaatste stap maakt een eerdere nooit moot');
ok(LEGACY_ORDER.every((id) => id === 'J1' || STEP_BY_ID.has(id)), 'elke stap van de oude volgorde bestaat nog (J1 staat in H2)');
ok(STEPS.every((s) => !s.mootAfter || idx(s.mootAfter) > idx(s.id)), 'mootAfter wijst nog steeds naar een latere stap');
ok(STEP_BY_ID.get('h16-oudwoude').scenes.includes('h16-oudwoude.2') && script.scenes.some((q) => q.id === 'h16-oudwoude.2' && q.step === 'h16-oudwoude'), 'de scène na de aftiteling hoort bij het afscheid');

// --- een nieuw spel: de hele lijn, in volgorde, niets overgeslagen
{
  const have = new Set();
  const walked = [];
  for (let s = nextStoryStep((id) => have.has(id), () => false, () => true); s && !s.end; s = nextStoryStep((id) => have.has(id), () => false, () => true)) {
    if (have.has(s.id)) break;
    walked.push(s.id); have.add(s.id);
  }
  ok(walked.join() === STEPS.map((s) => s.id).join(), 'een nieuw spel loopt alle stappen door in de volgorde van STEPS (niets overgeslagen)', `${walked.length} van ${STEPS.length}`);
  ok(chapterLineMigrate(new Set(walked.slice(0, 40)), [CHAPTER_LINE_FLAG], () => false).length === 0, 'een save met de vlag hoofdstuklijn wordt niet opnieuw gelezen');
}

// --- een oude save: de volgorde van de release ervoor (alle stappen die toen bestonden)
const OUD = LEGACY_ORDER.filter((id) => STEP_BY_ID.has(id) && id !== 'J1');
OUD.splice(OUD.indexOf('M13'), 0, 'J1'); // J1 stond tussen M12 en M13
const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  return { done, passed, mp: (i) => passed.has(i) };
};
const volgende = (st) => nextStoryStep((id) => st.done.has(id), st.mp, () => true, SKIP_HOGELAND);
const lezen = (st) => { for (const id of chapterLineMigrate(st.done, [], st.mp)) st.done.add(id); return st; };

let verloren = 0, vast = 0, terug = 0, dubbel = 0, mist = 0;
for (let k = 0; k <= OUD.length; k++) {
  const raw = stand(k);
  const voor = new Set(raw.done);
  const st = lezen(raw);
  for (const id of voor) if (!st.done.has(id) || !stepDone(idx(id), (x) => st.done.has(x), st.mp)) verloren++;
  // wat de oude save nog voor zich had: de nieuwe stappen na zijn plek horen nog te komen; de stappen ervoor zijn gedaan
  const maxPos = k ? Math.max(...OUD.slice(0, k).map((id) => legacyPos(id))) : -1;
  for (const id of NIEUW) {
    const verwacht = legacyPos(id) < maxPos; // een latere stap is gedaan: de nieuwe stap telt als gedaan (zoals N1 tot en met N8 in ronde 4)
    if (verwacht !== st.done.has(id)) mist++;
  }
  const seen = new Set();
  let guard = 0, s = volgende(st);
  while (s && !s.end && guard++ < STEPS.length + 5) {
    if (seen.has(s.id) || st.done.has(s.id)) { vast++; break; }
    seen.add(s.id);
    if (OUD.indexOf(s.id) >= 0 && OUD.indexOf(s.id) < k) terug++;           // nooit iets wat de oude save al deed
    if (!NIEUW.includes(s.id) && OUD.indexOf(s.id) < 0) dubbel++;           // (stappen van andere hoofdstukken: hier geen oordeel)
    st.done.add(s.id);
    if (s.kind === 'mission') st.passed.add(missionIndexOf(s.mission));
    s = volgende(st);
  }
  if (!(s && s.end !== undefined)) vast++;
  // alles wat de oude save nog niet had in de stappen van het slot, is aan bod gekomen of telde als gedaan (N6 en de andere stappen van H4 tot en met H10 hebben hun eigen regels)
  for (const id of OUD.slice(k)) if (LIJN.includes(id) && !st.done.has(id)) mist++;
}
ok(verloren === 0, 'een oude save raakt niets kwijt: elke gedane stap blijft gedaan', verloren);
ok(vast === 0, 'elke oude save speelt door tot het einde zonder vast te lopen', vast);
ok(terug === 0, 'een oude save krijgt nooit een stap te spelen die hij al deed', terug);
ok(mist === 0, 'de nieuwe stappen tellen als gedaan als de oude save er al voorbij was, en blijven open als hij er nog voor stond', mist);

// --- vaste standen
const migreert = (laatste) => chapterLineMigrate(stand(OUD.indexOf(laatste) + 1).done, [], stand(OUD.indexOf(laatste) + 1).mp).sort().join();
ok(migreert('M03') === '', 'een oude save na M03 heeft van de lijn nog niets voorbij');
ok(migreert('M06') === 'h12-henk,h12-hoving', 'na M06 (de kraak) tellen het plan bij Henk en het bezoek aan mevrouw Hoving als gedaan: ze waren al voorbij; het afscheid in Oudwoude (canon 11-12) komt nu');
ok(migreert('M08') === 'h12-henk,h12-hoving,h16-oudwoude', 'na M08 zijn de inschrijving en de appjes van Mem nog niet voorbij (de eerste stap erna is nog niet gedaan)');
ok(migreert('N10').includes('h11-mem') && migreert('N10').includes('h11-inschrijving'), 'na N10 (een stap na M08 in de oude volgorde) zijn de appjes van Mem en de inschrijving voorbij');
ok(!migreert('M13').includes('K3') && !migreert('M14').includes('h13-bankje') && migreert('T3').includes('h13-bankje'), 'een activiteit blijft open tot een latere stap uit de oude volgorde gedaan is (K3 na M13, het bankje na T3)');
{
  // vooruit gespeeld: M14 is gehaald terwijl K3 (de nacht in het havenkantoor) nog openstond: K3 telt dan als gedaan (de bestaande regel van storyarc.js stepDone)
  const st = stand(OUD.indexOf('M13') + 1);
  st.done.add('M14'); st.passed.add(missionIndexOf(STEP_BY_ID.get('M14').mission));
  ok(stepDone(idx('K3'), (x) => st.done.has(x), st.mp), 'een missie die vooruit gespeeld is maakt de activiteit ervoor moot (K3 na een vooruit gespeelde M14)');
}
ok(migreert('E').includes('h16-oudwoude') && migreert('E').includes('h15-brief'), 'een oude save aan het einde van het slot slaat het afscheid en de brief over (de oude herinnering geldt)');
ok(!migreert('M04').includes('h16-oudwoude') && migreert('F5').includes('h16-oudwoude'), 'het afscheid in Oudwoude volgt M06 (canon 11-12): een oude save voor M06 krijgt het nog, een save na het slot niet meer');
ok(!migreert('F5').includes('h16-vrijdag') && migreert('E').includes('h16-vrijdag') && migreert('E').includes('h16-bankje'), 'de speelbare epiloog: een oude save na F5 speelt hem nog, een save na E slaat hem over');
{
  const st = lezen(stand(OUD.indexOf('M12') + 1));
  const nx = volgende(st);
  ok(!st.done.has(nx.id) && !NIEUW.includes(nx.id), 'een oude save na M12 gaat gewoon door met een stap die hij nog niet deed (de volgende in de nieuwe volgorde)', nx.id);
}

// --- geen geld, geen ontgrendeling, geen mijlpaalvlag door de nieuwe stappen
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M20') + 1));
  const voorbij = NIEUW.filter((id) => legacyPos(id) < legacyPos('M20'));
  ok(milestoneFlagsForDone(new Set([...tot, ...voorbij])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
  ok(!milestoneFlagsForDone(new Set(OUD.slice(0, OUD.indexOf('M06') + 1))).includes('wagen:menu'), 'een oude save na M06 krijgt het menu van de wagen (M08) niet te vroeg, ook al staat M06 nu achter M08');
  ok(milestoneFlagsForDone(new Set(OUD.slice(0, OUD.indexOf('M20') + 1))).includes('wagen:menu') && milestoneFlagsForDone(new Set(OUD.slice(0, OUD.indexOf('M20') + 1))).includes('wagen:stek'), 'een oude save na M20 heeft de mijlpalen van wat hij deed');
}

// --- de lijn zelf: de stappen van de oude volgorde die voor de nieuwe lijn bij elkaar horen
ok(STEPS.filter((s) => s.kind === 'mission').map((s) => s.id).slice(-22).join() === 'M07,M08,M04,M06,M11,M13,M14,M16,M17,M18,M19,M20,M21,M22,M23,M24,M25,M26,M27,M28,M29,M30', 'de missies van het slot staan in de volgorde van de lijn');

console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_h11h16_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
