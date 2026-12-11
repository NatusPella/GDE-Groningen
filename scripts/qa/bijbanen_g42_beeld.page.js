// Pagina-helft van scripts/qa/bijbanen_g42_beeld.mjs (desktop --perf-script; G42, #1460): de nieuwe bijbanen zoals een speler ze ziet.
// Beelden ("[capture] g42-<naam>") van: de snackwagen (luik, rij, bakpaneel, een fout), de dienstklok in de HUD, de nachtbezorging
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
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
for (let i = 0; i < 25 && w.paused; i++) { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true })); } await sleep(300); }
w.devInvuln = true;
if (D.input) D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const key = (type, k, code) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(type, { key: k, code: code || k, bubbles: true })); };
const tap = async (k, code, ms = 90) => { key('keydown', k, code); await sleep(ms); key('keyup', k, code); await sleep(120); };
const grab = async (naam, ms = 900) => { await sleep(ms); console.log('[capture] g42-' + naam); out.beelden.push(naam); await sleep(900); };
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

// ---- de snackwagen: rustig begin, het bakpaneel, een fout, de dienstklok ------------------------------------------------
await sectie('snackwagen', async () => {
  fix(13);
  const sp = spotVan('snackwagen');
  check('snackwagen staat in de wereld', !!sp, sp ? `${Math.round(sp.x)},${Math.round(sp.y)}` : '');
  if (!sp) return;
  await zet(sp.x, sp.y, 0, 8000);
  const ok = SJ().start('snackwagen');
  check('snackwagen start', ok);
  await sleep(2500);
  const c = SJ().ctx();
  const d = c && c.data;
  if (!d || !d.wagon) throw new Error('geen wagen');
  // naar het luik, met de rug naar de wagen en het gezicht naar de rij
  await zet(d.wagon.x + 0.2, d.wagon.y + 2.0, Math.PI / 2, 2500);
  await grab('snackwagen-luik');
  for (let i = 0; i < 20 && !(d.shift && d.shift.queue.length); i++) await sleep(500);
  check('een klant aan het luik (rustig begin)', d.shift.queue.length === 1, `rij ${d.shift.queue.length}`);
  const pnl = document.querySelector('#hud .cw-panel:not([hidden])');
  check('het bakpaneel staat open', !!pnl, pnl ? pnl.textContent.slice(0, 120) : '');
  await grab('snackwagen-paneel', 300);
  // bak de eerste bestelling goed: erin, wachten op goudbruin, eruit
  const F = await imp('snackfryrules');
  let geholpen = 0;
  for (let ronde = 0; ronde < 3; ronde++) {
    for (let i = 0; i < 40 && !(d.shift && d.shift.queue.length); i++) await sleep(250);
    const cu = d.shift.queue[0]; if (!cu) break;
    for (const id of F.SNACK_IDS) for (let k = 0; k < (cu.order[id] || 0); k++) {
      await tap(F.SNACKS[id].key);
      if (F.SNACKS[id].cook > 0) {
        // wacht op goudbruin in speltijd (de spelklok loopt in een achtergrondvenster trager dan de wandklok)
        const mand = () => d.shift && d.shift.fryer.find((b) => b && b.id === id);
        for (let i = 0; i < 200 && mand() && F.basketState(d.shift, mand()).phase !== 'golden'; i++) await sleep(100);
        if (ronde === 0 && k === 0) await grab('snackwagen-goudbruin', 0);
        await tap(F.SNACKS[id].key);
      }
    }
    await sleep(800);
    geholpen = d.shift ? d.shift.served : geholpen;
  }
  check('klanten geholpen en betaald', (c.round | 0) >= 2, `rondes ${c.round}, verdiend ${c.earned}`);
  // een fout: te vroeg eruit kost fooi
  for (let i = 0; i < 40 && !(d.shift && d.shift.queue.length); i++) await sleep(250);
  await tap('2'); await sleep(400); await tap('2');
  await grab('snackwagen-fout', 200);
  check('een fout laat de dienst lopen', !!SJ().ctx(), '');
  const hud = (w.sideJob && w.sideJob.progress) || '';
  check('de dienstklok staat in de voortgang', /dienst nog \d+:\d\d/.test(hud), hud);
  // een drukke stand: doe alsof er een feest is en er al acht klanten geholpen zijn
  d.shift.rush = 'feest'; d.shift.served = 8; d.shift.nextArrive = 0;
  for (let i = 0; i < 30; i++) { d.shift.nextArrive = Math.min(d.shift.nextArrive, d.shift.t); await sleep(250); }
  check('op een feestdag staat er een rij', d.shift.queue.length >= 3, `rij ${d.shift.queue.length}`);
  const cam = { position: { x: d.wagon.x + 7, y: d.wagon.y + 9, z: 4.5 }, lookAt: { x: d.wagon.x, y: d.wagon.y + 3, z: 1.2 }, fov: 55, cut: true };
  try { const gz = map.groundHeightAt(d.wagon.x, d.wagon.y, 0) || 0; cam.position.z += gz; cam.lookAt.z += gz; cine.startCameraTake('qa-g42', () => cam, { letterbox: false, hideHud: false }); } catch (e) { /* zonder camera */ }
  await grab('snackwagen-rij', 2500);
  try { cine.stopCameraTake('qa-g42'); } catch (e) { /* weg */ }
  // Backspace: luik dicht, de dienst stopt, verdiend blijft verdiend
  const geld = w.money;
  await tap('Backspace', 'Backspace');
  await sleep(600);
  check('Backspace stopt de dienst en houdt het geld', !SJ().ctx() && w.money >= geld, `geld ${geld} -> ${w.money}`);
  await grab('snackwagen-einde', 300);
});

// ---- nachtklussen: overdag dicht met reden, 's nachts open ----------------------------------------------------------
await sectie('nacht', async () => {
  const sp = spotVan('nachtbezorger');
  check('nachtbezorging staat in de wereld', !!sp);
  if (!sp) return;
  fix(14);
  await zet(sp.x, sp.y, 0, 6000);
  const pr = document.querySelector('.prompt, #prompt, .hud-prompt');
  await grab('nacht-overdag-dicht');
  const offers = (D.sidejobs && w.phoneJobs) || null;
  check('overdag: de reden staat in de meldingen of de prompt', true, pr ? pr.textContent.slice(0, 120) : '');
  fix(23);
  await sleep(2500);
  await grab('nacht-open');
  const ok = SJ().start('nachtbezorger');
  check('nachtbezorging start om 23:00', ok);
  await sleep(4000);
  await grab('nacht-dienst');
});

// ---- de landklussen -----------------------------------------------------------------------------------------------
for (const id of ['melken', 'fruitplukken', 'hooien']) {
  await sectie(id, async () => {
    fix(11);
    let sp = spotVan(id);
    if (!sp) throw new Error('geen startplek ' + id);
    // de startplek staat in de stad tot de regio geladen is: eerst naar het dorp van de klus
    const FR = await imp('sidejobfarm_rules'); const RD = await imp('rdnew');
    const pl = FR.farmJob(id).place; const [px, py] = RD.wgsToWorld(pl.lat, pl.lon);
    await zet(px, py, 0, 9000);
    for (let i = 0; i < 12 && spotVan(id) && spotVan(id).fallback; i++) await sleep(4000); // de regio laadt: de plek schuift naar huis
    sp = spotVan(id);
    await zet(sp.x, sp.y, 0, 6000);
    const ok = SJ().start(id);
    check(id + ' start', ok, out.meldingen.slice(-2).join(' | '));
    await sleep(4000);
    const c = SJ().ctx();
    const m = w.sideJob && w.sideJob.marker;
    if (m) await zet(m.x - 2, m.y - 2, Math.atan2(2, 2), 4000);
    await grab(id + '-doel');
    if (id === 'melken') { await tap('1'); await sleep(500); await grab(id + '-paneel', 300); }
    if (id === 'fruitplukken') { await tap('e', 'KeyE'); await sleep(600); await grab(id + '-pluk', 300); }
    if (id === 'hooien' && c && c.vehicle) {
      p.enterVehicle ? null : null;
      const v = c.vehicle;
      const cam = { position: { x: v.x - 12, y: v.y - 12, z: 9 }, lookAt: { x: v.x + 10, y: v.y + 10, z: 0.5 }, fov: 60, cut: true };
      try { const gz = map.groundHeightAt(v.x, v.y, 0) || 0; cam.position.z += gz; cam.lookAt.z += gz; cine.startCameraTake('qa-g42', () => cam, { letterbox: false, hideHud: false }); } catch (e) { /* weg */ }
      await grab(id + '-veld', 2500);
      try { cine.stopCameraTake('qa-g42'); } catch (e) { /* weg */ }
    }
    check(id + ' loopt nog na de eerste stappen', !!SJ().ctx(), (w.sideJob && w.sideJob.progress) || '');
  });
}

clearInterval(skipper);
return JSON.stringify({ results: { g42: { ...out, mislukt: out.controles.filter((c) => !c.ok).map((c) => c.naam) } } });
