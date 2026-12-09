// Page-script voor scripts/qa/openingfilm_echt.mjs: de echte openingsfilm zoals een speler hem krijgt (Nieuw spel uit het hoofdmenu,
// GDE_MENU_TEST=1, geen --autoplay, ?openingfilm). Meet vanaf de klik op Nieuw spel elke 250 ms wat er op het scherm staat:
// - de cinematic (id), het filmshot (window.__introFilm), de ondertitel van de film en van cutscenes, de verhaalstap;
// - zwart: het canvas zelf (vijf vlakjes van 4x4 teruggelezen in een rAF na een getekend beeld, zoals blackframe.js) of een donkere laag
//   over het midden (de zwartlaag van de film, het laadscherm);
// - wat er naast de film zichtbaar is (HUD, radiokaart, plaatskaart): elk zichtbaar element met tekst buiten de film en het laadscherm.
// Bij elk nieuw shot en elke CE.every s een beeld ([capture] jpg:of-<tienden>-<shot>). Na de film: is het spel speelbaar (geen cinematic,
// HUD terug, M00 af, lopen met W verplaatst de speler)? Optioneel CE.skipNa: na zoveel seconden film een verse Spatie (keydown, keyup).
// Alles gaat als [bot-log]-regel naar het events-bestand van de run (een sample per regel; het [perf-script]-resultaat wordt bij 64 kB
// afgekapt); de waarschuwingen en fouten van de pagina schrijft de app daar zelf bij. Het oordeel staat in scripts/lib/openingfilm_oordeel.mjs.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const CE = window.__ce || {};
const raf = () => new Promise((res) => requestAnimationFrame(() => res()));
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = async (k, code, ms = 90) => { key(k, code, 'keydown'); await sleep(ms); key(k, code, 'keyup'); };
const tekst = (el) => ((el && el.innerText) || '').replace(/\s+/g, ' ').trim();
const emit = (type, o) => console.log('[bot-log] ' + JSON.stringify({ type, ...o }));
// --belast (S8b): een trage machine nabootsen, vanaf de boot
if (CE.belast > 0) setInterval(() => { const t = performance.now(); while (performance.now() - t < CE.belast) { /* bezig */ } }, 100);
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world); i++) await sleep(500);
const s3 = await import('/js/scene3d.js');
const cine = await import('/js/cinematics.js');
const story = await import('/js/story.js');

// --- zwart: canvas en donkere lagen ---------------------------------------------------------------------------------------------
const px = new Uint8Array(4 * 4 * 4);
function patchLum(gl, x, y) {
  gl.readPixels(x, y, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let s = 0;
  for (let i = 0; i < px.length; i += 4) s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  return s / 16;
}
// helderheid van het canvas (0-255, het lichtste van vijf vlakjes) van een beeld dat in dit rAF getekend is; null als er geen nieuw beeld kwam
async function canvasLum() {
  const r = s3.getRenderer && s3.getRenderer();
  if (!r) return null;
  for (let k = 0; k < 6; k++) {
    await raf(); const c0 = s3.canvasFrameCount();
    await raf(); if (s3.canvasFrameCount() === c0) continue;
    const gl = r.getContext(); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    if (w < 16 || h < 16) return null;
    const ix = Math.round(w * 0.1), iy = Math.round(h * 0.18); // binnen de filmbalken
    const spots = [[w / 2 - 2, h / 2 - 2], [ix, iy], [w - ix - 4, iy], [ix, h - iy - 4], [w - ix - 4, h - iy - 4]];
    const prev = r.getRenderTarget(); r.setRenderTarget(null);
    let m = 0; for (const [x, y] of spots) m = Math.max(m, patchLum(gl, Math.round(x), Math.round(y)));
    r.setRenderTarget(prev);
    return Math.round(m * 10) / 10;
  }
  return null;
}
// een donkere laag over (bijna) het hele beeld in het midden: de zwartlaag van de film, het laadscherm, een fade
function darkOverlay() {
  // lagen zonder muisgevoeligheid ziet elementsFromPoint niet: het zwarte vlak van opening-wacht (body::after, #1470) en de zwartlaag van de film
  const ps = getComputedStyle(document.body, '::after');
  if (ps.content && ps.content !== 'none' && ps.position === 'fixed' && Number(ps.opacity) > 0.85 && /^rgba?\((\d|[1-3]\d), (\d|[1-3]\d), (\d|[1-3]\d)(, 1)?\)$/.test(ps.backgroundColor)) return 'body::after';
  const ib = document.querySelector('#intro-montage.on .im-black.on');
  if (ib && Number(getComputedStyle(ib).opacity) > 0.85) return '.im-black';
  for (const el of document.elementsFromPoint(innerWidth / 2, innerHeight / 2)) {
    if (el.id === 'game3d' || el.tagName === 'CANVAS') return null;
    const r = el.getBoundingClientRect();
    if (r.width < innerWidth * 0.9 || r.height < innerHeight * 0.6) continue;
    let op = 1; for (let a = el; a && a !== document.body; a = a.parentElement) op *= Number(getComputedStyle(a).opacity);
    const m = /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?/.exec(getComputedStyle(el).backgroundColor);
    if (!m) continue;
    const alpha = (m[4] === undefined ? 1 : Number(m[4])) * op;
    if (alpha > 0.85 && Math.max(+m[1], +m[2], +m[3]) < 40) return (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '');
  }
  return null;
}
// --- wat er verder in beeld staat -----------------------------------------------------------------------------------------------
const NIET = /^(intro-montage|load-screen|start-screen|cine|cinematic|letterbox|boot|game3d)/;
function zichtbaar() {
  const uit = [];
  const kijk = (el, diepte) => {
    for (const c of el.children) {
      if (c.id && NIET.test(c.id)) continue;
      if (c.tagName === 'SCRIPT' || c.tagName === 'STYLE' || c.tagName === 'CANVAS') continue;
      const cs = getComputedStyle(c);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.1) continue;
      const r = c.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
      if (diepte >= 2 || c.children.length === 0) {
        const t = tekst(c);
        if (t) uit.push((c.id ? '#' + c.id : c.tagName.toLowerCase() + (typeof c.className === 'string' && c.className ? '.' + c.className.trim().split(/\s+/)[0] : '')) + ': ' + t.slice(0, 40));
        continue;
      }
      kijk(c, diepte + 1);
    }
  };
  kijk(document.body, 0);
  return uit.slice(0, 12);
}
const hudZichtbaar = () => {
  const h = document.getElementById('hud'); if (!h) return false;
  const b = document.body.classList; const cs = getComputedStyle(h);
  return !b.contains('cine-hide-hud') && !b.contains('opening-wacht') && cs.display !== 'none' && Number(cs.opacity) > 0.3;
};
// #1338: de plaatsnaamkaart bij een sprong onder zwart (cinematics.js jumpCard, #cine-plaats)
const plaats = () => { const p = document.getElementById('cine-plaats'); return p && Number(getComputedStyle(p).opacity) > 0.5 ? tekst(p) : ''; };
const sub = () => {
  const film = document.querySelector('#intro-montage .im-sub.on');
  if (film) return tekst(film);
  const c = document.querySelector('#cine .cine-line');
  return c && c.offsetParent ? tekst(c) : '';
};

// --- Nieuw spel uit het hoofdmenu -----------------------------------------------------------------------------------------------
const t0 = performance.now();
const T = () => Math.round((performance.now() - t0) / 100) / 10;
const ss = document.getElementById('start-screen');
// eerst het hoofdmenu afwachten (het laadscherm staat er tot de wereld er is); pas daarna telt "het menu is weg" als gestart
for (let i = 0; i < 720 && !(ss && ss.classList.contains('visible')) && !document.body.classList.contains('game-started'); i++) await sleep(250);
let gestart = false;
for (let i = 0; i < 160 && !gestart; i++) {
  const up = !!ss && ss.classList.contains('visible');
  if (up) { if (window.__menuStart) window.__menuStart('nieuw'); else await tap('Enter', 'Enter'); await sleep(1500); } else await sleep(250);
  gestart = !!(ss && !ss.classList.contains('visible')) || document.body.classList.contains('game-started');
}
const uit = { nieuwSpelT: T(), skip: null, n: 0, shots: 0 };
emit('of-start', { nieuwSpelT: uit.nieuwSpelT });
const w = window.__debug.world;
let lastPlaats = '', lastShot = null, lastCap = -99, filmEinde = null, gezienFilm = false, skipGedaan = false;
const cap = (naam) => console.log(`[capture] jpg:of-${String(Math.round(T() * 10)).padStart(5, '0')}-${naam}@${CE.capW || 640}`);
const maxS = CE.maxS || 420;
while (T() < maxS) {
  const st = cine.cinematicState ? cine.cinematicState() : null;
  const f = window.__introFilm ? window.__introFilm() : null;
  const b = document.body.classList;
  let stap = null; try { const s = story.currentStep(); stap = s ? s.id : null; } catch (e) { /* nog niet */ }
  const lum = b.contains('game-started') ? await canvasLum() : null;
  const s = {
    t: T(), started: b.contains('game-started'), cine: st ? st.id : null, ct: st ? Math.round(st.t * 10) / 10 : null, shot: f ? f.id : null,
    sub: sub().slice(0, 140), lum, laag: darkOverlay(), hud: hudZichtbaar(), wacht: b.contains('opening-wacht'), stap, plaats: plaats(),
  };
  if (s.cine !== 'intro' || s.t - lastCap > 2.5) s.zicht = zichtbaar(); // buiten de film altijd, in de film af en toe
  emit('of-sample', s); uit.n++;
  if (s.plaats && s.plaats !== lastPlaats) { cap('plaats'); lastCap = s.t; }
  lastPlaats = s.plaats;
  if (s.shot && s.shot !== lastShot) { uit.shots++; if (uit.shots === 1) uit.eersteShotT = s.t; emit('of-shot', { id: s.shot, t: s.t }); cap(s.shot); lastCap = s.t; }
  else if (s.started && (s.t - lastCap >= (CE.every || 3) || (!gezienFilm && s.t - lastCap >= 0.5))) { cap(s.shot || (gezienFilm ? 'na' : 'voor')); lastCap = s.t; }
  if (s.shot) { gezienFilm = true; lastShot = s.shot; }
  if (CE.skipNa != null && !skipGedaan && s.shot && uit.shots && s.t - uit.eersteShotT >= CE.skipNa) {
    skipGedaan = true; uit.skip = { t: s.t, shot: s.shot }; emit('of-skip', uit.skip);
    await tap(' ', 'Space');
  }
  // de film is voorbij als er een shot was en er nu geen cinematic 'intro' meer loopt
  if (gezienFilm && s.cine !== 'intro' && filmEinde == null) filmEinde = s.t;
  if (filmEinde != null && s.t - filmEinde > 6 && !s.cine) break;
  if (!gezienFilm && s.t - uit.nieuwSpelT > 200) break; // de film begint nooit: het oordeel zegt het
  await sleep(250);
}
uit.filmEinde = filmEinde;
// --- speelbaar na de film? ------------------------------------------------------------------------------------------------------
const p = (window.__debug && window.__debug.player) || w.player;
const pos = () => { const v = p.inVehicle; return v ? [v.x, v.y] : [p.x, p.y]; };
const eind = {
  t: T(), cine: cine.isCinematicActive(), body: document.body.className.split(/\s+/).filter((c) => /intro|cine|opening|game-started|paused/.test(c)).join(' '),
  hud: hudZichtbaar(), paused: !!w.paused, uiPaused: !!w.uiPaused, camOverride: !!w.cameraOverride, inAuto: !!p.inVehicle, zicht: zichtbaar(),
};
try { const s = story.currentStep(); eind.stap = s ? s.id : null; } catch (e) { eind.stap = '?'; }
const a = pos();
eind.posGetal = Number.isFinite(a[0]) && Number.isFinite(a[1]) && Number.isFinite(p.z || 0);
key('w', 'KeyW', 'keydown'); await sleep(1800); key('w', 'KeyW', 'keyup');
await sleep(400);
const b2 = pos();
eind.verplaatst = Math.round(Math.hypot(b2[0] - a[0], b2[1] - a[1]) * 100) / 100;
cap('eind');
await sleep(800);
uit.eind = eind;
emit('of-eind', { eind, filmEinde, gestart: window.__openingFilmGestart || 0 });
return JSON.stringify({ ...uit, filmEinde, eind });
