// Paginascript (G49, #1501): de fiets, de bushalte, de taxistandplaats en een eierbal met zijn verhaaltje in het echte spel.
// Start met: node scripts/qa/levendig_beeld.mjs --page=reizen_beeld.page.js --out=<map> (slot, wegwerpprofiel, sluit zelf af).
// Meet het optrekken, de bocht en de topsnelheid met en tegen de wind op een echte fiets met de echte toetsen (W, D), opent het
// menu van een halte en van een standplaats met E, maakt een rit met de bus en met de taxi, en pakt een eierbal op. Beelden:
// '[capture] <naam>'. Elke synthetische keydown krijgt een keyup.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__debug.world.player && window.__debug.world.map); i++) await sleep(500);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const uit = { controles: [], fouten: [], metingen: {} };
const check = (naam, ok, info = '') => { uit.controles.push({ naam, ok: !!ok, info: String(info).slice(0, 400) }); };
const origErr = console.error.bind(console);
console.error = (...a) => { uit.fouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };
window.addEventListener('error', (e) => uit.fouten.push('error: ' + e.message));

const cine = await imp('cinematics');
const V = await imp('vehicle');
const OV = await imp('ovmissie');
const FT = await imp('fasttravel');
const FTL = await imp('fasttravellive');
const FAC = (await imp('facilities')).FAC;
const SHOP = await imp('shopui');
const RR = await imp('reisrit');
const AT = await imp('achievementtracker');
const CF = await imp('cityfinds');
const MQ = await imp('missionquery');

const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
const tik = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const neer = (k, code) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); };
const op = (k, code) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); };
for (let i = 0; i < 20 && w.paused; i++) { tik(' ', 'Space'); await sleep(300); }
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const shot = async (naam, ms = 1200) => { await sleep(ms); console.log('[capture] ' + naam); await sleep(900); };
const wind = (angle, strength) => { w.weather = { ...(w.weather || {}), active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: angle, windStrength: strength, elapsed: 0, duration: Infinity }; };
const teleport = (x, y, a = 0) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0; p.z = 0; p.vz = 0; p.angle = a; w.camYaw = a;
};
w.clock = 14;
w.money = 800;
// na een sprong: wachten tot het laadscherm weg is (het spel houdt uiPaused vast zolang de buurt laadt)
const rustig = async (ms = 800) => { await sleep(ms); for (let i = 0; i < 160 && (w.uiPaused || w.paused); i++) await sleep(250); await sleep(500); };
// spelseconden (headless loopt het spel trager dan de klok)
const wachtSpel = async (s) => { const t0 = w.time; for (let i = 0; i < 600 && w.time - t0 < s; i++) await sleep(50); };

try {
  // --- 1. de fiets: een lange rechte weg in de stad ---
  let fiets = null;
  {
    let best = null;
    for (const r of map.roadsNear(p.x, p.y, 700)) {
      if (!r.pts || r.pts.length < 2 || r.bridge || r.tunnel) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i], b = r.pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len > 120 && (!best || len > best.len)) best = { a, b, len };
      }
    }
    check('een rechte weg van 120 m gevonden', !!best, best && Math.round(best.len));
    const ang = Math.atan2(best.b[1] - best.a[1], best.b[0] - best.a[0]);
    const rit = async (windAngle, sterkte, ms, label) => {
      teleport(best.a[0] + Math.cos(ang) * 5, best.a[1] + Math.sin(ang) * 5, ang);
      fiets = V.makeTwoWheeler('bike', p.x + Math.cos(ang) * 1.2, p.y + Math.sin(ang) * 1.2, ang, null, () => 0.1);
      await rustig(300);
      w.vehicles.push(fiets);
      p.enterVehicle(fiets, w);
      wind(windAngle, sterkte);
      await sleep(600);
      const t0 = w.time; let t20 = null; const snel = [];
      neer('w', 'KeyW');
      for (let i = 0; i < 2000 && w.time - t0 < ms / 1000; i++) {
        await sleep(30);
        const kmh = Math.abs(fiets.speed) * 3.6;
        snel.push(Math.round(kmh * 10) / 10);
        if (t20 === null && kmh >= 20) t20 = w.time - t0;
      }
      if (label) await shot(label, 0);
      op('w', 'KeyW');
      const top = Math.max(...snel);
      await sleep(300);
      const along = fiets.windAlong;
      p.exitVehicle(map, w);
      await sleep(400);
      w.vehicles.splice(w.vehicles.indexOf(fiets), 1);
      return { t20, top, along };
    };
    const kalm = await rit(0, 0, 4500, 'fiets-optrekken');
    uit.metingen.zonderWind = kalm;
    check('0 tot 20 km/u binnen 2,2 spelseconden (fysica 1,7 s; de toets en het eerste beeld tellen mee)', kalm.t20 !== null && kalm.t20 < 2.2, kalm.t20);
    check('topsnelheid rond 25 km/u', kalm.top > 23.5 && kalm.top < 26.5, kalm.top);
    const tegen = await rit(ang + Math.PI, 0.8, 4500, 'fiets-tegenwind');
    uit.metingen.tegenwind = tegen;
    check('tegen de wind in langzamer', tegen.top < kalm.top - 1 && tegen.top > kalm.top * 0.8, `${tegen.top} tegen ${kalm.top}, along ${tegen.along}`);
    const mee = await rit(ang, 0.8, 4500, null);
    uit.metingen.windMee = mee;
    check('wind mee iets sneller', mee.top >= kalm.top, `${mee.top} tegen ${kalm.top}`);
    // bocht: op snelheid een seconde vol D
    teleport(best.a[0] + Math.cos(ang) * 5, best.a[1] + Math.sin(ang) * 5, ang);
    fiets = V.makeTwoWheeler('bike', p.x + Math.cos(ang) * 1.2, p.y + Math.sin(ang) * 1.2, ang, null, () => 0.1);
    w.vehicles.push(fiets); p.enterVehicle(fiets, w); wind(0, 0);
    await sleep(500);
    neer('w', 'KeyW'); await wachtSpel(3);
    const a0 = fiets.angle, s0 = fiets.speed;
    neer('d', 'KeyD'); await wachtSpel(1);
    op('d', 'KeyD');
    await shot('fiets-bocht', 0);
    let da = fiets.angle - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    uit.metingen.bocht = { draai: Math.round(Math.abs(da) * 100) / 100, kmh: Math.round(s0 * 36) / 10 };
    check('een scherpe bocht: in 1 s vol sturen op 25 km/u minstens 70 graden (de framestap in headless schommelt)', Math.abs(da) > 1.2, da);
    // de running gag: na een tijdje fietsen tegen de wind in een droge opmerking
    op('w', 'KeyW'); await sleep(300); p.exitVehicle(map, w); await sleep(300);
    // op een verse fiets rechtdoor tegen de wind in (de opmerking komt na 7 spelseconden tegenwind, als je al 45 s fietst)
    teleport(best.a[0] + Math.cos(ang) * 5, best.a[1] + Math.sin(ang) * 5, ang);
    fiets = V.makeTwoWheeler('bike', p.x + Math.cos(ang) * 1.2, p.y + Math.sin(ang) * 1.2, ang, null, () => 0.1);
    w.vehicles.push(fiets); p.enterVehicle(fiets, w);
    p._windGag = { riding: 60, hold: 0, holdMee: 0, last: -1e9, n: 0, nMee: 0 };
    wind(ang + Math.PI, 0.9);
    await sleep(500);
    neer('w', 'KeyW');
    const tg = w.time; const diag = [];
    for (let i = 0; i < 800 && w.time - tg < 14 && p._windGag.n < 1; i++) { await sleep(50); if (i % 20 === 0) diag.push(`${(w.time - tg).toFixed(1)}s ${(fiets.speed * 3.6).toFixed(0)}km/u hold ${p._windGag.hold.toFixed(1)} along ${(fiets.windAlong || 0).toFixed(2)} ui ${!!w.uiPaused}`); }
    uit.metingen.gag = diag;
    await shot('fiets-tegenwind-opmerking', 900);
    if (MQ.isMissionActive()) check('tijdens een missie blijft de tegenwind stil (bedoeld)', p._windGag.n === 0 && p._windGag.hold > 0, `n ${p._windGag.n}, hold ${p._windGag.hold.toFixed(1)}`);
    else check('de tegenwind-opmerking staat in beeld', p._windGag.n >= 1, p._windGag.n);
    op('w', 'KeyW');
    await sleep(400);
    p.exitVehicle(map, w);
    wind(0, 0.2);
  }

  // --- 2. de bushalte: meerijden ---
  {
    const lines = V.getBusLines();
    const hs = OV.haltesNabij(lines, 300, 300, 1500).sort((a, b) => Math.hypot(a.x - 300, a.y - 300) - Math.hypot(b.x - 300, b.y - 300));
    check('haltes in de stad', hs.length > 0, hs.length);
    const h = hs[0];
    teleport(h.x + 1, h.y + 1, 0);
    await rustig(1500);
    tik('e', 'KeyE');
    await sleep(1200);
    check('het halte-menu is open', SHOP.isShopOpen());
    const tekst = (document.querySelector('.sm-root, .shop-menu, #shop-menu') || document.body).innerText || '';
    check('het menu heeft Meerijden', /Meerijden/.test(tekst), tekst.slice(0, 300));
    await shot('halte-menu', 400);
    SHOP.closeShopMenu({ save: false }); await sleep(600);
    check('geen pauzemenu na het sluiten', !w.paused, w.paused);
    const keuzes = FTL.fastTravelChoices(w, 'bus');
    uit.metingen.busBestemmingen = keuzes.map((k) => `${k.place.name} €${k.optie.price} ${k.optie.eta}`);
    check('bestemmingen met de bus', keuzes.length >= 3, keuzes.length);
    const k = keuzes.find((x) => x.place.soort === 'plek') || keuzes[0];
    const geld0 = w.money;
    FTL.startFastTravel(w, k.place, k.optie);
    let busLiep = false; for (let i = 0; i < 100 && !(busLiep = RR.isRitActive()) && w.money === geld0; i++) await sleep(100);
    check('de busrit begon (of was er al)', busLiep || w.money < geld0);
    await shot('busrit', 2500);
    for (let i = 0; i < 600 && RR.isRitActive(); i++) await sleep(150);
    await sleep(1500);
    const d = Math.hypot(p.x - k.place.x, p.y - k.place.y);
    check('aangekomen bij de bestemming', !RR.isRitActive() && d < 200, Math.round(d));
    check('betaald', w.money < geld0, `${geld0} -> ${w.money}`);
    await shot('bus-aangekomen', 500);
  }

  // --- 3. de taxistandplaats ---
  {
    const ranks = (FAC.byKind && FAC.byKind.get('taxi')) || [];
    check('taxistandplaatsen in de wereld', ranks.length > 5, ranks.length);
    const f = ranks.filter((r) => r.city).sort((a, b) => Math.hypot(a.x + 45, a.y - 956) - Math.hypot(b.x + 45, b.y - 956))[0] || ranks[0];
    teleport(f.x + 20, f.y + 20, 0);
    await rustig(1500);
    const open = map.findOpenSpawn(f.x, f.y, 25), road = map.nearestRoadPoint(f.x, f.y, 60);
    const s = FT.rankSpot(f, open, road);
    teleport(s.x + Math.cos(s.ang) * 1.4, s.y + Math.sin(s.ang) * 1.4, s.ang + Math.PI);
    w.camYaw = s.ang + Math.PI * 0.75;
    await rustig(1500);
    await shot('taxi-paal', 300);
    tik('e', 'KeyE');
    await sleep(1200);
    check('het taxi-menu is open', SHOP.isShopOpen());
    await shot('taxi-menu', 400);
    SHOP.closeShopMenu({ save: false }); await sleep(600);
    check('geen pauzemenu na het sluiten', !w.paused, w.paused);
    const keuzes = FTL.fastTravelChoices(w, 'taxi');
    uit.metingen.taxiBestemmingen = keuzes.map((k) => `${k.place.name} €${k.optie.price}`);
    const k = keuzes.find((x) => x.place.soort === 'plaats') || keuzes[keuzes.length - 1];
    const geld0 = w.money;
    FTL.startFastTravel(w, k.place, k.optie);
    let taxiLiep = false; for (let i = 0; i < 100 && !(taxiLiep = RR.isRitActive()) && w.money === geld0; i++) await sleep(100);
    check('de taxirit begon (of was er al)', taxiLiep || w.money < geld0);
    await shot('taxirit', 3000);
    for (let i = 0; i < 600 && RR.isRitActive(); i++) await sleep(150);
    await sleep(1500);
    check('met de taxi aangekomen', Math.hypot(p.x - k.place.x, p.y - k.place.y) < 250, `${k.place.name} ${Math.round(Math.hypot(p.x - k.place.x, p.y - k.place.y))}`);
    check('de taxi betaald', geld0 - w.money === k.optie.price, `${geld0 - w.money} tegen ${k.optie.price}`);
    // met sterren: niet
    w.wanted = 2;
    check('met sterren geen snelreis', FTL.fastTravelWhy(w) === FT.STERREN_TEKST, FTL.fastTravelWhy(w));
    w.wanted = 0;
  }

  // --- 4. een eierbal met zijn verhaaltje ---
  {
    const eggs = AT.getEierballen().filter((e) => !e.found);
    const e = eggs.sort((a, b) => Math.hypot(a.x - 214, a.y - 10) - Math.hypot(b.x - 214, b.y - 10))[0];
    teleport(e.x - 6, e.y, 0);
    await rustig(1500);
    await shot('eierbal-in-beeld', 300);
    teleport(e.x, e.y, 0);
    const titel = (CF.EGG_BY_ID.get(e.id) || {}).title || '';
    const hudTekst = () => (document.querySelector('#hud') || document.body).innerText || '';
    const te = w.time; for (let i = 0; i < 600 && !hudTekst().includes(titel) && w.time - te < 30; i++) await sleep(100);
    uit.metingen.eierbalKaartNa = +(w.time - te).toFixed(1);
    check('de kaart met de titel van de eierbal staat in beeld', hudTekst().includes(titel), titel);
    await shot('eierbal-kaart', 300);
    check('de eierbal is gevonden', AT.getEierballen().find((x) => x.id === e.id).found);
    const kaart = (document.querySelector('#hud') || document.body).innerText || '';
    check('de kaart noemt de wijk', /Binnenstad|Zuid|Oost|Noord|West/.test(kaart), kaart.slice(0, 300));
  }
} catch (err) {
  uit.fouten.push('script: ' + (err && err.stack ? err.stack.slice(0, 400) : err));
}
clearInterval(skipper);
uit.ok = uit.controles.every((c) => c.ok) && !uit.fouten.length;
return JSON.stringify(uit);
