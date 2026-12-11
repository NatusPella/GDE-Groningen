// Paginascript (G44, #1499): de levende wereld in beeld. De stadsdressing op de Grote Markt en de Vismarkt, groepjes voor de kroegen op
// vrijdagavond, de rij bij de snackbar na sluitingstijd, de open kerk overdag en een herkenning door een voorbijganger. Beelden: '[capture] <naam>'.
// De stadsstand en de herkenning worden door het script gezet (de stad als na het hele verhaal; de ballon met de echte regels van worldecho.js),
// de groepjes en het verkeer komen van het spel zelf. Elke synthetische keydown krijgt een keyup. Alleen het wegwerpprofiel wordt beschreven.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__debug.world.player && window.__debug.world.map); i++) await sleep(500);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const uit = { controles: [], fouten: [], tellingen: {} };
const check = (naam, ok, info = '') => { uit.controles.push({ naam, ok: !!ok, info: String(info).slice(0, 300) }); };
const origErr = console.error.bind(console);
console.error = (...a) => { uit.fouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };
window.addEventListener('error', (e) => uit.fouten.push('error: ' + e.message));

const cine = await imp('cinematics');
const DN = await imp('daynight');
const RD = await imp('rdnew');
const CS = await imp('citystate');
const CD = await imp('citydressing');
const CD3 = await imp('citydressing3d');
const HZ = await imp('horecazaken');
const WE = await imp('worldecho');
const VL = await imp('venuelife');

const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
for (let i = 0; i < 20 && w.paused; i++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(300); }
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const shot = async (naam, ms = 1500) => { await sleep(ms); console.log('[capture] ' + naam); await sleep(900); };
let uur = 14;
const fix = () => {
  w.clock = uur;
  w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity };
  if (DN.refreshDayNight) DN.refreshDayNight(w);
};
const teleport = (x, y, a = 0) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; p.angle = a; w.camYaw = a;
  p.gz = map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0;
};
let hold = null;
// de klok en de stadsstand vasthouden (cityday.js ververst de dressing uit de echte save van het wegwerpprofiel)
const alles = Object.fromEntries(CS.VERANDERINGEN.map((v) => [v.id, 1]));
const dressing = CS.zichtbareDressing({ aangekondigd: alles, doorgevoerd: alles });
const houd = () => { w.stadDressing = dressing; w.clock = uur; if (hold && !p.inVehicle) { p.x = hold.x; p.y = hold.y; p.vx = p.vy = 0; p.angle = hold.a; w.camYaw = hold.a; } requestAnimationFrame(houd); };
requestAnimationFrame(houd);
const sta = async (x, y, a, ms) => { teleport(x, y, a); hold = { x, y, a }; fix(); await sleep(ms); };
const at = (plek) => { const c = CD.PLEKKEN[plek].at; return RD.wgsToWorld(c[0], c[1]); };
const kijkNaar = (x, y, tx, ty) => Math.atan2(ty - y, tx - x);

try {
  check('stadsdressing uit de stadsstand', dressing.length >= 5, dressing.length);
  // --- dressing: Grote Markt (poster van het ontzet) en Vismarkt (bord van de snackwagen) ---
  for (const plek of ['grotemarkt', 'vismarkt']) {
    const [cx, cy] = at(plek);
    uur = 14;
    await sta(cx + 14, cy - 14, kijkNaar(cx + 14, cy - 14, cx, cy), 9000);
    const hier = CD3.cityDressingDebug().filter((s) => s.plek === plek);
    check(`dressing ${plek} gebouwd`, hier.some((s) => s.built), JSON.stringify(hier));
    const b = hier.find((s) => s.built && s.spot);
    if (b) { const [sx, sy] = b.spot; await sta(sx + 7, sy - 6, kijkNaar(sx + 7, sy - 6, sx, sy), 2500); }
    await shot('dressing-' + plek);
  }
  // --- vrijdagavond 23.30 bij de kroegen rond de Grote Markt ---
  w.calendar = w.calendar || { day: 1, seen: [] }; w.calendar.day = 1; // dag 1 is vrijdag
  const [gx, gy] = at('grotemarkt');
  const cafes = HZ.zakenBinnen(gx, gy, 450).filter((z) => z.soort === 'cafe');
  const snacks = HZ.zakenBinnen(gx, gy, 900).filter((z) => z.soort === 'snack');
  uit.tellingen.cafes = cafes.length; uit.tellingen.snacks = snacks.length;
  check('kroegen en snackbars in de buurt', cafes.length > 0 && snacks.length > 0, `${cafes.length} kroegen, ${snacks.length} snackbars`);
  const telGroep = () => w.pedestrians.filter((q) => q.venueGroup).length;
  if (cafes.length) {
    uur = 23.5;
    const c = cafes[0];
    await sta(c.x + 30, c.y + 30, kijkNaar(c.x + 30, c.y + 30, c.x, c.y) + Math.PI, 1000);
    for (let i = 0; i < 40 && telGroep() < 4; i++) await sleep(500);
    uit.tellingen.kroeg = telGroep();
    check('vrijdagnacht: groepjes bij de kroegen', telGroep() >= 2, telGroep());
    check('muziek uit de kroeg (niveau)', VL.barMusicLevel(23.5, 5) > 0.9, VL.barMusicLevel(23.5, 5));
    const g = w.pedestrians.find((q) => q.venueGroup);
    if (g) await sta(g.x + 9, g.y + 7, kijkNaar(g.x + 9, g.y + 7, g.x, g.y), 1500);
    await shot('nacht-kroeg');
  }
  // --- zaterdag 3.10: de rij bij de snackbar ---
  if (snacks.length) {
    w.pedestrians.forEach((q) => { if (q.venueGroup) q.venueGroup = 1; }); // de kroeggroepjes gaan verder
    w.calendar.day = 2; uur = 3.15;
    const s = snacks[0];
    // met de rug naar de snackbar: een groepje verschijnt alleen buiten beeld (isSpawnHidden), daarna omdraaien
    const o = (map.findOpenSpawn && map.findOpenSpawn(s.x + 30, s.y + 20, 30)) || { x: s.x + 30, y: s.y + 20 };
    await sta(o.x, o.y, kijkNaar(o.x, o.y, s.x, s.y) + Math.PI, 1000);
    let bij = 0;
    for (let i = 0; i < 40; i++) { bij = w.pedestrians.filter((q) => q.venueGroup && Math.hypot(q.x - s.x, q.y - s.y) < 16).length; if (bij >= 2) break; await sleep(500); }
    uit.tellingen.snack = bij;
    check('na sluitingstijd: volk bij de snackbar', bij >= 2, bij);
    const g = w.pedestrians.find((q) => q.venueGroup && Math.hypot(q.x - s.x, q.y - s.y) < 16);
    const z = g ? (map.findOpenSpawn && map.findOpenSpawn(g.x + 8, g.y + 6, 12)) || { x: g.x + 8, y: g.y + 6 } : o;
    await sta(z.x, z.y, kijkNaar(z.x, z.y, g ? g.x : s.x, g ? g.y : s.y), 1500);
    await shot('nacht-snackbar');
  }
  // --- de herkenning: een voorbijganger roept je na (de ballon met de echte regels, de stappen tot en met M06 gedaan) ---
  uur = 15; w.calendar.day = 3;
  const [vx, vy] = at('vismarkt');
  await sta(vx, vy, 0.5, 6000);
  const done = new Set(); for (const id of ['M01', 'M02', 'M03', 'M04', 'M05', 'M06']) done.add(id);
  const echoes = WE.activeEchoes({ done, niveaus: {} });
  const ped = w.pedestrians.filter((q) => !q.isCop && !q.scene && q.state === 'wander').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  const pick = echoes.length ? WE.pickRecognition(WE.makeRecogState(), echoes, 'Tammo', 0.3) : null;
  check('herkenning: een regel uit de echo\'s', !!pick, pick ? pick.text : echoes.length);
  if (ped && pick) {
    hold = null;
    const a = kijkNaar(p.x, p.y, ped.x, ped.y);
    await sta(ped.x - Math.cos(a) * 6, ped.y - Math.sin(a) * 6, a, 300);
    ped.speechText = pick.text; ped.speechUntil = w.time + 8; ped.greetUntil = w.time + 6;
    await shot('herkenning', 600);
  }
} catch (e) {
  uit.fouten.push('script: ' + (e && e.stack ? e.stack : e));
}
clearInterval(skipper);
console.error('[perf-script] ' + JSON.stringify(uit)); // console.error: alleen die komt in het log van Electron
await sleep(500);
window.close();
