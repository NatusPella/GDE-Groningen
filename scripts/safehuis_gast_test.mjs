// #1561: de deur van een veilig huis werkt ook voor een gast (eigen scherm, eigen sleutel): het menu heeft slapen, onderduiken en de kast,
// maar geen garage (een voertuig laten brengen zet het in de wereld van een ander). Draait het echte menu van safehuizen.js.
//   node scripts/safehuis_gast_test.mjs
import './node3d.mjs';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx);
    if (/\/game\/js\/safehuizen\.js$/.test(url)) return { ...r, source: String(r.source) + '\nexport const __menu = menu; export const __isGast = isGast;\n', shortCircuit: true };
    return r;
  },
});
const S = await import('../game/js/safehuizen.js');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL', m, info); } };

ok(S.__isGast({ coopRole: 'client' }) === true, 'een gast is een gast');
ok(S.__isGast({ coopRole: 'host' }) === false && S.__isGast({}) === false, 'host en alleen zijn het niet');
ok(S.SAFEHUIS.gastDeur === true && S.SAFEHUIS.gastTick === true, 'de deur staat open voor een gast');
const src = (await import('node:fs')).readFileSync(new URL('../game/js/activities.js', import.meta.url), 'utf8');
ok(/a\.gastDeur\) \{ if \(a\.interact\(w\)\) return true;/.test(src), 'tryActivityInteractGast laat de deur toe');
console.log(`safehuis_gast_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
