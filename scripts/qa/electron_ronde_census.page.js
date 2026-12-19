// Perf-script voor scripts/qa/electron_ronde.mjs: telt de scène per soort (window.__scene3d.census()) na een korte opwarm, op het startpunt
// van een nieuw spel. Geeft een JSON-tekst terug; zonder census() (oudere stage) meldt hij censusBeschikbaar:false.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 60 && !document.body.classList.contains('game-started'); i++) await sleep(500);
await sleep(8000); // de wereld rond de speler laadt en de stille groepen worden vastgehouden
const sc = window.__scene3d;
const heeft = !!(sc && typeof sc.census === 'function');
let census = null, hold = null;
try { if (heeft) census = sc.census(); } catch (e) { census = { fout: String(e && e.message || e) }; }
try { if (sc && typeof sc.holdStats === 'function') hold = sc.holdStats(); } catch { /* geen holdStats */ }
console.log('[capture] census');
await sleep(1500);
return JSON.stringify({ censusBeschikbaar: heeft, census, hold });
