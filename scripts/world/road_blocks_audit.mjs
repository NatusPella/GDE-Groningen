// Blokken op de rijbaan (melding eigenaar 29-11: "random blokken op de weg" in Delfzijl): wat staat er op
// het asfalt dat daar niet hoort? Over de echte wereld (game/world, de gebouwde tegels), zonder stage.
//
//   node scripts/world/road_blocks_audit.mjs [--world <map>] [--list] [--strict] [--json] [--png <bestand>]
//
// Vier bronnen, elk met het oordeel van het spel zelf:
//   townProps   de straatrekwisieten van de profielsteden (stadsplan.js, stadsleven.js): per stad worden alle kandidaten
//               opgelost met de echte roadside en openGround en dan staat de VOETAFDRUK (PROP_FOOTPRINT, gedraaid met de
//               richting van de plek) op de rijbaan of niet. Hier zat de oorzaak: stad_container (6,1 x 2,4 m) stond met
//               zijn lange kant naar de weg en stak 1,5 m de rijbaan op.
//   kitParts    onderdelen van waterplekken en streekplekken na de filters van het spel (propfilter.js)
//   buildings   gebouwen die na misplacedBuilding nog met een flink deel van hun omtrek over de rijbaan liggen: tinyBuildingsOnRoad
//               (tot 40 m2, moet 0) en buildingsOverRoad (rapport: huizen en hallen die de kaart zo tekent)
//   landmarks   landmarkkits op de rijbaan
//
// Een rijbaan: wegen op maaiveld van de autoklassen (geen brug, geen tunnel), breedte uit de tegel.
// Drempels: ZERO telt wat 0 moet zijn; de rest is rapport. Zonder tegels: SKIP.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const A = await import('./world_audit.mjs');
const SP = await import('../../game/js/stadsplan.js');
const { footprintPoints } = SP;
const SPR = await import('../../game/js/stadsprofielen.js');
const OP = await import('../../game/js/ommelandplace.js');
const TP = await import('../../game/js/tileplace.js');
const PF = await import('../../game/js/propfilter.js');
const WP = await import('../../game/js/waterplekken.js');
const SK = await import('../../game/js/streekplekken.js');
const { ringArea } = await import('../../game/js/buildingcap.js');

export const ZERO = ['townPropsOnRoad', 'kitPartsOnRoad', 'landmarksOnRoad', 'tinyBuildingsOnRoad'];
// "Delfzijl en omgeving": het venster van de melding (wereld-xy in m)
export const DELFZIJL_WINDOW = [20500, -15500, 26500, -10500];
export const inWindow = (x, y, w = DELFZIJL_WINDOW) => x >= w[0] && x <= w[2] && y >= w[1] && y <= w[3];

const lineDist = (x, y, P) => {
  let best = Infinity;
  for (let i = 0; i < P.length - 1; i++) {
    const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], L2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - P[i][0]) * dx + (y - P[i][1]) * dy) / L2));
    best = Math.min(best, Math.hypot(P[i][0] + dx * t - x, P[i][1] + dy * t - y));
  }
  return best;
};

// de verste indringing (m) van de voetafdruk op een rijbaan: 0 als hij er geheel naast staat
export function footprintOnRoad(J, spot, half) {
  let deep = 0, road = null;
  for (const [x, y] of footprintPoints(spot, half)) {
    const r = J.onRoad(x, y);
    if (!r) continue;
    const d = (r.width || 4) / 2 - lineDist(x, y, r.pts);
    if (d > deep) { deep = d; road = r; }
  }
  return { deep, road };
}

export function townPropRows(W, J, M, { towns = SPR.TOWN_PROFILES, footprint = SP.PROP_FOOTPRINT } = {}) {
  const rows = [];
  // (zonder spoorindex: de afstand tot het spoor beslist niet over de rijbaan)
  const map = { ...M, countryRails: [], railRoutes: [], railGrid: null, escapeBuilding: (x, y) => [x, y], canWalkOut: () => true };
  for (const t of towns) {
    const plan = SP.planTown(t);
    const dep = { roadKind: TP.roadKind, openGround: OP.openGround, waterGap: TP.waterGap };
    const resolve = (x, y, item) => SP.kerbSpot(map, x, y, item, dep);
    const { placed } = SP.placeAll(plan, resolve);
    for (const p of placed) {
      const half = footprint[p.kind];
      if (!half) continue;
      const { deep, road } = footprintOnRoad(J, p, half);
      rows.push({ town: t.id, kind: p.kind, x: Math.round(p.x), y: Math.round(p.y), a: +p.a.toFixed(2), half, deep: +deep.toFixed(2), onRoad: deep > 0.05, road: road ? road.name || road.cat : null });
    }
  }
  return rows;
}

export async function runBlocks(out) {
  const W = A.loadWorld(out), J = A.judgeWorld(W), M = A.mapShim(W);
  const R = { counts: {}, rows: {}, total: {} };
  const add = (k, row) => { R.counts[k] = (R.counts[k] || 0) + 1; (R.rows[k] || (R.rows[k] = [])).push(row); };
  const tot = (k, n = 1) => { R.total[k] = (R.total[k] || 0) + n; };

  // A. rekwisieten van de profielsteden
  for (const r of townPropRows(W, J, M)) {
    tot('townProps');
    if (r.onRoad) add('townPropsOnRoad', r);
  }
  // B. onderdelen van waterplekken en streekplekken na de filters van het spel
  const wp = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/waterplekken.json'), 'utf8')).plekken;
  for (const p of wp) {
    for (const q of PF.dropWaterParts(WP.partsToWorld(p), M, p)) {
      tot('kitParts');
      if (q.h >= 0.1 && p.t !== 'brug' && p.t !== 'sluis' && p.t !== 'sluisdeur' && p.t !== 'stuw' && p.t !== 'dijk' && p.t !== 'helling' && J.onRoad(q.x, q.z)) add('kitPartsOnRoad', { t: p.t, x: Math.round(q.x), y: Math.round(q.z), w: +q.w.toFixed(1), d: +q.d.toFixed(1), h: +q.h.toFixed(1) });
    }
  }
  const sp = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/streekplekken.json'), 'utf8')).plekken;
  for (const p of sp) {
    const raw = SK.partsToWorld(p);
    const pre = p.t === 'park' ? SK.dropOnRoad(raw, (x, y) => !!J.onRoad(x, y)) : raw;
    for (const q of PF.dropStreekParts(pre, M, p.t)) {
      tot('kitParts');
      if (q.h >= 0.1 && J.onRoad(q.x, q.z)) add('kitPartsOnRoad', { t: p.t, x: Math.round(q.x), y: Math.round(q.z), w: +q.w.toFixed(1), d: +q.d.toFixed(1), h: +q.h.toFixed(1) });
    }
  }
  // C. gebouwen die na de filter van het spel met een flink deel over de rijbaan liggen (rapport: kaartdata)
  for (const b of W.buildingRows) {
    if (!b.pts || b.pts.length < 3 || b.type === 'roof' || b.type === 'houseboat' || PF.misplacedBuilding(M, b)) continue;
    let n = 0, all = 0;
    for (let i = 0; i < b.pts.length; i++) {
      const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length];
      for (let k = 0; k < 4; k++) { all++; if (PF.onGroundRoad(M, a[0] + ((c[0] - a[0]) * k) / 4, a[1] + ((c[1] - a[1]) * k) / 4, -0.5)) n++; }
    }
    tot('buildings');
    if (!b.name && !b.landmark && n / all >= PF.MISPLACED_TINY_SHARE && ringArea(b.pts) <= PF.MISPLACED_TINY_AREA) add('tinyBuildingsOnRoad', { type: b.type, x: Math.round(b.pts[0][0]), y: Math.round(b.pts[0][1]), share: +(n / all).toFixed(2) });
    if (n / all >= 0.25) add('buildingsOverRoad', { type: b.type, name: b.name || null, x: Math.round(b.pts[0][0]), y: Math.round(b.pts[0][1]), share: +(n / all).toFixed(2) });
  }
  // D. landmarkkits
  const lm = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/landmarkkits.json'), 'utf8')).items;
  for (const it of lm) {
    tot('landmarks');
    if (it.k !== 'station' && J.onRoad(it.x, it.y, -2)) add('landmarksOnRoad', { k: it.k, n: it.n, x: Math.round(it.x), y: Math.round(it.y) });
  }
  return R;
}

export function overLimits(R) {
  const bad = [];
  for (const k of ZERO) if ((R.counts[k] || 0) > 0) bad.push(`${k}: ${R.counts[k]} (moet 0 zijn)`);
  return bad;
}

async function main() {
  const args = process.argv.slice(2);
  const wi = args.indexOf('--world');
  const out = wi >= 0 ? path.resolve(args[wi + 1]) : worldDir();
  if (!fs.existsSync(path.join(out, 'index-provincie.json'))) { console.log('SKIP geen game/world met de provinciegegevens'); return; }
  const R = await runBlocks(out);
  if (args.includes('--json')) { console.log(JSON.stringify(R)); return; }
  console.log('geteld: ' + Object.entries(R.total).map(([k, v]) => `${k} ${v}`).join(', '));
  for (const [k, rows] of Object.entries(R.rows)) {
    const here = rows.filter((r) => inWindow(r.x, r.y));
    console.log(`${k.padEnd(20)} ${String(rows.length).padStart(6)}  (Delfzijl en omgeving: ${here.length})`);
    if (args.includes('--list')) for (const r of here.slice(0, 60)) console.log('   ' + JSON.stringify(r));
  }
  if (args.includes('--strict')) {
    const bad = overLimits(R);
    for (const m of bad) console.log('TE VEEL ' + m);
    if (bad.length) process.exit(1);
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
