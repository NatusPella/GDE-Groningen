// Pure rekenstukken van scripts/perf/fpslaad.mjs (#1460, F4l): de volgorde van de gepaarde runs en de samenvatting per variant en fase.
// Een run is { round, variant, bootMs, phases: { <fase>: { avg, p95, p99, max, over50, cpuAvg, cpuP95, ... } } } (fpslaad.page.js).

// Ronde k draait de varianten in een verschoven volgorde (A B C, B C A, C A B, ...): geen variant staat steeds eerst of laatst, zodat een
// opwarmende of afkoelende machine niet één kant bevoordeelt.
export function orderFor(round, variants) {
  const n = variants.length;
  if (!n) return [];
  const k = ((round % n) + n) % n;
  return [...variants.slice(k), ...variants.slice(0, k)];
}

export const fps = (ms) => (Number.isFinite(ms) && ms > 0 ? 1000 / ms : null);
const median = (a) => { const s = a.filter((v) => Number.isFinite(v)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
const se = (a) => { if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1) / a.length); };
const round1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

// De kerncijfers van één fase: fps gemiddeld (uit de gemiddelde frametijd), p5 en p1 (uit de 95e en 99e percentiel van de frametijd:
// de 5% en 1% traagste beelden), de piek (langste beeld) en de beelden boven 50 ms, plus de hoofdthreadtijd per beeld.
export function phaseFigures(ph) {
  if (!ph || ph.error || !(ph.frames > 0)) return null;
  return { fps: fps(ph.avg), p5: fps(ph.p95), p1: fps(ph.p99), maxMs: ph.max, over50: ph.over50, cpuAvg: ph.cpuAvg, cpuP95: ph.cpuP95, frames: ph.frames };
}

const KEYS = ['fps', 'p5', 'p1', 'maxMs', 'over50', 'cpuAvg', 'cpuP95'];

// Per variant en fase de mediaan over de rondes; per variant tegen de referentie (de eerste) het gepaarde verschil per ronde
// (zelfde ronde = zelfde machinetoestand), als gemiddelde met standaardfout, in procenten voor p5 en fps en in ms voor de laadtijd.
export function summarize(runs, variants) {
  const ref = variants[0];
  const byVar = {};
  for (const v of variants) {
    const rs = runs.filter((r) => r.variant === v && r.phases);
    const phaseNames = [...new Set(rs.flatMap((r) => Object.keys(r.phases)))];
    const phases = {};
    for (const ph of phaseNames) {
      const figs = rs.map((r) => phaseFigures(r.phases[ph])).filter(Boolean);
      const row = { n: figs.length };
      for (const k of KEYS) row[k] = round1(median(figs.map((f) => f[k])));
      phases[ph] = row;
    }
    byVar[v] = { runs: rs.length, bootMs: median(rs.map((r) => r.bootMs)), bootAll: rs.map((r) => r.bootMs), phases };
  }
  const paired = {};
  for (const v of variants.slice(1)) {
    const out = { boot: null, phases: {} };
    const rounds = [...new Set(runs.map((r) => r.round))];
    const pick = (variant, round) => runs.find((r) => r.variant === variant && r.round === round && r.phases);
    const bootD = [];
    const ph = {};
    for (const k of rounds) {
      const a = pick(ref, k), b = pick(v, k);
      if (!a || !b) continue;
      if (Number.isFinite(a.bootMs) && Number.isFinite(b.bootMs)) bootD.push(a.bootMs - b.bootMs);
      for (const name of Object.keys(a.phases)) {
        const fa = phaseFigures(a.phases[name]), fb = phaseFigures(b.phases[name]);
        if (!fa || !fb) continue;
        const d = ph[name] || (ph[name] = { p5: [], fps: [], p1: [], cpuAvg: [] });
        // positief = de referentie (main) is beter: meer fps, minder hoofdthreadtijd
        d.p5.push(100 * (fa.p5 - fb.p5) / fb.p5);
        d.fps.push(100 * (fa.fps - fb.fps) / fb.fps);
        d.p1.push(100 * (fa.p1 - fb.p1) / fb.p1);
        if (Number.isFinite(fa.cpuAvg) && Number.isFinite(fb.cpuAvg)) d.cpuAvg.push(fb.cpuAvg - fa.cpuAvg);
      }
    }
    // laadtijd: positief = main laadt LANGER dan de vergelijking (ms)
    out.boot = bootD.length ? { n: bootD.length, meanMs: Math.round(mean(bootD)), seMs: se(bootD) == null ? null : Math.round(se(bootD)) } : null;
    for (const [name, d] of Object.entries(ph)) {
      out.phases[name] = { n: d.p5.length };
      for (const k of ['p5', 'fps', 'p1', 'cpuAvg']) out.phases[name][k] = d[k].length ? { mean: round1(mean(d[k])), se: round1(se(d[k])) } : null;
    }
    paired[v] = out;
  }
  return { ref, byVar, paired };
}

// Verslechtering volgens de opdracht van F4l: p5 van main meer dan 3% lager (gepaard gemiddeld, en groter dan twee standaardfouten zodat
// ruis niet telt) of de laadtijd meer dan 1 s langer.
export function regressions(sum, { p5Pct = 3, bootMs = 1000 } = {}) {
  const out = [];
  for (const [v, d] of Object.entries(sum.paired)) {
    if (d.boot && d.boot.meanMs > bootMs && (d.boot.seMs == null || d.boot.meanMs > 2 * d.boot.seMs)) out.push({ tegen: v, wat: 'laadtijd', verschil: d.boot.meanMs });
    for (const [ph, x] of Object.entries(d.phases)) {
      if (x.p5 && x.p5.mean < -p5Pct && (x.p5.se == null || -x.p5.mean > 2 * x.p5.se)) out.push({ tegen: v, wat: `p5 ${ph}`, verschil: x.p5.mean });
    }
  }
  return out;
}
