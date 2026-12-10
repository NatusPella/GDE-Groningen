// F3j: een volledig Beppe-bezoek zoals een speler het doet. Nieuw spel, verhaal na M01 (de deur gaat open), naar de stoep,
// E bij de deur, dan elke regel: wacht tot de stem klaar is (of 6 s zonder stem), E. Meet per regel de tekst in het paneel,
// de stem die start, of hij afspeelt tot het eind en of de tekst doorschuift; aan het eind of het paneel weg is en de stem stil.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const tapKey = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const voices = [];
const t0 = performance.now();
const now = () => Math.round((performance.now() - t0) / 100) / 10;
const origPlay = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function (...a) {
  const src = decodeURIComponent(String(this.currentSrc || this.src || '')).replace(/^.*\/audio\//, '');
  if (/lines\/|story\/|voicelines/.test(src)) {
    const rec = { src, t: now(), dur: null, end: null, how: null };
    voices.push(rec);
    const fin = (how) => { if (rec.how) return; rec.how = how; rec.end = now(); rec.dur = Number.isFinite(this.duration) ? +this.duration.toFixed(2) : null; rec.at = +this.currentTime.toFixed(2); };
    this.addEventListener('ended', () => fin('ended'), { once: true });
    this.addEventListener('pause', () => fin('pause'), { once: true });
  }
  return origPlay.apply(this, a);
};
for (let i = 0; i < 300 && !document.body.classList.contains('game-started'); i++) await sleep(500);
for (let i = 0; i < 25 && window.__debug && window.__debug.world && window.__debug.world.paused; i++) { tapKey(' ', 'Space'); await sleep(700); }
const errs = []; const ce = console.error; console.error = (...a) => { if (errs.length < 8) errs.push(a.map(String).join(' ').slice(0, 200)); ce.apply(console, a); };
window.addEventListener('error', (e) => { if (errs.length < 8) errs.push(String(e.message)); });
const D = window.__debug; const w = D.world; const map = w.map;
const imp = (f) => import('/js/' + f + '.js');
const cine = await imp('cinematics');
const DN = await imp('daynight');
const G = await imp('beppe_gesprek');
const R = await imp('beppe_visit_rules');
const H = await imp('spelersregister').catch(() => null);
const out = { errs, stappen: [] };
const log = (s) => { out.stappen.push(now() + ' ' + s); };
let skipOn = true;
const skipper = setInterval(() => { if (skipOn && cine.isCinematicActive()) cine.skipCinematic(); }, 100);
w.devInvuln = true;
D.input.canLock = () => false;
if (document.pointerLockElement) document.exitPointerLock();
const st = document.head.appendChild(document.createElement('style'));
st.textContent = '#loading,#load-screen{display:none !important}';
const hold = setInterval(() => { w.clock = 14; w.wanted = 0; }, 250);
if (DN.refreshDayNight) DN.refreshDayNight(w);
await sleep(3000);
// het verhaal na M01: de deur van Beppe gaat open
out.jump = window.__story.jump('M02');
log('jump M02 ' + out.jump);
await sleep(3000);
const me = () => (H && H.hoofdspeler ? H.hoofdspeler(w) : w.player);
let site = null;
for (let i = 0; i < 60 && !(site && !site.provisional); i++) { if (window.__beppe) { window.__beppe.place(); site = window.__beppe.site(); } if (site && site.provisional) { const p = me(); p.x = site.house.x + 20; p.y = site.house.y + 20; } await sleep(1000); }
if (!site) { clearInterval(skipper); return JSON.stringify({ ...out, fout: 'geen plek' }); }
out.status0 = window.__beppe.visit();
const hp = (lx, lz) => { const a = site.house.a, c = Math.cos(a), s = Math.sin(a); return { x: site.house.x + lx * c - lz * s, y: site.house.y + lx * s + lz * c }; };
const door = hp(R.SPOTS.doorOutside.x, R.SPOTS.doorOutside.z);
const p = me();
if (p.inVehicle) p.exitVehicle(map, w);
p.x = door.x; p.y = door.y; p.vx = p.vy = 0;
await sleep(6000);
p.x = door.x; p.y = door.y; p.vx = p.vy = 0;
await sleep(800);
out.status1 = window.__beppe.visit();
// de prompt van de deur moet er staan
const promptTxt = () => Array.from(document.querySelectorAll('.prompt, .hud-prompt, [class*="prompt"]')).map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ').slice(0, 200);
out.deurPrompt = promptTxt();
skipOn = false; // binnen geen film overslaan
out.bridgeVoorDeur = window.__storybridge ? window.__storybridge.state() : null;
out.talkVoorDeur = window.__storytalk ? window.__storytalk.state() : null;
// tijdens het gesprek: staat er een ondertitel van de verhaalpraat in beeld, en welke stemmen klinken er?
const onder = { samples: 0, storyTalkZichtbaar: 0, teksten: [] };
const onderTik = setInterval(() => {
  if (!G.gesprekActive()) return;
  onder.samples++;
  const el = document.getElementById('story-talk');
  if (el && el.style.opacity === '1') { onder.storyTalkZichtbaar++; const t = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 60); if (!onder.teksten.includes(t) && onder.teksten.length < 8) onder.teksten.push(t); }
}, 100);
let tOpen = null, tDicht = null;
tapKey('e', 'KeyE');
log('E bij de deur');
for (let i = 0; i < 20 && !G.gesprekActive(); i++) await sleep(250);
out.binnen = window.__beppe.visit();
out.gesprekOpen = G.gesprekActive();
log('gesprek open ' + out.gesprekOpen); tOpen = now();
console.log('[capture] beppe-binnen-eerste-regel');
await sleep(500);
const panel = () => document.querySelector('#hud .cw-panel');
const panelTxt = () => { const el = panel(); if (!el || el.hidden) return null; const k = el.querySelector('small'); const t = el.querySelector('.cw-text'); const o = el.querySelector('.cw-opts'); return ((k ? k.textContent : '') + ': ' + (t ? t.textContent : '') + (o && o.textContent ? ' [' + o.textContent.replace(/\s+/g, ' ').trim() + ']' : '')).slice(0, 110); };
const beats = [];
let lastTxt = null, shots = 0;
for (let n = 0; n < 60 && G.gesprekActive(); n++) {
  const txt = panelTxt();
  const vBefore = voices.length;
  // de stem van deze regel: start binnen 1,5 s na de tekst, of er is er geen
  let v = null;
  for (let t = 0; t < 1500 && !v; t += 100) { await sleep(100); v = voices.slice(beats.length ? beats[beats.length - 1].vIdx + 1 : 0).find((x) => x.t >= (beats.length ? beats[beats.length - 1].tPress : 0)) || null; }
  if (v) { for (let t = 0; t < 15000 && !v.how; t += 100) await sleep(100); }
  else await sleep(1500);
  const b = { n, tekst: txt, doorgeschoven: txt !== lastTxt, stem: v ? v.src.replace(/^.*\//, '') : null, how: v ? v.how : null, at: v ? v.at : null, dur: v ? v.dur : null, vIdx: v ? voices.indexOf(v) : (beats.length ? beats[beats.length - 1].vIdx : -1) };
  if (shots < 3 && n % 3 === 1) { console.log('[capture] beppe-regel-' + n); shots++; await sleep(400); }
  lastTxt = txt;
  await sleep(250);
  if (txt && /kiezen/.test((panel() || {}).textContent || '')) { tapKey('1', 'Digit1'); b.toets = '1'; } else { tapKey('e', 'KeyE'); b.toets = 'E'; }
  b.tPress = now();
  // schuift het door?
  let moved = false;
  for (let t = 0; t < 2000; t += 50) { await sleep(50); if (panelTxt() !== txt || !G.gesprekActive()) { moved = true; break; } }
  b.reageert = moved;
  beats.push(b);
  if (!moved) { log('regel ' + n + ' schuift niet door na ' + b.toets); for (let k = 0; k < 3 && panelTxt() === txt; k++) { tapKey('e', 'KeyE'); await sleep(800); } if (panelTxt() === txt) { log('blijft hangen'); break; } }
}
out.beats = beats.map(({ vIdx, ...r }) => r);
out.regels = beats.length;
out.metStem = beats.filter((b) => b.stem).length;
out.afgekapt = beats.filter((b) => b.how === 'pause' && b.dur && b.at < b.dur - 0.25).map((b) => b.n + ' ' + b.stem + ' ' + b.at + '/' + b.dur);
out.nietDoor = beats.filter((b) => !b.reageert).map((b) => b.n);
tDicht = now(); clearInterval(onderTik);
out.onder = onder;
out.stemmenTijdensGesprek = voices.filter((v) => v.t >= tOpen - 0.2 && v.t <= tDicht).map((v) => v.t + ' ' + v.src.replace(/^.*voicelines\//, ''));
out.talkNa = window.__storytalk ? window.__storytalk.state() : null;
await sleep(1500);
out.eind = { gesprek: G.gesprekActive(), paneelZichtbaar: !!(panel() && !panel().hidden), visit: window.__beppe.visit(), laatsteStem: voices.length ? voices[voices.length - 1] : null };
console.log('[capture] beppe-na-gesprek');
await sleep(600);
out.stemmenTotaal = voices.length;
clearInterval(skipper); clearInterval(hold);
return JSON.stringify(out);
