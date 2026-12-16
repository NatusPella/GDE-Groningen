// Budgetrapport (ADR 0074): per route en per deelsysteem het ontwerpbudget naast de gemeten ms per frame.
//   node scripts/perf/budget_report.mjs <perf-json...> [--out=<map>] [--strict]
// Bron: hitch.sections van een run met --hitch (ms per frame per sectie, gesommeerd per systeem via de labelmap van
// game/js/framebudget.js); heeft de route ook `budget` (window.__frameBudget.snapshot()), dan komen de overschrijdingstellingen erbij.
// NIET blokkerend: exit 0, ook bij overschrijdingen (de gate toont het rapport; --strict maakt er een poort van, alleen voor eigen onderzoek).
// Een belaste machine of deelrun krijgt LET OP: overschrijdingen zijn daar geen bewijs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYSTEMS, BUDGET_MS, FRAME_BUDGET_MS, systemOfLabel } from '../../game/js/framebudget.js';
import { routeMap, machineBusy, MACHINE_BUSY_PCT, NORM } from './normrules.mjs';

const sectionPairs = (route) => {
  const sec = route && route.hitch && route.hitch.sections;
  if (!sec) return [];
  return Array.isArray(sec) ? sec : Object.entries(sec);
};

// -> null zonder hitch-secties, anders { frameMs, rows: [{ system, budget, avg, peak, top, status }], total, ... }
export function budgetRows(route, budget = BUDGET_MS, frameBudget = FRAME_BUDGET_MS) {
  const pairs = sectionPairs(route);
  if (!pairs.length) return null;
  const avg = Object.fromEntries(SYSTEMS.map((s) => [s, 0]));
  const top = {};
  let frameMs = null;
  for (const [label, ms] of pairs) {
    if (!Number.isFinite(ms)) continue;
    if (label === 'frame') { frameMs = ms; continue; } // het totaal van het frame, geen sectie
    const i = systemOfLabel(label);
    if (i < 0) continue;
    const s = SYSTEMS[i];
    avg[s] += ms;
    if (!top[s] || ms > top[s][1]) top[s] = [label, ms];
  }
  const peaks = (route.hitch && route.hitch.peaks) || {};
  const peak = {};
  for (const [label, pk] of Object.entries(peaks)) {
    const i = systemOfLabel(label);
    if (i < 0 || !Array.isArray(pk)) continue;
    const s = SYSTEMS[i];
    if (!peak[s] || pk[0] > peak[s][1]) peak[s] = [label, pk[0]];
  }
  const live = route.budget && route.budget.systems;
  const rows = SYSTEMS.map((s) => {
    const b = budget[s] || 0;
    const a = +avg[s].toFixed(2);
    return {
      system: s, budget: b, avg: a, delta: +(a - b).toFixed(2), top: top[s] ? top[s][0] : null,
      peak: peak[s] ? +peak[s][1].toFixed(1) : null, peakLabel: peak[s] ? peak[s][0] : null,
      overFrames: live && live[s] ? live[s].overFrames : null,
      status: b === 0 ? (a > 0.3 ? 'zonder budget' : 'ok') : a > b ? 'over' : 'ok',
    };
  });
  const sum = +rows.reduce((t, r) => t + r.avg, 0).toFixed(2);
  return { frameBudget, frameMs: frameMs === null ? null : +frameMs.toFixed(2), sumMs: sum, rows, over: rows.filter((r) => r.status !== 'ok').map((r) => r.system), workP95: route.cpuP95 ?? null, workP95Norm: NORM.maxCpuP95Ms };
}

export function formatRoute(name, r) {
  const L = [`== ${name}   (som secties ${r.sumMs} ms${r.frameMs !== null ? `, frame ${r.frameMs} ms` : ''}, budget ${r.frameBudget} ms${r.workP95 !== null ? `; werktijd-p95 ${r.workP95} ms, norm ${r.workP95Norm}` : ''})`];
  for (const x of [...r.rows].sort((a, b) => b.avg - a.avg)) {
    if (!x.avg && !x.budget) continue;
    L.push(`  ${x.system.padEnd(10)} budget ${String(x.budget).padStart(4)}  gemeten ${x.avg.toFixed(2).padStart(6)}  ${x.delta > 0 ? '+' : ''}${x.delta.toFixed(2).padStart(6)}  ${x.status.padEnd(12)}` +
      `${x.peak !== null ? ` piek ${x.peak} ms (${x.peakLabel})` : ''}${x.overFrames !== null ? ` frames over ${x.overFrames}` : ''}${x.top ? `  grootste ${x.top}` : ''}`);
  }
  return L.join('\n');
}

export function buildReport(files) {
  const rep = { versie: 1, frameBudgetMs: FRAME_BUDGET_MS, budgetMs: BUDGET_MS, runs: {}, notities: [] };
  for (const file of files) {
    let json;
    try { json = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { rep.notities.push(`${file}: geen geldige json`); continue; }
    const base = path.basename(file);
    if (machineBusy(json.machine) || json.partial) rep.notities.push(`LET OP ${base}: machine belast (CPU > ${MACHINE_BUSY_PCT}%) of run onvolledig; overschrijdingen zijn dan geen bewijs.`);
    const routes = {};
    for (const [name, route] of Object.entries(routeMap(json))) {
      if (!route) continue;
      const r = budgetRows(route);
      if (r) routes[name] = r; else rep.notities.push(`${base}:${name} zonder hitch-secties (draai met --hitch)`);
    }
    rep.runs[base] = routes;
  }
  return rep;
}

export function formatReport(rep) {
  const L = [`Budgetrapport per deelsysteem (ADR 0074, nog niet blokkerend): framebudget ${rep.frameBudgetMs} ms werk per frame`];
  for (const [file, routes] of Object.entries(rep.runs)) for (const [name, r] of Object.entries(routes)) L.push(formatRoute(`${file}:${name}`, r));
  for (const n of rep.notities) L.push(n);
  return L.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const files = args.filter((a) => !a.startsWith('--'));
  if (!files.length) { console.log('gebruik: node scripts/perf/budget_report.mjs <perf-json...> [--out=<map>] [--strict]'); process.exit(2); }
  const rep = buildReport(files);
  const text = formatReport(rep);
  console.log(text);
  const out = args.find((a) => a.startsWith('--out='));
  if (out) {
    fs.mkdirSync(out.slice(6), { recursive: true });
    fs.writeFileSync(path.join(out.slice(6), 'budget-report.json'), JSON.stringify(rep, null, 1));
    fs.writeFileSync(path.join(out.slice(6), 'budget-report.txt'), text + '\n');
  }
  const bad = Object.values(rep.runs).some((routes) => Object.values(routes).some((r) => r.over.length));
  process.exit(args.includes('--strict') && bad ? 1 : 0);
}
