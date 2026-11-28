// Page half of scripts/qa/opening_geluid_live.mjs: speelt de openingsfilm (film: true) in echte tijd en logt elke 100 ms het niveau van het
// openingsnummer (de volume-zetter van zijn audio-element), de gain van de muziekbus (radio en scenarioloop), de stand van de cutscenemix,
// of er een stem klinkt (speech.js) en of er een ondertitel staat. Kolommen: t, thema (0 tot 1), bus, stand, mix_db, stem, ondertitel, shot.
// Geen luidsprekers: dit meet de regeling, niet het geluid.
const D = window.__debug; const w = D.world;
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const cine = await import('/js/cinematics.js');
const im = await import('/js/intromontage.js');
const A = window.__audio;
const orig = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume');
let themeVol = 0, themeMax = 0;
Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
  configurable: true,
  get() { return orig.get.call(this); },
  set(v) { if (/theme\//.test(this.currentSrc || this.src || '')) { themeVol = v; themeMax = Math.max(themeMax, v); } orig.set.call(this, v); },
});
D.input.canLock = () => false;
for (let i = 0; i < 100 && cine.isCinematicActive(); i++) { cine.skipCinematic(); await sleep(400); }
await sleep(6000);
const samples = [];
const t0 = performance.now();
const ok = im.playIntroMontage(w, { film: true, startAt: 0 });
let ended = 0;
while (performance.now() - t0 < 240000) {
  await sleep(100);
  const s = A.state();
  const f = window.__introFilm ? window.__introFilm() : null;
  const sub = !!document.querySelector('.im-sub.on');
  samples.push([+((performance.now() - t0) / 1000).toFixed(2), +themeVol.toFixed(4), s.musicBus, s.cutMix.mode, s.cutMix.db, s.speech && s.speech.talking ? 1 : 0, sub ? 1 : 0, f ? f.id : null]);
  if (!cine.isCinematicActive() && samples.length > 30) { if (++ended > 40) break; } else ended = 0;
}
cine.isCinematicActive() && cine.skipCinematic();
return JSON.stringify({ results: { started: !!ok, themeMax, kolommen: ['t', 'thema', 'bus', 'stand', 'mix_db', 'stem', 'ondertitel', 'shot'], samples } });
