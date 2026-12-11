// G24 (#1444): na een arrestatie de aankomstplek bij het bureau. Vanaf verschillende plekken (stad en Ommelanden, ver van het
// bureau) een echte afvoer (requestRespawn busted), de film uitkijken of meteen overslaan, en dan meten hoeveel panden rond de
// speler een mesh hebben en of de wegen er liggen. Via scripts/qa/f3m_beeld.mjs --squad=g24 --page=arrest.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const WD = await imp('world');
const H = await imp('players').catch(() => null);
const S3 = window.__scene3d;
const me = () => (H && H.hoofdspeler ? H.hoofdspeler(w) : w.player);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const keepDay = setInterval(() => { w.clock = 13; }, 250);
const out = { runs: [], errs: [] };
window.addEventListener('error', (e) => { if (out.errs.length < 8) out.errs.push(String(e.message)); });
// eerst het begin van het spel weg (opening, intro)
const opening = setInterval(() => { const a = cine.isCinematicActive && cine.isCinematicActive(); if (a && !(w.pendingRespawn)) cine.skipCinematic(); }, 150);
await sleep(8000);
clearInterval(opening);
const r1 = (v) => Math.round(v * 10) / 10;
const meet = () => {
  const p = me();
  const bs = w.map.buildingsNear(p.x, p.y, 150);
  const met = bs.filter((b) => S3.buildingHas(b)).length;
  const roads = w.map.roadsNear ? w.map.roadsNear(p.x, p.y, 100).length : null;
  return { plek: [r1(p.x), r1(p.y)], panden150: bs.length, metMesh: met, wegen100: roads };
};
const STARTS = [
  { naam: 'stad-zuid', x: 400, y: -1600, skip: false },
  { naam: 'zuidhorn', x: -9000, y: 1500, skip: false },
  { naam: 'stad-west', x: -1500, y: 300, skip: true },
  { naam: 'ommeland-oost', x: 9000, y: -2500, skip: true },
];
for (const s of STARTS) {
  const p = me();
  if (p.inVehicle) p.exitVehicle(w.map, w);
  p.x = s.x; p.y = s.y; p.vx = p.vy = 0;
  await sleep(6000);
  w.wanted = 2;
  WD.requestRespawn(w, { busted: true, moneyPenalty: 0 });
  let gezienTrip = false; const t0 = performance.now();
  for (let i = 0; i < 400; i++) {
    await sleep(100);
    const a = cine.isCinematicActive();
    if (a) gezienTrip = true;
    if (a && s.skip && performance.now() - t0 > 1500) cine.skipCinematic();
    if (gezienTrip && !a && !w.pendingRespawn) break;
  }
  // het eerste beeld dat de speler ziet: als het zwart (respawn-fade) weg is
  const t1 = performance.now();
  for (let i = 0; i < 100; i++) { const f = document.getElementById('respawn-fade'); if (!f || +f.style.opacity === 0) break; await sleep(100); }
  const zwartS = r1((performance.now() - t1) / 1000);
  await sleep(150);
  const tEind = r1((performance.now() - t0) / 1000);
  const direct = meet();
  console.log(`[capture] ${s.naam}-direct`);
  await sleep(700);
  await sleep(2500);
  const na3 = meet();
  console.log(`[capture] ${s.naam}-na3s`);
  await sleep(700);
  out.runs.push({ ...s, trip: gezienTrip, duurS: tEind, zwartNaS: zwartS, wanted: w.wanted, direct, na3 });
}
clearInterval(keepDay);
return JSON.stringify(out);
