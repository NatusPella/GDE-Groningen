// #1606 (40): input.reset() wist ook de tikstand (rennen en richten) en de controllerstand. Pure node-test, zonder DOM.
//   node scripts/input_reset_test.mjs
import { Input } from '../game/js/input.js';
import { makeLatch } from '../game/js/holdlatch.js';

let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

const i = Object.create(Input.prototype);
Object.assign(i, {
  keys: new Set(['w']), _byCode: new Map(), _remapByCode: new Map(), padKeys: new Set(['s']), _justPressed: new Set(['e']),
  mouse: { down: true, middleDown: false, rightDown: true, wheel: 2, dx: 3, dy: 4 },
  _lr: makeLatch(), _la: makeLatch(), padAxis: [0.7, -1], padLook: true,
});
i._lr.press(); i._la.press();
ok(i._lr.on && i._la.on, 'voorwaarde: beide tikstanden staan aan');
i.reset();
ok(!i._lr.on, 'reset zet het getikte rennen uit');
ok(!i._la.on && !i.mouse.rightDown, 'reset zet het getikte richten uit');
ok(i.padAxis[0] === 0 && i.padAxis[1] === 0 && !i.padLook, 'reset wist de analoge stand van de controller');
ok(i.keys.size === 0 && i.padKeys.size === 0, 'toetsen blijven gewist');
console.log(fails ? `${fails} van ${n} FOUT` : `${n} ok`);
process.exit(fails ? 1 : 0);
