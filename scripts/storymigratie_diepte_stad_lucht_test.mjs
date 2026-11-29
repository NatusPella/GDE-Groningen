// Migratie van de verdieping van H10, H11, H16 en de loopbaan Lucht (29-11, game/js/storyarc_diepte_stad_lucht.js): achttien nieuwe stappen met de voorvoegsels d10x-, d11x-, d16x- en dlx-.
// Een save van vlak vóór deze stappen raakt niets kwijt, loopt nooit vast en speelt niets opnieuw: wat hij nog voor zich had speelt hij (ook de nieuwe stappen), wat hij voorbij was telt als
// gedaan, zonder beloning, kosten of vlag. Een nieuw spel loopt alle stappen door in de volgorde van STEPS; de Lucht-stappen dlx- zijn keten (alleen de vliegschool is hoofdlijn).
// node scripts/storymigratie_diepte_stad_lucht_test.mjs
import fs from 'node:fs';
import { STEPS, STEP_BY_ID, ADDED_STEPS, nextStoryStep, stepDone, missionIndexOf } from '../game/js/storyarc.js';
import { DIEPTE_IDS } from '../game/js/storyarc_diepte_stad_lucht.js';
import { milestoneFlagsForDone } from '../game/js/storymilestones.js';
import { isChainStep } from '../game/js/career_chains_data.js';
import { oudeVolgorde } from './lib/oude_volgorde.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const sceneOf = (id) => script.scenes.find((q) => q.id === id);
const MET_SCENE = DIEPTE_IDS.filter((id) => STEP_BY_ID.get(id).scenes.length > 0);

ok(DIEPTE_IDS.length === 18 && new Set(DIEPTE_IDS).size === 18 && DIEPTE_IDS.every((id) => STEP_BY_ID.has(id)), 'achttien stappen, elk id één keer, allemaal live', DIEPTE_IDS.length);
ok(DIEPTE_IDS.every((id) => ADDED_STEPS.includes(id)), 'alle achttien zijn toegevoegde stappen (ADDED_STEPS)');
ok(DIEPTE_IDS.every((id) => { const s = STEP_BY_ID.get(id); return s.kind === 'activity' && s.built && !s.reward && !s.cost && !s.unlocks && s.lead && s.lead[1].length > 20 && (s.goal.type === 'reis' || s.goal.type === 'dienst'); }), 'elke stap is een activiteit zonder beloning, kosten of vlag, met een lead en een reis- of dienstdoel');
ok(DIEPTE_IDS.filter((id) => STEP_BY_ID.get(id).goal.type === 'dienst').length === 11, 'elf stappen zijn een dienst (rondes, wedstrijd of vluchten): speelbaar, geen kale scène');
ok(MET_SCENE.length === 10 && MET_SCENE.every((id) => { const sc = sceneOf(id); return sc && sc.step === id && sc.lines.length >= 6; }), 'tien stappen hebben hun scène in script.json (bron: 09-script-diepte-stad-lucht.md)');
ok(DIEPTE_IDS.every((id) => { const g = STEP_BY_ID.get(id).goal; return g.type !== 'dienst' || (g.telling === 'vlucht' || g.telling === 'wedstrijd' || g.job) && g.rounds >= 1 && Array.isArray(g.at); }), 'elke dienst heeft rondes, een soort telling of bijbaan en een plek');
ok(idx('N9') < idx('d10x-tjeerd') && idx('d10x-tjeerd') < idx('d10x-wijkronde') && idx('d10x-wijkronde') < idx('h10-lamp') && idx('N12') < idx('d10x-koelkast') && idx('d10x-koelkast') < idx('J6') && idx('h10-euroborg') < idx('d10x-avond') && idx('d10x-avond') < idx('h10-bestelling'), 'H10: de wijkagent na de dijk, de koelkast na de lijst, de wedstrijd na de opening');
ok(idx('h11y-plan') < idx('d11x-eieren') && idx('d11x-eieren') < idx('h11y-meel') && idx('h11y-mosterd') < idx('d11x-lijn') && idx('d11x-lijn') < idx('h11y-proef') && idx('h11y-serveren') < idx('d11x-bak') && idx('d11x-bak') < idx('h11y-jury'), 'H11: de eieren eerst, de lijn na de vijf dingen, de proefbak na het serveren');
ok(idx('F2') < idx('d16x-route') && idx('d16x-route') < idx('M23') && idx('h16y-school') < idx('d16x-taxi') && idx('d16x-taxi') < idx('d16x-hindrik') && idx('d16x-hindrik') < idx('M26'), 'H16: de route vrij voor de colonne, de taxiritten en de koeienbel voor het Ontzet');
ok(idx('L2') < idx('dlx-windwijzer') && idx('dlx-brevet') < idx('h9-pont'), 'Lucht: de vliegschool achter de ballon, het brevet voor de Waddenkust');
ok(!isChainStep('dlx-windwijzer') && ['dlx-vliegles', 'dlx-ambulance', 'dlx-rondvluchten', 'dlx-luchtfoto', 'dlx-spandoek', 'dlx-eindvlucht', 'dlx-brevet'].every(isChainStep), 'de vliegschool is hoofdlijn, de rest van Lucht is keten');
ok(MET_SCENE.every((id) => !/\b\d{1,2} (augustus|september)\b|oktober|winter|sneeuw/i.test(JSON.stringify(sceneOf(id)))), 'geen datum en niets wat niet bij zomer past');
ok(MET_SCENE.every((id) => sceneOf(id).lines.every((l) => l.text.split(/\s+/).length <= 25)), 'geen beurt boven 25 woorden');
ok(MET_SCENE.every((id) => sceneOf(id).lines.filter((l) => l.who === 'TAMMO').every((l) => l.text.split(/\s+/).length <= 8)), 'Tammo praat kort (hooguit 8 woorden)');

// --- een oude save: de stand van vlak vóór deze stappen
const OUD = oudeVolgorde(STEPS).map((s) => s.id).filter((id) => !DIEPTE_IDS.includes(id));
ok(OUD.length === STEPS.length - DIEPTE_IDS.length && new Set(OUD).size === OUD.length && OUD.every((id) => STEP_BY_ID.has(id)), 'de oude volgorde bevat elke oude stap precies één keer', OUD.length);
const stand = (k) => {
  const done = new Set(OUD.slice(0, k));
  const passed = new Set([...done].map((id) => STEP_BY_ID.get(id)).filter((s) => s.kind === 'mission').map((s) => missionIndexOf(s.mission)));
  return { done, mp: (i) => passed.has(i), passed };
};
const volgende = (st) => nextStoryStep((id) => st.done.has(id), st.mp, () => true);
const voltooi = (st, s) => { st.done.add(s.id); if (s.kind === 'mission') st.passed.add(missionIndexOf(s.mission)); };
let verloren = 0, vast = 0, terug = 0;
const gespeeld = new Set();
for (let k = 0; k <= OUD.length; k++) {
  const st = stand(k);
  for (const id of OUD.slice(0, k)) if (!stepDone(idx(id), (x) => st.done.has(x), st.mp)) verloren++;
  const seen = new Set();
  let s = volgende(st), guard = 0;
  while (s && !s.end && guard++ < STEPS.length + 5) {
    if (seen.has(s.id) || st.done.has(s.id)) { vast++; break; }
    seen.add(s.id);
    if (OUD.indexOf(s.id) >= 0 && OUD.indexOf(s.id) < k) terug++;
    if (DIEPTE_IDS.includes(s.id)) gespeeld.add(s.id);
    voltooi(st, s);
    s = volgende(st);
  }
  if (!(s && s.end !== undefined)) vast++;
}
ok(verloren === 0, 'een oude save raakt niets kwijt', verloren);
ok(vast === 0, 'elke oude save speelt door tot het einde zonder vast te lopen of een stap te herhalen', vast);
ok(terug === 0, 'een oude save krijgt nooit een stap te spelen die hij al deed', terug);
ok(DIEPTE_IDS.every((id) => gespeeld.has(id)), 'een oude save die er nog voor staat speelt elke nieuwe stap', [...gespeeld].length);

// gerichte standen: wat voorbij is telt als gedaan
{
  const st = stand(OUD.indexOf('M26') + 1);
  const gedaan = (id) => stepDone(idx(id), (x) => st.done.has(x), st.mp);
  ok(['d10x-tjeerd', 'd10x-avond', 'd11x-lijn', 'd11x-bak', 'd16x-route', 'd16x-hindrik'].every(gedaan), 'een save voorbij het Ontzet (M26) heeft de verdieping van H10, H11 en H16 als gedaan');
}
{
  const st = stand(OUD.indexOf('M17') + 1);
  const gedaan = (id) => stepDone(idx(id), (x) => st.done.has(x), st.mp);
  ok(['dlx-windwijzer', 'dlx-vliegles', 'dlx-brevet'].every(gedaan), 'een save voorbij M17 heeft de Lucht-stappen als gedaan');
}
// geen mijlpaalvlag door de nieuwe stappen
{
  const tot = new Set(OUD.slice(0, OUD.indexOf('M30') + 1));
  ok(milestoneFlagsForDone(new Set([...tot, ...DIEPTE_IDS])).join() === milestoneFlagsForDone(tot).join(), 'de nieuwe stappen geven geen mijlpaalvlag');
}
// een nieuw spel loopt alle stappen door, in de volgorde van STEPS
{
  const st = { done: new Set(), passed: new Set(), mp: (i) => st.passed.has(i) };
  const gezien = [];
  for (let s = volgende(st), g = 0; s && !s.end && g++ < STEPS.length + 5; s = volgende(st)) { gezien.push(s.id); voltooi(st, s); }
  ok(gezien.join() === STEPS.map((s) => s.id).join(), 'een nieuw spel loopt alle stappen door in de volgorde van STEPS, ook de achttien nieuwe', gezien.length);
}
console.log(fails ? `${fails} van ${n} controles mislukt` : `storymigratie_diepte_stad_lucht_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
