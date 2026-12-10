window.__hl = {"items":[{"groep":"wereld","issue":1291,"naam":"waddenkust-avond","soort":"plek","waar":"plaats:Pieterburen","klok":21,"cams":[{"naam":"waddenkust-avond","afstand":70,"hoogte":22,"hoek":225,"doelHoogte":4}]},{"groep":"wereld","issue":1291,"naam":"lauwersmeer-avond","soort":"plek","waar":"plaats:Lauwersoog","klok":21,"cams":[{"naam":"lauwersmeer-avond","afstand":70,"hoogte":22,"hoek":225,"doelHoogte":4}]},{"groep":"wereld","issue":1291,"naam":"veenkolonien-avond","soort":"plek","waar":"plaats:Stadskanaal","klok":21,"cams":[{"naam":"veenkolonien-avond","afstand":70,"hoogte":22,"hoek":225,"doelHoogte":4}]},{"groep":"wereld","issue":1291,"naam":"stad-avond","soort":"plek","waar":"landmark:Martinitoren","klok":21,"cams":[{"naam":"stad-avond","afstand":160,"hoogte":30,"hoek":215,"doelHoogte":40}]},{"groep":"wereld","issue":1202,"naam":"mist","soort":"plek","waar":"landmark:Martinitoren","klok":13,"weer":"mist","cams":[{"naam":"mist-ver","afstand":350,"hoogte":25,"hoek":210,"doelHoogte":60,"fov":55},{"naam":"mist-dichtbij","afstand":140,"hoogte":12,"hoek":210,"doelHoogte":50,"fov":60}]},{"groep":"wereld","issue":1197,"naam":"zebrapad","soort":"plek","waar":"landmark:Grote Markt","klok":13,"cams":[{"naam":"straat-van-boven","afstand":14,"hoogte":20,"hoek":300,"fov":55}]},{"groep":"wereld","issue":1181,"naam":"vismarkt","soort":"plek","waar":"landmark:Vismarkt","klok":11,"speler":true,"cams":[{"naam":"vismarkt-boven","afstand":60,"hoogte":30,"hoek":200}]},{"groep":"wereld","issue":1195,"naam":"duiven","soort":"js","klok":13,"doe":"const PS = await H.imp('pigeonspots'); const s = PS.getPigeonSpotsForRender()[0]; if (!s) { H.noteer('geen duivenplek'); return; } H.meet('duivenplek', s.id + ' ' + (s.host || '')); await H.jump(s.x + 1.5, s.y + 1.2, 5000); const g = H.gh(s.x, s.y); H.cam(s.x + 3.2, s.y + 2.4, g + 1.5, s.x, s.y, g + 0.2, 45); await H.shot('duiven-dichtbij', 3000); H.camOff();"},{"groep":"wereld","issue":1189,"naam":"duifprompt","soort":"js","klok":13,"doe":"const PS = await H.imp('pigeonspots'); const s = PS.getPigeonSpotsForRender()[0]; if (!s) { H.noteer('geen duivenplek'); return; } await H.jump(s.x + 1.2, s.y + 0.8, 5000); await H.shot('te-voet-bij-duivenplek', 3000); H.meet('promptTekst', H.zichtbaar(/Fluit een duif|Niet nu/)); const VEH = await H.imp('vehicle'); const pt = H.map.nearestRoadPoint(s.x, s.y, 40, true, true); const v = pt && VEH.spawnVehicleOnRoad(H.map, pt.road, false, Math.random, false, false, pt, false, null); if (!v) { H.noteer('geen voertuig'); return; } v.road = null; v.perfTemp = true; v.x = s.x + 1.5; v.y = s.y + 1; v.speed = 0; H.w.vehicles.push(v); H.p.x = v.x; H.p.y = v.y; H.p.enterVehicle(v, H.w); await H.shot('in-auto-bij-duivenplek', 3000); H.p.exitVehicle(H.map, H.w); const i = H.w.vehicles.indexOf(v); if (i >= 0) H.w.vehicles.splice(i, 1);"},{"groep":"wereld","issue":1198,"naam":"spraakbubbels","soort":"js","klok":13,"doe":"await H.jump(...H.stad, 6000); const peds = (H.w.pedestrians || []).filter((q) => q.state === 'wander' && !q.isCop).map((q) => [Math.hypot(q.x - H.p.x, q.y - H.p.y), q]).filter((a) => a[0] < 25).sort((a, b) => a[0] - b[0]).slice(0, 3).map((a) => a[1]); const zinnen = ['Moi, nog een bakkie?', 'Mooi weer vandaag, he.', 'Heb je dat van die snackwagen gehoord?']; peds.forEach((q, i) => { q.speechText = zinnen[i]; q.speechUntil = H.w.time + 40; }); H.meet('sprekers', peds.length); const PF = await H.imp('phonefeed'); PF.notifyPhone(H.w, { text: 'Kiekdoar: Een snelle auto en drie politiewagens maken een rondje Groningen. Het verkeer vraagt om ruimte.', from: 'Kiekdoar', app: 'nieuws', duration: 12 }); await H.shot('bubbels-en-nieuwskaart', 2500);"},{"groep":"wereld","issue":1175,"naam":"hud-rijden","soort":"hud","waar":"stad","voertuig":true,"snelheid":14,"wanted":3},{"groep":"wereld","issue":1175,"naam":"hud-te-voet","soort":"hud","waar":"stad","wanted":0},{"groep":"reis","issue":882,"naam":"taxirit","soort":"js","limietS":110,"doe":"H.film(true); const RK = await H.imp('reiskaart'); const RR = await H.imp('reisrit'); const idx = await fetch('/world/index-provincie.json').then((r) => r.json()).then((j) => j.global); const van = idx.places.find((q) => q.name === 'Groningen'); const naar = idx.places.find((q) => q.name === 'Winsum'); await H.jump(van.x, van.y, 6000); H.w.money = 900; H.w.wanted = 0; const opties = RK.reisOptiesVoor(H.w, { x: naar.x, y: naar.y, name: naar.name }); H.meet('opties', opties.map((o) => o.id + (o.disabled ? '(uit)' : ''))); const o = opties.find((q) => q.id === 'taxi'); if (!o) { H.noteer('geen taxi-optie'); return; } let klaar = null; const t0 = performance.now(); RR.startMeerijden(H.w, o, { x: naar.x, y: naar.y, name: naar.name }).then((r) => { klaar = r; }); for (const s of [3, 7, 11]) { while (!klaar && (performance.now() - t0) / 1000 < s) await H.sleep(100); if (klaar) break; await H.shot('taxirit-' + s + 's', 50); } for (let i = 0; i < 600 && !klaar; i++) await H.sleep(100); H.meet('uitkomst', String(klaar));"},{"groep":"reis","issue":926,"naam":"treinrit","soort":"js","limietS":110,"doe":"H.film(true); const RK = await H.imp('reiskaart'); const RR = await H.imp('reisrit'); const idx = await fetch('/world/index-provincie.json').then((r) => r.json()).then((j) => j.global); const van = idx.places.find((q) => q.name === 'Groningen'); const naar = idx.places.find((q) => q.name === 'Delfzijl'); await H.jump(van.x, van.y, 6000); H.w.money = 900; H.w.wanted = 0; const opties = RK.reisOptiesVoor(H.w, { x: naar.x, y: naar.y, name: naar.name }); H.meet('opties', opties.map((o) => o.id + (o.disabled ? '(uit)' : ''))); const o = opties.find((q) => q.id === 'trein'); if (!o) { H.noteer('geen trein-optie'); return; } let klaar = null; const t0 = performance.now(); RR.startMeerijden(H.w, o, { x: naar.x, y: naar.y, name: naar.name }).then((r) => { klaar = r; }); for (const s of [4, 9, 14]) { while (!klaar && (performance.now() - t0) / 1000 < s) await H.sleep(100); if (klaar) break; await H.shot('treinrit-' + s + 's', 50); } for (let i = 0; i < 600 && !klaar; i++) await H.sleep(100); H.meet('uitkomst', String(klaar));"},{"groep":"reis","issue":1019,"naam":"taxi-opties-dichtbij","soort":"js","doe":"const RK = await H.imp('reiskaart'); await H.jump(...H.stad, 5000); H.w.money = 900; H.w.wanted = 0; const uit = {}; for (const d of [150, 400, 2000]) uit[d + 'm'] = RK.reisOptiesVoor(H.w, { x: H.p.x + d, y: H.p.y, name: 'test' }).map((o) => o.id + (o.disabled ? '(uit)' : '')); H.meet('optiesPerAfstand', uit);"}]};
// Page half van scripts/qa/hertest_lijst.mjs (desktop --perf-script body): werkt een lijst hertestpunten af en maakt per punt
// 1-3 beelden. window.__hl = { items: [...] } staat ervoor. Elk item:
//   { issue, naam, soort: 'plek' | 'menu' | 'hud' | 'js', klok?, weer?, dag?, ... }
//   plek: { waar: 'stad' | 'plaats:Usquert' | 'landmark:Martinitoren' | [x, y], dx?, dy?, speler?: true,
//           cams: [{ naam, afstand, hoogte, hoek (graden, 0 = oost), fov?, doelHoogte? }] }  (camera kijkt naar het punt)
//   menu: { tab, sub? }                                  (het echte pauzemenu in de draaiende wereld)
//   hud:  { waar?, wanted?, voertuig?: true, snelheid? }  (HUD te voet of in een voertuig)
//   js:   { doe: '<code>' }                              (async body met H in scope; H.shot(naam) maakt een beeld)
// weer: 'helder' | 'bewolkt' | 'mist' | 'regen'; klok in uren; dag zet de kalenderdag vast (verhaal klemt hem anders).
// Beelden: '[capture] <issue>-<naam>' -> <smoke>-<issue>-<naam>.png. Eén item dat omvalt houdt de rest niet tegen.
// Alleen het wegwerpprofiel wordt geraakt; elke synthetische keydown krijgt een keyup.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__hl || { items: [] };
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const loading = () => document.querySelector('.ls.on:not(.out)');
const ready = () => window.__debug && window.__debug.world && window.__debug.world.map && document.body.classList.contains('game-started') && !loading();
for (let i = 0; i < 240 && !ready(); i++) { if (!document.body.classList.contains('game-started') && i % 8 === 7) tap('Enter', 'Enter'); await sleep(1000); }
const cine = await imp('cinematics');
// filmpjes van het spel gaan weg, behalve onze eigen camera en wat een item zelf wil zien (H.film(true), bv. een taxirit)
let hlCam = null, filmMag = false;
const skipper = setInterval(() => { if (cine.isCinematicActive() && !hlCam && !filmMag) cine.skipCinematic(); }, 150);
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) await sleep(250);
for (let k = 0; k < 8 && window.__debug.world.paused; k++) { tap(' ', 'Space'); await sleep(700); }
await sleep(3000);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
w.devInvuln = true; D.input.canLock = () => false; if (document.pointerLockElement) document.exitPointerLock();
const PM = await imp('pausemenu'); const DN = await imp('daynight'); const { P } = await imp('worldframe');
let SHUI = null; try { SHUI = await imp('shopui'); } catch (e) { /* geen winkel-ui */ }
const beat = setInterval(() => console.error('[hertest-lijst] hartslag ' + Math.round(performance.now() / 1000)), 10000);
const index = await fetch('/world/index-provincie.json').then((r) => r.json()).then((j) => j.global).catch(() => ({ places: [] }));
const stad = P(100, 77);
const gh = (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0);

// klok en weer vasthouden zolang een item loopt
const WEER = {
  helder: { kind: 'helder', overcast: 0, mist: 0, intensity: 0, wet: 0 },
  bewolkt: { kind: 'helder', overcast: 0.8, mist: 0.1, intensity: 0, wet: 0 },
  mist: { kind: 'helder', overcast: 0.4, mist: 0.9, intensity: 0, wet: 0 },
  regen: { kind: 'regenbui', overcast: 0.8, mist: 0.2, intensity: 0.6, wet: 0.7, active: true, peak: 0.6 },
};
let vast = { klok: 14, weer: 'helder' };
const zetVast = () => {
  const s = WEER[vast.weer] || WEER.helder;
  w.clock = vast.klok;
  w.weather = { active: !!s.active, timer: 1e9, kind: s.kind, peak: s.peak || 0, intensity: s.intensity, wet: s.wet, overcast: s.overcast, mist: s.mist, windAngle: 0.9, elapsed: 30, duration: Infinity };
  w.mist = s.mist; w.overcast = s.overcast;
  if (DN.refreshDayNight) DN.refreshDayNight(w);
};
const houd = setInterval(zetVast, 400);
let dagVast = false, dagOud = null;
const zetDag = (n) => {
  if (!w.calendar) return;
  if (n == null) { if (dagVast) { Object.defineProperty(w.calendar, 'day', { value: dagOud, writable: true, enumerable: true, configurable: true }); dagVast = false; } return; }
  if (!dagVast) dagOud = w.calendar.day;
  Object.defineProperty(w.calendar, 'day', { get: () => n, set: () => {}, enumerable: true, configurable: true }); dagVast = true;
};

const waarNaar = (waar) => {
  if (!waar || waar === 'stad') return stad.slice();
  if (Array.isArray(waar)) return waar.slice();
  const [soort, ...rest] = String(waar).split(':'); const naam = rest.join(':').toLowerCase();
  if (soort === 'plaats') { const q = index.places.find((x) => x.name.toLowerCase() === naam); if (q) return [q.x, q.y]; }
  if (soort === 'landmark') { const l = (map.meta.landmarks || []).find((x) => x.name.toLowerCase() === naam) || (map.meta.landmarks || []).find((x) => x.name.toLowerCase().includes(naam)); if (l) return [l.x, l.y]; }
  throw new Error('plek niet gevonden: ' + waar);
};
const camOff = () => { hlCam = null; if (cine.isCinematicActive()) cine.skipCinematic(); w.cameraOverride = null; };
const cam = (x, y, z, lx, ly, lz, fov = 60) => {
  hlCam = { position: { x, y, z }, lookAt: { x: lx, y: ly, z: lz }, fov, cut: true };
  if (!cine.isCinematicActive()) cine.playCinematic({ id: 'hl-view', duration: 3600, priority: 9, letterbox: false, skippable: false, hidePlayers: false, shot: () => hlCam });
};
const jump = async (x, y, settle = 5000) => {
  camOff(); if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
  for (let i = 0; i < 40 && !loading(); i++) await sleep(100);
  for (let i = 0; i < 450 && loading(); i++) await sleep(100);
  await sleep(settle); p.x = x; p.y = y; p.gz = gh(x, y);
};
const sluit = async () => {
  for (let i = 0; i < 2; i++) { tap('Escape', 'Escape'); await sleep(300); }
  try { PM.closePauseMenu(); } catch (e) { /* niet open */ }
  try { if (SHUI) SHUI.closeShopMenu({ save: false }); } catch (e) { /* niet open */ }
  await sleep(400);
};
const rapport = [];
let huidig = null;
const shot = async (naam, wacht = 1200) => {
  await sleep(wacht);
  const n = String(huidig.issue) + '-' + String(naam).replace(/[^\w.-]+/g, '_');
  console.log('[capture] ' + n); huidig.beelden.push(n); await sleep(800);
};
const zichtbaar = (re) => [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && e.offsetParent !== null && re.test(e.textContent || '')).slice(0, 6).map((e) => e.textContent.trim().slice(0, 100));
const H = { D, w, p, map, P, stad, gh, imp, sleep, tap, key, cine, PM, jump, cam, camOff, sluit, waarNaar, zichtbaar, get shot() { return shot; }, film: (aan) => { filmMag = !!aan; }, noteer: (t) => huidig.notities.push(String(t)), meet: (k, v) => { huidig.meting[k] = v; } };
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;

const draaiItem = async (it) => {
  vast = { klok: it.klok != null ? it.klok : 14, weer: it.weer || 'helder' }; zetVast();
  zetDag(it.dag != null ? it.dag : null);
  if (it.soort === 'plek') {
    const [bx, by] = waarNaar(it.waar);
    const x = bx + (it.dx || 0), y = by + (it.dy || 0);
    await jump(x, y, it.settle || 6000);
    const gz = gh(x, y);
    huidig.meting.plek = [Math.round(x), Math.round(y), +gz.toFixed(1)];
    if (it.speler) { camOff(); await shot('speler', 1500); }
    for (const c of it.cams || []) {
      const a = (c.hoek || 0) * Math.PI / 180, r = c.afstand != null ? c.afstand : 40;
      const cx = x + (c.ox || 0) + Math.cos(a) * r, cy = y + (c.oy || 0) + Math.sin(a) * r;
      const cz = (c.absoluut ? 0 : Math.max(gz, gh(cx, cy))) + (c.hoogte != null ? c.hoogte : 30);
      cam(cx, cy, cz, x + (c.ox || 0), y + (c.oy || 0), gz + (c.doelHoogte || 0), c.fov || 60);
      await shot(c.naam || 'cam', c.wacht || 3500);
    }
    camOff();
  } else if (it.soort === 'menu') {
    PM.openPauseMenu(it.tab, it.sub ? { sub: it.sub } : {}); await shot(it.naam || it.tab, it.wacht || 2200);
    if (it.scroll) { const sc = document.querySelector('#pause-menu .pm-body, #pause-menu [data-scroll], #pause-menu'); if (sc) sc.scrollTop = sc.scrollHeight; await shot((it.naam || it.tab) + '-onder', 900); }
    await sluit();
  } else if (it.soort === 'hud') {
    const [x, y] = waarNaar(it.waar); await jump(x, y, it.settle || 4000);
    let v = null;
    if (it.voertuig) {
      const VEH = await imp('vehicle'); const pt = map.nearestRoadPoint(p.x, p.y, 60, true, true);
      v = pt && VEH.spawnVehicleOnRoad(map, pt.road, false, Math.random, false, false, pt, false, null);
      if (v) { v.road = null; v.perfTemp = true; w.vehicles.push(v); p.x = v.x; p.y = v.y; p.enterVehicle(v, w); await sleep(900); } else H.noteer('geen voertuig');
    }
    const sp = v ? setInterval(() => { v.speed = it.snelheid || 0; }, 50) : null;
    w.wanted = it.wanted || 0;
    await shot(it.naam || 'hud', it.wacht || 2500);
    w.wanted = 0; if (sp) clearInterval(sp);
    if (v) { p.exitVehicle(map, w); const i = w.vehicles.indexOf(v); if (i >= 0) w.vehicles.splice(i, 1); }
  } else if (it.soort === 'js') {
    await new AsyncFunction('H', it.doe)(H);
  } else throw new Error('onbekende soort ' + it.soort);
};

for (const it of CFG.items) {
  huidig = { issue: it.issue, naam: it.naam || '', soort: it.soort, beelden: [], notities: [], meting: {}, ok: true };
  console.error('[hertest-lijst] item ' + it.issue + ' ' + (it.naam || ''));
  const t0 = performance.now();
  try { await Promise.race([draaiItem(it), sleep((it.limietS || 120) * 1000).then(() => { throw new Error('tijdslimiet item'); })]); } catch (e) { huidig.ok = false; huidig.fout = String(e && e.message || e).slice(0, 300); }
  filmMag = false;
  try { camOff(); await sluit(); w.wanted = 0; } catch (e) { /* opruimen */ }
  huidig.ms = Math.round(performance.now() - t0);
  rapport.push(huidig);
  console.log('[hertest-lijst] ' + JSON.stringify(huidig));
}
zetDag(null);
clearInterval(houd); clearInterval(beat); clearInterval(skipper);
return JSON.stringify({ items: rapport });
