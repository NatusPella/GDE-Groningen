// #1627: richtingaanwijzers tellen mee in het verkeer (lichtreactie.js) en een knal laat het publiek opkijken (menigtopkijken.js).
//   node scripts/straatreactie_test.mjs
import assert from 'node:assert/strict';
import { blinkerRoom, invoegGunst, geefGunst, gunstCruise, GUNST, BLINKER_ROOM } from '../game/js/lichtreactie.js';
import { knalVoorLid, crowdOpkijken, draaiNaar, OPKIJKEN } from '../game/js/menigtopkijken.js';
import { crowdReact } from '../game/js/crowdplan.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
// de speler h rijdt naar +x (hoek 0); rechts is +y (het spel tekent y naar beneden)
const h = (o = {}) => ({ x: 100, y: 50, angle: 0, speed: 10, indicator: 'right', ...o });
const ai = (o = {}) => ({ x: 90, y: 53, angle: 0, speed: 10, ...o });

t('knipperen geeft de volger meer ruimte, alarmlichten en rechtdoor niet via deze regel', () => {
  assert.equal(blinkerRoom({ indicator: 'left' }), BLINKER_ROOM);
  assert.equal(blinkerRoom({ indicator: 'right' }), BLINKER_ROOM);
  assert.equal(blinkerRoom({ indicator: 'hazard' }), 1);
  assert.equal(blinkerRoom({}), 1);
  assert.equal(blinkerRoom(null), 1);
});
t('een auto schuin achter je aan de kant waar je heen knippert laat je erin', () => assert.equal(invoegGunst(ai(), h()), true));
t('een auto aan de andere kant krijgt niets', () => assert.equal(invoegGunst(ai({ y: 47 }), h()), false));
t('links knipperen werkt spiegelbeeldig', () => {
  assert.equal(invoegGunst(ai({ y: 47 }), h({ indicator: 'left' })), true);
  assert.equal(invoegGunst(ai({ y: 53 }), h({ indicator: 'left' })), false);
});
t('zonder knipperlicht of met alarmlichten geen gunst', () => {
  assert.equal(invoegGunst(ai(), h({ indicator: null })), false);
  assert.equal(invoegGunst(ai(), h({ indicator: 'hazard' })), false);
});
t('te ver achter, ervoor of in dezelfde baan geeft geen gunst', () => {
  assert.equal(invoegGunst(ai({ x: 60 }), h()), false);
  assert.equal(invoegGunst(ai({ x: 110 }), h()), false);
  assert.equal(invoegGunst(ai({ y: 50.3 }), h()), false);
  assert.equal(invoegGunst(ai({ y: 60 }), h()), false);
});
t('een tegenligger of een stilstaande auto krijgt geen gunst', () => {
  assert.equal(invoegGunst(ai({ angle: Math.PI }), h()), false);
  assert.equal(invoegGunst(ai({ speed: 0 }), h()), false);
  assert.equal(invoegGunst(ai(), h({ speed: 0.5 })), false);
});
t('de gunst remt even en loopt af', () => {
  const v = ai();
  assert.equal(geefGunst(v, 10), true);
  assert.equal(geefGunst(v, 11), false, 'lopend: niet nieuw');
  assert.equal(gunstCruise(v, 11, 10), 10 * GUNST.mul);
  assert.equal(gunstCruise(v, 11 + GUNST.s + 0.1, 10), 10);
  assert.equal(gunstCruise({}, 5, 10), 10);
});
t('draaien kan ook met de wereld gedraaid', () => {
  const a = Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
  const rot = (x, y) => [x * c - y * s, x * s + y * c];
  const [hx, hy] = rot(100, 50), [vx, vy] = rot(90, 53);
  assert.equal(invoegGunst({ x: vx, y: vy, angle: a, speed: 10 }, { x: hx, y: hy, angle: a, speed: 10, indicator: 'right' }), true);
});

const lid = (o = {}) => ({ id: 0, x: 0, y: 0, a: 0, delay: 0.4, ...o });
t('een recente knal binnen bereik wordt gevonden, een oude of verre niet', () => {
  assert.ok(knalVoorLid(lid(), [{ x: 20, y: 0, t: 9 }], 10));
  assert.equal(knalVoorLid(lid(), [{ x: 20, y: 0, t: 1 }], 10), null, 'oud');
  assert.equal(knalVoorLid(lid(), [{ x: OPKIJKEN.reach + 5, y: 0, t: 9 }], 10), null, 'ver');
  assert.equal(knalVoorLid(lid(), [{ x: 20, y: 0, t: 11 }], 10), null, 'uit de toekomst');
  assert.equal(knalVoorLid(lid(), null, 10), null);
  assert.equal(knalVoorLid(lid(), [{ x: NaN, y: 0, t: 9 }], 10), null);
});
t('het publiek kijkt op: anim look en de blik naar de knal, begrensd', () => {
  const m = lid({ a: Math.PI / 2 });                 // kijkt naar +y; de knal is aan +x, een kwartslag naar rechts
  const st = crowdReact(null, m, null, 5);
  assert.equal(crowdOpkijken(st, m, [{ x: 30, y: 0, t: 9.5 }], 10), true);
  assert.equal(st.anim, 'look');
  assert.ok(Math.abs(st.gaze) <= OPKIJKEN.maxGaze + 1e-9);
  assert.ok(Math.abs(st.draai) < 1e-9);
});
t('een lid met vertraging kijkt pas na een ogenblik, zonder knal niet', () => {
  const m = lid({ delay: 0.7 });
  const st = crowdReact(null, m, null, 5);
  assert.equal(crowdOpkijken(st, m, [{ x: 30, y: 0, t: 10 }], 10.1), false);
  assert.equal(crowdOpkijken(st, m, [{ x: 30, y: 0, t: 10 }], 10.5), true);
  assert.equal(crowdOpkijken(st, m, [], 10.5), false);
  assert.equal(st.opkijk, 0);
});
t('het lichaam draait in stappen en overshoot niet', () => {
  let a = 0;
  for (let i = 0; i < 60; i++) a = draaiNaar(a, 2.5, 1 / 30);
  assert.ok(Math.abs(a - 2.5) < 1e-9);
  assert.equal(draaiNaar(0, 0.01, 1), 0.01);
  assert.equal(draaiNaar(NaN, 1, 1), NaN);
  assert.ok(Math.abs(draaiNaar(3, -3, 0.1)) > 3, 'kortste weg gaat over pi');
});
console.log(`straatreactie: alle ${n} checks groen`);
