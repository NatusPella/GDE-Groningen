// Page half van scripts/qa/tester_bugs.mjs --check=shaders (#1428): hoeveel shaderprogramma's ontstaan er NA het laadscherm
// (programWatch.markStart() bij 'wereld klaar'), en welke? Deterministisch: telt programma's, meet geen tijd.
// Start een nieuw spel, wacht tot game-started en leest na __tb.maxS seconden de teller en de late lijst.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world); i++) await sleep(500);
for (let i = 0; i < 240 && !document.body.classList.contains('game-started'); i++) await sleep(500);
window.__programWatch.markStart(); // als de start dat nog niet deed (testrun zonder voorwarmen)
const r = window.__scene3d.renderer;
const t0 = performance.now();
const at0 = r.info.programs.length;
const snaps = [];
const waitS = Math.max(20, (window.__tb.maxS || 90) - 30);
for (const s of [5, 15, 30, 60, waitS]) {
  const w = t0 + s * 1000 - performance.now();
  if (w > 0) await sleep(w);
  snaps.push({ s: Math.round((performance.now() - t0) / 1000), programs: r.info.programs.length, watch: window.__programWatch.stats() });
}
return JSON.stringify({ results: { shaders: { search: location.search, marks: window.__loadMarks || null, programsAtGameStarted: at0, snaps, late: window.__programWatch.late(), first: window.__programWatch.first ? window.__programWatch.first() : [] } } });
