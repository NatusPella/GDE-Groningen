// G24 (#1348): over alle perrons van de kaart (stad en landhaltes) lopen met de echte spelerfysica. Per perron: de speler op het
// perron zetten (op de vloerhoogte), langs het perron lopen met W en op een paar punten zijwaarts stappen; meten of de grond onder
// de speler (gz) ooit onder de perronvloer zakt. Beelden van een paar gebogen landperrons. Via scripts/qa/f3m_beeld.mjs --squad=g24 --page=perron.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
const keep = setInterval(() => { w.clock = 13; w.wanted = 0; }, 250);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const CFG = window.__f3j || {};
const out = { perrons: [], vallen: [], errs: [] };
window.addEventListener('error', (e) => { if (out.errs.length < 8) out.errs.push(String(e.message)); });
await sleep(6000);
if (p.inVehicle) p.exitVehicle(w.map, w);
const r2 = (v) => Math.round(v * 100) / 100;
const rows = (w.map.perrons || []).filter((r) => r.p && r.p.length >= 2);
out.aantal = rows.length;
const SHOTS = new Set(CFG.shots || ['halte-winsum', 'halte-hoogezand-sappemeer', 'halte-scheemda', 'halte-sauwerd']);
// een punt langs de strook op afstand a (m), met de halve breedte en vloerhoogte daar
const along = (row, a) => {
  let rest = a;
  for (let i = 0; i + 1 < row.p.length; i++) {
    const [ax, ay, ha, za] = row.p[i], [bx, by, hb, zb] = row.p[i + 1]; const L = Math.hypot(bx - ax, by - ay);
    if (rest <= L || i + 2 === row.p.length) { const t = L > 0 ? Math.min(1, rest / L) : 0; return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, hs: ha + (hb - ha) * t, z: za + (zb - za) * t, ux: (bx - ax) / (L || 1), uy: (by - ay) / (L || 1) }; }
    rest -= L;
  }
  return null;
};
const lengte = (row) => { let L = 0; for (let i = 0; i + 1 < row.p.length; i++) L += Math.hypot(row.p[i + 1][0] - row.p[i][0], row.p[i + 1][1] - row.p[i][1]); return L; };
for (const row of rows.slice(0, CFG.max || 80)) {
  const L = lengte(row);
  const start = along(row, Math.min(4, L / 2));
  p.x = start.x; p.y = start.y; p.vx = p.vy = 0; p.gz = start.z; p.z = 0; p.vz = 0;
  await sleep(2600);
  // opnieuw neerzetten nu de tegels er zijn
  p.x = start.x; p.y = start.y; p.vx = p.vy = 0; p.gz = start.z; p.z = 0; p.vz = 0;
  await sleep(500);
  let minDz = Infinity, slecht = 0, n = 0; let eerste = null;
  const meet = (tag) => {
    const q = along(row, 0); // alleen voor de soort
    let best = null, bd = Infinity;
    for (let a = 0; a <= L; a += 2) { const s = along(row, a); const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = s; } }
    if (!best || bd > best.hs - 0.1) return; // de speler staat niet (meer) boven de vloer: geen meting
    const dz = (p.gz + (p.z || 0)) - best.z; n++;
    if (dz < minDz) minDz = dz;
    if (dz < -0.3) { slecht++; if (!eerste) eerste = { tag, x: r2(p.x), y: r2(p.y), gz: r2(p.gz), z: r2(p.z || 0), vloer: r2(best.z) }; }
    void q;
  };
  // langs het perron: kijk in de lengterichting en loop
  const a0 = Math.atan2(start.uy, start.ux); p.angle = a0; w.camYaw = a0;
  key('w', 'KeyW', true);
  try { for (let i = 0; i < 30; i++) { await sleep(150); meet('lopen'); } } finally { key('w', 'KeyW', false); }
  // zijwaarts naar de randen (niet eraf: alleen tot de halve breedte)
  for (const side of [1, -1]) {
    const m = along(row, Math.min(L / 2, 20));
    const nx = -m.uy * side, ny = m.ux * side;
    p.x = m.x + nx * (m.hs - 0.45); p.y = m.y + ny * (m.hs - 0.45); p.vx = p.vy = 0;
    for (let i = 0; i < 6; i++) { await sleep(120); meet('rand' + side); }
  }
  const rec = { id: row.id, st: row.st || null, punten: row.p.length, lengte: Math.round(L), metingen: n, minDz: Number.isFinite(minDz) ? r2(minDz) : null, door: slecht };
  out.perrons.push(rec);
  if (slecht) out.vallen.push({ ...rec, eerste });
  if (SHOTS.has(row.id) || slecht) {
    const m = along(row, L / 2); p.x = m.x; p.y = m.y; p.gz = m.z; p.z = 0; p.vx = p.vy = 0; p.angle = Math.atan2(m.uy, m.ux) + 0.6; w.camYaw = p.angle;
    await sleep(1500);
    console.log('[capture] ' + row.id); await sleep(600);
  }
}
clearInterval(skipper); clearInterval(keep);
return JSON.stringify(out);
