// Page half (run.mjs --page=...): laat de speler gepakt worden (twee sterren, stilstaan) en kijkt wat er na de afvoer rond de aankomstplek staat:
// beeld elke 5 s speltijd, met de plek en het aantal gebouwen en wegen dat nog in de wachtrij staat. 1-12 (leeg bestrate vlakte na een arrestatie).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
for (let i = 0; i < 120; i++) { const s = B.status(); if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(1300); B.up(' '); } else if (i > 6 && !s.blocking.loading && !s.blocking.talk) break; await sleep(250); }
const CR = await imp('crime');
world.devInvuln = false;
CR.reportCrime(world, 'copBump', { seen: true }); CR.reportCrime(world, 'copBump', { seen: true });
const t0 = B.time(); let busted = null; const rows = [];
for (let i = 0; i < 400; i++) {
  await sleep(250);
  const st = B.status();
  if (busted == null && !world.wanted) { busted = Math.round((B.time() - t0) * 10) / 10; }
  if (busted != null && i % 20 === 0) { rows.push({ t: Math.round((B.time() - t0) * 10) / 10, x: Math.round(player.x), y: Math.round(player.y), cine: !!st.blocking.cinematic, loading: !!st.blocking.loading, pending: st.pending || null }); B.shot('respawn-' + rows.length); }
  if (busted != null && rows.length >= 8) break;
}
return JSON.stringify({ result: 'KLAAR', reason: 'respawn', busted, rows });
