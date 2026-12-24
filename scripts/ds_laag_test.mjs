// Lagenregister (z-index) en uniforme CSS-bewaking van het designsysteem (ADR 0096, #1006, #1064):
// - game/js/ds-tokens.css kent --ds-laag-* in @layer tokens; elk CSS-bestand in game/js/ en elk
//   spelerzichtbaar JS-bestand in game/js/ gebruikt uitsluitend var(--ds-laag-*) uit het register (nul losse waarden).
// - Geen enkele spelerzichtbare JS-module injecteert nog een <style>-element (uitgezonderd de 3 dev-tools
//   storydev.js, testmenu.js en trailer.js).
// - Geen legacy knop- of toetsklassen (.m-bp, .m-bg, .m-bt, .hud-key, .m-kc) in game/js/*.css of spelerzichtbare JS.
// - Geen !important in game/js/*.css behalve in ds-beweging.css (reduced-motion) en a11y.css (dev-pad cursor: none).
// - Het icoon-deel van het pauzemenu (ADR 0041): geen tekstteken als pictogram in een ::before, en het
//   vinkjemasker is exact het Phosphor-icoon check (bold) uit phosphordata.js.
//   node scripts/ds_laag_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHOSPHOR } from '../game/js/phosphordata.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(root, 'game', 'js');
const DEV_TOOLS = new Set(['storydev.js', 'testmenu.js', 'trailer.js']);
let n = 0, fouten = 0;
const ok = (c, m) => { n++; if (!c) { fouten++; console.log('FAIL ' + m); } };

const geenCommentaar = (t) => t.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
const tokens = fs.readFileSync(path.join(JS, 'ds-tokens.css'), 'utf8');
ok(/@layer\s+reset,\s*tokens,\s*primitives,\s*screens,\s*a11y\s*;/.test(tokens), 'ds-tokens.css declareert de vijf lagen in vaste volgorde');

const register = {};
for (const m of tokens.matchAll(/--ds-laag-([a-z-]+):\s*(\d+)\s*;/g)) register[m[1]] = Number(m[2]);
ok(Object.keys(register).length >= 10, `het register kent genoeg lagen (${Object.keys(register).length})`);
ok(Object.values(register).every((v) => Number.isInteger(v) && v >= 0 && v < 10000), 'elke laag is een geheel getal onder 10000');
const waarden = Object.values(register);
ok(new Set(Object.keys(register)).size === Object.keys(register).length, 'geen dubbele laagnamen');
ok(waarden.every((v, i) => i === 0 || v >= waarden[i - 1]), 'het register staat van laag naar hoog');

// Geen legacy stylesheets meer
ok(!fs.existsSync(path.join(JS, 'menu.css')), 'legacy menu.css is verwijderd');
ok(!fs.existsSync(path.join(JS, 'ds-menu-zeef.css')), 'legacy ds-menu-zeef.css is verwijderd');
ok(fs.existsSync(path.join(JS, 'ds-screens.css')), 'geconsolideerde ds-screens.css bestaat');
ok(!fs.existsSync(path.join(root, 'scripts', 'ds_laag_basis.json')), 'ratelbestand scripts/ds_laag_basis.json is verwijderd');

// Strikte nultolerantie op alle CSS-bestanden in game/js/
const cssBestanden = fs.readdirSync(JS).filter((f) => f.endsWith('.css')).sort();
for (const f of cssBestanden) {
  const t = geenCommentaar(fs.readFileSync(path.join(JS, f), 'utf8'));
  const waardenHier = [...t.matchAll(/z-index\s*:\s*([^;}]+)/g)].map((m) => m[1].trim());
  for (const w of waardenHier) {
    if (/^(?:auto|inherit|initial|unset)$/.test(w)) continue;
    const m = /^var\(--ds-laag-([a-z-]+)\)$/.exec(w);
    ok(Boolean(m && m[1] in register), `${f}: z-index ${w} staat niet in het register (--ds-laag-*)`);
  }
  const legCls = t.match(/\.(?:m-bp|m-bg|m-bt|hud-key|m-kc)\b/g);
  ok(!legCls, `${f}: bevat legacy knop-/toetsklasse (${legCls ? legCls.join(', ') : ''})`);

  if (f !== 'ds-beweging.css') {
    const imps = [...t.matchAll(/([^;{}]*!important)/g)].map((m) => m[1].trim());
    const ongeoorloofd = f === 'a11y.css'
      ? imps.filter((x) => !/cursor\s*:\s*none\s*!important/.test(x))
      : imps;
    ok(ongeoorloofd.length === 0, `${f}: ongeoorloofde !important (${ongeoorloofd.slice(0, 3).join('; ')})`);
  }
}

// Zelfcontrole: de strikte controle keurt een losse waarde af.
{
  const fout = (w) => !((m) => m && m[1] in register)(/^var\(--ds-laag-([a-z-]+)\)$/.exec(w));
  ok(fout('40') && fout('var(--ds-laag-bestaatniet)') && !fout('var(--ds-laag-menu)'), 'de strikte controle keurt losse en onbekende lagen af');
}

// Strikte nultolerantie op alle spelerzichtbare JS-bestanden in game/js/
const jsBestanden = fs.readdirSync(JS).filter((f) => f.endsWith('.js') && !DEV_TOOLS.has(f)).sort();
let rawZJs = [], inlineStyleJs = [], legClsJs = [];
for (const f of jsBestanden) {
  const t = fs.readFileSync(path.join(JS, f), 'utf8');
  if (/(?:z-index|zIndex)\s*[:=]\s*['"]?-?\d+\b/.test(t)) rawZJs.push(f);
  if (/createElement\s*\(\s*['"]style['"]\s*\)/.test(t)) inlineStyleJs.push(f);
  const codeZonderComment = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/.*$/gm, '');
  if (/<style[\s>]/.test(codeZonderComment)) inlineStyleJs.push(f);
  if (/\b(?:m-bp|m-bg|m-bt|hud-key|m-kc)\b/.test(codeZonderComment)) legClsJs.push(f);
}
ok(rawZJs.length === 0, `spelerzichtbare JS zonder losse z-index (gevonden in: ${rawZJs.join(', ')})`);
ok(inlineStyleJs.length === 0, `spelerzichtbare JS zonder inline <style>-injectie (gevonden in: ${[...new Set(inlineStyleJs)].join(', ')})`);
ok(legClsJs.length === 0, `spelerzichtbare JS zonder legacy knop-/toetsklassen (gevonden in: ${legClsJs.join(', ')})`);

// Pictogrammen in het pauzemenu: geen tekstteken als content van een ::before.
const pm = geenCommentaar(fs.readFileSync(path.join(JS, 'pausemenu.css'), 'utf8'));
const tekens = [...pm.matchAll(/::before\s*\{[^}]*content:\s*'([^']+)'/g)].map((m) => m[1]).filter((c) => /[←-⇿⌀-➿⬀-⯿]/u.test(c) || /^[•·›+#]$/.test(c));
ok(tekens.length === 0, `pausemenu.css: geen tekstteken als pictogram (${tekens.join(' ')}); gebruik icoon() of een Phosphor-masker`);
const pad = PHOSPHOR.check[1].match(/d="([^"]+)"/)[1];
ok(pm.includes(`d='${pad}'`), 'het vinkjemasker is het Phosphor-pad check (bold) uit phosphordata.js');
const hub = fs.readFileSync(path.join(JS, 'samenhubui.js'), 'utf8');
ok(/RIJ_ICOON/.test(hub) && /pm-hub-ri/.test(hub), 'samenhubui.js: de hubrijen krijgen een Phosphor-icoon');
const kaart = fs.readFileSync(path.join(JS, 'iconmap.js'), 'utf8');
const rij = /RIJ_ICOON = \{([^}]*)\}/.exec(hub);
for (const m of (rij ? rij[1] : '').matchAll(/:\s*'([a-z_]+)'/g)) ok(new RegExp(`\\b${m[1]}:\\s*'`).test(kaart), `iconmap.js kent ${m[1]}`);

console.log(`ds_laag_test: ${n - fouten}/${n} controles`);
process.exit(fouten ? 1 : 0);
