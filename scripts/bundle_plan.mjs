// Bundelplan (#1072 fase 3, ADR 0066): wat zit er in het statische deel van main.js en wat belet een bundel?
//   node scripts/bundle_plan.mjs [--json]
// Telt de modules die main.js statisch bereikt (web/preload.mjs reachableFromMain), welke daarvan import.meta.url gebruiken (esbuild zou
// die naar de bundel laten wijzen: een asset- of workerpad breekt) en welke dynamische import()-doelen er zijn (blijven eigen chunks).
// Een module met import.meta.url mag niet in een bundel tenzij hij een eigen bestand blijft; dan moet alles wat hij importeert ook dat
// bestand delen (anders bestaan er twee instanties van een module), dus de dichtheid van die modules in de graaf bepaalt of bundelen kan.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reachableFromMain } from '../web/preload.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'game');
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, o) : o.push(p); } return o; };
const rels = walk(path.join(GAME, 'js')).map((f) => path.relative(GAME, f).split(path.sep).join('/')).filter((f) => /\.m?js$/.test(f));
const src = (f) => fs.readFileSync(path.join(GAME, f), 'utf8');
const reach = reachableFromMain(rels, src);
const metaUrl = [...reach].filter((f) => /import\.meta\.url/.test(src(f)));
const dyn = new Set();
for (const f of reach) for (const m of src(f).matchAll(/import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
  const parts = [];
  for (const seg of (f.slice(0, f.lastIndexOf('/') + 1) + m[1]).split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.' && seg !== '') parts.push(seg); }
  dyn.add(parts.join('/'));
}
const dynOnly = [...dyn].filter((f) => !reach.has(f));
// importeurs per module (binnen de statische graaf): wie importeert een import.meta.url-module?
const STATIC = /(?:^|\n)\s*(?:import|export)\s[^'"\n]*?from\s*['"](\.[^'"]+)['"]|(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g;
const resolve = (f, spec) => { const parts = []; for (const seg of (f.slice(0, f.lastIndexOf('/') + 1) + spec).split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.' && seg !== '') parts.push(seg); } return parts.join('/'); };
const importers = new Map();
for (const f of reach) for (const m of src(f).matchAll(STATIC)) { const r = resolve(f, m[1] || m[2]); (importers.get(r) || importers.set(r, []).get(r)).push(f); }
const bytes = (fs_) => fs_.reduce((s, f) => s + fs.statSync(path.join(GAME, f)).size, 0);
const res = {
  modules: rels.length, statisch: reach.size, statischMB: +(bytes([...reach]) / 1e6).toFixed(2),
  metaUrl: metaUrl.length, metaUrlLijst: metaUrl,
  metaUrlMetImporteurs: metaUrl.filter((f) => (importers.get(f) || []).length > 0).length,
  dynamischeDoelenBuitenGraaf: dynOnly.length, dynamischeMB: +(bytes(dynOnly) / 1e6).toFixed(2),
};
if (process.argv.includes('--json')) console.log(JSON.stringify(res, null, 1));
else {
  console.log(`modules in game/js: ${res.modules}; statisch bereikbaar vanaf main.js: ${res.statisch} (${res.statischMB} MB ruw)`);
  console.log(`daarvan met import.meta.url: ${res.metaUrl} (${res.metaUrlMetImporteurs} worden door een andere statische module geimporteerd)`);
  console.log(`dynamische import()-doelen buiten de statische graaf (eigen chunks): ${res.dynamischeDoelenBuitenGraaf} (${res.dynamischeMB} MB ruw)`);
  for (const f of metaUrl) console.log('  import.meta.url: ' + f + ' <- ' + ((importers.get(f) || []).slice(0, 2).join(', ') || 'geen'));
}
