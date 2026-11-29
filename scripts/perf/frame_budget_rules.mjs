// Frame budget per system (#1321): pure rules, so scripts/frame_budget_test.mjs can test them and
// scripts/perf/frame_budget.mjs / norm_check.mjs can apply them to a saved perf run.
// The data is scripts/perf/frame_budget.json. A system is a group of hitchprobe sections (the probe.mark labels of the
// frame, game/js/hitchprobe.js); a run measures per route and per section the mean ms per frame (hitch.sections) and the
// slowest single frame (hitch.peaks). 'frame' (the wait between two frames) and 'gl:*' (overlaps the section it ran in) never count.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BUDGET_FILE = path.join(HERE, 'frame_budget.json');
export const loadBudget = (file = BUDGET_FILE) => JSON.parse(fs.readFileSync(file, 'utf8'));

const matches = (pat, label) => (pat.endsWith('*') ? label.startsWith(pat.slice(0, -1)) : label === pat);
export const ignored = (label) => label === 'frame' || label.startsWith('gl:');

// hitch.sections is an object { label: ms } (or a list of [label, ms])
export function sectionList(route) {
  const sec = route && route.hitch && route.hitch.sections;
  if (!sec) return [];
  return Array.isArray(sec) ? sec : Object.entries(sec);
}

// section label -> system name (first system that matches), or null
export function systemOf(budget, label) {
  if (ignored(label)) return null;
  for (const [name, s] of Object.entries(budget.systems)) if (s.match.some((p) => matches(p, label))) return name;
  return null;
}

// route.hitch = { sections: [[label, avgMsPerFrame]...], peaks: { label: [maxMs, framesOver8ms] } } -> { system: { avg, max, top } }
export function systemCosts(budget, route) {
  const out = {};
  const secs = sectionList(route);
  const h = route && route.hitch;
  const slot = (n) => out[n] || (out[n] = { avg: 0, max: 0, top: null, unknown: false });
  for (const [label, ms] of secs) {
    const n = systemOf(budget, label);
    if (!n || !Number.isFinite(ms)) continue;
    const s = slot(n);
    s.avg += ms;
  }
  for (const [label, pk] of Object.entries(h.peaks || {})) {
    const n = systemOf(budget, label);
    if (!n || !Array.isArray(pk) || !Number.isFinite(pk[0])) continue;
    const s = slot(n);
    if (pk[0] > s.max) { s.max = pk[0]; s.top = label; }
  }
  return out;
}

// sections with a cost > 0.3 ms that no system claims: a new section must get a system, or the budget has a hole
export function unclaimed(budget, route) {
  return sectionList(route).filter(([label, ms]) => !ignored(label) && ms > 0.3 && !systemOf(budget, label)).map(([label]) => label);
}

// Violations of one route: avg > avgMs * tolerance, or the slowest frame of a section > maxMs. A route may carry its own factor
// (budget.routes[name].factor, e.g. a cold start) .
export function budgetViolations(budget, route, routeName = '') {
  const tol = budget.tolerance || 1;
  const rf = (budget.routes && budget.routes[routeName] && budget.routes[routeName].factor) || 1;
  const costs = systemCosts(budget, route);
  const bad = [];
  for (const [name, c] of Object.entries(costs)) {
    const b = budget.systems[name];
    if (c.avg > b.avgMs * tol * rf) bad.push({ system: name, rule: `gemiddeld ${c.avg.toFixed(2)} ms > budget ${b.avgMs} ms (x${(tol * rf).toFixed(2)})`, value: c.avg });
    if (c.max > b.maxMs * rf) bad.push({ system: name, rule: `langste frame ${c.max.toFixed(1)} ms (${c.top}) > ${b.maxMs} ms`, value: c.max });
  }
  return bad;
}

export function routeHasBudgetData(route) {
  return sectionList(route).length > 0;
}
