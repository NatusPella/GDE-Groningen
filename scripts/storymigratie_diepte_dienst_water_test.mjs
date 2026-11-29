// Migratie en vorm van de 15 extra stappen van H7, H8 en H15 (verhaaldiepte, 29-11, game/js/storyarc_diepte_dienst_water.js).
// Wat hier vastligt (zelfde regels als scripts/storymigratie_wadden_test.mjs en storymigratie_hogeland_test.mjs; geen bestaande stapvolgorde verandert):
//   - elke stap is een toegevoegde activiteit (ADDED_STEPS) zonder beloning, kosten, ontgrendeling of mijlpaalvlag; een reisstap heeft zijn scène in
//     script.json, een bijbaanstap een bestaande bijbaan en een aantal rondes (goal.rounds)
//   - een oude save raakt nooit iets kwijt, loopt nooit vast, krijgt nooit een stap te spelen die hij al deed; een oude save voor het invoegpunt speelt
//     de nieuwe stappen, een oude save erna telt ze als gedaan
//   - een nieuw spel speelt ze allemaal, in de volgorde van de lijst
// node scripts/storymigratie_diepte_dienst_water_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf, chapterLineMigrate } from '../game/js/storyarc.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { oudeVolgorde } from './lib/oude_volgorde.mjs';
import { SKIP_HOGELAND } from './lib/hogeland_nieuw.mjs';
import { isAgentStep } from './lib/agent_stappen.mjs';
const NIEUW = STEPS.map((s) => s.id).filter((id) => /^d(7|8|15)x-/.test(id));

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const { SIDE_JOBS } = await import('../game/js/sidejobs.js');
const JOB_IDS = new Set(SIDE_JOBS.map((j) => j.id));

// --- vorm
ok(NIEUW.length === 15 && new Set(NIEUW).size === 15, 'het zijn 15 verschillende stappen', NIEUW.length);
ok(NIEUW.every((id) => ADDED_STEPS.includes(id) && idx(id) >= 0), 'alle stappen zijn toegevoegde stappen (ADDED_STEPS)');
ok(NIEUW.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.lead && s.lead[1].length > 30; }), 'geen beloning, kosten of ontgrendeling, met een telefoonbericht');
const REIS = NIEUW.filter((id) => STEP_BY_ID.get(id).goal.type === 'reis'), SIDE = NIEUW.filter((id) => STEP_BY_ID.get(id).goal.type === 'sideJob');
ok(REIS.length === 8 && SIDE.length === 6 && NIEUW.length - REIS.length - SIDE.length === 1, 'acht reisscènes, zes bijbaanblokken en een verkenning', REIS.length + ' en ' + SIDE.length);
ok(REIS.every((id) => { const s = STEP_BY_ID.get(id); return s.goal.scene === id && s.scenes.includes(id) && script.scenes.some((q) => q.id === id && q.step === id && q.lines.length >= 8); }), 'elke reisstap heeft zijn scène in script.json (bron: 09-script-u40-h4h11h12.md, minstens acht regels)');
ok(SIDE.every((id) => { const g = STEP_BY_ID.get(id).goal; return JOB_IDS.has(g.job) && Number.isInteger(g.rounds) && g.rounds >= 1 && g.rounds <= 4 && STEP_BY_ID.get(id).done && STEP_BY_ID.get(id).done[1].length > 20; }), 'elke bijbaanstap vraagt 1 tot 4 rondes van een bestaande bijbaan en meldt het resultaat', SIDE.filter((id) => !JOB_IDS.has(STEP_BY_ID.get(id).goal.job)).join());
ok(NIEUW.every((id) => STEP_BY_ID.get(id).silent), 'de telefoonberichten zijn stil (geen opname nodig)');
const taal = JSON.stringify(REIS.map((id) => script.scenes.find((q) => q.id === id)));
ok(!/winter|sneeuw|\bijs\b|\b\d{1,2} (augustus|september)\b/i.test(taal), 'altijd zomer en geen datum in de scènes');
ok(REIS.every((id) => script.scenes.find((q) => q.id === id).lines.filter((l) => l.who === 'T' || l.speaker === 'Tammo').every((l) => l.text.split(/\s+/).length <= 8)), 'Tammo praat kort (hooguit 8 woorden)');
ok(REIS.every((id) => script.scenes.find((q) => q.id === id).lines.every((l) => l.text.split(/\s+/).length <= 25)), 'geen beurt boven 25 woorden');

// --- de volgorde per hoofdstuk: de nieuwe stappen staan op hun plaats
const rij = STEPS.map((s) => s.id);
const stuk = (a, b) => rij.slice(rij.indexOf(a), rij.indexOf(b) + 1).filter((id) => NIEUW.includes(id) || id === a || id === b).join();
ok(stuk('h7-toren', 'D3') === 'h7-toren,d7x-wassink,d7x-wassinkrit,d7x-megafoon,d7x-koffie,d7x-rooster,d7x-noodlijn,D3', 'H7: de zes stappen staan achter de toren en voor de trein van Jochem');
ok(stuk('Z1', 'h8-rubberboot') === 'Z1,d8x-heup,d8x-eerstevaart,d8x-vaart,d8x-reitdiep,h8-rubberboot', 'H8: heup, eerste vaart, vrachten en Reitdiep staan tussen Wiebe en de rubberboot');
ok(stuk('M22', 'F2') === 'M22,d15x-pand,d15x-tamtes,F2' && stuk('F2', 'M23') === 'F2,d15x-eerstebak,d15x-proefdag,M23', 'H15: het pand achter M22, de naam voor de eerste bak, de bak en de proefdag erachter');
ok(rij.indexOf('d8x-touwtje') === rij.indexOf('h8-rubberboot') + 1, 'H8: het touwtje volgt direct op de rubberboot');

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
  const H7 = NIEUW.filter((id) => id.startsWith('d7x')), H8 = NIEUW.filter((id) => id.startsWith('d8x')), H15 = NIEUW.filter((id) => id.startsWith('d15x'));
  const voor = (id) => stand(OUD.indexOf(id) + 1);
  const g1 = gezien(voor('N7'), new Set());
  ok(H7.concat(H8).every((id) => g1.includes(id)), 'een oude save na N7 speelt de stappen van H7 en H8 nog', H7.concat(H8).filter((id) => !g1.includes(id)).join());
  const g2 = gezien(voor('M11'), new Set());
  ok(H7.concat(H8).every((id) => !g2.includes(id)), 'een oude save na M11 telt de stappen van H7 en H8 als gedaan', H7.concat(H8).filter((id) => g2.includes(id)).join());
  const g3 = gezien(voor('M21'), new Set());
  ok(H15.every((id) => g3.includes(id)), 'een oude save na M21 speelt de stappen van H15 nog', H15.filter((id) => !g3.includes(id)).join());
  const g4 = gezien(voor('M23'), new Set());
  ok(H15.every((id) => !g4.includes(id)), 'een oude save na M23 telt de stappen van H15 als gedaan', H15.filter((id) => g4.includes(id)).join());
}

// de nieuwe stappen geven geen mijlpaalvlag
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M17') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...NIEUW.filter((id) => !id.startsWith('d15x'))])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen van H7 en H8 geven geen mijlpaalvlag (H15 staat bewust achter de wagenvlag M22 en F2)');
}
// een nieuw spel speelt alle stappen, in de volgorde van de lijst
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const g = [];
  for (let s = nextStoryStep((id) => st.done.has(id), st.mp, () => true); s && !s.end && g.length < STEPS.length + 5; s = nextStoryStep((id) => st.done.has(id), st.mp, () => true)) { g.push(s.id); voltooi(st, s); }
  ok(NIEUW.every((id) => g.includes(id)) && g.join() === rij.join(), 'een nieuw spel loopt door alle stappen in de volgorde van de lijst, deze 15 inbegrepen', g.length);
}

console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_diepte_dienst_water_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
