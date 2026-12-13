// De cijfers van de speler in de aftiteling (creditsstats.js): alleen lokaal, alleen echte tellers, geen opgevulde nullen.
// node scripts/creditsstats_test.mjs
import fs from 'node:fs';
import { creditsStatRows, gatherCreditsStats, konMinderCount, roundsOf, formatPlayTime, HARVEST_JOBS, SAIL_JOBS } from '../game/js/creditsstats.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// --- tijd en rondes
ok(formatPlayTime(59) === '0 min' && formatPlayTime(3600) === '1 uur' && formatPlayTime(5400) === '1 u 30 min' && formatPlayTime(NaN) === '0 min', 'speeltijd netjes');
const jobs = [{ id: 'bietenoogst', rounds: 4 }, { id: 'boerderij', rounds: 2 }, { id: 'rondvaart', rounds: 3 }, { id: 'binnenvaart', rounds: 1 }, { id: 'taxi', rounds: 9 }];
ok(roundsOf(jobs, HARVEST_JOBS) === 6 && roundsOf(jobs, SAIL_JOBS) === 4, 'oogst en vaarbeurten tellen alleen hun eigen bijbanen');
ok(roundsOf(null, SAIL_JOBS) === 0 && roundsOf([{ id: 'rondvaart', rounds: 'x' }], SAIL_JOBS) === 0, 'kapotte invoer telt als nul');

// --- Kon minder: wat Tammo zei in de stappen die de speler deed
const scenes = [
  { id: 'a', step: 'M01', kind: 'key', lines: [{ speaker: 'Tammo', text: 'Kon minder.' }, { speaker: 'Tessa', text: 'Kon veel minder.' }] },
  { id: 'b', step: 'M26', kind: 'key', lines: [{ speaker: 'Tammo', text: 'Kon minder, hè?' }, { speaker: 'Tammo', text: 'Moi.' }] },
  { id: 'c', step: 'M26', kind: 'replay', lines: [{ speaker: 'Tammo', text: 'Kon minder.' }] },
  { id: 'd', step: 'M30', kind: 'key', lines: [{ speaker: 'Tammo', text: 'Kon minder.' }] },
  { id: 'e', kind: 'key', lines: [{ speaker: 'Tammo', text: 'Kon minder.' }] },
];
ok(konMinderCount(scenes, (id) => id === 'M01' || id === 'M26') === 2, 'alleen Tammo, alleen gespeelde stappen, geen herhaling en geen scène zonder stap');
ok(konMinderCount(scenes, () => true) === 3 && konMinderCount(null, () => true) === 0, 'alles gespeeld telt drie; geen scènes telt nul');
const echt = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8')).scenes;
ok(konMinderCount(echt, () => true) >= 2, 'in het echte script zegt Tammo het minstens twee keer (p29 dunde de stoplappen uit)', String(konMinderCount(echt, () => true)));

// --- de regels
const volledig = creditsStatRows({ playSeconds: 5400, drivenM: 123456, harvest: 6, sail: 1, matches: 3, trainTrips: 12, sold: 420, konMinder: 7 });
ok(volledig.length === 8 && volledig.every((r) => r.length === 2 && r[0] && r[1]), 'alle acht regels, elk met titel en kicker', String(volledig.length));
ok(volledig[0][0] === '1 u 30 min' && volledig[1][0].startsWith('123') && volledig[1][0].endsWith(' km'), 'speeltijd en kilometers');
ok(volledig[2][0] === '6 oogstrondes' && volledig[3][0] === '1 vaarbeurt' && volledig[7][0] === '7 keer "Kon minder."', 'meervoud en enkelvoud kloppen');
ok(creditsStatRows({}).length === 0 && creditsStatRows(null).length === 0, 'zonder tellers geen regels');
const half = creditsStatRows({ playSeconds: 30, drivenM: 0, sold: 3, konMinder: NaN, matches: -2 });
ok(half.length === 1 && /3 porties/.test(half[0][0]), 'een regel zonder echte teller valt weg (minder dan een minuut, nul, NaN, negatief)', JSON.stringify(half));

const kort = creditsStatRows({ drivenM: 300 }), net = creditsStatRows({ drivenM: 500 });
ok(kort.length === 0 && net.length === 1 && /1 km/.test(net[0][0]), 'minder dan een halve kilometer rijden geeft geen "0 km gereden"', JSON.stringify([kort, net]));

// --- bronnen verzamelen
const g = gatherCreditsStats({
  playSeconds: 7200, getStat: (k) => ({ driven: 5000, footballMatches: 2, trainTrips: 1 }[k] || 0), jobs,
  snack: { stats: { sold: 11 } }, scenes, stepDone: (id) => id === 'M01',
});
ok(g.playSeconds === 7200 && g.drivenM === 5000 && g.harvest === 6 && g.sail === 4 && g.matches === 2 && g.trainTrips === 1 && g.sold === 11 && g.konMinder === 1, 'de bronnen komen in het statistiekobject', JSON.stringify(g));
const kapot = gatherCreditsStats({ getStat: () => { throw new Error('stuk'); }, jobs: 'geen lijst', snack: null, scenes: 5, stepDone: null });
ok(Object.values(kapot).every((v) => v === 0), 'kapotte bronnen geven nullen, geen fout', JSON.stringify(kapot));
ok(gatherCreditsStats().playSeconds === 0, 'zonder argumenten geen fout');

// --- privacy: de module raakt geen netwerk of opslag
const bron = fs.readFileSync(new URL('../game/js/creditsstats.js', import.meta.url), 'utf8');
ok(!/\b(fetch|XMLHttpRequest|WebSocket|localStorage|sendBeacon|navigator)\b/.test(bron.replace(/\/\/.*$/gm, '')), 'creditsstats.js verstuurt en bewaart niets');

console.log(fails ? `${fails} of ${n} failed` : `creditsstats_test: ${n} checks ok`);
process.exit(fails ? 1 : 0);
