// Taxi (kwaliteitsronde 0.70, #1460): de klok per klant, foutloos, de bestemming op een nog niet geladen tegel (#1299) en de eigen taxi.
//   node scripts/taxirit_regels_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
await import('./node3d.mjs'); // de baan importeert THREE
const { ritTijd, ritFoutloos, opnieuwKiezen, eigenTaxiHook, KLOK_SNELHEID, HERKIES_S } = await import('../game/js/taxistatus.js');
const { default: taxi, herkiesEind, kerbFor } = await import('../game/js/sidejob_taxi.js');

// de klok: een voorzichtige klant (limiet 14 m/s) vraagt een gemiddelde onder die limiet; netjes en op tijd kan samen
const gewoon = ritTijd({}, 2000, 0, 1), voorzichtig = ritTijd({ careful: true }, 2000, 0, 1), haast = ritTijd({ rush: true }, 2000, 0, 1);
assert.ok(voorzichtig > gewoon && gewoon > haast, 'voorzichtig krijgt meer tijd dan gewoon, haast het minst');
assert.ok(KLOK_SNELHEID.voorzichtig < 14 * 0.6, 'de klok van een voorzichtige klant blijft ruim onder zijn limiet');
for (let streak = 0; streak <= 12; streak++) {
  const t = ritTijd({ careful: true }, 2000, streak, 5);
  assert.ok(2000 / t < 14 * 0.75, `ook in een lange reeks (${streak}) hoef je niet harder dan 3/4 van de limiet gemiddeld`);
}
assert.equal(ritTijd({}, 0, 0, 1), 35, 'nooit onder 35 s'); assert.equal(ritTijd(null, NaN), 35, 'geen fare of afstand: de vloer');
assert.equal(Math.round(ritTijd({}, 1000, 0, 1) * 100) / 100, Math.round((1000 * 1.45 / 11 + 28) * 100) / 100, 'een gewone klant houdt de oude klok');
assert.ok(ritTijd({}, 2000, 8, 1) < gewoon && ritTijd({}, 2000, 20, 1) === ritTijd({}, 2000, 8, 1), 'de reeks maakt krapper, tot 8');

// foutloos: niet kotsen en een tevreden klant
assert.equal(ritFoutloos({ comfort: 100, vomited: false }), true);
assert.equal(ritFoutloos({ comfort: 100, vomited: true }), false, 'kotsen is niet foutloos');
assert.equal(ritFoutloos({ comfort: 0, vomited: false }), false, 'comfort 0 is niet foutloos');
assert.equal(ritFoutloos({ comfort: 79, vomited: false }), false);

// #1299: zonder weg is de stoeprand de plek zelf met fallback; zodra de weg er is kiest de rit opnieuw
const plek = { name: 'de Vismarkt', x: 16.36, y: 255.74 };
assert.equal(kerbFor({ nearestRoadPoint: () => null }, plek).fallback, true);
assert.equal(opnieuwKiezen({ fallback: true }, 5, undefined), true); assert.equal(opnieuwKiezen({ fallback: true }, 5, 5 - HERKIES_S / 2), false);
assert.equal(opnieuwKiezen({}, 5, undefined), false, 'een echte stoeprand wordt niet opnieuw gekozen');
let wegen = false;
const weg = { pts: [[-500, 0], [500, 0]], width: 7 };
const map = {
  nearestRoadPoint: (x, y) => (wegen ? { x, y: 0, road: weg } : null),
  roadAt: () => null, buildingAt: () => null, escapeBuilding: (x, y) => [x, y],
};
const c = { world: { map, time: 0 }, data: {}, msg: () => {} };
taxi.round(c);
const d = c.data, oudeDist = d.dist;
assert.ok(d.to.fallback && d.from.fallback, 'zonder wegen: beide eindes zijn terugval');
herkiesEind(c);
assert.ok(d.to.fallback, 'nog geen weg: blijft terugval');
wegen = true; c.world.time = 0.4;
herkiesEind(c);
assert.ok(d.to.fallback, 'binnen HERKIES_S niet opnieuw gevraagd');
c.world.time = 2;
herkiesEind(c);
{
  assert.equal(d.to.road.y, 0, 'de bestemming ligt nu op de weg');
  assert.ok(!d.from.fallback, 'ook het ophaalpunt is herkozen');
  assert.equal(d.dist, oudeDist, 'de ritafstand (en dus klok en loon) blijft');
}

// de eigen taxi: de haak antwoordt standaard null; de garage vult hem
assert.equal(eigenTaxiHook.haal({ vehicles: [] }, 0, 0, 0), null);
const baan = readFileSync(new URL('../game/js/sidejob_taxi.js', import.meta.url), 'utf8');
const ov = readFileSync(new URL('../game/js/ownedvehicles.js', import.meta.url), 'utf8');
assert.match(ov, /eigenTaxiHook\.haal = \(world, x, y, angle\) => eigenTaxiBij/, 'de garage vult de taxihaak');
assert.match(baan, /if \(!c\.owner\) \{ try \{ eigen = eigenTaxiHook\.haal\(/, 'alleen de eigen dienst leent de eigen taxi');
assert.match(baan, /c\.ownVehicle = !!eigen;/, 'een eigen taxi wordt na de dienst niet weggehaald');
assert.match(baan, /flawless: ritFoutloos\(d\)/, 'complete geeft foutloos mee');
assert.match(baan, /c\.timeLeft = ritTijd\(d\.fare, d\.dist, c\.streak, c\.level\)/, 'de baan gebruikt de klok uit taxistatus.js');
assert.match(baan, /sfxEvent\(world, 'npc_gasp'/, 'een klap heeft geluid'); assert.match(baan, /sfxEvent\(world, 'npc_cough'/, 'kotsen heeft geluid');
console.log('taxirit_regels_test ok');
