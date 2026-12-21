// The performance norm (ADR 0079: the hard floor of 30 fps; ADR 0095: the goal of a stable 60 fps, a report outcome): pure rules, so scripts/perf/norm30_test.mjs can test them and scripts/perf/norm30.mjs (the runner of the
// gate's perf phase) applies them to saved perf runs (scripts/perf/run.mjs with PERF_FRAMES=1).
//
// Owner's decision 19-12-2026: a stable 30 fps on an average Steam Hardware Survey pc, measured on the build machine and extrapolated;
// never below 30 fps, higher is fine. And (same day): normal view distances stay, no big pop-in and no bare world.
//
// What is judged, per profile (scripts/perf/referentie.json):
//  - the MEASURED frames: the run on this pc with the CPU throttled to the profile (CDP Emulation.setCPUThrottlingRate);
//  - the EXTRAPOLATED frames: per frame max(interval, work x cpu safety, GPU ms x GPU ratio x GPU safety), the time the frame would at
//    least take on the profile's GPU (CDP cannot slow a GPU down, so the GPU part is scaled from the measured GPU timer).
// Only the steady state counts: not the first `laadvensterS` seconds after the boot, not the first `warmupS` seconds of a route, not
// frames while a load screen is up, not the informative cold-start route.
// The verdict: p99 <= 33.3 ms (+ measuring margin), no frame above 100 ms (a freeze), no unexplained frame above 33.3 x 1.25 = 41.6 ms,
// and at most 0.5 slow frames (> 33.3 ms + margin) per minute over all steady routes of the profile. A slow frame above the noise room
// is only allowed when it has a known cause (streaming, gc, shader).
import { VIEW_DISTANCES, detailDistanceFor } from '../../game/js/viewdist.js';
import { TREE_DRAW_DIST } from '../../game/js/treelod.js';
import { levelSettings } from '../../game/js/qualityladder.js';

export const SCHEMA = 'gde-perf-referentie';
export const REPORT_SCHEMA = 'gde-norm30';
export const STATUS = Object.freeze({ GREEN: 'groen', RED: 'rood', INCOMPLETE: 'onvolledig' });

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const pos = (v) => Number.isFinite(v) && v > 0;
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------------------------------------------------------------------
// config
// ---------------------------------------------------------------------------------------------------------------------------

/** Checks scripts/perf/referentie.json. A broken config must never open the gate: every error is listed. */
export function validateConfig(cfg) {
  const e = [];
  if (!isObj(cfg)) return { ok: false, errors: ['de config is geen object'] };
  if (cfg.schema !== SCHEMA) e.push(`schema is niet ${SCHEMA}`);
  const m = cfg.meetpc;
  if (!isObj(m) || !pos(m.cpuEnkeldraads) || !pos(m.gpuG3d)) e.push('meetpc mist cpuEnkeldraads of gpuG3d');
  if (!isObj(cfg.profielen) || !isObj(cfg.profielen.referentie)) e.push('profiel referentie ontbreekt');
  for (const [name, p] of Object.entries(isObj(cfg.profielen) ? cfg.profielen : {})) {
    if (!isObj(p)) { e.push(`profiel ${name} is geen object`); continue; }
    if (!pos(p.cpuEnkeldraads)) e.push(`profiel ${name}: cpuEnkeldraads ontbreekt`);
    if (!pos(p.gpuG3d)) e.push(`profiel ${name}: gpuG3d ontbreekt`);
    if (!['norm', 'rapport'].includes(p.rol)) e.push(`profiel ${name}: rol is norm of rapport`);
    if (p.cpuExtraFactor !== undefined && !(p.cpuExtraFactor >= 1)) e.push(`profiel ${name}: cpuExtraFactor < 1`);
  }
  if (isObj(cfg.profielen) && Object.values(cfg.profielen).filter((p) => isObj(p) && p.rol === 'norm').length !== 1) e.push('precies één profiel heeft rol norm');
  const x = cfg.extrapolatie;
  if (!isObj(x) || !pos(x.throttleStap) || !pos(x.gpuStap) || !isObj(x.veiligheid) || !(x.veiligheid.cpu >= 1) || !(x.veiligheid.gpu >= 1)) e.push('extrapolatie: throttleStap, gpuStap en veiligheid (cpu, gpu >= 1) zijn verplicht');
  const n = cfg.norm;
  if (!isObj(n)) e.push('norm ontbreekt');
  else {
    if (n.fpsMin !== 30 || n.frameMs !== 33.3) e.push('norm: fpsMin 30 en frameMs 33,3 liggen vast (besluit eigenaar 19-12); herijken alleen met een nieuw besluit');
    if (!n.doel60 || !(n.doel60.p99Ms <= 20) || !(n.doel60.p50Ms <= 16.8)) e.push('norm: doel60 (stabiel 60 fps, ADR 0095) vraagt p50Ms <= 16,8 en p99Ms <= 20; de harde grenzen eronder blijven staan');
    if (!(n.p99Ms <= n.frameMs)) e.push('norm: p99Ms mag niet boven frameMs');
    if (!(n.meetmargeMs >= 0 && n.meetmargeMs <= 1)) e.push('norm: meetmargeMs tussen 0 en 1 ms');
    if (!(n.ruisFactor >= 1 && n.ruisFactor <= 1.25)) e.push('norm: ruisFactor tussen 1 en 1,25');
    if (!(n.hitchesPerMin >= 0 && n.hitchesPerMin <= 0.5)) e.push('norm: hitchesPerMin tussen 0 en 0,5');
    if (!(n.vastloperMs > 0 && n.vastloperMs <= 100)) e.push('norm: vastloperMs hoogstens 100');
    if (!(n.laadvensterS >= 0) || !(n.warmupS >= 0) || !(n.minFrames > 0)) e.push('norm: laadvensterS, warmupS en minFrames ontbreken');
    if (!Array.isArray(n.bekendeBronnen)) e.push('norm: bekendeBronnen is een lijst');
  }
  if (!Array.isArray(cfg.routes) || !cfg.routes.length) e.push('routes is een niet-lege lijst');
  const k = cfg.kijkafstand && cfg.kijkafstand.ondergrens;
  if (!isObj(k) || !['zichtM', 'gebouwDetailM', 'bomenM', 'propsM', 'figurenM'].every((q) => pos(k[q]))) e.push('kijkafstand.ondergrens mist zichtM, gebouwDetailM, bomenM, propsM of figurenM');
  const s = cfg.standaardStand;
  if (!isObj(s) || !Array.isArray(s.kandidaten) || !s.kandidaten.length) e.push('standaardStand.kandidaten ontbreekt');
  else for (const c of s.kandidaten) if (!candidateSettings(cfg, c)) e.push(`standaardStand: onbekende kandidaat ${c}`);
  const p = cfg.popin;
  if (!isObj(p) || !pos(p.zichtbaarPerMinMax) || !pos(p.dichtbijPerMinMax) || !(p.lodGatenMax >= 0) || !isObj(p.verschijnOndergrensM) || !(p.onderGrensAandeelMax >= 0 && p.onderGrensAandeelMax <= 1)) e.push('popin: grenzen ontbreken');
  return { ok: e.length === 0, errors: e };
}

// ---------------------------------------------------------------------------------------------------------------------------
// extrapolation
// ---------------------------------------------------------------------------------------------------------------------------

/** Rounds up to a step (1.317 at 0.25 -> 1.5); exact steps stay (1.5 -> 1.5). */
export function roundUp(x, step) {
  if (!Number.isFinite(x) || !pos(step)) return NaN;
  const n = x / step;
  return r2(Math.ceil(n - 1e-9) * step);
}

/**
 * The measuring settings of a profile: the CPU throttle (this pc's single-thread score over the profile's, times the profile's extra
 * factor, rounded UP to the throttle step, never below 1) and the GPU factor (G3D ratio rounded up, never below 1: a faster reference
 * GPU is not extrapolated downwards, times the GPU safety factor).
 */
export function profileFactors(cfg, name) {
  const p = cfg.profielen[name];
  if (!p) throw new Error(`onbekend profiel ${name}`);
  const x = cfg.extrapolatie;
  const cpuRatio = (cfg.meetpc.cpuEnkeldraads / p.cpuEnkeldraads) * (p.cpuExtraFactor || 1);
  const gpuRatioRaw = cfg.meetpc.gpuG3d / p.gpuG3d;
  const throttle = Math.max(1, roundUp(cpuRatio, x.throttleStap));
  const gpuRatio = Math.max(1, roundUp(gpuRatioRaw, x.gpuStap));
  const unc = x.onzekerheid || {};
  return {
    profile: name, role: p.rol,
    cpuRatio: r2(cpuRatio), throttle, cpuSafety: x.veiligheid.cpu,
    gpuRatioRaw: r2(gpuRatioRaw), gpuRatio, gpuSafety: x.veiligheid.gpu, gpuFactor: r2(gpuRatio * x.veiligheid.gpu),
    uncertainty: { cpu: unc.cpu ?? null, gpu: unc.gpu ?? null },
  };
}

/** The thresholds of the norm in ms. */
export function normLimits(norm) {
  return {
    frameMs: norm.frameMs,
    slowMs: r1(norm.frameMs + norm.meetmargeMs), // a frame above this is a slow frame (a dip under 30 fps)
    p99Ms: r1(norm.p99Ms + norm.meetmargeMs),
    noiseMs: r1(norm.frameMs * norm.ruisFactor), // above this a slow frame needs a known cause
    freezeMs: norm.vastloperMs,
    hitchesPerMin: norm.hitchesPerMin,
    ...freezeLimits(norm),
    ...doel60Limits(norm),
  };
}

/**
 * The goal 'stable 60 fps' (ADR 0095, owner decision 21-12; the hard limits above stay): on the measured and the extrapolated frames of the
 * reference profile the median is at most p50Ms (16.7 plus a margin) and the 1% low (p99) at most p99Ms (20 ms = 50 fps, one dropped vsync
 * line plus noise). It is a pass/fail outcome in the report, next to the blocking norm and the 'no freeze' outcome; it never lowers them.
 */
export function doel60Limits(norm) {
  const d = (norm && norm.doel60) || {};
  return { d60P50Ms: d.p50Ms ?? 16.8, d60P99Ms: d.p99Ms ?? 20 };
}

/**
 * The 'no freeze' outcome (owner decision 19-12, addendum to ADR 0079): if 30 fps is out of reach, then at least no freezes and no dips
 * under 20 fps. Hard: no frame above freezeMs (100), p99.9 under p999Ms (50) and no run of dipRun or more consecutive frames above dipMs (50).
 */
export function freezeLimits(norm) {
  const g = (norm && norm.geenFreeze) || {};
  return { gfFreezeMs: g.vastloperMs ?? 100, gfP999Ms: g.p999Ms ?? 50, gfDipMs: g.dipMs ?? 50, gfDipRun: g.dipReeks ?? 3 };
}

/** The 'stable 60 fps' outcome of one route (pass/fail, report). m/x: frameVerdictStats of measured and extrapolated frames. */
export function judgeDoel60({ measured: m, extrapolated: x }, limits) {
  const reasons = [];
  for (const [tag, st] of [['gemeten', m], ['geëxtrapoleerd', x]]) {
    if (!st) continue;
    if (st.p50 > limits.d60P50Ms) reasons.push(`${tag}: p50 ${r1(st.p50)} ms > ${limits.d60P50Ms} ms`);
    if (st.p99 > limits.d60P99Ms) reasons.push(`${tag}: 1%-low (p99) ${r1(st.p99)} ms > ${limits.d60P99Ms} ms`);
  }
  return { status: reasons.length ? STATUS.RED : STATUS.GREEN, reasons };
}

/** One frame on the profile: never faster than measured, at least the (scaled) work and the scaled GPU time. */
export function extrapolateFrame(dt, cpu, gpu, f) {
  let v = dt;
  if (Number.isFinite(cpu) && cpu * f.cpuSafety > v) v = cpu * f.cpuSafety;
  if (Number.isFinite(gpu) && gpu >= 0 && gpu * f.gpuFactor > v) v = gpu * f.gpuFactor;
  return v;
}

/** The steady frames of a series (hook.js series): indices outside the load window, the warm-up and load screens. */
export function steadyIndices(series, norm) {
  const out = [];
  const n = series && Array.isArray(series.dt) ? series.dt.length : 0;
  const boot0 = Number(series && series.boot0) || 0;
  for (let k = 0; k < n; k++) {
    const t = Number(series.t[k]) || 0;
    if (t < norm.warmupS * 1000) continue;
    if (boot0 + t < norm.laadvensterS * 1000) continue;
    if (series.load && series.load[k]) continue;
    out.push(k);
  }
  return out;
}

function pct(sorted, p) {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1))];
}

/** Statistics of a list of frame times against the limits. causes: { index: cause } (for the slow frames). */
export function frameVerdictStats(ms, causes, limits, known) {
  const sorted = [...ms].sort((a, b) => a - b);
  let slow = 0, explained = 0, unexplainedNoise = 0, freezes = 0, over50 = 0, run = 0, maxRun = 0;
  const dipMs = limits.gfDipMs ?? 50;
  const worst = [];
  for (let i = 0; i < ms.length; i++) {
    const v = ms[i];
    if (v > limits.freezeMs) freezes++;
    if (v > dipMs) { over50++; run++; if (run > maxRun) maxRun = run; } else run = 0;
    if (v <= limits.slowMs) continue;
    slow++;
    const c = causes[i] || '';
    const ok = known.includes(c);
    if (ok) explained++;
    if (v > limits.noiseMs && !ok) unexplainedNoise++;
    worst.push({ ms: r1(v), cause: c || null });
  }
  worst.sort((a, b) => b.ms - a.ms);
  return { frames: ms.length, p50: pct(sorted, 0.5), p95: pct(sorted, 0.95), p99: pct(sorted, 0.99), p999: pct(sorted, 0.999), over50, maxRun50: maxRun, max: sorted.length ? sorted[sorted.length - 1] : null, slow, explained, unexplainedNoise, freezes, worst: worst.slice(0, 8) };
}

/**
 * One route of one profile. route: a route of run.mjs with route.series (PERF_FRAMES=1). Returns the measured and extrapolated stats
 * and the route-level violations (p99, freezes, unexplained frames above the noise room). The hitch rate is judged per profile.
 */
export function judgeRoute(route, factors, norm) {
  const limits = normLimits(norm);
  const s = route && route.series;
  if (!s || !Array.isArray(s.dt)) return { status: STATUS.INCOMPLETE, reasons: ['geen framereeks (draai met PERF_FRAMES=1)'], minutes: 0 };
  const idx = steadyIndices(s, norm);
  const causes = s.cause || {};
  const meas = [], extra = [], cmap = {};
  let gpuKnown = 0;
  const gpuFallback = Number.isFinite(route.gpuAvg) ? route.gpuAvg : null;
  for (const k of idx) {
    const dt = s.dt[k];
    const g = s.gpu && s.gpu[k] >= 0 ? s.gpu[k] : gpuFallback;
    if (s.gpu && s.gpu[k] >= 0) gpuKnown++;
    if (causes[k] !== undefined) cmap[meas.length] = causes[k];
    meas.push(dt);
    extra.push(extrapolateFrame(dt, s.cpu ? s.cpu[k] : null, g, factors));
  }
  const minutes = meas.reduce((a, v) => a + v, 0) / 60000;
  const reasons = [];
  if (meas.length < norm.minFrames) return { status: STATUS.INCOMPLETE, reasons: [`te weinig stabiele frames (${meas.length} < ${norm.minFrames})`], minutes, frames: meas.length };
  const warnings = [];
  if (gpuKnown < meas.length * 0.9) warnings.push(gpuFallback === null ? 'GPU-tijd per frame ontbreekt: extrapolatie alleen uit de werktijd (GPU-deel onbekend)' : `GPU-tijd per frame ontbreekt deels: gemiddelde ${gpuFallback} ms gebruikt`);
  const known = norm.bekendeBronnen;
  const m = frameVerdictStats(meas, cmap, limits, known);
  const x = frameVerdictStats(extra, cmap, limits, known);
  for (const [tag, st] of [['gemeten', m], ['geëxtrapoleerd', x]]) {
    if (st.p99 > limits.p99Ms) reasons.push(`${tag}: p99 ${r1(st.p99)} ms > ${limits.p99Ms} ms`);
    if (st.freezes) reasons.push(`${tag}: ${st.freezes} frame(s) > ${limits.freezeMs} ms (vastloper, max ${r1(st.max)} ms)`);
    if (st.unexplainedNoise) reasons.push(`${tag}: ${st.unexplainedNoise} frame(s) > ${limits.noiseMs} ms zonder bekende bron`);
  }
  const freeze = judgeFreeze({ measured: m, extrapolated: x }, limits);
  const doel60 = judgeDoel60({ measured: m, extrapolated: x }, limits);
  const unknownGpu = gpuKnown === 0 && gpuFallback === null && factors.gpuFactor > 1;
  return { status: reasons.length ? STATUS.RED : unknownGpu ? STATUS.INCOMPLETE : STATUS.GREEN, reasons: unknownGpu && !reasons.length ? ['GPU-deel niet te extrapoleren (geen GPU-tijd gemeten)'] : reasons, warnings, minutes: r2(minutes), frames: meas.length, measured: m, extrapolated: x, freeze, doel60 };
}

/** The 'no freeze' outcome of one route (pass/fail, apart from the 30-fps norm). m/x: frameVerdictStats of measured and extrapolated frames. */
export function judgeFreeze({ measured: m, extrapolated: x }, limits) {
  const reasons = [];
  for (const [tag, st] of [['gemeten', m], ['geëxtrapoleerd', x]]) {
    if (!st) continue;
    if (st.max > limits.gfFreezeMs) reasons.push(`${tag}: frame van ${r1(st.max)} ms (> ${limits.gfFreezeMs} ms, ${st.freezes} stuks)`);
    if (st.p999 > limits.gfP999Ms) reasons.push(`${tag}: p99.9 ${r1(st.p999)} ms > ${limits.gfP999Ms} ms`);
    if (st.maxRun50 >= limits.gfDipRun) reasons.push(`${tag}: ${st.maxRun50} frames achter elkaar > ${limits.gfDipMs} ms (dip onder 20 fps)`);
  }
  return { status: reasons.length ? STATUS.RED : STATUS.GREEN, reasons };
}

/**
 * A profile over its routes. routes: { name: route }. Informative routes (cold start) are reported but do not count. The hitch rate
 * is over all steady minutes of the counting routes, for the measured and the extrapolated frames.
 */
export function judgeProfile(routes, factors, cfg) {
  const norm = cfg.norm;
  const limits = normLimits(norm);
  const info = new Set(cfg.informatief || []);
  const rows = {};
  let minutes = 0, slowM = 0, slowX = 0, missing = [];
  for (const name of cfg.routes) {
    const r = routes && routes[name];
    if (!r || r.error) { missing.push(name); continue; }
    rows[name] = judgeRoute(r, factors, norm);
  }
  for (const [name, r] of Object.entries(routes || {})) if (info.has(name) && !rows[name] && r && !r.error) rows[name] = { ...judgeRoute(r, factors, norm), informative: true };
  const counting = Object.entries(rows).filter(([n]) => !info.has(n));
  for (const [, r] of counting) if (r.measured) { minutes += r.minutes; slowM += r.measured.slow; slowX += r.extrapolated.slow; }
  const rateM = minutes > 0 ? slowM / minutes : null, rateX = minutes > 0 ? slowX / minutes : null;
  const reasons = [];
  for (const [n, r] of counting) if (r.status === STATUS.RED) reasons.push(...r.reasons.map((q) => `${n}: ${q}`));
  if (rateM !== null && rateM > limits.hitchesPerMin) reasons.push(`gemeten: ${slowM} trage frame(s) in ${r2(minutes)} min = ${r2(rateM)} per min > ${limits.hitchesPerMin}`);
  if (rateX !== null && rateX > limits.hitchesPerMin) reasons.push(`geëxtrapoleerd: ${slowX} trage frame(s) in ${r2(minutes)} min = ${r2(rateX)} per min > ${limits.hitchesPerMin}`);
  const fz = Object.entries(rows).filter(([, r]) => r.freeze);
  const freezeReasons = fz.flatMap(([n, r]) => r.freeze.reasons.map((q) => `${n}: ${q}`));
  const freeze = { status: freezeReasons.length ? STATUS.RED : fz.length ? STATUS.GREEN : STATUS.INCOMPLETE, reasons: freezeReasons, routes: fz.map(([n]) => n) };
  const dz = Object.entries(rows).filter(([n, r]) => r.doel60 && !info.has(n));
  const doel60Reasons = dz.flatMap(([n, r]) => r.doel60.reasons.map((q) => `${n}: ${q}`));
  const doel60 = { status: doel60Reasons.length ? STATUS.RED : dz.length ? STATUS.GREEN : STATUS.INCOMPLETE, reasons: doel60Reasons, routes: dz.map(([n]) => n) };
  const incomplete = missing.length > 0 || counting.some(([, r]) => r.status === STATUS.INCOMPLETE);
  const status = reasons.length ? STATUS.RED : incomplete ? STATUS.INCOMPLETE : STATUS.GREEN;
  if (missing.length) reasons.push(`route(s) niet gemeten: ${missing.join(', ')}`);
  for (const [n, r] of counting) if (r.status === STATUS.INCOMPLETE) reasons.push(`${n}: ${r.reasons.join('; ')}`);
  return { profile: factors.profile, role: factors.role, factors, status, reasons, freeze, doel60, minutes: r2(minutes), slowMeasured: slowM, slowExtrapolated: slowX, ratePerMin: { measured: rateM === null ? null : r2(rateM), extrapolated: rateX === null ? null : r2(rateX) }, routes: rows };
}

// ---------------------------------------------------------------------------------------------------------------------------
// view distances and the default stand
// ---------------------------------------------------------------------------------------------------------------------------

/** The settings of a candidate: a ladder level (qualityladder.js) or a variant of the config ({ basis, wijzig }). */
export function candidateSettings(cfg, name) {
  const v = cfg.standaardStand && cfg.standaardStand.varianten && cfg.standaardStand.varianten[name];
  if (v) { const b = levelSettings(v.basis); return b ? { ...b, ...v.wijzig, autoResolution: false } : null; }
  const s = levelSettings(name);
  return s ? { ...s, autoResolution: false } : null;
}

/** The view distances (m) a set of settings gives, from the game's own tables (viewdist.js, treelod.js). Grass has no fixed radius. */
export function viewDistances(settings) {
  const zicht = VIEW_DISTANCES[settings.drawDistance] || VIEW_DISTANCES.normaal;
  const detail = detailDistanceFor(settings.quality, zicht);
  return { zichtM: zicht, gebouwDetailM: detail, bomenM: TREE_DRAW_DIST, propsM: detail, figurenM: detail };
}

/** Does a set of settings keep every view distance at or above the floor? */
export function meetsFloors(settings, floors) {
  const d = viewDistances(settings);
  const short = Object.entries(floors).filter(([k, v]) => Number.isFinite(d[k]) && d[k] < v).map(([k, v]) => `${k} ${d[k]} m < ${v} m`);
  return { ok: short.length === 0, short, distances: d };
}

/**
 * The default stand: the first candidate (best looking first, cheaper after it) that keeps the view floors AND has a green norm on the
 * reference profile. verdicts: { candidate: status }. A candidate without a measurement stops the search (we do not skip to a cheaper
 * one we did not need). Returns { stand, settings, reason, tried }.
 */
export function chooseDefaultStand(cfg, verdicts) {
  const floors = cfg.kijkafstand.ondergrens;
  const tried = [];
  for (const c of cfg.standaardStand.kandidaten) {
    const st = candidateSettings(cfg, c);
    const f = meetsFloors(st, floors);
    if (!f.ok) { tried.push({ stand: c, floors: false, reason: f.short.join('; ') }); continue; }
    const v = verdicts ? verdicts[c] : undefined;
    if (v === undefined) { tried.push({ stand: c, floors: true, status: 'niet gemeten' }); return { stand: null, settings: null, reason: `${c} is nog niet gemeten op het referentieprofiel`, tried }; }
    tried.push({ stand: c, floors: true, status: v });
    if (v === STATUS.GREEN) return { stand: c, settings: st, reason: `${c} haalt de norm en de kijkafstanden`, tried };
    if (v === STATUS.INCOMPLETE) return { stand: null, settings: null, reason: `${c}: meting onvolledig`, tried };
  }
  return { stand: null, settings: null, reason: 'GEEN kandidaat haalt de 30-fps-norm met de kijkafstand-ondergrenzen op het referentieprofiel; de ondergrenzen worden niet verlaagd (besluit eigenaar 19-12): zie de cijfers per kandidaat', tried };
}

// ---------------------------------------------------------------------------------------------------------------------------
// pop-in (scripts/qa/popin.mjs)
// ---------------------------------------------------------------------------------------------------------------------------

// The categories of popin.page.js (labelOf: the userData kind/type/name of the mesh or its ancestor) by class.
export const POPIN_CLASSES = Object.freeze([
  // order matters: 'streetfurniture' contains 'tree', so props go before trees
  ['gras', /gras|grass|green-chunk|weide/i],
  ['figuren', /ped|person|people|mens|walker|vehicle|car|auto|bike|fiets|parked|bus|truck|cow|koe|animal|dier/i],
  ['props', /prop|furniture|street|meubel|lamp|bench|bank|sign|bord|paal|pole|fence|hek|bin|container/i],
  ['bomen', /tree|boom|bomen|struik|shrub|kroon|canopy/i],
  ['gebouwen', /build|gebouw|facade|gevel|house|huis|roof|dak|farlod|lod/i],
]);
export function popinClass(cat) {
  for (const [k, re] of POPIN_CLASSES) if (re.test(String(cat))) return k;
  return null;
}

/** The share of visible appearances below a distance, from a histogram with bucket edges (the bucket of an edge counts as below if
 *  its upper edge is at or under the floor; a bucket that straddles the floor counts pro rata). */
export function shareBelow(buckets, edges, floor) {
  let tot = 0, below = 0;
  for (let i = 0; i < buckets.length; i++) {
    const n = Number(buckets[i]) || 0;
    tot += n;
    const lo = edges[i], hi = edges[i + 1];
    if (hi <= floor) below += n;
    else if (lo < floor) below += n * ((floor - lo) / (hi - lo));
  }
  return tot ? below / tot : 0;
}

/** Judges a popin-<tag>.json against the pop-in limits of the config. */
export function judgePopin(json, cfg) {
  const p = cfg.popin;
  const routes = json && isObj(json.routes) ? json.routes : {};
  const rows = {};
  const reasons = [];
  const missing = (p.routes || []).filter((r) => !isObj(routes[r]));
  for (const name of p.routes || []) {
    const r = routes[name];
    if (!isObj(r)) continue;
    const min = (Number(r.dur) || 0) / 60;
    if (!(min > 0)) { rows[name] = { status: STATUS.INCOMPLETE, reasons: ['geen duur'] }; continue; }
    const perMin = (Number(r.visTotal) || 0) / min, nearPerMin = (Number(r.visNear60) || 0) / min;
    const holes = r.lod && Number.isFinite(r.lod.holes) ? r.lod.holes : null;
    const edges = r.edges || [];
    const cls = {};
    for (const [cat, c] of Object.entries(r.cats || {})) {
      const k = popinClass(cat);
      if (!k || !Array.isArray(c.b)) continue;
      const acc = cls[k] || (cls[k] = new Array(c.b.length).fill(0));
      c.b.forEach((n, i) => { acc[i] += n; });
    }
    const below = {};
    const rr = [];
    for (const [k, floor] of Object.entries(p.verschijnOndergrensM)) {
      if (!cls[k]) continue;
      const share = shareBelow(cls[k], edges, floor);
      below[k] = r2(share);
      if (share > p.onderGrensAandeelMax) rr.push(`${k}: ${Math.round(share * 100)}% verschijnt binnen ${floor} m (max ${Math.round(p.onderGrensAandeelMax * 100)}%)`);
    }
    if (perMin > p.zichtbaarPerMinMax) rr.push(`${Math.round(perMin)} zichtbare pop-ins per min > ${p.zichtbaarPerMinMax}`);
    if (nearPerMin > p.dichtbijPerMinMax) rr.push(`${Math.round(nearPerMin)} pop-ins binnen 60 m per min > ${p.dichtbijPerMinMax}`);
    if (holes !== null && holes > p.lodGatenMax) rr.push(`${holes} LOD-gaten > ${p.lodGatenMax}`);
    rows[name] = { status: rr.length ? STATUS.RED : STATUS.GREEN, reasons: rr, perMin: r1(perMin), nearPerMin: r1(nearPerMin), holes, belowShare: below };
    reasons.push(...rr.map((q) => `${name}: ${q}`));
  }
  if (missing.length) reasons.push(`pop-in-route(s) niet gemeten: ${missing.join(', ')}`);
  const status = Object.values(rows).some((r) => r.status === STATUS.RED) ? STATUS.RED : missing.length || Object.values(rows).some((r) => r.status === STATUS.INCOMPLETE) ? STATUS.INCOMPLETE : STATUS.GREEN;
  return { status, reasons, routes: rows };
}

// ---------------------------------------------------------------------------------------------------------------------------
// the whole verdict and its report
// ---------------------------------------------------------------------------------------------------------------------------

/** Combines the norm profile, the report profiles and the pop-in check. Only the norm profile and the pop-in block; incomplete is never green. */
export function overallVerdict({ profiles = [], popin = null, floors = null }) {
  const norm = profiles.find((p) => p.role === 'norm');
  const reasons = [];
  let status = STATUS.GREEN;
  const worse = (s) => { if (s === STATUS.RED) status = STATUS.RED; else if (s === STATUS.INCOMPLETE && status !== STATUS.RED) status = STATUS.INCOMPLETE; };
  if (!norm) { worse(STATUS.INCOMPLETE); reasons.push('het referentieprofiel is niet gemeten'); } else { worse(norm.status); reasons.push(...norm.reasons.map((q) => `referentie: ${q}`)); }
  if (floors && !floors.ok) { worse(STATUS.RED); reasons.push(`de gemeten stand haalt de kijkafstanden niet: ${floors.short.join('; ')}`); }
  if (!popin) { worse(STATUS.INCOMPLETE); reasons.push('geen pop-in-meting'); } else { worse(popin.status); reasons.push(...popin.reasons.map((q) => `pop-in: ${q}`)); }
  const exit = status === STATUS.GREEN ? 0 : status === STATUS.RED ? 1 : 3;
  return { status, exit, reasons };
}

const f1 = (v) => (v === null || v === undefined ? '-' : Number(v).toFixed(1).replace('.', ','));

/** Markdown report (Dutch). */
export function reportMarkdown(rep) {
  const L = ['# Prestatienorm (ADR 0079 harde grens, ADR 0095 doel 60 fps): rapport', ''];
  L.push(`- Uitslag: **${rep.verdict.status.toUpperCase()}** (exit ${rep.verdict.exit})`);
  if (rep.stand) L.push(`- Gemeten stand: ${rep.stand}${rep.floors ? ` (kijkafstanden ${rep.floors.ok ? 'gehaald' : 'NIET gehaald'}: zicht ${rep.floors.distances.zichtM} m, detail ${rep.floors.distances.gebouwDetailM} m, bomen ${rep.floors.distances.bomenM} m)` : ''}`);
  for (const q of rep.verdict.reasons) L.push(`- ${q}`);
  L.push('');
  for (const p of rep.profiles) {
    if (p.doel60) L.push(`- Stabiel 60 fps (${p.profile}, doel van ADR 0095, rapport): **${p.doel60.status.toUpperCase()}**${p.doel60.reasons.length ? ': ' + p.doel60.reasons.join('; ') : ''}`);
    if (p.freeze) L.push(`- Geen freeze (${p.profile}, aparte uitkomst naast de harde norm): **${p.freeze.status.toUpperCase()}**${p.freeze.reasons.length ? ': ' + p.freeze.reasons.join('; ') : ''}`);
  }
  L.push('');
  for (const p of rep.profiles) {
    const fc = p.factors;
    L.push(`## Profiel ${p.profile} (${p.role === 'norm' ? 'norm, blokkerend' : 'alleen rapport'}): ${p.status}`, '');
    L.push(`CPU-throttle ${fc.throttle}x (verhouding ${fc.cpuRatio}), GPU-factor ${fc.gpuFactor} (verhouding ${fc.gpuRatioRaw}, afgerond ${fc.gpuRatio}, veiligheid ${fc.gpuSafety}); onzekerheid CPU +-${Math.round((fc.uncertainty.cpu || 0) * 100)}%, GPU +-${Math.round((fc.uncertainty.gpu || 0) * 100)}%.`);
    L.push(`Trage frames: gemeten ${p.slowMeasured}, geëxtrapoleerd ${p.slowExtrapolated} in ${f1(p.minutes)} min (${f1(p.ratePerMin.measured)} en ${f1(p.ratePerMin.extrapolated)} per min).`, '');
    L.push('| route | status | frames | gemeten p50 / p99 / p99.9 / max | geëxtrapoleerd p50 / p99 / p99.9 / max | frames > 50 / > 100 ms (gem.) | trage frames (gem. / extr.) | redenen |', '|---|---|---|---|---|---|---|---|');
    for (const [n, r] of Object.entries(p.routes)) {
      const m = r.measured || {}, x = r.extrapolated || {};
      L.push(`| ${n}${r.informative ? ' (informatief)' : ''} | ${r.status} | ${r.frames ?? '-'} | ${f1(m.p50)} / ${f1(m.p99)} / ${f1(m.p999)} / ${f1(m.max)} | ${f1(x.p50)} / ${f1(x.p99)} / ${f1(x.p999)} / ${f1(x.max)} | ${m.over50 ?? '-'} / ${m.freezes ?? '-'} | ${m.slow ?? '-'} / ${x.slow ?? '-'} | ${[...(r.reasons || []), ...(r.warnings || [])].join('; ') || '-'} |`);
    }
    L.push('');
  }
  if (rep.popin) {
    L.push(`## Pop-in: ${rep.popin.status}`, '', '| route | per min | binnen 60 m per min | LOD-gaten | aandeel onder de verschijngrens | redenen |', '|---|---|---|---|---|---|');
    for (const [n, r] of Object.entries(rep.popin.routes)) L.push(`| ${n} | ${f1(r.perMin)} | ${f1(r.nearPerMin)} | ${r.holes ?? '-'} | ${Object.entries(r.belowShare || {}).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(', ') || '-'} | ${r.reasons.join('; ') || '-'} |`);
    L.push('');
  }
  if (rep.standaard) {
    L.push('## Standaardstand', '', `- ${rep.standaard.stand ? `**${rep.standaard.stand}**` : '**geen**'}: ${rep.standaard.reason}`);
    for (const t of rep.standaard.tried) L.push(`- ${t.stand}: ${t.floors ? `kijkafstanden ok, norm ${t.status}` : `kijkafstanden te kort (${t.reason})`}`);
    L.push('');
  }
  return L.join('\n');
}

export const _internal = { pct, r1, r2 };
