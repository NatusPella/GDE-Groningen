// Voetbalcontrols (29-11, melding eigenaar: "de controls bij voetbal gaan steeds heen en weer tussen controller en muis/toetsenbord"):
// een wedstrijd met flikkerende invoerbronnen en overlays. Zonder de ontdendering wisselt de glyph-bron en de situatie, met niet.
//   node scripts/voetbal_controls_test.mjs
import { createSituationFilter, createDeviceGate, padSignal, ctxAlive } from '../game/js/controlsituation.js';
import { SCREENS, DEVICES, hintsFor } from '../game/js/hintregistry.js';
import { touchLabelForToken } from '../game/js/touchlogic.js';

let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const frame = 16;
const btn = (p) => ({ pressed: p, value: p ? 1 : 0 });

// 1. de glyph-bron in een wedstrijd: het pad loopt rustig (stick 0,3), de muis trilt (8 px per 200 ms), een stick drijft op 0,6
function wedstrijd({ gate, signal }) {
  const g = createDeviceGate();
  let device = 'pad', prev = null, wissels = 0;
  const set = (d) => { if (d !== device) { device = d; wissels++; } };
  for (let t = 0; t < 20000; t += frame) {
    const axes = [0.3, 0.1, 0, 0];                      // rustige looppas: onder de oude drempel van 0,45
    const sig = padSignal([btn(false)], axes, prev); prev = axes;
    if (signal ? sig.busy : false) g.pad(t);
    if (t % 200 === 0) { const toegestaan = gate ? g.allowKeyboard(t, { soft: true }) : true; if (toegestaan) set('kb'); }  // een trillende muis
    if (t % 3000 === 0 && t > 0) set('pad');            // een knopdruk brengt het pad terug
  }
  return wissels;
}
const zonder = wedstrijd({ gate: false, signal: false });
const met = wedstrijd({ gate: true, signal: true });
ok(zonder >= 5, 'zonder ontdendering wisselt de glyph-bron steeds (de gemelde bug)', zonder);
ok(met === 0, 'met ontdendering blijft het pad staan', met);
// een echte toets wint direct
{ const g = createDeviceGate(); g.pad(0); ok(g.allowKeyboard(10), 'een echte toets telt direct'); ok(!g.allowKeyboard(10, { soft: true }), 'een muisbeweging niet'); ok(g.allowKeyboard(1500, { soft: true }), 'na lange rust wel'); }

// 2. padSignal: gentle stick telt als bezig; drift wekt het pad niet; een knop wel
{
  const rustig = padSignal([], [0.3, 0.1, 0, 0], [0.3, 0.1, 0, 0]);
  ok(rustig.busy && !rustig.wake, 'een rustige stick is bezig maar wekt niet');
  const drift = padSignal([], [0.6, 0, 0, 0], [0.6, 0, 0, 0]);
  ok(drift.busy && !drift.wake, 'een vastzittende stick (drift) wekt het pad niet');
  ok(padSignal([], [0.6, 0, 0, 0], [0, 0, 0, 0]).wake, 'een stick die echt beweegt wekt wel');
  ok(padSignal([btn(true)], [0, 0, 0, 0], [0, 0, 0, 0]).wake, 'een knop wekt');
  ok(!padSignal([btn(false)], [0.1, 0.1, 0, 0], [0.1, 0.1, 0, 0]).busy, 'binnen de dode zone is niets');
}

// 3. de situatie in een wedstrijd: een overlay (recap, hulpaanbod, skip-film) van één of twee frames zet niets om
{
  const w = { voetbalGame: {}, activityGame: 'voetbal' };
  const f = createSituationFilter(); let t = 0; const log = []; let last = null;
  const run = (raw, ms) => { for (let e = 0; e < ms; e += frame) { t += frame; const s = f.update(raw, t, (c) => ctxAlive(w, c)); if (s !== last) { log.push(s); last = s; } } };
  run('foot', 300); run('voetbal', 1000);
  for (let i = 0; i < 6; i++) { run('menu', frame); run('voetbal', 300); run('film', 2 * frame); run('voetbal', 300); }
  ok(log.join() === 'foot,voetbal', 'de wedstrijd houdt de voetbalindeling door flikkerende overlays', log);
  run('menu', 600); ok(f.get() === 'menu', 'een echt menu telt wel');
  run('voetbal', 100); ok(f.get() === 'voetbal', 'en na het sluiten is de wedstrijd terug');
  w.voetbalGame = null; w.activityGame = null; run('foot', frame); ok(f.get() === 'foot', 'na het eindsignaal direct de gewone indeling');
}

// 4. bereikbaarheid: elke actie heeft op elke invoersoort een knop
ok(SCREENS.voetbal && SCREENS.voetbal.ctx === 'voetbal', 'het register kent voetbal');
for (const d of DEVICES) for (const label of ['schiet', 'pass', 'lang', 'tackle', 'sprint', 'wissel']) {
  const x = hintsFor('voetbal', d).find((y) => y.label === label);
  ok(x && (d === 'kb' ? x.kind === 'key' : x.kind === d), `${d}: ${label} heeft een knop`, x && x.kind);
}
ok(touchLabelForToken('F', 'voetbal') === 'Pass' && touchLabelForToken('SPATIE', 'voetbal') === 'Schiet' && touchLabelForToken('CTRL', 'voetbal') === 'Tackle', 'aanraken noemt pass, schiet en tackle bij hun naam');

console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
