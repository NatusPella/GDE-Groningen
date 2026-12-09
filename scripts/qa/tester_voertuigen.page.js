// Page half van scripts/qa/tester_bugs.mjs --check=voertuigen (kwaliteitsronde 0.70, #1460): elk soort voertuig in het echte spel
// met een nep-controller. Per voertuig: leveren, instappen met Y, de volgcamera, gas, bocht, remmen, uitstappen; daarnaast de
// eerste-persoonscamera, een klap tegen een gevel (schade), de nacht (koplampen), verkeer bij een plek in de stad en een bestelbus op
// LOD-afstand. Meet per rit de beeldtijd, de topsnelheid, de remweg en hoe onrustig de camera is (sprongen per beeld t.o.v. het voertuig).
// Beelden via [capture]. Draait met GDE_MENU_TEST=1 (het spel start zelf Nieuw spel). --opts='{"only":"hatch,klap"}' beperkt de secties.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const TB = window.__tb || {};
const T0 = Date.now();
const EINDE = T0 + ((TB.maxS || 900) - 40) * 1000;
const out = { secties: {}, consoleFouten: [] };
const origErr = console.error.bind(console);
console.error = (...a) => { out.consoleFouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };
window.addEventListener('error', (e) => out.consoleFouten.push('error: ' + (e.message || '').slice(0, 200)));
const cine = await import('/js/cinematics.js');
const OV = await import('/js/ownedvehicles.js');
const FP = await import('/js/firstperson.js');
const S3 = window.__scene3d;

// nep-controller (zoals tester_padalles)
const ORDER = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: ORDER.map(() => ({ pressed: false, touched: false, value: 0 })) };
Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
const hold = (name, on = true) => { const b = pad.buttons[ORDER.indexOf(name)]; b.pressed = on; b.value = on ? 1 : 0; };
const stick = (lx, ly, rx = 0, ry = 0) => { pad.axes = [lx, ly, rx, ry]; };
const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
const tap = async (name, ms = 80) => { hold(name, true); await frames(4); await sleep(ms); hold(name, false); await frames(2); await sleep(60); };
const shot = async (naam) => { await sleep(400); console.log('[capture] ' + naam); await sleep(800); };
const loslaten = () => { stick(0, 0); for (const k of ORDER) hold(k, false); };

// spel starten en filmpjes overslaan
const ss = document.getElementById('start-screen');
for (let i = 0; i < 120; i++) {
  const up = !!ss && ss.classList.contains('visible');
  if (up) { if (window.__menuStart) window.__menuStart('nieuw'); await sleep(2500); if (!ss.classList.contains('visible')) break; } else await sleep(500);
}
for (let i = 0; i < 400; i++) { if (cine.isCinematicActive()) cine.skipCinematic(); await sleep(150); if (i > 60 && !cine.isCinematicActive()) break; }
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 200);
await sleep(2500);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const dag = () => { w.clock = 13.5; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; };
dag();
out.gestart = document.body.classList.contains('game-started');

const tele = (x, y, yaw) => {
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0; p.z = 0;
  if (yaw !== undefined) { w.camYaw = yaw; p.angle = yaw; }
};

async function sectie(naam, ms, fn) {
  if (Date.now() > EINDE) { out.secties[naam] = { overgeslagen: 'tijd op' }; return; }
  const r = {}; out.secties[naam] = r;
  const tot = Math.min(Date.now() + ms, EINDE);
  const limiet = sleep(Math.max(1000, tot - Date.now())).then(() => 'tijdslimiet');
  const e0 = out.consoleFouten.length;
  try { const x = await Promise.race([fn(r, tot).then(() => 'klaar'), limiet]); if (x === 'tijdslimiet') r.tijdslimiet = true; }
  catch (e) { r.fout = String(e && e.stack || e).slice(0, 400); }
  if (out.consoleFouten.length > e0) r.consoleFouten = out.consoleFouten.slice(e0, e0 + 5);
  loslaten();
  try { FP.setFirstPerson(w, false); } catch { /* weg */ }
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
  dag();
}

// meter: beeldtijden en camera-onrust (de sprong van de camera t.o.v. het voertuig per beeld)
function startMeter() {
  const m = { ft: [], camJump: 0, camJumps: 0, n: 0, vMax: 0, stop: false };
  let prev = null; let last = performance.now();
  const step = () => {
    if (m.stop) return;
    const now = performance.now(); m.ft.push(now - last); last = now; m.n++;
    const v = p.inVehicle;
    if (v) {
      m.vMax = Math.max(m.vMax, Math.abs(v.speed || 0));
      const c = S3.cam.position; // three: y omhoog, z = wereld-y
      const rel = [c.x - v.x, c.z - v.y, c.y];
      if (prev) { const d = Math.hypot(rel[0] - prev[0], rel[1] - prev[1], rel[2] - prev[2]); m.camJump = Math.max(m.camJump, d); if (d > 0.6) m.camJumps++; }
      prev = rel;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  m.klaar = () => {
    m.stop = true;
    const s = [...m.ft].sort((a, b) => a - b); const q = (f) => s.length ? +s[Math.min(s.length - 1, Math.floor(f * s.length))].toFixed(1) : null;
    return { beelden: m.n, ftMediaan: q(0.5), ftP95: q(0.95), ftMax: q(0.999), haperingen50ms: m.ft.filter((x) => x > 50).length, vMax: +m.vMax.toFixed(1), camSprongMax: +m.camJump.toFixed(2), camSprongen: m.camJumps };
  };
  return m;
}

async function leverEnStapIn(r, id, plek, viaPad = true) {
  if (plek) { tele(plek[0], plek[1], plek[2]); await sleep(3500); }
  const voor = new Set(w.vehicles || []);
  let res = OV.deliverOwnedVehicle(w, id, { here: true });
  const pogingen = [[40, 0], [0, 40], [-40, 0], [0, -40], [90, 30], [-90, -30]];
  for (const [dx, dy] of pogingen) { if (res && res.ok) break; tele(p.x + dx, p.y + dy); await sleep(2200); res = OV.deliverOwnedVehicle(w, id, { here: true }); }
  r.levering = res && res.text;
  await sleep(900);
  // het geleverde voertuig: nieuw in de lijst (of anders het dichtstbijzijnde zonder bestuurder)
  const nieuw = (w.vehicles || []).filter((x) => x && !voor.has(x) && Number.isFinite(x.x));
  const v = nieuw[0] || (w.vehicles || []).filter((x) => x && Number.isFinite(x.x) && !x.driver && !x.wrecked && Math.hypot(x.x - p.x, x.y - p.y) < 30)
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (!v) { r.opmerking = 'geen voertuig geleverd'; return null; }
  r.model = v.model && v.model.name;
  r.geleverdOpDistM = +Math.hypot(v.x - p.x, v.y - p.y).toFixed(1);
  // naast het voertuig gaan staan en met Y instappen (zoals een speler)
  const off = (v.halfWid || 1) + 1.2;
  p.x = v.x + Math.cos(v.angle + Math.PI / 2) * off; p.y = v.y + Math.sin(v.angle + Math.PI / 2) * off; p.vx = 0; p.vy = 0;
  w.camYaw = v.angle; await sleep(1200);
  const t = performance.now();
  if (viaPad) { await tap('y', 150); for (let i = 0; i < 60 && !p.inVehicle; i++) await sleep(100); }
  if (p.inVehicle && p.inVehicle !== v) { r.yPakteAnder = p.inVehicle.model && p.inVehicle.model.name; try { p.exitVehicle(map, w); } catch { /* weg */ } await sleep(600); }
  if (!p.inVehicle) { if (!r.yPakteAnder) r.yWerkteNiet = true; p.enterVehicle(v, w); await sleep(300); }
  r.instapMs = Math.round(performance.now() - t);
  r.ingestapt = p.inVehicle === v;
  return p.inVehicle ? p.inVehicle : null;
}

async function rit(r, naam, { gasMs = 5000, heli = false } = {}) {
  const v = p.inVehicle; if (!v) return;
  await sleep(1500);
  await shot('vt-' + naam + '-volgcam');
  const h0 = v.health;
  const x0 = v.x, y0 = v.y;
  const m = startMeter();
  if (heli) { hold('rt'); await sleep(4000); }
  hold('rt'); stick(0, heli ? -1 : 0); await sleep(gasMs);
  await shot('vt-' + naam + '-rijden');
  stick(0.8, heli ? -1 : 0); await sleep(1600);
  await shot('vt-' + naam + '-bocht');
  stick(0, 0); hold('rt', false);
  const vRem = Math.abs(v.speed || 0); const xr = v.x, yr = v.y; const tr = performance.now();
  hold('lt'); for (let i = 0; i < 60 && Math.abs(v.speed || 0) > 0.3; i++) await sleep(100); hold('lt', false);
  r.remweg = { vanaf: +vRem.toFixed(1), meter: +Math.hypot(v.x - xr, v.y - yr).toFixed(1), s: +((performance.now() - tr) / 1000).toFixed(1) };
  Object.assign(r, m.klaar());
  r.afstand = +Math.hypot(v.x - x0, v.y - y0).toFixed(1);
  r.schade = +(h0 - v.health).toFixed(1);
  if (heli) { hold('lt'); await sleep(8000); hold('lt', false); }
  for (let i = 0; i < 20 && p.inVehicle && Math.abs(p.inVehicle.speed || 0) > 0.6; i++) await sleep(300);
  await tap('y', 120); for (let i = 0; i < 30 && p.inVehicle; i++) await sleep(100);
  r.uitgestapt = !p.inVehicle;
  await sleep(1200);
  await shot('vt-' + naam + '-uit');
}

const STAD = [223, -36, 0];
const VOERTUIGEN = [
  { naam: 'hatch', id: 'mug', plek: STAD },
  { naam: 'sport', id: 'raket', plek: STAD },
  { naam: 'bestelbus', id: 'klusbus', plek: STAD },
  { naam: 'motor', id: 'stormvogel', plek: STAD },
  { naam: 'fiets', id: 'stadsfiets', plek: STAD },
  { naam: 'scooter', id: 'snorscooter', plek: STAD },
  { naam: 'trekker', id: 'trekker', plek: STAD },
  { naam: 'bus', id: 'stadsbus', plek: STAD },
  { naam: 'heli', id: 'wiekenwubbo', plek: STAD, heli: true },
];
const alleen = TB.only ? String(TB.only).split(',') : null;
// nulmeting: te voet op dezelfde plek (zegt hoeveel van de beeldtijd de machine zelf is)
await sectie('nulmeting te voet', 30000, async (r) => { tele(STAD[0], STAD[1], 0); await sleep(6000); const m = startMeter(); await sleep(8000); Object.assign(r, m.klaar()); });
for (const vt of VOERTUIGEN) {
  if (alleen && !alleen.includes(vt.naam)) continue;
  await sectie('rit > ' + vt.naam, 70000, async (r) => { const v = await leverEnStapIn(r, vt.id, vt.plek); if (v) await rit(r, vt.naam, { heli: vt.heli }); });
}

// boot: bij de eerste jachthaven
if (!alleen || alleen.includes('boot')) await sectie('rit > boot', 70000, async (r) => {
  let m = null; try { m = (await (await fetch('/marinas.json')).json()).marinas[0]; } catch { /* weg */ }
  if (!m) { r.opmerking = 'geen jachthaven'; return; }
  const v = await leverEnStapIn(r, 'speedboot', [m.x + 4, m.y, 0]);
  if (v) await rit(r, 'boot', { gasMs: 4000 });
});

// eerste persoon in de auto
if (!alleen || alleen.includes('fp')) await sectie('eerste persoon', 50000, async (r) => {
  const v = await leverEnStapIn(r, 'kanselier', STAD); if (!v) return;
  await sleep(800);
  r.fpAan = FP.toggleFirstPerson(w); await sleep(1200);
  await shot('vt-fp-sedan-stil');
  hold('rt'); await sleep(3000); stick(0.6, 0); await sleep(900);
  await shot('vt-fp-sedan-bocht');
  loslaten(); hold('lt'); await sleep(2500); hold('lt', false);
  FP.setFirstPerson(w, false);
});

// klap tegen een gevel: vol gas rechtdoor, kijk naar schade, vervorming en wat de camera doet
if (!alleen || alleen.includes('klap')) await sectie('klap', 60000, async (r) => {
  const v = await leverEnStapIn(r, 'statig', STAD); if (!v) return;
  const h0 = v.health; const m = startMeter();
  let vPiek = 0, botsing = null; hold('rt');
  for (let i = 0; i < 120; i++) {
    await sleep(100); const s = Math.abs(v.speed || 0);
    if (s > vPiek) vPiek = s;
    if (vPiek > 8 && s < vPiek * 0.4 && !botsing) { botsing = { na: i / 10, van: +vPiek.toFixed(1), naar: +s.toFixed(1) }; break; }
  }
  hold('rt', false);
  r.botsing = botsing; r.health = { voor: h0, na: +v.health.toFixed(1) };
  Object.assign(r, m.klaar());
  await sleep(600);
  await shot('vt-klap-na');
  for (let k = 0; k < 3; k++) { stick(0, 0); hold('lt'); await sleep(1500); hold('lt', false); hold('rt'); await sleep(2500); hold('rt', false); }
  r.healthNa4 = +v.health.toFixed(1); r.wrak = !!v.wrecked;
  await shot('vt-klap-4x');
});

// nacht: koplampen en achterlichten
if (!alleen || alleen.includes('nacht')) await sectie('nacht', 50000, async (r) => {
  const v = await leverEnStapIn(r, 'regent', STAD); if (!v) return;
  w.clock = 23.2; await sleep(2500);
  hold('rt'); await sleep(2500); hold('rt', false);
  await shot('vt-nacht-volgcam');
  hold('lt'); await sleep(1500);
  await shot('vt-nacht-remlicht');
  hold('lt', false);
  r.clock = w.clock;
});

// verkeer bij de plek in de stad: hoeveel AI-auto's, overlap, beeld vanaf de stoep
if (!alleen || alleen.includes('verkeer')) await sectie('verkeer', 60000, async (r) => {
  tele(STAD[0], STAD[1], 0); await sleep(15000);
  const ai = () => (w.vehicles || []).filter((v) => v && !v.parked && v.driver !== 'player' && !v.isBoat && Number.isFinite(v.x));
  const dicht = () => ai().filter((v) => Math.hypot(v.x - p.x, v.y - p.y) < 120);
  r.aiTotaal = ai().length; r.aiBinnen120 = dicht().length;
  r.geparkeerdBinnen120 = (w.vehicles || []).filter((v) => v && v.parked && Math.hypot(v.x - p.x, v.y - p.y) < 120).length;
  r.rijdendBinnen120 = dicht().filter((v) => Math.abs(v.speed || 0) > 0.5).length;
  let overlap = 0; const stil = new Map();
  for (let i = 0; i < 40; i++) {
    const a = dicht();
    for (let j = 0; j < a.length; j++) for (let k = j + 1; k < a.length; k++) if (Math.hypot(a[j].x - a[k].x, a[j].y - a[k].y) < 1.6) overlap++;
    for (const v of a) stil.set(v.id, (stil.get(v.id) || 0) + (Math.abs(v.speed || 0) < 0.2 ? 1 : 0));
    await sleep(500);
  }
  r.overlapMetingen = overlap; r.langStil = [...stil.values()].filter((n) => n >= 38).length;
  const auto = dicht().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  if (auto) w.camYaw = Math.atan2(auto.y - p.y, auto.x - p.x);
  await sleep(1200);
  await shot('vt-verkeer-stoep');
});

// LOD: dezelfde bestelbus op 6, 40, 80 en 140 m
if (!alleen || alleen.includes('lod')) await sectie('lod', 60000, async (r) => {
  const v = await leverEnStapIn(r, 'pakezel', STAD); if (!v) return;
  p.exitVehicle(map, w); await sleep(500);
  for (const d of [6, 40, 80, 140]) {
    const a = v.angle + 0.6;
    tele(v.x + Math.cos(a) * d, v.y + Math.sin(a) * d, a + Math.PI);
    await sleep(2500);
    await shot('vt-lod-' + d + 'm');
  }
});

// een rit met hoge snelheid door de stad: haperingen en hoeveel voertuigmeshes er per halve seconde bij komen
if (!alleen || alleen.includes('snel')) await sectie('snel', 70000, async (r) => {
  const v = await leverEnStapIn(r, 'raket', STAD); if (!v) return;
  const meshes = () => { try { return S3.actors().vehicles.size; } catch { return -1; } };
  const m = startMeter(); const groei = []; let vorig = meshes();
  hold('rt');
  for (let i = 0; i < 20; i++) { await sleep(500); const n = meshes(); groei.push(n - vorig); vorig = n; if (i === 10) await shot('vt-snel-midden'); }
  hold('rt', false);
  Object.assign(r, m.klaar());
  r.meshGroeiPerHalveS = groei; r.schade = +(100 - v.health).toFixed(1);
});

// trein besturen (machinist): instappen bij een stilstaande trein, cabine, optrekken, remmen, uitstappen
if (!alleen || alleen.includes('trein')) await sectie('trein', 150000, async (r) => {
  const RW = await import('/js/railway.js'); const TD = await import('/js/traindrive.js');
  let t = null;
  for (let i = 0; i < 90 && !t; i++) { t = (RW.getTrains() || []).find((x) => (x.state === 'dwell' || x.state === 'parked') && x.cars && x.cars[0] && !(x.route && x.route.stops && x.route.stops[x.target] && x.route.stops[x.target].offmap)); if (!t) await sleep(1000); }
  if (!t) { r.opmerking = 'geen stilstaande trein'; return; }
  let gevonden = null;
  zoek: for (const c of [t.cars[0], t.cars[t.cars.length - 1]]) for (let dx = -18; dx <= 18; dx += 3) for (let dy = -18; dy <= 18; dy += 3) {
    tele(c.x + dx, c.y + dy); await frames(2);
    const pr = TD.trainPrompt(w); if (pr && /^trein-/.test(pr.id)) { gevonden = [c.x + dx, c.y + dy]; break zoek; }
  }
  if (!gevonden) { r.opmerking = 'geen treinprompt gevonden'; return; }
  await sleep(1500);
  await tap('y', 150); await sleep(1500);
  r.instappen = !!w.trainDriving;
  if (!r.instappen) return;
  await shot('vt-trein-cabine');
  const m = startMeter();
  hold('rt'); await sleep(6000); hold('rt', false);
  r.snelheid = +(w.trainDriving.v || 0).toFixed(1);
  await shot('vt-trein-rijden');
  hold('lt'); await sleep(6000); hold('lt', false);
  Object.assign(r, m.klaar());
  for (let i = 0; i < 4 && w.trainDriving; i++) { await tap('y', 150); await sleep(900); hold('lt'); await sleep(1500); hold('lt', false); }
  r.uitgestapt = !w.trainDriving;
  if (w.trainDriving) TD.quitTrainDrive(w);
});

clearInterval(skipper);
out.duurS = Math.round((Date.now() - T0) / 1000);
return JSON.stringify({ results: out });
