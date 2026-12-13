// Voertuigen (#1628, B17): de politie let op een rokende auto van de speler en preekt, zonder ster of boete.   node scripts/rookpreek_test.mjs
import assert from 'node:assert/strict';
import { isSmokingPlayerCar, spottedSmokingCar, updateMotorPolice, resetMotorPolice, PREEK_COOLDOWN_S } from '../game/js/motorpolice.js';
import { SMOKE_HEALTH } from '../game/js/vehicledamage.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const auto = (o = {}) => ({ driver: 'player', health: SMOKE_HEALTH - 5, speed: 8, x: 10, y: 0, ...o });
const agent = (o = {}) => ({ isPolice: true, x: 0, y: 0, ...o });
ok(isSmokingPlayerCar(auto()), 'rokende auto van de speler');
ok(!isSmokingPlayerCar(auto({ health: SMOKE_HEALTH + 10 })), 'heel genoeg: geen preek');
ok(!isSmokingPlayerCar(auto({ wrecked: true })) && !isSmokingPlayerCar(auto({ health: 0 })), 'wrak: geen preek');
ok(!isSmokingPlayerCar(auto({ driver: 'ai' })), 'verkeer van de computer niet');
ok(isSmokingPlayerCar(auto({ driver: 'ai', coopBestuurder: 2 })), 'een gast achter het stuur telt voor zijn eigen auto');
ok(!isSmokingPlayerCar(auto({ isBike: true })) && !isSmokingPlayerCar(auto({ isBoat: true })), 'fiets en boot niet');
ok(spottedSmokingCar([agent(), auto()]) !== null && spottedSmokingCar([auto()]) === null, 'alleen met een agent in de buurt');
ok(spottedSmokingCar([agent(), auto({ x: 300 })]) === null, 'te ver weg');
ok(spottedSmokingCar([agent({ disabled: true }), auto()]) === null, 'een agent die uitgeschakeld is ziet niets');
// via de update: een preek, geen ster, een keer per rookpluim
resetMotorPolice();
const msgs = []; const a = auto();
const w = { vehicles: [agent(), a], time: 5, wanted: 0, addMessage: (t, s, o) => msgs.push([t, o]) };
ok(updateMotorPolice(2, w) && msgs.length === 1 && /rook|motor|stoom|garage/i.test(msgs[0][0]) && msgs[0][1].kind === 'politie', 'een preek van de politie');
ok(w.wanted === 0, 'geen ster, geen boete');
for (let i = 0; i < 40; i++) updateMotorPolice(2, w);
ok(msgs.length === 1, 'een keer per auto zolang hij rookt');
a.health = 100; for (let i = 0; i < 3; i++) updateMotorPolice(2, w); // gerepareerd
a.health = SMOKE_HEALTH - 10; updateMotorPolice(PREEK_COOLDOWN_S, w); updateMotorPolice(2, w); updateMotorPolice(2, w);
ok(msgs.length === 2, 'na een reparatie en een nieuwe rookpluim weer een preek');
// een gast achter het stuur hoort het zelf
resetMotorPolice();
const gehoord = []; const g = auto({ driver: 'ai', coopBestuurder: 3 });
const w2 = { vehicles: [agent(), g], time: 1, coopMeld: (slot, t) => gehoord.push(slot), addMessage: () => { throw new Error('de host hoort het niet'); } };
updateMotorPolice(2, w2);
ok(gehoord.length === 1 && gehoord[0] === 3, 'de preek gaat naar de gast die rijdt');
console.log(`rookpreek_test: ${n} ok`);
