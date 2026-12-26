// E bij de lobbydeur (#1431): bij een thuisstap gaat de deur voor het voertuig naast je.   node scripts/lobby_door_test.mjs
import fs from 'node:fs';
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
// het bord moet hetzelfde zeggen als wat E doet: de deur vóór het voertuig naast je
const prompts = fs.readFileSync(new URL('../game/js/prompts.js', import.meta.url), 'utf8');
const deur = prompts.indexOf('if (lobbyDoorFirst(world))'), voertuig = prompts.indexOf('const vf = vehicleFocusPrompt(world, p)');
ok(deur > 0 && deur < voertuig, 'prompts.js: de deur gaat ook in het bord voor het voertuig');
// vlak naast een voertuig pakt boardfocusrun.js de E vóór de deur: ook die moet de deur eerst vragen, anders zegt het bord iets anders dan E doet
const focus = fs.readFileSync(new URL('../game/js/boardfocusrun.js', import.meta.url), 'utf8');
const vraag = focus.indexOf('if (lobbyDoorFirst(world)) return false;');
ok(vraag > 0 && vraag < focus.indexOf('player.enterVehicle('), 'boardfocusrun.js: de deur gaat ook voor bij instappen vlak naast een voertuig');
console.log(`lobby_door_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
