// F3j: de opening en daarna de eerste rit. Nieuw spel zonder overslaan; elke ondertitel wordt gelogd (film of oude opening).
// Daarna: Tammo en Tessa samen in een auto op de rit naar de Vismarkt; welk ritgesprek speelt er? Verwacht: wie L16-L21 in de opening
// hoorde (oude opening), hoort het ritgesprek 'opening-rit' niet nog eens; na de film (zonder L16-L21) speelt het wel.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const key = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const voices = [];
const t0 = performance.now();
const now = () => Math.round((performance.now() - t0) / 100) / 10;
const origPlay = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function (...a) {
  const src = decodeURIComponent(String(this.currentSrc || this.src || '')).replace(/^.*\/audio\//, '');
  if (/voicelines|lines\/|story\/|banter\//.test(src)) voices.push({ src: src.replace(/^.*\//, ''), t: now() });
  return origPlay.apply(this, a);
};
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
const D = window.__debug; const w = D.world;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const FILM = await imp('openingfilm');
const out = { opening: {}, rit: {} };
const subs = [];
let lastSub = '';
const subTik = setInterval(() => {
  const els = document.querySelectorAll('#cine .cine-line, .cine-line, .banter-sub, #banter-sub, .story-sub, .hud-sub');
  for (const l of els) { const s = l.textContent.replace(/\s+/g, ' ').trim(); if (s && s !== lastSub) { subs.push({ t: now(), s: s.slice(0, 120) }); lastSub = s; } }
}, 100);
const ss = document.getElementById('start-screen');
for (let i = 0; i < 120; i++) {
  const up = !!ss && ss.classList.contains('visible');
  if (up) { if (window.__menuStart) window.__menuStart('nieuw'); else key('Enter', 'Enter'); await sleep(2500); if (!ss.classList.contains('visible')) break; } else await sleep(500);
}
D.input.canLock = () => false;
const tStart = performance.now();
let seen = false, doneAt = 0;
while (performance.now() - tStart < 420000) {
  await sleep(250);
  const act = cine.isCinematicActive();
  if (act) { seen = true; doneAt = 0; } else if (seen && !doneAt) doneAt = performance.now(); else if (doneAt && performance.now() - doneAt > 8000) break;
}
out.opening.film = window.__openingFilmGestart || 0;
out.opening.duurS = Math.round((performance.now() - tStart) / 1000);
const ride = FILM.RIDE_LINES.map((l) => l.text);
const inSubs = (txt) => subs.some((x) => x.s.includes(txt.slice(0, 28)));
out.opening.ritRegelsGehoord = ride.filter(inSubs).length + '/' + ride.length;
out.opening.subs = subs.length;
out.opening.stemmen = voices.length;
const B = window.__banter;
const KEYS = (await imp('storagekeys').catch(() => null));
let heardRaw = null;
try { heardRaw = localStorage.getItem('gde-banter-v1-nieuw'); heardRaw = heardRaw ? Object.keys(JSON.parse(heardRaw)) : []; } catch (e) { heardRaw = 'fout ' + e.message; }
out.rit.heard = heardRaw;
out.rit.stapNaOpening = window.__story.current();
// door naar de eerste rit (de flat, dan de rit naar de Vismarkt), zoals een speler die de flat afmaakt
for (let k = 0; k < 6 && window.__story.current() && window.__story.current().id !== 'h1-vismarkt'; k++) { window.__story.complete(); await sleep(2500); }
out.rit.stap = window.__story.current();
out.rit.eligible = B.eligible('story:h1-vismarkt');
console.log('[capture] na-opening');
// samen in een auto: Tessa stapt mee in
const VEH = await imp('vehicle');
const SR = await imp('spelersregister');
const p = SR.hoofdspeler(w);
let pt = null;
for (let k = 0; k < 10 && !pt; k++) { pt = w.map.nearestRoadPoint(p.x, p.y, 200, true, true); if (!pt) await sleep(1000); }
const v = VEH.spawnVehicleOnRoad(w.map, pt.road, false, Math.random, false, false, pt);
v.road = null; v.speed = 0; v.perfTemp = true;
w.vehicles.push(v);
p.x = v.x; p.y = v.y;
p.enterVehicle(v, w);
await sleep(1500);
// Tessa stapt in (de hold van een missie zet haar op de passagiersstoel; dan rijden ze samen zoals na het instappen)
w.companionHold = { vehicle: v };
await sleep(1500);
out.rit.tessaIn = !!(w.companion && w.companion.inVehicle === v);
out.rit.ikIn = p.inVehicle === v;
const blijfIn = setInterval(() => { if (p.inVehicle !== v) { out.rit.weerIn = (out.rit.weerIn || 0) + 1; try { p.enterVehicle(v, w); } catch (e) { /* later */ } } }, 500);
B.anySpeed = true;
const lines = [];
const tRit = performance.now();
while (performance.now() - tRit < 75000) {
  await sleep(250);
  const s = B.state();
  if (s.talking && s.talking.line) { const l = s.talking.id + ': ' + String(s.talking.line[1]).slice(0, 50); if (!lines.length || lines[lines.length - 1] !== l) lines.push(l); }
}
const s1 = B.state();
w.companionHold = null; clearInterval(blijfIn);
out.rit.samen = s1.together; out.rit.quiet = s1.quiet; out.rit.ride = s1.ride;
out.rit.regels = lines;
out.rit.ritgesprekGespeeld = lines.some((l) => l.startsWith('opening-rit'));
out.rit.ritRegelsInAuto = ride.filter((t) => lines.some((l) => l.includes(t.slice(0, 30)))).length + '/' + ride.length;
out.rit.eligibleNa = B.eligible('story:h1-vismarkt');
try { const h = localStorage.getItem('gde-banter-v1-nieuw'); out.rit.heardNa = h ? Object.keys(JSON.parse(h)) : []; } catch (e) { /* geen */ }
console.log('[capture] eerste-rit');
await sleep(500);
clearInterval(subTik);
out.stemmenTotaal = voices.length;
return JSON.stringify(out);
