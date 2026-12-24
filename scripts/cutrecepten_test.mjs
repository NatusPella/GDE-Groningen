// Camerarecepten (#1659): game/js/cutrecepten.js en de scènes die ze gebruiken.  node scripts/cutrecepten_test.mjs
import assert from 'node:assert/strict';
const { pasRecepten, samenShot, RECEPT_SOORTEN, RECEPT_MIN } = await import('../game/js/cutrecepten.js');
const { loadUnits } = await import('./lib/cutscene_data.mjs');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const lines = [{ speaker: 'A', at: 0, dur: 4, text: 'een' }, { speaker: 'B', at: 5, dur: 6, text: 'twee' }];
const actors = { a: { at: [0, 0.6] }, b: { at: [0, -0.6] } };
const tspec = (i, dt = 0) => (dt ? `L${i}+${dt}` : `L${i}`);
const tijd = (t) => { if (typeof t === 'number') return t; const m = /^L(\d+)([+-][\d.]+)?$/.exec(t); return lines[+m[1]].at + (+m[2] || 0); };
const ctx = { lines, tspec, tijd, actors, resolveOn: (on) => lines.findIndex((l) => l.text === on), speakerActor: (s) => s.toLowerCase() };
const shots = [{ t: 0, shot: 'dolly' }, { t: 'L1', shot: 'ots' }], cues = [];
const niet = pasRecepten([{ soort: 'samen', on: 'twee', met: 'a' }, { soort: 'stap', on: 'een', wie: 'a', naar: [0, 0] }, { soort: 'samen', on: 'nee', met: 'a' }, { soort: 'samen', on: 'een', met: 'a' }], shots, cues, ctx);
ok(niet.length === 2, 'onbekende regel en spreker als luisteraar worden gemeld: ' + niet);
ok(shots.length === 3 && shots[2].shot === 'cut' && tijd(shots[2].t) - tijd(shots[1].t) >= RECEPT_MIN, 'snede midden in de beurt');
ok(cues.length === 1 && cues[0].walk, 'blocking is een loopcue');
const s = samenShot(actors, 'a', 'b'), s2 = samenShot(actors, 'b', 'a');
ok(Math.abs(s.at[0] - s2.at[0]) < 1e-9, 'beide kanten van het gesprek staan aan dezelfde kant van de as');
ok(RECEPT_SOORTEN.length === 3, 'drie soorten');

const { units } = await loadUnits();
const SCENES = { 'M05.outro': [2, false], 'M07.intro': [1, true], 'M12.outro': [1, false], 'M16.intro': [1, true] };
for (const [id, [samen, totaal]] of Object.entries(SCENES)) {
  const u = units.find((q) => q.id === id);
  const sh = u.def.shots;
  ok(sh.filter((q) => q.shot === 'cut' && String(q.look).startsWith('mid:')).length >= samen, `${id}: tweeshot`);
  if (totaal) ok(sh.some((q) => q.shot === 'dolly' && q.from && q.fov > 50 && sh.indexOf(q) > 0), `${id}: totaalshot`);
}
console.log(`cutrecepten_test: ${n} ok`);
