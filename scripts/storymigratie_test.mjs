// Migratie van de nieuwe stappen N1 tot en met N12 (ronde 4 en 5): een oude save kent ze niet. Een oude save voorbij het invoegpunt herhaalt ze niet
// (een latere missie is gehaald, dus ze tellen als gedaan, zonder beloning), een oude save ervoor krijgt ze te spelen; missie-ID's en volgorde
// blijven stabiel; de stappen geven geen geld of vlaggen. node scripts/storymigratie_test.mjs
import { SKIP_HOGELAND, HOGELAND_NIEUW } from './lib/hogeland_nieuw.mjs';
import { STEPS, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, passedBetweenSteps } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { oudeVolgorde } from './lib/oude_volgorde.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);

ok([...ADDED_STEPS].filter((id) => /^N/.test(id)).sort((a, b) => a.slice(1) - b.slice(1)).join() === 'N1,N2,N3,N4,N5,N6,N7,N8,N9,N10,N11,N12', 'twaalf nieuwe stappen N');
ok([...ADDED_STEPS].filter((id) => /^J/.test(id)).sort().join() === 'J1,J2,J3,J4,J5,J6', 'zes nieuwe stappen J (Jelle en de romantiek)');
ok(ADDED_STEPS.filter((id) => /^F/.test(id)).join() === 'F1,F2,F3,F4,F5,F6', 'zes slotstappen F1 tot en met F6 (verhaal-eind)');
{ const m = STEPS.filter((s) => s.kind === 'mission').map((s) => s.id); const lijn = ['M07', 'M08', 'M04', 'M06', 'M11', 'M13', 'M14', 'M16', 'M17', 'M18', 'M19', 'M20', 'M21', 'M22', 'M23', 'M24', 'M25', 'M26', 'M27', 'M28', 'M29', 'M30']; ok(m.length === 30 && m.slice(0, 4).join() === 'M01,M02,M03,M05' && m.slice(-lijn.length).join() === lijn.join(), 'de dertig missies staan in de volgorde van de hoofdstuklijn (28-11): H1 tot en met H3 eerst, H11 tot en met H16 en het slot achteraan'); }
// hoofdstuklijn 28-11: N1 tot en met W1 staan voor M02 (H1 voor H2), N10 en N8 in H3 voor M04 en M06
ok(idx('N1') < idx('M02') && idx('M02') < idx('N4') && idx('N4') < idx('M03') && idx('M05') < idx('N10') && idx('N8') < idx('M04') && idx('N8') < idx('T1') && idx('N5') < idx('M10') && idx('T2') < idx('N6') && idx('N6') < idx('N5') && idx('N10') < idx('N8') && idx('A1') < idx('N11') && idx('N11') < idx('N7') && idx('N6') < idx('N11') && idx('M15') < idx('N9') && idx('N9') < idx('N12') && idx('N12') < idx('M13'), 'de stappen staan op hun invoegpunt (28-11: N6 in H4, N11 en N7 voor de dienst in H7, N9 en N12 in H10 vóór M13)');
ok(ADDED_STEPS.every((id) => { const s = STEPS.find((x) => x.id === id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && (!s.unlocks || ['D2', 'L1', 'Z1', 'Z2'].includes(id)); }), 'elke nieuwe stap is een activiteit zonder beloning, kosten of vlag (alleen D2 zet de vlag vervoer, L1 de vlag ballon en Z1 en Z2 de vlaggen water en binnenvaart: een oude save heeft ze niet, dus krijgt de terugblik, vervoer.js, airstory.js en boatcareer.js)');

// een save van vóór de epic: alleen de oude stappen gedaan
const OUD = oudeVolgorde(STEPS).filter((s) => !ADDED_STEPS.includes(s.id));
const saveTot = (laatste) => {
  const k = OUD.findIndex((s) => s.id === laatste);
  const done = new Set(OUD.slice(0, k + 1).map((s) => s.id));
  const passed = new Set([...done].map((id) => STEPS.find((s) => s.id === id)).filter((s) => s && s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  return { done, mp: (i) => passed.has(i) };
};
const huidige = (laatste, extra = []) => { const s = saveTot(laatste); for (const id of extra) s.done.add(id); return nextStoryStep((id) => s.done.has(id), s.mp, () => false, SKIP_HOGELAND); };

ok(huidige('M02').id === 'N3', 'een oude save vóór M03 krijgt de nieuwe stappen te spelen (eerst N3, de soep bij Beppe staat sinds #1368 direct na M01)', huidige('M02').id);
ok(huidige('M03').id === 'h3-omroeper', 'een oude save voorbij M03 herhaalt N1 tot en met N4 niet (de nieuwe H3-stappen volgen)', huidige('M03').id);
const sT = saveTot('M03');
ok(['N1', 'N2', 'N3', 'N4'].every((id) => stepDone(idx(id), (x) => sT.done.has(x), sT.mp)), 'ze tellen als gedaan (geen blokkade)');
ok(huidige('M08').id === 'N10', 'een oude save na M08 krijgt het terras (N10) en dan de avond bij Oma (N8) nog te spelen', huidige('M08').id);
// H4 tot en met H6 (28-11): T2 en N6 staan nu in H4 vóór M10; een oude save voorbij M10 had ze nog voor zich en speelt ze, daarna blijft het tussenstuk A1 open
ok(huidige('T1').id === 'M09' && huidige('M10').id === 'T2' && huidige('M10', ['T2', 'N6']).id === 'A1' && stepDone(idx('J3'), (x) => saveTot('M10').done.has(x), saveTot('M10').mp), 'voorbij T1 en M10: geen herhaling, de bus naar Zoutkamp en het water zijn er nog, de koffie bij de ouders van Tessa (J3, nu in H5 vóór M10) telt als gedaan, daarna blijft het tussenstuk A1 open', `${huidige('T1').id} ${huidige('M10').id} ${huidige('M10', ['T2', 'N6']).id}`);
const s9 = saveTot('M09');
ok(!stepDone(idx('N5'), (x) => s9.done.has(x), s9.mp) && huidige('M09', ['K1']).id !== 'M10' && huidige('M09', ['K1', 'h4-beheer', 'T2', 'N6']).id === 'N5', 'vóór M10 komt de boerderij (N5) nog');
const sA1 = saveTot('A1');
ok(huidige('A1').id === 'T2' && huidige('A1', ['T2', 'N6']).id === 'V1' && huidige('A1', ['T2', 'N6', 'V1', 'h6-bord', 'V2', 'V3', 'h6x-training', 'h6x-oefenduel', 'h6x-folders', 'h6x-kantine', 'h6x-bekerduel']).id === 'N11', 'na A1 volgen de bus naar Zoutkamp en het water (H4, nu eerder in de lijn), de voetbalaanloop van H6 (nu direct na A1) en dan N11, N12 en N7', `${huidige('A1').id} ${huidige('A1', ['T2', 'N6']).id}`);
const sM11 = saveTot('M11');
ok(['N5', 'N6', 'N7', 'N8', 'N10', 'N11'].every((id) => stepDone(idx(id), (x) => sM11.done.has(x), sM11.mp)), 'een save voorbij M11 heeft de akte-2-stappen als gedaan (N12 hoort sinds 28-11 bij H10 en blijft open: een stap die hij nooit zag)');
// F6 (de kaart, overgang naar het eindspel) volgt op M30: een oude, uitgespeelde save heeft hem nog niet gezien en krijgt hem als enige te spelen
ok(huidige('M30') && huidige('M30').id === 'F6', 'een uitgespeelde oude save krijgt alleen het slot F6 nog te spelen', String(huidige('M30') && huidige('M30').id));
{
  const k = idx('F6');
  const sF = saveTot('M30');
  const klaar = new Set([...sF.done, 'F6']);
  ok(!stepDone(k, (x) => sF.done.has(x), sF.mp) && stepDone(k, (x) => klaar.has(x), sF.mp) && nextStoryStep((x) => klaar.has(x), sF.mp, () => false).end !== undefined, 'na F6 is de oude save uitgespeeld');
}
// de slotstappen F1 tot en met F5
ok(idx('M21') < idx('F1') && idx('F1') < idx('M22') && idx('M22') < idx('F2') && idx('F2') < idx('M23') && idx('M26') < idx('F3') && idx('F3') < idx('F4') && idx('F4') < idx('F5') && idx('F5') < idx('E') && idx('M30') < idx('F6'), 'F1 tot en met F6 staan op hun invoegpunt');
ok(huidige('M21').id === 'F1', 'een oude save vóór M22 krijgt de ontdekking van de wagen (F1) te spelen', huidige('M21').id);
ok(huidige('M22').id === 'h15-horloge' && huidige('M23').id === 'M24', 'voorbij M22 komt F2 nog, voorbij M23 niet meer', `${huidige('M22').id} ${huidige('M23').id}`);
ok(huidige('M26').id === 'F3', 'een oude save die M26 net haalde krijgt de verzoening en de avond (F3 tot en met F5) nog te spelen', huidige('M26').id);
ok(!/^F/.test(String(huidige('E').id)), 'voorbij E geen herhaling van F3 tot en met F5', String(huidige('E').id));
ok(milestoneFlagsForDone(new Set(['M00', 'F1'])).join() === 'wagen:idee,wagen:menu,wagen:stek,wagen:team' && !milestoneFlagsForDone(new Set(['M21', 'F1'])).includes('wagen:naam'), 'F1 geeft geen wagen-vlag: de naam komt pas met het luik (M22)');

// de nacht op een dijk (N9, akte 4): een oude save voor M19 speelt hem, een save voorbij M19 niet
ok(huidige('M18').id === 'N9', 'een oude save na M18 (de voetbalaanloop van H6 staat nu eerder in de lijn en telt als gedaan) krijgt de nacht op een dijk (N9) nog te spelen', huidige('M18').id);
ok(huidige('M19').id === 'J6' && huidige('M17').id === 'J4', 'voorbij M19 geen herhaling van N9 (de volgende is J6 van Jelle), vóór M18 volgt J4', `${huidige('M19').id} ${huidige('M17').id}`);
const s19 = saveTot('M19');
ok(stepDone(idx('N9'), (x) => s19.done.has(x), s19.mp), 'N9 telt als gedaan voor een save voorbij M19 (geen blokkade)');
ok(milestoneFlagsForDone(new Set(['M00', 'N10', 'N11', 'N12'])).join() === 'wagen:idee' && milestoneFlagsForDone(new Set(['M00', 'N9'])).join() === 'wagen:idee', 'N9 en N10 tot en met N12 geven alleen de vlaggen van de stappen ervoor (het menu M08 en de stek M13 staan sinds H11 en H13 erachter), nooit een eigen vlag');

// geen dubbele beloning: de mijlpaalvlaggen en het tussenstuk reageren niet op de nieuwe stappen
ok(milestoneFlagsForDone(new Set(['M00', 'N1', 'N2'])).join() === 'wagen:idee', 'de nieuwe stappen geven geen wagen-vlaggen');
ok(passedBetweenSteps(new Set(OUD.slice(0, OUD.findIndex((s) => s.id === 'M11') + 1).map((s) => s.id)), () => false).includes('A1'), 'het v:1-tussenstuk leest een oude save in de oude volgorde (A1 gaat dicht na M11; T2 staat sinds H4 vóór A1)');

console.log(`storymigratie_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
