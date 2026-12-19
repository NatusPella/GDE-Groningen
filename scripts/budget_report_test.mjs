// Budgetrapport (ADR 0075): node scripts/budget_report_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { budgetRows, buildReport, formatReport, workerRows } from './perf/budget_report.mjs';
import { BUDGET_MS, FRAME_BUDGET_MS } from '../game/js/framebudget.js';

let n = 0, fails = 0;
const ok = (c, name, extra) => { n++; if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };

const route = { cpuP95: 30, hitch: { sections: { frame: 12, '3d:render:hoofdpas+post': 6, '3d:render:voorpas': 1, traffic: 1, 'gl:draw': 5, hud: 0.5, nieuwesectie: 0.4 }, peaks: { traffic: [30, 2], '3d:render:pre': [12, 1] } } };
const r = budgetRows(route);
const row = (s) => r.rows.find((x) => x.system === s);
ok(r && r.frameMs === 12, 'frametotaal uit sections.frame');
ok(row('render').avg === 7 && row('render').status === 'over' && row('render').delta === +(7 - BUDGET_MS.render).toFixed(2), 'render opgeteld en over budget', row('render'));
ok(row('traffic').status === 'ok' && row('traffic').peak === 30, 'verkeer binnen budget, piek erbij');
ok(row('other').status === 'zonder budget' && row('other').top === 'nieuwesectie', 'sectie zonder systeem wordt gemeld');
ok(r.sumMs === 8.9 && r.frameBudget === FRAME_BUDGET_MS, 'som zonder frame en gl:*', r.sumMs);
ok(r.over.includes('render') && !r.over.includes('hud'), 'lijst met overschrijdingen');
ok(budgetRows({ avg: 20 }) === null, 'geen hitch-secties: geen rapport');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'budgetrep-'));
const f = path.join(dir, 'run.json');
fs.writeFileSync(f, JSON.stringify({ machine: { cpuBusyBeforePct: 90 }, routes: { a: route, b: { avg: 1 } } }));
const rep = buildReport([f]);
ok(rep.runs['run.json'].a && !rep.runs['run.json'].b, 'route zonder hitch overgeslagen');
ok(rep.notities.some((x) => x.startsWith('LET OP')) && rep.notities.some((x) => x.includes('zonder hitch-secties')), 'belaste machine en ontbrekende hitch gemeld', rep.notities);
ok(/render +budget/.test(formatReport(rep)), 'tekstrapport heeft een rij per systeem');
fs.rmSync(dir, { recursive: true, force: true });

// v0.77 B2: de workertijden uit window.__workerStats komen in het rapport
{
  const w = workerRows({ jobs: { tilePrep: { n: 4, ms: 8, maxMs: 3, waitMs: 0, maxWaitMs: 0 }, tileDecode: { n: 4, ms: 40, maxMs: 20, waitMs: 12, maxWaitMs: 7 } },
    sources: { geo: { byKind: { farTile: { n: 3, execMs: 30, execMax: 15, waitMax: 4 } } }, slicer: { units: 10, ms: 5.5, maxUnitMs: 1.2, starved: 0 } } });
  ok(w.rows.length === 3 && w.rows.find((x) => x.kind === 'tilePrep').avgMs === 2, 'workerRows: per soort gemiddelde en totaal');
  ok(w.rows.find((x) => x.kind === 'geo:farTile').maxMs === 15 && w.slicer.units === 10, 'workerRows: geometriejobs en snijder');
  ok(workerRows(null) === null, 'workerRows: zonder tellers niets');
}

console.log(`budget_report_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
