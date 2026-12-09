// Page half van scripts/qa/tester_bugs.mjs --check=instap (kwaliteitsronde 0.70, S11, #1478): instappen met Y (controller) gemeten.
// Per poging: een voertuig leveren via de garage, op 1,2 m naast de flank gaan staan (afwisselend links en rechts), één keer Y tikken
// en 6 s wachten. Telt hoe vaak Y instapt en legt bij een mislukte poging vast wie de toets E pakte (de aanroeper van input.consume)
// en wat findEnterableVehicle en deurVrij op dat moment zeiden. --opts='{"n":15}' zet het aantal pogingen.
// S11b (#1478): de speler kijkt naar het voertuig, zoals wie ernaartoe loopt (--opts='{"kijk":false}' kijkt langs de romp zoals
// de S11-meting). Per poging staat erbij of de markering (entermarker.js) op dit voertuig stond voordat Y ging.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const TB = window.__tb || {};
const N = TB.n || 15;
const out = { pogingen: [], consoleFouten: [] };
const origErr = console.error.bind(console);
console.error = (...a) => { out.consoleFouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };
const cine = await import('/js/cinematics.js');
const OV = await import('/js/ownedvehicles.js');
const VH = await import('/js/vehicle.js');

const ORDER = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: ORDER.map(() => ({ pressed: false, touched: false, value: 0 })) };
Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
const hold = (name, on = true) => { const b = pad.buttons[ORDER.indexOf(name)]; b.pressed = on; b.value = on ? 1 : 0; };
const frames = async (n) => { for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r)); };
const tap = async (name, ms = 80) => { hold(name, true); await frames(4); await sleep(ms); hold(name, false); await frames(2); await sleep(60); };

const ss = document.getElementById('start-screen');
for (let i = 0; i < 120; i++) {
  const up = !!ss && ss.classList.contains('visible');
  if (up) { if (window.__menuStart) window.__menuStart('nieuw'); await sleep(2500); if (!ss.classList.contains('visible')) break; } else await sleep(500);
}
for (let i = 0; i < 400; i++) { if (cine.isCinematicActive()) cine.skipCinematic(); await sleep(150); if (i > 60 && !cine.isCinematicActive()) break; }
setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 200);
await sleep(2500);
w.devInvuln = true;
D.input.canLock = () => false;
w.clock = 13.5;

// wie pakt E? elke consume('e') en elke true van wasPressed('e') met de aanroeper
const log = [];
const inp = D.input;
const caller = () => { const s = new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+\/js\//, '').replace(/\)$/, '')); return s.join(' < '); };
const oc = inp.consume.bind(inp);
inp.consume = (k) => { if (k === 'e' && inp._justPressed.has('e')) log.push('consume: ' + caller()); return oc(k); };
const ow = inp.wasPressed.bind(inp);
let seen = 0;
inp.wasPressed = (k) => { const r = ow(k); if (k === 'e' && r && seen < 1) { seen++; log.push('wasPressed: ' + caller()); } return r; };

const tele = (x, y, yaw) => {
  if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0; p.z = 0;
  if (yaw !== undefined) { w.camYaw = yaw; p.angle = yaw; }
};
const STAD = [223, -36];
const SOORTEN = ['mug', 'raket', 'klusbus', 'stadsfiets', 'snorscooter', 'trekker', 'kanselier', 'stormvogel'];
for (let i = 0; i < N; i++) {
  const id = SOORTEN[i % SOORTEN.length];
  const r = { id };
  out.pogingen.push(r);
  try {
    // vast: steeds dezelfde plek, zoals tester_voertuigen (daar faalde Y 10 van 15 keer); anders een raster van plekken
    if (TB.vast) tele(STAD[0], STAD[1], 0); else tele(STAD[0] + (i % 3) * 30, STAD[1] + Math.floor(i / 3) * 6, 0);
    await sleep(2500);
    const voor = new Set(w.vehicles || []);
    let res = OV.deliverOwnedVehicle(w, id, { here: true });
    for (const [dx, dy] of [[40, 0], [0, 40], [-40, 0], [0, -40]]) { if (res && res.ok) break; tele(p.x + dx, p.y + dy); await sleep(2000); res = OV.deliverOwnedVehicle(w, id, { here: true }); }
    await sleep(900);
    const v = (w.vehicles || []).filter((x) => x && !voor.has(x) && Number.isFinite(x.x))[0];
    if (!v) { r.opmerking = 'geen voertuig'; continue; }
    const kant = i % 2 ? -1 : 1; // links en rechts om en om
    const off = (v.halfWid || 1) + 1.2;
    p.x = v.x + Math.cos(v.angle + kant * Math.PI / 2) * off; p.y = v.y + Math.sin(v.angle + kant * Math.PI / 2) * off; p.vx = 0; p.vy = 0;
    const gezet = { px: p.x, py: p.y, vx: v.x, vy: v.y };
    w.camYaw = v.angle; await sleep(1200);
    if (TB.kijk !== false) { const a = Math.atan2(v.y - p.y, v.x - p.x); w.camYaw = a; p.angle = a; await sleep(700); }
    r.verschoven = { speler: +Math.hypot(p.x - gezet.px, p.y - gezet.py).toFixed(2), voertuig: +Math.hypot(v.x - gezet.vx, v.y - gezet.vy).toFixed(2), parked: !!v.parked, rolling: !!v.rollingFree, snelheid: +(v.speed || 0).toFixed(2) };
    if (!TB.vast) {
    // stond de plek in een gevel of hek, dan duwt het spel je weg: dan de andere kant (zoals een speler zou doen)
    if (VH.distToVehicleBody(v, p.x, p.y) > 2) {
      r.kantGewisseld = true;
      p.x = v.x - Math.cos(v.angle + kant * Math.PI / 2) * off; p.y = v.y - Math.sin(v.angle + kant * Math.PI / 2) * off; p.vx = 0; p.vy = 0;
      await sleep(1200);
    }
    }
    r.kant = kant > 0 ? 'links' : 'rechts';
    r.afstandRomp = +VH.distToVehicleBody(v, p.x, p.y).toFixed(2);
    const gevonden = VH.findEnterableVehicle(p.x, p.y, p.sameLevel(w.vehicles));
    r.vindt = gevonden === v ? 'dit' : gevonden ? 'ander' : 'niets';
    r.niveau = { speler: +(p.gz + p.z).toFixed(2), voertuig: +(v.z || 0).toFixed(2) };
    r.deurVrij = p.deurVrij(v, null);
    r.driver = String(v.driver);
    { const mk = window.__scene3d && window.__scene3d.scene.getObjectByName('instapmarkering');
      r.markering = mk && mk.visible ? (Math.hypot(mk.position.x - v.x, mk.position.z - v.y) < 0.05 ? 'dit' : 'ander') : 'geen'; }
    // één beeld van de markering terwijl een ander voertuig dichterbij staat (bewijs voor docs/kwaliteit-0.70/fase2/S11/)
    if (r.vindt === 'ander' && r.markering === 'dit' && !out.beeld) { out.beeld = r.id; console.log('[capture] jpg:instap-markering@960'); await sleep(2500); }
    log.length = 0; seen = 0;
    const t = performance.now();
    await tap('y', 150);
    for (let k = 0; k < 60 && !p.inVehicle; k++) await sleep(100);
    r.ingestapt = p.inVehicle === v;
    if (p.inVehicle && p.inVehicle !== v) r.anderVoertuig = (p.inVehicle.model && p.inVehicle.model.name) || '?';
    r.missie = !!w.mission;
    r.ms = Math.round(performance.now() - t);
    if (!r.ingestapt) { r.wie = log.slice(0, 12); r.meldingen = (w.messages || []).slice(-3).map((m) => m.text || m); }
    if (p.inVehicle) { try { p.exitVehicle(map, w); } catch { /* weg */ } }
    // het geleverde voertuig weer weg: anders staat de volgende levering ernaast en wint het dichtstbijzijnde (geen spelersituatie)
    { const k = w.vehicles.indexOf(v); if (k >= 0) w.vehicles.splice(k, 1); }
    await sleep(300);
  } catch (e) { r.fout = String(e && e.stack || e).slice(0, 300); }
}
out.gelukt = out.pogingen.filter((r) => r.ingestapt).length;
out.totaal = out.pogingen.filter((r) => !r.opmerking).length;
return JSON.stringify(out);
