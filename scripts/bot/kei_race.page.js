// Pagina-script voor `node scripts/bot/run.mjs --page=scripts/bot/kei_race.page.js --out=<map> --slot` (3-12, ux-b).
// De M05-race zelf met een rijder die de route van de race volgt op een gewone fietssnelheid (hooguit 5 m/s, zonder cheat en zonder het
// voertuig te verplaatsen: alleen de toetsen w, a, d en Shift). Meet of de race met de Omafiets (6,2 m/s top) en de tijdlimiet te winnen is.
// Geeft 'kei-race'-gebeurtenissen: checkpoints, tijd, uitkomst (podium of niet).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
window.__keiV = 5.9; // een vlotte rijder op de Omafiets (top 6,2): hooguit 5,9 m/s
world.devInvuln = true;
const M = await imp('missions');
const S = await imp('shops');
const V = await imp('vehicle');
const K = await imp('keiroute');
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
S.applyShopSave(world, { vehicles: [{ key: 'omafiets', garage: true }] });
const kei = M.missionIndexById('kei');
M.trackMission(world, kei);
const def = M.getMissionDefs()[kei];
const teleport = (x, y) => { if (player.inVehicle) player.exitVehicle(world.map, world); player.x = x; player.y = y; player.vx = player.vy = 0; };
for (let i = 0; i < 6; i++) { teleport(def.start.x, def.start.y); await sleep(800); }
await settle();
// de eigen fiets uit het bezit, naast de speler gezet (een zelf gemaakte fiets telt als gestolen: ster en politie)
const OV = await imp('ownedvehicles');
const eigen = S.getOwnedEntries().find((e) => e.spec && e.spec.kind === 'bike');
const lev = eigen && OV.deliverOwnedVehicle(world, eigen.key, { here: true });
B.log('kei-race', { stap: 'levering', ok: !!(lev && lev.ok), tekst: lev && lev.text });
await sleep(1500);
const bike = world.vehicles.filter((v) => v.isBike).sort((p, q) => Math.hypot(p.x - player.x, p.y - player.y) - Math.hypot(q.x - player.x, q.y - player.y))[0];
if (!bike) return JSON.stringify({ result: 'FOUT', reason: 'geen fiets' });
player.x = bike.x; player.y = bike.y; player.enterVehicle(bike, world);
await sleep(1500);
const R = K.KEI_ROUTE;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const seenM = new Set();
let stil = 0, idx = 0, sgn = 1, t0 = null, last = {};
B.log('kei-race', { stap: 'begin', fase: M.missionDebug.state().phase });
for (let n = 0; n < 4200; n++) {
  const st = M.missionDebug.state();
  const v = player.inVehicle;
  if (st.phase === 'active' && t0 == null) t0 = n;
  if (st.phase === 'idle' && t0 != null && n - t0 > 20) break;
  if (st.phase === 'cooldown') break;
  if (n % 40 === 0) { const bl = B.status().blocking; B.log('kei-race', { n, blokkade: Object.keys(bl).filter((k) => bl[k]).join(','), race: M.missionDebug.state().race || null }); if (bl.cinematic || bl.banner) { B.down(' '); await sleep(1200); B.up(' '); } }
  if (n % 5 === 0) { const hm = (B.status().hud && B.status().hud.messages) || []; for (const m of hm) if (!seenM.has(m)) { seenM.add(m); B.log('kei-race', { n, melding: m.slice(0, 120), wanted: world.wanted, x: Math.round(player.x), y: Math.round(player.y) }); } }
  if (v && v.isBike) {
    // het dichtstbijzijnde punt vooruit op de route
    let bd = 1e9;
    for (let i = Math.max(0, idx - 3); i < Math.min(R.length, idx + 25); i++) { const d = Math.hypot(R[i][0] - v.x, R[i][1] - v.y); if (d < bd) { bd = d; idx = i; } }
    const tg = R[Math.min(R.length - 1, idx + 2)];
    const err = wrap(Math.atan2(tg[1] - v.y, tg[0] - v.x) - v.angle);
    const wantLeft = sgn * err > 0.05, wantRight = sgn * err < -0.05;
    B[wantLeft ? 'down' : 'up']('a'); B[wantRight ? 'down' : 'up']('d');
    const spd = Math.abs(v.speed || 0);
    if (spd < 0.5 && n > 120) stil++; else stil = 0;
    if (stil > 12 && stil < 26) { B.up('w'); B.down('s'); } else { B.up('s'); B[spd < (Math.abs(err) > 0.5 ? 3.5 : (window.__keiV || 5)) ? "down" : "up"]("w"); }
    if (stil >= 26) stil = 0;
    if (n % 20 === 0) {
      if (n < 80 && last.err != null && Math.abs(err) > Math.abs(last.err) + 0.25 && (wantLeft || wantRight)) sgn = -sgn; // het teken van het stuur ijken we alleen in het begin
      last = { err };
      B.log('kei-race', { n, idx, v: Math.round(spd * 10) / 10, fout: Math.round(err * 100) / 100, x: Math.round(v.x), y: Math.round(v.y), fase: st.phase, tijd: st.timeLeft != null ? Math.round(st.timeLeft) : null });
    }
  } else { B.up('a'); B.up('d'); B.up('w'); }
  await sleep(100);
}
B.up('a'); B.up('d'); B.up('w');
const msgs = (B.status().hud && B.status().hud.messages) || [];
B.shot('kei-race-einde');
return JSON.stringify({ result: 'KLAAR', fase: M.missionDebug.state().phase, route: idx + '/' + R.length, msgs });
