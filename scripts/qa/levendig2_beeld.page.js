// Paginascript (G46, #1499): wat G44 niet in beeld zag. De poster van het ontzet op de Grote Markt van dichtbij, de kroegmuziek (met
// --audio-graph: window.__audio.state().barMusic), de koeien die bij melktijd naar het hek lopen, groepjes bij een dorpskerk op
// zondagochtend en de dichtheid van dorp en platteland (streekat.js). Beelden: '[capture] <naam>'. De stadsstand wordt door het script
// gezet (de stad als na het hele verhaal); koeien, groepjes en verkeer komen van het spel zelf. Elke synthetische keydown krijgt een keyup.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__debug.world.player && window.__debug.world.map); i++) await sleep(500);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const uit = { controles: [], fouten: [], tellingen: {} };
const check = (naam, ok, info = '') => { uit.controles.push({ naam, ok: !!ok, info: String(info).slice(0, 400) }); };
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
const HP = await imp('herkenningspunten');
const ST = await imp('streekat');
const PA = await imp('parcelambience');
const CSD = await imp('countryside');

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
const alles = Object.fromEntries(CS.VERANDERINGEN.map((v) => [v.id, 1]));
const dressing = CS.zichtbareDressing({ aangekondigd: alles, doorgevoerd: alles });
const houd = () => { w.stadDressing = dressing; w.clock = uur; if (hold && !p.inVehicle) { p.x = hold.x; p.y = hold.y; p.vx = p.vy = 0; p.angle = hold.a; w.camYaw = hold.a; } requestAnimationFrame(houd); };
requestAnimationFrame(houd);
const sta = async (x, y, a, ms) => { teleport(x, y, a); hold = { x, y, a }; fix(); await sleep(ms); };
const wgs = (lat, lon) => RD.wgsToWorld(lat, lon);
const at = (plek) => { const c = CD.PLEKKEN[plek].at; return wgs(c[0], c[1]); };
const kijkNaar = (x, y, tx, ty) => Math.atan2(ty - y, tx - x);
const binnen = (lijst, x, y, r) => lijst.filter((q) => q && q.state !== 'dead' && Math.hypot(q.x - x, q.y - y) < r).length;
const A = () => (window.__audio && window.__audio.state ? window.__audio.state() : null);

try {
  // --- 1. de poster van het ontzet op de Grote Markt, van dichtbij ---
  {
    const [cx, cy] = at('grotemarkt');
    uur = 14;
    await sta(cx + 12, cy - 12, kijkNaar(cx + 12, cy - 12, cx, cy), 9000);
    const hier = CD3.cityDressingDebug().filter((s) => s.plek === 'grotemarkt');
    const po = hier.find((s) => s.id === 'poster_ontzet');
    check('poster van het ontzet gebouwd', po && po.built && po.spot, JSON.stringify(hier));
    if (po && po.spot) {
      const [sx, sy, fa] = po.spot;
      // de speler 7 m voor de poster (de kant waar hij naar kijkt, iets schuin) en de blik er net naast (anders staat Tammo er in beeld voor)
      const a = (Number.isFinite(fa) ? fa : 0) - Math.PI / 2 + 0.35;   // de beeldkant van de poster is a - 90 graden (citydressing3d.js FACE_OFFSET)
      await sta(sx + Math.cos(a) * 7, sy + Math.sin(a) * 7, kijkNaar(sx + Math.cos(a) * 7, sy + Math.sin(a) * 7, sx, sy) + 0.3, 2500);
      uit.tellingen.poster = { spot: po.spot, speler: [Math.round(p.x), Math.round(p.y)] };
      await shot('poster-grotemarkt');
    }
  }
  // --- 2. kroegmuziek: vrijdag 23.30 bij een open kroeg (met --audio-graph) ---
  {
    w.calendar = w.calendar || { day: 1, seen: [] }; w.calendar.day = 1; // dag 1 is vrijdag
    const [gx, gy] = at('grotemarkt');
    const cafes = HZ.zakenBinnen(gx, gy, 450).filter((z) => z.soort === 'cafe');
    uit.tellingen.cafes = cafes.length;
    if (cafes.length && A()) {
      uur = 23.5;
      const c = cafes[0];
      const o = (map.findOpenSpawn && map.findOpenSpawn(c.x + 12, c.y + 8, 15)) || { x: c.x + 12, y: c.y + 8 };
      await sta(o.x, o.y, kijkNaar(o.x, o.y, c.x, c.y), 1000);
      let s = null;
      for (let i = 0; i < 40; i++) { s = A(); if (s && s.barMusic && s.barMusic.playing && s.barMusic.level > 0.05) break; await sleep(500); }
      const st = A();
      uit.tellingen.kroegmuziek = { barMusic: st && st.barMusic, musicTarget: st && st.musicTarget, musicBus: st && st.musicBus, ctx: st && st.ctx, gmusic: st && st.gmusic && { started: st.gmusic.started, tracks: st.gmusic.tracks } };
      check('kroegmuziek speelt bij een open kroeg', st && st.barMusic && st.barMusic.playing && st.barMusic.level > 0.05, JSON.stringify(uit.tellingen.kroegmuziek));
      // overdag (14.00): geen muziek
      uur = 14;
      for (let i = 0; i < 20; i++) { const q = A(); if (q && q.barMusic && !q.barMusic.playing) break; await sleep(500); }
      const dag = A();
      check('overdag geen kroegmuziek', dag && dag.barMusic && !dag.barMusic.playing && !dag.barMusic.pick, JSON.stringify(dag && dag.barMusic));
    } else check('kroegmuziek: kroeg en audiograaf', false, `${cafes.length} kroegen, audio ${!!A()}`);
  }
  // --- 3. dichtheid: polder en dorp (14.00, dinsdag) ---
  w.calendar.day = 5;
  const dichtheid = async (naam, x, y) => {
    uur = 14;
    await sta(x, y, 0, 25000);
    const s = ST.simStreekAt(map, x, y);
    const rijdend = w.vehicles.filter((v) => !v.parked && v.driver !== 'player' && Math.hypot(v.x - x, v.y - y) < 260);
    const soort = (v) => (v.isBike ? 'fiets' : v.isBus ? 'bus' : v.isBoat ? 'boot' : v.isMotor ? 'motor' : v.isScooter ? 'scooter' : v.countryDrive || v.farm ? 'land' : 'auto');
    const per = {}; for (const v of rijdend) per[soort(v)] = (per[soort(v)] || 0) + 1;
    const r = { streek: s.streek, voetgangers150: binnen(w.pedestrians, x, y, 150), autos260: per.auto || 0, verkeer260: per };
    uit.tellingen['dichtheid-' + naam] = r;
    return r;
  };
  const kerken = HP.HERKENNINGSPUNTEN.filter((q) => q.soort === 'church');
  const ezinge = kerken.find((q) => /Ezinge/.test(q.naam || q.name || ''));
  {
    const [lx, ly] = wgs(53.3000, 6.4560); // de polder tussen Ezinge en Aduard
    const q = map.nearestRoadPoint ? map.nearestRoadPoint(lx, ly, 300, true) : null;
    const pol = await dichtheid('polder', q ? q.x + 4 : lx, q ? q.y + 4 : ly);
    check('polder: platteland, weinig volk en weinig auto\'s', pol.streek === 'platteland' && pol.voetgangers150 <= 4 && pol.autos260 <= 8, JSON.stringify(pol));
    await shot('polder-dichtheid', 300);
    if (ezinge) {
      const dorp = await dichtheid('dorp', ezinge.x + 30, ezinge.y + 25);
      check('Ezinge: dorp, wat volk', dorp.streek === 'dorp', JSON.stringify(dorp));
    }
  }
  // --- 4. groepjes bij een dorpskerk op zondagochtend na de dienst (10.30) ---
  if (ezinge) {
    w.calendar.day = 3; // dag 3 is zondag (dag 1 vrijdag)
    uur = 10.5;
    const o = (map.findOpenSpawn && map.findOpenSpawn(ezinge.x + 45, ezinge.y + 35, 20)) || { x: ezinge.x + 45, y: ezinge.y + 35 };
    // met de rug naar de kerk: een groepje verschijnt alleen buiten beeld (isSpawnHidden), daarna omdraaien
    await sta(o.x, o.y, kijkNaar(o.x, o.y, ezinge.x, ezinge.y) + Math.PI, 1000);
    let bij = 0;
    for (let i = 0; i < 60; i++) { bij = w.pedestrians.filter((q) => q.venueGroup && Math.hypot(q.x - ezinge.x, q.y - ezinge.y) < 30).length; if (bij >= 2) break; await sleep(500); }
    uit.tellingen.kerk = { kerk: ezinge.naam || ezinge.name, bij };
    check('zondagochtend: een groepje bij de dorpskerk', bij >= 2, bij);
    const g = w.pedestrians.find((q) => q.venueGroup && Math.hypot(q.x - ezinge.x, q.y - ezinge.y) < 30);
    const z = g ? (map.findOpenSpawn && map.findOpenSpawn(g.x + 9, g.y + 7, 12)) || { x: g.x + 9, y: g.y + 7 } : o;
    await sta(z.x, z.y, kijkNaar(z.x, z.y, g ? g.x : ezinge.x, g ? g.y : ezinge.y) + 0.25, 1500);
    await shot('kerk-ezinge-zondag');
  } else check('dorpskerk Ezinge gevonden', false, kerken.length);
  // --- 5. melktijd: koeien met een hek lopen ernaar toe (17.45) ---
  {
    const plekken = [[53.3000, 6.4560], [53.3300, 6.4900], [53.2950, 6.5200], [53.3600, 6.5500], [53.2600, 6.4300], [53.3100, 6.6400]];
    const stats = () => CSD.countrysideStats(w) || {};
    uur = 12;
    let st = {};
    for (const [la, lo] of plekken) {
      const [x, y] = wgs(la, lo);
      await sta(x, y, 0, 3000);
      for (let i = 0; i < 25; i++) { st = stats(); if (st.gateCows >= 3) break; await sleep(1000); }
      if (st.gateCows >= 3) break;
    }
    uit.tellingen.koeienMetHek = st.gateCows || 0;
    check('koeien met een hek in de buurt', st.gateCows >= 3, JSON.stringify({ gateCows: st.gateCows, animals: st.animals }));
    if (st.gateCows >= 3 && st.gate0) {
      // dichterbij de wei staan, met zicht op het hek (dezelfde kudden blijven binnen HERD_R)
      const [gx, gy] = st.gate0;
      const o = { x: gx + 22, y: gy + 18 };
      await sta(o.x, o.y, kijkNaar(o.x, o.y, gx, gy), 8000);
      const gem = () => stats().gateDist || 0;
      const middag = gem();
      uur = 17.75;
      const tijdreeks = [];
      for (let i = 0; i < 12; i++) { await sleep(5000); tijdreeks.push(Math.round(gem())); }
      const melk = gem();
      uit.tellingen.melktijd = { pull: PA.milkingPull(17.75), middag: Math.round(middag), melktijd: Math.round(melk), tijdreeks, hour: w.dayNight && w.dayNight.hour };
      check('melktijd: de kudde trekt naar het hek', melk < middag * 0.7 || melk < 8, JSON.stringify(uit.tellingen.melktijd));
      await shot('melktijd-koeien-hek', 300);
    }
  }
} catch (e) {
  uit.fouten.push('script: ' + (e && e.stack ? e.stack : e));
}
clearInterval(skipper);
console.error('[perf-script] ' + JSON.stringify(uit)); // console.error: alleen die komt in het log van Electron
await sleep(500);
window.close();
