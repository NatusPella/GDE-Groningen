// Page half van scripts/qa/tester_bugs.mjs --check=reizen (kwaliteitsronde 0.70, #1460): de twee mogelijke softlocks van het
// reispakket in het echte spel. (1) boot: een speedboot aan de eerste jachthaven, instappen zoals een speler (naast de boot, E),
// 4 s vol gas, stoppen en E: stapt de speler uit, of start E iets anders? (2) M19 Stoom: sprong naar M19, de rit-stap, instappen in
// de museumtrein en de stap afronden (zoals het vangnet of de bot): staat de speler daarna naast de trein of zit hij in de cabine?
// Beelden via [capture]. --opts='{"only":"boot"}' beperkt de secties.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const TB = window.__tb || {};
const out = { secties: {}, consoleFouten: [] };
const origErr = console.error.bind(console);
console.error = (...a) => { out.consoleFouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };
const cine = await import('/js/cinematics.js');
const OV = await import('/js/ownedvehicles.js');
const ACT = await import('/js/activities.js');
const RW = await import('/js/railway.js');
const TD = await import('/js/traindrive.js');
const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
// toetsen zoals een speler: keydown, een paar beelden, keyup
const key = async (k, ms = 90) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: 'Key' + k.toUpperCase(), bubbles: true }));
  await frames(3); await sleep(ms);
  window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase(), bubbles: true }));
  await frames(2); await sleep(60);
};
const down = (k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: 'Key' + k.toUpperCase(), bubbles: true }));
const up = (k) => window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code: 'Key' + k.toUpperCase(), bubbles: true }));
const shot = async (naam) => { await sleep(400); console.log('[capture] ' + naam); await sleep(800); };
const msgs = () => (w.messages || []).slice(-4).map((m) => m.text || m.msg || String(m)).join(' | ').slice(0, 300);
const tele = (x, y) => { p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; };

// spel starten en filmpjes overslaan
const ss = document.getElementById('start-screen');
for (let i = 0; i < 120; i++) {
  const upv = !!ss && ss.classList.contains('visible');
  if (upv) { if (window.__menuStart) window.__menuStart('nieuw'); await sleep(2500); if (!ss.classList.contains('visible')) break; } else await sleep(500);
}
for (let i = 0; i < 400; i++) { if (cine.isCinematicActive()) cine.skipCinematic(); await sleep(150); if (i > 60 && !cine.isCinematicActive()) break; }
await sleep(2500);
w.money = Math.max(w.money || 0, 50000);

async function sectie(naam, ms, fn) {
  const r = {}; out.secties[naam] = r;
  const limiet = sleep(ms).then(() => 'tijdslimiet');
  try { const x = await Promise.race([fn(r).then(() => 'klaar'), limiet]); if (x === 'tijdslimiet') r.tijdslimiet = true; }
  catch (e) { r.fout = String(e && e.stack || e).slice(0, 400); }
  for (const k of ['w', 's', 'e']) up(k);
}

const alleen = TB.only ? String(TB.only).split(',') : null;

if (!alleen || alleen.includes('boot')) await sectie('boot', 120000, async (r) => {
  const m = (await (await fetch('/marinas.json')).json()).marinas[0];
  r.haven = { x: m.x, y: m.y, naam: m.name };
  tele(m.x + 4, m.y); await sleep(4000);
  // de speler staat op de kant: zoek een plek op het land naast de haven
  r.waterNaTele = p.water || null;
  if (p.water) { for (const [dx, dy] of [[0, 8], [0, -8], [8, 0], [-8, 0], [0, 15], [0, -15], [15, 0], [-15, 0]]) { tele(m.x + dx, m.y + dy); await sleep(300); p.water = null; p.swimming = false; await sleep(600); if (!p.water) break; } }
  const voor = new Set(w.vehicles || []);
  OV.giveOwnedForTest ? OV.giveOwnedForTest('speedboot') : null;
  let res = OV.deliverOwnedVehicle(w, 'speedboot', { here: true });
  r.levering = res && res.text;
  await sleep(1500);
  const v = (w.vehicles || []).filter((x) => x && !voor.has(x) && x.isBoat)[0]
    || (w.vehicles || []).filter((x) => x && x.isBoat && !x.driver).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (!v) { r.opmerking = 'geen boot'; return; }
  r.boot = { model: v.model && v.model.name, kind: v.model && v.model.kind, x: +v.x.toFixed(1), y: +v.y.toFixed(1), hoek: +v.angle.toFixed(2), afstandHaven: +Math.hypot(v.x - m.x, v.y - m.y).toFixed(1) };
  // naast de boot op de kant en E, zoals een speler
  await shot('reizen-boot-ligplaats');
  const t0 = performance.now();
  for (let i = 0; i < 3 && p.inVehicle !== v; i++) {
    const d = Math.hypot(v.x - p.x, v.y - p.y);
    if (d > 4) { const a = Math.atan2(p.y - v.y, p.x - v.x); tele(v.x + Math.cos(a) * 3, v.y + Math.sin(a) * 3); await sleep(500); }
    await key('e'); await sleep(600);
  }
  r.ingestaptViaE = p.inVehicle === v;
  if (!r.ingestaptViaE) { r.waterVoorInstap = p.water || null; p.enterVehicle(v, w); await sleep(300); }
  r.instapMs = Math.round(performance.now() - t0);
  r.waterInBoot = p.water || null;
  r.activiteitNaInstap = ACT.isActivityActive();
  // 4 s vol gas
  const x0 = v.x, y0 = v.y; let vmax = 0;
  down('w');
  for (let i = 0; i < 40; i++) { await sleep(100); vmax = Math.max(vmax, Math.abs(v.speed || 0)); }
  up('w');
  r.gas = { vmax: +vmax.toFixed(2), afstand: +Math.hypot(v.x - x0, v.y - y0).toFixed(1), opnWater: +(v.openWater ?? -1).toFixed(2) };
  await shot('reizen-boot-gas');
  // terug naar de kant en stoppen
  down('s'); await sleep(1500); up('s'); await sleep(1500);
  r.snelheidVoorE = +Math.abs(v.speed || 0).toFixed(2);
  r.berichtVoorE = msgs();
  await key('e'); await sleep(1200);
  r.naEerste = { inBoot: p.inVehicle === v, activiteit: ACT.isActivityActive(), water: p.water || null, berichten: msgs() };
  await shot('reizen-boot-na-eerste-e');
  if (p.inVehicle) { await key('e'); await sleep(1200); }
  r.naTweede = { inBoot: p.inVehicle === v, activiteit: ACT.isActivityActive(), water: p.water || null, berichten: msgs() };
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
});

if (!alleen || alleen.includes('m19')) await sectie('m19', 200000, async (r) => {
  const S = window.__story;
  r.sprong = S.jump('M19', { start: true });
  for (let i = 0; i < 40 && !(S.mission() && S.mission().phase === 'active'); i++) { if (cine.isCinematicActive()) cine.skipCinematic(); await sleep(500); }
  r.missie = S.mission() && { index: S.mission().index, stage: S.mission().stage, phase: S.mission().phase };
  // de goto-stap af: naar de rit-stap
  for (let i = 0; i < 20 && S.mission() && S.mission().stage < 1; i++) { S.objective(); await sleep(500); if (cine.isCinematicActive()) cine.skipCinematic(); }
  await sleep(3000);
  r.ritStap = S.mission() && { stage: S.mission().stage, phase: S.mission().phase, info: S.mission().stageInfo };
  // de museumtrein bij het perron
  const t = RW.getTrains().filter((q) => q.type === 'stoom' && (q.state === 'parked' || q.state === 'dwell'))
    .sort((a, b) => Math.hypot(a.cars[0].x - p.x, a.cars[0].y - p.y) - Math.hypot(b.cars[0].x - p.x, b.cars[0].y - p.y))[0];
  r.treinen = RW.getTrains().slice(0, 40).map((q) => ({ type: q.type, state: q.state, d: Math.round(Math.hypot(q.cars[0].x - p.x, q.cars[0].y - p.y)) })).filter((q) => q.d < 3000);
  if (!t) { r.opmerking = 'geen museumtrein'; await shot('reizen-m19-geen-trein'); return; }
  r.trein = { afstand: +Math.hypot(t.cars[0].x - p.x, t.cars[0].y - p.y).toFixed(1), state: t.state };
  TD.board(w, { t, cab: 1 });
  await sleep(2500);
  r.inCabine = w.trainDriving === t;
  await shot('reizen-m19-in-cabine');
  // het vangnet / de bot rondt de rit-stap af terwijl de speler in de cabine zit
  S.objective();
  for (let i = 0; i < 30 && cine.isCinematicActive(); i++) { cine.skipCinematic(); await sleep(400); }
  await sleep(3000);
  r.naAfronding = { trainDriving: !!w.trainDriving, missie: S.mission() && S.mission().phase, speler: { x: +p.x.toFixed(1), y: +p.y.toFixed(1) }, afstandTotKop: +Math.hypot(t.cars[0].x - p.x, t.cars[0].y - p.y).toFixed(1), berichten: msgs() };
  await shot('reizen-m19-na-de-rit');
  // kan de speler daarna gewoon lopen?
  const x0 = p.x, y0 = p.y; down('w'); await sleep(1500); up('w');
  r.loopt = +Math.hypot(p.x - x0, p.y - y0).toFixed(1);
});

out.klaar = true;
return JSON.stringify(out);
