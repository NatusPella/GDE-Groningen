// Samen spelen-schermen op het designsysteem (#1001): serverbrowser, wachtkamer, overlay (Meedoen? J/N, hostwissel, wachten),
// moeilijkheidsstem en de spelerslijst. Alleen lezen, geen browser. Controleert per bestand: geen hex of rgb, geen glas
// (verloop, vervaging), geen eigen <svg>, geen lettertype buiten de tokens, geen letterlijke fontgrootte onder 13 px; en per
// scherm dat het een zeefdrukwortel heeft (gm-zeef, ds-zeef of een ds-z-kaart). Samen spelen: alles is lokale weergave per speler.
//   node scripts/samenspelen_ds_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
let n = 0, fails = 0;
const ok = (c, naam, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${naam}${info ? ` (${info})` : ''}`); } };

const JS = ['lobbyui', 'serverbrowserui', 'serverbrowser', 'serverbrowserbron', 'coopoverlay', 'coophold', 'coopmeedoen', 'difficultyvote', 'multiplayerhostwisselui', 'coophostwissel'].map((f) => `game/js/${f}.js`);
const CSS = ['game/js/samenspelen.css'];
const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/;
const RGB = /rgba?\(\s*\d/;

for (const f of [...JS, ...CSS]) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  const src = lees(f);
  // zonder commentaar en zonder #-verwijzingen naar issues
  const kaal = src.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n').replace(/#\d+/g, '');
  const kleur = kaal.split('\n').filter((l) => (HEX.test(l) || RGB.test(l)) && !/&#|href="#|id="#|getElementById|querySelector|\.hash|'#'|"#"/.test(l));
  ok(kleur.length === 0, `${f}: geen losse kleur`, kleur[0] && kleur[0].trim().slice(0, 80));
  ok(!/(?:linear|radial|conic)-gradient\(/.test(kaal) || /ds3-effect/.test(src), `${f}: geen verloop`);
  ok(!/backdrop-filter\s*:\s*(?!\s*none)/.test(kaal), `${f}: geen vervaging`);
  ok(!/<svg\b/.test(kaal), `${f}: geen eigen svg (icons.js)`);
  ok(!/--gron-green/.test(kaal), `${f}: niet op het oude glaspalet`);
  const letters = [...kaal.matchAll(/font-family\s*:\s*([^;}`'"]+)/g)].map((m) => m[1].trim()).filter((v) => !/^var\(|^inherit/.test(v));
  ok(letters.length === 0, `${f}: geen lettertype buiten de tokens`, letters[0]);
  const klein = [...kaal.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/g)].filter((m) => Number(m[1]) < 13).map((m) => m[0]);
  ok(klein.length === 0, `${f}: geen fontgrootte onder 13 px`, klein[0]);
}

// de roots
const sb = lees('game/js/serverbrowserui.js');
ok(/className = 'gm gm-zeef sb-wrap'/.test(sb), 'de serverbrowser draait op de zeefdrukwortel');
const ov = lees('game/js/coopoverlay.js');
ok(/class="gm gm-zeef cp-overlay"/.test(ov) && /ds-z-kaart/.test(ov), 'de overlay (Meedoen?, hostwissel, wachten) is een zeefdrukkaart op gm-zeef');
ok(/ds-z-knop/.test(ov), 'de overlayknoppen komen uit ds-components.css');
const lb = lees('game/js/lobbyui.js');
ok(/ds-z-/.test(lb), 'de wachtkamer gebruikt de ds-z-onderdelen');
ok(/icoon\(/.test(lb) || /icoon\(/.test(sb), 'de lobby of de serverbrowser tekent iconen via icoon()');

console.log(`samenspelen_ds_test: ${n - fails}/${n} controles`);
process.exit(fails ? 1 : 0);
