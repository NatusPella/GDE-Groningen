// Onderdoor rijden zonder hapering (playtest 19-12, #1460): de zuivere delen van scripts/perf/onderdoor_hitch.mjs (onderdoorgangen samenvoegen,
// het pad langs de as, percentielen, ranglijst) en, op de gebouwde wereld (GAME_WORLD; zonder: SKIP), een tijdsbudget per onderdoorgang:
// de tien duurste onderdoorgangen van de meting van 19-12 houden de modules van de onderdoorgang zelf (hoogte, botsingen, camera,
// wegvragen, minimap, route) onder BUDGET_P95_MS per beeld-equivalent (p95). Het verkeer en het tegelstromen hebben hun eigen budget
// (framebudget.js) en tellen hier niet mee.
//   node scripts/onderdoor_hitch_test.mjs
import { mergeUnderpasses, pathAlong, pct, summarizeRun, rankRuns, measureUnderpasses, heeftWereld, BUDGET_P95_MS, DT } from './perf/onderdoor_hitch.mjs';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// --- samenvoegen: dezelfde boven- en onderweg dicht bij elkaar is één onderdoorgang; een andere onderweg of ver weg niet
{
  const up = { name: 'Europaweg' }, low = { name: 'Winschoterweg' }, other = { name: 'Oosterkade' };
  const L = mergeUnderpasses([
    { kind: 'viaduct', upper: up, lower: low, x: 0, y: 0 },
    { kind: 'viaduct', upper: up, lower: low, x: 20, y: 5 },
    { kind: 'viaduct', upper: up, lower: other, x: 10, y: 0 },
    { kind: 'viaduct', upper: up, lower: low, x: 400, y: 0 },
    { kind: 'tunnel', upper: null, lower: low, x: 0, y: 0 },
  ]);
  ok(L.length === 4, 'samenvoegen binnen 60 m van dezelfde wegen', L.length);
  ok(L[0].name === 'Europaweg over Winschoterweg' && L.some((u) => u.name === 'tunnel Winschoterweg'), 'namen', L.map((u) => u.name).join('|'));
  ok(new Set(L.map((u) => u.id)).size === L.length, 'elke onderdoorgang een eigen id');
}

// --- het pad langs de as: van 120 m voor tot 120 m na het punt, stappen van 14 m/s x 1/60 s, in de rijrichting
{
  const P = pathAlong([[0, 0], [100, 0], [100, 300]], 100, 50, 120, 14 * DT);
  const len = (P.length - 1) * 14 * DT;
  ok(Math.abs(len - 240) < 0.5, 'het pad is 240 m lang', len.toFixed(1));
  ok(Math.hypot(P[0].x - 30, P[0].y) < 0.3 && Math.abs(P[0].a) < 1e-9, 'begint 120 m voor het punt, rijrichting langs x', JSON.stringify(P[0]));
  const end = P[P.length - 1];
  ok(Math.abs(end.x - 100) < 1e-6 && Math.abs(end.y - 170) < 0.3 && Math.abs(end.a - Math.PI / 2) < 1e-9, 'eindigt 120 m erna, rijrichting langs y', JSON.stringify(end));
  ok(pathAlong([[0, 0], [0, 0]], 0, 0).length === 0 && pathAlong([[0, 0]], 0, 0).length === 0, 'een weg zonder lengte: geen pad');
  const kort = pathAlong([[0, 0], [50, 0]], 25, 0, 120, 1);
  ok(kort.length === 51 && kort[0].x === 0 && kort[kort.length - 1].x === 50, 'een korte weg: het pad stopt aan zijn uiteinden', kort.length);
}

// --- percentielen, samenvatting en ranglijst
{
  const xs = Array.from({ length: 100 }, (_, i) => i + 1);
  ok(pct(xs, 0.5) === 51 && pct(xs, 0.95) === 96 && pct([], 0.95) === 0, 'percentielen');
  const steps = xs.map((ms) => ({ ms, core: ms / 10 }));
  const S = summarizeRun(steps, { a: [1, 2, 30], b: [5, 5, 5] });
  ok(S.max === 100 && S.p95 === 96 && S.coreP95 === 9.6 && S.worstModule === 'a' && S.worstModuleMs === 30 && S.modules.b.sum === 15, 'samenvatting', JSON.stringify(S));
  const R = rankRuns([{ max: 5, p95: 1 }, { max: 9, p95: 1 }, { max: 9, p95: 3 }]);
  ok(R[0].max === 9 && R[0].p95 === 3 && R[2].max === 5, 'ranglijst: duurste eerst');
}

// --- de gebouwde wereld: de tien duurste onderdoorgangen van de meting van 19-12 (scripts/perf/onderdoor_hitch.mjs, alle 296)
const TOP10 = [
  [194, -2325], [-1201, 2341], [-465, -2106], [3219, -573], [2999, -1092],
  [-2474, -1620], [45, 2100], [165, 1735], [-44, 1824], [-542, 1049],
];
if (!(await heeftWereld())) console.log('SKIP wereld-deel: geen game/world (zet GAME_WORLD)');
else {
  const res = await measureUnderpasses({ at: TOP10, traffic: false, log: null });
  ok(res && res.ranked.length >= 9, 'de tien onderdoorgangen gevonden en gereden', res && res.ranked.length);
  ok(res && Object.keys(res.errors).length === 0, 'geen module gaf een fout', res && JSON.stringify(res.errors));
  // een drukke machine geeft losse uitschieters; de p95 van de onderdoor-modules is de maat (de max staat in het rapport van het script)
  const slow = (res ? res.ranked : []).filter((r) => r.coreP95 > BUDGET_P95_MS);
  ok(slow.length === 0, `onderdoor-modules onder ${BUDGET_P95_MS} ms p95 per beeld`, JSON.stringify(slow.map((r) => [r.name, r.x, r.y, r.coreP95, r.worstModule])));
  if (res) console.log(`  duurste: ${res.ranked.slice(0, 3).map((r) => `${r.name} p95 ${r.coreP95} ms (max ${r.coreMax} ms)`).join('; ')}`);
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
