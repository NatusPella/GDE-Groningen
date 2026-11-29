// Page half voor scripts/qa/eerste_uur_beeld.mjs --page=missie_scenes.page.js (desktop --perf-script body; polish H1, 29-11):
// een missie van de nieuwe lijn (standaard bakkiestunt = M01) zoals een speler hem ziet, met alle tussenscènes en op de scènetijd:
// begin (0,9 s), elke 8 s en het einde van elke film, plus de missie zelf (start, stappen). De films worden NIET overgeslagen.
// Raakt geen opslag. window.__eu = { only: '<missie-id>' } (standaard 'bakkiestunt').
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__eu || {};
const cine = await imp('cinematics');
const SC = await imp('scene3d');
const M = await imp('missions');
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) { cine.skipAllCinematics ? cine.skipAllCinematics() : cine.skipCinematic(); await sleep(300); }
const out = { stappen: { M: { beelden: [], films: [] } }, fouten: [] };
const S = out.stappen.M;
const tekst = (sel) => { const e = document.querySelector(sel); return e ? (e.textContent || '').trim() : ''; };
const grab = async (naam, extra = {}) => { console.log('[capture] M-' + naam); S.beelden.push({ f: 'M-' + naam, ...extra }); await sleep(450); };
const id = CFG.only || 'bakkiestunt';
const i = M.missionIndexById(id);
if (i < 0) return JSON.stringify({ fout: 'geen missie ' + id });
const def = M.getMissionDefs()[i];
if (p.inVehicle) p.exitVehicle(map, w);
p.x = def.start.x; p.y = def.start.y; p.vx = p.vy = 0; p.z = 0;
await sleep(4000);
for (let n = 0; n < 60 && SC.streamPending().roads > 0; n++) await sleep(500);
try { if (M.isMissionActive && M.isMissionActive()) M.cancelActiveMission(w); } catch (e) { /* geen */ }
await sleep(800);
await grab('00-voor-start', { x: Math.round(p.x), y: Math.round(p.y) });
if (!M.missionDebug.start(w, i)) return JSON.stringify({ fout: 'start mislukt', stand: M.missionDebug.state() });

let lastCs = null, filmNr = 0, cur = null, fase = 0, stilS = 0;
const t0 = performance.now();
while (performance.now() - t0 < 600 * 1000) {
  const cs = cine.isCinematicActive() && cine.cinematicState ? cine.cinematicState() : null;
  if (cs) {
    stilS = 0;
    if (cs !== lastCs) { lastCs = cs; filmNr++; cur = { nr: filmNr, id: cs.id || cs.cutId || null, duur: +cs.duration.toFixed(1), gezien: new Set(), regels: [] }; S.films.push(cur); }
    const stapT = cs.duration > 40 ? 8 : 6;
    const keys = [['begin', 0.9], ['einde', cs.duration - 1.6]];
    for (let t = stapT; t < cs.duration - 2; t += stapT) keys.push(['t' + String(Math.round(t)).padStart(2, '0'), t]);
    for (const [naam, t] of keys) {
      if (!cur.gezien.has(naam) && cs.t >= t && cs.duration > 3) {
        cur.gezien.add(naam);
        const l = tekst('.cine-line'), sp = tekst('.cine-speaker');
        cur.regels.push({ t: +cs.t.toFixed(1), speaker: sp, regel: l.slice(0, 120) });
        await grab('f' + String(cur.nr).padStart(2, '0') + '-' + naam, { t: +cs.t.toFixed(1), van: cur.duur, speaker: sp, regel: l.slice(0, 160) });
      }
    }
    await sleep(100);
    continue;
  }
  stilS += 0.2;
  const q = M.missionDebug.state();
  const actief = q && q.phase === 'active';
  if (actief && stilS > 4 && stilS < 4.3) await grab('m' + String(fase).padStart(2, '0') + '-actief', { stap: q.stage != null ? q.stage : null });
  if (actief && stilS > 8 && def.stages && fase < def.stages.length) { fase++; M.missionDebug.skipStage(w); stilS = 0; }
  else if (actief && stilS > 8 && fase >= (def.stages ? def.stages.length : 0)) { M.missionDebug.win(w); stilS = 0; fase += 100; }
  if ((!q || q.phase !== 'active') && stilS > 10) break;
  await sleep(200);
}
await sleep(2000);
await grab('99-einde');
for (const f of S.films) delete f.gezien;
return JSON.stringify(out);
