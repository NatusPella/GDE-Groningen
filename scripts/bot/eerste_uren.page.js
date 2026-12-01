// Pagina-script voor `node scripts/bot/run.mjs --page=scripts/bot/eerste_uren.page.js --out=<map> --slot` (1-12, ux-b).
// Twee dingen die de gewone bot niet kan: (1) elke bijbaan van de eerste uren starten bij zijn eigen startplek (spot) en kijken of de dienst
// loopt en een beeld oplevert; (2) M05 bij de startring op een scooter: de fietsregel komt en daarna staat de eigen fiets naast je.
// Geeft per controle een 'eerste-uren'-gebeurtenis; resultaat in result.json. Schrijft niet naar echte opslag.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
world.devInvuln = true;
const checks = [];
const check = (naam, ok, info = '') => { checks.push({ naam, ok: !!ok, info: String(info) }); B.log('eerste-uren', { naam, ok: !!ok, info: String(info) }); };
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
check('spel gestart', await settle());
const teleport = (x, y) => { if (player.inVehicle) player.exitVehicle(world.map, world); player.x = x; player.y = y; player.vx = player.vy = 0; };

// ---- (1) de bijbanen van de eerste uren
const JOBS = ['verhuizing', 'bezorger', 'fietsdepot', 'taxi', 'fietssoep', 'vismarktkoerier', 'krantenwijk', 'studiestaat', 'kamerkoning', 'energielabel', 'marktkraam'];
const SJ = window.__debug && window.__debug.sidejobs;
check('bijbaan-debug aanwezig', !!SJ);
if (SJ) {
  for (const id of JOBS) {
    const spot = SJ.spots().find((s) => s.job && s.job.id === id);
    if (!spot) { check(`bijbaan ${id}: heeft een startplek`, false, 'geen spot'); continue; }
    world.wanted = 0;
    for (let i = 0; i < 6; i++) { teleport(spot.x + 2, spot.y + 2); await sleep(800); }
    await settle();
    const ok = SJ.start(id);
    await sleep(2500);
    const c = SJ.ctx();
    check(`bijbaan ${id}: start`, ok && c && c.job.id === id, ok ? (c ? c.job.id : 'geen ctx') : 'start weigerde');
    if (c) {
      check(`bijbaan ${id}: dienst loopt, stand bekend`, !!world.sideJob, JSON.stringify(world.sideJob || {}).slice(0, 200));
      B.shot('bijbaan-' + id);
      SJ.quit();
      await sleep(800);
    }
  }
}

// ---- (2) M05: op een scooter bij de startring
const M = await imp('missions');
const S = await imp('shops');
const V = await imp('vehicle');
S.applyShopSave(world, { vehicles: [{ key: 'omafiets', garage: true }] });
const kei = M.missionIndexById('kei');
M.trackMission(world, kei);
const def = M.getMissionDefs()[kei];
for (let i = 0; i < 6; i++) { teleport(def.start.x, def.start.y); await sleep(800); }
await settle();
const rp = world.map.nearestRoadPoint(def.start.x, def.start.y, 80, false);
const sc = rp && V.spawnVehicleOnRoad(world.map, rp.road, false, Math.random, false, false, rp, true);
if (sc) { sc.x = def.start.x; sc.y = def.start.y; world.vehicles.push(sc); player.x = sc.x; player.y = sc.y; player.enterVehicle(sc, world); }
check('M05: speler op een scooter bij de start', !!(player.inVehicle && player.inVehicle.isScooter), player.inVehicle ? 'rijdt ' + (player.inVehicle.kind || '') : 'te voet');
const seen = new Set();
for (let i = 0; i < 100; i++) {
  for (const m of (B.status().hud && B.status().hud.messages) || []) seen.add(m);
  await sleep(500);
  if ([...seen].some((m) => /staat naast je/.test(m))) break;
}
const msgs = [...seen];
check('M05: de fietsregel kwam', msgs.some((m) => /fietsrace/.test(m)), msgs.join(' | ').slice(0, 200));
check('M05: de eigen fiets staat naast je', msgs.some((m) => /staat naast je/.test(m)) || world.vehicles.some((v) => v.isBike && Math.hypot(v.x - def.start.x, v.y - def.start.y) < 15), msgs.join(' | ').slice(0, 200));
B.shot('m05-fiets-bij-ring');
return JSON.stringify({ result: checks.every((c) => c.ok) ? 'KLAAR' : 'MISLUKT', checks });
