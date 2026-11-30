// Migratie en vorm van de vijftien stappen van H5, H6 en H12 (verhaaldiepte, 29-11, game/js/storyarc_depth_h5h6h12.js).
// Wat hier vastligt (zelfde regels als scripts/storymigratie_u40_h4h11h12_test.mjs; geen bestaande stapvolgorde verandert):
//   - elke stap is een toegevoegde hoofdlijnactiviteit (ADDED_STEPS) zonder beloning, kosten, ontgrendeling of mijlpaalvlag; dienst- en reisstappen hebben hun scène(s) in script.json
//   - een oude save raakt nooit iets kwijt, loopt nooit vast, krijgt nooit een stap te spelen die hij al deed; een oude save voor het invoegpunt speelt de nieuwe stappen,
//     een oude save erna telt ze als gedaan
//   - een nieuw spel speelt ze allemaal, in de volgorde van de lijst
// node scripts/storymigratie_diepte_erf_veld_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, chapterLineMigrate } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { oudeVolgorde } from './lib/oude_volgorde.mjs';
import { SKIP_HOGELAND } from './lib/hogeland_nieuw.mjs';
import { isAgentStep } from './lib/agent_stappen.mjs';
const NIEUW = STEPS.map((s) => s.id).filter((id) => /^h(5|6|12)d-/.test(id));
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const { SIDE_JOBS } = await import('../game/js/sidejobs.js');
const JOB_IDS = new Set(SIDE_JOBS.map((j) => j.id));

// --- vorm
ok(NIEUW.length === 15 && new Set(NIEUW).size === 15, 'het zijn 15 verschillende stappen', NIEUW.length);
ok(NIEUW.every((id) => ADDED_STEPS.includes(id) && idx(id) >= 0), 'alle stappen zijn toegevoegde stappen (ADDED_STEPS)');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.lead && s.lead[1].length > 30 && s.mootAfter; }), 'geen beloning, kosten of ontgrendeling, met een leadbericht en een mootAfter');
const type = (id) => STEP_BY_ID.get(id).goal.type;
const REIS = NIEUW.filter((id) => type(id) === 'reis'), DIENST = NIEUW.filter((id) => type(id) === 'dienst'), ZOEK = NIEUW.filter((id) => type(id) === 'landmarks'), BIJBAAN = NIEUW.filter((id) => type(id) === 'sideJob');
ok(REIS.length === 7 && DIENST.length === 4 && ZOEK.length === 3 && BIJBAAN.length === 1, 'zeven reisscènes, vier diensten, drie zoektochten en een bijbaanblok', [REIS.length, DIENST.length, ZOEK.length, BIJBAAN.length].join());
ok(REIS.every((id) => { const s = STEP_BY_ID.get(id); return s.goal.scene === id && s.scenes.includes(id) && script.scenes.some((q) => q.id === id && q.step === id && q.lines.length >= 8); }), 'elke reisstap heeft zijn scène met minstens acht regels in script.json');
ok(DIENST.every((id) => { const s = STEP_BY_ID.get(id), g = s.goal; return g.scene === id && g.rang === id + '.2' && s.scenes.includes(id) && s.scenes.includes(id + '.2') && script.scenes.some((q) => q.id === id) && script.scenes.some((q) => q.id === id + '.2') && Number.isInteger(g.rounds) && g.rounds >= 1 && g.rounds <= 4 && (g.telling ? ['wedstrijd', 'training'].includes(g.telling) : JOB_IDS.has(g.job)); }), 'elke dienst heeft aankomst- en afrekeningscène, een bestaande bijbaan of telling en 1 tot 4 rondes');
ok(BIJBAAN.every((id) => { const g = STEP_BY_ID.get(id).goal; return JOB_IDS.has(g.job) && g.rounds >= 1 && g.rounds <= 4 && STEP_BY_ID.get(id).done; }), 'het bijbaanblok heeft een bestaande bijbaan en een afrondingsbericht');
ok(ZOEK.every((id) => { const g = STEP_BY_ID.get(id).goal; return g.n >= 3 && g.n <= 5 && g.r >= 1000 && Array.isArray(g.at); }), 'elke zoektocht vraagt drie tot vijf herkenningspunten binnen een straal');
ok(NIEUW.every((id) => STEP_BY_ID.get(id).silent), 'de telefoonberichten zijn stil (geen opname nodig)');
const taal = JSON.stringify([...REIS, ...DIENST, ...DIENST.map((d) => d + '.2')].map((id) => script.scenes.find((q) => q.id === id)));
ok(!/winter|sneeuw|\bijs\b|\b\d{1,2} (augustus|september)\b/i.test(taal), 'altijd zomer en geen datum in de scènes');
ok([...REIS, ...DIENST, ...DIENST.map((d) => d + '.2')].every((id) => script.scenes.find((q) => q.id === id).lines.filter((l) => l.who === 'T' || l.speaker === 'Tammo').every((l) => l.text.split(/(?<=[.!?])\s+/).every((zin) => zin.split(/\s+/).length <= 8))), 'Tammo praat kort (hooguit 8 woorden per zin)');
ok([...REIS, ...DIENST, ...DIENST.map((d) => d + '.2')].every((id) => script.scenes.find((q) => q.id === id).lines.every((l) => l.text.split(/\s+/).length <= 25)), 'geen beurt boven 25 woorden');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return !(s.goal.type === 'sideJob' || s.goal.type === 'dienst') || !s.reward; }), 'de bijbaan betaalt zijn eigen loon: de stap geeft geen verhaalbeloning (geldcurve gelijk)');

// --- de volgorde per hoofdstuk: de nieuwe stappen staan op hun plaats
const rij = STEPS.map((s) => s.id);
const stuk = (a, b) => rij.slice(rij.indexOf(a), rij.indexOf(b) + 1).filter((id) => NIEUW.includes(id) || id === a || id === b).join();
ok(stuk('h5-mand', 'h5y-wieden') === 'h5-mand,h5d-joost,h5d-melken,h5d-hooi,h5d-sleutel,h5d-rond,h5y-wieden', 'H5: Joost, het erf, het hooi, de sleutel en de zoektocht staan op hun plaats');
ok(stuk('V1', 'h6-cafe') === 'V1,h6d-tactiek,h6d-invaller,h6d-hilbrand,h6d-handschoen,h6-cafe', 'H6: de training, de invaller, Hilbrand en de handschoen staan tussen de schoenen en het café');
ok(rij.indexOf('h6d-baflo') === rij.indexOf('h6-cafe') + 1, 'H6: de zoektocht rond Baflo staat achter het café');
ok(stuk('h12-hoving', 'M06') === 'h12-hoving,h12d-joost,h12d-plattegrond,h12d-rondes,h12d-gereedschap,h12d-avond,M06', 'H12: Joost, de plattegrond en de avond ervoor staan voor de kraak');

// --- een oude save: de oude volgorde, zonder de stappen die er toen nog niet waren
const OUD = oudeVolgorde(STEPS).map((s) => s.id).filter((id) => !SKIP_HOGELAND.has(id));
const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  for (const id of chapterLineMigrate(done, [], (i) => passed.has(i))) done.add(id); // een oude save wordt bij het laden één keer in de oude volgorde gelezen
  return { done, mp: (i) => passed.has(i), passed };
};
const volgende = (st, skip = SKIP_HOGELAND) => nextStoryStep((id) => st.done.has(id), st.mp, () => true, skip);
const voltooi = (st, s) => { st.done.add(s.id); if (s.kind === 'mission') st.passed.add(missionIndexOf(s.mission)); };
const gezien = (st, skip) => { const g = []; for (let q = volgende(st, skip), k = 0; q && !q.end && k++ < 400; q = volgende(st, skip)) { g.push(q.id); voltooi(st, q); } return g; };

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
ok(verloren === 0, 'een oude save raakt niets kwijt: elke gedane stap blijft gedaan', verloren);
ok(vast === 0, 'elke oude save speelt door tot het einde zonder vast te lopen of een stap te herhalen', vast);
ok(terug === 0, 'een oude save krijgt nooit een stap te spelen die hij al deed', terug);

// een oude save speelt de stappen van een hoofdstuk nog als hij er voor staat, en telt ze als gedaan als hij er voorbij is
{
  const VOOR_M10 = ['h5d-joost', 'h5d-melken', 'h5d-hooi'], NA_M10 = NIEUW.filter((id) => /^h(5|6)d-/.test(id) && !VOOR_M10.includes(id)), H12 = NIEUW.filter((id) => id.startsWith('h12d'));
  const voor = (id) => stand(OUD.indexOf(id) + 1);
  const g1 = gezien(voor('N5'), new Set());
  ok(NIEUW.every((id) => g1.includes(id)), 'een oude save na N5 speelt alle nieuwe stappen nog', NIEUW.filter((id) => !g1.includes(id)).join());
  const g2 = gezien(voor('M10'), new Set());
  ok(VOOR_M10.every((id) => !g2.includes(id)), 'een oude save na M10 telt de stappen van voor M10 als gedaan', VOOR_M10.filter((id) => g2.includes(id)).join());
  ok(NA_M10.every((id) => g2.includes(id)) && H12.every((id) => g2.includes(id)), 'een oude save na M10 speelt de latere stappen van H5 en H6 en die van H12 nog', NIEUW.filter((id) => !VOOR_M10.includes(id) && !g2.includes(id)).join());
  const g4 = gezien(voor('M11'), new Set());
  ok(NIEUW.every((id) => !g4.includes(id)), 'een oude save na M11 (H13) telt alle nieuwe stappen als gedaan', NIEUW.filter((id) => g4.includes(id)).join());
}

// de nieuwe stappen geven geen mijlpaalvlag
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M17') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...NIEUW])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
}
// een nieuw spel speelt alle stappen, in de volgorde van de lijst
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const g = [];
  for (let s = nextStoryStep((id) => st.done.has(id), st.mp, () => true); s && !s.end && g.length < STEPS.length + 5; s = nextStoryStep((id) => st.done.has(id), st.mp, () => true)) { g.push(s.id); voltooi(st, s); }
  ok(NIEUW.every((id) => g.includes(id)) && g.join() === rij.join(), 'een nieuw spel loopt door alle stappen in de volgorde van de lijst, deze 15 inbegrepen', g.length);
}

console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_diepte_erf_veld_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
