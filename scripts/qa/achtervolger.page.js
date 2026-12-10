// F3l (kwaliteitsronde 0.70, #1460): de achtervolger van M22 en M10 in beeld. Page half (desktop --perf-script body).
// window.__f3l = { runs: [[missie, variant, m/s], ...] }. Raakt geen echte opslag (wegwerpprofiel). De speler rijdt kinematisch
// (synthetische toetsen bewegen het voertuig in deze runs niet, zie F3i): stil, langzaam of hard naar het doel van de stap.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__f3l || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const SC = await imp('scene3d');
const M = await imp('missions');
const ARC = await imp('storyarc');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const fix = () => { w.clock = 14; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); };
fix();
const clockTik = setInterval(() => { w.clock = 14; }, 300);
const st0 = document.head.appendChild(document.createElement('style'));
st0.textContent = '#loading,#load-screen{display:none !important}';
const msgs = [];
const origAdd = w.addMessage.bind(w);
w.addMessage = (text, ...rest) => { msgs.push({ t: +w.time.toFixed(1), text: String(text).slice(0, 140) }); return origAdd(text, ...rest); };
const out = { fouten: [], beelden: [], stand: {} };
const grab = async (naam) => { console.log('[capture] ' + naam); out.beelden.push(naam); await sleep(700); };
const zet = async (x, y, ms = 6000) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0;
  await sleep(ms);
  let n = 0; while (SC.streamPending().roads > 0 && n++ < 40) await sleep(500);
};
const stop = async () => { try { if (M.isMissionActive()) M.cancelActiveMission(w); } catch (e) { /* weg */ } await sleep(1500); };
const idx = (id) => { let i = ARC.missionIndexOf(id); if (i < 0) i = M.getMissionDefs().findIndex((d) => d.mid === id || d.id === id || d.label === id); return i; };
const S = () => M.missionDebug.state();
const naarStap = async (def, pred, max = 20) => {
  for (let k = 0; k < max; k++) {
    const s = S(); if (!s || s.phase !== 'active') return null;
    if (pred(def.stages[s.stage], s.stage)) return s.stage;
    M.missionDebug.complete(w); await sleep(1800);
    for (let g = 0; g < 10 && cine.isCinematicActive(); g++) await sleep(500);
  }
  return null;
};
const schuif = (v, doel, mps, dt = 0.1) => { const d = Math.hypot(doel.x - v.x, doel.y - v.y); if (d < 0.01) return d; const st = Math.min(d, mps * dt); v.angle = Math.atan2(doel.y - v.y, doel.x - v.x); v.x += (doel.x - v.x) / d * st; v.y += (doel.y - v.y) / d * st; v.speed = mps; if (v.vx != null) { v.vx = Math.cos(v.angle) * mps; v.vy = Math.sin(v.angle) * mps; } return d - st; };

for (const [mid, variant, mps] of (CFG.runs || [['luik', 'stil', 0], ['luik', 'langzaam', 6], ['luik', 'hard', 22]])) {
  const naam = `${mid}-${variant}`;
  const m0 = msgs.length;
  try {
    const i = idx(mid); if (i < 0) throw new Error('missie niet gevonden: ' + mid);
    const def = M.getMissionDefs()[i];
    await zet(def.start.x - 3, def.start.y, 7000);
    if (!M.missionDebug.start(w, i)) throw new Error(mid + ' startte niet');
    await sleep(3000);
    const r = { variant, mps };
    // tot de stap voor de achtervolgstap; daar in het missievoertuig en naar het doel, zodat de achtervolger verschijnt zoals in het spel
    const k1 = await naarStap(def, (sd, j) => def.stages[j + 1] && def.stages[j + 1].pursuer);
    if (k1 == null) throw new Error('geen stap voor de achtervolging');
    for (let g = 0; g < 20 && !p.inVehicle; g++) {
      const e = (w.vehicles || []).filter((q) => q && (q.isHeroCar || q.missionCar) && !q.chaserRole && !q.wrecked).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (e) { if (Math.hypot(e.x - p.x, e.y - p.y) > 4) { p.x = e.x + 2.5; p.y = e.y; await sleep(400); } try { p.enterVehicle(e, w); } catch (er) { r.instapFout = String(er.message); } }
      await sleep(400);
    }
    r.inVoertuig = !!p.inVehicle;
    const g1 = S().stageInfo && S().stageInfo.target, ev = p.inVehicle;
    // (alleen als de stap ervoor nog loopt: in M10 is instappen de stap ervoor, dan staat het doel van de achtervolgstap al klaar)
    if (g1 && ev && S().stage === k1) { ev.x = g1.x - 30; ev.y = g1.y; ev.speed = 0; await sleep(2500); for (let j = 0; j < 80 && S() && S().stage === k1; j++) { schuif(ev, g1, 12); await sleep(100); } }
    const k = S() ? S().stage : null;
    if (k == null || !def.stages[k].pursuer) throw new Error('niet bij de achtervolgstap: ' + k);
    const v = p.inVehicle, tgt = S().stageInfo && S().stageInfo.target;
    // op de weg, zoals een speler daar staat (de kinematische aanloop kan in een tuin eindigen)
    const rp = v && map.nearestRoadPoint(v.x, v.y, 60, true);
    if (rp) { v.x = rp.x; v.y = rp.y; v.speed = 0; }
    if (v) v.health = Math.max(v.health || 0, 1e6); // een kinematische rit door tuinen mag de auto niet in brand zetten (dat is de proef niet)
    const log = []; const t0 = performance.now();
    let bumper = null, minD = Infinity, vmax = 0, einde = null;
    for (let t = 0; t < 45000; t += 100) {
      const s = S();
      if (!s || s.phase !== 'active' || s.stage !== k) { einde = { t: t / 1000, phase: s && s.phase, stage: s && s.stage, retry: s && s.retry }; break; }
      const d = w.mission && w.mission.limoAfstand;
      const lm = (w.vehicles || []).find((q) => q && q.chaserRole);
      if (Number.isFinite(d)) { minD = Math.min(minD, d); if (d < 7 && bumper == null) bumper = t / 1000; }
      if (lm) vmax = Math.max(vmax, lm.speed || 0);
      if (v && mps > 0 && tgt) schuif(v, tgt, mps); else if (v) v.speed = 0;
      if (t % 1000 === 0) log.push([t / 1000, Number.isFinite(d) ? Math.round(d) : null, lm ? +(lm.speed || 0).toFixed(1) : null, lm ? !!lm._pursueDirect : null, lm && lm.aiOpts ? +(+lm.aiOpts.cruise).toFixed(1) : null]);
      if (t === 4000 || t === 10000) await grab(`${naam}-${t / 1000}s`);
      await sleep(100);
    }
    Object.assign(r, { bumper, minD: Math.round(minD), vmax: +vmax.toFixed(1), einde, log, meldingen: msgs.slice(m0).map((m) => m.text).slice(-6) });
    await grab(`${naam}-eind`);
    out.stand[naam] = r;
  } catch (e) { out.fouten.push(naam + ': ' + (e && e.message || e)); }
  await stop();
}
clearInterval(skipper); clearInterval(clockTik);
console.log('[f3l] beelden ' + out.beelden.length + ', fouten ' + out.fouten.length);
return JSON.stringify({ results: out });
