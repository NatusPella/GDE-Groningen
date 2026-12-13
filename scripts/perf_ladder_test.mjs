// scripts/perf/ladder.mjs, het pure deel: de vensters van een r46-run samenvatten per stand, tegen het budget leggen, de tabel en de
// vergelijking voor/na. Geen Electron, geen bestanden.
//   node scripts/perf_ladder_test.mjs
import { summarise, table, compare } from './perf/ladder.mjs';
import { BUDGETS } from '../game/js/qualityladder.js';

let n = 0, fail = 0;
const ok = (c, name, extra = '') => { n++; if (!c) { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); } };
const eq = (name, got, want) => ok(JSON.stringify(got) === JSON.stringify(want), name, `${JSON.stringify(got)} (want ${JSON.stringify(want)})`);

const variants = [{ name: 'laag', label: 'Laag', variant: 'set:quality:laag' }, { name: 'hoog', label: 'Ultra', variant: 'set:quality:hoog' }, { name: 'igpu', label: 'Ingebouwde videokaart', variant: 'set:x' }];
const row = (name, round, o) => ({ name, round, avg: 20, p50: 16.7, p99: 40, cpuAvg: 10, gpuAvg: 5, over50: 1, low1Fps: 25, callsPerFrame: 200, trisPerFrame: 500000, textures: 200, texMB: 300, vehicles: 20, peds: 20, pixels: [1904, 993], alloc: { kbPerFrame: 100, perSecond: 2 }, ...o });
const json = (busyPct = 10) => ({
  machine: { cpuBusyBeforePct: busyPct, cpuBusyAfterPct: busyPct }, gl: { renderer: 'ANGLE (test)' }, css: [1904, 993],
  threadCpu: { 'r46:set:quality:laag:0': { mainMsPerFrame: 11 }, 'r46:set:quality:laag:1': { mainMsPerFrame: 13 }, 'r46:set:quality:laag:2': { mainMsPerFrame: 12 } },
  routes: { r46: { rows: [
    row('set:quality:laag', 0, { cpuAvg: 9, callsPerFrame: 180, vehicles: 18 }), row('set:quality:laag', 1, { cpuAvg: 30, callsPerFrame: 220, vehicles: 22 }), row('set:quality:laag', 2, { cpuAvg: 10, callsPerFrame: 200, vehicles: 20 }),
    row('set:quality:hoog', 0, { callsPerFrame: Math.round(BUDGETS.hoog.drawCalls * 2), cpuAvg: 60 }),
  ] } },
});

{
  const s = summarise(json(), variants);
  const laag = s.levels[0], hoog = s.levels[1], igpu = s.levels[2];
  eq('drie regels, in de gevraagde volgorde', s.levels.map((m) => m.name), ['laag', 'hoog', 'igpu']);
  eq('tijden: de mediaan over de rondes (één uitschieter telt niet)', [laag.cpuMs, laag.mainMs, laag.rounds], [10, 12, 3]);
  eq('aantallen: het hoogste venster (het budget is een grens)', [laag.drawCalls, laag.vehicles], [220, 22]);
  eq('en de mediaan apart, voor de vergelijking', [laag.drawCallsMed, laag.vehiclesMed], [200, 20]);
  eq('fps uit de gemiddelde frametijd', laag.fps, 50);
  eq('binnen het budget', laag.budget.ok, true);
  eq('een stand zonder vensters zegt dat', igpu.error, 'geen vensters');
  ok(!hoog.budget.ok && hoog.budget.over.some((o) => o.key === 'drawCalls' && o.hard), 'te veel tekenopdrachten: over het budget, hard');
  ok(hoog.budget.over.some((o) => o.key === 'cpuMs' && !o.hard), 'te trage processor op een stille machine: over, zacht');
  eq('niet belast', s.busy, false);
  const t = table(s);
  ok(t.split('\n').length === 5 && t.includes('| Laag |') && t.includes('OVER: drawCalls') && t.includes('geen vensters'), 'de tabel heeft een regel per stand en noemt wat over is');
  ok(/\| 12 \|/.test(t.split('\n')[2]) && t.includes('1904x993'), 'hoofdthread en pixels staan in de tabel');
}
{
  const s = summarise(json(80), variants);
  eq('belaste machine', s.busy, true);
  const hoog = s.levels[1];
  ok(hoog.budget.over.every((o) => o.hard) && hoog.budget.remarks.some((r) => /belaste machine/.test(r)), 'belast: de tijd is alleen een opmerking, het aantal blijft een fout');
}
{
  const a = summarise(json(), variants);
  const j2 = json(); for (const r of j2.routes.r46.rows) { r.cpuAvg -= 2; r.vehicles -= 6; }
  const b = summarise(j2, variants);
  const c = compare(a, b);
  ok(c.includes('| Laag | 10 | 8 | -2 |'), 'vergelijking: voor, na en het verschil per stand', c);
  ok(!c.includes('Ingebouwde videokaart'), 'een stand zonder vensters valt uit de vergelijking');
}
{
  const s = summarise({ routes: {} }, variants);
  ok(s.levels.every((m) => m.error), 'een lege run geeft geen getallen');
}

console.log(fail ? `perf_ladder_test: ${fail} van ${n} FOUT` : `perf_ladder_test: ${n} controles ok`);
process.exit(fail ? 1 : 0);
