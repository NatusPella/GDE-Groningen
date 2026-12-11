// G24 (#1449): kerken te voet bezoeken met de echte volgcamera: 4 m voor de deur, met W naar binnen. Per kerk: gaat het interieur
// open, komt de speler binnen, en staat de camera ooit laag in de voetafdruk van een pand terwijl de speler buiten staat (de gevel
// vult dan het scherm). Plus het label en de actie van E bij een winkel met interieur. Via scripts/qa/f3m_beeld.mjs --squad=g24 --page=kerk.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const I = await imp('interiors'), F = await imp('interiorframe'), BH = await imp('buildinghit');
const S3 = window.__scene3d;
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
const keep = setInterval(() => { w.clock = 13; w.wanted = 0; }, 250);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const CFG = window.__f3j || {};
const r1 = (v) => Math.round(v * 10) / 10;
const out = { kerken: [], winkel: null, errs: [] };
window.addEventListener('error', (e) => { if (out.errs.length < 8) out.errs.push(String(e.message)); });
await sleep(6000);
if (p.inVehicle) p.exitVehicle(w.map, w);
const centra = CFG.centra || [[38, 230], [0, 0], [353, 755], [-300, 500], [500, 100], [-120, 260]];
const kerken = []; const winkels = []; const gezien = new Set();
for (const [cx, cy] of centra) {
  p.x = cx; p.y = cy; p.vx = p.vy = 0;
  await sleep(3500);
  for (let ronde = 0; ronde < 2; ronde++) {
    for (const b of w.map.buildingsNear(cx, cy, 260)) {
      if (gezien.has(b)) continue;
      const rec = I.planForScene(b);
      if (!rec || !rec.ok || !rec.plan || !rec.plan.frame) continue;
      gezien.add(b);
      const fr = rec.plan.frame;
      if (rec.plan.kind === 'kerk') kerken.push({ b, rec, naam: b.name || b.naam || '', d: Math.hypot(fr.ox - cx, fr.oy - cy) });
      else if (rec.plan.kind === 'winkel' && rec.plan.shop) winkels.push({ b, rec });
    }
    await sleep(1200);
  }
}
out.gevonden = { kerken: kerken.length, winkels: winkels.length };
const camLaagInPand = () => {
  const c = S3.cam.position; const base = (w.map.groundHeightAt ? w.map.groundHeightAt(c.x, c.z, 60) : 0) || 0;
  return c.y - base < 3.5 && BH.insideBuilding(w.map, c.x, c.z) && !BH.insideBuilding(w.map, p.x, p.y);
};
const kijk = (van, naar) => { const a = Math.atan2(naar[1] - van[1], naar[0] - van[0]); p.angle = a; w.camYaw = a; };
let nr = 0;
for (const k of kerken.slice(0, CFG.max || 6)) {
  nr++;
  const fr = k.rec.plan.frame;
  const buiten = F.toWorld(fr, 0, -4), binnen = F.toWorld(fr, 0, 3.5);
  if (p.inVehicle) p.exitVehicle(w.map, w);
  p.x = buiten[0]; p.y = buiten[1]; p.vx = p.vy = 0; kijk(buiten, binnen);
  await sleep(3000);
  console.log(`[capture] kerk-${nr}-buiten`); await sleep(600);
  let laag = 0, n = 0, inT = null; const t0 = performance.now();
  key('w', 'KeyW', true);
  try {
    for (let i = 0; i < 70; i++) {
      await sleep(100); n++;
      if (camLaagInPand()) laag++;
      const ins = I.insideInterior();
      if (inT == null && ins && ins.b === k.b) inT = r1((performance.now() - t0) / 1000);
      if (Math.hypot(p.x - binnen[0], p.y - binnen[1]) < 1) break;
      if (i === 18) console.log(`[capture] kerk-${nr}-bij-deur`);
    }
  } finally { key('w', 'KeyW', false); }
  await sleep(1200);
  console.log(`[capture] kerk-${nr}-eind`); await sleep(600);
  const st = I.interiorStats();
  out.kerken.push({ nr, naam: k.naam, sub: k.rec.plan.sub || null, deur: [r1(fr.ox), r1(fr.oy)], binnenGekomen: inT != null, naarBinnenS: inT, live: st.live, camLaagInPandBeelden: laag, beelden: n, speler: [r1(p.x), r1(p.y)] });
  // weer naar buiten
  p.x = buiten[0]; p.y = buiten[1]; p.vx = p.vy = 0; await sleep(1500);
}
// een winkel met interieur: wat zegt het label bij de deur, en wat doet E?
if (winkels.length) {
  const k = winkels[0]; const fr = k.rec.plan.frame;
  const voor = F.toWorld(fr, 0, -1.6);
  p.x = voor[0]; p.y = voor[1]; p.vx = p.vy = 0; kijk(voor, F.toWorld(fr, 0, 3));
  await sleep(3000);
  out.winkel = { naam: k.b.name || '', dom: [...document.querySelectorAll('[class*="prompt"]')].map((e) => e.innerText.trim()).filter(Boolean).slice(0, 4) };
  console.log('[capture] winkel-deur'); await sleep(600);
  key('e', 'KeyE', true); await sleep(80); key('e', 'KeyE', false); await sleep(1500);
  out.winkel.naE = { uiPaused: !!w.uiPaused, binnen: !!I.insideInterior() };
  console.log('[capture] winkel-na-E'); await sleep(600);
}
clearInterval(skipper); clearInterval(keep);
return JSON.stringify(out);
