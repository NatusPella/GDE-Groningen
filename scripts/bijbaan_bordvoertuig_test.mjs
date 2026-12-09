// #1481 (bakkierit): wie in een voertuig bij het bord van een bijbaan staat, krijgt een gedimde prompt "stap eerst uit" in plaats
// van stilte. sidejobs.js laadt three en de wereld; deze test leest de bron.
//   node scripts/bijbaan_bordvoertuig_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../game/js/sidejobs.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const f = src.slice(src.indexOf('function spotFromVehicle'), src.indexOf('function makeCtx'));
ok(/if \(w\.pigeonMode \|\| !p\.inVehicle\) return null;/.test(f), 'alleen in een voertuig');
ok(/bd = USE_RADIUS \+ 6/.test(f), 'iets ruimer dan te voet: een voertuig komt niet tot op het bord');
const p = src.slice(src.indexOf('export function sideJobPrompt'));
const blok = p.slice(p.indexOf('const s = nearestSpot(w);'), p.indexOf('const why = blockReason(w)'));
ok(/spotFromVehicle\(w\)/.test(blok) && /Stap eerst uit en druk dan \{E\} bij het bord/.test(blok) && /dim: true/.test(blok), 'gedimde prompt met de reden');
ok(p.indexOf('bijbaanPromptToegestaan(w.mission)') < p.indexOf('spotFromVehicle(w)'), 'niet tijdens een missie');
console.log(`bijbaan_bordvoertuig_test: ${n} controles ok`);
