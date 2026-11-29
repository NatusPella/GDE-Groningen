// Migratie van de hoofdstuklijn H4 tot en met H6 (28-11, #1382 #1373 #1374, #1385 #1386): T1, M09, K1, T2, N6 en N5 staan nu bij elkaar in H4, J3, M10 en A1 in H5 en de voetbalaanloop V1 tot en met V3 in H6,
// met vier nieuwe stappen (h4-beheer, h4-aaltje, h5-mand, h6-bord). Een oude save raakt niets kwijt, loopt nooit vast en speelt niets opnieuw: wat hij nog voor zich had speelt hij, wat hij voorbij
// was telt als gedaan (zonder beloning, kosten of vlag). De regels staan in storyarc.js stepDone (mootAfter, mootNot, mootBoth) en passedBetweenSteps (passedFrom).
// node scripts/storymigratie_h4h6_test.mjs
import fs from 'node:fs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, passedBetweenSteps } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { SKIP_HOGELAND, HOGELAND_NIEUW } from './lib/hogeland_nieuw.mjs';
import { isAgentStep } from './lib/agent_stappen.mjs';
import { oudeVolgorde } from './lib/oude_volgorde.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const sceneOf = (id) => script.scenes.find((q) => q.id === id);

const NIEUW = ['h4-beheer', 'h4-aaltje', 'h5-mand', 'h6-bord'];
const NIEUW_H1H3 = ['h1-vismarkt', 'h2-scooters', 'h2-bon', 'h3-omroeper', 'h3-bert', 'h3-kiezelweek'];

// --- de nieuwe volgorde
const BLOK = 'T1,M09,K1,h4-beheer,T2,N6,N5,h4-aaltje,h5-mand,J3,M10,A1,V1,h6-bord,V2,V3';
ok(STEPS.slice(idx('T1'), idx('V3') + 1).map((s) => s.id).filter((id) => !HOGELAND_NIEUW.includes(id) && !isAgentStep(id)).join() === BLOK, 'H4 tot en met H6 staan in de volgorde van de hoofdstuklijn', STEPS.slice(idx('T1'), idx('V3') + 1).map((s) => s.id).join());
ok(NIEUW.every((id) => ADDED_STEPS.includes(id)), 'de vier nieuwe stappen zijn toegevoegde stappen (ADDED_STEPS)');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.scenes.includes(id) && s.lead && s.lead[1].length > 20 && s.mootAfter; }), 'elke nieuwe stap is een activiteit met een scène en een lead, zonder beloning, kosten of vlag, met mootAfter');
ok(NIEUW.filter((id) => STEP_BY_ID.get(id).goal.type === 'reis').every((id) => STEP_BY_ID.get(id).goal.scene === id) && STEP_BY_ID.get('h5-mand').goal.type === 'home' && STEP_BY_ID.get('h5-mand').homeScene.id === 'h5-mand', 'de nieuwe stappen spelen hun scène bij aankomst (h5-mand in de flat)');
ok(NIEUW.every((id) => { const sc = sceneOf(id); return sc && sc.step === id && sc.lines.length >= 9; }), 'elke nieuwe stap heeft zijn scène in script.json (bron: 09-script-h4h6.md)');
ok(sceneOf('V2') && sceneOf('V2').step === 'V2' && STEP_BY_ID.get('V2').scenes.includes('V2') && STEP_BY_ID.get('V2').goal.scene === 'V2', 'V2 (de eerste training) speelt zijn scène bij aankomst in Veendam');
ok(['T1', 'K1', 'T2', 'N6', 'N5', 'J3', 'A1', 'V1', 'V2', 'V3', ...NIEUW].every((id) => STEP_BY_ID.get(id).mootAfter && idx(STEP_BY_ID.get(id).mootAfter) > idx(id)), 'de verplaatste en nieuwe stappen kennen hun mootAfter, een latere stap');
// Tammo kort (hooguit 8 woorden), geen datum in de nieuwe scènes
ok([...NIEUW, 'V2'].every((id) => sceneOf(id).lines.filter((l) => l.who === 'T' || l.speaker === 'Tammo').every((l) => l.text.split(/\s+/).length <= 8)), 'Tammo praat kort in de nieuwe scènes (hooguit 8 woorden)');
ok([...NIEUW, 'V2'].every((id) => !/\b\d{1,2} (augustus|september)\b|\b\d{1,2}-\d{1,2}\b/.test(JSON.stringify(sceneOf(id)))), 'de nieuwe scènes tonen geen datum');

// --- een oude save: de oude volgorde, zonder de stappen die er toen nog niet waren
const VERPLAATST_H1H3 = ['M02', 'N1', 'N2', 'N3', 'N4', 'W1', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'N10', 'N8', 'J1'];
const KOP_OUD = ['M00', 'M01', 'M02', 'N1', 'N2', 'N3', 'N4', 'W1', 'M03', 'M04', 'M05', 'M06', 'M07', 'M08', 'N10', 'N8'];
const REST = oudeVolgorde(STEPS).map((s) => s.id).filter((id) => !NIEUW_H1H3.includes(id) && !NIEUW.includes(id) && !VERPLAATST_H1H3.includes(id) && !/^(h(4|11|12)y|h(5|6|12)d|d\d+x|dlx)-/.test(id) && id !== 'M00' && id !== 'M01');
const OUD = [...KOP_OUD, ...REST];
OUD.splice(OUD.indexOf('M13'), 0, 'J1');
ok(OUD.length === STEPS.length - NIEUW_H1H3.length - NIEUW.length - STEPS.filter((s) => /^(h(4|11|12)y|h(5|6|12)d|d\d+x|dlx)-/.test(s.id)).length && new Set(OUD).size === OUD.length && OUD.every((id) => STEP_BY_ID.has(id)), 'de oude volgorde bevat elke oude stap precies één keer', OUD.length);
ok(OUD.indexOf('T2') > OUD.indexOf('A1') && OUD.indexOf('V1') > OUD.indexOf('M19') && OUD.indexOf('N5') < OUD.indexOf('K1'), 'de oude volgorde is die van vóór H4 tot en met H6 (T2 achter A1, V1 achter M19, N5 vóór K1)');

const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  return { done, mp: (i) => passed.has(i), passed };
};
const volgende = (st) => nextStoryStep((id) => st.done.has(id), st.mp, () => true, SKIP_HOGELAND);
const voltooi = (st, s) => { st.done.add(s.id); if (s.kind === 'mission') st.passed.add(missionIndexOf(s.mission)); };

// De drie wetten voor elke oude stand: niets kwijt, nooit vast, nooit terug. Ook als de missies M04, M06, M07 en M08 later in de lijn komen (hun hoofdstukken H11 en H12): dan zijn ze voor de oude saves
// "gedaan" terwijl ze achter het blok staan, en mogen ze het blok niet moot maken (mootNot).
function wetten(label) {
  let verloren = 0, vast = 0, terug = 0;
  for (let k = 0; k <= OUD.length; k++) {
    const st = stand(k);
    for (const id of OUD.slice(0, k)) if (!stepDone(idx(id), (x) => st.done.has(x), st.mp)) verloren++;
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
  ok(verloren === 0, `${label}: een oude save raakt niets kwijt`, verloren);
  ok(vast === 0, `${label}: elke oude save speelt door tot het einde zonder vast te lopen of een stap te herhalen`, vast);
  ok(terug === 0, `${label}: een oude save krijgt nooit een stap te spelen die hij al deed`, terug);
}
wetten('huidige volgorde');

// gerichte standen (huidige volgorde)
const na = (laatste, extra = []) => { const st = stand(OUD.indexOf(laatste) + 1); for (const id of extra) st.done.add(id); return volgende(st).id; };
ok(na('M08') === 'N10', 'een oude save na M08 heeft het terras (N10) en de avond bij Oma nog voor zich (H3)', na('M08'));
{
  const st = stand(OUD.indexOf('M08') + 1);
  for (const id of ['N10', 'h3-kiezelweek', 'N8', 'M04', 'M06']) st.done.add(id);
  ok(volgende(st).id === 'T1', 'een oude save die M08 haalde en de H3-stappen deed krijgt de trein naar Warffum (T1) nog: M07 en M08 maken hem niet moot');
}
ok(na('T1') === 'M09' && na('M09') === 'K1', 'na T1 de eieren van Geesje (M09), daarna het land achter de pastorie (K1)');
ok(['h4-beheer', 'T2', 'N6'].every((id) => na('M09', ['K1', ...['h4-beheer', 'T2', 'N6'].slice(0, ['h4-beheer', 'T2', 'N6'].indexOf(id))]) === id), 'een oude save na M09 speelt h4-beheer, T2 en N6 (de bus en het water staan sinds H4 vóór M10) en dan de hoeve (N5)');
ok(na('M09', ['K1', 'h4-beheer', 'T2', 'N6']) === 'N5', 'daarna de hoeve (N5): hij had hem nog voor zich');
ok(na('N5') === 'K1', 'een oude save na N5 (K1 stond toen achter N5) speelt K1 nog');
ok(na('N5', ['K1']) === 'h4-beheer', 'daarna het besluit op het dorpsplein (nieuw), want hij kende het niet');
ok(na('M10') === 'T2', 'een oude save na M10 speelt de bus naar Zoutkamp nog (T2 stond toen achter A1)', na('M10'));
ok(na('M10', ['T2', 'N6']) === 'A1', 'daarna de bietenoogst (A1): de koffie bij de ouders van Tessa (J3) en de nieuwe stappen van H4 en H5 tellen voor hem als gedaan', na('M10', ['T2', 'N6']));
{
  const st = stand(OUD.indexOf('M10') + 1);
  ok(['K1', 'N5', 'J3', ...NIEUW.filter((x) => x !== 'h6-bord')].every((id) => stepDone(idx(id), (x) => st.done.has(x), st.mp)), 'een save voorbij M10 heeft K1, N5, J3 en de nieuwe stappen van H4 en H5 als gedaan');
}
ok(na('A1', ['T2', 'N6']) === 'V1', 'een oude save na A1 krijgt de voetbalaanloop nog (V1 stond toen achter M19, nu direct na A1)');
ok(!['V1', 'V2', 'V3', 'h6-bord'].includes(na('M11')), 'een oude save voorbij M11 telt de voetbalaanloop (V1 tot en met V3) als gedaan', na('M11'));
ok(!['V1', 'V2', 'V3', 'h6-bord', 'J3'].includes(na('M18')), 'een oude save na M18 wordt niet teruggestuurd naar H5 of H6', na('M18'));

// J3 telt voor een save voorbij het nieuwe invoegpunt (M10) als gedaan: een oude save die hem nog voor zich had (stond bij M16) speelt hem niet meer (zonder beloning)
{
  const st = stand(OUD.indexOf('A2') + 1);
  ok(stepDone(idx('J3'), (x) => st.done.has(x), st.mp) && volgende(st).id !== 'J3', 'J3 is naar H5 verhuisd: een oude save na A2 heeft hem als gedaan (de luchtstappen L1 en L2 volgen)', volgende(st).id);
}
// N6 (achter T2): een oude save die T2 deed had N6 al voorbij, ook zonder dat N6 in zijn done-set stond (een save van voor ronde 4)
{
  const st = stand(OUD.indexOf('T2') + 1);
  for (const id of ['N6', 'N7', 'N11', 'N12', 'D1', 'D2', 'D3']) st.done.delete(id);   // een save van vóór ronde 4 en 5: hij kent die stappen niet
  ok(stepDone(idx('N6'), (x) => st.done.has(x), st.mp), 'N6 telt als gedaan voor een save voorbij T2 en M10 (mootBoth), ook zonder N6 in zijn done-set');
  const nieuw = new Set(['M00', 'M01', 'M02', 'M03', 'M05', 'T1', 'M09', 'K1', 'h4-beheer', 'T2']);
  ok(!stepDone(idx('N6'), (x) => nieuw.has(x), () => false), 'in een nieuw spel is N6 na T2 nog niet gedaan (het is dan zijn beurt)');
}

// --- dezelfde wetten als M04, M06, M07 en M08 achter het blok staan (hun hoofdstukken H11 en H12 volgen): STEPS wordt tijdelijk herordend
{
  const kopie = STEPS.slice();
  const weg = ['M04', 'M06', 'M07', 'M08'];
  const rest = STEPS.filter((s) => !weg.includes(s.id));
  const i = rest.findIndex((s) => s.id === 'N11');
  rest.splice(i, 0, ...weg.map((id) => STEP_BY_ID.get(id)));
  STEPS.splice(0, STEPS.length, ...rest);
  try {
    wetten('M04 tot en met M08 achter het blok');
    ok(na('M08', ['N10', 'h3-kiezelweek', 'N8', 'M04', 'M06']) === 'T1', 'ook dan krijgt een oude save na M08 de trein naar Warffum (T1) nog', na('M08', ['N10', 'h3-kiezelweek', 'N8', 'M04', 'M06']));
    ok(na('N5') === 'K1' && na('M10') === 'T2', 'ook dan: K1 en T2 blijven open waar de oude save ze nog voor zich had');
  } finally {
    STEPS.splice(0, STEPS.length, ...kopie);
  }
}

// --- geen geld, geen ontgrendeling, geen mijlpaalvlag door de nieuwe stappen
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M09') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...NIEUW])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
}
// --- het v:1-tussenstuk: A1 en V1 tot en met V3 sluiten voor een save die de oude plek voorbij is
{
  const st = stand(OUD.indexOf('M11') + 1);
  ok(passedBetweenSteps(st.done, st.mp).join() === 'A1,V1,V2,V3', 'een v:1-save voorbij M11 sluit A1 en de voetbalaanloop', passedBetweenSteps(st.done, st.mp).join());
  const voor = stand(OUD.indexOf('T2'));
  ok(!passedBetweenSteps(voor.done, voor.mp).includes('A1'), 'een v:1-save die T2 nog moet doen houdt A1 open');
}

console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_h4h6_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
