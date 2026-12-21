// Laadbudget van de webversie (#1428), puur en zonder bouw: hoeveel losse modules en bytes (ruw) gaan er in de eerste golf mee, en
// hoeveel van die modules zijn te bundelen volgens het bundelplan? Een vast plafond met 3% speling, zodat een nieuwe module in de
// startgolf opvalt; een module die lui wordt (dynamic import) verlaagt het plafond via `--schrijf`. Doel van #1428: enkele tientallen
// bestanden; de bundelstap (--bundle, ADR 0066) en het pak (--pack) lossen dat in de bouw op, dit bewaakt de invoer ervan.
// Draai: node scripts/web_laadbudget_test.mjs [--schrijf]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reachableFromMain, preloadStats } from '../web/preload.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'game');
const BASIS = path.join(ROOT, 'scripts', 'web_laadbudget_basis.json');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rels = walk(path.join(GAME, 'js')).map((f) => path.relative(GAME, f).split(path.sep).join('/')).filter((f) => /\.m?js$/.test(f));
const lees = (f) => fs.readFileSync(path.join(GAME, f), 'utf8');
const reach = reachableFromMain(rels, lees);
const stats = preloadStats(rels, (f) => fs.statSync(path.join(GAME, f)).size, { reachable: reach });
const metaUrl = [...reach].filter((f) => /import\.meta\.url/.test(lees(f))).length;
const gemeten = { modules: stats.files, ruweMB: +(stats.bytes / 1e6).toFixed(2), metaUrl };

// de teller zelf, op een klein synthetisch geval
{
  const bron = { 'js/main.js': "import './a.js'; import('./lui.js');", 'js/a.js': 'export const a = 1;', 'js/lui.js': '', 'js/dood.js': '' };
  const r = reachableFromMain(Object.keys(bron), (f) => bron[f]);
  assert.deepEqual([...r].sort(), ['js/a.js', 'js/main.js'], 'een lui import() telt niet mee in de startgolf');
}

if (process.argv.includes('--schrijf')) {
  fs.writeFileSync(BASIS, JSON.stringify({ ...gemeten, speling: 0.03 }, null, 1) + '\n');
  console.log('web_laadbudget_test: basis geschreven', gemeten);
} else {
  const basis = JSON.parse(fs.readFileSync(BASIS, 'utf8'));
  const mag = (n) => Math.ceil(n * (1 + basis.speling));
  assert.ok(gemeten.modules <= mag(basis.modules), `de startgolf is gegroeid: ${gemeten.modules} modules (plafond ${mag(basis.modules)}); maak de nieuwe module lui of zet de basis bewust hoger`);
  assert.ok(gemeten.ruweMB <= +(basis.ruweMB * (1 + basis.speling)).toFixed(2), `de startgolf is gegroeid: ${gemeten.ruweMB} MB ruw (basis ${basis.ruweMB})`);
  assert.ok(gemeten.metaUrl <= basis.metaUrl, `meer modules met import.meta.url (${gemeten.metaUrl} > ${basis.metaUrl}): die blokkeren bundelen`);
  console.log(`web_laadbudget_test: ok (${gemeten.modules} modules, ${gemeten.ruweMB} MB ruw in de startgolf; ${metaUrl} met import.meta.url)`);
}
