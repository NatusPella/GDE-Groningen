// #1628 (B11, B17): schadevrije kilometers geven een kleine uitkering, een rokende auto krijgt een preek van een agent (geen boete).
//   node scripts/schadevrij_test.mjs
import { readFileSync } from 'node:fs';
import { stapSchadevrij, resetSchadevrij, preekStap, SCHADEVRIJ_KM, SCHADEVRIJ_EURO, PREEK_PAUZE_S, ROOK_GEZONDHEID } from '../game/js/schadevrij.js';
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

// 20 m/s: vijf kilometer is 250 s
const rij = (st, s, o) => { let euro = 0; for (let t = 0; t < s; t += 0.5) euro += stapSchadevrij(st, 0.5, o); return euro; };
let st = {};
ok(rij(st, 240, { speed: 20, health: 100 }) === 0, 'na 4,8 km nog niets');
ok(rij(st, 20, { speed: 20, health: 100 }) === SCHADEVRIJ_EURO, 'na vijf km een uitkering');
ok(rij(st, 200, { speed: 20, health: 100 }) === 0 && rij(st, 60, { speed: 20, health: 100 }) === SCHADEVRIJ_EURO, 'en daarna elke vijf km opnieuw');
st = {};
rij(st, 200, { speed: 20, health: 100 });
stapSchadevrij(st, 0.5, { speed: 20, health: 80 });
ok(rij(st, 200, { speed: 20, health: 80 }) === 0, 'schade zet de teller op nul (200 s na de schade nog niets)');
ok(rij(st, 60, { speed: 20, health: 80 }) === SCHADEVRIJ_EURO, 'na weer vijf schadevrije km krijg je weer iets');
st = {}; stapSchadevrij(st, 0.5, { health: 100 });
ok(stapSchadevrij(st, 0.5, { speed: 20, health: 99.8 }) === 0 && st.m > 0, 'afrondingsruis is geen schade');
st = {}; rij(st, 100, { speed: 20, health: 100 });
ok(stapSchadevrij(st, 30, { speed: 20, health: 100 }) === 0 && st.m < SCHADEVRIJ_KM * 1000, 'een grote tijdstap (laden) telt niet als afstand');
ok(stapSchadevrij(st, NaN, { speed: 20 }) === 0 && stapSchadevrij(null, 1, {}) === 0 && stapSchadevrij(st, 1, { speed: NaN }) === 0, 'rare invoer geeft nul');
resetSchadevrij(st); ok(st.m === 0, 'resetten zet de teller op nul');
ok(rij({}, 600, { speed: 0, health: 100 }) === 0, 'stilstaan is niet rijden');
ok(rij({}, 300, { speed: -20, health: 100 }) === SCHADEVRIJ_EURO, 'achteruit rijden telt ook als afstand');

// de preek
const p = {};
ok(preekStap(p, 0, { health: 100, agentKijkt: true }) === null, 'een heel voertuig krijgt geen preek');
ok(preekStap(p, 0, { health: ROOK_GEZONDHEID, agentKijkt: false }) === null, 'zonder agent geen preek');
const eerste = preekStap(p, 10, { health: 30, agentKijkt: true });
ok(typeof eerste === 'string' && eerste.includes('Agent'), 'een rokende auto langs een agent: een preek: ' + eerste);
ok(preekStap(p, 11, { health: 30, agentKijkt: true }) === null, 'niet elke seconde');
const tweede = preekStap(p, 10 + PREEK_PAUZE_S + 1, { health: 30, agentKijkt: true });
ok(tweede && tweede !== eerste, 'na de pauze een andere zin');
ok(preekStap({}, 0, { health: 0, agentKijkt: true }) === null && preekStap({}, 0, { health: 20, agentKijkt: true, kapot: true }) === null, 'een wrak krijgt geen preek');

// bronscan: offences.js roept het aan, de preek is geen boete
const o = readFileSync(new URL('../game/js/offences.js', import.meta.url), 'utf8');
ok(/schadevrijTik\(dt, world, v\)/.test(o) && /preekStap\(/.test(o) && /stapSchadevrij\(/.test(o), 'offences.js gebruikt beide');
ok(!/OFFENCE_FINE\s*=\s*\{[^}]*rookpreek/.test(o), 'de preek staat niet in de boetelijst');
console.log(`schadevrij_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
