// Page half van scripts/qa/laadtijd_meet.mjs (kwaliteitsronde 0.70, S9c, #1487): de laadtijd van een sprong naar Uithuizen, wat het
// laadscherm tegenhoudt (een tijdlijn van readyCounts per 250 ms), de aankomst en een rit van __lm.ritS seconden met fps en heap.
// Geeft JSON terug; beelden via [capture].
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const O = window.__lm || {};
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world); i++) await sleep(500);
for (let i = 0; i < 240 && !document.body.classList.contains('game-started'); i++) await sleep(500);
const D = window.__debug, w = D.world, map = w.map, p = w.player;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const S3 = await imp('scene3d');
const MW = await imp('memwatch');
const WPL = await imp('worldplaces');
const VEH = await imp('vehicle');
setInterval(() => { try { if (cine.isCinematicActive()) cine.skipAllCinematics(); } catch { /* geen film */ } }, 300);
D.input.canLock = () => false;
w.devInvuln = true;
const out = { flags: location.search, gc: typeof window.gc === 'function' };
const tStart = performance.now();
const heap = (doGc) => { if (doGc && window.gc) for (let i = 0; i < 3; i++) window.gc(); return Math.round(performance.memory.usedJSHeapSize / 1048576); };
const shot = async (naam) => { const n0 = window.__capAck || 0; console.log('[capture] ' + naam); for (let i = 0; i < 40 && (window.__capAck || 0) === n0; i++) await sleep(150); };
const rcRow = () => {
  const rc = S3.readyCounts(w), d = rc.detail || {};
  return { near: rc.near, gN: d.groundNear, bN: d.buildingsNear, rN: d.roadsNear, r: d.roads, b: d.buildings, tiles: d.tiles, q: d.queue, pre: d.prewarm, cty: d.country, gpu: rc.gpu, lod: rc.lod, pop: rc.population, total: rc.total };
};
// frametijden: een doorlopende rAF-lus; wie meet zet een emmer
let bucket = null, lastF = performance.now();
const loop = (now) => { const dt = now - lastF; lastF = now; if (bucket) bucket.push(dt); requestAnimationFrame(loop); };
requestAnimationFrame(loop);
// de tijd van het tekenen (postfx.render) per meetfase: wat kost het beeld achter een dicht laadscherm?
const renderT = { ms: 0, n: 0 };
{ const pf = window.__scene3d.postfx; const orig = pf.render.bind(pf); pf.render = (...a) => { const t = performance.now(); try { return orig(...a); } finally { renderT.ms += performance.now() - t; renderT.n++; } }; }
const stat = (a) => { const b = [...a].sort((x, y) => x - y), q = (k) => b[Math.min(b.length - 1, Math.floor(b.length * k))] || 0; return { n: b.length, fpsMed: +(1000 / (q(0.5) || 1)).toFixed(1), fpsP1: +(1000 / (q(0.99) || 1)).toFixed(1), dtMax: +q(1).toFixed(0), over50: b.filter((x) => x > 50).length }; };

// 1. de opstart: wat staat er 10 s na game-started nog open
await sleep(10000);
out.opstart = { gameStartedS: +(tStart / 1000).toFixed(1), na10s: rcRow(), marks: window.__loadMarks ? { warmGate: window.__loadMarks.warmGate, warmNear: window.__loadMarks.warmNear } : null };
await sleep(Math.max(0, (O.rustS || 15) * 1000 - 10000));

// 2. de sprong naar Uithuizen, zoals snelreizen: de speler verplaatst, watchJumps (main.js) opent het laadscherm
const place = WPL.worldPlaceLabels(-1e7, -1e7, 1e7, 1e7).find((q) => q.name === (O.plek || 'Uithuizen'));
const rp = map.nearestRoadPoint(place.x, place.y, 400, true, true) || { x: place.x, y: place.y };
out.plek = { naam: place.name, x: Math.round(rp.x), y: Math.round(rp.y) };
out.heapVoorSprong = heap(true);
const RS = S3.roadSyncStats || {};
{ const st = map.store; out.tegelsBijSprong = st ? { resident: st.residentKeys.length, mistRond: st.missing(st.keysAround(rp.x, rp.y, 400)).length } : null; }
const rs0 = { built: RS.built || 0, heavy: RS.heavyBuilt || 0 };
if (p.inVehicle) p.exitVehicle(map, w);
const t0 = performance.now();
p.x = rp.x; p.y = rp.y; p.vx = 0; p.vy = 0; p.vz = 0; p.gz = map.groundHeightAt ? map.groundHeightAt(rp.x, rp.y, 0) || 0 : 0;
let screen = null;
for (let i = 0; i < 40 && !screen; i++) { await sleep(50); screen = document.getElementById('load-screen'); }
out.schermOpenNaMs = screen ? Math.round(performance.now() - t0) : null;
if (!screen) { const LS = await imp('loadscreen'); LS.startLoadScreen(w, { kind: 'travel', x: rp.x, y: rp.y }); screen = document.getElementById('load-screen'); out.schermHandmatig = true; }
const tijdlijn = [];
// wat staat er in de tegelrij (S9c: houdt een rij afbraakstukken de nabije tegels op?)
const qKinds = () => { const k = {}; for (const it of (map.tileQueue && map.tileQueue.items) || []) { const n = (it.label || '-').split(':')[0]; k[n] = (k[n] || 0) + 1; } k.bg = map.bgQueue ? map.bgQueue.items.length : 0; const pl = w.player || {}; const lab = new Set(); for (const it of (map.tileQueue && map.tileQueue.items) || []) { const m = /^add:o?(-?\d+),(-?\d+)/.exec(it.label || ''); if (!m) continue; lab.add(it.label + (map._dropping && map._dropping.has(it.label.slice(4)) ? '!drop' : '') + '@' + it.priority.toFixed(2)); } k.adds = [...lab].slice(0, 8); return k; };
bucket = [];
renderT.ms = 0; renderT.n = 0;
let closedAt = null, nearZeroAt = null, pendZeroAt = null, shotMid = false;
while (performance.now() - t0 < 50000) {
  const el = document.getElementById('load-screen');
  const up = !!el && !el.classList.contains('out');
  const row = rcRow(), t = +((performance.now() - t0) / 1000).toFixed(2);
  if (nearZeroAt == null && row.near === 0 && t > 0.5) nearZeroAt = t;
  const pend = row.r + row.b + row.tiles + row.q + row.pre;
  if (pendZeroAt == null && pend === 0 && t > 0.5) pendZeroAt = t;
  tijdlijn.push({ t, up, ...row, stops: RS.deadlineStops || 0, built: (RS.built || 0) - rs0.built, heavy: (RS.heavyBuilt || 0) - rs0.heavy, frames: bucket ? bucket.length : -1, qk: qKinds() });
  if (!up && closedAt == null) { closedAt = t; out.bijSluiten = { t, ...row }; out.laadFrames = { ...stat(bucket), msTotaal: Math.round(bucket.reduce((a, b) => a + b, 0)), renderMs: Math.round(renderT.ms), renders: renderT.n }; bucket = null; await shot('uithuizen-bij-sluiten'); }
  if (up && !shotMid && t > 6) { shotMid = true; await shot('laadscherm'); }
  if (closedAt != null && t - closedAt >= 15) break;
  await sleep(250);
}
out.laadschermDichtS = closedAt;
out.nearNulS = nearZeroAt;
out.pendNulS = pendZeroAt;
out.na15s = rcRow();
out.wegenGebouwd = { built: (RS.built || 0) - rs0.built, heavy: (RS.heavyBuilt || 0) - rs0.heavy };
out.tijdlijn = tijdlijn.filter((r, i) => i % 2 === 0);
await shot('uithuizen-15s');

// 2b. wat staat er in beeld (grijs blok, S9c taak 4): stralen door een raster over de horizon, per treffer het object en het pand eronder
if (O.probe) {
  const S = window.__scene3d, T = S.THREE, rc = new T.Raycaster();
  const inRing = (x, y, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const hits = [];
  for (let sy = 0.2; sy <= 0.5; sy += 0.05) for (let sx = 0.05; sx <= 0.95; sx += 0.05) {
    rc.setFromCamera(new T.Vector2(sx * 2 - 1, -(sy * 2 - 1)), S.cam);
    const h = rc.intersectObjects(S.scene.children, true).find((q) => q.object.visible !== false && q.object.material && !(q.object.material.transparent && q.object.material.opacity < 0.2) && q.object.material.side !== T.BackSide && !(q.object.material.type === 'ShaderMaterial' && Math.abs(q.distance - 100) < 2));
    if (!h) continue;
    const o = h.object, m = Array.isArray(o.material) ? o.material[0] : o.material;
    let top = o, path = []; while (top && top !== S.scene) { path.push(top.name || top.type); top = top.parent; }
    const px = h.point.x, py = h.point.z;
    const b = map.buildingsNear(px, py, 6).find((q) => q.pts && inRing(px, py, q.pts));
    hits.push({ sx: +sx.toFixed(2), sy: +sy.toFixed(2), d: Math.round(h.distance), y: +h.point.y.toFixed(1), x: Math.round(px), z: Math.round(py), pad: path.slice(0, 4).join('<'), kleur: m && m.color ? m.color.getHexString() : null, map: !!(m && m.map), mtype: m && m.type,
      pand: b ? { osm: b.osm, type: b.type, name: b.name, landmark: !!b.landmark, hidden: S.buildingHidden(b), mesh: S.buildingHas(b) } : null });
  }
  // de hoge panden en de kits rond het plein (het rode flatblok, de Jacobikerk)
  const hoog = map.buildingsNear(p.x, p.y, 130).filter((q) => (q.hm || q.h || 0) > 7 || q.type === 'church').map((q) => { const xs = q.pts.map((v) => v[0]), ys = q.pts.map((v) => v[1]); return { osm: q.osm, type: q.type, name: q.name, h: q.h, hm: q.hm, lv: q.levels, x: Math.round((Math.min(...xs) + Math.max(...xs)) / 2), y: Math.round((Math.min(...ys) + Math.max(...ys)) / 2), w: Math.round(Math.max(...xs) - Math.min(...xs)), l: Math.round(Math.max(...ys) - Math.min(...ys)), hidden: S.buildingHidden(q), mesh: S.buildingHas(q), tile: q.tile || null }; });
  const K = window.__landmarkKits, kits = K && K.list ? K.list.filter((k) => Math.hypot(k.x - p.x, k.y - p.y) < 300).map((k) => ({ kind: k.kind, n: k.name || k.n, x: Math.round(k.x), y: Math.round(k.y), len: k.len, wid: k.wid })) : null;
  out.probeHoog = hoog.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 90); out.probeKits = kits; out.tegelVensters = (window.__tileWindows || []).slice(-12);
  out.probe = { cam: { x: Math.round(S.cam.position.x), y: Math.round(S.cam.position.y), z: Math.round(S.cam.position.z) }, speler: { x: Math.round(p.x), y: Math.round(p.y), hoek: p.angle }, hits };
  await shot('probe');
}

// 3. een rit: in een auto met vaste snelheid over de route die de navigatie van het spel vanaf hier plant (naar het verhaaldoel), zodat de
// auto echte wegen volgt; zonder route een rechte lijn langs plaatsen (de opzet van carRoute in scripts/perf/routes.js)
const SPEED = O.snelheid || 30, RIT_S = O.ritS || 120;
const RT = await imp('routing');
let pts = null;
for (let k = 0; k < 20 && !pts; k++) { const r = RT.getActiveRoute(); const ahead = r ? RT.getRouteAhead(SPEED * RIT_S + 300, r) : null; if (ahead && ahead.length > 3) pts = ahead; else await sleep(500); }
out.ritOverRoute = !!pts;
if (!pts) pts = (O.rit || ['Uithuizen', 'Uithuizermeeden', 'Roodeschool', 'Usquert', 'Warffum']).map((n) => { const q = WPL.worldPlaceLabels(-1e7, -1e7, 1e7, 1e7).find((x) => x.name === n); return q ? [q.x, q.y] : null; }).filter(Boolean);
const len = pts.reduce((L, q, i) => (i ? L + Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), 0);
const at = (s) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === pts.length - 1) { const k = Math.min(1, s / Math.max(l, 1e-6)); return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }; } s -= l; } return null; };
const pt0 = map.nearestRoadPoint(pts[0][0], pts[0][1], 400, true, true);
const v = VEH.spawnVehicleOnRoad(map, pt0.road, false, Math.random, false, false, pt0);
v.road = null; v.speed = 0; v.perfTemp = true;
w.vehicles.push(v);
p.enterVehicle(v, w);
await sleep(1500);
out.ritKm = +(Math.min(len, SPEED * RIT_S) / 1000).toFixed(1);
out.heapVoorRit = heap(true);
out.memVoorRit = MW.memSources();
const tr0 = performance.now();
let driving = true;
const drive = () => {
  if (!driving) return;
  const t = (performance.now() - tr0) / 1000;
  const q = at(Math.min(len, t * SPEED));
  const r = out.ritOverRoute ? null : map.nearestRoadPoint(q.x, q.y, 150, true, true);
  v.x = r ? r.x : q.x; v.y = r ? r.y : q.y; v.angle = q.ang; v.speed = SPEED; v.vx = Math.cos(q.ang) * SPEED; v.vy = Math.sin(q.ang) * SPEED;
  w.camYaw = q.ang;
  requestAnimationFrame(drive);
};
requestAnimationFrame(drive);
bucket = [];
const perDeel = [];
let from = 0;
const heapRij = [];
const shots = new Set([12, 60, RIT_S - 5]);
for (let s = 1; s <= RIT_S; s++) {
  await sleep(1000);
  heapRij.push(heap(false));
  if (shots.has(s)) await shot('rit-' + s + 's');
  if (s % 30 === 0) { perDeel.push(stat(bucket.slice(from))); from = bucket.length; }
}
driving = false;
out.rit = stat(bucket);
out.ritPer30s = perDeel;
bucket = null;
out.heapRit = heapRij.filter((x, i) => i % 10 === 0);
out.heapEindeRitRuw = heapRij[heapRij.length - 1];
out.heapNaRit = heap(true);
out.memNaRit = MW.memSources();
try { out.farlod = window.__scene3d.farLod && window.__scene3d.farLod.stats ? { ...window.__scene3d.farLod.stats } : null; } catch (e) { out.farlod = String(e); }
try { out.batches = window.__scene3d.batches(); } catch (e) { out.batches = String(e); }
// stilstaan: zakt de heap terug als de rit voorbij is?
await sleep(10000);
out.heapNa10sStil = heap(true);
return JSON.stringify({ results: { laadtijd: out } });
