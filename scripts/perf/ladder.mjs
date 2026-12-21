// The quality ladder on the real GPU: every level of game/js/qualityladder.js (Laag, Midden, Hoog, Ultra and the device profiles)
// in ONE Electron process, in alternating windows on the same walk through the city centre (the r46 route of routes.js). One
// process and alternating windows, because this machine is never quiet: a level is compared with its neighbours of the same
// minute, not with a run of an hour ago. Each level is checked against its budget (qualityladder.js checkBudget).
//   node scripts/perf/ladder.mjs <tag> [--levels=laag,middel,...] [--rounds=4] [--win=8000] [--pre=4000] [--auto] [--drukte] [-- electron flags...]
//   node scripts/perf/ladder.mjs --compare=<voor.json>,<na.json>      (per level: na minus voor)
//   node scripts/perf/ladder.mjs --table=<ladder.json>                 (the table of an earlier run again)
// --auto      keeps Automatische kwaliteit on (what a player gets); without it the level is measured at its fixed cost
// --drukte    not the levels but Drukte op straat: each level that thins the street (--levels, default laag,middel) with the full
//             street it had before 13-12 against its own density now, with a long wait (the street thins by cars driving
//             off, never by one vanishing, so a window of seconds does not see it)
// --regelaar  the adaptive quality itself: the rule of 13-12 against the old one from the same fresh start, 60 s windows
// Electron flags after `--`: e.g. --cpu-throttle=4 (a slow processor, CDP) or --window-size=1280x800 (the screen of a handheld).
// Env: as run.mjs (GDE_GAME_DIR, ELECTRON_EXE, PERF_OUT, PERF_PROFILE_DIR, PERF_LOCKS). Output: $PERF_OUT/ladder-<tag>.json.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LADDER_ORDER, PROFILE_ORDER, levelSettings, levelLabel, BUDGETS, checkBudget, COUNT_KEYS } from '../../game/js/qualityladder.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.PERF_OUT || path.join(os.tmpdir(), 'gde-perf');
const argv = process.argv.slice(2);
const split = argv.indexOf('--');
const own = split < 0 ? argv : argv.slice(0, split), electronFlags = split < 0 ? [] : argv.slice(split + 1);
const opt = (name, def) => { const a = own.find((x) => x.startsWith('--' + name + '=')); return a ? a.slice(name.length + 3) : def; };
const flag = (name) => own.includes('--' + name);

const median = (a) => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const max = (a) => { const s = a.filter(Number.isFinite); return s.length ? Math.max(...s) : null; };
const r1 = (x) => (x === null || x === undefined ? null : +x.toFixed(1));

// rows of one r46 run -> one line per variant (the median of the rounds; the highest count)
export function summarise(json, variants) {
  const rows = (json.routes && json.routes.r46 && json.routes.r46.rows) || [];
  const busy = !!(json.machine && (json.machine.cpuBusyBeforePct > 35 || json.machine.cpuBusyAfterPct > 60));
  const out = [];
  for (const v of variants) {
    const mine = rows.filter((r) => r.name === v.variant);
    if (!mine.length) { out.push({ name: v.name, label: v.label, error: 'geen vensters' }); continue; }
    const main = mine.map((r) => { const t = json.threadCpu && json.threadCpu['r46:' + r.name + ':' + r.round]; return t ? t.mainMsPerFrame : null; });
    const m = {
      name: v.name, label: v.label, rounds: mine.length,
      frameMs: r1(median(mine.map((r) => r.avg))), p50: r1(median(mine.map((r) => r.p50))), p99: r1(median(mine.map((r) => r.p99))),
      fps: r1(median(mine.map((r) => (r.avg > 0 ? 1000 / r.avg : null)))), low1Fps: r1(median(mine.map((r) => r.low1Fps))),
      cpuMs: r1(median(mine.map((r) => r.cpuAvg))), mainMs: r1(median(main)), gpuMs: r1(median(mine.map((r) => r.gpuAvg))),
      over50: median(mine.map((r) => r.over50)),
      drawCalls: max(mine.map((r) => r.callsPerFrame)), triangles: max(mine.map((r) => r.trisPerFrame)), textures: max(mine.map((r) => r.textures)),
      texMB: max(mine.map((r) => r.texMB)), vehicles: max(mine.map((r) => r.vehicles)), peds: max(mine.map((r) => r.peds)),
      drawCallsMed: median(mine.map((r) => r.callsPerFrame)), trianglesMed: median(mine.map((r) => r.trisPerFrame)), vehiclesMed: median(mine.map((r) => r.vehicles)), pedsMed: median(mine.map((r) => r.peds)),
      pixels: mine[mine.length - 1].pixels || null, pixelsAll: mine.map((r) => (r.pixels ? r.pixels.join('x') : '-')), dynAll: mine.map((r) => r.dyn || null), viewDist: mine[mine.length - 1].viewDist || null, dyn: mine[mine.length - 1].dyn || null,
      allocKbPerFrame: r1(median(mine.map((r) => (r.alloc ? r.alloc.kbPerFrame : null)))), gcPerSecond: r1(median(mine.map((r) => (r.alloc ? r.alloc.perSecond : null)))),
    };
    if (BUDGETS[v.name]) m.budget = checkBudget(v.name, m, { busy, requireCounts: true });
    out.push(m);
  }
  return { busy, machine: json.machine || null, gl: json.gl ? json.gl.renderer : null, css: json.css || null, levels: out };
}

const nl = (x) => (x === null || x === undefined ? '-' : typeof x === 'number' ? String(x).replace('.', ',') : String(x));
export function table(sum) {
  const L = [];
  L.push('| stand | fps | beeld ms | p99 ms | 1%-low fps | cpu ms | hoofdthread ms | gpu ms | calls | driehoeken | texturen | tex MB | voertuigen | voetgangers | pixels | budget |');
  L.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|');
  for (const m of sum.levels) {
    if (m.error) { L.push(`| ${m.label} | ${m.error} |`); continue; }
    const b = m.budget ? (m.budget.ok ? 'binnen' : 'FOUT: ' + m.budget.over.map((o) => o.missing ? `${o.key} ontbreekt` : `${o.key} ${o.value} > ${o.limit}`).join(', ')) + (m.budget.remarks.length ? ' (' + m.budget.remarks.join('; ') + ')' : '') : '-';
    L.push(`| ${m.label} | ${nl(m.fps)} | ${nl(m.frameMs)} | ${nl(m.p99)} | ${nl(m.low1Fps)} | ${nl(m.cpuMs)} | ${nl(m.mainMs)} | ${nl(m.gpuMs)} | ${nl(m.drawCalls)} | ${nl(m.triangles)} | ${nl(m.textures)} | ${nl(m.texMB)} | ${nl(m.vehicles)} | ${nl(m.peds)} | ${m.pixels ? m.pixels.join('x') : '-'} | ${b} |`);
  }
  return L.join('\n');
}

export function compare(a, b) {
  const L = ['| stand | cpu ms voor | na | verschil | hoofdthread voor | na | calls voor | na | driehoeken voor | na | voertuigen voor | na | voetgangers voor | na |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'];
  for (const x of a.levels) {
    const y = b.levels.find((q) => q.name === x.name);
    if (!y || x.error || y.error) continue;
    L.push(`| ${x.label} | ${nl(x.cpuMs)} | ${nl(y.cpuMs)} | ${nl(r1(y.cpuMs - x.cpuMs))} | ${nl(x.mainMs)} | ${nl(y.mainMs)} | ${nl(x.drawCallsMed)} | ${nl(y.drawCallsMed)} | ${nl(x.trianglesMed)} | ${nl(y.trianglesMed)} | ${nl(x.vehiclesMed)} | ${nl(y.vehiclesMed)} | ${nl(x.pedsMed)} | ${nl(y.pedsMed)} |`);
  }
  return L.join('\n');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (opt('compare')) {
    const [fa, fb] = opt('compare').split(',').map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
    console.log(compare(fa, fb));
    process.exit(0);
  }
  if (opt('table')) { console.log(table(JSON.parse(fs.readFileSync(opt('table'), 'utf8')))); process.exit(0); }
  const tag = own.find((x) => !x.startsWith('--'));
  if (!tag) { console.error('usage: node scripts/perf/ladder.mjs <tag> [--levels=...] [--rounds=4] [--win=8000] [--pre=4000] [--auto] [--drukte] [-- electron flags]'); process.exit(2); }
  const auto = flag('auto');
  const variantOf = (st) => Object.entries(st).map(([k, v]) => `set:${k}:${v}`).join('+');
  let variants;
  if (flag('regelaar')) {
    // the adaptive quality from a fresh start, the rule of 13-12 (a chain of scale steps must pay for itself) against the old one
    // (?perfoff=schaalproef), alternating in one process; `pixels` is the canvas at the end of each window
    const st = variantOf(levelSettings(opt('levels', 'vlot').split(',')[0]));
    variants = [{ name: 'regelaar-oud', label: 'oude regel (elke schaalstap blijft)', variant: st + '+dynreset+off:schaalproef' }, { name: 'regelaar-nieuw', label: 'bewezen stappen', variant: st + '+dynreset' }];
  } else if (flag('drukte')) {
    // per stand met een dunnere straat: de stand zoals hij was (druk, de straat van vóór 13-12) tegen de stand zoals hij nu is
    variants = [];
    for (const n of opt('levels', 'laag,middel').split(',').filter((q) => levelSettings(q))) {
      const now = { ...levelSettings(n), autoResolution: false };
      variants.push({ name: n + '-druk', label: levelLabel(n) + ', straat druk (voor)', variant: variantOf({ ...now, worldDensity: 'druk' }) });
      if (now.worldDensity !== 'druk') variants.push({ name: n + '-' + now.worldDensity, label: levelLabel(n) + ', straat ' + now.worldDensity + ' (na)', variant: variantOf(now) });
    }
  } else {
    const names = opt('levels', [...LADDER_ORDER, ...PROFILE_ORDER].join(',')).split(',').filter((n) => levelSettings(n));
    variants = names.map((n) => ({ name: n, label: levelLabel(n), variant: variantOf(auto ? levelSettings(n) : { ...levelSettings(n), autoResolution: false }) }));
  }
  const env = { ...process.env, PERF_OUT: OUT, PERF_ONLY: 'r46', PERF_R46: variants.map((v) => v.variant).join(';'),
    PERF_AB_ROUNDS: opt('rounds', '4'), PERF_AB_WIN: opt('win', flag('regelaar') ? '60000' : flag('drukte') ? '15000' : '8000'), PERF_AB_PRE: opt('pre', flag('regelaar') ? '0' : flag('drukte') ? '35000' : '3000') };
  const name = 'ladder-' + tag;
  const res = spawnSync(process.execPath, [path.join(HERE, 'run.mjs'), name + '-run', '--hitch', ...electronFlags], { env, stdio: ['ignore', 'ignore', 'inherit'] });
  const file = path.join(OUT, name + '-run.json');
  if (!fs.existsSync(file)) { console.error('geen uitvoer van run.mjs (exit ' + res.status + '): zie ' + path.join(OUT, name + '-run.log')); process.exit(1); }
  const sum = summarise(JSON.parse(fs.readFileSync(file, 'utf8')), variants);
  sum.tag = tag; sum.auto = auto; sum.electronFlags = electronFlags; sum.rounds = Number(env.PERF_AB_ROUNDS); sum.winMs = Number(env.PERF_AB_WIN); sum.preMs = Number(env.PERF_AB_PRE);
  fs.writeFileSync(path.join(OUT, name + '.json'), JSON.stringify(sum, null, 1));
  if (sum.busy) console.log(`LET OP: de machine was belast (CPU ${sum.machine.cpuBusyBeforePct}% voor, ${sum.machine.cpuBusyAfterPct}% na): tijden zijn alleen onderling vergelijkbaar, aantallen tellen wel.`);
  console.log(table(sum));
  const hard = sum.levels.filter((m) => m.budget && m.budget.over.some((o) => o.hard));
  if (hard.length) { console.log('BUDGET OVERSCHREDEN (aantallen): ' + hard.map((m) => m.label + ' ' + m.budget.over.filter((o) => o.hard).map((o) => o.key).join('+')).join('; ')); process.exit(1); }
}
void COUNT_KEYS;
