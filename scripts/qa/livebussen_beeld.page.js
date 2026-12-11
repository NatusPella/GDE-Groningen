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
const out = { modus: CFG.modus, start: Date.now(), shots: [], fouten: [] };
const teleport = (x, y, a = null) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
  if (a != null) { p.angle = a; w.camYaw = a; }
};
const pip = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1e-9) + a[0]) c = !c; } return c; };
const controle = (v) => {
  const rp = map.nearestRoadPoint ? map.nearestRoadPoint(v.x, v.y, 30) : null;
  const weg = rp ? Math.sqrt(rp.d2 != null ? rp.d2 : rp.dist2) : null;
  let gebouw = 0;
  for (const b of map.buildingsNear(v.x, v.y, 2)) { const pts = b.pts || b.poly || b.outline; if (pts && pts.length > 2 && pip(pts, v.x, v.y)) gebouw++; }
  return { weg: weg == null ? null : +weg.toFixed(1), gebouw, water: !!(map.inWaterRaw && map.inWaterRaw(v.x, v.y)) };
};
const bron = () => BP.getLiveBussen();
const stand = () => { try { return bron() ? bron().stand() : null; } catch (e) { return null; } };
const kaartBeeld = async (naam) => {
  tapKey('m', 'KeyM'); await sleep(CFG.settle || 2500);
  console.log('[capture] ' + naam); await sleep(600);
  tapKey('Escape', 'Escape'); await sleep(800);
  if (w.paused) { tapKey(' ', 'Space'); await sleep(500); }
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
    if (gekozen.length >= 3) break;
    if (gekozen.some((g) => g.line.ref === q.line.ref || Math.hypot(g.x - q.x, g.y - q.y) < 700)) continue;
    gekozen.push(q);
  }
  out.kandidaten = kandidaten.length;
  for (const [i, q] of gekozen.entries()) {
    // de speler 160 m achter de echte bus op zijn lijn: daar verschijnt de live bus (de ring van de bevolking), daarna ernaast
    const pos = bron().positie(q.id);
    if (!pos) { out.fouten.push(`${q.id}: weg voor het beeld`); continue; }
    const terug = pos.angle + Math.PI;
    teleport(pos.x + Math.cos(terug) * 160, pos.y + Math.sin(terug) * 160, pos.angle);
    let v = null;
    for (let k = 0; k < 40 && !v; k++) { await sleep(500); v = w.vehicles.find((x) => x.liveId === q.id); }
    if (!v) { out.fouten.push(`${q.id}: geen bus in de wereld`); continue; }
    // de bus een paar seconden laten rijden en volgen: geen sprong
    let vorige = { x: v.x, y: v.y }, maxStap = 0;
    for (let k = 0; k < 20; k++) { await sleep(150); maxStap = Math.max(maxStap, Math.hypot(v.x - vorige.x, v.y - vorige.y)); vorige = { x: v.x, y: v.y }; }
    // naast de bus, kijkend naar zijn voorkant (het bord)
    const a = v.angle;
    const zx = v.x + Math.cos(a) * 26 + Math.cos(a + Math.PI / 2) * 7, zy = v.y + Math.sin(a) * 26 + Math.sin(a + Math.PI / 2) * 7;
    teleport(zx, zy, Math.atan2(v.y - zy, v.x - zx));
    await sleep(CFG.settle || 2500);
    const bord = BB.busLineOf(v) ? BB.boardText(BB.busLineOf(v).line, BB.busLineOf(v).dir) : null;
    const nummers = LB.lijnNummers(q.id);
    const rec = { naam: `live-${i + 1}`, id: q.id, lijn: v.busRun && v.busRun.line.ref, bord, nummerKlopt: !!(bord && nummers.includes(LB.lijnRef(v.busRun.line.ref))), bus: { x: +v.x.toFixed(1), y: +v.y.toFixed(1) }, liveScale: v.liveScale, maxStap150ms: +maxStap.toFixed(2), ...controle(v), afstandEcht: +Math.hypot(v.x - bron().positie(q.id).x, v.y - bron().positie(q.id).y).toFixed(1), kostMs: kost() };
    console.log('[capture] ' + rec.naam);
    await sleep(600);
    out.shots.push(rec);
  }
  out.kaart = BM.liveBusMarks(p, 4, 900, w).map((m) => m.sub);
  await kaartBeeld('kaart-live');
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
    teleport(x, y, 0);
    let v = null;
    for (let k = 0; k < 40 && !v; k++) { await sleep(500); v = w.vehicles.filter((q) => q.isBus && q.busRun && !q.wrecked).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; }
    if (!v) { out.fouten.push(`plek ${i + 1}: geen bus`); continue; }
    const a = v.angle;
    const zx = v.x + Math.cos(a) * 26 + Math.cos(a + Math.PI / 2) * 7, zy = v.y + Math.sin(a) * 26 + Math.sin(a + Math.PI / 2) * 7;
    teleport(zx, zy, Math.atan2(v.y - zy, v.x - zx));
    await sleep(CFG.settle || 2500);
    const bord = BB.busLineOf(v) ? BB.boardText(BB.busLineOf(v).line, BB.busLineOf(v).dir) : null;
    out.shots.push({ naam: `rooster-${i + 1}`, lijn: v.busRun.line.ref, bord, live: v.liveId != null, speed: +(v.speed || 0).toFixed(1), ...controle(v) });
    console.log('[capture] rooster-' + (i + 1));
    await sleep(600);
    if (i === 0) break;   // één beeld volstaat; de rest is de kaart
  }
  out.kaart = BM.roosterBusMarks(w, 3).map((m) => m.sub);
  out.liveOpKaart = BM.liveBusMarks(p, 4, 900, w).length;
  await kaartBeeld('kaart-rooster');
}
clearInterval(skipper); clearInterval(fixer);
out.duurS = Math.round((Date.now() - out.start) / 1000);
console.log('[perf-script] ' + JSON.stringify(out));
