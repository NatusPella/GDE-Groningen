// Page half of scripts/qa/livebussen_beeld.mjs (desktop --perf-script body; live bussen #922): wacht tot de bron live bussen heeft
// (?livebus=opname: het opgenomen antwoord van de bron), zoekt live bussen op drie plekken in de stad (verschillende lijnen), zet de
// speler ernaast en maakt een beeld met het bord, plus de kaart. Bij ?livebus=blok of traag: controleert dat de bussen het rooster
// rijden en maakt een beeld van een dienstbus en de kaart. Meet per bus: op de weg, niet in een gebouw, niet op het water, het lijn-
// nummer van de bron op het bord, en de kosten van de live laag in het spel. window.__lb = { modus, settle, wacht }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__lb || {};
const cine = await imp('cinematics');
const BP = await imp('vehicle/buspop');
const PM = await imp('pausemenu');
const MV = await imp('mapview');
const BM = await imp('busmap');
const BB = await imp('busboard');
const LB = await imp('livebussen');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
// overdag, droog: het bord moet leesbaar zijn
const DN = await imp('daynight');
const fix = () => { w.clock = 13; if (w.weather) { w.weather.intensity = 0; w.weather.wet = 0; w.weather.mist = 0; } if (DN.refreshDayNight) DN.refreshDayNight(w); };
const fixer = setInterval(fix, 250);
// een eigen camera voor de busbeelden (de volgcamera achter de speler staat in een smalle straat soms in een gevel)
const S3 = window.__scene3d;
let cam = null;
const origRender = S3.renderer.render.bind(S3.renderer);
S3.renderer.render = (sc, c) => {
  const k = cam && c === S3.cam ? cam() : null;
  if (cam) out.camRenders = (out.camRenders || 0) + (k ? 1 : 0);
  if (k) { c.position.set(k.position.x, k.position.z, k.position.y); c.lookAt(k.lookAt.x, k.lookAt.z, k.lookAt.y); c.near = 0.1; c.fov = k.fov || 55; c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
  origRender(sc, c);
};
w.cinematicHidePlayers = true;
// vanaf de stoep schuin voor de bus, op ooghoogte van een bovenverdieping: het bord en de weg in beeld
// in een smalle straat staat de camera anders in een gevel: kies de eerste plek (afstand, opzij) buiten elk gebouw, met een vrije lijn naar de bus
const inGebouw = (x, y) => map.buildingsNear(x, y, 1).some((b) => { const pts = b.pts || b.poly || b.outline; return pts && pts.length > 2 && pip(pts, x, y); });
const vrij = (x0, y0, x1, y1) => { for (let t = 0; t <= 1; t += 0.1) if (inGebouw(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false; return true; };
const busCam = (v) => {
  let keuze = null;
  for (const [d, o] of [[19, 6], [19, -6], [16, 3], [16, -3], [24, 2], [24, -2], [12, 0], [30, 0]]) {
    const a = v.angle, x = v.x + Math.cos(a) * d + Math.cos(a + Math.PI / 2) * o, y = v.y + Math.sin(a) * d + Math.sin(a + Math.PI / 2) * o;
    if (!inGebouw(x, y) && vrij(x, y, v.x, v.y)) { keuze = [d, o]; break; }
  }
  const [d, o] = keuze || [19, 0];
  return () => {
    if (!v || v.wrecked) return null;
    const a = v.angle, gz = v.z || (map.groundHeightAt ? map.groundHeightAt(v.x, v.y, 0) || 0 : 0);
    return { position: { x: v.x + Math.cos(a) * d + Math.cos(a + Math.PI / 2) * o, y: v.y + Math.sin(a) * d + Math.sin(a + Math.PI / 2) * o, z: gz + 4 }, lookAt: { x: v.x, y: v.y, z: gz + 2 }, fov: 55 };
  };
};
const out = { modus: CFG.modus, start: Date.now(), shots: [], fouten: [] };
const teleport = (x, y, a = null) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
  if (a != null) { p.angle = a; w.camYaw = a; }
};
const pip = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1e-9) + a[0]) c = !c; } return c; };
const controle = (v) => {
  const rp = map.nearestRoadPoint ? map.nearestRoadPoint(v.x, v.y, 30, true) : null;
  const weg = rp ? Math.hypot(rp.x - v.x, rp.y - v.y) : null;
  let gebouw = 0;
  for (const b of map.buildingsNear(v.x, v.y, 2)) { const pts = b.pts || b.poly || b.outline; if (pts && pts.length > 2 && pip(pts, v.x, v.y)) gebouw++; }
  return { weg: weg == null ? null : +weg.toFixed(1), gebouw, water: !!(map.inWaterRaw && map.inWaterRaw(v.x, v.y)) };
};
const bron = () => BP.getLiveBussen();
const stand = () => { try { return bron() ? bron().stand() : null; } catch (e) { return null; } };
const kaartBeeld = async (naam, x, y) => {
  cam = null;
  PM.openPauseMenu('map'); await sleep(2500);
  for (const b of document.querySelectorAll('button')) if (/begrepen/i.test(b.textContent || '')) b.click();
  await sleep(600);
  if (MV.setMapView) MV.setMapView(x, y, 6);
  await sleep(1800);
  console.log('[capture] ' + naam); await sleep(600);
  PM.closePauseMenu(); await sleep(1000);
};

if (CFG.modus === 'opname' || CFG.modus === 'echt') {
  // wachten tot de bron twee opvragen heeft gedaan (richting en snelheid volgen uit twee plekken)
  const t0 = Date.now();
  while (Date.now() - t0 < (CFG.wacht || 300000) && !((stand() || {}).aantal > 0)) await sleep(2000);
  out.standLive = stand();
  out.wachtS = Math.round((Date.now() - t0) / 1000);
  if (!((stand() || {}).aantal > 0)) out.fouten.push('geen live bussen na het wachten');
  // de kosten van de live laag: de ring rond de speler plus de kaartmarkers, zoals per beeld
  const kost = () => { const b = bron(); if (!b) return null; const t1 = performance.now(); for (let i = 0; i < 200; i++) { b.kandidaten(p.x, p.y, 90, 220, 6); BM.liveBusMarks(p, 4, 900, w); } return +((performance.now() - t1) / 200).toFixed(4); };
  // drie plekken in de stad met een live bus, elk een andere lijn: de live bussen dichtst bij de Grote Markt eerst
  const kandidaten = (bron() ? bron().kandidaten(0, 0, 0, 3500, 200) : []).filter((q) => q.speed > 0);
  const gekozen = [];
  for (const q of kandidaten) {
    if (gekozen.length >= 8) break;
    if (gekozen.some((g) => g.line.ref === q.line.ref || Math.hypot(g.x - q.x, g.y - q.y) < 700)) continue;
    gekozen.push(q);
  }
  out.kandidaten = kandidaten.length;
  for (const [i, q] of gekozen.entries()) {
    if (out.shots.length >= 3) break;
    // de speler 160 m achter de echte bus op zijn lijn, met de rug ernaar: daar verschijnt de live bus buiten beeld (de ring van de
    // bevolking; het spel zet nooit een bus neer waar de speler kijkt)
    const pos = bron().positie(q.id);
    if (!pos) { out.fouten.push(`${q.id}: weg voor het beeld`); continue; }
    const terug = pos.angle + Math.PI;
    cam = null;
    teleport(pos.x + Math.cos(terug) * 160, pos.y + Math.sin(terug) * 160, terug);
    let v = null;
    for (let k = 0; k < 40 && !v; k++) { await sleep(500); v = w.vehicles.find((x) => x.liveId === q.id); }
    if (!v) { out.fouten.push(`${q.id}: geen bus in de wereld`); continue; }
    // de bus een paar seconden laten rijden en volgen: geen sprong
    let vorige = { x: v.x, y: v.y }, maxStap = 0;
    for (let k = 0; k < 20; k++) { await sleep(150); maxStap = Math.max(maxStap, Math.hypot(v.x - vorige.x, v.y - vorige.y)); vorige = { x: v.x, y: v.y }; }
    // de speler op de weg 30 m voor de bus, met het gezicht naar de bus (de volgcamera heeft hem dan in beeld), plus een eigen camera
    // schuin voor de bus (het bord)
    teleport(v.x + Math.cos(v.angle) * 30, v.y + Math.sin(v.angle) * 30, v.angle + Math.PI);
    cam = busCam(v);
    await sleep(CFG.settle || 2500);
    const bord = BB.busLineOf(v) ? BB.boardText(BB.busLineOf(v).line, BB.busLineOf(v).dir) : null;
    const nummers = LB.lijnNummers(q.id);
    const rec = { naam: `live-${out.shots.length + 1}`, id: q.id, lijn: v.busRun && v.busRun.line.ref, bord, nummerKlopt: !!(bord && nummers.includes(LB.lijnRef(v.busRun.line.ref))), bus: { x: +v.x.toFixed(1), y: +v.y.toFixed(1) }, liveScale: v.liveScale, maxStap150ms: +maxStap.toFixed(2), ...controle(v), afstandEcht: +Math.hypot(v.x - bron().positie(q.id).x, v.y - bron().positie(q.id).y).toFixed(1), kostMs: kost() };
    console.log('[capture] ' + rec.naam);
    await sleep(2000);   // de camera blijft staan tot het beeld er is (de capture loopt in het main-proces)
    out.shots.push(rec);
  }
  out.kaart = BM.liveBusMarks(p, 4, 900, w).map((m) => m.sub);
  await kaartBeeld('kaart-live', p.x, p.y);
  out.standEind = stand();
} else {
  // de bron is geblokkeerd of traag: binnen enkele seconden het rooster, en de bussen rijden gewoon
  const t0 = Date.now();
  while (Date.now() - t0 < 30000 && !((stand() || {}).opgevraagd > 0 && !(stand() || {}).bezig)) await sleep(500);
  out.standNa = stand();
  out.roosterNaS = Math.round((Date.now() - t0) / 1000);
  out.bron = BM.busBronNu();
  // naar de Grote Markt en omgeving: er rijden bussen van de eigen dienst
  const plekken = [[0, 0], [-300, 800], [900, 300]];
  for (const [i, [x, y]] of plekken.entries()) {
    cam = null;
    teleport(x, y, 0);
    let v = null;
    for (let k = 0; k < 40 && !v; k++) { await sleep(500); v = w.vehicles.filter((q) => q.isBus && q.busRun && !q.wrecked).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; }
    if (!v) { out.fouten.push(`plek ${i + 1}: geen bus`); continue; }
    teleport(v.x + Math.cos(v.angle) * 30, v.y + Math.sin(v.angle) * 30, v.angle + Math.PI);
    cam = busCam(v);
    await sleep(CFG.settle || 2500);
    const bord = BB.busLineOf(v) ? BB.boardText(BB.busLineOf(v).line, BB.busLineOf(v).dir) : null;
    out.shots.push({ naam: `rooster-${i + 1}`, lijn: v.busRun.line.ref, bord, live: v.liveId != null, speed: +(v.speed || 0).toFixed(1), ...controle(v) });
    console.log('[capture] rooster-' + (i + 1));
    await sleep(2000);
    if (i === 0) break;   // één beeld volstaat; de rest is de kaart
  }
  out.kaart = BM.roosterBusMarks(w, 3).map((m) => m.sub);
  out.liveOpKaart = BM.liveBusMarks(p, 4, 900, w).length;
  await kaartBeeld('kaart-rooster', p.x, p.y);
}
clearInterval(skipper); clearInterval(fixer);
S3.renderer.render = origRender;
out.duurS = Math.round((Date.now() - out.start) / 1000);
return JSON.stringify(out);
