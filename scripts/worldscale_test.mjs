// golf10 pakket 3 stap 9: LEVEL_HEIGHT bestaat op één plek (game/js/worldscale.js); elk bestand dat hem gebruikt importeert hem.
import fs from 'node:fs';
import { LEVEL_HEIGHT, WORLD_SIZES } from '../game/js/worldscale.js';

let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.error('FAIL', m); } };
ok(LEVEL_HEIGHT === 3.1 && WORLD_SIZES.level === LEVEL_HEIGHT, 'een verdieping is 3,1 m');
ok(WORLD_SIZES.signBottom === 2.2 && WORLD_SIZES.person === 1.78, 'maten uit de stijlgids');
const dir = new URL('../game/js/', import.meta.url);
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.js') || f.includes('_test')) continue;
  const s = fs.readFileSync(new URL(f, dir), 'utf8');
  if (!/\bLEVEL_HEIGHT\b/.test(s)) continue;
  if (f === 'worldscale.js') { ok(/export const LEVEL_HEIGHT = 3\.1;/.test(s), 'worldscale.js definieert hem'); continue; }
  ok(!/(const|let|var)\s+LEVEL_HEIGHT\s*=/.test(s), f + ' definieert LEVEL_HEIGHT niet zelf');
  ok(/import\s*\{[^}]*\bLEVEL_HEIGHT\b[^}]*\}\s*from\s*'\.\/worldscale\.js'/.test(s) || !/\bLEVEL_HEIGHT\b/.test(s.replace(/\/\/.*$/gm, '')), f + ' importeert LEVEL_HEIGHT uit worldscale.js');
}
console.log(bad ? `worldscale_test: ${bad} fout(en)` : `worldscale_test: ${n}/${n} ok`);
process.exit(bad ? 1 : 0);
