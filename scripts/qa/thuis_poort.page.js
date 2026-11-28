// Page half of scripts/qa/thuis_qa.mjs --page=poort (de flat en de garagepoort): inventaris van gebouwen en vaste props rond de poort
// (in het garageframe u langs de westmuur, v richting de poort) en inrijproeven met de Escapade, een hatchback en een bestelbus:
// vanaf straat recht de garage in (W ingedrukt, echte botsingen), op drie dwarsafstanden van het poortmidden. window.__tq = { settle }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code, down) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { key(' ', 'Space', true); key(' ', 'Space', false); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const SC = await imp('scene3d');
const VH = await imp('vehicle');
const BR = await imp('breakables');
const S3 = window.__scene3d;
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
const nopol = setInterval(() => { if (w.wanted) { w.wanted = 0; w.wantedDecayTimer = 0; } }, 100); // botsproeven wekken de politie; die staat in beeld niet in de weg
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const HM = await imp('home');
const grab = async (name) => { await sleep(300); const t = HM.garagePoortToestand(); (out.poortBijBeeld = out.poortBijBeeld || {})[name] = { open: +(t ? t.open : -1).toFixed(2), speler: toUV(p.x, p.y), binnenVlak: !!(window.__home.state && window.__home.state().inside) }; console.log('[capture] ' + name); await sleep(700); };
const out = { gebouwen: [], props: [], runs: [] };
const home = window.__home.home;
const g = home.garage, d = g.door;
const o0 = g.pw(0, 0);
const toUV = (x, y) => { const dx = x - o0[0], dy = y - o0[1]; return [+(dx * g.U[0] + dy * g.U[1]).toFixed(2), +(dx * g.V[0] + dy * g.V[1]).toFixed(2)]; };
const fromUV = (u, v) => g.pw(u, v);
const duv = toUV(d.cx, d.cy);
out.deur = { uv: duv, breedte: +Math.hypot(d.x2 - d.x1, d.y2 - d.y1).toFixed(2), uvEinden: [toUV(d.x1, d.y1), toUV(d.x2, d.y2)] };
out.garageHoogte = g.height;
let cur = null;
const origRender = S3.renderer.render.bind(S3.renderer);
S3.renderer.render = (sc, c) => {
  if (cur && c === S3.cam) { c.position.set(cur.p[0], cur.p[2], cur.p[1]); c.lookAt(cur.l[0], cur.l[2], cur.l[1]); c.updateMatrixWorld(true); }
  origRender(sc, c);
};
const waitStream = async () => { let n = 0; while (SC.streamPending().roads > 0 && n++ < 60) await sleep(500); for (let k = 0; k < 60 && document.getElementById('load-screen'); k++) await sleep(500); };
if (p.inVehicle) p.exitVehicle(map, w);
p.x = d.cx + d.nx * 10; p.y = d.cy + d.ny * 10; p.vx = p.vy = 0; p.z = 0;
await sleep((window.__tq && window.__tq.settle) || 6000);
await waitStream();

// 1. inventaris: gebouwen en vaste props binnen 40 m van het poortmidden
for (const b of map.buildingsNear(d.cx, d.cy, 40)) {
  let min = Infinity;
  for (let i = 0; i < b.pts.length; i++) {
    const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length];
    const t = Math.max(0, Math.min(1, ((d.cx - a[0]) * (c[0] - a[0]) + (d.cy - a[1]) * (c[1] - a[1])) / (((c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2) || 1)));
    min = Math.min(min, Math.hypot(d.cx - (a[0] + (c[0] - a[0]) * t), d.cy - (a[1] + (c[1] - a[1]) * t)));
  }
  out.gebouwen.push({ id: b.id, h: b.h, tower: b === home.towerBuilding, afstand: +min.toFixed(1), uv: b.pts.map((q) => toUV(q[0], q[1])) });
}
out.gebouwen.sort((a, b) => a.afstand - b.afstand);
out.gebouwen = out.gebouwen.slice(0, 8);
for (const q of BR.propsInRadius(d.cx, d.cy, 16)) out.props.push({ kind: q.kind, uv: toUV(q.x, q.y), r: q.r, half: q.half, top: q.top, breek: q.breakSpeed === Infinity ? 'vast' : 'los' });
out.props.sort((a, b) => a.uv[1] - b.uv[1]);

// 2. inrijproeven
const modellen = [
  { naam: 'escapade', len: 4.0, wid: 1.65, hero: true },
  { naam: 'hatchback', model: { name: 'hatch', len: 3.8, wid: 1.7, maxSpeed: 42, accel: 9, brake: 23, turnRate: 3.0, color: '#c7c9cc' } },
  { naam: 'bestelbus', model: { name: 'van', len: 5.0, wid: 2.0, maxSpeed: 38, accel: 7, brake: 19, turnRate: 2.0, color: '#d9d9d9' } },
];
const hero = w.vehicles.find((v) => v.isHeroCar && !v.wrecked);
const inward = Math.atan2(-g.V[1], -g.V[0]);
const gemaakt = [];
const mkcar = (m) => {
  if (m.hero) return hero;
  const v = new VH.Vehicle(0, 0, inward, m.model);
  w.vehicles.push(v);
  gemaakt.push(v);
  return v;
};
let shotGedaan = false;
for (const m of modellen) {
  const car = mkcar(m);
  if (!car) { out.runs.push({ model: m.naam, fout: 'geen voertuig' }); continue; }
  for (const off of [-2, 0, 2]) {
    if (p.inVehicle) p.exitVehicle(map, w);
    const [sx, sy] = fromUV(duv[0] + off, duv[1] + 18);
    car.x = sx; car.y = sy; car.angle = inward; car.speed = 0; car.driftX = car.driftY = 0; car.yawVel = 0; car.wrecked = false; car.health = 100;
    p.x = sx; p.y = sy;
    try { p.enterVehicle(car, w); } catch (e) { out.runs.push({ model: m.naam, off, fout: String(e) }); continue; }
    w.camYaw = inward;
    await sleep(1200);
    key('w', 'KeyW', true);
    const baan = [];
    for (let i = 0; i < 20; i++) {
      await sleep(400);
      const uv = toUV(car.x, car.y);
      baan.push(uv.concat([+(car.speed || 0).toFixed(1)]));
      if (m.hero && off === 0 && !shotGedaan && uv[1] < duv[1] - 1.5) { shotGedaan = true; await grab('rit-binnen-volgbeeld'); }
    }
    key('w', 'KeyW', false);
    const eind = toUV(car.x, car.y);
    out.runs.push({ model: m.naam, off, start: [duv[0] + off, duv[1] + 18], eind, binnen: eind[1] < duv[1] - 3, snelheidEind: +(car.speed || 0).toFixed(1), tussen: baan.filter((_, i) => i % 3 === 0), gezondheid: car.health });
    car.speed = 0;
    await sleep(300);
  }
}
if (p.inVehicle) p.exitVehicle(map, w);
for (const v of gemaakt) { const i = w.vehicles.indexOf(v); if (i >= 0) w.vehicles.splice(i, 1); }

// 3. beelden van buiten (de oude melding) en van binnen
// de speler staat voor de beelden buiten de poort (de poort opent op de speler), het voertuig ervoor
const car = hero;
p.x = fromUV(duv[0] - 3, duv[1] + 6)[0]; p.y = fromUV(duv[0] - 3, duv[1] + 6)[1]; p.vx = p.vy = 0;
car.x = fromUV(duv[0] + 1.5, duv[1] + 5)[0]; car.y = fromUV(duv[0] + 1.5, duv[1] + 5)[1]; car.angle = inward; car.speed = 0;
await sleep(2500);
cur = { p: [...fromUV(duv[0] - 3, duv[1] + 14), 3.2], l: [...fromUV(duv[0] + 1, duv[1] - 2), 1.0] };
await grab('buiten-poort-voor');
cur = { p: [...fromUV(duv[0] + 12, duv[1] + 9), 4.5], l: [...fromUV(duv[0], duv[1]), 2.0] };
await grab('buiten-poort-schuin-flatkant');
cur = { p: [...fromUV(duv[0] - 5, duv[1] + 16), 2.2], l: [...fromUV(duv[0], duv[1]), 1.6] };
await grab('buiten-poort-schuin-buurkant');
cur = { p: [...fromUV(duv[0] + 1, duv[1] - 8), 2.4], l: [...fromUV(duv[0], duv[1] + 6), 1.0] };
await grab('binnen-kijk-naar-poort');
cur = { p: [...fromUV(duv[0] + 20, duv[1] + 30), 40], l: [...fromUV(duv[0], duv[1]), 0] };
await grab('boven-overzicht');
cur = null;
clearInterval(skipper); clearInterval(nopol);
return JSON.stringify(out);
