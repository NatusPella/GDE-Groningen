import assert from 'node:assert/strict';
import { nieuweZwerm, zwermStap, MAX_MEEUWEN, TEKEN_M, tekenKlaar } from '../game/js/meeuwzwerm.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
let s = 1; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
const loop = (st, sec, i) => { let r = []; for (let k = 0; k < sec * 20; k++) r = zwermStap(st, 0.05, i, rand); return r; };
const mid = { x: 100, y: 200 };
ok('zonder werk geen meeuwen', () => { assert.deepEqual(loop(nieuweZwerm(), 10, { werkt: false, midden: mid, afstandTotCamera: 5 }), []); });
ok('de zwerm groeit tot het maximum en blijft rond de machine', () => {
  const st = nieuweZwerm(); const r = loop(st, 40, { werkt: true, midden: mid, afstandTotCamera: 10 });
  assert.equal(r.length, MAX_MEEUWEN);
  for (const m of r) { assert.ok(Math.hypot(m.x - mid.x, m.y - mid.y) <= 14.01); assert.ok(m.hoog >= 1.2 && m.hoog <= 13); assert.ok(m.klap >= 0 && m.klap <= 1); assert.ok(Number.isFinite(m.koers)); }
});
ok('ze bewegen echt (cirkel) en duiken af en toe', () => {
  const st = nieuweZwerm(); loop(st, 40, { werkt: true, midden: mid, afstandTotCamera: 10 });
  const a = zwermStap(st, 0.05, { werkt: true, midden: mid, afstandTotCamera: 10 }, rand), b = loop(st, 2, { werkt: true, midden: mid, afstandTotCamera: 10 });
  assert.notEqual(a[0].x, b[0].x);
  let laag = 99, hoog = 0; for (let k = 0; k < 20 * 60; k++) { for (const m of zwermStap(st, 0.05, { werkt: true, midden: mid, afstandTotCamera: 10 }, rand)) { laag = Math.min(laag, m.hoog); hoog = Math.max(hoog, m.hoog); } }
  assert.ok(laag < 4 && hoog > 7, `laag ${laag} hoog ${hoog}`);
});
ok('na het werk vliegen ze weg', () => { const st = nieuweZwerm(); loop(st, 40, { werkt: true, midden: mid, afstandTotCamera: 10 }); assert.deepEqual(loop(st, 12, { werkt: false, midden: mid, afstandTotCamera: 10 }), []); assert.equal(st.vogels.length, 0); });
ok('afstandsbegrenzing: ver weg wordt niets getekend, de staat blijft kloppen', () => {
  const st = nieuweZwerm(); assert.deepEqual(loop(st, 40, { werkt: true, midden: mid, afstandTotCamera: TEKEN_M + 1 }), []);
  assert.ok(st.rijk >= MAX_MEEUWEN - 1e-6); assert.equal(loop(st, 1, { werkt: true, midden: mid, afstandTotCamera: 20 }).length, MAX_MEEUWEN);
  assert.ok(tekenKlaar(TEKEN_M) && !tekenKlaar(TEKEN_M + 0.1) && tekenKlaar(NaN));
});
ok('beperkte beweging: hoogstens twee en trager', () => { const st = nieuweZwerm(); assert.ok(loop(st, 60, { werkt: true, midden: mid, afstandTotCamera: 10, stil: true }).length <= 2); });
ok('rare invoer geeft niets stuk', () => { assert.deepEqual(zwermStap(null, 1, {}), []); assert.deepEqual(zwermStap(nieuweZwerm(), 0, {}), []); assert.deepEqual(zwermStap(nieuweZwerm(), 1, null), []); });
console.log(n + ' tests ok');
