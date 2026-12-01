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
  const sp = H.homeSpawnPoint();
  const home = H.getHome();
  res.home = { spawn: sp, keys: home ? Object.keys(home).slice(0, 14) : null, flatAt: home && home.flat ? home.flat : null };
  B.log('feel', { wat: 'thuis-info', ...res.home });
  if (sp) {
    player.x = sp.x; player.y = sp.y; player.vx = player.vy = 0;
    await sleep(3500); B.shot('thuis-1-binnen');
    res.binnenFlat = { inFlat: H.inHomeFlat(), insideHome: H.isInsideHome(), cam: camM() };
    B.down('w'); await sleep(2500); B.up('w'); await sleep(600); B.shot('thuis-2-doorgelopen');
    B.down('d'); await sleep(1200); B.up('d'); B.down('w'); await sleep(1500); B.up('w'); await sleep(600); B.shot('thuis-3-hoek');
    res.rond = { x: r1(player.x), y: r1(player.y), inFlat: H.inHomeFlat(), cam: camM() };
    B.log('feel', { wat: 'thuis-flat', ...res.binnenFlat, rond: res.rond });
  }
  const g = H.getHomeGarageForRender();
  if (g) {
    const gx = g.cx ?? g.x, gy = g.cy ?? g.y;
    player.x = gx; player.y = gy; player.vx = player.vy = 0;
    await sleep(3500); B.shot('thuis-4-garage');
    B.log('feel', { wat: 'thuis-garage', x: r1(gx), y: r1(gy), cam: camM(), vehicles: (world.vehicles || []).filter((v) => Math.hypot(v.x - gx, v.y - gy) < 15).length });
  }
} catch (e) { B.log('feel', { wat: 'thuis-fout', msg: String(e && e.message || e).slice(0, 200) }); }
return JSON.stringify({ result: 'KLAAR', reason: 'thuisbezoek', res });
