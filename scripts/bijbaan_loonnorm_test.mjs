// Kwaliteitsronde 0.70 (#1481, S4 punt 7): het loon per uur van taxi, nachttaxi, studentenfeest en vismarktkoerier naast de
// norm van S1 (scripts/lib/economiesim.mjs NORM: een bijbaan minstens €800 per uur, actief spel €1.500-2.500, plafond €3.000).
// Rondeduur bij goed spel: de weg (afstand x omweg 1,3 / snelheid) plus wat de baan zelf kost, plus 1,6 s tot de volgende ronde.
//   node scripts/bijbaan_loonnorm_test.mjs [--tabel]
import assert from 'node:assert/strict';
import { NORM, bijbaanLoon } from './lib/economiesim.mjs';
import { PARTY, FISH, FEEST_AFSTAND, newRound } from '../game/js/sidejobpack_rules.js';
import { LOON_SCHATTING, TAXI_INSTAP, TAXI_PER_M } from '../game/js/bijbaanregels.js';

const OMWEG = 1.3, LOPEN = 6.4, FIETS = 6.5, AUTO = 12, VOLGENDE = 1.6;
const perUur = (loon, ronde) => (loon * 3600) / ronde;
const rij = {};

// studentenfeest: alle gasten snel en goed (~2 s per drankje), daarna lopen naar het volgende feest
for (const lvl of [1, 5]) {
  let z = 7; const rng = () => ((z = (z * 16807) % 2147483647) / 2147483647); // een vaste reeks (een vaste waarde loopt vast in de gastenkeuze)
  const n = newRound('studentenfeest', lvl, rng).s.orders.length;
  const loon = bijbaanLoon(Math.round(PARTY.base + n * PARTY.perGood), Math.round(n * PARTY.tipFast + PARTY.tipClean));
  const lopen = (((FEEST_AFSTAND[0] + FEEST_AFSTAND[1]) / 2) * OMWEG) / LOPEN;
  rij['studentenfeest niveau ' + lvl] = perUur(loon, lopen + n * 2 + VOLGENDE);
}
// vismarktkoerier: stops van gemiddeld 370 m op de fiets, de koeling vol
for (const lvl of [1, 5]) {
  const stops = newRound('vismarktkoerier', lvl).s.stops;
  rij['vismarktkoerier niveau ' + lvl] = perUur(bijbaanLoon(FISH.base + stops * FISH.perStop, FISH.tipMax), (stops * 370 * OMWEG) / FIETS + VOLGENDE);
}
// nachttaxi: de klant ophalen (150-400 m) en de rit (900 m op niveau 1 tot ~2,1 km), 3 s instappen
for (const [lvl, rit] of [[1, 900], [5, 2100]]) {
  const fare = TAXI_INSTAP + rit * TAXI_PER_M;
  rij['nachttaxi niveau ' + lvl] = perUur(bijbaanLoon(Math.round(fare), LOON_SCHATTING.taxinacht.tip), ((275 + rit) * OMWEG) / AUTO + 3 + VOLGENDE);
}
// taxi (sidejob_taxi.js): basis 12 + afstand/35, fooi 8-16 bij een tevreden klant; ophalen ~1,2 km, rit ~2 km
{
  const rit = 2000, ophalen = 1200;
  rij['taxi (stad)'] = perUur(bijbaanLoon(Math.round(12 + rit / 35), 12), ((ophalen + rit) * OMWEG) / AUTO + 8 + VOLGENDE);
}

if (process.argv.includes('--tabel')) for (const [k, v] of Object.entries(rij)) console.log(k.padEnd(28), Math.round(v));
let n = 0;
for (const [k, v] of Object.entries(rij)) {
  n++;
  assert.ok(v >= NORM.bijbaanMin, `${k}: €${Math.round(v)} per uur, onder de bijbaannorm €${NORM.bijbaanMin}`);
  assert.ok(v <= NORM.plafond, `${k}: €${Math.round(v)} per uur, boven het plafond €${NORM.plafond}`);
}
// het studentenfeest is geen geldmachine meer (#1468: eerst ~€50.000 per uur)
assert.ok(rij['studentenfeest niveau 1'] <= NORM.actief[1] && rij['studentenfeest niveau 5'] <= NORM.actief[1] * 1.1, 'studentenfeest rond de actieve norm');
console.log(`bijbaan_loonnorm_test: ${n + 1} controles ok`);
