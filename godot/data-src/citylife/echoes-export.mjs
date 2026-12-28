// Writes echoes.json and ../../text/echoes.nl.json from game/js/worldecho.js (the world knows you, G44).
// Run: node godot/data-src/citylife/echoes-export.mjs
import { writeFileSync } from 'node:fs';
import {
  ECHOES,
  FAME_LINES,
  FAME_MIN,
  RECOG_GAP_S,
  RECOG_MAX_DIST,
  RECOG_PED_COOLDOWN_S,
} from '../../../game/js/worldecho.js';

const text = {};
const echoes = ECHOES.map((e) => {
  e.roep.forEach((line, i) => {
    text[`echo.${e.id}.${i}`] = line;
  });
  if (e.nieuws) text[`echo.${e.id}.news`] = e.nieuws;
  return {
    id: e.id,
    after: e.trigger.naStap || null,
    until: e.tot || null,
    job: e.trigger.loopbaan?.vak || null,
    level: e.trigger.loopbaan?.niveau || 0,
    lines: e.roep.length,
    news: !!e.nieuws,
  };
});
FAME_LINES.forEach((line, i) => {
  text[`echo.fame.${i}`] = line;
});
text['echo.passer'] = 'Voorbijganger';
text['echo.paper'] = 'Het buurtkrantje';
const data = {
  gap: RECOG_GAP_S,
  reach: RECOG_MAX_DIST,
  pedCooldown: RECOG_PED_COOLDOWN_S,
  fame: FAME_LINES.length,
  fameMin: FAME_MIN,
  echoes,
};
writeFileSync(new URL('echoes.json', import.meta.url), JSON.stringify(data, null, 1) + '\n');
writeFileSync(new URL('../../text/echoes.nl.json', import.meta.url), JSON.stringify(text, null, 1) + '\n');
console.log({ echoes: echoes.length, texts: Object.keys(text).length });
