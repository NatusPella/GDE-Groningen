// Echte sessie (geen render): nieuw spel door het menu, de opening en de scènes erna in real time, op de echte plek.
// Page-script voor scripts/qa/cutscene_echt.mjs. Per seconde de stand (cinematic actief, intromontage, kicker, ondertitel, speler, HUD),
// elke 6 s een beeld, en één skip-test: bij de eerste scène NA de opening drukt het een verse Spatie (keydown, keyup) en meet het
// beeld, de speler en het hero-voertuig op 0,3 s, 1,5 s en 4 s erna. Geeft een JSON terug. window.__ce = { maxS, skipNa, dens: [van, tot] (elke 0,5 s een beeld in dat venster) }.
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
const CE = window.__ce || {};
const key = (k, code, ty) => { for (const t of [window, document]) t.dispatchEvent(new KeyboardEvent(ty, { key: k, code, bubbles: true })); };
const tap = (k, code, ms = 90) => { key(k, code, 'keydown'); return sleep(ms).then(() => key(k, code, 'keyup')); };
const tekst = (el) => ((el && el.innerText) || '').replace(/\s+/g, ' ').trim();
let nr = 0;
const cap = (naam) => { nr++; console.log(`[capture] c${String(nr).padStart(3, '0')}-${naam}`); };
const uit = { overgangen: [], skip: null, menu: 0 };
// 1. menu -> nieuw spel
await sleep(2500);
let gestart = false;
for (let i = 0; i < 200 && !gestart; i++) {
  gestart = document.body.classList.contains('game-started');
  if (gestart) break;
  if (i % 3 === 2) await tap('Enter', 'Enter');
  uit.menu = i;
  await sleep(1000);
}
const dbg = window.__debug;
for (let i = 0; i < 120 && !(dbg && dbg.world && dbg.world.map); i++) await sleep(500);
const w = dbg.world; const p = w.player;
const cine = await import('/js/cinematics.js');
w.devInvuln = true;
const stand = () => {
  const im = document.querySelector('#intro-montage');
  const hero = (w.vehicles || []).find((v) => v.isHeroCar);
  return {
    cine: cine.isCinematicActive(), montage: !!(im && im.classList.contains('on')),
    kicker: tekst(document.querySelector('.cine-kicker')).slice(0, 40), sub: tekst(document.querySelector('.ds-sub')).slice(0, 70),
    speler: [+p.x.toFixed(1), +p.y.toFixed(1), +(p.z || 0).toFixed(2)], inAuto: !!p.inVehicle,
    hero: hero ? [+hero.x.toFixed(1), +hero.y.toFixed(1)] : null,
    zwart: !!document.querySelector('.im-black.on'), hud: !!document.querySelector('#hud') && getComputedStyle(document.querySelector('#hud')).opacity,
  };
};
const t0 = Date.now(); let laatste = ''; let skipGedaan = false; let nOpening = 0; let sinds = null;
while ((Date.now() - t0) / 1000 < (CE.maxS || 300)) {
  const t = Math.round((Date.now() - t0) / 100) / 10;
  const s = stand();
  const sleutel = `${s.cine}|${s.montage}|${s.kicker}`;
  if (sleutel !== laatste) { uit.overgangen.push({ t, ...s }); laatste = sleutel; sinds = Date.now(); if (s.cine || s.montage) cap(`start-${Math.round(t)}s`); else cap(`gameplay-${Math.round(t)}s`); }
  if (CE.dens && t >= CE.dens[0] && t <= CE.dens[1]) cap(`dicht-${t}s`);
  else if (Math.round(t) % 6 === 0 && (s.cine || s.montage)) { cap(`scene-${Math.round(t)}s`); await sleep(1000); }
  // skip-test: de eerste scène na de montage (cine zonder montage), 5 s ingespeeld
  if (!skipGedaan && s.cine && !s.montage && sinds && Date.now() - sinds > 5000 && (CE.skipNa == null || t > CE.skipNa)) {
    skipGedaan = true;
    const voor = stand();
    await tap(' ', 'Space');
    const na = [];
    for (const ms of [300, 1200, 2500]) { await sleep(ms); na.push({ ms, ...stand() }); cap(`na-skip-${ms}`); }
    uit.skip = { voor, na };
  }
  await sleep(500);
}
cap('einde');
uit.eind = stand();
return JSON.stringify(uit);
