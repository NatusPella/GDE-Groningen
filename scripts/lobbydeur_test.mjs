// E bij de lobbydeur (#1431): bij een thuisstap gaat de deur voor het voertuig naast je.   node scripts/lobbydeur_test.mjs
import { deurGaatVoor, lobbyRadius, LOBBY_R, LOBBY_R_THUIS } from '../game/js/lobbydeur.js';
let n = 0, fails = 0;
const ok = (c, name) => { n++; if (!c) { fails++; console.log('FAIL ' + name); } };
ok(deurGaatVoor({ afstand: 1, thuisStap: false, opVoet: true }), 'bij de deur: de deur gaat voor');
ok(!deurGaatVoor({ afstand: 2.5, thuisStap: false, opVoet: true }), 'zonder thuisstap op 2,5 m: het voertuig blijft voorgaan');
ok(deurGaatVoor({ afstand: 2.5, thuisStap: true, opVoet: true }), 'thuisstap op 2,5 m (scooter naast je): de deur gaat voor');
ok(!deurGaatVoor({ afstand: 3.5, thuisStap: true, opVoet: true }), 'thuisstap op 3,5 m: te ver, het voertuig blijft voorgaan');
ok(!deurGaatVoor({ afstand: 1, thuisStap: true, opVoet: false }), 'in een voertuig: geen deur');
ok(!deurGaatVoor({ afstand: NaN, thuisStap: true, opVoet: true }), 'onbekende afstand: geen deur');
ok(lobbyRadius(true) === LOBBY_R_THUIS && lobbyRadius(false) === LOBBY_R && LOBBY_R_THUIS >= 3, 'stralen');
console.log(`lobbydeur_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
