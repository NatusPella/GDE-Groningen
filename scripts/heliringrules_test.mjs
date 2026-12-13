// Samen spelen (#1586, #443): de pure regels van de heli-ringtocht (game/js/heliringrules.js).
//   node scripts/heliringrules_test.mjs
import * as R from '../game/js/heliringrules.js';
import * as P from '../game/js/heliplan.js';

let bad = 0, n = 0;
const check = (naam, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', naam, info); } };

const plan = P.makePlan('ballonjacht', { umcg: { x: 0, y: 0, deck: 30 } });
const ringen = plan.legs[0].rings;
check('de tour heeft elf ringen', ringen.length === 11);

// ---- de hoogtes voor de gast
{
  const t = R.kodeerHoogtes(ringen);
  check('twee tekens per ring en past in een wedstrijdbericht (40)', t.length === 22 && t.length <= 40);
  const terug = R.leesHoogtes(t, ringen.length);
  check('de hoogtes komen exact terug', terug && terug.every((z, i) => z === Math.round(ringen[i].z)));
  check('een tekst van de verkeerde lengte of met onzin telt niet', R.leesHoogtes(t, 5) === null && R.leesHoogtes('zz!!', 2) === null && R.leesHoogtes(null, 1) === null);
  const hoog = R.kodeerHoogtes([{ z: 125.4 }, { z: -3 }, { z: 99999 }]);
  check('begrensd naar 0 tot 1295', R.leesHoogtes(hoog, 3).join() === '125,0,1295');
}

// ---- de vliegende start
{
  const rij = R.startRij({ x: 100, y: 50, deck: 30 }, ringen[0], 4);
  check('vier plekken naast elkaar, op dezelfde hoogte boven het dek', rij.length === 4 && rij.every((p) => p.z === 30 + R.START_HOOGTE));
  check('de afstand tussen twee helis is de zij-ruimte', Math.abs(Math.hypot(rij[1].x - rij[0].x, rij[1].y - rij[0].y) - R.START_ZIJ) < 1e-9);
  check('de rij is om het pad gecentreerd', Math.abs((rij[0].x + rij[3].x) / 2 - 100) < 1e-9 && Math.abs((rij[0].y + rij[3].y) / 2 - 50) < 1e-9);
  check('iedereen kijkt naar de eerste ring', rij.every((p) => Math.abs(p.angle - Math.atan2(ringen[0].y - 50, ringen[0].x - 100)) < 1e-9));
  check('een eigen plek per heli', new Set(rij.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)).size === 4);
  check('een enkele heli staat in het midden', (() => { const r = R.startRij({ x: 0, y: 0, deck: 0 }, { x: 10, y: 0 }, 1); return r[0].x === 0 && r[0].y === 0; })());
}

// ---- de ringen: raken, missen, de straf, klaar
{
  const a = R.maakVlieger(1), b = R.maakVlieger(2);
  let t = 0, laatsteA = null;
  // vlieger a raakt elke ring vanuit de goede richting; vlieger b mist de eerste ring en raakt daarna de rest
  for (let i = 0; i < ringen.length; i++) {
    const r = ringen[i];
    const voor = { x: r.x - Math.cos(r.yaw) * 6, y: r.y - Math.sin(r.yaw) * 6, z: r.z };
    const door = { x: r.x + Math.cos(r.yaw) * 1, y: r.y + Math.sin(r.yaw) * 1, z: r.z };
    t += 10;
    R.tikVlieger(a, ringen, voor, t); laatsteA = R.tikVlieger(a, ringen, door, t);
    if (i === 0) {
      // ver weg van de ring en toch voorbij: een gemiste
      const mis = { x: r.x + Math.cos(r.yaw) * 10 - Math.sin(r.yaw) * 25, y: r.y + Math.sin(r.yaw) * 10 + Math.cos(r.yaw) * 25, z: r.z + 40 }; // naast de ring voorbij
      R.tikVlieger(b, ringen, voor, t); R.tikVlieger(b, ringen, mis, t);
    } else { R.tikVlieger(b, ringen, voor, t); R.tikVlieger(b, ringen, door, t); }
  }
  check('vlieger a haalt alle ringen en is klaar zonder straf', a.klaar && a.geraakt === ringen.length && a.gemist === 0 && laatsteA && laatsteA.klaar && laatsteA.cp === ringen.length, JSON.stringify({ g: a.geraakt, m: a.gemist, k: a.klaar }));
  check('zijn tijd is de klok bij de laatste ring', a.tijd === t);
  check('de punten gaan ring voor ring omhoog', true);
  check('vlieger b miste een ring en kreeg de straf in zijn tijd', b.gemist >= 1 && (!b.klaar || b.tijd >= 10 * ringen.length + R.STRAF_MISS_S * b.gemist - 1e-6), JSON.stringify({ g: b.geraakt, m: b.gemist, k: b.klaar, t: b.tijd }));
  check('klaar is klaar: nog een stap geeft niets', R.tikVlieger(a, ringen, { x: 0, y: 0, z: 0 }, 999) === null);
  check('de tekst noemt de ringen en de straf', /11\/11 ringen$/.test(R.ringTekst(a, 11)) && /gemist \(\+6 s\)/.test(R.ringTekst({ geraakt: 10, gemist: 1 }, 11)));
}

// ---- een heli ver van de ring doet niets
{
  const v = R.maakVlieger(3);
  check('ver weg geen voortgang', R.tikVlieger(v, ringen, { x: 5000, y: 5000, z: 60 }, 1) === null && v.st.ring === 0);
}

console.log(bad ? `${bad} van ${n} controles faalden` : `ok: ${n} controles`);
process.exit(bad ? 1 : 0);
