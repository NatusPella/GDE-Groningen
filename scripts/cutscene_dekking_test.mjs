// Dekkingsregels van de linter (#1659): node scripts/cutscene_dekking_test.mjs
import { checkDekking } from './lib/cutscene_dekking.mjs';
import { RULES } from './lib/cutscene_lint.mjs';
let fails = 0;
const ok = (c, n) => { if (!c) { fails++; console.log('FAIL ' + n); } };
const tijdVan = (u, x) => (typeof x === 'number' ? x : null);
const maak = (types) => ({ sampleScene: () => [], shotsVan: () => types.map((_, i) => ({ idx: i })), shotType: (s) => types[s.idx], tijdVan });
const lijn = (speaker, at) => ({ speaker, at, dur: 2, text: 'x' });
const eenvoudig = (shots, regels, actors = { a: {}, b: {} }) => ({ def: { shots, actors }, scene: {}, lines: regels });
const ids = (u, types) => checkDekking(u, maak(types)).map((d) => d.regel);

// een gevarieerde scène raakt niets
const goed = eenvoudig([{ t: 0, shot: 'cut', fov: 60 }, { t: 2.9, shot: 'cut', fov: 30 }, { t: 5, shot: 'reaction', fov: 28 }, { t: 6.4, shot: 'ots', fov: 38 }],
  [lijn('A', 0.2), lijn('B', 2.0), lijn('A', 4.0), lijn('B', 6.0), lijn('A', 8), lijn('B', 10)]);
ok(ids(goed, ['wide', 'close', 'close', 'ots']).length === 0, 'een gevarieerde scène heeft geen dekkingsvondsten: ' + ids(goed, ['wide', 'close', 'close', 'ots']));

// alles over de schouder, zonder totaalshot en reactie, elke snede op een regelbegin, steeds dezelfde lens
const slecht = eenvoudig(
  [0, 2, 4, 6, 8, 10].map((t) => ({ t, shot: 'ots', fov: 36 })),
  [0, 2, 4, 6, 8, 10].map((t, i) => lijn(i % 2 ? 'B' : 'A', t)));
const r = ids(slecht, ['ots', 'ots', 'ots', 'ots', 'ots', 'ots']);
for (const k of ['CS-C18', 'CS-C19', 'CS-C20', 'CS-C21', 'CS-C22']) ok(r.includes(k), 'vangt ' + k);

ok(!ids(goed, ['medium', 'close', 'close', 'ots']).includes('CS-C22') && ids(goed, ['medium', 'close', 'close', 'ots']).includes('CS-C21'), 'zonder wide alleen C21');
ok(ids({ def: { shots: [], actors: {} }, scene: {}, lines: [] }, []).length === 0, 'een lege scène blijft stil');
ok(ids({ def: null, scene: null }, []).length === 0, 'geen def, geen vondst');
for (const k of ['CS-C18', 'CS-C19', 'CS-C20', 'CS-C21', 'CS-C22']) ok(RULES[k] && RULES[k].ernst === 'nit', k + ' staat als nit in de regeltabel');
console.log(fails ? `${fails} gefaald` : 'cutscene_dekking_test OK');
process.exit(fails ? 1 : 0);
