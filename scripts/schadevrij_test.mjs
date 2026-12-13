// Schadevrije kilometers (#1628, B11): een knipoog per volle kilometer zonder schade, teller terug bij een deuk.   node scripts/schadevrij_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stapSchadevrij, updateSchadevrij, schadevrijTekst, bestuurdDoorSpeler, KM_M } from '../game/js/schadevrij.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const auto = (o = {}) => ({ driver: 'player', health: 100, speed: 20, ...o });
ok(bestuurdDoorSpeler(auto()) && bestuurdDoorSpeler(auto({ driver: null, coopBestuurder: 2 })), 'een speler of een gast stuurt');
ok(!bestuurdDoorSpeler(auto({ driver: 'ai' })) && !bestuurdDoorSpeler(auto({ isBoat: true })) && !bestuurdDoorSpeler(auto({ wrecked: true })), 'verkeer, boot en wrak niet');
// 1000 m op 20 m/s is 50 s
const v = auto(); let km = 0;
for (let t = 0; t < 49; t += 0.5) km += Math.max(0, stapSchadevrij(v, 0.5));
ok(km === 0, 'nog geen kilometer na 49 s');
for (let t = 0; t < 2; t += 0.5) km += Math.max(0, stapSchadevrij(v, 0.5));
ok(km === 1, 'de eerste kilometer na 50 s');
// schade zet de teller terug; na een kilometer meldt hij dat (-1)
v.health = 90; ok(stapSchadevrij(v, 0.5) === -1 && v._schadevrijM === 0, 'een deuk na een kilometer: teller op nul');
const w = auto(); for (let t = 0; t < 10; t += 0.5) stapSchadevrij(w, 0.5); w.health = 80;
ok(stapSchadevrij(w, 0.5) === 0 && w._schadevrijM === 0, 'een deuk voor de eerste kilometer: stil terug');
// stilstaand, pauze en rare waarden
const s = auto({ speed: 0 }); for (let i = 0; i < 100; i++) stapSchadevrij(s, 1); ok(s._schadevrijM === 0, 'stilstaan telt niet');
const r = auto({ speed: NaN }); stapSchadevrij(r, 1); ok(Number.isFinite(r._schadevrijM || 0), 'NaN-snelheid breekt niets');
const f = auto({ speed: 500 }); stapSchadevrij(f, 1); ok(!(f._schadevrijM > 0), 'een rare snelheid telt niet mee');
ok(stapSchadevrij(auto(), 0) === 0, 'dt nul telt niet');
// teksten
ok(/schadevrije kilometer|zonder deuk/.test(schadevrijTekst(1)) && schadevrijTekst(2) !== schadevrijTekst(1), 'teksten wisselen');
// per speler: de gast hoort zijn eigen kilometer, de host zijn eigen
const msgs = [], gehoord = [];
const host = auto({ _schadevrijM: KM_M - 1 }), gast = auto({ driver: null, coopBestuurder: 2, _schadevrijM: KM_M - 1 });
const wereld = { vehicles: [host, gast], addMessage: (t) => msgs.push(t), coopMeld: (slot, t) => gehoord.push([slot, t]) };
const gezegd = updateSchadevrij(0.2, wereld);
ok(gezegd.length === 2 && msgs.length === 1 && gehoord.length === 1 && gehoord[0][0] === 2, 'elke speler hoort zijn eigen kilometer');
const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
ok(/frameGuard\.run\('updateSchadevrij', updateSchadevrij, dt, world\)/.test(main), 'main.js roept hem elk beeld aan');
console.log(`schadevrij_test: ${n} ok`);
