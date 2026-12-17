// Prestatiedoel "gemiddelde Steam-pc" (ADR 0074): puur, zodat scripts/perfdoel_test.mjs de rapportlogica kan testen
// en scripts/perf/perfdoel.mjs ze op bewaarde perf-runs (scripts/perf/run.mjs) kan toepassen.
// Het doel staat naast de bestaande norm (normrules.mjs, ADR 0037) en vervangt die niet: de norm is de poort,
// dit is het rapport (nog niet blokkerend).

// Doelen op 1080p, kwaliteit High en Ultra. Frametijden zijn rAF-intervallen op een 60 Hz-scherm
// (gekwantiseerd op 16,7 / 33,3 / 50,0 ms), dus p99 <= 20 ms betekent: minder dan 1% van de frames mist een vsync.
export const DOEL = Object.freeze({
  p50Ms: 16.7,
  p99Ms: 20,
  maxFrameMs: 33.3, // geen frame erboven
  // Meetmarge: rAF-tijdstempels springen een paar tienden; de hook telt frames > 33,4 ms (zelfde marge als normrules).
  marges: Object.freeze({ p50Ms: 0.1, p99Ms: 0, maxFrameMs: 0.1 }),
  kwaliteiten: Object.freeze(['vlot', 'hoog']), // interne namen; label High en Ultra (qualityladder.js)
  resolutie: Object.freeze([1920, 1080]),
});
export const KWALITEIT_LABEL = Object.freeze({ laag: 'Laag', middel: 'Midden', vlot: 'High', hoog: 'Ultra' });
// Het referentieprofiel: de CPU-factor waarmee de eigenaarsmachine (i7-11700KF) naar de gemiddelde Steam-CPU wordt gezet.
export const REFERENTIE_THROTTLE = 1.5;
export const GEVOELIGHEID_THROTTLES = Object.freeze([1.25, 2]);
// Routes die geen steady-state speelbeeld zijn of geen frameroute: staan in het rapport, tellen niet mee in het oordeel.
export const INFORMATIEF = Object.freeze(['foot']);

import { machineBusy } from './normrules.mjs';

const num = (v) => (Number.isFinite(v) ? v : null);
const r1 = (v) => (v === null ? null : Math.round(v * 10) / 10);

/** Cijfers van één route uit run.mjs (hook.js: p50/p95/p99/p999/max/over33/over50). */
export function doelStats(route) {
  const r = route && typeof route === 'object' ? route : {};
  const h = r.hitch;
  const frames = Number(r.frames) || 0;
  const over33 = Number.isFinite(r.over33) ? r.over33 : null;
  const over50 = Number.isFinite(r.over50) ? r.over50 : (h && Number.isFinite(h.over50) ? h.over50 : null);
  const pct = (n) => (n === null || !frames ? null : Math.round((n / frames) * 10000) / 100);
  return {
    frames,
    p50: num(r.p50), p95: num(r.p95), p99: num(r.p99), p999: num(r.p999), max: num(r.max),
    over33, over50, pctOver33: pct(over33), pctOver50: pct(over50),
    cpuP95: num(r.cpuP95), cpuAvg: num(r.cpuAvg), gpuAvg: num(r.gpuAvg), mainCpuPerFrame: num(r.mainCpuPerFrame),
    callsPerFrame: num(r.callsPerFrame), trisPerFrame: num(r.trisPerFrame),
    canvas: Array.isArray(r.canvas) ? r.canvas : null, pr: num(r.pr),
  };
}

// Is dit een frameroute met bruikbare cijfers voor het doel?
export function doelMeetbaar(route) {
  const s = doelStats(route);
  return s.frames > 0 && s.p50 !== null && s.p99 !== null && s.max !== null;
}

/** De schendingen van het doel voor één route; lege lijst = doel gehaald. Ontbrekende cijfers zijn een schending, geen groen. */
export function doelSchendingen(route, doel = DOEL) {
  const s = doelStats(route);
  const uit = [];
  if (!doelMeetbaar(route)) return ['geen meting'];
  if (s.p50 > doel.p50Ms + doel.marges.p50Ms) uit.push(`p50 ${s.p50} ms > ${doel.p50Ms} ms`);
  if (s.p99 > doel.p99Ms + doel.marges.p99Ms) uit.push(`p99 ${s.p99} ms > ${doel.p99Ms} ms`);
  // Het harde criterium is geen enkel frame boven 33,3 ms; de teller (> 33,4 ms) is daarvoor de bron, de max de terugval.
  if (s.over33 !== null) {
    if (s.over33 > 0) uit.push(`${s.over33} frame(s) > ${doel.maxFrameMs} ms (max ${s.max} ms)`);
  } else if (s.max > doel.maxFrameMs + doel.marges.maxFrameMs) uit.push(`max ${s.max} ms > ${doel.maxFrameMs} ms`);
  return uit;
}

/** Het oordeel over een afgeronde frameroute: { gehaald, schendingen, ...stats }. */
export function beoordeelRoute(route, doel = DOEL) {
  const schendingen = doelSchendingen(route, doel);
  return { gehaald: schendingen.length === 0, schendingen, ...doelStats(route) };
}

/** Een bewaarde run is { routes: {...} } of zelf een routetabel. */
export function routesVan(json) {
  if (!json || typeof json !== 'object') return {};
  return json.routes && typeof json.routes === 'object' ? json.routes : json;
}

/**
 * Het rapport uit meerdere runs.
 * @param {{kwaliteit:string, throttle:number, json:object, bestand?:string, andereElectron?:any}[]} runs
 * @param {{referentieThrottle?:number, doel?:object}} [o]
 */
export function maakRapport(runs, { referentieThrottle = REFERENTIE_THROTTLE, doel = DOEL } = {}) {
  const rijen = [];
  const waarschuwingen = [];
  for (const run of runs || []) {
    const kw = run.kwaliteit;
    const thr = Number(run.throttle) || 1;
    const routes = routesVan(run.json);
    const m = (run.json && run.json.machine) || {};
    if (run.json && run.json.partial) waarschuwingen.push(`${kw} x${thr}: run is gedeeltelijk (crash of afgebroken); alleen afgeronde routes staan in het rapport`);
    if (machineBusy(m)) waarschuwingen.push(`${kw} x${thr}: machine was belast tijdens de run (CPU voor ${m.cpuBusyBeforePct ?? '?'}%, na ${m.cpuBusyAfterPct ?? '?'}%, Electron-processen na ${m.electronProcsAfter ?? '?'}); cijfers kunnen te pessimistisch zijn`);
    if (m.slowWall) waarschuwingen.push(`${kw} x${thr}: run duurde veel langer dan verwacht; systeem was bezet, cijfers niet vergelijkbaar`);
    if (run.andereElectron && run.andereElectron.aantal > 0) waarschuwingen.push(`${kw} x${thr}: tijdens de meting liep een andere Electron (${run.andereElectron.aantal}x gezien)`);
    else if (Number.isFinite(m.electronProcsBefore) && m.electronProcsBefore > 0) waarschuwingen.push(`${kw} x${thr}: voor de run liep al een Electron (${m.electronProcsBefore})`);
    for (const [route, data] of Object.entries(routes)) {
      if (!data || data.error || !doelMeetbaar(data)) continue;
      const b = beoordeelRoute(data, doel);
      if (b.canvas && (b.canvas[0] !== doel.resolutie[0] || b.canvas[1] !== doel.resolutie[1])) {
        const w = `${kw} x${thr}: canvas ${b.canvas.join('x')} is ${Math.round(((b.canvas[0] * b.canvas[1]) / (doel.resolutie[0] * doel.resolutie[1])) * 100)}% van ${doel.resolutie.join('x')}: GPU-last iets te optimistisch`;
        if (!waarschuwingen.includes(w)) waarschuwingen.push(w);
      }
      rijen.push({ route, kwaliteit: kw, throttle: thr, informatief: INFORMATIEF.includes(route), ...b });
    }
  }
  // per route: gehaald op het referentieprofiel = alle doelkwaliteiten gehaald bij referentieThrottle
  const namen = [...new Set(rijen.map((r) => r.route))];
  const perRoute = namen.map((route) => {
    const mijn = rijen.filter((r) => r.route === route);
    const ref = mijn.filter((r) => r.throttle === referentieThrottle);
    const kwOk = doel.kwaliteiten.map((k) => ref.find((r) => r.kwaliteit === k));
    const volledig = kwOk.every(Boolean);
    const gehaald = volledig ? kwOk.every((r) => r.gehaald) : null; // null: niet gemeten op het referentieprofiel
    const zonderThrottle = doel.kwaliteiten.map((k) => mijn.find((r) => r.kwaliteit === k && r.throttle === 1));
    const gehaaldZonderThrottle = zonderThrottle.every(Boolean) ? zonderThrottle.every((r) => r.gehaald) : null;
    return { route, informatief: INFORMATIEF.includes(route), gehaald, gehaaldZonderThrottle, schendingen: kwOk.filter(Boolean).flatMap((r) => r.schendingen.map((s) => `${KWALITEIT_LABEL[r.kwaliteit] || r.kwaliteit}: ${s}`)) };
  });
  const telt = perRoute.filter((r) => !r.informatief && r.gehaald !== null);
  const samenvatting = {
    referentieThrottle,
    routes: telt.length,
    gehaald: telt.filter((r) => r.gehaald).length,
    gehaaldZonderThrottle: perRoute.filter((r) => !r.informatief && r.gehaaldZonderThrottle === true).length,
    zonderThrottleGemeten: perRoute.filter((r) => !r.informatief && r.gehaaldZonderThrottle !== null).length,
    doelGehaald: telt.length > 0 && telt.every((r) => r.gehaald),
    blokkerend: false,
  };
  return { schema: 'gde-perfdoel', doel: { p50Ms: doel.p50Ms, p99Ms: doel.p99Ms, maxFrameMs: doel.maxFrameMs, kwaliteiten: doel.kwaliteiten, resolutie: doel.resolutie }, rijen, perRoute, samenvatting, waarschuwingen };
}

const f = (v, d = 1) => (v === null || v === undefined ? '-' : Number(v).toFixed(d));
const ja = (b) => (b === null ? 'n.v.t.' : b ? 'ja' : 'NEE');

/** Markdown van het rapport (Nederlands). */
export function rapportMarkdown(rapport, { titel = 'Prestatiedoel gemiddelde Steam-pc: rapport', meta = [] } = {}) {
  const s = rapport.samenvatting;
  const regels = [`# ${titel}`, ''];
  for (const m of meta) regels.push(`- ${m}`);
  regels.push(`- Doel (ADR 0074): p50 <= ${rapport.doel.p50Ms} ms, p99 <= ${rapport.doel.p99Ms} ms, geen frame > ${rapport.doel.maxFrameMs} ms, 1080p, High en Ultra.`);
  regels.push(`- Referentieprofiel: CPU-throttle ${s.referentieThrottle}x. Zonder throttle is de meting op de eigen machine zelf (extrapolatie nodig voor een zwakkere CPU).`);
  regels.push(`- Uitslag: **${s.doelGehaald ? 'doel gehaald' : 'doel NIET gehaald'}** (${s.gehaald} van ${s.routes} routes op het referentieprofiel; zonder throttle ${s.gehaaldZonderThrottle} van ${s.zonderThrottleGemeten}). Rapport, niet blokkerend.`, '');
  regels.push('## Doel gehaald per route', '', '| route | referentieprofiel (High en Ultra) | zonder throttle | schendingen op het referentieprofiel |', '|---|---|---|---|');
  for (const r of rapport.perRoute) regels.push(`| ${r.route}${r.informatief ? ' (informatief)' : ''} | ${ja(r.gehaald)} | ${ja(r.gehaaldZonderThrottle)} | ${r.schendingen.join('; ') || '-'} |`);
  regels.push('', '## Frametijden per route, kwaliteit en throttle (ms)', '', '| route | kwaliteit | throttle | frames | p50 | p95 | p99 | p99,9 | max | >33,3 ms | % >33,3 | >50 ms | werktijd p95 | GPU gem. | doel |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const volgorde = [...rapport.rijen].sort((a, b) => a.route.localeCompare(b.route) || a.kwaliteit.localeCompare(b.kwaliteit) || a.throttle - b.throttle);
  for (const r of volgorde) regels.push(`| ${r.route} | ${KWALITEIT_LABEL[r.kwaliteit] || r.kwaliteit} | ${r.throttle}x | ${r.frames} | ${f(r.p50)} | ${f(r.p95)} | ${f(r.p99)} | ${f(r.p999)} | ${f(r.max)} | ${r.over33 ?? '-'} | ${f(r.pctOver33, 2)} | ${r.over50 ?? '-'} | ${f(r.cpuP95)} | ${f(r.gpuAvg)} | ${ja(r.gehaald)} |`);
  if (rapport.waarschuwingen.length) { regels.push('', '## Waarschuwingen', ''); for (const w of rapport.waarschuwingen) regels.push(`- ${w}`); }
  regels.push('');
  return regels.join('\n');
}

export const _intern = { r1 };

/** Compacte tabel: een regel per route, per kwaliteit en throttle "p50/p99/max (% > 33,3 ms)". Voor docs en issues. */
export function compacteTabel(rapport) {
  const kolommen = [];
  for (const r of rapport.rijen) { const k = `${KWALITEIT_LABEL[r.kwaliteit] || r.kwaliteit} ${r.throttle}x`; if (!kolommen.includes(k)) kolommen.push(k); }
  kolommen.sort();
  const routes = [...new Set(rapport.rijen.map((r) => r.route))];
  const uit = [`| route | ${kolommen.join(' | ')} |`, `|---|${kolommen.map(() => '---').join('|')}|`];
  for (const route of routes) {
    const cellen = kolommen.map((k) => {
      const r = rapport.rijen.find((x) => x.route === route && `${KWALITEIT_LABEL[x.kwaliteit] || x.kwaliteit} ${x.throttle}x` === k);
      return r ? `${f(r.p50)} / ${f(r.p99)} / ${f(r.max, 0)} (${f(r.pctOver33, 1)}%)` : '-';
    });
    uit.push(`| ${route}${INFORMATIEF.includes(route) ? ' (inf.)' : ''} | ${cellen.join(' | ')} |`);
  }
  return uit.join('\n');
}
