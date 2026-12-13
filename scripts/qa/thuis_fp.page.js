// Page half of scripts/qa/thuis_qa.mjs --page=fp (#1076): de nepinterieurs in de ramen in de EERSTE PERSOON op 6, 40, 90 en 140 m, recht en
// schuin. De eerste persoon staat aan (near 0,08 m, cameranear.js: de dieptestap is daar 6x zo groot als bij 0,5 m, de reden van het
// glas-tegen-kozijn-probleem) en het beeld komt van een vaste camera die vlak voor de eerste persoon staat (de scenecamera wint niet in FP,
// dus de render-hook zet positie en kijkrichting zelf, near blijft die van de eerste persoon). Kiest een pand met een raamgevel en een vrij
// zicht van 140 m, en zet de beelden 'fp-<afstand>-<recht|schuin>'. window.__tq = { settle }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const SC = await imp('scene3d');
const FPm = await imp('firstperson');
const S3 = window.__scene3d;
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const out = { kandidaat: null, near: null, beelden: [] };
try {
await sleep((window.__tq && window.__tq.settle) || 8000);
const waitStream = async () => { let n = 0; while (SC.streamPending().roads > 0 && n++ < 10) await sleep(500); for (let k = 0; k < 10 && document.getElementById('load-screen'); k++) await sleep(500); };
await waitStream();
if (p.inVehicle) p.exitVehicle(map, w);
try { FPm.setFirstPerson(w, true); } catch (e) { out.fpFout = e.message; }
let cur = null;
const origRender = S3.renderer.render.bind(S3.renderer);
S3.renderer.render = (sc, c) => {
  if (cur && c === S3.cam) { c.position.set(cur.p[0], cur.p[2], cur.p[1]); c.lookAt(cur.l[0], cur.l[2], cur.l[1]); c.updateMatrixWorld(true); }
  origRender(sc, c);
};
const sleepFrames = (ms) => sleep(ms);
const grab = async (name) => { await sleepFrames(1500); console.log('[capture] ' + name); await sleep(700); };
const R = (x, y, r) => map.buildingsNear ? map.buildingsNear(x, y, r) : [];
const free = (b, e, d, ang) => { // vrij zicht van de camera naar de deur: geen ander pand op de lijn
  const nx = Math.cos(ang) * e.nx - Math.sin(ang) * e.ny, ny = Math.sin(ang) * e.nx + Math.cos(ang) * e.ny;
  for (let t = 3; t < d; t += 2) { const x = e.dx + nx * t, y = e.dy + ny * t; for (const o of R(x, y, 3)) { if (o !== b && o.pts && o.bounds && x >= o.bounds[0] && x <= o.bounds[2] && y >= o.bounds[1] && y <= o.bounds[3] && window.__pip(x, y, o.pts)) return false; } }
  return true;
};
const U = await imp('util'); window.__pip = U.pointInPolygon;
// kandidaten: panden met een voordeur en ramen (b.entrance, gezet door de bouwer) binnen 400 m, met vrij zicht van 140 m recht en 90 m schuin (35 graden)
const cands = [];
for (const b of R(p.x, p.y, 400)) {
  const en = b.entrance;
  if (!en || en.shop || !en.windows || en.windows.length < 1) continue;
  const e = { nx: en.nx, ny: en.ny, dx: en.ax + en.tx * en.c, dy: en.ay + en.ty * en.c };
  if (free(b, e, 140, 0) && free(b, e, 90, 0.6)) cands.push({ b, e, en });
}
out.kandidaten = cands.length;
const pick = cands[0];
if (pick) {
  const { e, en } = pick; out.kandidaat = { gid: pick.b.gid, deur: [Math.round(e.dx), Math.round(e.dy)] };
  const gz = (x, y) => { try { const v = map.surfaceAt(x, y); return Number.isFinite(v) ? v : null; } catch (er) { return null; } };
  const z0 = gz(e.dx, e.dy) ?? p.z ?? 0; // de straat is vlak genoeg: één grondhoogte voor alle afstanden (de tegel van 140 m is er soms nog niet)
  const ztarget = z0 + 3.0;
  for (const [d, ang, tag] of [[6, 0, 'recht'], [40, 0, 'recht'], [90, 0, 'recht'], [140, 0, 'recht'], [90, 0.6, 'schuin']]) {
    const nx = Math.cos(ang) * e.nx - Math.sin(ang) * e.ny, ny = Math.sin(ang) * e.nx + Math.cos(ang) * e.ny;
    const x = e.dx + nx * d, y = e.dy + ny * d;
    p.x = x; p.y = y; p.vx = p.vy = 0;
    cur = { p: [x, y, z0 + 1.7], l: [e.dx, e.dy, ztarget] };
    await sleep(2500); await waitStream();
    out.near = S3.cam.near; out.fp = FPm.firstPersonOn(w);
    await grab('fp-' + d + '-' + tag); out.beelden.push('fp-' + d + '-' + tag);
  }
}
cur = null;
try { FPm.setFirstPerson(w, false); } catch (e) { /* weg */ }
clearInterval(skipper);
} catch (e) { out.fout = String((e && e.stack) || e).slice(0, 600); }
clearInterval(skipper);
return JSON.stringify(out);
