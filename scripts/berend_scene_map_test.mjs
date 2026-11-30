// #1426: de Berend-scène (M01.intro) filmt op de echte kaart bij het Martinikerkhof niet door een gevel of tegen een muur.
// Per ankerrichting (de speler kan uit elke kant aankomen; de scène draait of schuift zelf, fitAnchor met fit.margin): de camera
// staat nooit in of vlak tegen een gebouw, en de lijn van camera naar de spreker snijdt nooit een gebouw. Leest de OSM-tegels
// (data/cache/province, alleen lezen); zonder tegels slaat de test zich over.
//   node scripts/berend_scene_map_test.mjs [--verbose]
import { loadUnits } from './lib/cutscene_data.mjs';
import { provinceDir, loadAround } from './plek_probe.mjs';
import { wgsToWorld, worldToWgs } from '../game/js/rdnew.js';
import { pointInPolygon } from '../game/js/polygon.js';
import { fitAnchor } from '../game/js/cutscript.js';
import { sceneSpec } from '../game/js/cutscenes_akte1.js';

if (!provinceDir()) { console.log('SKIP berend_scene_map_test: geen data/cache/province'); process.exit(0); }
let n = 0, fails = 0;
const ok = (c, naam, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${naam}${info ? ` (${info})` : ''}`); } };
const verbose = process.argv.includes('--verbose');

const START = { x: 223.17, y: -30.52 }; // het Martinikerkhof, de markering van Berend (missions_nieuw.js M01)
const [lat, lon] = worldToWgs(START.x, START.y);
const raw = loadAround(lat, lon, 80);
const buildings = raw.buildings.map((b) => ({ pts: b.g.map(([la, lo]) => wgsToWorld(la, lo)) }));
const dSeg = (px, py, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2));
  return Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py);
};
const inside = (x, y) => buildings.some((b) => pointInPolygon(x, y, b.pts));
const wallDist = (x, y) => { let d = Infinity; for (const b of buildings) for (let i = 0; i + 1 < b.pts.length; i++) d = Math.min(d, dSeg(x, y, b.pts[i], b.pts[i + 1])); return d; };
// de lijn camera -> spreker snijdt een gevel
const cross = (c, s) => {
  for (const b of buildings) for (let i = 0; i + 1 < b.pts.length; i++) {
    const p = b.pts[i], q = b.pts[i + 1];
    const d1 = (q[0] - p[0]) * (c.y - p[1]) - (q[1] - p[1]) * (c.x - p[0]), d2 = (q[0] - p[0]) * (s.y - p[1]) - (q[1] - p[1]) * (s.x - p[0]);
    const e1 = (s.x - c.x) * (p[1] - c.y) - (s.y - c.y) * (p[0] - c.x), e2 = (s.x - c.x) * (q[1] - c.y) - (s.y - c.y) * (q[0] - c.x);
    if (d1 * d2 < 0 && e1 * e2 < 0) return true;
  }
  return false;
};

// de rood-witte slagboom van het issue: op de kaart staat er geen (handmatig gecontroleerd 30-11: alleen paaltjes binnen 70 m) en de dichtgezette wegen van
// roadclosures.js); wie er in beeld een ziet moet dus uit de scene zelf of een andere laag komen. Zo blijft dit meetbaar als de kaart verandert.
import { closureBars } from '../game/js/roadclosures.js';
const nearBars = closureBars().filter((b) => Math.hypot(b.x - START.x, b.y - START.y) < 40);
ok(nearBars.length === 0, 'geen dichtgezette weg (afzetting) binnen 40 m van de scene', nearBars.map((b) => b.id).join(','));

const data = await loadUnits();
const u = [...data.units, ...data.kaleUnits].find((x) => x.id === 'M01.intro');
ok(u && u.scene, 'M01.intro is geladen');
const speakerAt = (s, line) => { const id = Object.keys(u.def.actors).find((k) => (u.def.actors[k].speaker || []).includes(line.speaker)); return id && s.actors[id]; };
const env = { solid: (x, y, z) => z < 14 && inside(x, y) };
const ground = (x, y) => !inside(x, y);
const fitOpts = { ...(sceneSpec('M01.intro').fit || {}), ground };
ok(Array.isArray(fitOpts.radii), 'M01.intro mag naar vrije grond schuiven (fit.radii)');

function score(anchor) {
  let inB = 0, near = 0, blocked = 0, rows = 0;
  for (const l of u.lines) {
    for (const t of [l.at + 0.3, l.at + l.dur / 2, l.at + l.dur - 0.3]) {
      const s = u.scene.sample(t, anchor, env);
      const c = s.camera.position, a = speakerAt(s, l);
      rows++;
      if (inside(c.x, c.y)) inB++;
      else if (wallDist(c.x, c.y) < 0.5) { near++; if (verbose) console.log('  dichtbij', l.speaker, t.toFixed(1), 'cam', c.x.toFixed(1), c.y.toFixed(1), c.z.toFixed(1), 'wand', wallDist(c.x, c.y).toFixed(2), 'shot', s.camera.shotIndex); }
      if (a && cross(c, a)) blocked++;
    }
  }
  return { inB, near, blocked, rows };
}
let worst = 0;
for (let k = 0; k < 12; k += 3) { // vier richtingen (elke 90 graden): een zwaardere zoekactie dan dit kost per richting ruim een minuut
  const raw0 = { x: START.x, y: START.y, facing: k * Math.PI / 6, z: 0 };
  const fitted = fitAnchor(u.scene, raw0, env, fitOpts);
  const sc = score(fitted), s0 = score(raw0);
  if (verbose) console.log(`richting ${k * 30}: zonder fit ${JSON.stringify(s0)}  met fit ${JSON.stringify(sc)}  anker ${fitted.x.toFixed(1)},${fitted.y.toFixed(1)} draai ${(fitted.facing * 180 / Math.PI).toFixed(0)}`);
  ok(sc.inB === 0, `richting ${k * 30}: camera nooit in een gebouw`, `${sc.inB} van ${sc.rows}`);
  ok(sc.near === 0, `richting ${k * 30}: camera nooit binnen 0,5 m van een gevel`, `${sc.near} van ${sc.rows}`);
  ok(sc.blocked === 0, `richting ${k * 30}: geen gevel tussen camera en spreker`, `${sc.blocked} van ${sc.rows}`);
}
console.log(fails ? `berend_scene_map_test: ${fails} van ${n} mislukt` : `berend_scene_map_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
