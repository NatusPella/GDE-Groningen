// Pure keuring van de spelbot-borging (scripts/bot/borging.mjs, #1460): uit events.jsonl, result.json en run.log van één vaste
// run een ja/nee plus getallen. Geen Electron, geen bestanden. Test: scripts/bot_borging_test.mjs.
//
//   keurBorging({ events, result, runLog, grenzen }) -> { ok, redenen: [tekst], getallen: { missies, gameS, wallS, fpsP5, fpsP50,
//                                                         haperingen, nan, consoleFouten, vast, bijbaan }, missies: { id: uitkomst } }
import { scanLog } from '../lib/testrapport.mjs';

// De vaste grenzen. Ruim gekozen voor een gedeelde machine; de gezondheid (scripts/gezondheid.mjs) vergelijkt de getallen daarnaast
// met de vorige goede run, met een eigen marge per getal.
export const GRENZEN = Object.freeze({
  seed: 7,
  missies: ['M01', 'M02', 'M03'],
  tot: 'M04',            // de run stopt zodra deze stap begint
  bijbaan: 'verhuizing', // na de missies één bijbaanronde: starten, uitbetalen, opnieuw starten
  maxGameS: 2400,        // speltijd voor M01 t/m M03
  maxWallS: 2700,        // wandtijd van de hele run (Electron start, laden, spelen)
  minFpsP5: 12,          // 5e percentiel van de fps (95e percentiel van de frametijd), gemeten buiten laadschermen
  maxNan: 0,             // NaN-waarschuwingen in geometrie (computeBoundingSphere)
  maxConsoleFouten: 0,   // console.error in de renderer
});

/** Telt de frametijdhistogrammen ('fps-hist': h = [[ms, aantal], ...]) op en geeft p5/p50 in fps en het aantal haperingen (> 100 ms). */
export function fpsUitHistogram(events) {
  const tel = new Map();
  let n = 0, haper = 0;
  for (const e of events) {
    if (!e || e.type !== 'fps-hist' || !Array.isArray(e.h)) continue;
    for (const [ms, k] of e.h) { if (!(ms > 0) || !(k > 0)) continue; tel.set(ms, (tel.get(ms) || 0) + k); n += k; if (ms > 100) haper += k; }
  }
  if (!n) return { n: 0, fpsP5: null, fpsP50: null, haperingen: 0 };
  const ms = [...tel.keys()].sort((a, b) => a - b);
  const pct = (p) => { let acc = 0; for (const m of ms) { acc += tel.get(m); if (acc >= p * n) return m; } return ms[ms.length - 1]; };
  const r1 = (x) => Math.round(x * 10) / 10;
  return { n, fpsP5: r1(1000 / Math.max(1, pct(0.95))), fpsP50: r1(1000 / Math.max(1, pct(0.5))), haperingen: haper };
}

export function keurBorging({ events = [], result = {}, runLog = '', grenzen = GRENZEN } = {}) {
  const g = { ...GRENZEN, ...grenzen };
  const redenen = [];
  const missies = {};
  for (const e of events) if (e && e.type === 'step' && e.event === 'end' && g.missies.includes(e.id)) missies[e.id] = e.outcome;
  const gehaald = g.missies.filter((id) => missies[id] === 'klaar').length;
  for (const id of g.missies) if (missies[id] !== 'klaar') redenen.push(`${id} niet gehaald (${missies[id] || 'niet begonnen'})`);
  const begonnen = events.some((e) => e && e.type === 'step' && e.event === 'begin' && e.id === g.tot);
  if (!begonnen) redenen.push(`stap ${g.tot} niet bereikt (run stopte met ${result.result || '?'}${result.reason ? ': ' + result.reason : ''})`);
  const einde = events.filter((e) => e && e.type === 'einde').pop() || {};
  const gameS = Math.round(Number(einde.gameS ?? result.gameSeconds) || 0);
  const wallS = Math.round(Number(result.wallSeconds) || 0);
  if (gameS > g.maxGameS) redenen.push(`speltijd ${gameS} s > ${g.maxGameS} s`);
  if (wallS > g.maxWallS) redenen.push(`wandtijd ${wallS} s > ${g.maxWallS} s`);
  const fps = fpsUitHistogram(events);
  if (fps.n === 0) redenen.push('geen frametijden gemeten (fps-hist ontbreekt)');
  else if (fps.fpsP5 < g.minFpsP5) redenen.push(`fps p5 ${fps.fpsP5} < ${g.minFpsP5}`);
  const consoleRegels = events.filter((e) => e && e.type === 'console').map((e) => e.msg || '').join('\n');
  // de eigen regels van de bot ([bot-log] met een missie-'fail', [capture]) zijn geen rendererfouten (eerste echte run, 10-12)
  const eigen = (r) => r.includes('[bot-log]') || r.includes('[capture]');
  const vondsten = scanLog((String(runLog || '') + '\n' + consoleRegels).split('\n').filter((r) => !eigen(r)).join('\n'));
  const nan = vondsten.filter((v) => v.soort === 'nan').length;
  if (nan > g.maxNan) redenen.push(`${nan} NaN-waarschuwing(en) in geometrie`);
  const consoleFouten = events.filter((e) => e && e.type === 'console' && e.level === 'error').length;
  if (consoleFouten > g.maxConsoleFouten) redenen.push(`${consoleFouten} consolefout(en), eerste: ${(events.find((e) => e && e.type === 'console' && e.level === 'error') || {}).msg?.slice(0, 120)}`);
  for (const v of vondsten.filter((x) => x.soort !== 'nan')) redenen.push(`${v.soort}: ${v.regel.slice(0, 120)}`);
  const vast = events.filter((e) => e && (e.type === 'stuck' || e.type === 'timeout' || e.type === 'opgegeven')).length;
  let bijbaan = null;
  if (g.bijbaan) {
    const b = events.filter((e) => e && e.type === 'bijbaan-ronde' && e.id === g.bijbaan).pop();
    bijbaan = Boolean(b && b.gestart && b.geldWinst > 0 && b.herstart && !b.fout);
    if (!bijbaan) redenen.push(`bijbaan ${g.bijbaan}: ${b ? (b.fout || `gestart ${!!b.gestart}, geld +${b.geldWinst ?? '?'}, herstart ${!!b.herstart}`) : 'niet gespeeld'}`);
  }
  return {
    ok: redenen.length === 0, redenen, missies,
    getallen: { missies: gehaald, gameS, wallS, fpsP5: fps.fpsP5, fpsP50: fps.fpsP50, haperingen: fps.haperingen, nan, consoleFouten, vast, bijbaan: bijbaan == null ? null : bijbaan ? 1 : 0 },
  };
}

/** Eén regel voor de console: ja/nee en de getallen. */
export function regel(k) {
  const x = k.getallen;
  return `spelbot-borging: ${k.ok ? 'JA' : 'NEE'}; missies ${x.missies}, speltijd ${x.gameS} s, wandtijd ${x.wallS} s, fps p5 ${x.fpsP5 ?? '?'} (p50 ${x.fpsP50 ?? '?'}), haperingen ${x.haperingen}, NaN ${x.nan}, consolefouten ${x.consoleFouten}, vast ${x.vast}${x.bijbaan == null ? '' : `, bijbaan ${x.bijbaan ? 'ok' : 'NEE'}`}`;
}
