// Pagina-helft van scripts/qa/p07_beeld.mjs (desktop --perf-script; pakket 7): eindkaart van een missie (#1529), de soepmeter (#1544) en de dienstkaart (#1286).
// Beelden ("[capture] p07-<naam>") van: de snackwagen (luik, rij, bakpaneel, een fout), de dienstklok in de HUD, de nachtbezorging
// overdag (dicht, met reden) en 's nachts, en de drie landklussen (melken, fruit plukken, hooien) met hun paneel of veld.
// Het wegwerpprofiel is het enige dat beschreven wordt. Elke synthetische keydown krijgt een keyup.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 300 && !(window.__debug && window.__debug.world && window.__debug.world.player && window.__debug.world.map); i++) await sleep(500);
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const out = { controles: [], fouten: [], meldingen: [], beelden: [] };
const check = (naam, ok, info = '') => { out.controles.push({ naam, ok: !!ok, info: String(info).slice(0, 300) }); };
window.addEventListener('error', (e) => out.fouten.push('error: ' + e.message));
const origErr = console.error.bind(console);
console.error = (...a) => { out.fouten.push(a.map(String).join(' ').slice(0, 200)); origErr(...a); };

const cine = await imp('cinematics');
const DN = await imp('daynight');
const SC = await imp('scene3d');
const skipper = setInterval(() => { if (cine.isCinematicActive() && !document.querySelector('#cine .cine-banner:not([hidden])')) cine.skipCinematic(); }, 100); // een eindkaart slaat de wachter niet over
for (let i = 0; i < 25 && w.paused; i++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(300); }
w.devInvuln = true;
if (D.input) D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const key = (type, k, code) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(type, { key: k, code: code || k, bubbles: true })); };
const tap = async (k, code, ms = 90) => { key('keydown', k, code); await sleep(ms); key('keyup', k, code); await sleep(120); };
const grab = async (naam, ms = 900) => { await sleep(ms); console.log('[capture] p07-' + naam); out.beelden.push(naam); await sleep(3000); };
const fix = (uur) => {
  w.clock = uur;
  if (w.dayNight) w.dayNight.hour = uur;
  w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity };
  if (DN.refreshDayNight) DN.refreshDayNight(w);
};
const zet = async (x, y, angle = 0, ms = 6000) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0; p.angle = angle; w.camYaw = angle;
  await sleep(ms);
  let n = 0; while (SC.streamPending && SC.streamPending().roads > 0 && n++ < 60) await sleep(500);
};
const origAdd = w.addMessage ? w.addMessage.bind(w) : null;
if (origAdd) w.addMessage = (t, d, o) => { out.meldingen.push(String(t).slice(0, 160)); return origAdd(t, d, o); };
const SJ = () => D.sidejobs;
for (let i = 0; i < 40 && !SJ(); i++) await sleep(500);
const spotVan = (id) => (SJ().spots() || []).find((s) => s.job && s.job.id === id);
const stop = async () => { try { SJ().quit(); } catch (e) { /* weg */ } await sleep(4000); };
const sectie = async (naam, fn) => { try { await fn(); } catch (e) { out.fouten.push(naam + ': ' + (e && e.message || e)); console.log('[fout] ' + naam + ' ' + (e && e.message || e)); } await stop(); };

// ---- de eindkaart van een missie (#1529): kerncijfers in tegels naast de band ----------------------------------------------
fix(13);
await zet(p.x, p.y, 0, 3000);
cine.showBanner({ kind: 'pass', title: 'Missie geslaagd', reason: 'Ze hebben je niet gezien.', reward: 800, stats: [['Tijd', '2:41'], ['Verwondingen', '0%'], ['Schade voertuig', '12%'], ['Kills', '0']] });
await sleep(1300);
const bn = document.querySelector('#cine .cine-banner');
out.banner = bn ? { hidden: bn.hidden, cls: bn.className, rect: JSON.stringify(bn.getBoundingClientRect()), bm: !!document.querySelector('.bm.aan') } : null;
const st = document.querySelector('#cine .cb-stats');
check('de cijfertegels staan op de kaart', !!st && st.children.length === 3, st ? st.children.length : 'geen');
out.tegel = st && st.firstElementChild ? { fs: getComputedStyle(st.firstElementChild.querySelector('b')).fontSize, bg: getComputedStyle(st.firstElementChild).backgroundColor, w: innerWidth, h: innerHeight } : null;
await grab('eindkaart-missie', 0);
cine.skipCinematic && cine.skipCinematic();
await sleep(1500);

if (innerWidth !== 1600) { await sleep(1500); return JSON.stringify({ results: { p07: { ...out, mislukt: out.controles.filter((c) => !c.ok).map((c) => c.naam) } } }); } // andere resoluties: alleen de eindkaart (#1529)
// ---- de soepstrook los van de dienst (#1544): zelfde model en strook als in het spel, drie standen
await sectie('soephud', async () => {
  const SH = await imp('simhud'), SS = await imp('soepstatus');
  const s0 = { drops: 3, done: 1, spill: 0, maxSpill: 4 };
  const standen = [['rustig', SS.soepHudModel(s0, { tijd: { restS: 70, totaalS: 100 } })], ['tijd-krimpt', SS.soepHudModel(s0, { tijd: { restS: 12, totaalS: 100 } })], ['gemorst', SS.soepHudModel({ ...s0, spill: 3.2 }, { knoeiNu: true })]];
  for (const [naam, m] of standen) {
    SH.simHudTik(0, m); await sleep(1500);
    out['soephud_' + naam] = (document.querySelector('#sh-hud') || {}).textContent || '(geen strook)';
    await grab('soephud-' + naam, 300);
  }
  SH.simHudTik(0, null);
});

// ---- de soepkoerier (#1544): meter, voortgang, zin ----------------------------------------------------------------------
await sectie('soep', async () => {
  fix(13);
  const sp = spotVan('fietssoep');
  check('soepkoerier staat in de wereld', !!sp, sp ? `${Math.round(sp.x)},${Math.round(sp.y)}` : '');
  if (!sp) return;
  await zet(sp.x, sp.y, 0, 8000);
  check('soepkoerier start', SJ().start('fietssoep'));
  let c = null, s = null;
  for (let i = 0; i < 80 && !s; i++) { await sleep(500); c = SJ().ctx(); s = c && c.data && c.data.ronde && c.data.ronde.s; }
  if (!s) throw new Error('geen ronde');
  const strook = () => (document.querySelector('#sh-hud') || {}).textContent || '';
  await grab('soep-rustig', 600);
  out.soepRustig = strook().slice(0, 200);
  s.spill = s.maxSpill * 0.5; await sleep(600);
  await grab('soep-halfleeg', 600);
  out.soepHalf = strook().slice(0, 200);
  s.spill = s.maxSpill * 0.85; await sleep(600);
  await grab('soep-bijnaleeg', 600);
  out.soepLaag = strook().slice(0, 200);
  // de dienstkaart (#1286): rondes, verdiend, slotregel
  c.round = 4; c.earned = 96; c.streak = 1; // 4 rondes betaald, reeks gebroken door pech: het getal moet de rondes tellen
  s.spill = 0;
  SJ().quit();
  await sleep(1500);
  await grab('dienstkaart', 0);
  out.dienstStats = (document.querySelector('#cine .cb-stats') || {}).textContent || '';
  out.dienstTekst = (document.querySelector('.bm.aan') || {}).textContent || '';
});

clearInterval(skipper);
return JSON.stringify({ results: { p07: { ...out, mislukt: out.controles.filter((c) => !c.ok).map((c) => c.naam) } } });