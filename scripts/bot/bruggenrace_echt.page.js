// Pagina-script voor `node scripts/bot/run.mjs --page=scripts/bot/bruggenrace_echt.page.js --out=<map> --slot` (golf15, #1699):
// de Elf Bruggenrace (pg_bruggenrace.js, de uitdaging van Jelle) echt varen in Electron. Ontgrendelt de uitdagingen, start de race met
// window.__postgame, en stuurt de racesloep met w, a en d langs de vaarlijn (routeAt) zoals een speler dat met een stick zou doen.
// Meldt per 20 stuurstappen de stand (controlepunt, tijd, snelheid) en het eindresultaat. Geen cheats.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const imp = (f) => import('/js/' + f + '.js');
for (let i = 0; i < 600 && !window.__bot; i++) await sleep(100);
const B = window.__bot;
if (!B) return JSON.stringify({ result: 'FOUT', reason: 'window.__bot ontbreekt' });
const world = B.world, player = B.player;
world.devInvuln = true;
async function settle() {
  for (let i = 0; i < 400; i++) {
    const s = B.status();
    if (s.blocking.pauseMenu) await B.press('escape');
    else if (s.blocking.cinematic || s.blocking.banner) { B.down(' '); await sleep(2300); B.up(' '); await sleep(500); }
    else if (!s.blocking.talk && !s.blocking.respawn && !s.blocking.loading && !s.blocking.paused) { if (i > 5) return true; }
    await sleep(250);
  }
  return false;
}
await settle();
const RC = await imp('rondvaartchase');
const PGM = window.__postgame;
if (!PGM) return JSON.stringify({ result: 'FOUT', reason: 'geen window.__postgame' });
PGM.unlock();
let spots = [];
for (let i = 0; i < 80 && !spots.some((s) => s.id === 'bruggen'); i++) { await sleep(500); spots = PGM.spots(); }
if (!spots.some((s) => s.id === 'bruggen')) return JSON.stringify({ result: 'FOUT', reason: 'geen bruggen-spot', spots });
const sp = spots.find((s) => s.id === 'bruggen');
player.x = sp.x; player.y = sp.y; await sleep(1500);
const ok = PGM.start('bruggen');
B.log('bruggenrace_echt', { stap: 'start', ok, spot: [sp.x, sp.y] });
if (!ok) return JSON.stringify({ result: 'FOUT', reason: 'start gaf false' });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const V = window.__brugV || 9;
let t0 = performance.now(), res = null, lastCp = -1, laatsteLog = 0, cpTijden = [];
for (let n = 0; n < 12000; n++) {
  const st = PGM.state();
  const v = player.inVehicle;
  if (!st) { res = 'einde'; break; }
  const d = st.data || {};
  if (d.cp !== lastCp) { lastCp = d.cp; cpTijden.push({ cp: d.cp, t: st.t }); B.log('bruggenrace_echt', { cp: d.cp, t: st.t, ps: d.ps, len: d.len, pos: d.pos }); }
  if (st.t > 780) { res = 'limiet-780s'; break; }
  if (v && v.isBoat && d.ps != null) {
    const q = RC.routeAt(d.ps + 16);
    const err = wrap(Math.atan2(q.y - v.y, q.x - v.x) - v.angle);
    B[-err > 0.06 ? 'down' : 'up']('a'); B[-err < -0.06 ? 'down' : 'up']('d');
    const spd = Math.abs(v.speed || 0);
    B[spd < (Math.abs(err) > 0.35 ? 3.5 : V) ? 'down' : 'up']('w');
    if (n - laatsteLog >= 40) { laatsteLog = n; B.log('bruggenrace_echt', { n, t: st.t, cp: d.cp, ps: d.ps, v: Math.round(spd * 10) / 10, fout: Math.round(err * 100) / 100, x: Math.round(v.x), y: Math.round(v.y) }); }
  } else { B.up('a'); B.up('d'); B.up('w'); }
  await sleep(100);
}
for (const k of ['a', 'd', 'w']) B.up(k);
B.shot('bruggenrace-einde');
const rec = PGM.record('bruggen');
const msgs = (B.status().hud && B.status().hud.messages) || [];
try { PGM.abort(); } catch (e) { /* weg */ }
return JSON.stringify({ result: res || 'KLAAR-of-timeout', laatsteCp: lastCp, cpTijden, record: rec, msgs: msgs.slice(-6), wall_s: Math.round((performance.now() - t0) / 1000) });
