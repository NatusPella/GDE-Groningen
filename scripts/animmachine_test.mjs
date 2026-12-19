// #1605 punt 33: de animatietabel (animstate.js) is een gezonde toestandsmachine (statemachine.js validateMachine) en elke toestand
// is bereikbaar met parameters die het spel echt zet.
//   node scripts/animmachine_test.mjs
import assert from 'node:assert/strict';
import { animDefinition, animBevindingen, bereikbaarheid } from '../game/js/animmachine.js';
import { defineMachine } from '../game/js/statemachine.js';
import { STATE_IDS, createAnimState, stepAnimState, stateName } from '../game/js/animstate.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const P = (o = {}) => ({ speed: 0, dir: 0, turn: 0, grounded: true, vy: 0, jump: false, water: false, climbing: false, seated: false, vehicle: null, cutscene: false, knocked: false, down: false, emote: null, crouch: false, interact: null, push: false, ...o });

t('validateMachine keurt de animatietabel goed', () => assert.deepEqual(animBevindingen(), []));
t('elke toestand uit STATE_IDS staat in de definitie, in dezelfde volgorde', () => assert.deepEqual(Object.keys(animDefinition().states), STATE_IDS));
t('de definitie is als echte machine te bouwen en te laten lopen', () => {
  const m = defineMachine(animDefinition());
  assert.equal(m.state, 'idle');
  assert.ok(m.send('naar-crouch'));
  assert.equal(m.state, 'crouch');
  assert.ok(m.send('naar-idle'));
});
t('elke one-shot heeft een vangnet naar idle', () => {
  const d = animDefinition();
  for (const id of ['start', 'stop', 'turn', 'jump', 'land', 'enter', 'exit', 'getup', 'emote', 'interact', 'pickup']) assert.equal(d.states[id].onTimeout, 'idle', id);
});
t('enter heeft een uitweg: een bus, een boot en een verdwenen voertuig', () => {
  for (const [vehicle, doel] of [['bus', 'drive'], ['boat', 'drive'], ['car', 'drive'], ['bike', 'ride'], [null, 'idle']]) {
    const sm = createAnimState();
    stepAnimState(sm, P({ vehicle: vehicle || 'car' }), 1 / 30);
    assert.equal(stateName(sm), 'enter');
    let eind = '';
    for (let i = 0; i < 90; i++) { stepAnimState(sm, P({ vehicle }), 1 / 30); eind = stateName(sm); }
    if (vehicle) assert.equal(eind, doel, String(vehicle));
    else assert.ok(['exit', 'idle'].includes(eind), 'zonder voertuig terug naar exit en idle: ' + eind);
  }
});
t('elke toestand is bereikbaar met de parameters die het spel zet', () => {
  const sc = [
    { p: P({ speed: 1.4 }), secs: 1 }, { p: P({ speed: 7.5 }), secs: 1 }, { p: P(), secs: 1.5 },
    { p: P({ turn: 2 }), secs: 1 }, { p: P(), secs: 1 },
    { p: P({ jump: true }), secs: 0.1 }, { p: P({ grounded: false, vy: -5 }), secs: 1 }, { p: P(), secs: 1 },
    { p: P({ water: true }), secs: 1 }, { p: P({ water: true, climbing: true }), secs: 1 }, { p: P(), secs: 1 },
    { p: P({ seated: true }), secs: 1 }, { p: P(), secs: 1 },
    { p: P({ vehicle: 'car' }), secs: 2 }, { p: P(), secs: 2 }, { p: P({ vehicle: 'bike' }), secs: 2 }, { p: P(), secs: 2 },
    { p: P({ knocked: true }), secs: 3 }, { p: P({ knocked: true, down: true }), secs: 3 }, { p: P(), secs: 3 },
    { p: P({ emote: 'zwaai' }), secs: 3 }, { p: P(), secs: 1 },
    { p: P({ cutscene: true }), secs: 1 }, { p: P(), secs: 1 },
    { p: P({ crouch: true }), secs: 1 }, { p: P(), secs: 1 },
    { p: P({ interact: 'open' }), secs: 1.5 }, { p: P(), secs: 1 },
    { p: P({ interact: 'pickup' }), secs: 1.5 }, { p: P(), secs: 1 },
    { p: P({ push: true }), secs: 1 }, { p: P(), secs: 1 },
  ];
  const r = bereikbaarheid(sc);
  assert.deepEqual(r.gemist, [], 'nooit gezien: ' + r.gemist.join(', '));
});
t('willekeurige parameters laten de machine nooit vastlopen in een one-shot', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const sm = createAnimState();
  let inOneShot = 0, maxInOneShot = 0;
  const lus = new Set(['idle', 'locomotion', 'sprint', 'fall', 'swim', 'climb', 'sit', 'drive', 'ride', 'cutscene', 'crouch', 'push', 'knockdown']);
  for (let i = 0; i < 20000; i++) {
    const p = P({ speed: rnd() * 9, jump: rnd() < 0.02, grounded: rnd() < 0.9, vy: -rnd() * 6, crouch: rnd() < 0.1, interact: rnd() < 0.05 ? 'open' : null, push: rnd() < 0.05, vehicle: rnd() < 0.04 ? 'car' : null });
    stepAnimState(sm, p, 1 / 30);
    inOneShot = lus.has(stateName(sm)) ? 0 : inOneShot + 1 / 30;
    maxInOneShot = Math.max(maxInOneShot, inOneShot);
  }
  assert.ok(maxInOneShot < 3, 'langste one-shot ' + maxInOneShot.toFixed(1) + ' s');
});
console.log(`animmachine: alle ${n} checks groen`);
