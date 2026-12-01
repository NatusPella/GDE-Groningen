// Page half (run.mjs --page=...): bezoekt echte binnen-interieurs te voet: vanaf 4 m buiten de deur naar binnen (W), kijkt binnen, en weer naar buiten.
// Per pand: soort, deur open, binnen gekomen, camera tot speler, aantal mensen, tijd naar binnen en naar buiten, vastgelopen? Met beeld. 1-12.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
const out = {};
const r1 = (v) => Math.round(v * 10) / 10;
const T = () => B.time();
const I = await imp('interiors'), F = await imp('interiorframe'), S3 = await imp('scene3d');
for (let i = 0; i < 120; i++) { const s = B.status(); if (s.blocking.pauseMenu) await B.press('escape'); else if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(1300); B.up(' '); } else if (i > 6 && !s.blocking.loading && !s.blocking.talk) break; await sleep(250); }
B.releaseAll();
world.devInvuln = true;
const centra = [[38, 230], [0, 0], [353, 755], [-300, 500], [500, 100]];
const kandidaten = []; const gezien = new Set();
for (const [cx, cy] of centra) {
  player.x = cx; player.y = cy; player.vx = player.vy = 0;
  await sleep(4000);
  for (let ronde = 0; ronde < 3; ronde++) {
    for (const b of world.map.buildingsNear(cx, cy, 220)) {
      const rec = I.planForScene(b);
      if (!rec || !rec.ok || !rec.plan || !rec.plan.frame) continue;
      const kind = rec.plan.kind + (rec.plan.sub ? '/' + rec.plan.sub : '');
      if (gezien.has(b)) continue; gezien.add(b);
      kandidaten.push({ b, rec, kind, d: Math.hypot(rec.plan.frame.ox - cx, rec.plan.frame.oy - cy) });
    }
    await sleep(1500);
  }
}
// minstens vijf verschillende soorten
const soorten = new Map();
for (const k of kandidaten.sort((a, b) => a.d - b.d)) { const key = k.kind.split('/')[0]; if (!soorten.has(key)) soorten.set(key, k); }
const lijst = [...soorten.values()].slice(0, 9);
out.kandidaten = kandidaten.length; out.soorten = [...soorten.keys()];
B.log('feel', { wat: 'interieur-kandidaten', n: kandidaten.length, soorten: out.soorten });
const res = []; let nr = 0;
for (const k of lijst) {
  nr++;
  const fr = k.rec.plan.frame;
  const buiten = F.toWorld(fr, 0, -4), binnen = F.toWorld(fr, 0, 3.5);
  const kijk = (van, naar) => { const a = Math.atan2(naar[1] - van[1], naar[0] - van[0]); player.angle = a; world.camYaw = a; };
  player.x = buiten[0]; player.y = buiten[1]; player.vx = player.vy = 0; kijk(buiten, binnen);
  await sleep(2500);
  B.shot(`bin-${nr}-${k.kind.replace(/\W/g, '_')}-1-buiten`);
  B.down('w');
  let inT = null, vast = false, p0 = [player.x, player.y], t0 = T(), deurT = null; let vorig = [player.x, player.y], stil = 0;
  for (let i = 0; i < 100; i++) {
    await sleep(100);
    const ins = I.insideInterior();
    if (inT == null && ins && ins.b === k.b) { inT = r1(T() - t0); B.shot(`bin-${nr}-2-binnen`); }
    const d = Math.hypot(player.x - binnen[0], player.y - binnen[1]);
    const bew = Math.hypot(player.x - vorig[0], player.y - vorig[1]); vorig = [player.x, player.y];
    stil = bew < 0.01 ? stil + 1 : 0;
    if (stil > 15) { vast = true; break; }
    if (d < 1 || T() - t0 > 10) break;
  }
  B.up('w'); await sleep(1200);
  B.shot(`bin-${nr}-3-diep`);
  const ins = I.insideInterior(); const cam = S3.getCamera();
  const camM = cam ? Math.hypot(cam.position.x - player.x, cam.position.z - player.y) : null;
  const camHoog = cam ? r1(cam.position.y) : null;
  const stats = I.interiorStats();
  const diepEind = [player.x, player.y];
  // naar buiten
  kijk(diepEind, buiten); B.down('w');
  let uitT = null, vast2 = false; const t1 = T(); vorig = [player.x, player.y]; stil = 0;
  for (let i = 0; i < 120; i++) {
    await sleep(100);
    const i2 = I.insideInterior(); if (uitT == null && (!i2 || i2.b !== k.b)) uitT = r1(T() - t1);
    const bew = Math.hypot(player.x - vorig[0], player.y - vorig[1]); vorig = [player.x, player.y]; stil = bew < 0.01 ? stil + 1 : 0;
    if (stil > 15) { vast2 = true; break; }
    if (Math.hypot(player.x - buiten[0], player.y - buiten[1]) < 1.5 || T() - t1 > 12) break;
  }
  B.up('w'); await sleep(800);
  B.shot(`bin-${nr}-4-weer-buiten`);
  const r = { soort: k.kind, naarBinnenS: inT, binnenGekomen: !!(ins && ins.b === k.b), vastBinnen: vast, uitS: uitT, vastUit: vast2, uitgekomenM: r1(Math.hypot(player.x - buiten[0], player.y - buiten[1])), camTotSpelerM: camM == null ? null : r1(camM), camHoogte: camHoog, npcs: stats.npcs, driehoeken: stats.triangles, live: stats.live };
  res.push(r); B.log('feel', { wat: 'interieur', ...r });
}
return JSON.stringify({ result: 'KLAAR', reason: 'interieurbezoek', out, res });
