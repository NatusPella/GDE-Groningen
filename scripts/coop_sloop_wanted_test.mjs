// Samen spelen (G29, #434, #1460): sloopt een gast een flitspaal of een verkeerslicht met het voertuig dat hij bestuurt
// (hit.gast, breakables.js), dan krijgt hij zelf de ster (world.coopWanted[plek], coopgezocht.js) en niet wie het spel opende.
// Tot 11-12 ging die ster naar world.wanted van de gastheer.
//   node scripts/coop_sloop_wanted_test.mjs
import './node3d.mjs';

const B = await import('../game/js/breakables.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

const agent = (x, y) => ({ isCop: true, state: 'ok', _sees: true, x, y });
function wereld(cops) {
  const meld = [];
  const w = {
    player: { x: 500, y: 500 }, time: 1, vehicles: [], particles: [], audioEvents: [], pedestrians: cops, messages: [],
    wanted: 0, coopWanted: {}, coopWantedMeld: (slot, na, voor) => meld.push({ slot, na, voor }),
    addMessage(m) { this.messages.push(m); },
  };
  B.resolvePropCollisions([], w); // zet de wereld van breakables.js
  return { w, meld };
}
const sloop = (kind, x, gast) => {
  const p = B.makeProp(kind, x, 0, { key: `${kind}@${x * 10},0` });
  B.addProp(p);
  B.breakProp(p, { vx: 1, vy: 0, speed: 9, lift: 0.5, nx: 1, ny: 0, byPlayer: true, heavy: 1200, gast });
};

// 1. een gast sloopt een flitspaal onder het oog van een agent bij de paal (de gastheer staat ver weg)
{
  const { w, meld } = wereld([agent(12, 0)]);
  sloop('flitspaal', 10, 2);
  ok(w.wanted === 0, 'de gastheer krijgt geen ster', `wanted=${w.wanted}`);
  ok(w.coopWanted[2] === 1, 'de gast krijgt zijn eigen ster', JSON.stringify(w.coopWanted));
  ok(meld.length === 1 && meld[0].slot === 2 && meld[0].na === 1, 'de melding gaat naar de gast');
  ok(!w.messages.some((m) => /politie zag je/i.test(m)), 'de gastheer ziet geen "De politie zag je"');
}
// 2. een gast sloopt een verkeerslicht zonder politie in de buurt: niemand een ster
{
  const { w } = wereld([agent(300, 300)]);
  sloop('trafficlight', 40, 3);
  ok(w.wanted === 0 && !(w.coopWanted[3] > 0), 'zonder getuige-agent geen ster', JSON.stringify(w.coopWanted));
  ok(!w.messages.some((m) => /Niemand heeft het gezien/.test(m)), 'de gastheer krijgt ook de flitspaalzin niet');
}
// 3. de gastheer zelf: zoals altijd zijn eigen world.wanted
{
  const { w } = wereld([agent(498, 500)]);
  sloop('flitspaal', 70, 0);
  ok(w.wanted === 1, 'de gastheer die zelf sloopt krijgt de ster', `wanted=${w.wanted}`);
  ok(w.messages.some((m) => /politie zag je dat flitspaal/.test(m)), 'met zijn eigen melding');
}

console.log(`coop_sloop_wanted_test: ${n - bad}/${n} goed`);
if (bad) process.exit(1);
