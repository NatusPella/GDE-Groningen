// Migratie van Hogeland en Veenkoloniën (29-11, #1382): negen nieuwe stappen (h5-ypie, h5-weer, h5-loonwerker, h5-oogstfeest, h6-scheids, h6-cafe, h7-toren, h14-kanaal, h14-terapel).
// Een save van vlak vóór deze stappen (de stand van origin/main op 28-11) raakt niets kwijt, loopt nooit vast en speelt niets opnieuw: wat hij nog voor zich had speelt hij
// (ook de nieuwe stappen), wat hij voorbij was telt als gedaan (zonder beloning, kosten of vlag). Regels: storyarc.js stepDone (mootAfter, mootNot).
// node scripts/storymigratie_hogeland_test.mjs
import fs from 'node:fs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { oudeVolgorde } from './lib/oude_volgorde.mjs';
import { HOGELAND_NIEUW } from './lib/hogeland_nieuw.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const sceneOf = (id) => script.scenes.find((q) => q.id === id);

// --- de nieuwe stappen en hun plek
ok(HOGELAND_NIEUW.every((id) => ADDED_STEPS.includes(id)), 'alle negen zijn toegevoegde stappen (ADDED_STEPS)');
ok(HOGELAND_NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.goal.type === 'reis' && s.goal.scene === id && s.scenes.includes(id) && s.lead && s.lead[1].length > 40; }), 'elke stap is een reisstap zonder beloning, kosten of ontgrendeling, met een lead en zijn scène');
ok(HOGELAND_NIEUW.every((id) => { const sc = sceneOf(id); return sc && sc.step === id && sc.lines.length >= 12; }), 'elke stap heeft zijn scène in script.json (bron: 09-script-hogeland.md, minstens twaalf regels)');
ok(idx('J3') < idx('h5-ypie') && idx('h5-ypie') < idx('h5-weer') && idx('h5-weer') < idx('M10') && idx('A1') < idx('h5-loonwerker') && idx('h5-loonwerker') < idx('h5-oogstfeest') && idx('h5-oogstfeest') < idx('V1'), 'H5: Ypie en Foppe voor M10, Eelko en Mintje na de bietenoogst, voor de voetbalaanloop');
ok(idx('h6-bord') < idx('h6-scheids') && idx('h6-scheids') < idx('V2') && idx('V3') < idx('h6-cafe') && idx('h6-cafe') < idx('N11'), 'H6: de scheidsrechter na het bord, het café na V3');
ok(idx('h7-wijziging') < idx('h7-toren') && idx('h14-perron') < idx('h14-kanaal') && idx('h14-kanaal') < idx('h14-terapel') && idx('h14-terapel') < idx('T4'), 'H7: de toren na de wijziging; H14: kanaal en Ter Apel tussen het perron en de bus naar Bourtange');
// elke naam hoogstens één keer ingeleid per scène: de nieuwe figuur krijgt een naamkaart in de regie van zijn eigen scène en de scène noemt hoogstens twee nieuwe namen
const FIGUUR = { 'h5-ypie': 'Ypie', 'h5-weer': 'Foppe', 'h5-loonwerker': 'Eelko', 'h5-oogstfeest': 'Mintje', 'h6-scheids': 'Marten', 'h6-cafe': 'Harmke', 'h7-toren': 'Jantina', 'h14-kanaal': 'Jurrien', 'h14-terapel': 'Gea' };
ok(HOGELAND_NIEUW.every((id) => sceneOf(id).regie.some((r) => { const m = /NAAMKAART: ([^,]*)/.exec(r.toUpperCase()); return m && m[1].includes(FIGUUR[id].toUpperCase()); })), 'elke scène kondigt zijn nieuwe figuur aan met een naamkaart');
// Tammo kort (hooguit 8 woorden), geen beurt boven 25 woorden, geen datum
ok(HOGELAND_NIEUW.every((id) => sceneOf(id).lines.filter((l) => l.who === 'TAMMO').every((l) => l.text.split(/\s+/).length <= 8)), 'Tammo praat kort (hooguit 8 woorden)');
ok(HOGELAND_NIEUW.every((id) => sceneOf(id).lines.every((l) => l.text.split(/\s+/).length <= 25)), 'geen beurt boven 25 woorden');
ok(HOGELAND_NIEUW.every((id) => !/\b\d{1,2} (augustus|september)\b|\b\d{1,2}-\d{1,2}\b|oktober|winter|sneeuw/i.test(JSON.stringify(sceneOf(id)))), 'geen datum en niets wat niet bij zomer past');

// --- een oude save: de stand van vlak vóór deze stappen
const OUD = oudeVolgorde(STEPS).map((s) => s.id).filter((id) => !HOGELAND_NIEUW.includes(id));
ok(OUD.length === STEPS.length - HOGELAND_NIEUW.length && new Set(OUD).size === OUD.length && OUD.every((id) => STEP_BY_ID.has(id)), 'de oude volgorde bevat elke oude stap precies één keer', OUD.length);
const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  return { done, mp: (i) => passed.has(i), passed };
};
const volgende = (st) => nextStoryStep((id) => st.done.has(id), st.mp, () => true);
const voltooi = (st, s) => { st.done.add(s.id); if (s.kind === 'mission') st.passed.add(missionIndexOf(s.mission)); };
let verloren = 0, vast = 0, terug = 0, gespeeld = new Set();
for (let k = 0; k <= OUD.length; k++) {
  const st = stand(k);
  for (const id of OUD.slice(0, k)) if (!stepDone(idx(id), (x) => st.done.has(x), st.mp)) verloren++;
  const seen = new Set();
  let s = volgende(st), guard = 0;
  while (s && !s.end && guard++ < STEPS.length + 5) {
    if (seen.has(s.id) || st.done.has(s.id)) { vast++; break; }
    seen.add(s.id);
    if (OUD.indexOf(s.id) >= 0 && OUD.indexOf(s.id) < k) terug++;
    if (HOGELAND_NIEUW.includes(s.id)) gespeeld.add(s.id);
    voltooi(st, s);
    s = volgende(st);
  }
  if (!(s && s.end !== undefined)) vast++;
}
ok(verloren === 0, 'een oude save raakt niets kwijt', verloren);
ok(vast === 0, 'elke oude save speelt door tot het einde zonder vast te lopen of een stap te herhalen', vast);
ok(terug === 0, 'een oude save krijgt nooit een stap te spelen die hij al deed', terug);
ok(HOGELAND_NIEUW.every((id) => gespeeld.has(id)), 'een oude save die er nog voor staat speelt elke nieuwe stap', [...gespeeld].join());

// gerichte standen: wat voorbij is telt als gedaan, wat nog voor ligt wordt gespeeld
const na = (laatste, extra = []) => { const st = stand(OUD.indexOf(laatste) + 1); for (const id of extra) st.done.add(id); return volgende(st).id; };
{
  const st = stand(OUD.indexOf('M10') + 1);
  ok(['h5-ypie', 'h5-weer'].every((id) => stepDone(idx(id), (x) => st.done.has(x), st.mp)), 'een save voorbij M10 heeft Ypie en Foppe als gedaan');
}
{
  const st = stand(OUD.indexOf('M11') + 1);
  ok(HOGELAND_NIEUW.filter((id) => !id.startsWith('h14')).every((id) => stepDone(idx(id), (x) => st.done.has(x), st.mp)), 'een save voorbij M11 heeft de stappen van H5 tot en met H7 als gedaan', na('M11'));
}
{
  const st = stand(OUD.indexOf('M20') + 1);
  ok(['h14-kanaal', 'h14-terapel'].every((id) => stepDone(idx(id), (x) => st.done.has(x), st.mp)), 'een save voorbij M20 (het Beleg) heeft het kanaalfeest en Ter Apel als gedaan');
}

// geen geld, geen ontgrendeling, geen mijlpaalvlag door de nieuwe stappen
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M30') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...HOGELAND_NIEUW])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
}
// een nieuw spel loopt alle stappen door, in de volgorde van STEPS
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const gezien = [];
  for (let s = volgende(st), g = 0; s && !s.end && g++ < STEPS.length + 5; s = volgende(st)) { gezien.push(s.id); voltooi(st, s); }
  ok(gezien.join() === STEPS.map((s) => s.id).join(), 'een nieuw spel loopt alle stappen door in de volgorde van STEPS, ook de negen nieuwe', gezien.length);
}
console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_hogeland_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
