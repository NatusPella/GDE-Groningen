// P28: de J/N-vraag van Samen spelen noemt geen toetsletters meer als woorden en tekent zijn knoppen als toets-token.
//   node scripts/vraag_glyphs_test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { stemVraagTekst } from '../game/js/coopgroep.js';
import { bodTekst } from '../game/js/coophostwissel.js';
import { uitnodigingTekst } from '../game/js/coopmeedoen.js';
import { plainKeyText } from '../game/js/keycap.js';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
ok(stemVraagTekst('Tammo wil slapen.').includes('{J} = ja, {N} = nee'), 'stemming: tokens in plaats van letters');
ok(bodTekst('Tessa').includes('{J} = ja, {N} = nee'), 'overdracht: tokens');
ok(uitnodigingTekst({ label: 'Bezorgen' }).includes('{J} = ja, {N} = nee'), 'uitnodiging: tokens');
// bronscan: geen kale "J = ja" meer in de speltekst van game/js (een commentaarregel mag)
const dir = new URL('../game/js/', import.meta.url);
const kaal = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
  const lines = readFileSync(new URL(f, dir), 'utf8').split('\n');
  lines.forEach((l, i) => { if (/(^|[^{A-Za-z])J = ja\b/.test(l) && !/^\s*\/\//.test(l)) kaal.push(f + ':' + (i + 1)); });
}
ok(kaal.length === 0, 'geen kale "J = ja" in speltekst', kaal);
const hud = readFileSync(new URL('coophud.js', dir), 'utf8');
ok(!/ds-z-toets'; toets\.setAttribute\('aria-hidden', 'true'\); toets\.textContent/.test(hud) && (hud.match(/glyphHtml\(kn\.letter\)/g) || []).length >= 2 && (hud.match(/glyphHtml\(kn\.letter\)/g) || []).length === (hud.match(/const toets = document\.createElement/g) || []).length, 'coophud: elke antwoordknop (Meedoen?, stemmen, Samen met ...) is een glyph');
ok(typeof plainKeyText === 'function', 'plainKeyText bestaat voor voorlezen en tests');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
