// Lagenregister (z-index) van het designsysteem (#1006, #1064): game/js/ds-tokens.css kent --ds-laag-*.
// - Pauzemenu en hoofdmenu (pausemenu.css, menu.css) gebruiken alleen var(--ds-laag-*) uit het register;
//   een losse waarde, een token dat niet bestaat of een waarde buiten het register faalt.
// - Alle andere CSS in game/ is een ratel: het aantal losse z-index-waarden per bestand (scripts/ds_laag_basis.json)
//   mag alleen dalen. Een bestand dat bij de strikte lijst hoort, krijgt de stand nul.
// - Het icoon-deel van het pauzemenu (ADR 0041): geen tekstteken als pictogram in een ::before, en het
//   vinkjemasker is exact het Phosphor-icoon check (bold) uit phosphordata.js.
//   node scripts/ds_laag_test.mjs            de test
//   node scripts/ds_laag_test.mjs --write    de ratel aanscherpen (alleen om te dalen)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHOSPHOR } from '../game/js/phosphordata.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(root, 'game', 'js');
const BASIS = path.join(root, 'scripts', 'ds_laag_basis.json');
const STRIKT = ['pausemenu.css', 'menu.css'];
let n = 0, fouten = 0;
const ok = (c, m) => { n++; if (!c) { fouten++; console.log('FAIL ' + m); } };

const geenCommentaar = (t) => t.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
const tokens = fs.readFileSync(path.join(JS, 'ds-tokens.css'), 'utf8');
const register = {};
for (const m of tokens.matchAll(/--ds-laag-([a-z-]+):\s*(\d+)\s*;/g)) register[m[1]] = Number(m[2]);
ok(Object.keys(register).length >= 10, `het register kent genoeg lagen (${Object.keys(register).length})`);
ok(Object.values(register).every((v) => Number.isInteger(v) && v >= 0 && v < 10000), 'elke laag is een geheel getal onder 10000');
const waarden = Object.values(register);
ok(new Set(Object.keys(register)).size === Object.keys(register).length, 'geen dubbele laagnamen');
ok(waarden.every((v, i) => i === 0 || v >= waarden[i - 1]), 'het register staat van laag naar hoog');

const cssBestanden = fs.readdirSync(JS).filter((f) => f.endsWith('.css'));
const telling = {};
for (const f of cssBestanden) {
  const t = geenCommentaar(fs.readFileSync(path.join(JS, f), 'utf8'));
  const waardenHier = [...t.matchAll(/z-index\s*:\s*([^;}]+)/g)].map((m) => m[1].trim());
  if (STRIKT.includes(f)) {
    ok(waardenHier.length > 0, `${f}: bevat lagen`);
    for (const w of waardenHier) {
      const m = /^var\(--ds-laag-([a-z-]+)\)$/.exec(w);
      ok(m && m[1] in register, `${f}: z-index ${w} staat niet in het register (--ds-laag-*)`);
    }
  } else if (f !== 'ds-tokens.css') {
    const los = waardenHier.filter((w) => !/^var\(--ds-laag-[a-z-]+\)$/.test(w) && !/^(var\(|inherit|initial|unset)/.test(w)).length;
    if (los) telling[f] = los;
  }
}

// Zelfcontrole: de strikte controle keurt een losse waarde af.
{
  const fout = (w) => !((m) => m && m[1] in register)(/^var\(--ds-laag-([a-z-]+)\)$/.exec(w));
  ok(fout('40') && fout('var(--ds-laag-bestaatniet)') && !fout('var(--ds-laag-menu)'), 'de strikte controle keurt losse en onbekende lagen af');
}

// Ratel voor de rest.
let basis = {};
try { basis = JSON.parse(fs.readFileSync(BASIS, 'utf8')); } catch { /* eerste keer */ }
if (process.argv.includes('--write')) {
  const hoger = Object.keys(telling).filter((f) => telling[f] > (basis[f] ?? Infinity));
  if (hoger.length && Object.keys(basis).length) { console.error('ds_laag_test --write: een ratel stijgt niet; eerst terug naar de stand in ' + hoger.join(', ')); process.exit(1); }
  fs.writeFileSync(BASIS, JSON.stringify(telling, null, 2) + '\n');
  console.log('ds_laag_basis.json geschreven');
  process.exit(0);
}
for (const [f, c] of Object.entries(telling)) ok(c <= (basis[f] ?? 0), `${f}: ${c} losse z-index-waarden, de stand is ${basis[f] ?? 0} (gebruik --ds-laag-* en draai --write)`);
const lager = Object.keys(basis).filter((f) => (telling[f] ?? 0) < basis[f]);
ok(lager.length === 0, `de stand daalt: draai node scripts/ds_laag_test.mjs --write (${lager.join(', ')})`);

// Inline z-index in JS (#1064): deze bestanden gebruiken alleen var(--ds-laag-*) uit het register.
for (const f of ['menumelding.js', 'startscreen.js']) {
  const t = fs.readFileSync(path.join(JS, f), 'utf8');
  const w = [...t.matchAll(/z-index\s*:\s*([^;'"`}]+)/g)].map((m) => m[1].trim());
  ok(w.length > 0, `${f}: bevat een laag`);
  for (const x of w) { const m = /^var\(--ds-laag-([a-z-]+)\)$/.exec(x); ok(m && m[1] in register, `${f}: inline z-index ${x} hoort een --ds-laag-* uit het register te zijn`); }
}

// Pictogrammen in het pauzemenu: geen tekstteken als content van een ::before.
const pm = geenCommentaar(fs.readFileSync(path.join(JS, 'pausemenu.css'), 'utf8'));
const tekens = [...pm.matchAll(/::before\s*\{[^}]*content:\s*'([^']+)'/g)].map((m) => m[1]).filter((c) => /[←-⇿⌀-➿⬀-⯿]/u.test(c) || /^[•·›+#]$/.test(c));
ok(tekens.length === 0, `pausemenu.css: geen tekstteken als pictogram (${tekens.join(' ')}); gebruik icoon() of een Phosphor-masker`);
const pad = PHOSPHOR.check[1].match(/d="([^"]+)"/)[1];
ok(pm.includes(`d='${pad}'`), 'het vinkjemasker is het Phosphor-pad check (bold) uit phosphordata.js');
const hub = fs.readFileSync(path.join(JS, 'samenhubui.js'), 'utf8');
ok(/RIJ_ICOON/.test(hub) && /pm-hub-ri/.test(hub), 'samenhubui.js: de hubrijen krijgen een Phosphor-icoon');
// Alle gebruikte rij-iconen bestaan in de iconenkaart.
const kaart = fs.readFileSync(path.join(JS, 'iconmap.js'), 'utf8');
const rij = /RIJ_ICOON = \{([^}]*)\}/.exec(hub);
for (const m of (rij ? rij[1] : '').matchAll(/:\s*'([a-z_]+)'/g)) ok(new RegExp(`\\b${m[1]}:\\s*'`).test(kaart), `iconmap.js kent ${m[1]}`);

console.log(`ds_laag_test: ${n - fouten}/${n} controles`);
process.exit(fouten ? 1 : 0);
