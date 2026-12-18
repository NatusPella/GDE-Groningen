// Gepaarde A/B-meting op de vaste perf-routes (a7, spoor, ...) voor renderwerk: twee of meer gestagede builds (of dezelfde build met
// verschillende url-vlaggen) om en om, per ronde in wisselende volgorde, op een stand (Ultra of High) met vaste resolutie, zonder
// hitchsonde (die kost 4 tot 8 ms hoofdthreadtijd) en met de GPU-tijdquery rond elke rAF. Elke run neemt het Electron-slot
// (lockbestand, wx) en ruimt het op. Per route en build: wandklok-p50/p95, werktijd-p95 (cpuP95, de rAF-callbacks), GPU-ms (gpuAvg),
// mcpu (hoofdthread uit de threadsampler), draws; daarna het gepaarde verschil per ronde t.o.v. de eerste build.
//   node scripts/perf/abroutes.mjs --builds=base:<gamemap>,nieuw:<gamemap>[|vlag+vlag] [--routes=a7,spoor] [--stand=ultra|hoog] [--rounds=3]
//        [--dur=20000] [--out=<map>] [--tag=ab1] [--gpupass] [--resolutie=1] [--extra=sleutel:waarde,...] [--wacht=30] [--slot=<lockbestand>]
// build-vlag off=<stap>/<stap>: perfoff-stappen uit voor alleen die build; set=<sleutel:waarde>/...: instelling erbij voor alleen die build.
// --gpupass: GPU-tijd per pass (PERF_GPUPASS, scripts/perf/routes.js) in plaats van de rAF-query; per pass een tabel.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { levelSettings } from '../../game/js/qualityladder.js';
import { neemSlot, STANDAARD_SLOT } from './perfdoel.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const vlag = (k) => process.argv.includes(`--${k}`);
const builds = arg('builds', '').split(',').filter(Boolean).map((b) => { const i = b.indexOf(':'); const [dir, extra = ''] = b.slice(i + 1).split('|'); return { name: b.slice(0, i), dir: path.resolve(dir), flags: extra.split('+').filter(Boolean) }; });
if (!builds.length) { console.error('gebruik: --builds=naam:<gamemap>[|vlag+vlag][,naam:<gamemap>]'); process.exit(2); }
const ROUTES = arg('routes', 'a7,spoor');
const STAND = { ultra: 'hoog', hoog: 'vlot' }[arg('stand', 'ultra')] || arg('stand');
const ROUNDS = Number(arg('rounds', 3));
const OUT = path.resolve(arg('out', '.scr/ab'));
const TAG = arg('tag', 'ab');
const RES = Number(arg('resolutie', 1));
const slotPad = path.resolve(arg('slot', STANDAARD_SLOT));
fs.mkdirSync(OUT, { recursive: true });
const electron = process.env.ELECTRON_EXE;
const EXTRA = Object.fromEntries(arg('extra', '').split(',').filter(Boolean).map((kv) => { const i = kv.indexOf(':'); const v = kv.slice(i + 1); return [kv.slice(0, i), v === 'true' ? true : v === 'false' ? false : Number.isNaN(Number(v)) ? v : Number(v)]; }));
const preset = Object.entries({ ...levelSettings(STAND), resolution: RES, autoResolution: false, ...EXTRA }).map(([k, v]) => `${k}:${v}`).join(',');
const slaap = (ms) => new Promise((r) => setTimeout(r, ms));

async function once(b, round) {
  const naam = `${TAG}-${b.name}-${arg('stand', 'ultra')}-r${round}`;
  const geef = await neemSlot(slotPad, { maxWachtMs: Number(arg('wacht', 30)) * 60e3, info: { werkboom: path.resolve(HERE, '..', '..'), taak: naam } });
  try {
    const env = { ...process.env, PERF_OUT: OUT, PERF_ONLY: ROUTES, PERF_DUR: arg('dur', '20000'), PERF_SIM: '0', GDE_GAME_DIR: b.dir, PERF_PROFILE_DIR: path.resolve('.scr/prof') };
    if (electron) env.ELECTRON_EXE = electron;
    if (vlag('gpupass')) { env.PERF_GPUPASS = '1'; env.PERF_NOGPU = '1'; }
    // een vlag off=<naam>/<naam> zet die perfoff-stappen uit (PERF_OFF_INIT) voor alleen deze build: zelfde stage, A/B op een stap
    const offs = b.flags.filter((f) => f.startsWith('off=')).map((f) => f.slice(4).replace(/\//g, '+'));
    if (offs.length) env.PERF_OFF_INIT = offs.join('+');
    const extra = [`--window-size=1920x1080`, `--preset=${preset}${b.flags.filter((f) => f.startsWith('set=')).map((f) => ',' + f.slice(4).replace(/\//g, ',')).join('')}`, ...b.flags.filter((f) => !f.startsWith('off=') && !f.startsWith('set=')).map((f) => `--${f}`)];
    await new Promise((res) => { const c = spawn(process.execPath, [path.join(HERE, 'run.mjs'), naam, ...extra], { env, stdio: ['ignore', 'ignore', 'inherit'] }); c.on('exit', res); c.on('error', () => res(-1)); });
  } finally { geef(); }
  const p = path.join(OUT, `${naam}.json`);
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

const pct = (a, q) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : null; };
const med = (a) => pct(a, 0.5);
const resultaten = {}; // build -> ronde -> json
for (let k = 1; k <= ROUNDS; k++) {
  const volgorde = k % 2 ? builds : [...builds].reverse();
  for (const b of volgorde) {
    console.log(`ronde ${k}: ${b.name}`);
    const j = await once(b, k);
    ((resultaten[b.name] ||= {})[k] = j);
  }
  await slaap(2000);
}
fs.writeFileSync(path.join(OUT, `${TAG}-samenvatting.json`), JSON.stringify(resultaten));

const kolommen = [['p50', 'wand p50'], ['p95', 'wand p95'], ['p99', 'wand p99'], ['max', 'wand max'], ['over33pct', '>33,3 %'], ['cpuP95', 'werk p95'], ['cpuAvg', 'werk gem'], ['mainCpuPerFrame', 'mcpu'], ['gpuAvg', 'gpu ms'], ['callsPerFrame', 'calls']];
for (const route of ROUTES.split(',')) {
  console.log(`\n== ${route} (${arg('stand', 'ultra')}, ${ROUNDS} rondes, ${RES * 100}% resolutie) ==`);
  console.log('build'.padEnd(14) + kolommen.map(([, h]) => h.padStart(10)).join(''));
  const waarden = (b, key) => Object.values(resultaten[b.name] || {}).map((j) => (j && j.routes && j.routes[route] ? (key === 'over33pct' ? (j.routes[route].frames ? +(100 * (j.routes[route].over33 || 0) / j.routes[route].frames).toFixed(2) : null) : key === 'mainCpuPerFrame' && j.routes[route][key] == null ? (j.threadCpu[route] || {}).mainMsPerFrame : j.routes[route][key]) : null));
  for (const b of builds) console.log(b.name.padEnd(14) + kolommen.map(([k]) => String(med(waarden(b, k)) ?? '-').padStart(10)).join(''));
  for (const b of builds.slice(1)) {
    const regels = kolommen.map(([k, h]) => {
      const a = waarden(builds[0], k), n = waarden(b, k), d = [];
      for (let i = 0; i < Math.min(a.length, n.length); i++) if (a[i] != null && n[i] != null) d.push(+(n[i] - a[i]).toFixed(2));
      return `${h} ${med(d) ?? '-'} [${d.join(', ')}] (lager ${d.filter((x) => x < 0).length}/${d.length})`;
    });
    console.log(`${b.name} min ${builds[0].name} (mediaan van de paren):\n  ` + regels.join('\n  '));
  }
  if (vlag('gpupass')) {
    for (const b of builds) {
      const rows = new Map();
      for (const j of Object.values(resultaten[b.name] || {})) {
        const g = j && j.routes && j.routes[route] && j.routes[route].gpuPass; if (!g) continue;
        for (const x of g.passes) { const e = rows.get(x.pass) || []; e.push(x.msPerFrame); rows.set(x.pass, e); }
        const e = rows.get('SOM') || []; e.push(g.sumMean); rows.set('SOM', e);
        const e2 = rows.get('SOM p95') || []; e2.push(g.sumP95); rows.set('SOM p95', e2);
      }
      console.log(`GPU per pass, ${b.name} (ms per getekend beeld, mediaan van de rondes):`);
      for (const [k, v] of [...rows].sort((x, y) => (med(y[1]) || 0) - (med(x[1]) || 0)).slice(0, 14)) console.log('  ' + k.padEnd(30) + String(med(v)));
    }
  }
}
