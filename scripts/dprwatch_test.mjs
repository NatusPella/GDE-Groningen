// De renderschaal volgt het beeldscherm (#1459): node scripts/dprwatch_test.mjs
// game/js/dprwatch.js met een nagebootst venster, plus de bedrading in scene3d.js (resize en verhouding).
import fs from 'node:fs';
import { watchDevicePixelRatio } from '../game/js/dprwatch.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

// een venster met matchMedia: elke query onthoudt zijn luisteraars, change() laat de actieve vuren
function fakeWindow(dpr, { legacy = false } = {}) {
  const queries = [];
  const win = {
    devicePixelRatio: dpr,
    matchMedia(q) {
      const mq = { media: q, ls: new Set() };
      if (legacy) { mq.addListener = (f) => mq.ls.add(f); mq.removeListener = (f) => mq.ls.delete(f); }
      else { mq.addEventListener = (t, f) => { if (t === 'change') mq.ls.add(f); }; mq.removeEventListener = (t, f) => { if (t === 'change') mq.ls.delete(f); }; }
      queries.push(mq);
      return mq;
    },
  };
  // naar een ander scherm: de verhouding verandert en de query van de oude verhouding meldt een wissel
  win.move = (to) => { win.devicePixelRatio = to; for (const mq of queries.slice()) for (const f of [...mq.ls]) f({ matches: false }); };
  win.live = () => queries.reduce((s, mq) => s + mq.ls.size, 0);
  win.queries = queries;
  return win;
}

for (const legacy of [false, true]) {
  const tag = legacy ? 'addListener' : 'addEventListener';
  const win = fakeWindow(1.5, { legacy });
  const seen = [];
  const stop = watchDevicePixelRatio(win, (d) => seen.push(d));
  ok(win.queries[0].media === '(resolution: 1.5dppx)', `${tag}: kijkt naar de verhouding van de start`, win.queries[0].media);
  ok(win.live() === 1, `${tag}: een luisteraar`, win.live());
  win.move(1);
  ok(seen.length === 1 && seen[0] === 1, `${tag}: naar het scherm op 100 % meldt 1`, JSON.stringify(seen));
  ok(win.queries.at(-1).media === '(resolution: 1dppx)', `${tag}: opnieuw gewapend op de nieuwe verhouding`, win.queries.at(-1).media);
  ok(win.live() === 1, `${tag}: de oude luisteraar is weg (geen stapeling)`, win.live());
  win.move(2);
  win.move(1.25);
  ok(seen.join(',') === '1,2,1.25', `${tag}: elke wissel een keer`, seen.join(','));
  ok(win.live() === 1, `${tag}: na drie wissels nog steeds een luisteraar`, win.live());
  stop();
  ok(win.live() === 0, `${tag}: stoppen haalt de luisteraar weg`, win.live());
  win.move(3);
  ok(seen.length === 3, `${tag}: na stoppen geen melding meer`, seen.length);
}

// zonder matchMedia (node, oude omgeving) gebeurt er niets en er komt geen fout
const stop0 = watchDevicePixelRatio({ devicePixelRatio: 2 }, () => { throw new Error('mag niet'); });
ok(typeof stop0 === 'function', 'zonder matchMedia: een stopfunctie');
stop0();
ok(typeof watchDevicePixelRatio(null, null) === 'function', 'zonder venster: een stopfunctie');

// bedrading in scene3d.js: een resize en een wissel van scherm rekenen de verhouding opnieuw uit
const src = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
const body = (name) => { const i = src.indexOf(`function ${name}(`); return i < 0 ? '' : src.slice(i, src.indexOf('\n}\n', i)); };
ok(/followDisplayRatio\(\)/.test(body('resize3D')), 'resize3D volgt de verhouding van het scherm');
ok(/renderPixelRatio\(/.test(body('followDisplayRatio')) && /sizeDirty = true/.test(body('followDisplayRatio')), 'followDisplayRatio rekent de renderschaal en zet de maat opnieuw');
ok(/watchDevicePixelRatio\(window,/.test(src), 'init3D kijkt naar de verhouding van het scherm');

console.log(`dprwatch: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
