// Page half (run.mjs --page=...): (a) een echte klap tegen een gebouw met schade (de speler is niet onkwetsbaar; de auto staat 30 m voor
// een muur, droog) en (b) winkels met een interieur binnengaan: deur, balie, camera binnen, weer naar buiten. 1-12.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
const out = {};
const feel = (wat, data) => { out[wat] = data; B.log('feel', { wat, ...data }); };
const r1 = (v) => Math.round(v * 10) / 10;
const T = () => B.time();
const BH = await imp('buildinghit'), UT = await imp('util'), S3 = await imp('scene3d');
for (let i = 0; i < 120; i++) { const s = B.status(); if (s.blocking.pauseMenu) await B.press('escape'); else if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(1300); B.up(' '); } else if (i > 6 && !s.blocking.loading && !s.blocking.talk) break; await sleep(250); }
B.releaseAll();
world.devInvuln = false;

// frametijd in korte stukken: per fase het aantal hapers boven 50 en 100 ms en de ergste (geen limiet van 300 regels)
const fr = { n: 0, b50: 0, b100: 0, max: 0, vorige: null };
const tik = (t) => { if (fr.vorige != null) { const ms = t - fr.vorige; fr.n++; if (ms > 50) fr.b50++; if (ms > 100) fr.b100++; if (ms > fr.max) fr.max = ms; } fr.vorige = t; requestAnimationFrame(tik); };
requestAnimationFrame(tik);
const fase = (naam, f) => { const d = { fase: naam, frames: fr.n, b50: fr.b50, b100: fr.b100, maxMs: Math.round(fr.max) }; fr.n = fr.b50 = fr.b100 = fr.max = 0; return { ...d, ...f }; };

// (a) klap
try {
  const car = (world.vehicles || []).find((v) => v.isHeroCar && !v.wrecked);
  player.x = car.x + Math.cos(car.angle + Math.PI / 2) * 2.2; player.y = car.y + Math.sin(car.angle + Math.PI / 2) * 2.2;
  await sleep(900); await B.press('e', 120);
  for (let i = 0; i < 60 && !player.inVehicle; i++) await sleep(50);
  const v = player.inVehicle;
  const cands = [];
  for (let k = 0; k < 72; k++) {
    const a = k * Math.PI / 36; let wet = false, hit = null;
    for (let d = 4; d <= 120 && !wet && hit == null; d += 1) { const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d; if (UT.isInWater(world.map, x, y)) wet = true; else if (BH.insideBuilding(world.map, x, y)) hit = d; }
    if (!wet && hit != null && hit >= 40) cands.push({ a, hit });
  }
  feel('klap-kandidaten', { n: cands.length });
  let uitslag = null;
  for (const c of cands.slice(0, 4)) {
    // 30 m voor de muur, kijkend naar de muur, de auto heel
    const sx = v.x + Math.cos(c.a) * (c.hit - 30), sy = v.y + Math.sin(c.a) * (c.hit - 30);
    v.x = sx; v.y = sy; v.angle = c.a; v.speed = 0; v.health = 100; v.wrecked = false;
    await sleep(1200);
    const hp0 = v.health, ph0 = world.health ?? player.health; let vmax = 0, hitT = null, stilT = null; const t0 = T(); const msgs0 = (B.status().msgs || []).length;
    B.down('w');
    for (let i = 0; i < 80; i++) {
      await sleep(100); vmax = Math.max(vmax, Math.abs(v.speed));
      if (hitT == null && v.health < hp0 - 0.5) { hitT = r1(T() - t0); B.shot('klap-1-botsing'); }
      if (hitT != null && Math.abs(v.speed) < 0.5) { stilT = r1(T() - t0); break; }
      if (T() - t0 > 12) break;
    }
    B.up('w');
    await sleep(900); B.shot('klap-2-erna'); await sleep(1500); B.shot('klap-3-rook');
    uitslag = { hoek: r1(c.a), afstandMuur: c.hit, hpVoor: hp0, hpNa: r1(v.health), spelerVoor: ph0, spelerNa: world.health ?? player.health, maxKmh: r1(vmax * 3.6), slagS: hitT, stilS: stilT, wrecked: !!v.wrecked, afgelegd: r1(Math.hypot(v.x - sx, v.y - sy)), msgs: (B.status().msgs || []).slice(-3), schade: v.damage ? Object.keys(v.damage).slice(0, 6) : null, rookt: !!(v.smoke || v.smoking || v.onFire) };
    if (hitT != null) break;
  }
  feel('klap', uitslag || { fout: 'geen kandidaat' });
  out.klapFrames = fase('klap', {});
  B.log('feel', { wat: 'klap-frames', ...out.klapFrames });
  for (let i = 0; i < 12 && player.inVehicle; i++) { await B.press('e', 100); await sleep(250); }
} catch (e) { feel('klap-fout', { msg: String(e && e.message || e).slice(0, 200) }); }
B.releaseAll();

// (b) winkels met een interieur: loop vanaf 4 m buiten de deur naar de balie (W), kijk binnen, loop terug naar buiten
try {
  const SH = await imp('shops');
  const shops = SH.getShopsForRender().filter((s) => !s.country);
  const mid = { x: 38, y: 230 };
  const near = shops.filter((s) => Math.hypot(s.x - mid.x, s.y - mid.y) < 900 && Math.hypot(s.x - mid.x, s.y - mid.y) > 160).sort((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y));
  const res = []; let gedaan = 0;
  const kijk = (van, naar) => { const a = Math.atan2(naar.y - van.y, naar.x - van.x); player.angle = a; world.camYaw = a; };
  for (const s of near) {
    if (gedaan >= 5) break;
    player.x = s.x; player.y = s.y; player.vx = player.vy = 0;
    await sleep(3500);
    const e = SH.shopEntryOf(s);
    if (!e) continue;
    gedaan++;
    const dx = e.door.x - e.counter.x, dy = e.door.y - e.counter.y, L = Math.hypot(dx, dy) || 1;
    const buiten = { x: e.door.x + dx / L * 4, y: e.door.y + dy / L * 4 };
    fase('voor', {});
    player.x = buiten.x; player.y = buiten.y; player.vx = player.vy = 0; kijk(buiten, e.counter);
    await sleep(2500);
    B.shot('winkel-' + gedaan + '-buiten-voor');
    B.down('w');
    let binnenT = null, gedrukt = false; const t0 = T();
    for (let i = 0; i < 90; i++) { await sleep(100); if (!gedrukt && Math.hypot(player.x - e.door.x, player.y - e.door.y) < 2.2) { gedrukt = true; B.up('w'); await B.press('e', 120); await sleep(600); B.shot('winkel-' + gedaan + '-deur-open'); B.down('w'); } const q = SH.shopEntryOf(s); if (binnenT == null && q && q.inside) { binnenT = r1(T() - t0); B.shot('winkel-' + gedaan + '-binnen'); } if (Math.hypot(player.x - e.counter.x, player.y - e.counter.y) < 1.2 || T() - t0 > 9) break; }
    B.up('w');
    await sleep(800);
    B.shot('winkel-' + gedaan + '-balie');
    const q2 = SH.shopEntryOf(s), cam = S3.getCamera();
    const camBalie = cam ? Math.hypot(cam.position.x - player.x, cam.position.z - player.y) : null;
    const nPers = (world.pedestrians || []).filter((p) => Math.hypot(p.x - e.counter.x, p.y - e.counter.y) < 12).length;
    const kamerEind = { x: player.x, y: player.y };
    // terug: kijk naar buiten en loop
    kijk(player, buiten); B.down('w');
    let uitT = null; const t1 = T();
    for (let i = 0; i < 90; i++) { await sleep(100); const q = SH.shopEntryOf(s); if (uitT == null && q && !q.inside) { uitT = r1(T() - t1); } if (Math.hypot(player.x - buiten.x, player.y - buiten.y) < 1.5 || T() - t1 > 9) break; }
    B.up('w'); await sleep(900);
    B.shot('winkel-' + gedaan + '-weer-buiten');
    res.push(fase('winkel ' + s.name, { naam: s.name, soort: s.type, binnenS: binnenT, uitS: uitT, insideBij: !!(q2 && q2.inside), camBijSpelerM: camBalie == null ? null : r1(camBalie), mensenInDeBuurt: nPers, bereiktBalie: r1(Math.hypot(kamerEind.x - e.counter.x, kamerEind.y - e.counter.y)), uitgekomen: r1(Math.hypot(player.x - buiten.x, player.y - buiten.y)) }));
  }
  feel('winkels', { n: res.length, res });
} catch (e) { feel('winkels-fout', { msg: String(e && e.message || e).slice(0, 200) }); }
return JSON.stringify({ result: 'KLAAR', reason: 'binnenklap', out });
