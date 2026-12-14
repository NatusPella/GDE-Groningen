// Pagina-script voor `node scripts/bot/run.mjs --page=scripts/bot/woonboot_echt.page.js --out=<map> --slot` (golf15, #1700):
// varen langs en tegen afgemeerde woonboten in het echte spel. Zet een racesloep op open water een eind voor een woonboot bij de
// Spilsluizen, mikt op een punt achter de woonboot (zijwaarts verschoven, zoals een speler om hem heen zou sturen) en stuurt met w, a en d.
// Meet per proef of de boot het doelpunt haalt, hoe lang het duurt, en de laagste snelheid onderweg. Geen cheats.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
world.devInvuln = true;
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
const { Vehicle } = await imp('vehicle');
const { isInWater } = await imp('util');
const MIDDEN = [-874, 566];
if (player.inVehicle) player.exitVehicle(world.map, world);
player.x = MIDDEN[0]; player.y = MIDDEN[1]; player.vx = player.vy = 0;
await sleep(4000); await settle();
for (let i = 0; i < 60; i++) { await sleep(500); if (world.map.buildingsNear(MIDDEN[0], MIDDEN[1], 300).some((b) => b.type === 'houseboat')) break; }
const boten = world.map.buildingsNear(MIDDEN[0], MIDDEN[1], 300).filter((b) => b.type === 'houseboat' && b.pts && b.pts.length > 2);
B.log('woonboot_echt', { stap: 'begin', woonboten: boten.length });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const resultaten = [];
let bt = null;
const vrij = (x, y) => isInWater(world.map, x, y) && !boten.some((b) => b.pts.length && (() => { let ins = false; const p = b.pts; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if (((p[i][1] > y) !== (p[j][1] > y)) && (x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) ins = !ins; } return ins; })());
let proef = 0;
for (const b of boten) {
  if (proef >= 8) break;
  const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cy = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
  let th = 0, md = 0; for (const p of b.pts) for (const q of b.pts) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > md) { md = d; th = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
  let gedaan = false;
  for (const k of [0, 1, 2, 3]) {
    const hoek = th + 0.5 + k * Math.PI / 2, dx = Math.cos(hoek), dy = Math.sin(hoek), nx = -dy, ny = dx;
    for (const zij of [9, -9]) {
      const A = [cx + dx * 26, cy + dy * 26], T = [cx - dx * 26 + nx * zij, cy - dy * 26 + ny * zij];
      if (!vrij(A[0], A[1]) || !vrij(T[0], T[1]) || !vrij(cx + dx * 14, cy + dy * 14)) continue;
      if (bt) { world.vehicles = world.vehicles.filter((v) => v !== bt); if (player.inVehicle) player.exitVehicle(world.map, world); }
      const a0 = Math.atan2(T[1] - A[1], T[0] - A[0]);
      bt = new Vehicle(A[0], A[1], a0, { name: 'boat', kind: 'sloep', len: 4.4, wid: 1.7, maxSpeed: 10.8, accel: 3.4, brake: 3.6, turnRate: 1.8, color: '#e8e6e0', cabin: '#1c1c1c' });
      bt.isBoat = true; bt.perfTemp = true; world.vehicles.push(bt);
      player.x = A[0]; player.y = A[1]; player.enterVehicle(bt, world);
      await sleep(800);
      let tmin = 99, t = 0, haald = null, dMin = 1e9, vast = 0, prev = [bt.x, bt.y], vastMax = 0;
      for (let n = 0; n < 400; n++) {
        const err = wrap(Math.atan2(T[1] - bt.y, T[0] - bt.x) - bt.angle);
        B[-err > 0.06 ? 'down' : 'up']('a'); B[-err < -0.06 ? 'down' : 'up']('d');
        B[Math.abs(bt.speed || 0) < 7 ? 'down' : 'up']('w');
        await sleep(100); t += 0.1;
        const d = Math.hypot(T[0] - bt.x, T[1] - bt.y); dMin = Math.min(dMin, d);
        const sp = Math.abs(bt.speed || 0); if (n > 20) tmin = Math.min(tmin, sp);
        if (Math.hypot(bt.x - prev[0], bt.y - prev[1]) < 0.3) { vast += 0.1; vastMax = Math.max(vastMax, vast); } else vast = 0; prev = [bt.x, bt.y];
        if (d < 5) { haald = t; break; }
      }
      for (const k2 of ['a', 'd', 'w']) B.up(k2);
      const r = { boot: Math.round(cx) + ',' + Math.round(cy), lengte: Math.round(md), zij, hoek: Math.round(k * 90 + 29), haald, dMin: Math.round(dMin * 10) / 10, minSnelheid: Math.round(tmin * 10) / 10, langstVast: Math.round(vastMax * 10) / 10 };
      resultaten.push(r); B.log('woonboot_echt', r); proef++; gedaan = true;
      if (proef === 1) B.shot('woonboot-proef1');
      break;
    }
    if (gedaan) break;
  }
}
for (const k of ['a', 'd', 'w']) B.up(k);
B.shot('woonboot-einde');
return JSON.stringify({ result: 'KLAAR', woonboten: boten.length, proeven: resultaten.length, gehaald: resultaten.filter((r) => r.haald != null).length, resultaten });
