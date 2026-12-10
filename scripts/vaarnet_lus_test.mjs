// Lussen in het vaarnet (F4d, #1460): de graaf is een boom van kortste routes en had zo geen kringen. Waar twee takken
// elkaar raakten (een kanaal dat van twee kanten bereikt wordt) knipte hij het water door: M17 bij Veendam gaf 13,3 km
// voor 1,2 km. loopClosures (scripts/world/vaarnet_graph.mjs) vindt die plekken en de bouw zet er een sluitende tak.
//   node scripts/vaarnet_lus_test.mjs        (puur; met game/vaarnet.json ook de echte etappe bij Veendam)
import fs from 'node:fs';
import { loopClosures, LOOP_REACH } from './world/vaarnet_graph.mjs';

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } else console.log('ok   ' + m); };

// Een nepraster van één brok (256 x 256 cellen) met een kortste-routeboom (8-buren, zoals sail) vanaf `root`.
const GW = 15000;
function fake(water, root) {
  const ch = new Uint8Array(256 * 256);
  for (const [x, y] of water) ch[(y << 8) | x] = 2;
  const nav = (x, y) => (x < 0 || y < 0 || x > 255 || y > 255 ? 0 : ch[(y << 8) | x]);
  const R = { chunks: [ch], nav };
  const dist = new Map(), par = new Map(), key = (x, y) => y * GW + x;
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], DC = [1, 1.414, 1, 1.414, 1, 1.414, 1, 1.414];
  dist.set(key(...root), 0);
  const open = [[0, root]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [d, [x, y]] = open.shift();
    if (d > dist.get(key(x, y))) continue;
    for (let s = 0; s < 8; s++) {
      const nx = x + DX[s], ny = y + DY[s];
      if (nav(nx, ny) < 2) continue;
      const nd = d + DC[s];
      if (nd < (dist.has(key(nx, ny)) ? dist.get(key(nx, ny)) : Infinity) - 1e-9) { dist.set(key(nx, ny), nd); par.set(key(nx, ny), [x, y]); open.push([nd, [nx, ny]]); }
    }
  }
  const res = { cost: (x, y) => (dist.has(key(x, y)) ? dist.get(key(x, y)) : Infinity), parent: (x, y) => par.get(key(x, y)) || null };
  const comp = { sizes: [0, water.length], label: () => 1 };
  return { R, res, comp };
}

// 1. een ring van 1 cel breed (omtrek 4 x 120 cellen): de boom knipt hem tegenover de wortel door
{
  const w = [];
  for (let i = 10; i <= 130; i++) w.push([i, 10], [i, 130], [10, i], [130, i]);
  const uniq = [...new Map(w.map((p) => [p.join(','), p])).values()];
  const { R, res, comp } = fake(uniq, [10, 10]);
  const c = loopClosures(R, 2, res, comp, 1);
  ok(c.length === 1, 'een ring krijgt precies één sluitende tak', String(c.length));
  if (c.length) {
    const [[ux, uy], [vx, vy]] = c[0];
    ok(Math.abs(ux - vx) + Math.abs(uy - vy) === 1, 'de tak verbindt twee buurcellen');
    ok(ux + uy >= 250 && ux + uy <= 270, 'tegenover de wortel (waar de twee takken elkaar raken)', `${ux},${uy}`);
  }
}
// 2. een recht kanaal en een open meer zonder eiland: geen lus, geen extra tak
{
  const kanaal = [];
  for (let i = 5; i < 250; i++) kanaal.push([i, 50], [i, 51], [i, 52]);
  const a = fake(kanaal, [5, 51]);
  ok(loopClosures(a.R, 2, a.res, a.comp, 1).length === 0, 'een recht kanaal (3 cellen breed) krijgt geen sluitende tak');
  const meer = [];
  for (let x = 20; x < 220; x++) for (let y = 20; y < 220; y++) meer.push([x, y]);
  const b = fake(meer, [20, 120]);
  ok(loopClosures(b.R, 2, b.res, b.comp, 1).length === 0, 'een open meer zonder eiland krijgt geen sluitende tak');
}
// 3. een kleine ring (omweg korter dan 2 x LOOP_REACH cellen) blijft een boom: de omweg is klein
{
  const w = [];
  for (let i = 10; i <= 30; i++) w.push([i, 10], [i, 30], [10, i], [30, i]);
  const uniq = [...new Map(w.map((p) => [p.join(','), p])).values()];
  const { R, res, comp } = fake(uniq, [10, 10]);
  ok(loopClosures(R, 2, res, comp, 1).length === 0, `een ring van 80 cellen (minder dan 2 x ${LOOP_REACH}) krijgt geen tak`);
}
// 4. de echte etappe: M17 etappe 1 bij Veendam (de sloep van de kade naar brug 1) is geen omweg meer
{
  const file = new URL('../game/vaarnet.json', import.meta.url);
  if (!fs.existsSync(file)) console.log('SKIP echte vaarnet.json ontbreekt');
  else {
    const { createVaarNet, planVaarRoute } = await import('../game/js/vaarnet.js');
    const { PLACES } = await import('../game/js/missions_akte4.js');
    const { wgsToWorld } = await import('../game/js/rdnew.js');
    const net = createVaarNet(JSON.parse(fs.readFileSync(file, 'utf8')));
    const a = wgsToWorld(...PLACES.veendamBoot), b = wgsToWorld(...PLACES.veendamA);
    const r = planVaarRoute(net, a, b, 'sloep'), recht = Math.hypot(b[0] - a[0], b[1] - a[1]);
    ok(r && r.length < recht * 1.5 + 100, 'Veendam, kade naar brug 1: de vaarroute volgt het Boven Oosterdiep', r ? `${Math.round(r.length)} m voor ${Math.round(recht)} m` : 'geen route');
  }
}

console.log(fails ? `${fails} van ${n} mislukt` : `vaarnet_lus_test: ok (${n} controles)`);
process.exit(fails ? 1 : 0);
