// Elke ster raakt je naam, ook voor een gast, en straatvriendelijkheid telt (golf4-g2, audit3 pakket A).
import './node3d.mjs';
import fs from 'node:fs';
import { setReputationStorage, recordStarSafe, recordHelp, reputationScore } from '../game/js/reputationlive.js';
import { makeStarWatch, starsRisen } from '../game/js/gastnaam.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const mem = new Map(); setReputationStorage({ getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) });

const s0 = reputationScore();
recordStarSafe(null);
ok(reputationScore() < s0, 'een ster kost naam', `${s0} -> ${reputationScore()}`);
const s1 = reputationScore();
recordHelp(null, 2);
ok(reputationScore() > s1, 'hulp aan de straat geeft naam');

// de gast: elke stijging van zijn niveau is een nieuwe ster
const w = makeStarWatch();
ok(starsRisen(w, 2) === 0, 'de eerste stand is alleen het beginpunt (met sterren een sessie in is geen nieuwe ster)');
ok(starsRisen(w, 2) === 0, 'gelijk blijft gelijk');
ok(starsRisen(w, 3) === 1, 'een ster erbij telt');
ok(starsRisen(w, 5) === 1, 'een sprong van twee is één gebeurtenis');
ok(starsRisen(w, 0) === 0, 'kwijt zijn kost niets');
ok(starsRisen(w, 1) === 1, 'daarna een nieuwe ster telt weer');
ok(starsRisen(w, NaN) === 0 && starsRisen(w, 4) === 1, 'onzin leest als nul');

// de plekken die zelf een ster zetten roepen recordStarSafe aan (bronscan)
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
for (const [f, min] of [['pedestrians.js', 4], ['combat.js', 1], ['breakables.js', 1], ['vehiclewreck.js', 1], ['inbraak.js', 1], ['coopgastlokaal.js', 1]]) {
  const c = (src(f).match(/recordStarSafe\(/g) || []).length;
  ok(c >= min, `${f} roept recordStarSafe aan (${c} van minstens ${min})`);
}
ok(/recordStar\(world\)/.test(src('crime.js')), 'crime.js bleef zijn eigen ster melden');
ok(src('streetlife.js').includes('recordHelp(null, size, world)') && src('streetlife.js').includes('helpName(world, 2)') && src('streetlife.js').includes('helpName(world, 1)'), 'streetlife: muntje en granaat helpen de naam');
console.log(`sterrenplekken_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
