// Pure keuring van de spelbot-borging (scripts/bot/borging.mjs, #1460): uit events.jsonl, result.json en run.log van één vaste
// run een ja/nee plus getallen. Geen Electron, geen bestanden. Test: scripts/bot_borging_test.mjs.
//
//   keurBorging({ events, result, runLog, grenzen, exclusief }) -> { ok, redenen: [tekst], meldingen: [tekst], getallen: { missies, gameS, wallS,
//                                                         fpsP5, fpsP50, haperingen, nan, consoleFouten, vast, bijbaan, vrijRijdenM }, missies: { id: uitkomst } }
// exclusief: false (er draaide een tweede Electron, scripts/bot/borging.mjs telt de slots) maakt de fps 'niet gemeten': geen getal, geen NEE.
import { scanLog } from '../lib/testrapport.mjs';

// De vaste grenzen. Ruim gekozen voor een gedeelde machine; de gezondheid (scripts/gezondheid.mjs) vergelijkt de getallen daarnaast
// met de vorige goede run, met een eigen marge per getal.
// Kort en vast (borging2, 10-12): de eerste set (M01 t/m M03, tot M04) haalde M02 nooit binnen 2700 s, omdat er in het nieuwe verhaal
// (storyarc_nieuw.js STEPS) negen stappen tussen M01 en M02 liggen (h1x-bakkie, h1x-bakkierit, N1, h1x-kopieer, N3, h1x-verken, W1, N2,
// h2-scooters, ...); N1 alleen al kost 125 s speltijd en N3 is een rit van 5 km. Een run van een uur zegt niets meer dan deze: de opening tot en met M01, één bijbaanronde en twee minuten vrij rijden.
export const GRENZEN = Object.freeze({
  seed: 7,
  missies: ['M01'],
  tot: 'N1',             // de run stopt zodra deze stap begint: de eerste stap die na M01 echt speelt (h1x-bakkie en h1x-bakkierit sloeg het verhaal over, run 10-12)
  bijbaan: 'verhuizing', // na de missies één bijbaanronde: starten, uitbetalen, opnieuw starten
  vrijRijdenS: 120,      // daarna twee minuten speltijd vrij rijden door de stad (streamen, verkeer, frametijd)
  minVrijRijdenM: 400,   // ... waarin de auto minstens zoveel meter aflegt (gemiddeld 3,3 m/s: een vastgereden auto haalt dat niet)
  maxGameS: 1200,        // speltijd van het nieuwe spel tot en met M01 (gemeten 10-12: 560 s, M01 in één poging; een mislukte poging kost ~300 s)
  maxWallS: 1800,        // wandtijd van het verhaaldeel (Electron start, laden, spelen); de bijbaan en het rijden komen erbij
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

export function keurBorging({ events = [], result = {}, runLog = '', grenzen = GRENZEN, exclusief = true } = {}) {
  const g = { ...GRENZEN, ...grenzen };
  const redenen = [], meldingen = [];
  const missies = {};
  for (const e of events) if (e && e.type === 'step' && e.event === 'end' && g.missies.includes(e.id)) missies[e.id] = e.outcome;
  // --until stopt de run zodra de volgende stap aan de beurt is: de missie waarin hij dan nog stond is af (het verhaal ging door), maar
  // de meter schrijft haar als 'laatste'. Dat telt als klaar, tenzij de missie mislukte of de regie haar doorzette (cheat) (run 10-12).
  const eind = events.filter((e) => e && e.type === 'einde').pop();
  if (eind && eind.result === 'KLAAR' && eind.reason === 'tot stap ' + g.tot && missies[eind.step] === 'laatste') {
    const id = eind.step;
    const geholpen = events.some((e) => e && ((e.type === 'cheat' && String(e.step || '').split(':')[0] === id) || (e.type === 'mission' && e.event === 'fail' && e.id === id)));
    if (!geholpen) missies[id] = 'klaar';
  }
  const gehaald = g.missies.filter((id) => missies[id] === 'klaar').length;
  for (const id of g.missies) if (missies[id] !== 'klaar') redenen.push(`${id} niet gehaald (${missies[id] || 'niet begonnen'})`);
  // run.mjs --until stopt zodra de stap aan de beurt is, vóór zijn begin-event: dan zegt het einde-event "tot stap <tot>" (run 10-12)
  const totEinde = (e) => e && e.type === 'einde' && e.result === 'KLAAR' && e.reason === 'tot stap ' + g.tot;
  const begonnen = events.some((e) => (e && e.type === 'step' && e.event === 'begin' && e.id === g.tot) || totEinde(e))
    || (result.result === 'KLAAR' && result.reason === 'tot stap ' + g.tot);
  if (!begonnen) redenen.push(`stap ${g.tot} niet bereikt (run stopte met ${result.result || '?'}${result.reason ? ': ' + result.reason : ''})`);
  const einde = events.filter((e) => e && e.type === 'einde').pop() || {};
  const gameS = Math.round(Number(einde.gameS ?? result.gameSeconds) || 0);
  const wallS = Math.round(Number(result.wallSeconds) || 0);
  if (gameS > g.maxGameS) redenen.push(`speltijd ${gameS} s > ${g.maxGameS} s`);
  if (wallS > g.maxWallS) redenen.push(`wandtijd ${wallS} s > ${g.maxWallS} s`);
  let fps = fpsUitHistogram(events);
  if (fps.n === 0) redenen.push('geen frametijden gemeten (fps-hist ontbreekt)');
  else if (exclusief === false) { meldingen.push(`fps niet gemeten: er draaide een tweede Electron (p5 ${fps.fpsP5}, p50 ${fps.fpsP50} telt niet)`); fps = { ...fps, fpsP5: null, fpsP50: null }; }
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
  // één id of een lijst: elke bijbaan moet zijn ronde halen
  for (const id of [].concat(g.bijbaan || [])) {
    const b = events.filter((e) => e && e.type === 'bijbaan-ronde' && e.id === id).pop();
    const goed = Boolean(b && b.gestart && b.geldWinst > 0 && b.herstart && !b.fout);
    bijbaan = bijbaan == null ? goed : bijbaan && goed;
    if (!goed) redenen.push(`bijbaan ${id}: ${b ? (b.fout || `gestart ${!!b.gestart}, geld +${b.geldWinst ?? '?'}, herstart ${!!b.herstart}`) : 'niet gespeeld'}`);
  }
  let vrijRijdenM = null;
  if (g.vrijRijdenS) {
    const v = events.filter((e) => e && e.type === 'vrij-rijden').pop();
    vrijRijdenM = v && Number.isFinite(v.afstand) ? Math.round(v.afstand) : null;
    if (!v) redenen.push('vrij rijden: niet gereden');
    else if (v.fout) redenen.push(`vrij rijden: ${v.fout}`);
    else if (!(v.afstand >= g.minVrijRijdenM)) redenen.push(`vrij rijden: ${Math.round(v.afstand || 0)} m in ${Math.round(v.s || 0)} s < ${g.minVrijRijdenM} m`);
    else if (!(v.s >= g.vrijRijdenS * 0.9)) redenen.push(`vrij rijden: maar ${Math.round(v.s || 0)} s van ${g.vrijRijdenS} s`);
  }
  return {
    ok: redenen.length === 0, redenen, meldingen, missies, exclusief: exclusief !== false,
    getallen: { missies: gehaald, gameS, wallS, fpsP5: fps.fpsP5, fpsP50: fps.fpsP50, haperingen: fps.haperingen, nan, consoleFouten, vast, bijbaan: bijbaan == null ? null : bijbaan ? 1 : 0, vrijRijdenM },
  };
}

/** Eén regel voor de console: ja/nee en de getallen. */
export function regel(k) {
  const x = k.getallen;
  const fps = k.exclusief === false ? 'fps niet gemeten (tweede Electron)' : `fps p5 ${x.fpsP5 ?? '?'} (p50 ${x.fpsP50 ?? '?'})`;
  return `spelbot-borging: ${k.ok ? 'JA' : 'NEE'}; missies ${x.missies}, speltijd ${x.gameS} s, wandtijd ${x.wallS} s, ${fps}, haperingen ${x.haperingen}, NaN ${x.nan}, consolefouten ${x.consoleFouten}, vast ${x.vast}${x.bijbaan == null ? '' : `, bijbaan ${x.bijbaan ? 'ok' : 'NEE'}`}${x.vrijRijdenM == null ? '' : `, vrij rijden ${x.vrijRijdenM} m`}`;
}
