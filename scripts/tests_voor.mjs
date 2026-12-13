// Welke tests horen bij mijn wijziging (#1654):
//   node scripts/tests_voor.mjs                 gewijzigde bestanden t.o.v. HEAD (werkboom) plus commits sinds --from
//   node scripts/tests_voor.mjs --from=<basis>  alle bestanden die sinds <basis> veranderd zijn
//   node scripts/tests_voor.mjs game/js/x.js    expliciete bestanden
//   --direct   alleen tests die het bestand zelf importeren (geen keten)
//   --run      draai de gevonden tests met gewone node (stopt bij de eerste rode)
// De kern (scripts/lib/testsvoor.mjs) volgt de importgrafiek van game/js en scripts/.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { testsVoor } from './lib/testsvoor.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const from = (args.find((a) => a.startsWith('--from=')) || '').slice(7);
const direct = args.includes('--direct');
const run = args.includes('--run');
let changed = args.filter((a) => !a.startsWith('--')).map((a) => a.split(String.fromCharCode(92)).join('/'));

const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).split('\n').map((s) => s.trim()).filter(Boolean);

if (!changed.length) {
  changed = from ? git('diff', '--name-only', `${from}...HEAD`) : [];
  changed.push(...git('diff', '--name-only', 'HEAD'), ...git('ls-files', '--others', '--exclude-standard'));
  changed = [...new Set(changed)];
}

function walk(dir, out) {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== 'world') walk(rel, out); }
    else if (/\.(m?js|cjs)$/.test(e.name)) out.push(rel);
  }
}
const list = [];
walk('game/js', list);
walk('scripts', list);
const files = {};
for (const f of list) files[f] = fs.readFileSync(path.join(root, f), 'utf8');

const { tests, direct: dir } = testsVoor(changed.filter((c) => /\.(m?js|cjs)$/.test(c)), files);
const gekozen = direct ? dir : tests;
if (!gekozen.length) { console.log('Geen test gevonden die deze wijziging raakt. Voeg er een toe.'); process.exit(0); }
for (const t of gekozen) console.log(t);
if (run) {
  for (const t of gekozen) {
    const r = spawnSync(process.execPath, [t], { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) { console.error(`ROOD: ${t}`); process.exit(1); }
  }
}
