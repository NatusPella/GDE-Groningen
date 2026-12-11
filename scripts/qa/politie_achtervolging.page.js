// G40 (kwaliteitsronde 0.70, besluiten eigenaar 11-12): een politieachtervolging in beeld. Page half (desktop --perf-script body).
// window.__g40 = { runs: [[naam, sterren, uur, stand], ...] }. Raakt geen echte opslag (wegwerpprofiel). De speler rijdt kinematisch
// (synthetische toetsen bewegen het voertuig in deze runs niet) over een rechte weg; daarna stopt hij uit het zicht en loopt het zoeken.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const D = window.__debug; const w = D.world; const p = w.player; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const CFG = window.__g40 || {};
const cine = await imp('cinematics');
const DN = await imp('daynight');
const SC = await imp('scene3d');
const DIFF = await imp('difficulty');
const PR = await imp('police/pursuitrules');
const skipper = setInterval(() => { if (cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
let uur = 14;
const fix = () => { w.clock = uur; w.weather = { active: false, timer: 1e9, kind: 'helder', peak: 0, intensity: 0, wet: 0, overcast: 0, mist: 0, windAngle: 0.9, elapsed: 0, duration: Infinity }; if (DN.refreshDayNight) DN.refreshDayNight(w); };
fix();
const clockTik = setInterval(() => { w.clock = uur; }, 300);
const st0 = document.head.appendChild(document.createElement('style'));
st0.textContent = '#loading,#load-screen{display:none !important}';
const msgs = [];
const origAdd = w.addMessage.bind(w);
w.addMessage = (text, ...rest) => { msgs.push({ t: +w.time.toFixed(1), text: String(text).slice(0, 140) }); return origAdd(text, ...rest); };
const out = { fouten: [], beelden: [], stand: {} };
const grab = async (naam) => { console.log('[capture] ' + naam); out.beelden.push(naam); await sleep(700); };
const wacht = async () => { let n = 0; while (SC.streamPending().roads > 0 && n++ < 40) await sleep(500); };
// de lijn van de weg zelf (rp.road.pts) als pad heen en weer: zo blijft de auto op het asfalt (geen rechte lijn door een gracht)
const wegPad = (rp) => {
  const pts = (rp.road && rp.road.pts) || [];
  const lens = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const op = (d) => { for (let i = 1; i < pts.length; i++) if (lens[i] >= d) { const t = (d - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]); return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t, a: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) }; } const n = pts.length - 1; return { x: pts[n][0], y: pts[n][1], a: 0 }; };
  return { n: lens[lens.length - 1] || 0, op };
};
const LM = ((map.meta && map.meta.landmarks) || []).find((l) => /Grote Markt/i.test(l.name || '')) || ((map.meta && map.meta.landmarks) || []).find((l) => /Martini/i.test(l.name || '')) || w.spawnPoint;
const tel = () => {
  const auto = (w.vehicles || []).filter((v) => v.isPolice && !v.wrecked && !v.hijacked && !v.isBoat);
  return { politie: auto.filter((v) => !v._roadblock).length, afsnijders: auto.filter((v) => v._cutoff && !v._roadblock).length, versperring: auto.filter((v) => v._roadblock).length,
    agenten: (w.pedestrians || []).filter((c) => c.isCop && c.state !== 'dead').length, sterren: w.wanted, zoekt: !!(w.police && w.police.searching), straal: w.police ? Math.round(w.police.searchRadius || 0) : 0 };
};

for (const [naam, sterren, h, stand] of (CFG.runs || [['dag-3', 3, 14, 'standaard'], ['nacht-3', 3, 23.5, 'standaard'], ['pittig-2', 2, 14, 'uitdagend']])) {
  const m0 = msgs.length;
  const r0 = {};
  try {
    uur = h; fix();
    DIFF.setActiveLevel(stand);
    const start = CFG.start || LM;
    r0.start = start.name || 'spawn';
    if (p.inVehicle) p.exitVehicle(map, w);
    p.x = start.x; p.y = start.y; p.vx = p.vy = 0; await sleep(5000); await wacht();
    const rp = map.nearestRoadPoint(p.x, p.y, 80, true); if (!rp) throw new Error('geen weg bij de start');
    p.x = rp.x; p.y = rp.y; await sleep(1500);
    let rw = null; for (let k = 0; k < 12 && !(rw && rw.n > 150); k++) { const q = map.nearestRoadPoint(start.x + Math.cos(k) * k * 25, start.y + Math.sin(k) * k * 25, 80, true); if (q && q.road && !q.road.bridge) { const c = wegPad(q); if (!rw || c.n > rw.n) rw = c; } }
    if (!rw || rw.n < 60) throw new Error('geen lange weg');
    const weg = rw;
    const auto = (w.vehicles || []).filter((q) => q && !q.isPolice && !q.isBoat && !q.isBike && !q.wrecked && q.driver !== 'player').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!auto) throw new Error('geen auto');
    const p0 = weg.op(8); auto.x = p0.x; auto.y = p0.y; auto.angle = p0.a; auto.speed = 0; auto.road = null;
    p.x = auto.x + 2; p.y = auto.y; p.enterVehicle(auto, w); await sleep(600);
    if (!p.inVehicle) throw new Error('instappen mislukt');
    auto.health = 1e6;
    const r = { ...r0, stand, uur: h, nacht: PR.isNightWorld(w), tuning: PR.policeTuning(), weglengte: weg.n, log: [] };
    w.wanted = sterren; w.wantedDecayTimer = 0;
    // rijden: heen en weer over de rechte weg, hard genoeg om af te snijden (14 m/s)
    let dir = 1, s0 = 8;
    for (let t = 0; t < 30000; t += 100) {
      s0 += dir * 14 * 0.1; if (s0 > weg.n - 8) dir = -1; if (s0 < 8 && dir < 0) dir = 1;
      const q = weg.op(s0); auto.x = q.x; auto.y = q.y; auto.angle = q.a + (dir < 0 ? Math.PI : 0); auto.speed = 14;
      if (p.inVehicle !== auto) { r.uitgestapt = (r.uitgestapt || 0) + 1; p.x = auto.x + 2; p.y = auto.y; try { p.enterVehicle(auto, w); } catch (e) { /* volgende tik */ } }
      w.wanted = Math.max(w.wanted, sterren);
      if (t % 2000 === 0) r.log.push([t / 1000, tel()]);
      if (t === 12000 || t === 24000) await grab(`${naam}-rijden-${t / 1000}s`);
      await sleep(100);
    }
    r.piek = r.log.reduce((m, [, x]) => ({ politie: Math.max(m.politie, x.politie), afsnijders: Math.max(m.afsnijders, x.afsnijders), versperring: Math.max(m.versperring, x.versperring) }), { politie: 0, afsnijders: 0, versperring: 0 });
    // stoppen en wachten: uit het zicht loopt het zoeken (de zoekcirkel krimpt, sterren gaan eraf als niemand je ziet)
    auto.speed = 0;
    for (let t = 0; t < 20000; t += 500) { if (t % 4000 === 0) r.log.push(['stil ' + t / 1000, tel()]); if (t === 8000) await grab(`${naam}-zoeken`); await sleep(500); }
    r.meldingen = msgs.slice(m0).map((m) => m.text).slice(-8);
    out.stand[naam] = r;
    w.wanted = 0; await sleep(1500);
    if (p.inVehicle) p.exitVehicle(map, w);
  } catch (e) { out.fouten.push(naam + ': ' + (e && e.message || e)); w.wanted = 0; }
}
DIFF.setActiveLevel('standaard');
clearInterval(skipper); clearInterval(clockTik);
console.log('[g40] beelden ' + out.beelden.length + ', fouten ' + out.fouten.length);
return JSON.stringify({ results: out });
