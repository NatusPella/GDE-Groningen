// E bij de lobbydeur (#1431): bij een thuisstap gaat de deur voor het voertuig naast je.   node scripts/lobby_door_test.mjs
import { doorGoesFirst, lobbyRadiusFor, LOBBY_R, LOBBY_R_THUIS } from '../game/js/lobby_door.js';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL ' + name); } };
ok(doorGoesFirst({ distance: 1, homeStep: false, onFoot: true }), 'bij de deur: de deur gaat voor');
ok(!doorGoesFirst({ distance: 2.5, homeStep: false, onFoot: true }), 'zonder thuisstap op 2,5 m: het voertuig blijft voorgaan');
ok(doorGoesFirst({ distance: 2.5, homeStep: true, onFoot: true }), 'thuisstap op 2,5 m (scooter naast je): de deur gaat voor');
ok(!doorGoesFirst({ distance: 3.5, homeStep: true, onFoot: true }), 'thuisstap op 3,5 m: te ver, het voertuig blijft voorgaan');
ok(!doorGoesFirst({ distance: 1, homeStep: true, onFoot: false }), 'in een voertuig: geen deur');
ok(!doorGoesFirst({ distance: NaN, homeStep: true, onFoot: true }), 'onbekende distance: geen deur');
ok(lobbyRadiusFor(true) === LOBBY_R_THUIS && lobbyRadiusFor(false) === LOBBY_R && LOBBY_R_THUIS >= 3, 'stralen');
console.log(`lobby_door_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
