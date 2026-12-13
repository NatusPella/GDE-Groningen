// P28: de schuif "Grootte interface" schaalt pas bij loslaten, niet tijdens het slepen.
//   node scripts/schuif_loslaten_test.mjs
import { readFileSync } from 'node:fs';
import { schuifActie, TOEPASSEN_BIJ_LOSLATEN } from '../game/js/schuiflogica.js';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
ok(schuifActie('uiScale', 'input') === 'toon' && schuifActie('uiScale', 'change') === 'pas toe', 'uiScale: slepen toont, loslaten past toe');
ok(schuifActie('masterVolume', 'input') === 'pas toe' && schuifActie('masterVolume', 'change') === 'negeer', 'andere schuiven blijven live (volume hoor je meteen)');
ok(TOEPASSEN_BIJ_LOSLATEN.includes('uiScale') && TOEPASSEN_BIJ_LOSLATEN.length === 1, 'alleen de schuif die het menu zelf verschaalt');
const pm = readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
ok(/schuifActie\(k, 'input'\) === 'toon'/.test(pm) && /root\.addEventListener\('change'/.test(pm) && /schuifActie\(k, 'change'\)/.test(pm), 'pausemenu.js: input toont, change past toe');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
