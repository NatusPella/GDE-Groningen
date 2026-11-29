// Page half of scripts/qa/eerste_uur_beeld.mjs (desktop --perf-script body): het nieuwe eerste uur (H1 tot en met H3) in het echte spel.
// Per stap: sprong (window.__story.jump), een beeld van de doelmarkering vanaf een eindje weg, dan de scène laten lopen
// (reisstap: speler op het doel; thuisstap: de flat in via E) met een beeld bij elke nieuwe ondertitelregel en de muziekdemping
// (window.__audio.state().musicDuck) erbij. De filmpjes worden NIET overgeslagen. Raakt geen opslag.
// window.__eu = { only, maxScenes }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__eu || {};
const ONLY = CFG.only ? String(CFG.only).split(',') : null;
const cine = await imp('cinematics');
const HOME = await imp('home');
const RD = await imp('rdnew');
const SC = await imp('scene3d');
const SA = await imp('storyarc_nieuw');
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
// de opening (M00) en alle andere films niet overslaan: wel eerst de openingsfilm van een nieuw spel weghalen
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) { cine.skipAllCinematics ? cine.skipAllCinematics() : cine.skipCinematic(); await sleep(300); }
const out = { stappen: {}, fouten: [] };
const wacht = async (fn, maxMs, stap = 100) => { for (let t = 0; t < maxMs; t += stap) { try { if (fn()) return true; } catch (e) { /* nog niet */ } await sleep(stap); } return false; };
const zet = async (x, y, angle, ms = 3000) => {
  if (p.inVehicle) p.exitVehicle(map, w);
  p.x = x; p.y = y; p.vx = p.vy = 0; p.z = 0; p.vz = 0; if (Number.isFinite(angle)) p.angle = angle;
  await sleep(ms);
  let n = 0; while (SC.streamPending().roads > 0 && n++ < 60) await sleep(500);
};
const tekst = (sel) => { const e = document.querySelector(sel); return e ? (e.textContent || '').trim() : ''; };
const zichtbaar = (sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
const audio = () => { try { const a = window.__audio.state(); return { musicDuck: a.musicDuck, musicTarget: a.musicTarget, voices: a.activeVoices, storyScene: a.storyScene, ctx: a.ctx }; } catch (e) { return null; } };
let nr = 0;
const grab = async (id, naam, extra = {}) => {
  const f = id + '-' + naam;
  console.log('[capture] ' + f);
  (out.stappen[id].beelden = out.stappen[id].beelden || []).push({ f, ...extra, film: cine.isCinematicActive(), hud: cine.isCinematicActive() && hudZichtbaar(), dom: domChecks(), step: id });
  await sleep(450);
};
// beeldmachine (#1301): HUD in een film en afgekapte of overlappende tekst, als metadata bij elk beeld (scripts/qa/visual_qa_lib.mjs keurBeeld)
const hudZichtbaar = () => ['#hud', '.hud', '#minimap', '#hud-objective'].some((sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.1; });
const domChecks = () => {
  const els = ['.cine-line', '.cine-big', '.cine-speaker', '.st-line', '.st-speaker', '.im-sub.on', '#hud-objective'].map((sel) => [sel, document.querySelector(sel)]).filter(([, e]) => e && (e.textContent || '').trim());
  const boxes = []; const afgekapt = []; const overlap = [];
  for (const [sel, e] of els) {
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.1) continue;
    boxes.push([sel, r]);
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) afgekapt.push(sel + ' buiten het scherm');
    if (e.scrollWidth > e.clientWidth + 3 && /hidden|clip/.test(cs.overflowX) && e.clientWidth > 0) afgekapt.push(sel + ' afgekapt in zijn vak');
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i][1], b = boxes[j][1];
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 4 && oy > 4 && ox * oy > 0.2 * Math.min(a.width * a.height, b.width * b.height)) overlap.push(boxes[i][0] + ' over ' + boxes[j][0]);
  }
  return { tekstAfgekapt: afgekapt, tekstOverlap: overlap };
};
const speler = () => ({ x: Math.round(p.x), y: Math.round(p.y) });

async function kijkScene(id, maxS) {
  const S = out.stappen[id];
  const t0 = performance.now();
  let laatste = '', n = 0, rustS = 0;
  const huidigId = () => { const c = window.__story.current(); return c && (c.id || c.end); };
  let vorig = huidigId();
  S.tijdlijn = [];
  let tik = 0;
  const tijdGrab = new Set(); // beeld op de scènetijd (begin, midden, einde), los van de ondertitelwissels: een shot met dt komt zo ook in beeld
  while (performance.now() - t0 < maxS * 1000) {
    const film = cine.isCinematicActive();
    const cs = film && cine.cinematicState ? cine.cinematicState() : null;
    if (cs && cs.duration > 6) {
      for (const [naam, t] of [['begin', 0.9], ['midden', cs.duration * 0.5], ['einde', cs.duration - 1.6]]) {
        if (!tijdGrab.has(naam) && cs.t >= t) { tijdGrab.add(naam); await grab(id, 'tijd-' + naam, { soort: 'tijd', t: +cs.t.toFixed(1), van: +cs.duration.toFixed(1) }); }
      }
    }
    let talk = null; try { talk = window.__storytalk.state(); } catch (e) { /* geen talk */ }
    const lt = tekst('.st-line'), st = tekst('.st-speaker');
    const l = film ? tekst('.cine-line') : lt, sp = film ? tekst('.cine-speaker') : st;
    const groot = film ? tekst('.cine-big') : '';
    if (++tik % 8 === 0) S.tijdlijn.push({ s: +((performance.now() - t0) / 1000).toFixed(1), film, talk: !!(talk && talk.cur), stap: huidigId() });
    const sleutel = (film ? 'F' : 'T') + sp + '|' + l + '|' + groot;
    if ((l || groot) && sleutel !== laatste) {
      laatste = sleutel; n++; rustS = 0;
      const a = audio();
      S.regels.push({ n, soort: film ? 'film' : 'talk', speaker: sp, regel: l, groot, audio: a });
      await sleep(350);
      if (n <= (CFG.maxScenes || 26)) await grab(id, 'scene' + String(n).padStart(2, '0'), { soort: film ? 'film' : 'talk', speaker: sp, regel: l, groot, audio: a });
      continue;
    }
    const nu = huidigId();
    if (!film && !(talk && talk.cur) && !(talk && talk.queued && talk.queued.length)) rustS += 0.12; else rustS = 0;
    if (nu !== vorig && n > 0 && rustS > 2.5) break;            // de stap is af en de scène is uit
    if (n === 0 && rustS > (CFG.wachtS || 14)) { S.geenScene = true; break; }
    if (n > 0 && rustS > 8) break;
    await sleep(120);
  }
  S.regelsGezien = n;
  S.tijdlijnPunten = S.tijdlijn.length; delete S.tijdlijn;   // de uitvoer past maar in 64 KB
  S.stapNaScene = huidigId();
  if (cine.isCinematicActive()) { cine.skipAllCinematics ? cine.skipAllCinematics() : cine.skipCinematic(); await sleep(800); }
}

async function stap(id, soort, extra = {}) {
  if (ONLY && !ONLY.includes(id)) return;
  const S = out.stappen[id] = { soort, regels: [], ...extra };
  try {
    if (cine.isCinematicActive()) { cine.skipAllCinematics ? cine.skipAllCinematics() : cine.skipCinematic(); await sleep(500); }
    if (!window.__story.jump(id)) { S.fout = 'jump mislukt'; return; }
    await sleep(2500);
    S.huidig = window.__story.current();
    const g = w.storyGuide || null;
    S.guide = g ? { x: Math.round(g.x), y: Math.round(g.y), naam: g.name || g.label || null } : null;
    S.doelbalk = tekst('#hud-objective, .hud-objective, .goal-bar, #goal');
    if (soort === 'reis') {
      // het echte doel van de stap (storyarc_nieuw.js), niet de plek die de run ooit hard had: zo staat de speler waar het spel hem heen stuurt
      const echt = ((SA.STEPS.find((q) => q.id === id) || {}).goal || {}).at;
      const [x, y] = RD.wgsToWorld((echt || extra.at)[0], (echt || extra.at)[1]);
      S.doel = { x: Math.round(x), y: Math.round(y) };
      S.doelBouw = map.buildingsNear ? map.buildingsNear(x, y, 2).length : null;
      S.doelWater = map.inWaterRaw ? !!map.inWaterRaw(x, y) : null;
      // vanaf 140 m ten zuiden van het doel, kijkend naar het doel
      await zet(x, y + 140, -Math.PI / 2, 4500);
      await grab(id, 'aanloop', { speler: speler(), doelAfstand: 140 });
      await zet(x, y, undefined, 200); // niet lang wachten: de scène begint al binnen een paar seconden en de eerste regels horen in beeld
    } else if (soort === 'thuis') {
      const hs = HOME.homeSpawnPoint();
      await zet(hs.x, hs.y, hs.angle, 4500);
      await grab(id, 'voordeur', { speler: speler() });
      for (let i = 0; i < 4 && !HOME.inHomeFlat(); i++) { window.__home.enter(); await sleep(3000); }
      S.binnen = HOME.inHomeFlat();
      await grab(id, 'flat-binnen', { binnen: S.binnen });
    }
    if (!cine.isCinematicActive()) await grab(id, 'hud', { speler: speler(), film: false });
    await kijkScene(id, extra.maxS || 150);
    await sleep(1500);
    await grab(id, 'na', { speler: speler(), huidigNu: window.__story.current() });
    if (HOME.inHomeFlat && HOME.inHomeFlat()) { window.__home.leave(); await sleep(3000); }
  } catch (e) { S.fout = String(e && e.message || e); out.fouten.push(id + ': ' + S.fout); console.log('[fout] ' + id + ' ' + S.fout); }
}

await sleep(2500);
// --only=kaart: de plaatskaart met een lange naam (Bisschopskwartier) op de gekozen schermgrootte (--scherm=1280x720)
if (ONLY && ONLY.includes('kaart')) {
  const BM = await imp('bigmoment');
  out.stappen.kaart = { soort: 'kaart', beelden: [] };
  await zet(p.x, p.y, undefined, 1500);
  for (const [i, naam] of ['Bisschopskwartier', 'Concordiabuurt', 'A-kwartier'].entries()) {
    BM.showBigMoment(BM.momentVanGebied(naam, 'Moi. Hier kent iedereen elkaar, dus doe een beetje normaal.'));
    await sleep(1800);
    await grab('kaart', 'plaats' + (i + 1), { naam });
    await sleep(5000);
  }
}
await stap('M00', 'missie');
await stap('h1-vismarkt', 'reis', { at: [53.2196, 6.5688] });
await stap('M01', 'missie');
await stap('N1', 'reis', { at: [53.2150, 6.5620] });
await stap('N3', 'reis', { at: [53.2340, 6.4900] });
await stap('W1', 'thuis');
await stap('N2', 'thuis');
await stap('h2-scooters', 'reis', { at: [53.22961, 6.54585] });
await stap('J1', 'thuis');
await stap('h2-bon', 'reis', { at: [53.2180, 6.5710] });
await stap('M02', 'missie');
await stap('N4', 'reis', { at: [53.2108, 6.5658] });
await stap('M03', 'missie');
await stap('h3-omroeper', 'reis', { at: [53.2192, 6.5669] });
await stap('h3-bert', 'reis', { at: [53.2113, 6.5651] });
await stap('N10', 'reis', { at: [53.21920, 6.56692] });
await stap('h3-kiezelweek', 'reis', { at: [53.2190, 6.5605] });
await stap('N8', 'reis', { at: [53.2250, 6.5610] });
return JSON.stringify(out);
