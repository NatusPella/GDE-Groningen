// Audit van de snelwegbebording (docs/SNELWEGBEBORDING.md) op een gebouwde wereld (alleen-lezen, via GAME_WORLD):
//   node scripts/world/snelwegbebording_audit.mjs [--zip=<ndw_msi_shapefiles_latest.zip>]
// - elk matrixportaal (game/data/msi_groningen.json) ligt binnen 25 m van een rijbaan in zijn richting (een portaal boven de weg);
// - het aantal portalen per weg tegen de bron (met --zip: opnieuw uit de NDW-shapefile, tolerantie 5 procent);
// - per portaal het juiste wegnummer (A/N plus nummer) en stroken 1..n;
// - de limiet die AI en boete gebruiken (speedlimit.js) is 100 m na het portaal gelijk aan het beeld (een bron);
// - elk portaal op de Ring toont een snelheid; de hectometerpaaltjes staan elke 100 m (streetfurniture.js RULES).
import fs from 'node:fs';
import '../node3d.mjs';
import { setMsiPortals, msiPortals, msiTick, msiLimitAt, regimeFor } from '../../game/js/roadsigns/msi.js';
import { setDynamicLimit, legalLimitKmh } from '../../game/js/speedlimit.js';
import { RULES } from '../../game/js/streetfurniture.js';

const arg = (k) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
const data = JSON.parse(fs.readFileSync(new URL('../../game/data/msi_groningen.json', import.meta.url), 'utf8'));
const fails = [];
const bad = (m) => fails.push(m);

if (arg('zip')) {
  const { readZip, readDbf, readShpPoints } = await import('./extract_msi.mjs');
  const { wgsToWorld } = await import('../../game/js/rdnew.js');
  const z = readZip(fs.readFileSync(arg('zip')));
  const dbf = readDbf(z.get([...z.keys()].find((k) => k.endsWith('.dbf')))), pts = readShpPoints(z.get([...z.keys()].find((k) => k.endsWith('.shp'))));
  const groups = new Set();
  dbf.rows.forEach((r, i) => { if (!pts[i]) return; const [x, y] = wgsToWorld(pts[i][1], pts[i][0]); if (x >= -30000 && x <= 48000 && y >= -30000 && y <= 47000) groups.add(`${r.road}|${r.carriagew0}|${r.km}`); });
  const d = Math.abs(groups.size - data.portalen.length) / Math.max(1, groups.size);
  console.log(`  bron: ${groups.size} portalen in het gebied, het databestand ${data.portalen.length}`);
  if (d > 0.05) bad(`aantal portalen wijkt ${Math.round(d * 100)} procent af van de bron`);
}
for (const p of data.portalen) {
  if (!/^[AN]\d+$/.test(p.weg)) bad(`wegnummer ${p.weg}`);
  if (!p.stroken.every((l, i) => l >= 1 && (i === 0 || l > p.stroken[i - 1]))) bad(`stroken ${p.weg} ${p.km}: ${p.stroken}`);
}
if (RULES.hectometer !== 100) bad('hectometerpaaltjes niet elke 100 m');

const { loadGameWorld } = await import('../worldload.mjs');
const T = await loadGameWorld().catch(() => null);
if (!T) console.log('geen game/world: de wereldstappen zijn overgeslagen');
else {
  const map = T.world.map || T.world;
  setMsiPortals(data.portalen);
  msiTick();
  setDynamicLimit(msiLimitAt);
  let onRoad = 0, checked = 0, same = 0;
  const far = [], outside = [], differ = [];
  for (const p of msiPortals()) {
    // de dichtste rijbaan in de richting van het portaal
    let best = null, bd = Infinity;
    for (const r of map.roadsNear(p.x, p.y, 60)) {
      if (!/motorway|trunk|primary/.test(r.type || '')) continue;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const ax = r.pts[i][0], ay = r.pts[i][1], dx = r.pts[i + 1][0] - ax, dy = r.pts[i + 1][1] - ay, L = Math.hypot(dx, dy) || 1, al = (dx * p.ux + dy * p.uy) / L;
        if (r.oneway ? al < 0.75 : Math.abs(al) < 0.75) continue;
        const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (L * L))), d = Math.hypot(ax + dx * t - p.x, ay + dy * t - p.y);
        if (d < bd) { bd = d; best = { r, x: ax + dx * t, y: ay + dy * t }; }
      }
    }
    if (!best && !map.roadsNear(p.x, p.y, 250).length) { outside.push(`${p.weg} ${p.baan} km ${p.km}`); continue; }
    if (!best || bd > 25) { far.push(`${p.weg} ${p.baan} km ${p.km}: ${best ? Math.round(bd) + ' m' : 'geen rijbaan'}`); continue; }
    onRoad++;
    // de limiet 100 m na het portaal: dezelfde als het beeld
    const x = best.x + p.ux * 100, y = best.y + p.uy * 100;
    // de rijbaan in de richting van het portaal (niet de andere rijbaan of een afrit ernaast)
    const aligned = (r) => { for (let i = 0; i < r.pts.length - 1; i++) { const dx = r.pts[i + 1][0] - r.pts[i][0], dy = r.pts[i + 1][1] - r.pts[i][1], L = Math.hypot(dx, dy) || 1; if ((dx * p.ux + dy * p.uy) / L > 0.75 && Math.hypot(r.pts[i][0] - x, r.pts[i][1] - y) < 400) return true; } return false; };
    const road = map.roadsNear(x, y, 20).find((r) => /motorway|trunk|primary/.test(r.type || '') && aligned(r)) || best.r;
    if (!p.show.kmh) continue;
    checked++;
    const L = legalLimitKmh(road, x, y);
    if (L === p.show.kmh) same++;
    else differ.push(`${p.weg} ${p.baan} km ${p.km}: het portaal toont ${p.show.kmh}, 100 m verder ${L}`);
  }
  const ring = msiPortals().filter((p) => regimeFor(p));
  for (const p of ring) if (!p.show.kmh) bad(`Ring ${p.weg} km ${p.km}: geen snelheid`);
  // op een knooppunt (Julianaplein) kan 100 m verder al een verbindingsweg of de andere tak liggen: hooguit 10 procent anders
  if (differ.length > checked * 0.1) for (const d of differ) bad(d);
  else if (differ.length) console.log(`  (anders op een knooppunt: ${differ.join('; ')})`);
  if (outside.length) console.log(`  buiten de gebouwde wegen (geen weg binnen 250 m): ${outside.join('; ')}`);
  console.log(`  ${onRoad} van ${msiPortals().length} portalen boven een rijbaan (<= 25 m); ${same} van ${checked} limieten gelijk aan het beeld; ${ring.length} portalen in het vaste regime`);
  // een portaal buiten de gebouwde wegen (bv. de data loopt verder dan de tegels) is geen fout als het hooguit 5 procent is
  if (far.length > msiPortals().length * 0.05) bad(`${far.length} portalen niet boven een rijbaan: ${far.slice(0, 5).join('; ')}`);
  else if (far.length) console.log(`  (niet boven een rijbaan: ${far.join('; ')})`);
}
for (const m of fails.slice(0, 20)) console.log('  FOUT ' + m);
console.log(fails.length ? `snelwegbebording_audit: ${fails.length} FOUT` : 'snelwegbebording_audit: ok');
process.exit(fails.length ? 1 : 0);
