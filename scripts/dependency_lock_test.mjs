// Guards the Dependabot fixes of 10-12 (#1460): no copy in the desktop or android lockfile may fall
// back into a range with an open advisory, and the rimraf stand-in under `temp` keeps the
// callback and sync API that temp uses. Offline: reads only the lockfiles, no npm audit.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

const parse = (v) => v.split('-')[0].split('.').map(Number);
const cmp = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

// [package, predicate that is true for a vulnerable version, advisory note]
const RULES = [
  ['tar', (v) => cmp(v, '8.0.2') < 0, 'tar < 8.0.2 (o.a. GHSA-7c32-79xj-j3jp)'],
  ['cross-spawn', (v) => cmp(v, '7.0.0') >= 0 && cmp(v, '7.1.1') < 0, 'cross-spawn 7.0.0-7.1.0 (GHSA-w3gc-668g-rf8f)'],
  ['glob', (v) => cmp(v, '14.0.6') < 0, 'glob <= 14.0.5 (GHSA-c6wh-w8c3-cv3g)'],
  ['minimatch', (v) => cmp(v, '7.4.0') >= 0 && cmp(v, '11.0.10') < 0, 'minimatch 7.4.0-11.0.9 (GHSA-c859-jr93-m5j4, GHSA-3924-r96c-gp9w)'],
];

for (const dir of ['desktop', 'android']) {
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, dir, 'package-lock.json'), 'utf8'));
  for (const [key, meta] of Object.entries(lock.packages || {})) {
    if (!key || meta.link || !meta.version) continue;
    const name = meta.name || key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    for (const [pkg, bad, note] of RULES) {
      if (name === pkg) ok(!bad(meta.version), `${dir}: ${key}@${meta.version} valt in ${note}`);
    }
  }
}

// The stand-in replaces rimraf 2 under temp (electron-winstaller); rimraf 2 pulls in glob 7.
const desktopLock = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package-lock.json'), 'utf8'));
ok(!desktopLock.packages['node_modules/temp/node_modules/rimraf'], 'desktop: temp heeft geen eigen rimraf-kopie (override $rimraf)');
ok(desktopLock.packages['node_modules/rimraf']?.resolved === 'shims/rimraf-fs', 'desktop: rimraf wijst naar shims/rimraf-fs');

const require = createRequire(import.meta.url);
const rimraf = require(path.join(ROOT, 'desktop', 'shims', 'rimraf-fs', 'index.js'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-rimraf-'));
fs.mkdirSync(path.join(tmp, 'a', 'b'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'a', 'b', 'f.txt'), 'x');
rimraf.sync(path.join(tmp, 'a'), { maxBusyTries: 6 });
ok(!fs.existsSync(path.join(tmp, 'a')), 'rimraf.sync verwijdert een map met inhoud');
rimraf.sync(path.join(tmp, 'bestaat-niet'));
ok(true, 'rimraf.sync op een ontbrekend pad gooit niet');
fs.mkdirSync(path.join(tmp, 'c', 'd'), { recursive: true });
await new Promise((resolve) => rimraf(path.join(tmp, 'c'), { maxBusyTries: 6 }, (err) => {
  ok(err === null, 'rimraf(pad, opties, cb) roept cb zonder fout aan');
  ok(!fs.existsSync(path.join(tmp, 'c')), 'rimraf(pad, opties, cb) verwijdert de map');
  resolve();
}));
fs.rmSync(tmp, { recursive: true, force: true });

console.log(fails ? `dependency_lock_test: ${fails} fout` : `dependency_lock_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
