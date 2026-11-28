// Zitten (#1400, 28-11): een bankje buiten, een stoel in een café en een kerkbank, gezeten via de echte E-toets en de gewone spelcamera. Een scriptbody
// voor desktop --perf-script (via ui_shots.mjs):
//   node scripts/ui_shots.mjs --sizes=1920x1080 --scenes=scripts/ui/zitten_scenes.js --only=bankje,cafe,kerk --out=<map> --timeout=900
// Uitvoer: '[capture] z<scene>-<naam>' en '[bb] <json>' (welke plek, welke zitplek, of het zitten gelukt is). Samen spelen: alles draait lokaal in een spel.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (nr) => !ONLY.length || ONLY.includes(String(nr));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const log = (o) => console.error('[bb] ' + JSON.stringify(o));
const loading = () => document.querySelector('.ls.on:not(.out)');
const ready = () => window.__debug && window.__debug.world && window.__debug.world.map && document.body.classList.contains('game-started') && !loading();
for (let i = 0; i < 240 && !ready(); i++) { if (!document.body.classList.contains('game-started') && i % 8 === 7) tap('Enter', 'Enter'); await sleep(1000); }
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) await sleep(250);
for (let k = 0; k < 8 && window.__debug.world.paused; k++) { tap(' ', 'Space'); await sleep(700); }
await sleep(3000);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
w.devInvuln = true; D.input.canLock = () => false; if (document.pointerLockElement) document.exitPointerLock();
{ const ss0 = document.querySelector('#start-screen'); if (ss0) ss0.style.display = 'none'; }
const PM = await imp('pausemenu'); const DN = await imp('daynight');
const SS = await imp('sitspots'); const IN = await imp('interiors'); const PARK = await imp('parkplekken'); const BUSY = await imp('busy');
const FACM = await imp('facilities'); const KD = await imp('interiorkinds');
const gh = (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0);
const fix = () => { w.clock = 14; w.wanted = 0; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); };
const houd = setInterval(fix, 400);
let cur = null;
const report = [];
const shot = async (name, wait = 1500) => {
  await sleep(wait); fix();
  const was = window.__capAck || 0;
  console.log('[capture] z' + cur + '-' + name);
  for (let i = 0; i < 600 && (window.__capAck || 0) <= was; i++) await sleep(100);
  await sleep(200);
};
const jump = async (x, y, settle = 5000) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
  for (let i = 0; i < 40 && !loading(); i++) await sleep(100);
  for (let i = 0; i < 450 && loading(); i++) await sleep(100);
  await sleep(settle); p.x = x; p.y = y; p.gz = gh(x, y); fix();
};
const standUp = async () => { if (p.zit) { tap('e', 'KeyE'); await sleep(600); } };
const scene = async (nr, fn) => {
  if (!want(nr)) return;
  cur = nr; console.error('[bb] scene ' + nr);
  const ev = { nr, ok: true };
  try { await fn(ev); } catch (e) { ev.ok = false; ev.fout = String(e && e.stack || e).slice(0, 400); }
  try { await standUp(); PM.closePauseMenu(); } catch (e) { /* niet open */ }
  log(ev); report.push(ev);
};
// naar de zitplek lopen (op de plek ervoor, gedraaid naar de zitplek) en E: dezelfde weg als een speler
const zitOp = async (seat, ev) => {
  const a = seat.ap || { x: seat.x - Math.cos(seat.angle) * 0.9, y: seat.y - Math.sin(seat.angle) * 0.9 };
  p.x = a.x; p.y = a.y; p.vx = p.vy = 0; p.gz = gh(a.x, a.y); p.angle = Math.atan2(seat.y - a.y, seat.x - a.x);
  await sleep(1500); p.x = a.x; p.y = a.y; p.angle = Math.atan2(seat.y - a.y, seat.x - a.x);
  w.sitHurtAt = null; w.sitHp = null; // een gezondheid die de scene zelf zet is geen gevecht
  const PR = await imp('sitactions');
  ev.tip = PR.sitPrompt(w) ? PR.sitPrompt(w).label : null;
  ev.blok = SS.sitBlock(w, p); ev.bezig = BUSY.playerBusy(w).why; ev.hp = w.health;
  tap('e', 'KeyE');
  await sleep(1800);
  ev.zit = !!p.zit; ev.soort = p.zit && p.zit.kind; ev.gezondheid = Math.round(w.health);
};

await scene('bankje', async (ev) => {
  // een bankje in een park (cityprops.js zet ze aan de rand van het Noorderplantsoen), anders een bankje langs een straat
  let seat = null;
  for (const pk of PARK.PARKS) {
    await jump(pk.x, pk.y, 5000);
    for (let t = 0; t < 8 && !seat; t++) { seat = SS.seatsNear(pk.x, pk.y, 90).find((s) => s.kind === 'bench'); if (!seat) await sleep(1500); }
    if (seat) { ev.park = pk.name; break; }
  }
  if (!seat) { ev.ok = false; ev.fout = 'geen bankje gevonden'; return; }
  ev.plek = [Math.round(seat.x), Math.round(seat.y)];
  await zitOp(seat, ev);
  await shot('zit', 2500);
  await standUp(); ev.opgestaan = !p.zit;
  await shot('opgestaan', 1200);
});

const CENTRUM = [-19, 15];
// een pand met een plan: eerst erheen (de tegels en gevels laden), dan het pand dat het dichtst bij (x, y) ligt en voldoet
const pandBij = async (x, y, pred, ev) => {
  await jump(x, y, 5000);
  let near = [];
  for (let t = 0; t < 12; t++) { near = map.buildingsNear(x, y, 80); if (near.filter((b) => b.entrance !== undefined).length > 5) break; await sleep(1500); }
  near = near.slice().sort((a, c) => Math.hypot(a.pts[0][0] - x, a.pts[0][1] - y) - Math.hypot(c.pts[0][0] - x, c.pts[0][1] - y));
  const kinds = {};
  for (const b of near) {
    const rec = IN.planForScene(b); const plan = rec && rec.ok ? rec.plan : null;
    if (plan) kinds[plan.kind + '/' + (plan.sub || '')] = (kinds[plan.kind + '/' + (plan.sub || '')] || 0) + 1;
    if (plan && pred(plan)) { ev.kinds = kinds; return { b, plan }; }
  }
  ev.kinds = kinds; ev.nabij = near.length;
  return null;
};
const binnenZitten = async (ev, hit, soorten) => {
  if (!hit) { ev.ok = false; ev.fout = 'geen pand'; return; }
  const sp = IN.binnenplekInPand(w, hit.b);
  if (!sp) { ev.ok = false; ev.fout = 'geen plek binnen'; return; }
  ev.pand = { kind: hit.plan.kind, sub: hit.plan.sub };
  p.x = sp.x; p.y = sp.y; p.vx = p.vy = 0; p.gz = gh(sp.x, sp.y);
  await sleep(4000); p.x = sp.x; p.y = sp.y;
  let seats = [];
  for (let i = 0; i < 10 && !seats.length; i++) { seats = SS.seatsNear(sp.x, sp.y, 30, { w, b: p }).filter((s) => soorten.includes(s.kind) && !SS.seatBusy(w, s, p)); if (!seats.length) await sleep(800); }
  ev.zitplekken = seats.length;
  if (!seats.length) { ev.ok = false; ev.fout = 'geen vrije zitplek'; return; }
  seats.sort((a, c) => Math.hypot(a.x - sp.x, a.y - sp.y) - Math.hypot(c.x - sp.x, c.y - sp.y));
  await zitOp(seats[0], ev);
};
await scene('cafe', async (ev) => {
  // een café of kroeg uit de faciliteiten, het dichtst bij het centrum
  const rij = FACM.FAC.all.map((f) => ({ f, k: KD.kindOfFacility(f) })).filter((o) => o.k && o.k.kind === 'horeca' && ['cafe', 'kroeg'].includes(o.k.sub) && Number.isFinite(o.f.x))
    .sort((a, c) => Math.hypot(a.f.x - CENTRUM[0], a.f.y - CENTRUM[1]) - Math.hypot(c.f.x - CENTRUM[0], c.f.y - CENTRUM[1]));
  ev.kandidaten = rij.length;
  let hit = null;
  for (const o of rij.slice(0, 6)) { hit = await pandBij(o.f.x, o.f.y, (pl) => pl.kind === 'horeca' && (pl.layout.items || []).some((i) => ['chair', 'stool', 'bench', 'sofa'].includes(i.type)), ev); if (hit) { ev.naam = o.f.name || ''; break; } }
  await binnenZitten(ev, hit, ['chair', 'stool', 'sofa', 'bench']);
  await shot('zit', 2500);
  await standUp(); ev.opgestaan = !p.zit;
});
await scene('kerk', async (ev) => {
  // een kerk (een gebouw van het type church/cathedral/chapel) het dichtst bij het centrum
  const kerken = map.buildingsNear(CENTRUM[0], CENTRUM[1], 900).filter((b) => /church|cathedral|chapel/.test(b.type || '') && b.pts && b.pts[0])
    .sort((a, c) => Math.hypot(a.pts[0][0] - CENTRUM[0], a.pts[0][1] - CENTRUM[1]) - Math.hypot(c.pts[0][0] - CENTRUM[0], c.pts[0][1] - CENTRUM[1]));
  ev.kerken = kerken.length;
  let hit = null;
  for (const b of kerken.slice(0, 5)) { hit = await pandBij(b.pts[0][0], b.pts[0][1], (pl) => pl.kind === 'kerk' && (pl.layout.items || []).some((i) => i.type === 'pew'), ev); if (hit) break; }
  await binnenZitten(ev, hit, ['pew', 'bench', 'chair']);
  await shot('zit', 2500);
  await standUp(); ev.opgestaan = !p.zit;
});
clearInterval(skipper); clearInterval(houd);
return JSON.stringify(report);
