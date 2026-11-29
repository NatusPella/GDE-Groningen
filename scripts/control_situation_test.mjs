// Treinbediening (29-11, melding eigenaar: "de trein-UI blijft switchen qua controls"): een volledige treinrit
// (instappen, rijden, halte, deuren, weer rijden, uitstappen) met storende overlays en invoerwissels; de situatie van de
// besturing mag niet flippen zonder aanleiding en elke treinactie moet op elke invoersoort bereikbaar blijven.
//   node scripts/control_situation_test.mjs
import { createSituationFilter, createDeviceGate, isDrivingTrain, SETTLE_MS } from '../game/js/controlsituation.js';
import { SCREENS, DEVICES, hintsFor } from '../game/js/hintregistry.js';
import { PAD_MAPS } from '../game/js/controls.js';
import { touchContext, touchLabelForToken } from '../game/js/touchlogic.js';

let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };

// de situatiekeuze van een wereld, zoals gamepad.js/touch.js hem doen: menu boven alles, dan film, dan trein, dan voet
const raw = (w) => (w.menu ? 'menu' : w.film ? 'film' : touchContext(w, { started: true, menuOpen: false }));

// een treinrit als tijdlijn: [tijd ms, wijziging]. Overlays flikkeren één of twee frames (16 ms) zonder dat de speler iets doet.
const frame = 16;
function rit({ filtered, flicker }) {
  const w = { trainDriving: null, menu: false, film: false };
  const f = createSituationFilter();
  const log = [];
  let t = 0, last = null;
  const step = (ms) => { for (let e = 0; e < ms; e += frame) { t += frame; const s = f.update(raw(w), t, (c) => (c === "train" ? isDrivingTrain(w) : true)); const used = filtered ? s : raw(w); if (used !== last) { log.push({ t, s: used }); last = used; } } };
  step(500);
  w.trainDriving = { v: 0 }; step(2000);                    // instappen
  if (flicker) { w.menu = true; step(frame); w.menu = false; step(500); } // een recap- of hulpoverlay van één frame
  step(3000);                                               // rijden
  if (flicker) { w.film = true; step(2 * frame); w.film = false; step(400); } // een skip-film die opflikkert
  step(2000);                                               // halte, deuren open
  if (flicker) { w.menu = true; step(frame); w.menu = false; step(frame); w.menu = true; step(frame); w.menu = false; step(400); }
  step(2000);                                               // weer rijden
  w.trainDriving = null; step(500);                         // uitstappen
  return log;
}
const wissels = (log, vanaf = 0) => log.filter((x) => x.t >= vanaf);
const binnenEenSeconde = (log0) => { const log = log0.slice(1); let m = 0; for (const a of log) m = Math.max(m, log.filter((b) => b.t >= a.t && b.t < a.t + 1000).length); return m; };

const zonder = rit({ filtered: false, flicker: true });
ok(binnenEenSeconde(zonder) > 1, 'zonder filter flipt de situatie binnen een seconde (de gemelde bug)', zonder.length);
const met = rit({ filtered: true, flicker: true });
ok(binnenEenSeconde(met) <= 1, 'met filter hooguit één wissel per seconde', met);
ok(met.map((x) => x.s).join() === 'foot,train,foot', 'de situatie is foot, dan train tot uitstappen, dan foot', met.map((x) => x.s));
ok(rit({ filtered: true, flicker: false }).map((x) => x.s).join() === 'foot,train,foot', 'zonder overlays hetzelfde');

// een echt menu (pauze) tijdens het rijden telt wel: na SETTLE zichtbaar, en weer terug naar train
{
  const f = createSituationFilter(); let t = 0; const w = { trainDriving: {} };
  const run = (menu, ms) => { let s; for (let e = 0; e < ms; e += frame) { t += frame; s = f.update(menu ? 'menu' : 'train', t, true); } return s; };
  run(false, 200);
  ok(run(true, 400) === 'menu', 'een pauzemenu van een halve seconde wordt wel het menu');
  ok(run(false, SETTLE_MS * 2) === 'train', 'en na het sluiten is de treinindeling terug');
  ok(run(false, 100) === 'train' && w.trainDriving, 'stabiel');
}
// uitstappen: de treinindeling gaat meteen weg (geen vertraagde treinknoppen op straat)
{ const f = createSituationFilter(); f.update('train', 0, true); ok(f.update('foot', 16, false) === 'foot', 'na uitstappen direct de voetindeling'); }

// glyph-bron: een muisbeweging haalt het pad niet weg zolang het pad net invoer gaf; een toets wel
{
  const g = createDeviceGate();
  g.pad(1000);
  ok(!g.allowKeyboard(1300, { soft: true }), 'muisbeweging 300 ms na pad-invoer telt niet');
  ok(g.allowKeyboard(1300), 'een echte toets telt direct');
  ok(g.allowKeyboard(2100, { soft: true }), 'na een seconde rust telt de muis wel');
}

// bereikbaarheid: elke treinactie heeft op elke invoersoort een knop in de ene treinsituatie
const s = SCREENS.treinrit;
ok(s && s.ctx === 'train' && s.touchCtx === 'train', 'het register kent de treinrit in de situatie train');
const eisen = ['gas', 'rem', 'noodrem', 'waak', 'deuren', 'claxon', 'uitstappen'];
for (const d of DEVICES) {
  const h = hintsFor('treinrit', d);
  for (const label of eisen) {
    const x = h.find((y) => y.label === label);
    ok(!!x, `${d}: ${label} staat in de hintbalk`);
    ok(x && (d === 'kb' ? x.kind === 'key' : x.kind === d), `${d}: ${label} heeft een echte knop`, x && x.kind);
  }
}
// elke invoersoort houdt de situatie stabiel over een hele rit: dezelfde keuze, het pad kent geen tweede indeling
ok(PAD_MAPS.train && PAD_MAPS.train.rt === 'w' && PAD_MAPS.train.lt === 's' && PAD_MAPS.train.lb === 'k' && PAD_MAPS.train.y === 'e' && PAD_MAPS.train.x === 'h' && PAD_MAPS.train.a === ' ', 'PAD_MAPS.train: gas, rem, waak, uitstappen, claxon, noodrem');
ok(touchLabelForToken('O', 'train') === 'Deuren' && touchLabelForToken('K', 'train') === 'Waak', 'aanraken: deuren en waak');
ok(touchContext({ trainDriving: {} }, { started: true }) === 'train' && touchContext({ trainDriving: {}, pigeonMode: false }, { started: true, cine: false }) === 'train', 'aanraken kiest train zolang de speler rijdt');

console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
