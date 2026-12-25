// Muisknoppen in de herbindlijst en Alleen toetsenbord (#1656): node scripts/muisbinds_test.mjs
import assert from 'node:assert/strict';
import { MUIS_ACTIES, muisBron, actieVoorKnop, actieVoorToets, bindMuis, normalizeMuisBinds, alleenToetsenbord, muisTabel, bronNaam, toetsBezet } from '../game/js/muisbinds.js';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };
ok(MUIS_ACTIES.length === 3, 'drie muishandelingen');
ok(muisBron({}, 'schieten') === 'knop0' && muisBron({}, 'richten') === 'knop2' && muisBron({}, 'midden') === 'knop1', 'standaard: links, midden, rechts');
ok(actieVoorKnop({}, 0) === 'schieten' && actieVoorKnop({}, 3) === null, 'knop 3 doet standaard niets');
// een zijknop
let r = bindMuis({}, {}, 'schieten', 'knop3');
ok(r.binds.schieten === 'knop3' && !r.fout && actieVoorKnop(r.binds, 3) === 'schieten' && actieVoorKnop(r.binds, 0) === null, 'schieten op de zijknop; links doet niets meer');
// ruilen
r = bindMuis({}, {}, 'schieten', 'knop2');
ok(r.swapped === 'richten' && muisBron(r.binds, 'richten') === 'knop0' && muisBron(r.binds, 'schieten') === 'knop2', 'een bezette knop ruilt');
// toets
r = bindMuis({}, {}, 'richten', 'toets:b');
ok(actieVoorToets(r.binds, 'b') === 'richten' && actieVoorKnop(r.binds, 2) === null, 'richten op de B-toets');
ok(bindMuis({}, {}, 'richten', 'toets:w').fout === 'bezet' && bindMuis({}, {}, 'richten', 'toets:w').bezetDoor === 'w', 'W heeft al een toetsactie');
ok(bindMuis({}, {}, 'richten', 'toets:escape').fout === 'vast' && bindMuis({}, {}, 'richten', 'toets:enter').fout === 'vast', 'Esc en Enter liggen vast');
ok(bindMuis({}, {}, 'onzin', 'knop3').fout === 'vast' && bindMuis({}, {}, 'richten', 'knop9').fout === 'vast', 'onbekende actie of bron');
// een toets die later een toetsactie krijgt, valt uit de muistabel
ok(normalizeMuisBinds({ richten: 'toets:b' }, { h: 'b' }).richten === undefined || toetsBezet({ h: 'b' }, 'b'), 'wie later een toets herbindt verliest de muisbinding');
ok(Object.keys(normalizeMuisBinds({ richten: 'toets:b' }, { x: 'b' })).length === 0, 'een botsing met een toetsactie valt weg');
ok(Object.keys(normalizeMuisBinds({ schieten: 'knop0', kaput: 'knop3', richten: 'knop9' })).length === 0, 'standaard, onbekend en kapot vallen weg');
const dub = normalizeMuisBinds({ schieten: 'knop3', richten: 'knop3' });
ok(dub.schieten === 'knop3' && dub.richten === undefined, 'twee acties op een bron: de eerste houdt hem, de tweede valt terug');
ok(Object.keys(normalizeMuisBinds('kapot')).length === 0 && Object.keys(normalizeMuisBinds(null)).length === 0, 'rommel geeft leeg');
// alleen toetsenbord
const t = alleenToetsenbord({});
const tab = muisTabel(t);
ok(tab.knop.size === 0 && tab.toets.size === 3, 'alleen toetsenbord: geen muisknop meer nodig');
ok([...tab.toets.keys()].every((k) => !toetsBezet({}, k)), 'en geen toets met een andere taak');
ok(new Set(tab.toets.values()).size === 3, 'alle drie de handelingen bereikbaar');
const bezet = alleenToetsenbord({ a: 'b' });
ok(![...muisTabel(bezet).toets.keys()].includes('b'), 'een door de speler gebruikte toets wordt overgeslagen');
const scopedBezet = alleenToetsenbord({ aircraft: { e: 'b' } });
ok(![...muisTabel(scopedBezet).toets.keys()].includes('b') && muisTabel(scopedBezet).toets.size === 3, 'scoped keyBinds: bezette toets in aircraft wordt overgeslagen');
ok(toetsBezet({ aircraft: { e: 'b' } }, 'b') === 'e', 'toetsBezet herkent scoped aircraft binding');
ok(bronNaam('knop3') === 'Zijknop terug' && bronNaam('toets:b') === 'B', 'namen');
ok(normalizeMuisBinds({ richten: 'toets:=' }, {}).richten === 'toets:=', 'een bewaarde muisactie op = blijft staan nu = snel eten is');
console.log(`muisbinds_test: ${n} controles ok`);
