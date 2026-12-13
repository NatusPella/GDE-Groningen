// Pure kern van de stille meetmachine (#1300, scripts/perf/stille_meting.mjs): maakt van een run van fpslaad.mjs één compact JSON-bestand
// (fps, frametijden, draw calls per fase, laadtijd) en keurt dat tegen drempels. Getest door scripts/stille_meting_test.mjs.

const num = (x) => (Number.isFinite(x) ? x : null);

/** fpslaad.json (of een lijst runs) -> { laadMs, fases: { naam: { fps, p5, p1, gemMs, p95Ms, maxMs, over50, over100, calls, frames } } } (mediaan over de runs). */
export function compact(runs) {
  const goed = (runs || []).filter((r) => r && r.phases);
  const med = (a) => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null; };
  const namen = [...new Set(goed.flatMap((r) => Object.keys(r.phases)))];
  const fases = {};
  for (const n of namen) {
    const f = goed.map((r) => r.phases[n]).filter((p) => p && !p.error && p.avg > 0);
    if (!f.length) { fases[n] = { fout: (goed.map((r) => r.phases[n] && r.phases[n].error).find(Boolean)) || 'geen meting' }; continue; }
    const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
    fases[n] = {
      fps: r1(med(f.map((p) => 1000 / p.avg))), p5: r1(med(f.map((p) => 1000 / p.p95))), p1: r1(med(f.map((p) => (p.p99 > 0 ? 1000 / p.p99 : null)))),
      gemMs: r1(med(f.map((p) => p.avg))), p95Ms: r1(med(f.map((p) => p.p95))), maxMs: r1(med(f.map((p) => p.max))),
      over50: med(f.map((p) => p.over50)), over100: med(f.map((p) => p.over100)), calls: med(f.map((p) => p.calls)), frames: med(f.map((p) => p.frames)),
    };
  }
  return { runs: goed.length, laadMs: med(goed.map((r) => r.bootMs)), fases };
}

/**
 * Keurt het compacte resultaat. drempels: { standaard: { minFps, minP5, maxMs, maxOver100, maxLaadMs, maxCalls }, fases: { <naam>: { ...overschrijving } } }.
 * Geeft { uitslag: 'goed'|'onder-drempel'|'niets-gemeten', fouten: [..] }. Een ontbrekende fase is geen stille groene run.
 */
export function keur(res, drempels) {
  const fouten = [];
  const namen = Object.keys(res.fases || {});
  const gemeten = namen.filter((n) => !res.fases[n].fout);
  if (!gemeten.length) return { uitslag: 'niets-gemeten', fouten: ['geen enkele fase gemeten'] };
  const d0 = (drempels && drempels.standaard) || {};
  for (const n of namen) {
    const f = res.fases[n];
    if (f.fout) { fouten.push(`${n}: ${f.fout}`); continue; }
    const d = { ...d0, ...((drempels && drempels.fases && drempels.fases[n]) || {}) };
    if (num(d.minFps) !== null && f.fps < d.minFps) fouten.push(`${n}: ${f.fps} fps is onder ${d.minFps}`);
    if (num(d.minP5) !== null && f.p5 < d.minP5) fouten.push(`${n}: p5 ${f.p5} fps is onder ${d.minP5}`);
    if (num(d.maxMs) !== null && f.maxMs > d.maxMs) fouten.push(`${n}: langste frame ${f.maxMs} ms is boven ${d.maxMs}`);
    if (num(d.maxOver100) !== null && f.over100 > d.maxOver100) fouten.push(`${n}: ${f.over100} frames boven 100 ms (max ${d.maxOver100})`);
    if (num(d.maxCalls) !== null && f.calls > d.maxCalls) fouten.push(`${n}: ${f.calls} draw calls is boven ${d.maxCalls}`);
  }
  if (num(d0.maxLaadMs) !== null && res.laadMs > d0.maxLaadMs) fouten.push(`laadtijd ${res.laadMs} ms is boven ${d0.maxLaadMs}`);
  return { uitslag: fouten.length ? 'onder-drempel' : 'goed', fouten };
}

/** Vergelijking met een eerdere meting (basislijn): een fase is slechter als fps meer dan `maxDaling` (fractie) lager is. */
export function tegenBasis(res, basis, maxDaling = 0.2) {
  const fouten = [];
  for (const [n, f] of Object.entries(res.fases || {})) {
    const b = basis && basis.fases && basis.fases[n];
    if (!b || f.fout || b.fout || !(b.fps > 0)) continue;
    if (f.fps < b.fps * (1 - maxDaling)) fouten.push(`${n}: ${f.fps} fps tegen ${b.fps} in de basislijn (meer dan ${Math.round(maxDaling * 100)}% lager)`);
  }
  return fouten;
}

export function samenvattingMd(res, k, fouten) {
  const rij = (n, f) => (f.fout ? `| ${n} | FOUT: ${f.fout} | | | | | |` : `| ${n} | ${f.fps} | ${f.p5} | ${f.maxMs} | ${f.over100} | ${f.calls} | ${f.frames} |`);
  return ['## Stille meting', '', `Uitslag: **${k.uitslag}**; laadtijd ${res.laadMs} ms; ${res.runs} run(s)`, '',
    '| Fase | fps | p5 | langste ms | >100 ms | draw calls | frames |', '|---|---|---|---|---|---|---|',
    ...Object.entries(res.fases).map(([n, f]) => rij(n, f)), '', ...(fouten.length ? ['Fouten:', ...fouten.map((x) => `- ${x}`)] : ['Geen fouten.'])].join('\n');
}
