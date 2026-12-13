// De vaarroutelijn gaat niet over een afgemeerde woonboot (#1037, G28: bij de Spilsluizen boog het lint over een woonboot naar de kade):
// op de GESTREAMDE tegelwereld plant de test vaarroutes tussen punten op het water rond de woonboten en naar een doel op de kade
// (planBoatToNearest), en telt de stukken die door een woonboot lopen. Zonder gebouwde wereld: SKIP.
//   node scripts/vaarroute_woonboot_test.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import { laadBootWereld } from './lib/bootwereld.mjs';
import { worldDirUrl } from './lib/worldlocator.mjs';

const roadFile = new URL('provincie-roads.json.gz', worldDirUrl());
const W = fs.existsSync(roadFile) ? await laadBootWereld() : null;
if (!W) { console.log('SKIP vaarroute_woonboot_test: geen game/world met tegels (GAME_WORLD)'); process.exit(0); }
const { map } = W;
const MIDDEN = [-874, 566];
await W.laadRond(MIDDEN[0], MIDDEN[1], 700);
const R = await import('../game/js/routing.js');
const { pointInPolygon } = await import('../game/js/polygon.js');
const { isInWater } = await import('../game/js/util.js');
const WI = await import('../game/js/waterindex.js');
const RG = await import('../game/js/roadgraph.js');
RG.setRoadNet(RG.decodeRoadNet(JSON.parse(zlib.gunzipSync(fs.readFileSync(roadFile)).toString('utf8'))));

const boten = map.buildingsNear(MIDDEN[0], MIDDEN[1], 650).filter((b) => b.type === 'houseboat');
console.log(`${boten.length} woonboten rond het Spilsluizen-gebied`);
let fails = 0, routes = 0, stukken = 0;
const fail = (m) => { fails++; if (fails < 15) console.log('FAIL ' + m); };
const opWoonboot = (x, y) => boten.find((b) => pointInPolygon(x, y, b.pts));
const loopt = (pts, naam) => {
  routes++;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = Math.hypot(bx - ax, by - ay);
    for (let s = 0; s <= d; s += 1.5) {
      stukken++;
      const x = ax + (bx - ax) * (s / (d || 1)), y = ay + (by - ay) * (s / (d || 1));
      const b = opWoonboot(x, y);
      if (b) { fail(`${naam}: de vaarlijn gaat door een woonboot bij (${x.toFixed(0)}, ${y.toFixed(0)})`); return; }
    }
  }
};
// water rond elke woonboot: een punt 10 tot 14 m ernaast dat open water is
const water = [];
for (const b of boten) {
  const cx = b.pts.reduce((s, p) => s + p[0], 0) / b.pts.length, cy = b.pts.reduce((s, p) => s + p[1], 0) / b.pts.length;
  for (let a = 0; a < 6.28; a += 0.8) for (const r of [12, 16]) { const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (isInWater(map, x, y) && !opWoonboot(x, y) && WI.waterClearance(map, x, y, 4) >= 1.5) water.push([x, y]); }
}
console.log(`${water.length} wateropstellingen naast woonboten`);
let k = 0;
for (let i = 0; i < water.length && k < 300; i += 3) {
  const a = water[i], b = water[(i * 7 + 11) % water.length];
  const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (d < 40 || d > 400) continue;
  k++;
  const r = R.planBoatTrip(map, a, b, 'sloep');
  if (process.env.DBG && r && r.pts && r.pts.length > 1 && a[0] > -773 && a[0] < -771) console.log(JSON.stringify({ a, b, pts: r.pts.map((p) => p.map(Math.round)), mode: r.mode, keys: Object.keys(r) }));
  if (r && r.pts && r.pts.length > 1) loopt(r.pts, `water ${a.map(Math.round)} naar ${b.map(Math.round)}`);
}
// een doel op de kade bij een woonboot: de route eindigt bij het dichtstbijzijnde water, niet erdoorheen
for (const bt of boten.slice(0, 40)) {
  const cx = bt.pts.reduce((s, p) => s + p[0], 0) / bt.pts.length, cy = bt.pts.reduce((s, p) => s + p[1], 0) / bt.pts.length;
  const start = water.find((w) => Math.hypot(w[0] - cx, w[1] - cy) > 60 && Math.hypot(w[0] - cx, w[1] - cy) < 300);
  if (!start) continue;
  const r = R.planBoatToNearest(map, start, [cx + 25, cy + 25], 'sloep');
  if (r && r.pts && r.pts.length > 1) loopt(r.pts, `kade bij woonboot ${Math.round(cx)},${Math.round(cy)}`);
}
console.log(`${routes} vaarroutes, ${stukken} punten langs de lijn gecontroleerd`);
console.log(fails ? `${fails} fout(en)` : 'ok: geen vaarlijn door een woonboot');
if (!routes) console.log('LET OP: geen enkele route gepland');
process.exit(fails ? 1 : 0);
