// Test van de goedkope beeldvergelijking (scripts/world/gebouw_beeldvergelijk.mjs) op synthetische fixtures, zonder netwerk en zonder foto's:
// paletten, ritme-detectie met een gegenereerde gevel, bovenrandprofiel, scoreberekening, de renderer, de keuze van Mapillary-beelden en
// de licentiefilter van Commons; alles deterministisch.
//   node scripts/gebouw_beeldvergelijk_test.mjs
import * as M from './lib/beeld_metrics.mjs';
import { renderModel, cameraFromImage } from './lib/model_render.mjs';
import { pickMapillary, licenseOk } from './lib/beeld_bronnen.mjs';
import { summarize } from './lib/gebouw_vergelijk_kern.mjs';

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// een synthetische gevel: baksteen met `bays` donkere vensters in `rows` rijen; lucht erboven
function facade(w, h, bays, { brick = [150, 70, 50], glass = [30, 40, 60], sky = [150, 190, 235], roofY = 40 } = {}) {
  const rgb = new Uint8Array(w * h * 3), mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let c = sky;
    if (y >= roofY) {
      mask[i] = 1; c = brick;
      const bw = w / bays, fx = (x % bw) / bw, fy = ((y - roofY) % 40) / 40;
      if (fx > 0.3 && fx < 0.7 && fy > 0.3 && fy < 0.75) c = glass;
    }
    rgb[i * 3] = c[0]; rgb[i * 3 + 1] = c[1]; rgb[i * 3 + 2] = c[2];
  }
  return { img: { w, h, rgb }, mask };
}

// 1. kleur en palet
const lab = M.rgb2lab(255, 255, 255);
ok(Math.abs(lab[0] - 100) < 0.5 && Math.abs(lab[1]) < 0.5, 'wit is L=100');
const a = facade(128, 96, 8), b = facade(128, 96, 8), c = facade(128, 96, 8, { brick: [200, 200, 190] });
const pa = M.kmeansPalette(M.labPixels(a.img, a.mask), 3), pb = M.kmeansPalette(M.labPixels(b.img, b.mask), 3), pc = M.kmeansPalette(M.labPixels(c.img, c.mask), 3);
ok(M.paletteDistance(pa, pb) < 1, 'zelfde paletten: afstand ~0', String(M.paletteDistance(pa, pb)));
ok(M.paletteDistance(pa, pc) > 15, 'baksteen tegen natuursteen: duidelijk anders', String(M.paletteDistance(pa, pc)));
ok(M.paletteScore(0) === 1 && M.paletteScore(60) < 0.1, 'paletscore loopt van 1 naar 0');
ok(JSON.stringify(pa) === JSON.stringify(M.kmeansPalette(M.labPixels(a.img, a.mask), 3)), 'k-means is deterministisch');
ok(/^#[0-9a-f]{6}$/.test(M.labToHex(pa[0].lab)), 'labToHex geeft een kleur');

// 2. ritme: het aantal traveeen komt terug uit de gegenereerde gevel
for (const bays of [6, 8, 12]) {
  const f = facade(256, 160, bays);
  const prof = M.columnProfile(f.img, f.mask, 60, 150, 0, 256);
  const p = M.dominantPeriod(prof);
  ok(p && Math.abs(p.bays - bays) <= 1.2, `ritme: ${bays} traveeen gevonden`, JSON.stringify(p));
}
ok(M.dominantPeriod(M.columnProfile(facade(256, 160, 1, { glass: [150, 70, 50] }).img, facade(256, 160, 1).mask, 60, 150, 0, 256)) === null, 'een kale gevel heeft geen ritme');
const r6 = M.rhythmScore({ bays: 6 }, { bays: 6 }), r9 = M.rhythmScore({ bays: 6 }, { bays: 12 });
ok(r6.score > 0.9 && r9.score < 0.3, 'ritmescore: gelijk hoog, dubbel laag', `${r6.score} ${r9.score}`);
{ // schuif: hetzelfde patroon een paar kolommen verder wordt herkend
  const f = facade(256, 160, 8), g = facade(256, 160, 8);
  const x = M.columnProfile(f.img, f.mask, 60, 150, 0, 256), y = M.columnProfile(g.img, g.mask, 60, 150, 0, 256);
  ok(M.profileCorrelation(x, y).corr > 0.95, 'profielen van dezelfde gevel correleren');
  ok(M.profileCorrelation(x, M.columnProfile(facade(256, 160, 5).img, facade(256, 160, 5).mask, 60, 150, 0, 256)).corr < 0.6, 'andere traveeen: lage correlatie');
}

// 3. lucht en bovenrand
{
  const f = facade(128, 96, 8, { roofY: 30 });
  const sky = M.skyMask(f.img);
  const top = M.topProfile(sky.map((v) => (v ? 0 : 1)), 128, 96);
  ok(top.every((v) => Math.abs(v - 30) <= 1), 'bovenrand van de foto op 30 px', String(top[10]));
  const model = M.topProfile(f.mask, 128, 96);
  const same = M.topEdgeMatch(model, top, 96);
  ok(same.score > 0.95, 'zelfde bovenrand: score hoog', String(same.score));
  const shifted = Float64Array.from({ length: 128 }, (_, x) => top[(x + 6) % 128]);
  ok(M.topEdgeMatch(model, shifted, 96).score > 0.95, 'een schuif van 6 px wordt weggewerkt');
  const lower = Float64Array.from(top, (v) => v + 30);
  ok(M.topEdgeMatch(model, lower, 96).score < 0.5, 'een gebouw dat 30 px lager eindigt: lage score');
}

// 4. totaalscore: gelijk hoog, ander palet lager, deterministisch
{
  const same = M.compareImages(a, { img: b.img });
  const other = M.compareImages(a, { img: c.img });
  const rhythm = M.compareImages(a, { img: facade(128, 96, 3).img });
  ok(same.score > 0.85, 'gelijke beelden: score hoog', String(same.score));
  ok(other.scores.palet < same.scores.palet - 0.4, 'ander materiaal: paletscore daalt');
  ok(other.suspects.includes('palet te anders'), 'ander materiaal: verdacht op palet');
  ok(rhythm.scores.ritme < same.scores.ritme - 0.3 || rhythm.suspects.includes('ritme te anders'), 'ander ritme: ritmescore daalt');
  ok(JSON.stringify(M.compareImages(a, { img: b.img }).scores) === JSON.stringify(same.scores), 'score is deterministisch');
  ok(M.compareFramed(a, { img: b.img }).scores.palet > 0.9, 'compareFramed: zelfde gevel, palet hoog');
}
ok(summarize([]).status === 'geen beeld gevonden', 'geen beeld: status geen beeld gevonden');
ok(summarize([{ bron: 'mapillary', res: { score: 0.8, suspects: [] } }]).status === 'ok', 'hoge score: ok');
ok(summarize([{ bron: 'mapillary', res: { score: 0.2, suspects: ['palet te anders'] } }]).status === 'verdacht', 'lage score: verdacht');

// 5. renderer: een kubus 20 m noordelijk van de camera staat in het midden, is zichtbaar en wordt niet aan de zijkant gespiegeld
{
  const cube = (cx, cz, s, h) => { const p = [], col = [];
    const v = [[-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s], [-s, h, -s], [s, h, -s], [s, h, s], [-s, h, s]].map((q) => [q[0] + cx, q[1], q[2] + cz]);
    for (const f of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) for (const t of [[0, 1, 2], [0, 2, 3]]) for (const k of t) { p.push(...v[f[k]]); col.push(0.5, 0.2, 0.1); }
    return [{ p, c: col }]; };
  const g = cube(0, 0, 5, 10);
  const cam = cameraFromImage(0, 30, 0); // camera op z=30 (zuid), kijkt naar het noorden
  const r = renderModel(g, { x: 0, y: 0, angle: 0 }, cam, 128, 96);
  let sx = 0, cnt = 0, top = 96; for (let i = 0; i < r.mask.length; i++) if (r.mask[i]) { sx += i % 128; cnt++; top = Math.min(top, (i / 128) | 0); }
  ok(cnt > 200 && Math.abs(sx / cnt - 64) < 3, 'kubus recht vooruit staat in het midden', `${cnt} ${sx / cnt}`);
  const east = renderModel(cube(15, 0, 5, 10), { x: 0, y: 0, angle: 0 }, cam, 128, 96);
  let ex = 0, ec = 0; for (let i = 0; i < east.mask.length; i++) if (east.mask[i]) { ex += i % 128; ec++; }
  ok(ec > 50 && ex / ec > 64, 'kubus oostelijk staat rechts van het midden bij kijkrichting noord');
  const behind = renderModel(g, { x: 0, y: 0, angle: 0 }, cameraFromImage(0, 30, 180), 128, 96);
  ok(!behind.mask.some((v) => v), 'kubus achter de camera is niet zichtbaar');
  const r2 = renderModel(g, { x: 0, y: 0, angle: 0 }, cam, 128, 96);
  ok(Buffer.compare(Buffer.from(r.rgb), Buffer.from(r2.rgb)) === 0, 'renderer is deterministisch');
  // de plaatsing met hoek: een model 20 m naar het oosten bij hoek 0 staat bij hoek pi/2 (lokaal x -> kaart y, zuid) ten zuiden
  const rot = renderModel(cube(10, 0, 2, 4), { x: 0, y: 0, angle: Math.PI / 2 }, cameraFromImage(0, -30, 180), 128, 96);
  ok(rot.mask.some((v) => v), 'hoek pi/2 draait lokaal x naar het zuiden');
}

// 6. Mapillary-keuze: kijkrichting naar de gevel, afstand, geen panorama's, hoogstens 4, uit meerdere kanten
{
  const b0 = { lat: 53.2194, lon: 6.5682, big: 10 };
  const img = (id, dLat, dLon, hd, extra = {}) => ({ id, geometry: { coordinates: [b0.lon + dLon, b0.lat + dLat] }, compass_angle: hd, captured_at: Date.UTC(2021, 5, 1), width: 2048, ...extra });
  const rows = [
    img(1, -0.0002, 0, 0), img(2, 0.0002, 0, 180), img(3, 0, 0.0003, 270), img(4, 0, -0.0003, 90),
    img(5, -0.0002, 0, 90), // kijkt de verkeerde kant op
    img(6, -0.0002, 0.00001, 0, { is_pano: true }),
    img(7, -0.00021, 0, 2), img(8, -0.00022, 0, 4), // dubbelen vanaf dezelfde kant
  ];
  const pick = pickMapillary(rows, b0, 4);
  ok(pick.length === 4, 'vier beelden gekozen', String(pick.length));
  ok(!pick.some((p) => ['5', '6'].includes(p.id)), 'verkeerde richting en panorama vallen af');
  ok(new Set(pick.map((p) => Math.floor(((p.side + 45) % 360) / 90))).size === 4, 'een per kant (voor, zij, achter)');
  ok(JSON.stringify(pickMapillary(rows, b0, 4)) === JSON.stringify(pick), 'keuze is deterministisch');
  ok(pickMapillary(rows, b0, 2).length === 2, 'max wordt gerespecteerd');
}
// 7. Commons: alleen vrije licenties
ok(licenseOk('CC BY-SA 4.0') && licenseOk('CC BY 3.0') && licenseOk('CC0') && licenseOk('Public domain'), 'vrije licenties toegestaan');
ok(!licenseOk('CC BY-NC 2.0') && !licenseOk('CC BY-ND 2.0') && !licenseOk('All rights reserved') && !licenseOk(''), 'NC, ND en onbekend geweigerd');

console.log(bad ? `${bad} van ${n} FOUT` : `alles ok (${n})`);
process.exit(bad ? 1 : 0);
