// Test van de ritmeregels van de cutscene-linter (#1658): ondertitelblok (CS-T12), geen stilte (CS-T13), harde stop aan het einde (CS-T14),
// en dat de preview dezelfde adempauze rekent als het spel.   node scripts/cutscene_ritme_test.mjs
import fs from 'node:fs';
import { checkRitme, ondertitelRegels, RITME_DREMPELS } from './lib/cutscene_ritme.mjs';
import { RULES } from './lib/cutscene_lint.mjs';
import { PREVIEW_END_BREATH, linesOf } from '../game/js/cutpreview.js';

let n = 0, fails = 0;
const ok = (c, naam, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${naam}${info ? ` (${info})` : ''}`); } };
const heeft = (v, r) => v.some((x) => x.regel === r);

// een geregisseerde scène van `k` beurten van 2 s, met `gat` seconden tussen de beurten en `uitloop` seconden na de laatste
const scene = (k, { gat = 0.1, uitloop = 1, tekst = 'Kort.' } = {}) => {
  const lines = []; let t = 0.6;
  for (let i = 0; i < k; i++) { lines.push({ speaker: i % 2 ? 'Anita' : 'Tammo', text: tekst, at: t, dur: 2 }); t += 2 + gat; }
  return { id: 't', kind: 'staged', scene: {}, lines, duration: lines[k - 1].at + 2 + uitloop };
};

// CS-T12
{
  const lang = 'Dit is een heel lange beurt die zoveel tekens heeft dat hij niet meer op twee ondertitelregels past, dus een blok van tekst dat niemand rustig kan lezen terwijl de camera ondertussen door blijft draaien.';
  ok(ondertitelRegels({ speaker: 'Tammo', text: 'Hoi.' }) === 1, 'een korte beurt is één regel');
  ok(ondertitelRegels({ speaker: 'Tammo', text: lang }) >= 3, 'een lange beurt is drie regels', String(ondertitelRegels({ speaker: 'Tammo', text: lang })));
  ok(heeft(checkRitme(scene(3, { tekst: lang })), 'CS-T12'), 'een ondertitelblok geeft CS-T12');
  ok(!heeft(checkRitme(scene(3)), 'CS-T12'), 'korte beurten geven geen CS-T12');
  const script = { kind: 'script', scene: null, lines: scene(3, { tekst: lang }).lines, duration: 30 };
  ok(heeft(checkRitme(script), 'CS-T12'), 'CS-T12 geldt ook voor een kale scriptscène');
  ok(!heeft(checkRitme(script), 'CS-T13') && !heeft(checkRitme(script), 'CS-T14'), 'stilte en einde zeggen niets over een kale scriptscène (tijden zijn geschat)');
}
// CS-T13
{
  ok(heeft(checkRitme(scene(8, { gat: 0.1 })), 'CS-T13'), 'acht beurten zonder stilte geven CS-T13');
  ok(!heeft(checkRitme(scene(8, { gat: 0.6 })), 'CS-T13'), 'met een stilte van 0,6 s geen CS-T13');
  ok(!heeft(checkRitme(scene(7, { gat: 0.1 })), 'CS-T13'), 'een korte scène van zeven beurten hoeft geen stilte');
  const een = scene(9, { gat: 0.1 }); een.lines[4].at += 0.5; for (let i = 5; i < 9; i++) een.lines[i].at += 0.5; een.duration += 0.5;
  ok(!heeft(checkRitme(een), 'CS-T13'), 'één stilte van een halve seconde is genoeg');
}
// CS-T14
{
  ok(heeft(checkRitme(scene(4, { uitloop: 0.4 })), 'CS-T14'), 'een einde 0,4 s na het laatste woord geeft CS-T14');
  ok(!heeft(checkRitme(scene(4, { uitloop: RITME_DREMPELS.eindSeconden })), 'CS-T14'), 'precies de adempauze is genoeg');
  ok(!heeft(checkRitme(scene(2, { uitloop: 0.1 })), 'CS-T14'), 'een scène van twee beurten valt buiten de regel');
}
// de regels staan in de lijst, als nit
for (const r of ['CS-T12', 'CS-T13', 'CS-T14']) ok(RULES[r] && RULES[r].ernst === 'nit' && RULES[r].laag === 'lint', `${r} staat in RULES als nit`);

// de preview rekent dezelfde adempauze als het spel
{
  const src = fs.readFileSync(new URL('../game/js/missionstory.js', import.meta.url), 'utf8');
  const m = /export const SCENE_END_BREATH = ([\d.]+);/.exec(src);
  ok(m && Number(m[1]) === PREVIEW_END_BREATH, 'PREVIEW_END_BREATH is gelijk aan SCENE_END_BREATH in missionstory.js', m && m[1]);
  const script = { scenes: [{ id: 'x', lines: [{ key: 'T', text: 'Hoi daar.' }, { key: 'A', text: 'Hoi terug.' }] }] };
  const { lines, total } = linesOf(script, ['x'], {});
  const laatste = lines[lines.length - 1];
  ok(total - (laatste.at + laatste.dur) >= RITME_DREMPELS.eindSeconden, 'een preview-scène eindigt met minstens de adempauze na het laatste woord');
}
console.log(fails ? `${fails} van ${n} controles falen` : `cutscene_ritme_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
