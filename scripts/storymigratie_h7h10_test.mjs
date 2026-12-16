// Migratie van de hoofdstuklijn H7 tot en met H10 (28-11, #1375 #1376 #1377 #1371 #1372): een oude save van vóór de nieuwe volgorde (de dienst, het water, de lucht en
// de stad reageert; de stappen N6, N7, N11, N12, D1 tot en met D3, K2, M12, M15, J4, N9 en J6 staan nu in hun hoofdstuk, M13 tot en met M19 volgen daarna)
// en de vijf nieuwe stappen h7-wijziging, h8-rubberboot, h10-lamp, h10-euroborg en h10-bestelling.
// Wat hier vastligt (zelfde regels als scripts/storymigratie_eerste_uur_test.mjs; nooit een bestaande migratie wijzigen, de stappen volgen de ADDED_STEPS-aanpak
// van storyarc.js plus `mootAfter`):
//   - een oude save raakt nooit iets kwijt: alles wat hij deed telt nog als gedaan
//   - een oude save wordt nooit teruggezet naar iets wat hij al deed, en loopt nooit vast: spelen tot het einde bereikt het einde
//   - een activiteit die de oude save nog voor zich had, blijft open (ook al staat zijn opvolger in de nieuwe volgorde eerder); een activiteit die hij al
//     voorbij was, telt als gedaan (zonder beloning, kosten of vlag)
//   - de nieuwe stappen geven geen geld, geen ontgrendeling en geen mijlpaalvlag
// node scripts/storymigratie_h7h10_test.mjs
import fs from 'node:fs';
import { SKIP_HOGELAND, HOGELAND_NIEUW } from './lib/hogeland_nieuw.mjs';
import { isAgentStep } from './lib/agent_stappen.mjs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, passedBetweenSteps, chapterLineMigrate } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));

// de tien stappen van de Waddenkust (29-11, #1381) staan na L2; hun eigen migratietest is scripts/storymigratie_wadden_test.mjs
const WADDEN = ['h9-pont', 'h9-kip', 'h9-afslag', 'h9-zandbank', 'h9-reddingspost', 'h9-wadgids', 'h9-zeehonden', 'h9-dijkgraaf', 'h9-veer', 'h9-vogelhut'];
const NIEUW = ['h7-wijziging', 'h8-rubberboot', 'h10-lamp', 'h10-euroborg', 'h10-bestelling'];

// de volgorde van de stappen in de laatste uitgebrachte versie (v0.66.0, vóór de hoofdstuklijn; J1 stond tussen M12 en M13): daar komen de oude saves vandaan
import { ORDER as U40_ORDER } from '../game/js/u40_kennismaking_data.js';
const OUD = 'M00 M01 M02 N1 N2 N3 N4 W1 M03 M04 M05 M06 M07 M08 N10 N8 T1 M09 N5 K1 M10 A1 N11 N12 N6 N7 T2 M11 K2 M12 J1 M13 K3 M14 J2 W2 T3 M15 M16 A2 J3 M17 J4 M18 N9 J5 M19 J6 V1 V2 V3 T4 M20 M21 F1 M22 F2 M23 M24 M25 M26 F3 F4 F5 E M27 M28 M29 T5 M30 F6'.split(' ');
ok(new Set(OUD).size === OUD.length && OUD.every((id) => STEP_BY_ID.has(id)) && STEPS.filter((s) => !OUD.includes(s.id) && !HOGELAND_NIEUW.includes(s.id) && !isAgentStep(s.id) && !s.id.startsWith('h9-')).map((s) => s.id).sort().join() === ['h1-vismarkt', 'h2-scooters', 'h2-bon', 'h3-omroeper', 'h3-bert', 'h3-kiezelweek', 'h3-koos', 'h3-fiets', 'h3-borrel', 'h3-concierge', 'h3-plantsoen', 'h3-euroborg', 'h3-oosterhaven', 'h4-beheer', 'h4-aaltje', 'h5-mand', 'h6-bord', 'D1', 'D2', 'D3', 'Z1', 'Z2', 'Z3', 'L1', 'L2', 'h11-mem', 'h11-inschrijving', 'h12-hoving', 'h12-henk', 'h13-bankje', 'h14-perron', 'h15-horloge', 'h15-jas', 'h15-brief', 'h16-oudwoude', 'h16-vrijdag', 'h16-bankje', ...NIEUW].sort().join(), 'elke stap van de uitgebrachte versie bestaat nog, precies één keer; nieuw sinds toen zijn alleen de stappen van H1 tot en met H3 en H4 tot en met H6, de vervoersstappen D1 tot en met D3, de stappen van water (Z1 tot en met Z3) en lucht (L1, L2) en de vijf van deze ronde');

// --- de nieuwe volgorde van H7 tot en met H10
const rij = STEPS.map((s) => s.id).filter((id) => !HOGELAND_NIEUW.includes(id) && !isAgentStep(id) && !id.startsWith('h9-'));
const stuk = (van, tot) => rij.slice(rij.indexOf(van), rij.indexOf(tot) + 1).join();
ok(stuk('V3', 'L2') === 'V3,N11,N7,D1,D2,h7-wijziging,D3,K2,Z1,Z2,Z3,h8-rubberboot,M12,M15,L1,L2', 'H7, H8 en H9 staan in hun volgorde (N6 en T2 staan sinds H4 tot en met H6 in H4; de dienst volgt N11 en N7, de stuurles in de rubberboot volgt de stappen van water na K2, de ballon L1 en L2 volgt M15)', stuk('V3', 'L2'));
ok(stuk('J4', 'h10-bestelling') === 'J4,N9,h10-lamp,N12,J6,h10-euroborg,h10-bestelling', 'H10 staat in zijn volgorde (de kermisrit A2 blijft bij M16: het v:1-tussenstuk)', stuk('J4', 'h10-bestelling'));
ok(stuk('M13', 'M19') === 'M13,K3,M14,J2,W2,h13-bankje,T3,M16,A2,M17,M18,J5,M19', 'M13 tot en met M19 volgen daarna in hun oude onderlinge volgorde', stuk('M13', 'M19'));
ok(NIEUW.every((id) => ADDED_STEPS.includes(id) && idx(id) >= 0), 'de vijf nieuwe stappen zijn toegevoegde stappen (ADDED_STEPS)');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.goal.type === 'reis' && s.goal.scene === id && s.scenes.includes(id) && s.lead && s.lead[1].length > 2; }), 'de nieuwe stappen zijn reisstappen zonder beloning, kosten of ontgrendeling, met een lead');
ok(NIEUW.every((id) => script.scenes.some((q) => q.id === id && q.step === id && q.lines.length >= 10)), 'elke nieuwe stap heeft zijn scène in script.json (bron: docs/verhaal/nieuw/09-script-h7h10.md)');
ok(STEPS.every((s) => !s.mootAfter || idx(s.mootAfter) > idx(s.id)), 'mootAfter wijst altijd naar een latere stap');
ok(['N7', 'D1', 'D2', 'D3', 'h7-wijziging'].every((id) => STEP_BY_ID.get(id).mootAfter === 'M11') && STEP_BY_ID.get('K2').mootAfter === 'M12' && STEP_BY_ID.get('J4').mootAfter === 'M18' && STEP_BY_ID.get('N9').mootAfter === 'J5' && STEP_BY_ID.get('J6').mootAfter === 'T4' && STEP_BY_ID.get('N12').mootAfter === 'M13' && STEP_BY_ID.get('N12').lateMove === true && ['L1', 'L2'].every((id) => STEP_BY_ID.get(id).mootAfter === 'M17'), 'de verplaatste activiteiten kennen hun mootAfter (de uitgebrachte opvolger), N12 is een lateMove');

const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  for (const id of chapterLineMigrate(done, [], (i) => passed.has(i))) done.add(id); // een oude save wordt bij het laden één keer in de oude volgorde gelezen (storyarc.js chapterLineMigrate, H11 tot en met H16)
  return { done, mp: (i) => passed.has(i), passed };
};
const volgende = (st) => nextStoryStep((id) => st.done.has(id), st.mp, () => true, SKIP_HOGELAND);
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

// 2. waar een oude save op uitkomt (de volgende stap), per stand in de oude volgorde
const na = (laatste) => volgende(stand(OUD.indexOf(laatste) + 1)).id;
const VERWACHT = [
  ['A1', 'T2', 'een save na A1 krijgt eerst de bus naar Zoutkamp (T2, sinds H4 voor M10 gezet), daarna het water en de voetbalaanloop; N11 volgt daarna'],
  ['N11', 'T2', 'na N11: T2 staat nog open (N6 en N7 zijn gedaan of blijven, de dienst volgt na de voetbalaanloop)'],
  ['N12', 'T2', 'een save die N12 al deed krijgt T2 nog: N12 telt als lateMove niet mee als bewijs voor wat hij oversloeg'],
  ['N6', 'T2', 'na N6 de bus naar Zoutkamp (T2)'],
  ['N7', 'T2', 'na N7 nog de bus naar Zoutkamp (T2): de dienst (nieuw) komt daarna'],
  ['T2', 'V1', 'een save na T2 (de bus naar Zoutkamp) krijgt de voetbalaanloop (V1) en daarna de dienst (D1 tot en met D3 en de wijziging, nieuw)'],
  ['M11', 'K2', 'na M11 de kade (K2)'],
  ['K2', 'Z1', 'na K2 de stappen van water (Z1 tot en met Z3), dan de stuurles in de rubberboot (nieuw)'],
  ['M12', 'M15', 'na M12 het graan (M15); de ballon (L1, L2) volgt daarna'],
  ['M13', 'M15', 'een save die M13 al deed krijgt M15 nog te spelen (de lucht staat vóór H13): een missie die hij nog niet haalde'],
  ['M15', 'L1', 'na M15 de ballon (L1, L2 van Lucht), dan de dubbele date (J4) die hij nog voor zich had'],
  ['M17', 'J4', 'een oude save na M17 krijgt de dubbele date (J4) nog: hij stond in de oude volgorde achter M17'],
  ['M18', 'N9', 'na M18 de nacht op een dijk (N9) die nog voor hem lag'],
  ['N9', 'J6', 'na N9 Beppe aan de deur (J6); de lamp en de wielklem tellen niet meer (M13 tot en met M18 zijn gedaan)'],
  ['J6', 'T4', 'na J6 volgt T4: de voetbalstappen (V1 tot en met V3) tellen als gedaan voor een save voorbij M11, net als de Euroborg en de bestelling'],
  ['V1', 'T4', 'voorbij V1 geen nieuwe stappen meer open'],
  ['T4', 'M20', 'voorbij T4 staan alle nieuwe stappen van H7 tot en met H10 achter hem: M20 is de volgende'],
];
for (const [laatste, verwacht, naam] of VERWACHT) ok(na(laatste) === verwacht, naam, `${laatste} -> ${na(laatste)}`);

// 2b. een save na N7 die ook T2 speelt: de voetbalaanloop, daarna de dienst (nieuw), dan M11
{
  const st = stand(OUD.indexOf('N7') + 1);
  const gezien = [];
  for (let q = volgende(st), g = 0; q && q.id !== 'K2' && g++ < 40; q = volgende(st)) { gezien.push(q.id); voltooi(st, q); }
  ok(gezien.join() === 'T2,V1,h6-bord,V2,V3,D1,D2,h7-wijziging,D3', 'een save na N7 speelt T2, de voetbalaanloop, de dienst en M11 in die volgorde', gezien.join());
}

// 3. een missie die vooruit gespeeld is (de speler pakte M12 al in de wereld) maakt de activiteiten ervoor moot; M12 zelf is gedaan
{
  const st = stand(OUD.indexOf('N6') + 1);
  voltooi(st, STEP_BY_ID.get('M12'));
  ok(volgende(st).id === 'M15' && !st.done.has('M11'), 'M12 vooruit gespeeld: de activiteiten ervoor (N7, D1 tot en met D3, de wijziging, T2) tellen als moot, M11 blijft open (hij staat sinds H13 achteraan; M15 in H9 is de volgende)', volgende(st).id);
}

// 4. geen geld, geen ontgrendeling, geen mijlpaalvlag door de nieuwe stappen
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('J6') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...NIEUW])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
}

// 5. het v:1-tussenstuk (passedBetweenSteps): A2 staat nog bij M16 en A1 bij de oogst, dus een v:1-save krijgt dezelfde uitkomst als vóór deze ronde
for (const laatste of ['M10', 'N6', 'M12', 'M16']) {
  const st = stand(OUD.indexOf(laatste) + 1);
  ok(!passedBetweenSteps(st.done, st.mp).includes('A2'), `een v:1-save na ${laatste} heeft de kermisrit (A2) nog voor zich`, passedBetweenSteps(st.done, st.mp).join());
}
{
  const st = stand(OUD.indexOf('M17') + 1);
  ok(passedBetweenSteps(st.done, st.mp).includes('A2') && passedBetweenSteps(st.done, st.mp).includes('A1'), 'een v:1-save na M17 heeft A1 en A2 al voorbij (geen terugspringen)', passedBetweenSteps(st.done, st.mp).join());
}

// 6. een nieuw spel speelt alle nieuwe stappen, in de volgorde van de hoofdstukken
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const gezien = [];
  for (let s = volgende(st), g = 0; s && !s.end && g++ < STEPS.length + 5; s = volgende(st)) { gezien.push(s.id); voltooi(st, s); }
  ok(NIEUW.every((id) => gezien.includes(id)) && gezien.join() === STEPS.map((s) => s.id).filter((id) => !HOGELAND_NIEUW.includes(id) && !isAgentStep(id)).join(), 'een nieuw spel loopt door alle stappen in de volgorde van de lijst, de vijf nieuwe stappen inbegrepen', gezien.length);
}

console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_h7h10_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
