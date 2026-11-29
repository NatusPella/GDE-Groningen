// Treinmissie (29-11, melding eigenaar: de voetbalproblemen speelden ook bij de treinmissie): een volledige missie met
// aanloop, dialoog, instappen, rijden, halteren, deuren, film, uitstappen en een scène erna, met flikkerende overlays,
// een trillende muis en een stick met drift. De situatie en de glyph-bron mogen niet wisselen zonder aanleiding.
//   node scripts/treinmissie_controls_test.mjs
import { createSituationFilter, createDeviceGate, padSignal, ctxAlive } from '../game/js/controlsituation.js';

let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const frame = 16;

function missie({ filtered }) {
  const w = { trainDriving: null };
  const f = createSituationFilter();
  const g = createDeviceGate();
  let t = 0, last = null, prevAxes = null, device = 'pad', glyphWissels = 0;
  const log = [];
  // fase: wat de rauwe situatiekeuze nu zegt; flik: een overlay die een of twee frames opflikkert
  const run = (ms, raw, flik = null) => {
    for (let e = 0; e < ms; e += frame) {
      t += frame;
      let r = raw;
      if (flik && (t / frame) % flik.elke === 0) r = flik.ctx;                     // een flikker van een frame
      const s = filtered ? f.update(r, t, (c) => ctxAlive(w, c)) : r;
      if (s !== last) { log.push(s); last = s; }
      // pad met drift (0,6 vast) en rustige looppas; de muis trilt elke 160 ms
      const axes = [0.6, 0, 0.3, 0.1];
      const sig = padSignal([{ pressed: false, value: 0 }], axes, prevAxes); prevAxes = axes;
      if (filtered && sig.busy) g.pad(t);
      if (t % 160 === 0 && (!filtered || g.allowKeyboard(t, { soft: true })) && device !== 'kb') { device = 'kb'; glyphWissels++; }
      if (t % 3000 === 0 && device !== 'pad') { device = 'pad'; glyphWissels++; }   // een knopdruk
    }
  };
  const stoor = { elke: 37, ctx: 'menu' }, film = { elke: 53, ctx: 'film' }, mini = { elke: 41, ctx: 'minigame' };
  run(1500, 'foot', stoor);                                  // aanloop naar het station
  run(2000, 'foot', mini);                                   // een bijbaanpaneel flikkert
  run(1500, 'cutscene');                                     // dialoog/film voor het instappen
  run(500, 'foot');
  w.trainDriving = { v: 0 };
  run(3000, 'train', stoor);                                 // instappen en rijden
  run(2000, 'train', film);                                  // een skip-film flikkert
  run(1500, 'train', mini);                                  // halte, deuren open
  run(3000, 'train', stoor);                                 // weer rijden
  w.trainDriving = null;
  run(1500, 'foot', stoor);                                  // uitgestapt
  run(1500, 'cutscene');                                     // de scène erna
  run(1500, 'foot', film);
  return { log, glyphWissels };
}

const zonder = missie({ filtered: false });
ok(zonder.log.length > 20 && zonder.glyphWissels > 5, 'zonder ontdendering wisselt alles steeds (de gemelde bug)', [zonder.log.length, zonder.glyphWissels]);
const met = missie({ filtered: true });
ok(met.glyphWissels === 0, 'met ontdendering blijft het pad staan', met.glyphWissels);
// toegestaan: foot, cutscene (echt, 1,5 s), foot, train, foot, cutscene, foot
ok(met.log.join() === 'foot,cutscene,foot,train,foot,cutscene,foot', 'de situatie wisselt alleen op de echte momenten', met.log.join());

console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
