// Het splitsen van groenvlakken rond water en wegen (greenwater.js dryPavedSplit, #1534):
//   node scripts/greensplit_test.mjs
// Een groot vlak met een meer en wegen kostte 3,9 miljoen splitsingen (15 s in één beeld). Het snoeien (covers) laat een stuk dat
// aantoonbaar helemaal onder water of onder één weg ligt in zijn geheel weg; de uitvoer moet daarbij gelijk blijven aan het
// splitsen tot op het blad. Dit test dat op een meer met een eiland, een rivier en kruisende wegen, en dat het splitsen in
// stukken (de generator) hetzelfde geeft als in één keer.
globalThis.requestAnimationFrame = (f) => setImmediate(f);
const { dryPavedSplit, dryPavedSplitSteps, pavedTester, waterTester, splitStats } = await import('../game/js/greenwater.js');

let n = 0, fails = 0;
const ok = (cond, name, info = '') => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// meer van 200 x 160 m met een eiland van 40 x 30 m (een ring: buitenrand heen, binnenrand terug, zoals de Diepenring), een rivier
const lake = { pts: [...rect(-100, 60, 100, 220), [-100, 60], ...rect(-20, 120, 20, 150).reverse(), [-20, 120]], bounds: [-100, 60, 100, 220] };
const river = { pts: rect(-400, 300, 400, 312), bounds: [-400, 300, 400, 312] };
const water = [lake, river];
const map = { water, waterNear: () => water, roadsNear: () => [
  { pts: [[-400, -50], [400, 450]], width: 6 },
  { pts: [[250, -100], [250, 500]], width: 5 },
  { pts: [[-300, 20], [-100, 20], [-100, 380]], width: 4 },
] };
const inWater = waterTester(map, 0, 200, 600);
const onPaved = pavedTester(map, 0, 200, 600);
ok(inWater && onPaved && typeof inWater.covers === 'function' && typeof onPaved.covers === 'function', 'beide toetsen kunnen een driehoek bewijzen');

// het vlak: twee grote driehoeken over het hele gebied
const pos = [-380, 0, -80, 380, 0, -80, 380, 0, 420, -380, 0, 420];
const idx = [0, 1, 2, 0, 2, 3];
const corner = (r, k) => (k < 4 ? [pos[k * 3], pos[k * 3 + 2]] : [r.extra[(k - 4) * 3], r.extra[(k - 4) * 3 + 2]]);
const tris = (r) => {
  const out = [];
  for (let i = 0; i < r.idx.length; i += 3) out.push([0, 1, 2].map((j) => corner(r, r.idx[i + j])).map((p) => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join('|'));
  return out.sort();
};
const area = (r) => {
  let s = 0;
  for (let i = 0; i < r.idx.length; i += 3) { const [p, q, t] = [0, 1, 2].map((j) => corner(r, r.idx[i + j])); s += Math.abs((q[0] - p[0]) * (t[1] - p[1]) - (t[0] - p[0]) * (q[1] - p[1])) / 2; }
  return s;
};

const slow = dryPavedSplit(pos, idx, inWater, onPaved, 1.5, { prune: false });
const slowNodes = splitStats.nodes;
const fast = dryPavedSplit(pos, idx, inWater, onPaved);
const fastNodes = splitStats.nodes;
const A = tris(slow), B = tris(fast);
ok(A.length > 1000, 'er blijft een flink stuk groen over', String(A.length));
ok(A.length === B.length && A.every((t, i) => t === B[i]), 'snoeien geeft dezelfde driehoeken als splitsen tot het blad', `${A.length} tegen ${B.length}`);
ok(Math.abs(area(slow) - area(fast)) < 1e-6, 'dezelfde oppervlakte');
ok(fastNodes < slowNodes / 4, 'snoeien kost minder dan een kwart van de knopen', `${fastNodes} tegen ${slowNodes}`);
ok(splitStats.pruned > 0, 'er is gesnoeid', String(splitStats.pruned));

// geen enkel overgebleven stukje op het water of op een weg (zoals voorheen)
let bad = 0;
for (const t of B) { const p = t.split('|').map((s) => s.split(',').map(Number)); const cx = (p[0][0] + p[1][0] + p[2][0]) / 3, cy = (p[0][1] + p[1][1] + p[2][1]) / 3; if (inWater(cx, cy) || onPaved(cx, cy)) bad++; }
ok(bad === 0, 'geen stukje in het water of op de weg', String(bad));

// het eiland blijft groen (de ring telt als gat) en het meer niet
const probe = (x, y) => B.some((t) => { const p = t.split('|').map((s) => s.split(',').map(Number)); const [a, b, c] = p; const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; return u >= 0 && v >= 0 && u + v <= 1; });
ok(probe(0, 135) && !probe(60, 140) && probe(-250, 100), 'het eiland blijft groen, het meer niet, de wei wel');

// in stukken: de generator geeft na elk yield de controle terug en komt op dezelfde uitvoer uit
{
  const g = dryPavedSplitSteps(pos, idx, inWater, onPaved, 1.5, { slice: 50 });
  let steps = 0, r;
  while (!(r = g.next()).done) steps++;
  const C = tris(r.value);
  ok(steps > 3, 'de generator geeft de controle terug', String(steps));
  ok(C.length === B.length && C.every((t, i) => t === B[i]), 'in stukken geeft hetzelfde als in één keer');
}

// een driehoek die niets raakt blijft heel, en een toets zonder covers werkt nog (de oude aanroepen)
{
  const free = dryPavedSplit([-30, 0, 400, 30, 0, 400, 0, 0, 410], [0, 1, 2], (x, y) => false, null);
  ok(free.idx.length === 3 && free.extra.length === 0, 'een droge driehoek blijft heel');
  const wet = dryPavedSplit([-30, 0, 100, 30, 0, 100, 0, 0, 110], [0, 1, 2], (x, y) => y > 90, null);
  ok(wet.idx.length === 0, 'een natte driehoek zonder covers gaat tot het blad en valt weg');
}

console.log(`${n - fails}/${n} ok (knopen: ${slowNodes} tot het blad, ${fastNodes} met snoeien)`);
process.exit(fails ? 1 : 0);
