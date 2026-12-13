// P28: de controller-focusring is inkt op papier (a11y.css), crème alleen op donker glas.
//   node scripts/focusring_pad_test.mjs
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const css = readFileSync(new URL('../game/js/a11y.css', import.meta.url), 'utf8');
const regel = css.split('\n').find((l) => /html\.pad-active :is\(button, a, input, select, \[tabindex\]\):focus/.test(l)) || '';
ok(regel && !/var\(--ink/.test(regel) && !/#f0ede4/i.test(regel), 'de ring valt niet terug op --ink of crème');
ok(/var\(--ds-focus-pad, var\(--ds-c-ink-inkt\)\)/.test(regel), 'de ring gebruikt --ds-focus-pad met inkt als terugval');
ok(/html \{ --ds-focus-pad: var\(--ds-c-ink-inkt\); \}/.test(css), 'papier (inkt) is de standaard');
const glas = css.split('\n').find((l) => /--ds-focus-pad: var\(--ds-c-creme\)/.test(l)) || '';
ok(/\.ds-glas/.test(glas) && /\.gm:not\(\.gm-zeef, \.cp-overlay, #pause-menu\)/.test(glas), 'crème alleen op donker glas; zeefdruk-menu\'s, pauzemenu en de papieren Samen-spelen-kaart blijven inkt');
const schuld = readFileSync(new URL('../docs/DESIGN-SCHULD.md', import.meta.url), 'utf8');
ok(/\| 10 \|[^\n]*P28/.test(schuld), 'DESIGN-SCHULD rij 10 noemt de correctie');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
