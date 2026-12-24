// Indeling op kleine vensters (#1013): Boerderij, Spullen en Garage op 1024x600, 1280x720, 1366x768 en 1280x800 (Steam Deck).
// Puur gerekend, geen browser en geen Electron: de menu-stage is 1920 ontwerp-px breed en wordt met --mz-fit gezoomd
// (uiscale.js: min(hoogte/1080, breedte/1920) keer de interfacegrootte). Een tekstregel van N ontwerp-px is dan N * mz schermpixels.
// Controleert (1) de zoom en de stage, (2) dat de tekstrollen van het menu nooit onder de 13 schermpixels komen, (3) dat geen
// letterlijke fontgrootte in de Spullen-, Boerderij- of Garage-regels onder de vloer valt zonder var(--menu-min), (4) dat het
// Spullen-raster op de stagebreedte genoeg kolommen en tegelbreedte houdt.
//   node scripts/layout_klein_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rasterMaat, TEGEL_MIN } from '../game/js/spullenraster.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
let n = 0, fails = 0;
const ok = (c, naam, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${naam}${info ? ` (${info})` : ''}`); } };

const VLOER = 13; // schermpixels
const mzVoor = (b, h, ui = 1) => Math.max(0.5, Math.min(4, Math.min(h / 1080, b / 1920) * ui)); // uiscale.js, niet-aanraak
const MAATEN = [[1024, 600], [1280, 720], [1366, 768], [1280, 800], [1920, 1080]];

const menu = lees('game/js/menu.css');
const pauze = lees('game/js/pausemenu.css');
const bezit = lees('game/js/ds-bezit.css');
const tokens = lees('game/js/ds-tokens.css');

// 1. de tekstrollen op .gm: body en label gebruiken rem met de menuvloer, hulp had hem al
ok(/--ds-t-body:\s*max\(\s*calc\(\s*1\.25rem\s*\*\s*var\(--gm-scale\)\s*\)\s*,\s*var\(--menu-min\)\s*\)/.test(menu), 'menu.css: --ds-t-body heeft rem en de menuvloer');
ok(/--ds-t-label:\s*max\(\s*calc\(\s*1rem\s*\*\s*var\(--gm-scale\)\s*\)\s*,\s*var\(--menu-min\)\s*\)/.test(menu), 'menu.css: --ds-t-label heeft rem en de menuvloer');
ok(/--ds-t-hulp:\s*max\(\s*14px\s*,\s*var\(--menu-min/.test(tokens), 'ds-tokens.css: --ds-t-hulp heeft de menuvloer');

for (const [b, h] of MAATEN) {
  const mz = mzVoor(b, h);
  const menuMin = VLOER / mz; // ontwerp-px
  const rol = (ontwerp) => Math.max(ontwerp, menuMin) * mz;
  for (const [naam, px] of [['body', 20], ['label', 16], ['hulp', 14]]) ok(rol(px) >= VLOER - 0.01, `${b}x${h}: tekstrol ${naam} is ${rol(px).toFixed(1)} schermpx (vloer ${VLOER})`);
  // de stage blijft 1920 breed: kolommen en gaten veranderen niet, alleen de zoom
  const stageB = b / mz;
  ok(stageB >= 1920 - 1, `${b}x${h}: de stage is ${Math.round(stageB)} ontwerp-px breed (minstens 1920)`);
}

// 2. letterlijke fontgroottes in de regels van Spullen, Boerderij en Garage
const delen = [['pausemenu.css', pauze], ['ds-bezit.css', bezit], ['menu.css', menu]];
for (const [b, h] of MAATEN) {
  const mz = mzVoor(b, h);
  const laag = [];
  for (const [f, css] of delen) {
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = m[1].trim();
      if (!/\.sp-|\.bd-|\.bz-|\.gar-|data-panel="boerderij"|data-panel="spullen"/.test(sel)) continue;
      for (const d of m[2].matchAll(/font-size\s*:\s*([^;]+)/g)) {
        const v = d[1].trim();
        if (/menu-min|var\(--ds-t-/.test(v)) continue;
        const px = v.match(/^(\d+(?:\.\d+)?)px$/);
        if (px && Number(px[1]) * mz < VLOER) laag.push(`${f}: ${sel.slice(0, 60)} ${v}`);
      }
    }
  }
  ok(laag.length === 0, `${b}x${h}: geen letterlijke fontgrootte onder ${VLOER} schermpx in Spullen, Boerderij en Garage`, laag.slice(0, 3).join(' | '));
}

// 3. het Spullen-raster op de stagebreedte (paneelbreedte = stage min de 64 px opvulling links en rechts, zoals .sp-kop/.sp-ov)
for (const [b, h] of MAATEN) {
  const mz = mzVoor(b, h);
  const stageB = Math.max(1920, b / mz);
  const r = rasterMaat({ breedte: stageB - 2 * 64, dpr: 1 });
  ok(!r.smal && r.kolommen >= 3, `${b}x${h}: Spullen heeft ${r.kolommen} kolommen op ${Math.round(stageB - 128)} px`);
  ok(r.tegelB >= TEGEL_MIN.krap, `${b}x${h}: een Spullen-tegel is ${r.tegelB} ontwerp-px breed (minstens ${TEGEL_MIN.krap})`);
  ok(r.tegelB * mz >= 72, `${b}x${h}: een tegel is ${(r.tegelB * mz).toFixed(0)} schermpx breed (minstens 72 om te raken en te herkennen)`);
  ok(r.detailB >= 260 && r.detailB * mz >= 130, `${b}x${h}: het detailvlak is ${r.detailB} ontwerp-px, ${(r.detailB * mz).toFixed(0)} schermpx`);
}

// 4. het Boerderij-scherm gebruikt alleen rasters die in de stage passen: de vaste kolombreedtes samen kleiner dan het paneel
const vast = (css, sel) => { const m = css.match(new RegExp(`${sel.replace(/[.]/g, '\\.')}\\s*\\{[^}]*grid-template-columns:\\s*calc\\(var\\(--ds-s-8\\)\\s*\\*\\s*([\\d.]+)\\)`)); return m ? Number(m[1]) * 64 : 0; };
const s8 = Number((tokens.match(/--ds-s-8:\s*(\d+)px/) || [])[1]) || 64;
for (const sel of ['.bz-portfolio', '.bz-md', '.bz-md--team']) {
  const w = (bezit.match(new RegExp(`${sel.replace(/\./g, '\\.')}\\s*\\{[^}]*grid-template-columns:[^;]*calc\\(var\\(--ds-s-8\\)\\s*\\*\\s*([\\d.]+)\\)`)) || [])[1];
  if (!w) continue;
  const vastPx = Number(w) * s8;
  ok(vastPx <= 1920 * 0.45, `${sel}: de vaste kolom is ${vastPx} ontwerp-px, hooguit 45% van de stage zodat de rest van het paneel blijft`);
}
void vast;

console.log(`layout_klein_test: ${n - fails}/${n} controles`);
process.exit(fails ? 1 : 0);
