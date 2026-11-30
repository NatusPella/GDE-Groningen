// Beeldcontrole voetbal 29-11 (groep voetbal): startflow, stadion, spelers, animaties, camera's, overlay, training en penalty. Zelfde opzet als voetbal_scenes.js.
// Samen spelen: alles draait lokaal in een spel; er gaat niets over het net.
// Samen spelen: alles draait lokaal in een spel.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const ONLY = (window.__shotsOnly || '').split(',').filter(Boolean);
const want = (nr) => !ONLY.length || ONLY.includes(String(nr));
const imp = (f) => import('/js/' + f + '.js');
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code) => { key(k, code, 'keydown'); key(k, code, 'keyup'); };
const log = (o) => console.error('[vb] ' + JSON.stringify(o));
const loading = () => document.querySelector('.ls.on:not(.out)');
const ready = () => window.__debug && window.__debug.world && window.__debug.world.map && document.body.classList.contains('game-started') && !loading();
for (let i = 0; i < 240 && !ready(); i++) { if (!document.body.classList.contains('game-started') && i % 8 === 7) tap('Enter', 'Enter'); await sleep(1000); }
const cine = await imp('cinematics');
const skipper = setInterval(() => { if (cine.isCinematicActive() && !cine.isCinematicActive('vb-view')) cine.skipCinematic(); }, 100);
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) await sleep(250);
for (let k = 0; k < 8 && window.__debug.world.paused; k++) { tap(' ', 'Space'); await sleep(700); }
await sleep(3000);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
w.devInvuln = true; D.input.canLock = () => false; if (document.pointerLockElement) document.exitPointerLock();
{ const ss0 = document.querySelector('#start-screen'); if (ss0) ss0.style.display = 'none'; }
const PM = await imp('pausemenu'); const DN = await imp('daynight'); const BUSY = await imp('busy');
const CL = await imp('voetbalcarrierelive'); const VB = await imp('voetbal');
const C = await imp('voetbalcarriere'); const PK = await imp('voetbalparken');
const gh = (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) || 0 : 0);
let klok = 15;
const fix = () => { w.clock = klok; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); };
const houd = setInterval(fix, 400);
// de carrière in een opslag in het geheugen: nooit gde-voetbalcarriere-v1 in het profiel
const mem = new Map();
CL.useStorage({ getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) });
for (let i = 0; i < 40 && CL.getIndex().parkCount < 20; i++) await sleep(250);
// de geluiden die het spel vraagt (met --stil speelt er niets af; dit toont alleen dat de haak afgaat)
const gehoord = new Map();
const tapAudio = () => { const q = w.audioEvents || (w.audioEvents = []); if (q.__vb) return; const op = q.push; q.push = function (...a) { for (const e of a) if (e && e.kind === 'fx') gehoord.set(e.name, (gehoord.get(e.name) || 0) + 1); return op.apply(this, a); }; q.__vb = true; };
const audioTap = setInterval(tapAudio, 50);
let pose = null;
const camOff = () => { pose = null; if (cine.isCinematicActive('vb-view')) cine.skipCinematic(); w.cameraOverride = null; };
const ensureCam = () => { if (pose && !cine.isCinematicActive('vb-view')) cine.playCinematic({ id: 'vb-view', duration: 3600, priority: 9, letterbox: false, skippable: false, hidePlayers: false, shot: () => pose }); };
const cam = (x, y, z, lx, ly, lz, fov = 60) => { pose = { position: { x, y, z }, lookAt: { x: lx, y: ly, z: lz }, fov, cut: true }; ensureCam(); };
const jump = async (x, y, settle = 5000) => {
  camOff(); if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
  for (let i = 0; i < 40 && !loading(); i++) await sleep(100);
  for (let i = 0; i < 450 && loading(); i++) await sleep(100);
  await sleep(settle); p.x = x; p.y = y; p.gz = gh(x, y); fix();
};
let cur = null;
const report = [];
const shot = async (name, wait = 1500) => {
  ensureCam(); await sleep(wait); ensureCam(); await sleep(150); fix();
  const was = window.__capAck || 0;
  console.log('[capture] b' + cur + '-' + name);
  for (let i = 0; i < 600 && (window.__capAck || 0) <= was; i++) await sleep(100);
  await sleep(200);
};
const reset = async () => {
  window.__vbQaCam = null;
  camOff();
  try { BUSY.quitRunningActivities(w); } catch (e) { log({ reset: 'activiteiten: ' + e.message }); }
  try { if (window.__voetbal) window.__voetbal.quit(); } catch (e) { /* geen wedstrijd */ }
  for (let i = 0; i < 20 && cine.isCinematicActive(); i++) { cine.skipCinematic(); await sleep(150); }
  try { PM.closePauseMenu(); } catch (e) { /* niet open */ }
  w.cinematicHidePlayers = false; w.cinematicHideNav = false; w.cameraOverride = null; w.paused = false;
  for (const el of document.querySelectorAll('.bm-moment, .big-moment')) el.remove();
  await sleep(500);
};
const scene = async (nr, fn) => {
  if (!want(nr)) return;
  cur = nr; console.error('[vb] scene ' + nr);
  const ev = { nr, ok: true };
  try { await fn(ev); } catch (e) { ev.ok = false; ev.fout = String(e && e.stack || e).slice(0, 400); }
  log(ev); report.push(ev);
  await reset();
};
// de voetbalcarrière open zoals in een save van akte 4: de verhaalpoort (story.js) met 'voetbal' in gate.open; daarna volgen menu, poort en Te doen vanzelf
const ST = await imp('story');
const open = () => {
  const sv = ST.getStorySave(), g = sv.gate && sv.gate.v === 1 && Array.isArray(sv.gate.open) ? sv.gate : { v: 1, open: [] };
  if (!g.open.includes('voetbal')) { sv.gate = { v: 1, open: [...g.open, 'voetbal'] }; ST.applyStorySave(sv); }
};
const start = (char = 'tammo') => { if (!CL.hasCareer()) CL.createNew(w, char, 0); return CL.getCareer(); };
// een onderdeel van het menu openen: eerst dicht, anders blijft een open ouder (Loopbanen) staan
const menu = async (naam, wacht = 2000) => { try { PM.closePauseMenu(); } catch (e) { /* dicht */ } await sleep(400); PM.openPauseMenu(naam); await sleep(wacht); };
const klik = async (sel, wacht = 900) => { const b = document.querySelector(sel); if (b) b.click(); await sleep(wacht); return !!b; };
// het park van de volgende thuiswedstrijd en de plek van het veld (zoals launchCareerMatch hem uitrekent)
const siteOf = (m) => { const pp = PK.pitchPlacement(m.park); return { x: pp.x, y: pp.y, a: pp.angle - Math.PI / 2, fits: pp.fits }; };
const toWorld = (s, fx, fy) => { const lx = -fx, ca = Math.cos(s.a), sa = Math.sin(s.a); return { x: s.x + lx * ca - fy * sa, y: s.y + lx * sa + fy * ca }; };
const overlap = (sel) => { // per lijstregel: lopen de kinderen over elkaar heen?
  const out = [];
  for (const li of document.querySelectorAll(sel)) {
    const kids = [...li.children].map((k) => k.getBoundingClientRect());
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) { const a = kids[i], b = kids[j]; const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left); if (ox > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push({ tekst: li.textContent.slice(0, 40), ox: Math.round(ox) }); }
  }
  return out;
};


// ---- hulpjes voor de voetbalbeeldcontrole (QA 29-11) ----
const hold = async (k, code, ms) => { key(k, code, 'keydown'); await sleep(ms); key(k, code, 'keyup'); };
const buiten = (sel) => { // elementen die buiten het scherm vallen of waarvan de tekst afgekapt wordt
  const out = [], W = window.innerWidth, H = window.innerHeight;
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push({ el: (el.className || el.tagName).toString().slice(0, 30), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) });
    else if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible') out.push({ el: (el.className || el.tagName).toString().slice(0, 30), scrollW: el.scrollWidth, clientW: el.clientWidth });
  }
  return out.slice(0, 8);
};
const kaartStap = () => { const k = document.querySelector('.vbs-kaart'); return k ? k.dataset.stap : null; };
const vb = () => window.__voetbal;
const tot = async (fn, ms = 8000) => { for (let t = 0; t < ms; t += 100) { if (fn()) return true; await sleep(100); } return false; };
const klikId = async (id, wacht = 900) => { const b = document.querySelector(`.vbs-kaart button[data-id="${id}"]`); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); await sleep(wacht); return !!b; };

// 1. De startflow: wedstrijdkaart, Aanpassen, een keuzescherm, uitleg, opstelling, 3-2-1 en Aftrap
await scene('start', async (ev) => {
  ev.vw = [window.innerWidth, window.innerHeight];
  vb().menu(); await tot(() => kaartStap(), 4000);
  ev.eerste = kaartStap();
  await shot('1-kaart', 600);
  ev.kaartBuiten = buiten('.vbs-kaart, .vbs-kaart *');
  ev.kaartTekst = (document.querySelector('.vbs-kaart') || {}).innerText;
  if (kaartStap() === 'uitleg') { ev.uitlegEerste = true; await shot('1b-uitleg-eerst', 400); await klikId('ok'); }
  if (kaartStap() === 'kaart' || kaartStap() === 'wedstrijd') await shot('1c-kaart-na', 300);
  await klikId('aanpassen'); ev.aanpas = kaartStap(); await shot('2-aanpassen', 600);
  ev.aanpasBuiten = buiten('.vbs-kaart, .vbs-kaart *');
  const rij = document.querySelector('.vbs-kaart button[data-id^="rij:"]'); if (rij) { rij.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); await sleep(800); ev.keuze = kaartStap(); await shot('3-keuze', 400); ev.keuzeBuiten = buiten('.vbs-kaart, .vbs-kaart *'); await klikId('terug', 600); }
  await klikId('ok', 700); ev.naKlaar = kaartStap();
  await klikId('uitleg', 800); ev.uitlegStap = kaartStap(); await shot('4-uitleg', 500); ev.uitlegBuiten = buiten('.vbs-kaart, .vbs-kaart *');
  await klikId('terug', 600); await klikId('ok', 600);
  ev.nu = kaartStap();
  if (ev.nu === 'kaart') await klikId('ok', 900);
  if (kaartStap() === 'uitleg') { ev.uitlegAuto = true; await shot('4b-uitleg-auto', 300); await klikId('ok', 900); }
  ev.gestart = !!vb().state();
  await tot(() => document.querySelector('.vbtv-kolom') || vb().state(), 6000);
  await sleep(1800); await shot('5-opstelling', 300);
  ev.opstellingBuiten = buiten('.vbtv-kolom, .vbtv-kolom *, .vbtv-kop');
  ev.overlapThuis = overlap('.vbtv-kolom:not(.vbtv-kolom--uit) li'); ev.overlapUit = overlap('.vbtv-kolom--uit li');
  tap('f', 'KeyF'); // door naar het aftellen
  const gezien = new Set();
  for (let t = 0; t < 12000; t += 80) {
    const e = document.querySelector('.vbs-tel');
    if (e) { const tx = e.textContent.trim(); if (!gezien.has(tx)) { gezien.add(tx); ev.tel = [...gezien]; if (gezien.size <= 4) await shot('6-tel-' + tx.replace('!', ''), 0); } }
    if (gezien.has('Aftrap!')) break;
    await sleep(80);
  }
  await sleep(1500); await shot('7-spel-begin', 200);
  ev.hud = (document.querySelector('.vb-hint') || document.body).innerText.slice(0, 160);
});

// ---- stadion en wedstrijd ----
const FJ = await imp('fansjaal'); const AC = await imp('arenacrowd'); const AL = await imp('arenalive');
let dagNr = null;
const zetDag = (d) => { dagNr = d; try { Object.defineProperty(w.calendar, 'day', { get: () => dagNr, set: () => {}, configurable: true }); } catch (e) { /* al vast */ } };
const vindDag = (kind) => { for (let d = 3; d < 400; d++) if (FJ.matchOnDay(d) === kind) return d; return null; };
const grond = (x, y) => { try { const r = map.surfaceAt(x, y, { z: 0, ribbon: null }); if (r && Number.isFinite(r.z)) return r.z; } catch (e) { /* geen grond */ } return gh(x, y); };
const CX = 1804.3, CY = 1458.1;
const veld = (fx, fy, fz = 0) => { const s = vb().plek(), lx = -fx, ca = Math.cos(s.a), sa = Math.sin(s.a); return { x: s.x + lx * ca - fy * sa, y: s.y + lx * sa + fy * ca, z: grond(s.x, s.y) + fz }; };
const camV = (a, b, fov = 55) => { const A = veld(a[0], a[1], a[2]), B = veld(b[0], b[1], b[2]); window.__vbQaCam = { position: { x: A.x, y: A.y, z: A.z }, lookAt: { x: B.x, y: B.y, z: B.z }, fov, cut: true }; };
const camVaf = () => { window.__vbQaCam = null; };
const naarStadion = async () => { await jump(CX + 4, CY + 60, 6000); };
const zetKlok = (u) => { klok = u; fix(); };
const spel = async (opt = null) => {
  vb().start(true, opt);
  await tot(() => vb().state(), 8000);
  for (let i = 0; i < 30 && vb().state() && vb().state().fase !== 'spel'; i++) { tap('f', 'KeyF'); await sleep(450); }
  await sleep(1200);
  return vb().state();
};
const ik = () => { const s = vb().sim(); return s.spelers[s.mensen[0].ctl]; };
const rapportPlayers = () => { const s = vb().sim(); return s.spelers.map((p) => ({ id: p.id, team: p.team, rol: p.rol, x: +p.x.toFixed(1), y: +p.y.toFixed(1), slot: p.slot })).slice(0, 12); };

// 2. Het stadion zonder wedstrijd: leeg overdag, wedstrijddag (vol, golf), nacht
await scene('stadion', async (ev) => {
  const rustig = vindDag(null), thuis = vindDag('home'); ev.dagen = { rustig, thuis, ko: FJ.KICKOFF.home };
  await naarStadion();
  // leeg overdag
  zetDag(rustig); zetKlok(12);
  cam(CX + 70, CY + 75, grond(CX, CY) + 42, CX, CY, grond(CX, CY) + 4, 55); await shot('1-leeg-dag-schuin', 2500);
  cam(CX, CY + 95, grond(CX, CY) + 16, CX, CY, grond(CX, CY) + 8, 60); await shot('2-leeg-dag-zuid', 800);
  // wedstrijddag, tijdens de wedstrijd (vol)
  zetDag(thuis); zetKlok(FJ.KICKOFF.home + 0.5);
  await sleep(3000);
  cam(CX + 70, CY + 75, grond(CX, CY) + 42, CX, CY, grond(CX, CY) + 4, 55); await shot('3-wedstrijddag-schuin', 3000);
  cam(CX, CY + 95, grond(CX, CY) + 16, CX, CY, grond(CX, CY) + 8, 60); await shot('4-wedstrijddag-zuid', 800);
  cam(CX - 15, CY - 20, grond(CX, CY) + 14, CX + 20, CY + 30, grond(CX, CY) + 10, 60); await shot('5-wedstrijddag-in-de-tribune', 800);
  // de golf
  try { AL.live.reaction.waveAt = AL.live.now; AL.live.reaction.waveFrom = 0; ev.golf = true; } catch (e) { ev.golf = 'fout ' + e.message; }
  cam(CX + 60, CY + 60, grond(CX, CY) + 30, CX, CY, grond(CX, CY) + 6, 60); await shot('6-golf', 3500);
  // nacht, lichtmasten en scorebord
  zetKlok(FJ.KICKOFF.home + 4.2 > 24 ? 22 : 22.5);
  await sleep(3000);
  cam(CX + 70, CY + 75, grond(CX, CY) + 42, CX, CY, grond(CX, CY) + 4, 55); await shot('7-nacht-schuin', 3000);
  ev.occ = { ...AL.live.occ };
});

// 3. Een vrij spel in het stadion: wedstrijdkaart, vol publiek, nacht, spelers en veld
await scene('vrij', async (ev) => {
  zetDag(vindDag(null)); zetKlok(15);
  await naarStadion();
  ev.state = await spel({ formaat: 'klein', duur: 'normaal', stand: 'standaard' });
  ev.spelers = rapportPlayers();
  await shot('1-vrij-spel-dag', 1500);
  for (let k = 0; k < 4; k++) { tap('3', 'Digit3'); await sleep(2200); ev['cam' + k] = (document.querySelector('.mg-flash, .big-moment, .bm-moment') || {}).textContent || ''; await shot('2-cam-' + k, 400); }
  zetKlok(21.5); await sleep(3500); await shot('3-vrij-spel-nacht', 800);
  tap('3', 'Digit3'); await sleep(2000); await shot('3b-nacht-cam', 400);
});

// 4. Spelers dichtbij: tenue, rugnummers, keeper, scheidsrechter, bal en veld; en de animaties
await scene('spelers', async (ev) => {
  zetDag(vindDag(null)); zetKlok(15);
  await naarStadion();
  ev.state = await spel({ formaat: 'klein', duur: 'normaal', stand: 'standaard' });
  const s = vb().sim(); const me = ik(); ev.ik = { id: me.id, x: me.x, y: me.y, team: me.team };
  w.paused = false;
  const rond = (p, d = 6, h = 2.2, dx = 0.6) => camV([p.x + d * dx, p.y - d, h], [p.x, p.y, 1.1], 50);
  rond(me, 5, 1.8); await shot('1-ik-voor', 700);
  const keeper = s.spelers.find((p) => p.rol === 'keeper' && p.team === 1) || s.spelers[s.spelers.length - 1];
  const keeper0 = s.spelers.find((p) => p.rol === 'keeper' && p.team === 0);
  ev.keepers = [keeper && keeper.id, keeper0 && keeper0.id];
  if (keeper) { camV([keeper.x + 3, keeper.y - 6, 1.8], [keeper.x, keeper.y, 1.1], 45); await shot('2-keeper-uit', 800); }
  if (keeper0) { camV([keeper0.x + 3, keeper0.y + 6, 1.8], [keeper0.x, keeper0.y, 1.1], 45); await shot('3-keeper-thuis', 800); }
  camV([0, 0, 30], [0, 0, 0], 50); await shot('4-twee-teams-boven', 800);
  camV([-26, 0, 9], [0, 0, 0.5], 55); await shot('5-bal-en-veld', 800);
  camV([0, -21, 7], [0, -19, 0.5], 50); await shot('6-doel-net', 800);
  camV([14, 21, 2.5], [14, 20, 0.5], 40); await shot('7-hoekvlag', 800);
  camV([-18, 0, 4], [-14, 0, 1], 50); await shot('8-bank-zijlijn', 800);
  // animaties: sprint
  rond(me, 5, 1.6);
  key('Shift', 'ShiftLeft', 'keydown'); key('w', 'KeyW', 'keydown'); await sleep(1600);
  rond(ik(), 5, 1.6); await sleep(150); await shot('9-sprint', 0);
  key('w', 'KeyW', 'keyup'); key('Shift', 'ShiftLeft', 'keyup');
  // schot: de bal bij mij, houd Spatie
  s.bal.owner = ik().id; await sleep(400);
  key(' ', 'Space', 'keydown'); await sleep(450); rond(ik(), 5, 1.6); await sleep(100); await shot('10-schot-laden', 0);
  key(' ', 'Space', 'keyup'); await sleep(180); rond(ik(), 5, 1.6); await shot('11-schot', 0);
  // tackle: een tegenstander met de bal naast mij
  await sleep(1500);
  const opp = s.spelers.find((p) => p.team === 1 && p.rol !== 'keeper');
  const m2 = ik(); opp.x = m2.x + 1.4; opp.y = m2.y + 0.2; s.bal.owner = opp.id; s.bal.x = opp.x; s.bal.y = opp.y; await sleep(250);
  key('Control', 'ControlLeft', 'keydown'); await sleep(60); key('Control', 'ControlLeft', 'keyup'); await sleep(220);
  rond(ik(), 4.5, 1.6); await shot('12-tackle', 0);
});

// 5. Doelpunt: banner, scoreboard, jubel, doelpuntcamera en replay
await scene('doelpunt', async (ev) => {
  zetDag(vindDag(null)); zetKlok(15);
  await naarStadion();
  ev.state = await spel({ formaat: 'klein', duur: 'normaal', stand: 'standaard' });
  const s = vb().sim(); const me = ik(); const L = 42;
  await shot('0-voor-doelpunt', 300);
  { const h = document.querySelector('.vbtv-herhaling'); if (h) { const was = h.hidden; h.hidden = false; const r = h.getBoundingClientRect(); ev.herhaling = [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
      ev.botst = [...document.querySelectorAll('body *')].filter((e) => e !== h && !h.contains(e) && !e.contains(h) && e.offsetParent !== null && e.children.length === 0 && (e.textContent || '').trim()).map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r: q }) => q.width && q.height && Math.min(q.right, r.right) - Math.max(q.left, r.left) > 2 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 2).map(({ e, r: q }) => (e.className || e.tagName).toString().slice(0, 30) + ' ' + e.textContent.trim().slice(0, 20) + ' ' + [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]).slice(0, 6);
      const kl = [...document.querySelectorAll('body *')].find((e) => e.children.length === 0 && /^dd:dd$/.test((e.textContent || '').trim()) && e.offsetParent); if (kl) { const q = kl.getBoundingClientRect(); ev.klok = [kl.className, Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom), (kl.closest('[id]') || {}).id]; const bx = kl.parentElement && kl.parentElement.parentElement; if (bx) { const b = bx.getBoundingClientRect(); ev.klokBox = [bx.className, Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; } }
      h.hidden = was; } }
  s.bal.owner = -1; s.bal.x = 0.3; s.bal.y = L / 2 - 0.6; s.bal.z = 0.3; s.bal.vx = 0; s.bal.vy = 14; s.bal.vz = 0.2; s.bal.dood = false; s.bal.netTeam = -1; s.bal.laatsteTeam = 0; s.bal.laatsteSpeler = me.id;
  for (let i = 0; i < 80 && vb().state().fase !== 'goal'; i++) await sleep(50);
  ev.fase = vb().state().fase; ev.score = vb().state().score;
  await sleep(600); await shot('1-doelpunt-net', 100);
  await sleep(700); await shot('2-doelpunt-banner', 100); ev.banner = (document.querySelector('.mg-flash, .big-moment, .bm-moment') || {}).textContent || '';
  await sleep(700); await shot('3-jubel', 100);
  await sleep(900); await shot('4-jubel-later', 100);
  ev.hud = (document.querySelector('.vb-hint, #hud') || document.body).innerText.slice(0, 120);
  // de herhaling na het doelpunt
  for (let i = 0; i < 160; i++) { await sleep(100); if (document.querySelector('.vbtv-replay, [class*="replay"]')) break; }
  for (let i = 0; i < 160 && (document.querySelector('.vbtv-herhaling') || { hidden: true }).hidden; i++) await sleep(100);
  { const h = document.querySelector('.vbtv-herhaling'); ev.replayEl = !!h && !h.hidden;
    if (h && !h.hidden) { const r = h.getBoundingClientRect(); ev.herhaling = [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
      ev.botst = [...document.querySelectorAll('body *')].filter((e) => e !== h && !h.contains(e) && !e.contains(h) && e.offsetParent !== null && e.children.length === 0 && (e.textContent || '').trim()).map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r: q }) => q.width && q.height && Math.min(q.right, r.right) - Math.max(q.left, r.left) > 2 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 2).map(({ e, r: q }) => (e.className || e.tagName).toString().slice(0, 30) + ' ' + e.textContent.trim().slice(0, 20) + ' ' + [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]).slice(0, 6); } }
  await shot('5-replay', 600);
  await sleep(2500); await shot('6-replay-later', 100);
});

// 6. Een carrièrewedstrijd in de Euroborg: opstelling (tenue's en nummers) en vol publiek
await scene('euroborg', async (ev) => {
  zetDag(vindDag('home')); zetKlok(FJ.KICKOFF.home + 0.3);
  await naarStadion();
  AC.FILL.oefen = 0.92;
  ev.state = await spel({ formaat: 'klein', duur: 'normaal', stand: 'standaard' });
  await shot('1-vol-publiek', 2500);
  tap('3', 'Digit3'); await sleep(2000); await shot('2-vol-cam', 300);
  AC.FILL.oefen = 0.1;
});

await scene('dbg', async (ev) => {
  zetDag(vindDag(null)); zetKlok(15); await naarStadion();
  ev.state = await spel({ formaat: 'klein', duur: 'normaal', stand: 'standaard' });
  const me = ik(); ev.me = [me.x, me.y]; ev.plek = vb().plek(); ev.g = grond(ev.plek.x, ev.plek.y);
  ev.want = veld(me.x + 3, me.y - 5, 1.8);
  camV([me.x + 3, me.y - 5, 1.8], [me.x, me.y, 1.1], 50); await sleep(1500);
  ev.keys = Object.keys(window.__scene3d); const c = window.__scene3d.cam || window.__scene3d.camera3d || window.__scene3d.perspCamera; ev.cam = c && [c.position.x, c.position.y, c.position.z, c.fov];
  ev.cine = cine.isCinematicActive('vb-view'); ev.ov = w.cameraOverride && w.cameraOverride.position;
});

// 4b. Tenue en rugnummers dichtbij: Tammo, Tessa, de keepers, de scheidsrechter en de twee teams naast elkaar
await scene('tenue', async (ev) => {
  zetDag(vindDag(null)); zetKlok(15); await naarStadion();
  ev.state = await spel({ formaat: 'klein', duur: 'normaal', stand: 'standaard' });
  const s = vb().sim(); ev.namen = s.spelers.map((p) => p.id + ':' + p.team + ':' + p.rol + ':' + (p.naam || p.name || '?'));
  w.paused = true;   // bevries: de spelers staan stil terwijl de camera langsgaat
  const fig = (p, kant, naam) => { const d = 3.2 * kant; camV([p.x, p.y + d, 1.5], [p.x, p.y, 1.1], 38); return naam; };
  const lijst = [['tammo', (p) => /tammo/i.test(p.naam || p.name || '')], ['tessa', (p) => /tessa|anita/i.test(p.naam || p.name || '')]];
  for (const [n, f] of lijst) { const p = s.spelers.find(f); if (!p) { ev['geen_' + n] = true; continue; } for (const kant of [1, -1]) { fig(p, kant, n); await sleep(500); await shot(n + (kant > 0 ? '-voor' : '-achter'), 200); } }
  const k0 = s.spelers.find((p) => p.rol === 'keeper' && p.team === 1); if (k0) { camV([k0.x + 0, k0.y + 3.5, 1.5], [k0.x, k0.y, 1.1], 38); await sleep(500); await shot('keeper-uit', 200); }
  // de twee teams naast elkaar: vanaf de zijlijn net boven de middenlijn
  camV([-16, 0, 3.2], [0, 0, 1.0], 50); await sleep(500); await shot('teams-zijlijn', 200);
  camV([0, -12, 2.6], [0, 0, 1.0], 55); await sleep(500); await shot('teams-achter', 200);
  w.paused = false;
});

// 7. Trainingsmenu (tabblad Training) en een oefening per focus
await scene('train', async (ev) => {
  zetDag(vindDag(null)); zetKlok(15);
  open(); start();
  await menu('voetbal', 1500);
  await klik('[data-vb="tab:training"]', 1000);
  await shot('1-trainingsmenu', 600);
  ev.menuBuiten = buiten('[data-panel="voetbal"] button, [data-panel="voetbal"] .pm-inner *');
  ev.tekst = ((document.querySelector('[data-panel="voetbal"] .pm-inner') || {}).innerText || '').slice(0, 400);
  const knop = [...document.querySelectorAll('[data-vb^="focus:"], [data-vb^="drill"]')].map((b) => b.dataset.vb); ev.knoppen = knop;
  ev.train = await klik('[data-vb="train"]', 4500);
  await shot('2-oefening', 1200);
  await sleep(6000); await shot('3-oefening-later', 300);
  ev.state = window.__voetbaltraining && window.__voetbaltraining.state();
  try { window.__voetbaltraining.quit(w); } catch (e) { /* uit */ }
});

// 8. Penaltyserie in de Euroborg
await scene('penalty', async (ev) => {
  zetDag(vindDag(null)); zetKlok(15);
  await jump(1797.3, 1549.5 - 4, 5000);
  ev.start = window.__penalty.start(true);
  await sleep(2500); await shot('1-richten', 500);
  ev.s0 = window.__penalty.state();
  window.__penalty.aim(-0.5, 0.5); await sleep(400); await shot('2-richten-links', 300);
  ev.shot = window.__penalty.shoot(); await sleep(450); await shot('3-schot', 100);
  await sleep(2200); await shot('4-uitslag', 300);
  ev.s1 = window.__penalty.state();
  for (let k = 0; k < 4; k++) { await sleep(1500); window.__penalty.shoot(); await sleep(2800); }
  window.__penalty.finish(); await sleep(2500); await shot('5-einde', 600);
  try { window.__penalty.quit(); } catch (e) { /* uit */ }
});

const toastTekst = () => { const m = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /Camera:/.test(e.textContent || '') && e.offsetParent); return m.map((e) => e.textContent.trim()).slice(0, 2).join(' | '); };

// 9. De vier camera's van de uitzending: tv, wijd, pro, hoog (toets 3), 11 tegen 11
await scene('cams', async (ev) => {
  zetDag(vindDag(null)); zetKlok(15); await naarStadion();
  ev.state = await spel({ formaat: 'groot', duur: 'normaal', stand: 'standaard' });
  ev.camNamen = [];
  await shot('0-start', 1500);
  for (let k = 0; k < 4; k++) { tap('3', 'Digit3'); await sleep(900); ev.camNamen.push(toastTekst()); await sleep(1300); await shot('1-cam-' + k, 200); }
});

// 10. Vuurwerk en rookbommen bij een thuisdoelpunt, in de Euroborg met vol publiek
await scene('vuurwerk', async (ev) => {
  zetDag(vindDag('home')); zetKlok(22); await naarStadion();
  AC.FILL.oefen = 0.92;
  ev.state = await spel({ formaat: 'klein', duur: 'normaal', stand: 'standaard' });
  const s = vb().sim(); const me = ik(); const L = 42;
  ev.pogingen = 0;
  for (let t = 0; t < 6; t++) {
    for (let i = 0; i < 200 && vb().state().fase !== 'spel'; i++) await sleep(50);
    s.bal.owner = -1; s.bal.x = 0.3; s.bal.y = L / 2 - 0.4; s.bal.z = 0.3; s.bal.vx = 0; s.bal.vy = 14; s.bal.vz = 0.2; s.bal.dood = false; s.bal.netTeam = -1; s.bal.laatsteTeam = 0; s.bal.laatsteSpeler = me.id;
    ev.pogingen++;
    for (let i = 0; i < 40 && vb().state().fase !== 'goal'; i++) await sleep(50);
    if (vb().state().score[0] > 0) break;
  }
  ev.fase = vb().state().fase; ev.vuurwerk = [];
  for (let k = 0; k < 4; k++) {
    camV([0, 12, 6], [0, -60, 22], 75); await sleep(900); await shot('1-vuurwerk-' + k, 0);
    try { const st = (await imp('arenacrowd3d')).arenaState(); ev.vuurwerk.push(st ? { fw: !!st.fx, keys: Object.keys(st).slice(0, 0) } : null); } catch (e) { /* geen staat */ }
  }
  camV([40, 0, 18], [0, 10, 8], 70); await sleep(300); await shot('2-vuurwerk-breed', 0);
  AC.FILL.oefen = 0.1;
});

// 11. Het stadion van binnen, nacht met vol publiek, scorebord en lichtmasten
await scene('nachtbinnen', async (ev) => {
  zetDag(vindDag('home')); zetKlok(22); await naarStadion();
  AC.FILL.oefen = 0.92;
  ev.state = await spel({ formaat: 'klein', duur: 'normaal', stand: 'standaard' });
  await sleep(3000);
  camV([-30, 0, 14], [20, 0, 6], 75); await sleep(400); await shot('1-nacht-tribune', 200);
  camV([0, -20, 9], [0, 30, 14], 80); await sleep(400); await shot('2-nacht-scorebord', 200);
  camV([22, 40, 22], [-5, 0, 2], 70); await sleep(400); await shot('3-nacht-overzicht', 200);
  AC.FILL.oefen = 0.1;
});

// 12. Training: de hoepels van het pass-parcours van boven
await scene('trainboven', async (ev) => {
  open(); start();
  await menu('voetbal', 1500); await klik('[data-vb="tab:training"]', 1000);
  await klik('[data-vb="focus:pass"]', 600);
  ev.train = await klik('[data-vb="train"]', 4500);
  const p0 = w.player; const x = p0.x, y = p0.y;
  const houd2 = setInterval(() => { w.cameraOverride = { position: { x, y: y - 0, z: gh(x, y) + 70 }, lookAt: { x, y: y, z: gh(x, y) }, fov: 55, cut: true }; }, 30);
  await sleep(1500);
  { const sc = window.__scene3d.scene, hs = []; sc.traverse((o) => { if (o.name === 'hoepel') { const v = new window.__scene3d.THREE.Vector3(); o.getWorldPosition(v); hs.push([Math.round(v.x - p0.x), Math.round(v.z - p0.y), +v.y.toFixed(2), o.visible]); } });
    ev.hoepels = hs; ev.speler = [Math.round(p0.x), Math.round(p0.y), +gh(p0.x, p0.y).toFixed(2)]; const cc = window.__scene3d.cam; ev.cam = [Math.round(cc.position.x - p0.x), Math.round(cc.position.z - p0.y), +cc.position.y.toFixed(1)]; }
  await shot('1-hoepels-boven', 300);
  clearInterval(houd2);
  try { window.__voetbaltraining.quit(w); } catch (e) { /* uit */ }
});

clearInterval(skipper); clearInterval(houd); clearInterval(audioTap);
return JSON.stringify(report);
