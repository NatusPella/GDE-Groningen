// Page half van scripts/qa/tester_bugs.mjs --check=audio (#326): welke ondertitelregels van de opening en van de
// introductie en afloop van M01 t/m M03 krijgen hun stem, en start die stem echt? De pagina meet drie dingen:
//  - elke regel die in de cinematic-ondertitel (#cine .cine-line) verschijnt, met tijd en spreker;
//  - elke audio-opname die start (HTMLMediaElement.play: src, uitkomst), eindigt (ended) of voortijdig stopt (pause voor het eind);
//  - de afspraak uit game/storydata/script.json: een regel met textOnly heeft geen opname en hoort stil te zijn.
// Uitvoer: per scène een lijst { tekst, spreker, getoond, stem: 'start'|'stil'|'afgekapt'|'geweigerd', verwacht: 'stem'|'tekst'|'onbekend' }.
// Draait met GDE_MENU_TEST=1; de opening is die van een echt nieuw spel, M01 t/m M03 gaan via playStoryIntro/-Outro.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const TB = window.__tb || {};
for (let i = 0; i < 240 && !(window.__debug && window.__debug.world && window.__scene3d); i++) await sleep(500);
const D = window.__debug; const w = D.world;
const t0 = performance.now();
const T = () => Math.round(performance.now() - t0);

// --- sensoren
const plays = [];
const byEl = new WeakMap();
const listened = new WeakSet();
// S8c (#1484): de stemmen zijn losse new Audio()-elementen die nooit in het document hangen, dus 'ended' en 'pause' kwamen nooit langs een
// luisteraar op document: 'afgekapt' kon niet gemeten worden. De luisteraars hangen nu aan het element zelf. Een pauze die weer verder
// speelt (de wachtpoort van een sprong, pauseStoryVoice) is geen afkap.
function onEnded(e) { const r = byEl.get(e.target); if (r) { r.ended = true; r.cut = null; r.dur = e.target.duration; } }
function onPause(e) {
  const r = byEl.get(e.target); if (!r || r.ended) return;
  const d = e.target.duration;
  if (Number.isFinite(d) && e.target.currentTime < d - 0.2) { r.cut = +(e.target.currentTime / d).toFixed(2); r.dur = d; r.cutAt = T(); }
}
function onPlaying(e) { const r = byEl.get(e.target); if (r && r.cut != null) { r.cut = null; r.hervat = (r.hervat || 0) + 1; } }
const origPlay = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function (...a) {
  const src = decodeURIComponent((this.currentSrc || this.src || '').replace(/^.*\/audio\//, 'audio/'));
  // een hervatting van hetzelfde element (resumeStoryVoice) is geen nieuwe poging
  const oud = byEl.get(this);
  if (oud && oud.src === src && !oud.ended && oud.ok === true) return origPlay.apply(this, a);
  const rec = { t: T(), src, ok: null, ended: false, cut: null, dur: null };
  byEl.set(this, rec);
  plays.push(rec);
  if (!listened.has(this)) {
    listened.add(this);
    this.addEventListener('ended', onEnded);
    this.addEventListener('pause', onPause);
    this.addEventListener('playing', onPlaying);
  }
  let p;
  try { p = origPlay.apply(this, a); } catch (e) { rec.ok = 'fout: ' + e.name; return Promise.reject(e); }
  if (p && p.then) p.then(() => { rec.ok = true; }, (e) => { rec.ok = 'geweigerd: ' + e.name; });
  return p;
};
// het gemurmel onder een regel zonder opname (audio.js playTextMumble) zijn korte driehoekstonen van 100 tot 300 Hz
const tones = [];
// playTone zet de toonhoogte met setValueAtTime (frequency.value blijft dan 440 tot de graaf rekent): onthoud de laatst gezette waarde per parameter
const lastSet = new WeakMap();
const origSet = AudioParam.prototype.setValueAtTime;
AudioParam.prototype.setValueAtTime = function (v, t) { try { lastSet.set(this, v); } catch (e) { /* meting */ } return origSet.call(this, v, t); };
const origOscStart = OscillatorNode.prototype.start;
OscillatorNode.prototype.start = function (...a) {
  try { const f = lastSet.has(this.frequency) ? lastSet.get(this.frequency) : this.frequency.value; if (this.type === 'triangle' && f > 80 && f < 320) tones.push(T()); } catch (e) { /* meting */ }
  return origOscStart.apply(this, a);
};
const subs = [];
const lineEl = () => document.querySelector('#cine .cine-line');
const spkEl = () => document.querySelector('#cine .cine-speaker');
// de openingsfilm (intromontage.js, cinematic 'intro') heeft zijn eigen ondertitel: <b class="spk">Naam:</b> en de regel, met een uitleg erachter
const filmSub = () => {
  const el = document.querySelector('#intro-montage .im-sub.on');
  if (!el) return null;
  const c = el.cloneNode(true); const b = c.querySelector('.spk'); const spk = b ? b.textContent.replace(/:$/, '').trim() : '';
  if (b) b.remove(); for (const x of c.querySelectorAll('.nl-gloss, .nl-sub, .fy-uitspraak')) x.remove();
  return { text: c.textContent.replace(/\s+/g, ' ').trim(), spk };
};
// een regel telt één keer zolang hij onafgebroken in beeld staat (S8b): de waarnemer vuurt op elke wijziging in de pagina, en een lange
// regel of de slotregel die blijft staan gaf zo elke 0,4 s een nieuwe 'stille' rij
let shown = '';
new MutationObserver(() => {
  const fs = filmSub();
  if (fs && fs.text) { if (fs.text !== shown) subs.push({ t: T(), text: fs.text, spreker: fs.spk }); shown = fs.text; return; }
  const l = lineEl(); const text = l ? l.textContent.trim() : '';
  if (text && text !== shown) subs.push({ t: T(), text, spreker: spkEl() ? spkEl().textContent.trim() : '' });
  shown = text;
}).observe(document.body, { subtree: true, childList: true, characterData: true });

const script = await (await fetch('/storydata/script.json')).json();
const textOnly = new Map(); const voiced = new Map();
for (const sc of script.scenes) for (const l of sc.lines) { (l.textOnly ? textOnly : voiced).set(l.text, sc.id); }
const stripStable = (s) => { let o = String(s); let p; do { p = o; o = o.replace(/<[^>]*>/g, ''); } while (o !== p); return o; };
const norm = (s) => stripStable(s).replace(/\s+/g, ' ').trim();
const expect = (text) => { const n = norm(text); for (const [t, id] of voiced) if (norm(t) === n) return 'stem'; for (const [t, id] of textOnly) if (norm(t) === n) return 'tekst'; return 'onbekend'; };

// elke ondertitelregel -> de opnames die na de vorige regel (hoogstens VOOR_MS ervoor) tot 0,7 s erna (en vóór de volgende regel) starten.
// S8c (#1484): de film start de stem en zet de ondertitel in hetzelfde frame (intromontage.js setSub), maar de MutationObserver ziet de
// ondertitel pas na dat hele frame. Het eerste frame op een nieuwe plek (L01 bij de Martinitoren, na de sprong onder zwart) duurt op een
// drukke machine ruim 0,3 s: de opname viel dan buiten het oude venster van 0,3 s ervoor en de regel heette 'stil', terwijl hij speelde.
// 'start': een opname speelde (ok) en is niet afgekapt; 'afgekapt': hij speelde maar stopte voor het eind; 'geweigerd': alle pogingen
// faalden; 'stil': geen enkele poging. dubbel = meer dan één poging voor dezelfde regel (een tweede start breekt de eerste af).
const VOOR_MS = 2500;
function judge(from, to) {
  const rows = [];
  const mine = subs.filter((s) => s.t >= from && s.t <= to);
  for (let i = 0; i < mine.length; i++) {
    const s = mine[i];
    const until = (mine[i + 1] ? mine[i + 1].t : to) + 300;
    // de eerste regel van een scène kijkt niet terug voor het begin van de meting (een gesprek van daarvoor telde anders als 'dubbel')
    const na = Math.max(s.t - VOOR_MS, i > 0 ? mine[i - 1].t : from);
    const ps = plays.filter((q) => q.t > na && q.t < Math.min(s.t + 700, until) && /voicelines/.test(q.src));
    const goed = ps.filter((q) => q.ok === true || q.ok === null);
    let stem = 'stil';
    if (ps.length) stem = goed.length === 0 ? 'geweigerd' : goed.every((q) => q.cut != null) ? 'afgekapt' : 'start';
    const murmur = tones.filter((q) => q >= s.t - 100 && q < until).length;
    rows.push({ t: s.t - from, murmur, spreker: s.spreker, tekst: s.text.slice(0, 80), verwacht: expect(s.text), stem, dubbel: ps.length > 1, pogingen: ps.map((q) => ({ dt: q.t - s.t, src: q.src.replace(/^audio\/voicelines\//, '').slice(0, 60), ok: q.ok, cut: q.cut ?? null, ended: q.ended, hervat: q.hervat || 0 })) });
  }
  const bad = rows.filter((r) => (r.verwacht === 'stem' && r.stem !== 'start') || (r.verwacht === 'tekst' && r.stem !== 'stil'));
  // een tekstregel van een sprekend personage hoort een gemurmel te hebben (#326): geen stilte die 'kapot' voelt
  const zonderMurmel = rows.filter((r) => r.verwacht === 'tekst' && r.spreker && r.murmur === 0);
  return { regels: rows.length, metStem: rows.filter((r) => r.stem === 'start').length, stil: rows.filter((r) => r.stem === 'stil').length, afgekapt: rows.filter((r) => r.stem === 'afgekapt').length, geweigerd: rows.filter((r) => r.stem === 'geweigerd').length, dubbel: rows.filter((r) => r.dubbel).length, afwijkend: bad, zonderMurmel: zonderMurmel.map((r) => ({ t: r.t, spreker: r.spreker, tekst: r.tekst })), metMurmel: rows.filter((r) => r.murmur > 0).length, rows };
}

const cine = await import('/js/cinematics.js');
const result = {};

// --- 1. de opening van een echt nieuw spel
const key = (k, code) => { for (const t of [window, document]) { t.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true })); t.dispatchEvent(new KeyboardEvent('keyup', { key: k, code, bubbles: true })); } };
const ss = document.getElementById('start-screen');
// eerst het hoofdmenu afwachten: het laadscherm staat er tot de wereld er is (op een drukke machine ruim een minuut); de oude lus gaf het
// na 60 s op en bleef dan in het menu staan (kwaliteitsronde 0.70, audio probleem 9; S8)
for (let i = 0; i < 1200 && !(ss && ss.classList.contains('visible')) && !document.body.classList.contains('game-started'); i++) await sleep(250);
result.menuNa = T();
if (!TB.skipOpening) {
  for (let i = 0; i < 120; i++) {
    const up = !!ss && ss.classList.contains('visible');
    if (up) {
      const it = (window.__menuStart ? { click: () => window.__menuStart('nieuw') } : null);
      if (it) it.click(); else key('Enter', 'Enter');
      await sleep(2500);
      if (!ss.classList.contains('visible')) break;
    } else await sleep(500);
  }
  const tOpen = T();
  let started = 0, quiet = 0;
  for (let i = 0; i < 3000; i++) { // tot 300 s
    await sleep(100);
    const active = cine.isCinematicActive();
    if (cine.isCinematicActive('story-opening') || cine.isCinematicActive('intro')) started = started || T(); // 'intro': de openingsfilm, 'story-opening': de oude opening
    if (started && !active) { if (++quiet > 40) break; } else quiet = 0;
  }
  result.opening = { begin: started ? started - tOpen : null, ...judge(tOpen, T()) };
  console.log('[tb] opening klaar: ' + result.opening.regels + ' regels');
} else {
  for (let i = 0; i < 120 && !document.body.classList.contains('game-started'); i++) {
    const up = !!ss && ss.classList.contains('visible');
    if (up) { const it = (window.__menuStart ? { click: () => window.__menuStart('nieuw') } : null); if (it) it.click(); }
    await sleep(2000);
  }
}

// --- 2. introductie en afloop van M01 t/m M03
const SP = await import('/js/storyarc.js');
const MS = await import('/js/missionstory.js');
const ids = (TB.missions || 'M01,M02,M03').split(',');
w.devInvuln = true;
for (const id of ids) {
  const step = SP.STEPS.find((s) => s.id === id || s.mission === id);
  const idx = step ? SP.MISSION_IDS.indexOf(step.mission) : -1;
  if (idx < 0) { result[id] = { fout: 'stap of missie niet gevonden: ' + id + ' ' + (step && step.mission) }; continue; }
  for (const kind of ['intro', 'outro']) {
    // een rustige plek: de speler staat te voet waar de opening eindigde
    for (let i = 0; i < 300 && (cine.isCinematicActive() || w.pendingRespawn); i++) await sleep(100);
    await sleep(800);
    const from = T();
    let ok = false;
    try { ok = kind === 'intro' ? MS.playStoryIntro(w, idx, { stage: idx }) : MS.playStoryOutro(w, idx, { stage: idx }); } catch (e) { result[id + '.' + kind] = { fout: String(e).slice(0, 200) }; continue; }
    let began = false, quiet = 0;
    for (let i = 0; i < 1800; i++) { // tot 180 s
      await sleep(100);
      const active = cine.isCinematicActive();
      if (active) began = true;
      if (began && !active) { if (++quiet > 25) break; } else if (!began && i > 60) break; else quiet = 0;
    }
    result[id + '.' + kind] = { gestart: !!ok && began, ...judge(from, T()) };
    console.log('[tb] ' + id + '.' + kind + ': ' + result[id + '.' + kind].regels + ' regels, stem ' + result[id + '.' + kind].metStem);
    if (cine.isCinematicActive()) cine.skipCinematic();
    await sleep(500);
  }
}
const alle = plays.filter((q) => /voicelines/.test(q.src));
result.samenvatting = { opnames: alle.length, meerdereOpnamesZelfdeRegel: Object.values(result).filter((v) => v && v.rows).reduce((n, v) => n + v.dubbel, 0), geweigerd: alle.filter((q) => q.ok !== true && q.ok !== null).length, afgekapt: alle.filter((q) => q.cut != null).length, geenUitkomst: alle.filter((q) => q.ok === null).length };
return JSON.stringify({ results: result });
