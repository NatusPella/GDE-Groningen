// P28 (B18): de noodknoppen forceren een hangende respawn in plaats van te weigeren.   node scripts/safety_respawn_knop_test.mjs
import { readFileSync } from 'node:fs';
const s = readFileSync(new URL('../game/js/safety.js', import.meta.url), 'utf8');
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const stuk = (naam) => { const i = s.indexOf('function ' + naam + '('); return s.slice(i, s.indexOf('\n}\n', i)); };
ok(!/pendingRespawn\) return false/.test(stuk('unstuck')) && /forceRespawn\(w\)/.test(stuk('unstuck')), 'unstuck weigert niet meer tijdens een respawn');
ok(!/pendingRespawn\) return false/.test(stuk('bringToGoal')) && /forceRespawn\(w\)/.test(stuk('bringToGoal')), 'bringToGoal weigert niet meer tijdens een respawn');
ok(/function forceRespawn\(w\)/.test(s) && /respawnPlayer\(w, opts\)/.test(stuk('forceRespawn')) && /forceRespawn\(w\)/.test(stuk('watchRespawn')), 'de wachter en de knoppen delen één forceRespawn');
console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
