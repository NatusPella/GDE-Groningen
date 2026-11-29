// Page half van scripts/qa/tester_bugs.mjs --check=opening (opening-dubbel 29-11): wat speelt er bij een NIEUW spel achter elkaar?
// Meet in echte tijd: elke cinematic (id, begin, einde), elk film-shot, elke ondertitelregel (film, cutscene, praatregel), elke
// stemopname (start, einde, afgekapt) en de verhaalstap; bij elke nieuwe cinematic/shot een beeld. Uitvoer: tijdlijn per gebeurtenis.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const TB = window.__tb || {};
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
const D = window.__debug; const w = D.world;
const t0 = performance.now();
const T = () => Math.round(performance.now() - t0) / 1000;
const ev = [];
const log = (kind, o) => ev.push({ t: T(), kind, ...o });
let frames = 0, fpsLast = performance.now(); (function raf() { frames++; const n = performance.now(); if (n - fpsLast >= 1000) { window.__fps = frames * 1000 / (n - fpsLast); frames = 0; fpsLast = n; } requestAnimationFrame(raf); })();
const plays = [];
const byEl = new WeakMap();
const origPlay = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function (...a) {
  const src = decodeURIComponent((this.currentSrc || this.src || '').replace(/^.*\/audio\//, 'audio/'));
  const rec = { t: T(), src, ok: null, ended: false, cut: null, dur: null };
  byEl.set(this, rec); plays.push(rec);
  let p;
  try { p = origPlay.apply(this, a); } catch (e) { rec.ok = 'fout'; return Promise.reject(e); }
  if (p && p.then) p.then(() => { rec.ok = true; }, (e) => { rec.ok = 'geweigerd: ' + e.name; });
  return p;
};
document.addEventListener('ended', (e) => { const r = byEl.get(e.target); if (r) { r.ended = true; r.dur = e.target.duration; r.endT = T(); } }, true);
document.addEventListener('pause', (e) => { const r = byEl.get(e.target); if (!r || r.ended) return; const d = e.target.duration; if (Number.isFinite(d) && e.target.currentTime < d - 0.15) { r.cut = +(e.target.currentTime / d).toFixed(2); r.dur = d; r.cutT = T(); } }, true);
const SEL = ['.im-sub', '#cine .cine-line', '.storytalk-line', '.talk-line', '[class*="sub"]'];
const subText = () => { const o = {}; for (const s of ['.im-sub.on', '#cine .cine-line']) { const e = document.querySelector(s); if (e && e.textContent.trim()) o[s] = e.textContent.trim().slice(0, 90); } return o; };
const cine = await import('/js/cinematics.js');
const story = await import('/js/story.js');
const key = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const ss = document.getElementById('start-screen');
for (let i = 0; i < 120; i++) {
  const up = !!ss && ss.classList.contains('visible');
  if (up) { if (window.__menuStart) window.__menuStart('nieuw'); else key('Enter', 'Enter'); await sleep(2500); if (!ss.classList.contains('visible')) break; } else await sleep(500);
}
log('nieuwspel', {});
let lastCine = null, lastShot = null, lastSub = '', lastStep = null, lastPlays = 0, shots = 0, quiet = 0;
const MAX = (TB.maxS || 300) * 10;
const hud = () => document.body.className.split(/\s+/).filter((c) => /opening|intro|game-started|cine/.test(c)).join(' ');
for (let i = 0; i < MAX; i++) {
  await sleep(100);
  const st = cine.cinematicState && cine.cinematicState();
  const cid = st ? st.id : null;
  if (cid !== lastCine) { log('cine', { id: cid, dur: st ? Math.round(st.duration) : null, hud: hud() }); lastCine = cid; if (cid && shots < 60) { shots++; console.log('[capture] jpg:od-cine-' + String(shots).padStart(2, '0') + '-' + cid + '@1280'); } }
  if (st && i % 10 === 0) log('klok', { cine: +st.t.toFixed(2), rate: st.rate ?? 1, fps: +(window.__fps || 0).toFixed(0) });
  const f = window.__introFilm && window.__introFilm();
  const sid = f ? f.id : null;
  if (sid !== lastShot) { log('shot', { id: sid, st: f ? f.st : null }); lastShot = sid; if (sid && shots < 60) { shots++; console.log('[capture] jpg:od-shot-' + String(shots).padStart(2, '0') + '-' + sid + '@1280'); } }
  const sub = JSON.stringify(subText());
  if (sub !== lastSub) { lastSub = sub; if (sub !== '{}') log('sub', JSON.parse(sub)); }
  let step = null; try { const s = story.currentStep(); step = s && s.id; } catch (e) { /* nog niet */ }
  if (step !== lastStep) { log('stap', { id: step }); lastStep = step; }
  while (lastPlays < plays.length) { const p = plays[lastPlays++]; if (/voicelines/.test(p.src)) log('stem', { src: p.src.replace(/^audio\/voicelines\//, '') }); }
  if (i > 100 && !cid && w.time > 0 && T() > (TB.minS || 200)) { if (++quiet > 100) break; } else quiet = 0;
}
const rows = plays.filter((q) => /voicelines/.test(q.src)).map((q) => ({ t: q.t, src: q.src.replace(/^audio\/voicelines\//, ''), ok: q.ok, endT: q.endT || null, dur: q.dur, cut: q.cut, cutT: q.cutT || null }));
return JSON.stringify({ results: { ev, stemmen: rows, samenvatting: { opnames: rows.length, afgekapt: rows.filter((r) => r.cut != null).length, geweigerd: rows.filter((r) => r.ok !== true && r.ok !== null).length } } });
