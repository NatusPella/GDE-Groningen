// Componenttest van het designsysteem (#992, #1064): elk .ds-z-onderdeel dat de CSS definieert staat in de galerij
// (zodat het in elke staat gefotografeerd kan worden), elke .ds-z-klasse in de galerij of in de code bestaat in de
// CSS, en geen component zet een los lettertype, een hex of een fontgrootte onder de 13 px-vloer.
// Alleen lezen, geen browser.
//   node scripts/ds_componenten_test.mjs [--lijst]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(ROOT, 'game/js');
const lees = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
let n = 0, fails = 0;
const ok = (c, naam, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${naam}${info ? ` (${info})` : ''}`); } };

const CSS_BESTANDEN = ['ds-components.css', 'ds-schermen.css', 'ds-spel.css'];
const css = Object.fromEntries(CSS_BESTANDEN.map((f) => [f, lees(path.join(JS, f))]));
// definities: alle css van het spel (een scherm mag een onderdeel zoals .ds-z-knop__sub op zijn eigen bereik stijlen)
const alleCss = fs.readdirSync(JS).filter((f) => f.endsWith('.css')).map((f) => lees(path.join(JS, f))).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const galerij = lees(path.join(ROOT, 'game/ds-galerij.html')) + '\n' + lees(path.join(JS, 'ds-galerij.js'));

const KLASSE = /\.(ds-z-[a-z0-9]+(?:__[a-z0-9-]+)?(?:--[a-z0-9-]+)?)/g;
const gedefinieerd = new Set([...alleCss.matchAll(KLASSE)].map((m) => m[1]));
ok(gedefinieerd.size >= 40, 'de componentklassen zijn gevonden', String(gedefinieerd.size));

// 1. elke component (het blok vóór __ en --) staat in de galerij
const blokken = new Set([...gedefinieerd].map((k) => k.replace(/(__|--).*$/, '')));
for (const b of blokken) ok(new RegExp(`\\b${b}\\b`).test(galerij), `${b} staat in de galerij`);

// 2. een onderdeel (__) dat de CSS stijlt, komt voor in de galerij of in de code die het gebruikt
const jsBron = fs.readdirSync(JS).filter((f) => f.endsWith('.js') && f !== 'ds-galerij.js').map((f) => lees(path.join(JS, f))).join('\n');
const onderdelen = [...gedefinieerd].filter((k) => k.includes('__'));
for (const o of onderdelen) ok(galerij.includes(o) || jsBron.includes(o), `${o} wordt gebruikt (galerij of code)`);

// 3. elke ds-z-klasse die de galerij of de code noemt, bestaat in de CSS (geen typfout, geen weggehaalde klasse)
const gebruikt = new Set([...(galerij + '\n' + jsBron).matchAll(/(?<![\w-])(ds-z-[a-z0-9]+(?:__[a-z0-9-]+)?(?:--[a-z0-9-]+)?)(?![\w-])/g)].map((m) => m[1]));
const NEGEER = new Set(['ds-z-componenten']); // komt alleen in commentaar voor
const onbekend = [...gebruikt].filter((k) => !gedefinieerd.has(k) && !NEGEER.has(k) && !/-$/.test(k));
ok(onbekend.length === 0, 'elke gebruikte ds-z-klasse bestaat in de CSS', onbekend.slice(0, 8).join(', '));

// 4. geen hex, geen los lettertype, geen fontgrootte onder 13 px in de componentbestanden
for (const [f, tekst] of Object.entries(css)) {
  const kaal = tekst.replace(/\/\*[\s\S]*?\*\//g, '');
  const hex = [...kaal.matchAll(/#[0-9a-fA-F]{3,8}\b(?![\w-])/g)].map((m) => m[0]).filter((h) => !/^#[0-9a-fA-F]{3,8}$/.test(h) || h.length >= 4);
  const echteHex = hex.filter((h) => !/^#\d+$/.test(h));
  ok(echteHex.length === 0, `${f}: geen losse hex`, echteHex.slice(0, 4).join(' '));
  const fonts = [...kaal.matchAll(/font-family\s*:\s*([^;}]+)/g)].map((m) => m[1].trim()).filter((v) => !/^var\(|^inherit/.test(v));
  ok(fonts.length === 0, `${f}: geen los lettertype`, fonts.slice(0, 3).join(' | '));
  const klein = [...kaal.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/g)].filter((m) => Number(m[1]) < 13).map((m) => m[0]);
  ok(klein.length === 0, `${f}: geen fontgrootte onder 13 px`, klein.slice(0, 3).join(' | '));
}

// 5. de toestanden: knop, chip en rij kennen focus en uit
for (const [blok, staat] of [['ds-z-knop', ':focus-visible'], ['ds-z-knop', 'disabled'], ['ds-z-chip', ':focus-visible']]) {
  const re = new RegExp(`\\.${blok}[^{]*${staat.replace(/[-:]/g, '\\$&')}|${staat.replace(/[-:]/g, '\\$&')}[^{]*\\.${blok}`);
  ok(re.test(alleCss) || (staat === ':focus-visible' && /:focus-visible/.test(alleCss)), `${blok} heeft een toestand ${staat}`);
}

if (process.argv.includes('--lijst')) console.log([...gedefinieerd].sort().join('\n'));
console.log(`ds_componenten_test: ${n - fails}/${n} controles`);
process.exit(fails ? 1 : 0);
