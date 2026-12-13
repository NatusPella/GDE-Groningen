// #1631 (G12, G2): de drukte hangt van het uur af en elke halte krijgt een oordeel over wat de chauffeur deed.
//   node scripts/bus_nette_chauffeur_test.mjs
import { readFileSync } from 'node:fs';
import { prepareLine } from '../game/js/busroutes.js';
import { drukteVoorUur, halteOordeel, stopExchange } from '../game/js/busservice.js';
import { makeRide, startRide, updateRide, rideStop, stopPos } from '../game/js/busride.js';
import { makeBediening } from '../game/js/busbestuur.js';
import { HALTE } from '../game/js/busstop.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

// G12: spits, dal, nacht, weekend
ok(drukteVoorUur(8) > drukteVoorUur(11) && drukteVoorUur(17) > drukteVoorUur(11), 'werkdag: spits drukker dan het middaguur');
ok(drukteVoorUur(2) < drukteVoorUur(11) && drukteVoorUur(23.5) < drukteVoorUur(11), 'nacht rustiger dan overdag');
ok(drukteVoorUur(8, true) < drukteVoorUur(8, false), 'in het weekend geen ochtendspits');
ok(drukteVoorUur(14, true) > drukteVoorUur(11, false), 'in het weekend een middagpiek');
ok(drukteVoorUur(NaN) === drukteVoorUur(12) && drukteVoorUur(32) === drukteVoorUur(8), 'rare uren: rond de klok, NaN is de middag');
const som = (d) => { let s = 0, r = 1; for (let i = 0; i < 200; i++) { r = (r * 16807) % 2147483647; const x = stopExchange(() => r / 2147483647, { index: 1, count: 4, onBoard: 5, demand: d }); s += x.board; } return s; };
ok(som(drukteVoorUur(8)) > som(drukteVoorUur(3)), 'de drukte werkt door in het aantal wachtenden');

// G2: het oordeel per halte
const goed = halteOordeel({ state: 'op tijd', voordeur: true, kneel: true });
const slecht = halteOordeel({ state: 'laat', hardeRem: 3 });
ok(goed.punten === 90 && goed.tekst.startsWith('Netjes') && goed.tekst.includes('voor de deur') && goed.tekst.includes('lage instap'), 'netjes: ' + goed.tekst);
ok(slecht.punten < 40 && slecht.tekst.includes('te laat') && slecht.tekst.includes('hobbelige'), 'rommelig: ' + slecht.tekst);
ok(halteOordeel({ state: 'vroeg' }).tekst.includes('te vroeg') && halteOordeel({ state: 'op tijd' }).tekst.startsWith('Goed'), 'vroeg en gewoon op tijd');
ok(halteOordeel({ state: 'laat', hardeRem: 9 }).punten >= 0, 'nooit onder nul');

// in de rit: de deuren bij de paal geven een oordeel bij het vertrek, ver ernaast niet
const line = prepareLine({ id: 'x', ref: '5', pts: [[0, 0], [1500, 0]], stops: [{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 1000, y: 0 }, { x: 1500, y: 0 }] });
function halte(extra) {
  const ride = makeRide(line, { rng: () => 0.5 });
  startRide(ride);
  const doors = makeBediening();
  const bus = { x: 0, y: 0, angle: 0, speed: 0, doors };
  const evs = [];
  for (let i = 0; i < 4000 && !ride.done && !ride.failed && ride.next < 3; i++) {
    const row = ride.phase === 'dwell' ? ride.table[ride.next - 1] : rideStop(ride);
    const p = stopPos(ride, row);
    if (ride.phase === 'drive') { bus.x = p.x + HALTE.VOORUIT + extra; bus.y = p.y; bus.speed = 0; ride.t = Math.max(ride.t, row.arrive); }
    else { bus.speed = 0; if (!ride.doorsOpened) doors.doorWant = true; else if (ride.boardLeft <= 0 && ride.dwellLeft <= 0) doors.doorWant = false; }
    doors.doorOpen = doors.doorWant ? 1 : 0;
    evs.push(...updateRide(ride, bus, 0.1));
  }
  return evs;
}
{
  const bij = halte(0).filter((e) => e.type === 'depart' && e.oordeel);
  ok(bij.length > 0 && bij[0].oordeel && bij[0].oordeel.tekst.includes('voor de deur'), 'bij de paal: "voor de deur" in het oordeel: ' + JSON.stringify(bij[0] && bij[0].oordeel));
  const ver = halte(8).filter((e) => e.type === 'depart' && e.oordeel);
  ok(ver.length > 0 && ver[0].oordeel && !ver[0].oordeel.tekst.includes('voor de deur'), 'ver van de paal: geen "voor de deur"');
  ok(bij[0].oordeel.punten > ver[0].oordeel.punten, 'de deur bij de paal scoort beter');
}
// bronscan: de bijbaan zet de drukte en het oordeel door
const l = readFileSync(new URL('../game/js/sidejob_lijn.js', import.meta.url), 'utf8');
ok(l.includes('demand: drukteNu(c.world)') && l.includes('e.oordeel') && l.includes('drukteVoorUur'), 'sidejob_lijn gebruikt drukte en oordeel');
console.log(`bus_nette_chauffeur_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
