// Stille basismeting (#1613): het meetplan als data, zodat de coördinator op een stille machine één commando heeft en een agent het kan toetsen
// zonder iets te draaien. Dit script MEET NIETS: het drukt het plan af (--json voor machines) of toetst of de machine stil genoeg is
// (--stil-check leest alleen de processenlijst).
//   node scripts/perf/basismeting_plan.mjs --game-dir=<gestagede game> --out=<map> [--rondes=3] [--json]
//   node scripts/perf/basismeting_plan.mjs --stil-check
// Draaiboek: docs/PERF-BASISMETING.md. De metingen zelf zijn exclusief (AGENTS.md): geen andere Electron-instanties tijdens het plan.
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const STIL = { maxElectron: 0, maxCpuPct: 10, minVrijGB: 5 };

/** Het plan: vaste volgorde, per stap het commando, de uitvoermap en wat er gemeten wordt. Pure functie. */
export function basismetingPlan({ gameDir, out, rondes = 3 } = {}) {
  if (!gameDir || !out) throw new Error('gameDir en out zijn nodig');
  const o = (n) => path.posix.join(String(out).replace(/\\/g, '/'), n);
  const g = String(gameDir).replace(/\\/g, '/');
  return [
    { id: 'fps-laad', titel: 'fps, haperingen en laadtijd per route (stad dag en nacht, platteland, water, binnen)', exclusief: true, duurMin: 8 * rondes,
      cmd: ['node', 'scripts/perf/fpslaad.mjs', `--variant=basis=${g}`, `--rounds=${rondes}`, `--out=${o('fpslaad')}`, '--exclusief'], levert: [o('fpslaad/fpslaad.json')] },
    { id: 'norm', titel: 'norm 30: geen beeld boven 100 ms en geen dip onder 20 fps, referentieprofiel met regelaar', exclusief: true, duurMin: 15,
      cmd: ['node', 'scripts/perf/norm30.mjs', `--out=${o('norm30')}`, '--profielen=referentie', '--regelaar', `--game-dir=${g}`, '--stil=20'], levert: [o('norm30')] },
    { id: 'ladder', titel: 'kwaliteitsladder: kosten per niveau, zonder en met automatische kwaliteit', exclusief: true, duurMin: 20,
      cmd: ['node', 'scripts/perf/ladder.mjs', 'basis', '--rounds=4', '--auto'], levert: ['ladder-basis.json'] },
    { id: 'heap-gc', titel: 'heap en major GC: een run met --trace-gc, daarna samenvatting', exclusief: true, duurMin: 10,
      cmd: ['node', 'scripts/perf/gc_summary.mjs', o('gc/trace-gc.log'), '--json'], env: { GDE_JS_FLAGS: '--trace-gc' }, levert: [o('gc/gc.json')],
      opmerking: 'Het spel starten met GDE_JS_FLAGS=--trace-gc (alleen ontwikkelrun) en de log naar de map; daarna deze samenvatting.' },
    { id: 'laadcheck', titel: 'laadtijd tot spel-gestart, gepaard tegen zichzelf (ruisvloer)', exclusief: true, duurMin: 6,
      cmd: ['node', 'scripts/perf/loadcheck.mjs', `--a=${g}`, `--b=${g}`, '--runs=3', '--slot'], levert: [] },
  ];
}

/** Is de machine stil genoeg? procs: lijst met namen van draaiende processen. cpuPct: gemiddelde belasting 0..100. */
export function stilheid({ procs = [], cpuPct = 0, vrijGB = Infinity } = {}, norm = STIL) {
  const electron = procs.filter((p) => /^electron(\.exe)?$/i.test(p)).length;
  const redenen = [];
  if (electron > norm.maxElectron) redenen.push(`${electron} Electron-proces(sen) actief`);
  if (cpuPct > norm.maxCpuPct) redenen.push(`CPU ${Math.round(cpuPct)}% (max ${norm.maxCpuPct}%)`);
  if (vrijGB < norm.minVrijGB) redenen.push(`${vrijGB.toFixed(1)} GB schijf vrij (min ${norm.minVrijGB})`);
  return { stil: redenen.length === 0, redenen };
}

/** Eén meetrecord per stap, zodat de uitkomst vergelijkbaar blijft met latere runs. */
export function meetRecord({ commit, stap, stil, datum }) {
  return { schema: 1, commit: commit || '?', stap, machineStil: !!stil.stil, redenen: stil.redenen, datum: datum || new Date().toISOString().slice(0, 10) };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  if (process.argv.includes('--stil-check')) {
    const lijst = process.platform === 'win32' ? spawnSync('tasklist', ['/fo', 'csv', '/nh'], { encoding: 'utf8' }).stdout.split('\n').map((r) => (r.split('","')[0] || '').replace(/"/g, '')) : spawnSync('ps', ['-eo', 'comm'], { encoding: 'utf8' }).stdout.split('\n');
    const l1 = os.loadavg()[0] / os.cpus().length * 100;
    const r = stilheid({ procs: lijst, cpuPct: process.platform === 'win32' ? 0 : l1 });
    console.log(r.stil ? 'machine is stil genoeg' : 'niet stil: ' + r.redenen.join('; '));
    process.exit(r.stil ? 0 : 1);
  }
  const plan = basismetingPlan({ gameDir: arg('game-dir'), out: arg('out'), rondes: Number(arg('rondes', 3)) });
  if (process.argv.includes('--json')) console.log(JSON.stringify(plan, null, 1));
  else for (const s of plan) console.log(`${s.id} (ca. ${s.duurMin} min): ${s.titel}\n  ${s.env ? Object.entries(s.env).map(([k, v]) => `${k}=${v} `).join('') : ''}${s.cmd.join(' ')}`);
}
