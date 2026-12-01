// Page half (run.mjs --page=...): de flat (thuis) en de garage van Tammo en Tessa in beeld: binnenkomen, rondkijken, naar buiten. 1-12.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
const r1 = (v) => Math.round(v * 10) / 10;
const H = await imp('home'), S3 = await imp('scene3d');
for (let i = 0; i < 120; i++) { const s = B.status(); if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(1300); B.up(' '); } else if (i > 6 && !s.blocking.loading && !s.blocking.talk) break; await sleep(250); }
B.releaseAll(); world.devInvuln = true;
const res = {};
const camM = () => { const c = S3.getCamera(); return c ? r1(Math.hypot(c.position.x - player.x, c.position.z - player.y)) : null; };
try {
  const home = H.getHome();
  const use = home.lobby.use;
  // de flat: naar de lobbydeur, E
  player.x = use[0]; player.y = use[1]; player.vx = player.vy = 0;
  await sleep(2500); B.shot('thuis-0-lobbydeur');
  await B.press('e', 120);
  for (let i = 0; i < 80 && !H.inHomeFlat(); i++) await sleep(100);
  await sleep(3000); B.shot('thuis-1-binnen');
  const t1 = { inFlat: H.inHomeFlat(), cam: camM(), x: r1(player.x), y: r1(player.y) };
  B.down('w'); await sleep(2500); B.up('w'); await sleep(600); B.shot('thuis-2-doorgelopen');
  B.down('d'); await sleep(1200); B.up('d'); B.down('w'); await sleep(1500); B.up('w'); await sleep(600); B.shot('thuis-3-hoek');
  const t2 = { inFlat: H.inHomeFlat(), cam: camM(), x: r1(player.x), y: r1(player.y), mensen: (world.pedestrians || []).filter((p) => Math.hypot(p.x - player.x, p.y - player.y) < 12).length };
  B.log('feel', { wat: 'thuis-flat', binnen: t1, rond: t2 });
  // weer naar buiten: E bij de uitgang (de lobbyring binnen), anders loopt het via de deur
  for (let i = 0; i < 6 && H.inHomeFlat(); i++) { await B.press('e', 120); await sleep(1200); }
  await sleep(2500); B.shot('thuis-4-weer-buiten');
  B.log('feel', { wat: 'thuis-uit', gelukt: !H.inHomeFlat(), x: r1(player.x), y: r1(player.y) });
  // de garage
  const g = home.garage && home.garage.door ? home.garage.door : null;
  if (g) {
    player.x = g.cx; player.y = g.cy; player.vx = player.vy = 0;
    await sleep(3500); B.shot('thuis-5-garage-deur');
    B.log('feel', { wat: 'thuis-garage', x: r1(g.cx), y: r1(g.cy), cam: camM(), voertuigen: (world.vehicles || []).filter((v) => Math.hypot(v.x - g.cx, v.y - g.cy) < 15).length });
  }
} catch (e) { B.log('feel', { wat: 'thuis-fout', msg: String(e && e.message || e).slice(0, 200) }); }
return JSON.stringify({ result: 'KLAAR', reason: 'thuisbezoek', res });
