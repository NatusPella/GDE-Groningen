// Ijking van de CPU-throttle (ADR 0074): meet hoeveel trager vast JS-werk wordt bij --cpu-throttle=<n> en schrijft de verhouding
// per patroon. Gebruikt run.mjs met PERF_ROUTES_FILE (geen spelroutes), dus dezelfde Electron, hetzelfde venster en dezelfde throttle-route.
//   node scripts/perf/throttle_ijk.mjs --out=<map> [--throttles=1,1.25,1.5,2] [--slot=<lockbestand>] [--wacht=30]
// Uitvoer: <out>/ijk.json en een tabel op stdout. Ook de Electron-slotregels van perfdoel.mjs gelden.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { neemSlot, STANDAARD_SLOT } from './perfdoel.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const out = path.resolve(arg('out', '.scr/ijk'));
fs.mkdirSync(out, { recursive: true });
const throttles = arg('throttles', '1,1.25,1.5,2').split(',').map(Number);
const res = {};
for (const t of throttles) {
  const naam = `ijk-x${String(t).replace('.', '_')}`;
  const geef = await neemSlot(path.resolve(arg('slot', STANDAARD_SLOT)), { maxWachtMs: Number(arg('wacht', 30)) * 60e3, info: { taak: naam } });
  try {
    const env = { ...process.env, PERF_OUT: out, PERF_ROUTES_FILE: path.join(HERE, 'throttle_ijk.page.js'), PERF_PROFILE_DIR: arg('profiel-dir', path.resolve(HERE, '..', '..', '.scr', 'profielen')) };
    await new Promise((r) => { const c = spawn(process.execPath, [path.join(HERE, 'run.mjs'), naam, ...(t > 1 ? [`--cpu-throttle=${t}`] : [])], { env, stdio: 'inherit' }); c.on('exit', r); });
  } finally { geef(); }
  try { res[t] = JSON.parse(fs.readFileSync(path.join(out, `${naam}.json`), 'utf8')).routes.ijk; } catch { res[t] = null; }
}
const basis = res[1];
const verh = {};
for (const [t, v] of Object.entries(res)) if (v && basis) verh[t] = Object.fromEntries(['aMedMs', 'bCbMedMs', 'bIntervalMedMs', 'cMedMs', 'cAvgMs'].map((k) => [k, +(v[k] / basis[k]).toFixed(2)]));
fs.writeFileSync(path.join(out, 'ijk.json'), JSON.stringify({ metingen: res, verhouding: verh }, null, 1));
console.log('\nthrottle | A lus | B callback | B interval | C brok med | C brok gem  (verhouding t.o.v. throttle 1)');
for (const [t, v] of Object.entries(verh)) console.log(`${t}x | ${v.aMedMs} | ${v.bCbMedMs} | ${v.bIntervalMedMs} | ${v.cMedMs} | ${v.cAvgMs}`);
