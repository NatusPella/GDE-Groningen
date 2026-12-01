// Pagina-script voor `node scripts/bot/run.mjs --page=scripts/bot/brugrace.page.js --out=<map> --slot` (4-12, ux-b): M17 "Open, dicht" echt varen.
// Springt naar de missie, stapt in de sloep en vaart de vaarroute van het spel (planBoatRoute) tegen een vaste snelheid (hooguit 9 m/s, de sloep kan 11),
// met alleen w, a, d en de toeter (h) bij een gesloten brug. Meet per etappe de tijd en of de brug op tijd opende; geeft 'brugrace'-gebeurtenissen.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
world.devInvuln = true;
const M = await imp('missions');
const RT = await imp('routing');
async function settle() {
  for (let i = 0; i < 400; i++) {
    const s = B.status();
    if (s.blocking.pauseMenu) await B.press('escape');
    else if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(2300); B.up(' '); await sleep(500); }
    else if (!s.blocking.talk && !s.blocking.respawn && !s.blocking.loading && !s.blocking.paused) { if (i > 5) return true; }
    await sleep(250);
  }
  return false;
}
await settle();
const idx = M.missionIndexById('bruggen');
M.trackMission(world, idx);
const def = M.getMissionDefs()[idx];
const teleport = (x, y) => { if (player.inVehicle) player.exitVehicle(world.map, world); player.x = x; player.y = y; player.vx = player.vy = 0; };
for (let i = 0; i < 8; i++) { teleport(def.start.x, def.start.y); await sleep(1000); }
await settle();
B.log('brugrace', { stap: 'begin', fase: M.missionDebug.state().phase, start: [Math.round(def.start.x), Math.round(def.start.y)] });
let boot = null;
for (let i = 0; i < 60 && !boot; i++) { boot = world.vehicles.find((v) => v.isBoat && v.missionCar); await sleep(500); }
if (!boot) return JSON.stringify({ result: 'FOUT', reason: 'geen missieboot' });
player.x = boot.x; player.y = boot.y; player.enterVehicle(boot, world);
await sleep(1500);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const goals = def.stages.filter((s) => s.kind === 'goto').map((s) => s.label);
let sgn = -1, t0 = null, lastPhase = '', stap = -1, route = null, ri = 0, tStap = 0;
const V = window.__brugV || 9;
for (let n = 0; n < 9000; n++) {
  const st = M.missionDebug.state();
  const v = player.inVehicle;
  if (st.stage !== stap) { stap = st.stage; tStap = n; route = null; B.log('brugrace', { n, etappe: stap, fase: st.phase, melding: ((B.status().hud && B.status().hud.messages) || []).slice(-1).join('|').slice(0, 120) }); }
  if (st.phase === 'cooldown' || (st.phase === 'idle' && n > 200)) break;
  if (v && v.isBoat) {
    const tg = M.activeStage && M.activeStage();
    const t = st.stageInfo && st.stageInfo.target;
    if (n % 100 === 0) B.log('brugrace', { diag: true, n, doel: t || null, stageInfo: st.stageInfo || null, boot: !!(v && v.isBoat), route: route ? route.length : null });
    if (t && (!route || n % 60 === 0)) { const ar = RT.getActiveRoute && RT.getActiveRoute(); if (ar && ar.pts && ar.pts.length > 1) { route = ar.pts; ri = 0; } else if (!route) route = [[v.x, v.y], [t.x, t.y]]; }
    if (route) {
      let bd = 1e9; for (let i = Math.max(0, ri - 2); i < Math.min(route.length, ri + 30); i++) { const d = Math.hypot(route[i][0] - v.x, route[i][1] - v.y); if (d < bd) { bd = d; ri = i; } }
      let kk = ri; while (kk < route.length - 1 && Math.hypot(route[kk][0] - v.x, route[kk][1] - v.y) < 16) kk++; // vooruitkijken op afstand, niet op aantal punten
      const p = route[kk];
      const err = wrap(Math.atan2(p[1] - v.y, p[0] - v.x) - v.angle);
      B[sgn * err > 0.06 ? 'down' : 'up']('a'); B[sgn * err < -0.06 ? 'down' : 'up']('d');
      const spd = Math.abs(v.speed || 0);
      B[spd < (Math.abs(err) > 0.35 ? 3.5 : V) ? 'down' : 'up']('w');

      if (n % 25 === 0) B.log('brugrace', { n, etappe: stap, v: Math.round(spd * 10) / 10, fout: Math.round(err * 100) / 100, x: Math.round(v.x), y: Math.round(v.y), rest: t ? Math.round(Math.hypot(t.x - v.x, t.y - v.y)) : null, s: Math.round((n - tStap) / 10) });
      if (n % 50 === 0) { await B.press('h'); }
    }
  } else { B.up('a'); B.up('d'); B.up('w'); }
  await sleep(100);
}
for (const k of ['a', 'd', 'w']) B.up(k);
B.shot('brugrace-einde');
return JSON.stringify({ result: 'KLAAR', fase: M.missionDebug.state().phase, msgs: (B.status().hud && B.status().hud.messages) || [] });
