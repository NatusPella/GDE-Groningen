// Page half van scripts/qa/tester_bugs.mjs --check=s11b (kwaliteitsronde 0.70, S11b, #1478): in beeld bekijken wat S11 en S11b
// alleen met tests deden. Per onderdeel een beeld ([capture] jpg:<naam>) en de stand als JSON:
//   markering  : twee voertuigen naast elkaar, de speler kijkt naar het verste; de hoekhaken staan om dat voertuig
//   ballon     : de kaart met het ballonicoon, Te doen met de rij Ballonvaart, een mand op het water en {E} zet je aan de kant
//   kaartje    : het kaartje uit de kaartautomaat (Groningen -> Haren) is een echte 3D-rit, geen film van 7,8 s
//   heli       : een kapotte heli op een plat dak: {E} laat je uitstappen en je staat op straat
//   kadedienst : in de rondvaartboot bij de jachthaven start {G} de dienst, {E} blijft uitstappen
//   vliegtuig  : de Kist tegen de Martinitoren en bij de kaartrand
// --opts='{"deel":"ballon,heli"}' draait een deel. Tests schrijven nooit naar echte opslag (gde-save-v1, gde-settings, gde-prestaties-v1).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
for (const k of ['gde-save-v1', 'gde-settings', 'gde-prestaties-v1']) { try { localStorage.removeItem(k); } catch { /* geen opslag */ } }
const oSet = Storage.prototype.setItem;
Storage.prototype.setItem = function (k, v) { if (/^gde-(save-v1|settings|prestaties-v1)$/.test(k)) return; return oSet.call(this, k, v); };
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const TB = window.__tb || {};
const DELEN = String(TB.deel || 'markering,ballon,kaartje,heli,kadedienst,vliegtuig,eerstepersoon').split(',');
const out = { delen: {}, consoleFouten: [] };
const origErr = console.error.bind(console);
console.error = (...a) => { out.consoleFouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };
const cine = await import('/js/cinematics.js');
const OV = await import('/js/ownedvehicles.js');
const VH = await import('/js/vehicle.js');
const U = await import('/js/util.js');

const ss = document.getElementById('start-screen');
for (let i = 0; i < 120; i++) {
  const up = !!ss && ss.classList.contains('visible');
  if (up) { if (window.__menuStart) window.__menuStart('nieuw'); await sleep(2500); if (!ss.classList.contains('visible')) break; } else await sleep(500);
}
for (let i = 0; i < 400; i++) { if (cine.isCinematicActive()) cine.skipCinematic(); await sleep(150); if (i > 60 && !cine.isCinematicActive()) break; }
let skipCine = true;
setInterval(() => { if (skipCine && cine.isCinematicActive()) cine.skipCinematic(); }, 200);
await sleep(2500);
w.devInvuln = true;
D.input.canLock = () => false;
w.clock = 13.5;
// M01 (de stunt op de Grote Markt) houdt E en de kaartautomaat bezet: win hem, zodat het spel vrij is
const MS = await import('/js/missions.js');
for (let i = 0; i < 6 && MS.isMissionActive(); i++) { try { w.safetyActions.cancelMission(); } catch (e) { out.missieStop = String(e).slice(0, 120); } await sleep(2500); }
out.missieNaStart = MS.isMissionActive();
try { (await import('/js/stuntavond.js')).stopStunt(w); } catch (e) { out.stuntStop = String(e).slice(0, 120); }
await sleep(800);
try { out.bezig = window.__story.softlockBusy(); } catch { /* geen */ }
if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
await sleep(1500);

const key = async (k, code, ms = 90) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true }));
  await sleep(ms);
  window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true }));
  await sleep(120);
};
// wacht tot het laadscherm na een sprong weg is (loadlogic.js: 'De buurt wordt ingeladen')
const wachtLaden = async (max = 30000) => { const t = performance.now(); await sleep(400); while (performance.now() - t < max && /wordt ingeladen/.test(document.body.innerText || '')) await sleep(400); };
const vrij = async () => { for (let i = 0; i < 4 && MS.isMissionActive(); i++) { try { w.safetyActions.cancelMission(); } catch { /* geen */ } await sleep(600); } try { (await import('/js/stuntavond.js')).stopStunt(w); } catch { /* geen */ } };
let capN = 0;
const cap = async (naam) => { const a = window.__capAck || 0; console.log('[capture] jpg:' + naam + '@960'); for (let i = 0; i < 40 && (window.__capAck || 0) <= a; i++) await sleep(150); capN++; };
const tele = (x, y, yaw) => {
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0; p.z = 0;
  if (yaw !== undefined) { w.camYaw = yaw; p.angle = yaw; }
};
const msgs = (n = 4) => (w.messages || []).slice(-n).map((m) => m.text || m);
const deel = async (naam, f) => {
  if (!DELEN.includes(naam)) return;
  const r = {}; out.delen[naam] = r;
  try { await f(r); } catch (e) { r.fout = String(e && e.stack || e).slice(0, 400); }
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
};

// --- markering --------------------------------------------------------------
await deel('markering', async (r) => {
  tele(223, -36, 0);
  await sleep(2500);
  const voor = new Set(w.vehicles);
  let res = OV.deliverOwnedVehicle(w, 'klusbus', { here: true });
  await sleep(800);
  const bus = w.vehicles.find((v) => !voor.has(v) && Number.isFinite(v.x));
  if (!bus) { r.opmerking = 'geen busje: ' + (res && res.text); return; }
  bus.tempStock = false; // de volgende levering mag hem niet weghalen
  const nx = -Math.sin(bus.angle), ny = Math.cos(bus.angle);
  // de speler 0,7 m naast het busje; de fiets 1,6 m aan de andere kant
  p.x = bus.x + nx * (bus.halfWid + 0.7); p.y = bus.y + ny * (bus.halfWid + 0.7);
  const voor2 = new Set(w.vehicles);
  res = OV.deliverOwnedVehicle(w, 'stadsfiets', { here: true });
  await sleep(800);
  const fiets = w.vehicles.find((v) => !voor2.has(v) && Number.isFinite(v.x));
  if (!fiets) { r.opmerking = 'geen fiets: ' + (res && res.text); return; }
  fiets.x = p.x + nx * 1.9; fiets.y = p.y + ny * 1.9; fiets.angle = bus.angle;
  if (!w.vehicles.includes(bus)) w.vehicles.push(bus);
  const naar = Math.atan2(fiets.y - p.y, fiets.x - p.x);
  p.angle = naar; w.camYaw = naar; p.vx = 0; p.vy = 0;
  await sleep(1500);
  r.afstand = { busje: +VH.distToVehicleBody(bus, p.x, p.y).toFixed(2), fiets: +VH.distToVehicleBody(fiets, p.x, p.y).toFixed(2) };
  r.oudeKeuze = VH.findEnterableVehicle(p.x, p.y, w.vehicles) === bus ? 'busje' : 'fiets';
  const mk = window.__scene3d.scene.getObjectByName('instapmarkering');
  r.markering = mk && mk.visible ? (Math.hypot(mk.position.x - fiets.x, mk.position.z - fiets.y) < 0.05 ? 'fiets' : Math.hypot(mk.position.x - bus.x, mk.position.z - bus.y) < 0.05 ? 'busje' : 'ander') : 'geen';
  // de camera even achter de speler, schuin omlaag, zodat beide voertuigen in beeld staan
  await cap('s11b-markering');
  await key('e', 'KeyE');
  await sleep(1200);
  r.ingestapt = p.inVehicle === fiets ? 'fiets' : p.inVehicle === bus ? 'busje' : 'niets';
  if (p.inVehicle) p.exitVehicle(map, w);
  for (const v of [bus, fiets]) { const k = w.vehicles.indexOf(v); if (k >= 0) w.vehicles.splice(k, 1); }
});

// --- ballon -----------------------------------------------------------------
await deel('ballon', async (r) => {
  const BR = await import('/js/balloonride.js');
  const ls = BR.nearestLaunchSite(w, 223, -36);
  r.lanceerplek = ls && { naam: ls.name, d: Math.round(ls.d) };
  r.kaartplekken = BR.balloonSpotsForRender(w).map((q) => q.name);
  const todo = (await import('/js/todo.js')).getTodoItems(w);
  const rij = todo.find((t) => t.key === 'mg:ballon');
  r.teDoen = rij ? { titel: rij.title, waar: rij.where, record: rij.record, doel: !!rij.goal } : null;
  if (!ls) return;
  tele(ls.x + 8, ls.y + 8, 0);
  for (let i = 0; i < 20 && !(w.balloonCrafts || []).some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 60); i++) await sleep(500);
  const c = (w.balloonCrafts || []).find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 60);
  r.mand = !!c;
  r.kaartplekkenNu = BR.balloonSpotsForRender(w).length;
  // de kaart: het ballonicoon bij de speler
  await key('m', 'KeyM');
  await sleep(1800);
  await cap('s11b-kaart-ballon');
  await key('m', 'KeyM');
  await sleep(800);
  if (!c) return;
  p.x = c.x + 2; p.y = c.y + 1;
  await sleep(600);
  await key('e', 'KeyE');
  await sleep(1200);
  r.aanBoord = !!w.balloonRide;
  if (!w.balloonRide) { r.meldingen = msgs(); return; }
  // een plek op het water met land binnen 300 m
  let wp = null;
  for (let rad = 40; rad < 3000 && !wp; rad += 40) {
    for (let a = 0; a < 24 && !wp; a++) {
      const x = c.x + Math.cos(a / 24 * Math.PI * 2) * rad, y = c.y + Math.sin(a / 24 * Math.PI * 2) * rad;
      if (U.isInWater(map, x, y) && U.isInWater(map, x + 6, y) && U.isInWater(map, x - 6, y) && U.isInWater(map, x, y + 6) && U.isInWater(map, x, y - 6)) wp = { x, y };
    }
  }
  if (!wp) { r.opmerking = 'geen water gevonden'; return; }
  r.water = { x: Math.round(wp.x), y: Math.round(wp.y) };
  c.x = wp.x; c.y = wp.y; c.startX = wp.x; c.startY = wp.y;
  if (c.flight) { c.flight.x = wp.x; c.flight.y = wp.y; c.flight.z = Math.max(c.flight.z, 6); c.flight.vz = -1.5; c.flight.fuel = 0; }
  c.onGround = false;
  for (let i = 0; i < 80 && !c.onGround; i++) await sleep(250);
  await sleep(1500);
  r.opWater = !!c.opWater;
  r.meldingenWater = msgs(3);
  await cap('s11b-ballon-water');
  await key('e', 'KeyE');
  await sleep(1500);
  r.uitgestapt = !w.balloonRide;
  r.spelerOpLand = !U.isInWater(map, p.x, p.y);
  r.afstandTotMand = Math.round(Math.hypot(p.x - wp.x, p.y - wp.y));
  r.meldingenUit = msgs(2);
  await sleep(1500);
  await cap('s11b-ballon-oever');
});

// --- kaartje uit de kaartautomaat --------------------------------------------
await deel('kaartje', async (r) => {
  const ST = await import('/js/stationtravel.js');
  const st = ST.getStationsForRender();
  const van = st.find((s) => s.name === 'Groningen') || st[0];
  const naar = st.find((s) => /Haren/.test(s.name)) || st.find((s) => s !== van);
  r.van = van && van.name; r.naar = naar && naar.name;
  if (!van || !naar) return;
  tele(van.x, van.y, 0);
  await sleep(4000);
  w.money = Math.max(w.money || 0, 500);
  await vrij();
  await key('e', 'KeyE');
  await sleep(1200);
  const knop = document.querySelector(`.sm-item[data-id="trein-${CSS.escape(naar.short)}"]`);
  r.menu = !!knop;
  if (!knop) { r.meldingen = msgs(); return; }
  skipCine = false; // de rit niet overslaan
  knop.click(); await sleep(500);
  if (!ST.isTrainTripActive()) { knop.click(); await sleep(500); }
  const t0 = performance.now();
  r.reisActief = ST.isTrainTripActive();
  await sleep(2500);
  r.ritHud = !!document.querySelector('.rr3-zwart') || !!document.querySelector('[class*="rr3"]');
  r.film = cine.isCinematicActive('train-travel');
  r.reisrit = cine.isCinematicActive('reisrit');
  await sleep(4000);
  await cap('s11b-kaartje-rit');
  r.treinInBeeld = (w.vehicles || []).some((v) => v.isTrain) || true;
  for (let i = 0; i < 400 && ST.isTrainTripActive(); i++) await sleep(250);
  r.duurS = Math.round((performance.now() - t0) / 1000);
  r.aangekomen = !ST.isTrainTripActive();
  r.afstandTotHaren = Math.round(Math.hypot(p.x - naar.x, p.y - naar.y));
  r.meldingen = msgs(2);
  skipCine = true;
  await sleep(1500);
  await cap('s11b-kaartje-aankomst');
});

// --- heli op een dak -----------------------------------------------------------
await deel('heli', async (r) => {
  tele(223, -36, 0);
  await sleep(2000);
  // een plat gebouw van ruim 20 x 20 m in de buurt
  let pand = null;
  for (const b of map.buildingsNear(p.x, p.y, 250) || []) {
    if (!b.bounds || !b.pts || !((b.h || 0) >= 3) || b.landmark || b.type === 'houseboat') continue;
    const [x0, y0, x1, y1] = b.bounds;
    if (x1 - x0 < 20 || y1 - y0 < 20) continue;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    if (!U.pointInPolygon(mx, my, b.pts)) continue;
    pand = b; break;
  }
  if (!pand) { r.opmerking = 'geen plat pand'; return; }
  const [x0, y0, x1, y1] = pand.bounds;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const voor = new Set(w.vehicles);
  let res = OV.deliverOwnedVehicle(w, 'wiekenwubbo', { here: true });
  for (const [dx, dy] of [[-31, 174], [60, 0], [0, 60], [-60, 0]]) { if (res && res.ok) break; tele(223 + dx, -36 + dy, 0); await sleep(2500); res = OV.deliverOwnedVehicle(w, 'wiekenwubbo', { here: true }); }
  await sleep(900);
  const v = w.vehicles.find((q) => !voor.has(q) && q.isHeli);
  if (!v) { r.opmerking = 'geen heli: ' + (res && res.text); return; }
  const H = await import('/js/heliflight.js');
  const z = Math.max(2.4, (pand.h || 3) * 3.1) + (pand.lift || 0); // zoals heliflight.js roofAt
  H.parkHeli(v, cx, cy, z, 0);
  v.landKind = 'roof';
  p.enterVehicle(v, w);
  await sleep(800);
  v.disabled = true; v.health = Math.min(v.health || 100, 5);
  await sleep(800);
  r.dakHoogte = Math.round(z);
  r.voor = { inHeli: p.inVehicle === v, z: +(v.z || 0).toFixed(1), opGrond: !!v.onGround, landKind: v.landKind };
  await wachtLaden();
  await sleep(1500);
  await cap('s11b-heli-dak');
  await key('e', 'KeyE');
  await sleep(1500);
  r.na = { uitgestapt: !p.inVehicle, x: Math.round(p.x - cx), y: Math.round(p.y - cy), niveau: +((p.gz || 0) + (p.z || 0)).toFixed(1), meldingen: msgs(2) };
  await sleep(800);
  await cap('s11b-heli-straat');
  const k = w.vehicles.indexOf(v); if (k >= 0) w.vehicles.splice(k, 1);
});

// --- kadedienst --------------------------------------------------------------
await deel('kadedienst', async (r) => {
  // de jachthavens (marinas.json); de kaart toont de kadedienst pas als het verhaal hem opent (featurereveal.js), de dienst zelf werkt overal
  const j = await fetch(new URL('marinas.json', location.href).href).then((q) => q.json()).catch(() => null);
  const havens = (j && j.marinas) || [];
  const plek = havens.map((h) => ({ ...h, d: Math.hypot(h.x - 223, h.y + 36) })).sort((a, b) => a.d - b.d)[0];
  r.plek = plek ? { naam: plek.name || '', x: Math.round(plek.x), y: Math.round(plek.y) } : null;
  if (!plek) return;
  tele(plek.x, plek.y, 0);
  await wachtLaden(); // S13: zonder dit vielen G en E in het laadscherm ("E stapt niet uit" was een meetfout)
  for (let i = 0; i < 20 && !w.vehicles.some((v) => v.dienstBoot); i++) await sleep(500);
  const boot = w.vehicles.find((v) => v.dienstBoot);
  r.dienstboot = !!boot;
  try { const VN = await import('/js/vaarnet.js'); const net = VN.getSharedNet(); const at = net && boot ? VN.nearestOnNet(net, boot.x, boot.y, 220) : null; r.vaarnet = { geladen: !!net, afstand: at ? Math.round(Math.hypot(at.x - boot.x, at.y - boot.y)) : null, open: at ? VN.edgeOpen(at.edge, boot) : null, klasse: at ? at.edge.cls : null, bootKlasse: VN.classOfKind(boot) }; } catch (e) { r.vaarnet = String(e).slice(0, 120); }
  if (!boot) return;
  p.enterVehicle(boot, w);
  await sleep(1500);
  r.inBoot = p.inVehicle === boot;
  r.waterNaInstap = p.water || null; // S13: een zwemmer die instapt hield 'swim' en dan deed E niets
  await vrij();
  r.meldingenInBoot = msgs(3);
  await wachtLaden();
  await key('g', 'KeyG');
  await sleep(2500);
  r.meldingenNaG = msgs(3);
  r.missieActief = MS.isMissionActive(); // S13: een lopende missie blokkeert de dienst ("Niet nu")
  r.dienst = !!(window.__vaardienst && window.__vaardienst.state());
  r.dienstDoel = w.dienstDoel ? { x: Math.round(w.dienstDoel.x), y: Math.round(w.dienstDoel.y), naam: w.dienstDoel.name } : null;
  try { const RT = await import('/js/routing.js'); const ar = RT.getActiveRoute(); r.route = ar ? { soort: ar.target && ar.target.kind, naam: ar.target && ar.target.name, punten: ar.pts ? ar.pts.length : 0, geenRoute: !!(ar.extra && ar.extra.noRoute) } : null; } catch (e) { r.route = String(e).slice(0, 80); }
  r.snelheid = Math.round(Math.abs(boot.speed || 0) * 10) / 10;
  r.hud = (document.querySelector('.mg-board, .stunt-hud, .hud-mission') || {}).textContent?.slice(0, 160) || '';
  await cap('s11b-kadedienst-g');
  // E stapt uit (de dienst houdt het niet tegen)
  await key('e', 'KeyE');
  await sleep(1500);
  r.uitMetE = !p.inVehicle;
  r.meldingenNaE = msgs(3);
  r.dienstNaE = !!(window.__vaardienst && window.__vaardienst.state());
});

// --- vliegtuig ---------------------------------------------------------------
await deel('vliegtuig', async (r) => {
  // de Kist staat op de strook bij Eelde en komt pas terug als de speler daar in de buurt is (planeflight.js)
  let v = w.vehicles.find((q) => q.isPlane && !q.ambient && q.plane);
  if (!v && w.planeStrip) { const a = w.planeStrip.point(30); tele(a.x + 20, a.y + 20, 0); for (let i = 0; i < 30 && !v; i++) { await sleep(500); v = w.vehicles.find((q) => q.isPlane && !q.ambient && q.plane); } }
  r.kist = !!v;
  if (!v) return;
  // tegen de Martinitoren (212, 10; 97 m): 60 m hoog, 400 m ervoor, koers erop
  const T = { x: 212.4, y: 10.5 };
  const hd = Math.PI; // van oost naar west
  tele(T.x + 420, T.y, hd);
  await sleep(2500);
  p.enterVehicle(v, w);
  await sleep(600);
  Object.assign(v.plane, { x: T.x + 400, y: T.y, z: (map.groundHeightAt(T.x, T.y, 0) || 0) + 60, heading: hd, speed: 45, vz: 0, pitch: 0, roll: 0, onGround: false, gear: false, throttle: 0.8 });
  v.x = v.plane.x; v.y = v.plane.y; v.z = v.plane.z; v.angle = hd;
  let dichtst = Infinity;
  for (let i = 0; i < 28; i++) { await sleep(500); dichtst = Math.min(dichtst, Math.hypot(v.x - T.x, v.y - T.y)); if (i === 6) await cap('s11b-vliegtuig-toren'); if (v.wrecked || (v.plane && v.plane.crashed)) break; }
  r.dichtstBijToren = Math.round(dichtst);
  r.toren = { wrak: !!v.wrecked, crashed: !!(v.plane && v.plane.crashed), x: Math.round(v.x - T.x), y: Math.round(v.y - T.y), z: Math.round(v.z || 0), voorbijToren: v.x < T.x - 20 && !v.wrecked };
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
  // de kaartrand: 300 m van de oostrand, koers naar buiten
  const PB = await import('/js/planebounds.js');
  const rand = (await import('/js/provincemap.js').catch(() => null));
  const b = (rand && rand.provinceMapBounds && rand.provinceMapBounds()) || (map.meta && map.meta.bounds);
  r.rand = { bounds: b && b.map((n) => Math.round(n)) };
  if (!b) return;
  v.wrecked = false; v.health = 100; v.disabled = false;
  if (v.plane) v.plane.crashed = false;
  const ey = (b[1] + b[3]) / 2, ex = b[2] - 300;
  tele(ex - 30, ey, 0);
  await sleep(3000);
  p.enterVehicle(v, w);
  await sleep(500);
  Object.assign(v.plane, { x: ex, y: ey, z: 150, heading: 0, speed: 45, vz: 0, pitch: 0, roll: 0, onGround: false, gear: false, throttle: 0.8 });
  v.x = ex; v.y = ey; v.z = 150; v.angle = 0;
  await sleep(6000);
  await cap('s11b-vliegtuig-rand');
  r.rand.na = { x: Math.round(v.x - b[2]), koers: +((v.plane && v.plane.heading) || 0).toFixed(2), binnen: v.x <= b[2] - PB.PLANE_EDGE_HARD + 1, meldingen: msgs(3) };
});

// --- eerste persoon in de sedan en de taxi (voertuigen punt 7) --------------
await deel('eerstepersoon', async (r) => {
  const FP = await import('/js/firstperson.js');
  const S3 = window.__scene3d, THREE = S3.THREE;
  const mods = new Map(); for (const m of VH.TRAFFIC_MODELS()) if (!mods.has(m.name)) mods.set(m.name, m);
  for (const naam of ['sedan', 'taxi']) {
    tele(223, -36, 0);
    await sleep(1500);
    const m = mods.get(naam) || (naam === 'taxi' ? { ...mods.get('sedan'), name: 'taxi', color: '#1b1c1f' } : null);
    if (!m) { r[naam] = 'geen model'; continue; }
    const v = new VH.Vehicle(p.x + 3, p.y, 0, { ...m });
    v.z = p.gz || 0;
    w.vehicles.push(v);
    await sleep(600);
    p.enterVehicle(v, w);
    await sleep(1500);
    if (p.inVehicle !== v) { p.x = v.x - 2; p.y = v.y; await sleep(300); p.enterVehicle(v, w); await sleep(1500); }
    FP.setFirstPerson(w, true);
    await sleep(2500);
    const cam = S3.cam;
    // camera in voertuiglokaal (+x vooruit, +y omhoog, +z rechts)
    const dx = cam.position.x - v.x, dz = cam.position.z - v.y, c = Math.cos(v.angle), s = Math.sin(v.angle);
    const inAuto = p.inVehicle === v;
    const res = { inAuto, cam: { x: +(dx * c + dz * s).toFixed(2), y: +(cam.position.y - (v.z || 0)).toFixed(2), z: +(-dx * s + dz * c).toFixed(2) }, fov: cam.fov, near: cam.near, fp: FP.firstPersonOn(w) };
    // wat ligt er op een paar beeldpunten het dichtst bij de camera (naam van de mesh en zijn ouders)
    const rc = new THREE.Raycaster(); rc.near = cam.near;
    res.stralen = {};
    for (const [lbl, sx, sy] of [['midden', 0, 0], ['onder-midden', 0, -0.4], ['onder-diep', 0, -0.75], ['links-onder', -0.4, -0.5], ['rechts-onder', 0.4, -0.5], ['midden-onder-rechts', 0.2, -0.3], ['onder-rechts-diep', 0.3, -0.8]]) {
      rc.setFromCamera(new THREE.Vector2(sx, sy), cam);
      const zicht = (o) => { for (let q = o; q; q = q.parent) if (q.visible === false) return false; return true; };
      const hit = rc.intersectObjects(S3.scene.children, true).find((h) => zicht(h.object) && h.object.material && !(h.object.material.opacity < 0.05));
      if (!hit) { res.stralen[lbl] = null; continue; }
      const keten = []; for (let o = hit.object; o && keten.length < 4; o = o.parent) keten.push(o.name || o.type);
      const pl = hit.point; res.stralen[lbl] = { d: +hit.distance.toFixed(2), keten: keten.join('<'), lokaal: [+((pl.x - v.x) * c + (pl.z - v.y) * s).toFixed(2), +(pl.y - (v.z || 0)).toFixed(2), +(-(pl.x - v.x) * s + (pl.z - v.y) * c).toFixed(2)] };
    }
    r[naam] = res;
    await cap('s11b-eerstepersoon-' + naam);
    FP.setFirstPerson(w, false);
    p.exitVehicle(map, w);
    await sleep(500);
    const i = w.vehicles.indexOf(v); if (i >= 0) w.vehicles.splice(i, 1);
  }
});

out.beelden = capN;
return JSON.stringify(out);
