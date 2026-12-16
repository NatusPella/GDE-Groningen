// Ijking van de CPU-throttle (ADR 0074): hoeveel trager wordt vaste JS-werk echt bij --cpu-throttle=<n>?
// Draait als --perf-script-lichaam (zonder spelroutes): drie patronen, alleen vaste rekenwerk, zodat de verhouding tussen de runs
// (throttle 1 als noemer) de echte vertraging geeft.
//   A: aaneengesloten rekenlus (200 ms)
//   B: frame-patroon: per rAF-callback vast 8 ms rekenwerk (zoals een spelframe), 150 frames: werktijd in de callback en het rAF-interval
//   C: korte brokken (1 ms rekenwerk, dan een macrotaak): 300 brokken
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const work = (ms) => { const t = performance.now(); let s = 0; while (performance.now() - t < ms) for (let i = 0; i < 2000; i++) s += Math.sqrt(i) * Math.sin(i); return s; };
// vast aantal iteraties (geen klok): de echte rekentijd meten
const fixed = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Math.sqrt(i) * Math.sin(i); return s; };
const N = 400000;
await sleep(2000);
fixed(N); fixed(N); // opwarmen
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const A = []; for (let i = 0; i < 20; i++) { const t = performance.now(); fixed(N * 5); A.push(performance.now() - t); await sleep(5); }
const B = { cb: [], iv: [] };
await new Promise((res) => { let last = 0, k = 0; const f = (ts) => { const t = performance.now(); fixed(N); B.cb.push(performance.now() - t); if (last) B.iv.push(ts - last); last = ts; if (++k >= 150) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
const C = []; for (let i = 0; i < 300; i++) { const t = performance.now(); fixed(N / 8); C.push(performance.now() - t); await new Promise((res) => setTimeout(res, 0)); }
void work;
return JSON.stringify({ routes: { ijk: { kind: 'ijk', aMedMs: +med(A).toFixed(2), bCbMedMs: +med(B.cb).toFixed(2), bIntervalMedMs: +med(B.iv).toFixed(2), bCbAvgMs: +(B.cb.reduce((a, b) => a + b, 0) / B.cb.length).toFixed(2), cMedMs: +med(C).toFixed(3), cAvgMs: +(C.reduce((a, b) => a + b, 0) / C.length).toFixed(3) } } });
