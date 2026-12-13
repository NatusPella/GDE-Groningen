// P28: de instelling heet overal "Minder beweging" in speltekst; "Beweging beperken" is niet meer te zien.
//   node scripts/naam_minder_beweging_test.mjs
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const r = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
for (const f of ['game/js/pausemenu.js', 'game/js/mapsignals.js', 'game/js/settingsrules.js']) ok(!/Beweging beperken/.test(r(f)), f + ': geen "Beweging beperken" in speltekst');
ok(!/beweging beperken/i.test(r('game/js/pausemenu.js')) && !/Beweging beperken/.test(r('game/ds-galerij.html')), '#1657: ook de hulptekst en de galerij zeggen Minder beweging');
ok(/'Minder beweging'/.test(r('game/js/pausemenu.js')), 'het label is "Minder beweging"');
ok(!/Beweging beperken/.test(r('DESIGN_SYSTEM.md')) && !/Beweging beperken/.test(r('.specs-fire/standards/ui-taal.md')), 'DESIGN_SYSTEM.md en ui-taal.md gebruiken dezelfde naam');
ok(/Minder beweging/.test(r('docs/WOORDENLIJST.md')), 'de woordenlijst legt de naam vast');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
