// Beeldrun #1460: "Scène overslaan" overlapte "Doorgaan" in de zijbalk van het pauzemenu.
// Statische controle: de rail mag wrappen, de knop heeft een eigen regel en [hidden] wint van .m-bg { display }.
import fs from 'node:fs';
import assert from 'node:assert/strict';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const css = fs.readFileSync(new URL('../game/js/pausemenu.css', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
const rail = css.match(/#pause-menu \.pm-rail-go \{[^}]*\}/);
ok(rail && /flex-wrap:\s*wrap/.test(rail[0]), 'de rail wrapt');
const knop = css.match(/#pause-menu \.pm-rail-go \.pm-skipscene \{[^}]*\}/);
ok(knop && /flex:\s*1 1 100%/.test(knop[0]), 'de knop krijgt een eigen regel');
ok(/\.pm-skipscene\[hidden\]\s*\{\s*display:\s*none/.test(css), 'hidden wint van .m-bg');
ok(/class="m-bg pm-skipscene"[^>]*hidden/.test(js), 'de knop staat standaard verborgen');
console.log('pausemenu_skipscene_css_test: ' + n + ' controles OK');
