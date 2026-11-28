// De scènes van H4 tot en met H6 (28-11): welke stap speelt welke regie, en welke stappen bewust geen eigen regie hebben.
// stap: id in storyarc_nieuw.js; key: de spec in cutscenes_h4h6.js (of een eerdere akte); scene: de scène in script.json; from: eerste regel van de scène
// die de spec speelt (T1 speelt zijn eerste regels in de treinrit).
export const H4H6_SCENES = [
  { stap: 'T1', key: 'T1@4', scene: 'T1', from: 4 },
  { stap: 'M09', key: 'M09.intro', scene: 'M09.1' },
  { stap: 'M09', key: 'M09.outro', scene: 'M09.4' },
  { stap: 'K1', key: 'K1', scene: 'K1' },
  { stap: 'h4-beheer', key: 'h4-beheer', scene: 'h4-beheer' },
  { stap: 'N6', key: 'N6', scene: 'N6' },
  { stap: 'N5', key: 'N5', scene: 'N5' },
  { stap: 'N5', key: 'N5.2', scene: 'N5.2' },
  { stap: 'h4-aaltje', key: 'h4-aaltje', scene: 'h4-aaltje' },
  { stap: 'J3', key: 'J3', scene: 'J3' },
  { stap: 'M10', key: 'M10.intro', scene: 'M10.1' },
  { stap: 'h6-bord', key: 'h6-bord', scene: 'h6-bord' },
  { stap: 'V2', key: 'V2', scene: 'V2' },
];

// Bouwt een scène van een spec op de echte regels van het script (zoals de test en de plekkenzoeker hem nodig hebben): { def, comp, lines, total }.
import { readFileSync } from 'node:fs';
import { compileScene } from '../../game/js/cutscript.js';
import { missionScene } from '../../game/js/cutscenes_akte1.js';
import '../../game/js/cutscenes_h4h6.js';
export { RIT_OF_STIL, ANDERE_REGIE } from '../../game/js/cutscenes_h4h6.js';
const lees = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
let cache = null;
export function scriptEnLooks() {
  if (cache) return cache;
  const data = JSON.parse(lees('game/storydata/script.json'));
  const looks = {};
  for (const m of lees('game/js/missionstory.js').matchAll(/^ {2}(\w+): \{.*?name: '([^']+)'/gm)) looks[m[1]] = { name: m[2], shirt: 0x808080, skin: 0xd0a080 };
  return (cache = { data, looks });
}
export function bouwScene(key, sceneId, from = 0) {
  const { data, looks } = scriptEnLooks();
  const NAME = { T: 'Tammo', A: 'Anita' };
  const lines = [];
  let t = 0.6;
  for (const l of data.scenes.find((s) => s.id === sceneId).lines.filter((q) => q.channel !== 'app-stil').slice(from)) {
    const dur = Math.max(2.2, Math.min(8, 1.3 + l.text.length * 0.058));
    lines.push({ speaker: NAME[l.key] || (looks[l.key] && looks[l.key].name) || l.speaker, text: l.text, at: t, dur });
    t += dur + 0.1;
  }
  const total = t + 0.3;
  const def = missionScene(key, lines, { looks });
  return { def, comp: def ? compileScene(def, { lines, duration: total }) : null, lines, total };
}
