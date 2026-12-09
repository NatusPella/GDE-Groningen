// Page half van scripts/qa/tester_bugs.mjs --check=m01beeld (S8c, #1484): M01 in beeld, direct na een nieuw spel, zoals S8b hem zag.
// Nieuw spel uit het menu, de film overslaan (de stap h1x-flat begint: Kletsmaar-melding en het wandelgesprek van de verhuizing staan klaar),
// dan M01 starten (missionDebug.start), in het bakkie aan de rand van de Grote Markt. Meet en maakt beelden ([capture]):
//  - de introkaart van de stunt (.stunt-brief) tegen zone B (doel + routekaart met de klok): overlappen ze?
//  - tijdens de stunt: loopt er nog een gesprek van daarvoor (window.__storytalk) of staat de Kletsmaar-melding van h1x-flat in beeld?
//  - de eindkaart na de missie (missionDebug.win): de regel met "Nieuw doel".
// Raakt geen opslag (GDE_MENU_TEST, wegwerpprofiel).
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
const D = window.__debug; const w = D.world;
const key = (k, code) => { window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); };
const ss = document.getElementById('start-screen');
for (let i = 0; i < 1200 && !(ss && ss.classList.contains('visible')) && !document.body.classList.contains('game-started'); i++) await sleep(250);
for (let i = 0; i < 120 && !document.body.classList.contains('game-started'); i++) {
  const up = !!ss && ss.classList.contains('visible');
  if (up) { if (window.__menuStart) window.__menuStart('nieuw'); else key('Enter', 'Enter'); }
  await sleep(2000);
}
const out = { stappen: [] };
const cine = await import('/js/cinematics.js');
for (let i = 0; i < 300 && !cine.isCinematicActive(); i++) await sleep(100);
await sleep(2500);
for (let i = 0; i < 40 && cine.isCinematicActive(); i++) { cine.skipCinematic(); await sleep(400); }
const shot = async (naam) => { await sleep(300); console.log('[capture] ' + naam); await sleep(900); };
const zichtbaar = (el) => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.1 && r.width > 0 && r.height > 0; };
const rect = (el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
const raakt = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
const hudTekst = () => { const h = document.getElementById('hud'); return h ? h.innerText.replace(/\s+/g, ' ') : ''; };
const meet = (tag) => {
  const brief = document.querySelector('#hud .stunt-brief');
  const zoneB = document.querySelector('#hud .hud-zone-b');
  const gps = document.querySelector('#hud .hud-gps');
  const timer = document.querySelector('#hud .gps-timer');
  const st = window.__storytalk ? window.__storytalk.state() : null;
  const m = {
    tag, t: Math.round(performance.now()),
    brief: zichtbaar(brief) ? rect(brief) : null,
    zoneB: zichtbaar(zoneB) ? rect(zoneB) : null,
    gps: zichtbaar(gps) ? rect(gps) : null,
    timer: zichtbaar(timer) ? { ...rect(timer), tekst: timer.innerText.replace(/\s+/g, ' ') } : null,
    gesprek: st && st.cur ? st.cur.id + ': ' + (st.cur.line || '') : null,
    wachtrij: st ? st.queued : [],
    verhuismelding: /laatste dozen/.test(hudTekst()),
    ondertitel: (() => { const e = document.getElementById('story-talk'); return zichtbaar(e) ? e.innerText.replace(/\s+/g, ' ') : null; })(),
    fase: (w.mission || {}).phase || null,
  };
  m.briefOverZoneB = !!(m.brief && m.zoneB && raakt(m.brief, m.zoneB));
  m.briefOverTimer = !!(m.brief && m.timer && raakt(m.brief, m.timer));
  out.stappen.push(m);
  return m;
};
await sleep(3500); // het wandelgesprek van h1x-flat begint en de melding staat klaar
meet('voor-de-missie');
await shot('m01-0-voor-de-missie');
const M = await import('/js/missions.js');
const SP = await import('/js/storyarc.js');
const step = SP.STEPS.find((s) => s.id === 'M01');
const idx = SP.MISSION_IDS.indexOf(step.mission);
w.devInvuln = true;
out.gestart = M.missionDebug.start(w, idx);
await sleep(600);
for (let i = 0; i < 120 && cine.isCinematicActive(); i++) { cine.skipCinematic(); await sleep(300); }
await sleep(800);
// het bakkie aan de rand van de Grote Markt, de speler erin (zoals tester_stuntskip)
const c = { x: 168.69, y: 70.04 };
const v = w.vehicles.find((q) => q.missionCar);
const p = w.player;
if (v) { if (p.inVehicle && p.inVehicle !== v) p.exitVehicle(w.map, w); v.x = c.x + 40; v.y = c.y; v.speed = 0; p.x = v.x; p.y = v.y; p.inVehicle = v; v.driver = 'player'; }
out.bakkie = !!v;
// op de Grote Markt begint een scène (Tessa legt de stunt uit): overslaan tot de introkaart van de stunt in beeld staat
for (let i = 0; i < 400; i++) {
  await sleep(100);
  if (cine.isCinematicActive()) { const s = cine.cinematicState(); if (s && s.t > 0.6) cine.skipCinematic(); continue; }
  if (zichtbaar(document.querySelector('#hud .stunt-brief'))) break;
}
await sleep(700);
meet('introkaart');
await shot('m01-1-introkaart');
for (let i = 0; i < 12; i++) { await sleep(1000); meet('stunt-' + i); }
await shot('m01-2-midden');
meet('midden');
// de missie winnen: de outro en de eindkaart
M.missionDebug.win(w);
let kaart = null;
for (let i = 0; i < 600; i++) {
  await sleep(100);
  if (cine.isCinematicActive() && !document.body.classList.contains('bm-eindkaart')) { const s = cine.cinematicState(); if (s && s.t > 1.5) cine.skipCinematic(); }
  if (document.body.classList.contains('bm-eindkaart')) { await sleep(1400); kaart = document.body.innerText.match(/[^\n]*Nieuw doel[^\n]*/); await shot('m01-5-eindkaart'); break; }
}
out.eindkaart = kaart ? kaart[0] : null;
for (let i = 0; i < 80 && (cine.isCinematicActive() || document.body.classList.contains('bm-eindkaart')); i++) { if (cine.isCinematicActive()) cine.skipCinematic(); await sleep(250); }
await sleep(4000);
meet('na-de-missie');
const tijdens = out.stappen.filter((s) => /^stunt-|^midden|^introkaart/.test(s.tag));
out.samenvatting = {
  introkaartGezien: tijdens.some((s) => s.brief),
  introkaartOverKlok: tijdens.some((s) => s.briefOverTimer),
  introkaartOverZoneB: tijdens.some((s) => s.briefOverZoneB),
  oudGesprekTijdensStunt: tijdens.filter((s) => s.gesprek && !/^Nul krassen|M01/.test(s.gesprek)).map((s) => s.gesprek).slice(0, 3),
  verhuismeldingTijdensStunt: tijdens.some((s) => s.verhuismelding),
  eindkaart: out.eindkaart,
};
return JSON.stringify({ results: out });
