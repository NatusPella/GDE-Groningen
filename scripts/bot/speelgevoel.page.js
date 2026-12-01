// Page half of the feel probe (run.mjs --page=scripts/bot/speelgevoel.page.js; desktop --perf-script body).
// Plays the first-hours basics in the real game and measures them: walking, running, jumping, the camera behind the player,
// getting into the first car, driving it (acceleration, braking, a crash into a wall) and getting out again. Every phase logs a
// 'feel' event with numbers and takes screenshots, so a human (or AI) can look at the same moments. window.__botCfg = { shots }.
const CFG = window.__botCfg || {};
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
const S3 = await imp('scene3d');
world.devInvuln = true;
const out = {};
const feel = (wat, data) => { out[wat] = data; B.log('feel', { wat, ...data }); };
const shot = (n) => B.shot('feel-' + n);
const nowMs = () => B.time() * 1000; // speltijd: op een belaste machine loopt het spel trager dan de klok (1-12: 0,6x), wandkloktijd gaf 6,5 s voor 0-50
const r2 = (v) => Math.round(v * 100) / 100;

async function settle() {
  for (let i = 0; i < 120; i++) {
    const s = B.status();
    if (s.blocking.pauseMenu) await B.press('escape');
    else if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(1300); B.up(' '); }
    else if (!s.blocking.talk && !s.blocking.respawn && !s.blocking.loading) { if (i > 5) return true; }
    await sleep(250);
  }
  return false;
}
const camPos = () => { const c = S3.getCamera(); return c ? { x: c.position.x, y: c.position.y, z: c.position.z } : null; };
// distance camera to the player's head (camera x, z are world x and y)
const camDist = () => { const c = camPos(); if (!c) return null; return Math.hypot(c.x - player.x, c.z - player.y, c.y - ((player.gz || 0) + 1.6)); };
async function sample(ms, every = 100) {
  const rows = []; const t0 = nowMs();
  while (nowMs() - t0 < ms) {
    const sp = player.inVehicle ? Math.abs(player.inVehicle.speed || 0) : Math.hypot(player.vx || 0, player.vy || 0);
    rows.push({ t: r2((nowMs() - t0) / 1000), x: r2(player.x), y: r2(player.y), z: r2(player.z || 0), sp: r2(sp), cam: r2(camDist() || 0) });
    await sleep(every);
  }
  return rows;
}
const max = (rows, k) => Math.max(...rows.map((r) => r[k]));
const min = (rows, k) => Math.min(...rows.map((r) => r[k]));

await settle();
B.releaseAll();
const start = { x: player.x, y: player.y };
feel('start', { x: r2(start.x), y: r2(start.y), camDist: r2(camDist() || 0), inVehicle: !!player.inVehicle });
shot('00-start');

// 1. on foot: walk, run, jump (W goes where the camera looks)
try {
  B.down('w');
  const walk = await sample(2500);
  shot('01-lopen');
  B.down('shift');
  const run = await sample(2500);
  shot('02-rennen');
  B.press(' ', 120);
  const jump = await sample(1400, 50);
  shot('03-sprong');
  B.up('shift'); B.up('w');
  const stop = await sample(900, 50);
  feel('lopen', {
    walkMax: max(walk, 'sp'), runMax: max(run, 'sp'), jumpMaxZ: max(jump, 'z'), jumpT: jump.findIndex((r, i) => i > 2 && r.z <= 0.01) * 0.05,
    stopT: stop.findIndex((r) => r.sp < 0.2) * 0.05, camMin: min([...walk, ...run, ...jump], 'cam'), camMax: max([...walk, ...run, ...jump], 'cam'),
    moved: r2(Math.hypot(player.x - start.x, player.y - start.y)),
  });
} catch (e) { feel('lopen-fout', { msg: String(e && e.message || e).slice(0, 200) }); }
B.releaseAll();

// 2. the first car
try {
  const car = (world.vehicles || []).find((v) => v.isHeroCar && !v.wrecked);
  if (!car) feel('auto', { gevonden: false });
  else {
    const t0 = nowMs();
    player.x = car.x + Math.cos(car.angle + Math.PI / 2) * 2.2; player.y = car.y + Math.sin(car.angle + Math.PI / 2) * 2.2;
    player.vx = player.vy = 0;
    await sleep(900);
    shot('10-naast-auto');
    await B.press('e', 120);
    for (let i = 0; i < 60 && !player.inVehicle; i++) await sleep(50);
    const tin = player.inVehicle ? (nowMs() - t0) / 1000 - 0.9 : null;
    await sleep(900);
    shot('11-ingestapt');
    feel('instappen', { gelukt: !!player.inVehicle, hero: player.inVehicle === car, seconden: tin == null ? null : r2(tin) });
    if (player.inVehicle) {
      const v = player.inVehicle;
      B.down('w');
      const acc = await sample(7000, 200);
      shot('12-optrekken');
      const t50 = acc.find((r) => r.sp * 3.6 >= 50), t100 = acc.find((r) => r.sp * 3.6 >= 100);
      B.up('w');
      B.down('w'); B.down('d');
      const turn = await sample(1500, 100);
      shot('13-bocht');
      B.up('d'); B.up('w');
      B.down('w'); await sleep(2500);
      const v0 = Math.abs(v.speed || 0);
      B.up('w'); B.down('s');
      const brake = await sample(3500, 100);
      B.up('s');
      const stopped = brake.find((r) => r.sp < 0.3);
      shot('14-remmen');
      feel('rijden', {
        topKmh: r2(max(acc, 'sp') * 3.6), t50: t50 ? t50.t : null, t100: t100 ? t100.t : null,
        v0Kmh: r2(v0 * 3.6), remTijd: stopped ? stopped.t : null,
        camMin: min([...acc, ...turn, ...brake], 'cam'), camMax: max([...acc, ...turn, ...brake], 'cam'),
      });
      const hp0 = v.health;
      B.down('w');
      const crash = await sample(6000, 100);
      B.up('w');
      shot('15-botsing');
      feel('botsing', { gezondheidVoor: hp0, gezondheidNa: v.health, afstand: r2(Math.hypot(player.x - crash[0].x, player.y - crash[0].y)), eindSp: crash[crash.length - 1].sp, camMin: min(crash, 'cam') });
      const tOut = nowMs();
      for (let i = 0; i < 30 && player.inVehicle; i++) { await B.press('e', 100); await sleep(200); }
      await sleep(600);
      shot('16-uitgestapt');
      feel('uitstappen', { gelukt: !player.inVehicle, seconden: r2((nowMs() - tOut) / 1000) });
    }
  }
} catch (e) { feel('auto-fout', { msg: String(e && e.message || e).slice(0, 200) }); }
B.releaseAll();
return JSON.stringify({ result: 'KLAAR', reason: 'speelgevoel', out });
