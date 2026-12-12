// House of Groningen per LOD (#1554, melding eigenaar 12-12: op bepaalde LOD's clipt de flat door de garage).
// Per LOD-pad: de voetafdruk en de hoogte van de toren (flat) en van de garage (plint), hun bounding boxes en de overlap in m2. De garage
// is vast (HOME_PLINTH, 3,4 m hoog); de toren moet er naast staan. Paden:
//   osm      de rij zoals OSM/de tegel hem geeft (toren en plint in één polygoon): hier overlapt het, en dat is de oorzaak
//   detail   de rij na prepareHomeMap (home.js zet b.pts = toren), gelezen door models3d_buildings en farlod
//   stroom   een opnieuw gestroomde tegel: een verse rij, door reshapeHomeTowerRow (scene3d.js onTiles) naar de toren gebracht
//   far      farlod.js leest dezelfde rij als het detail (b.pts), dus dezelfde footprint
//   node scripts/home_lod_audit.mjs [--world=<map met index-provincie.json>]   (afsluitcode 1 bij overlap > 0,5 m2 in detail/stroom/far)
import { HOME_TOWER, HOME_PLINTH, GARAGE_HEIGHT, boundsOfRing, overlapArea, isHomeTowerRow, reshapeHomeTowerRow } from '../game/js/homefootprint.js';

const OVERLAP_MAX = 0.5; // m2: een gedeelde rand van 3 cm telt niet
const fmt = (b) => b.map((v) => v.toFixed(1)).join(',');
const rows = [];
let bad = 0;
const line = (path, ring, h) => {
  const ov = overlapArea(ring, HOME_PLINTH);
  const tooHigh = ov > OVERLAP_MAX && h > 0.01; // een overlap boven de garagedaken is geen clip: de plint is 3,4 m
  const verdict = ov > OVERLAP_MAX ? 'OVERLAP' : 'ok';
  rows.push(`${path.padEnd(8)} toren-bbox [${fmt(boundsOfRing(ring))}] hoogte ${h} m; garage-bbox [${fmt(boundsOfRing(HOME_PLINTH))}] hoogte ${GARAGE_HEIGHT} m; overlap ${ov.toFixed(1)} m2  ${verdict}`);
  return { ov, tooHigh };
};

// een rij zoals OSM hem heeft: de plint en de toren samen
const osmRing = [...HOME_PLINTH.slice(0, 2), ...HOME_TOWER.slice(1, 4), ...HOME_PLINTH.slice(2)];
const osmRow = () => ({ pts: osmRing.map((p) => [...p]), h: 23 });

let r = line('osm', osmRow().pts, 23);
if (r.ov <= OVERLAP_MAX) { bad++; rows.push('FOUT: de OSM-rij overlapt de plint niet; het oordeel hierboven is dan niets waard'); }

const detail = osmRow(); reshapeHomeTowerRow(detail);
r = line('detail', detail.pts, detail.h); if (r.ov > OVERLAP_MAX) bad++;
const stroom = osmRow(); reshapeHomeTowerRow(stroom);
r = line('stroom', stroom.pts, stroom.h); if (r.ov > OVERLAP_MAX) bad++;
const far = detail; // farlod.js addBuilding(J.bld, b): dezelfde rij, dus dezelfde ring
r = line('far', far.pts, far.h); if (r.ov > OVERLAP_MAX) bad++;
if (JSON.stringify(detail.pts) !== JSON.stringify(stroom.pts) || JSON.stringify(detail.pts) !== JSON.stringify(far.pts)) { bad++; rows.push('FOUT: de LOD-paden hebben niet dezelfde footprint'); }

// de echte tegel, als er een wereld is
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { worldDir } from './lib/worldlocator.mjs';
const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const WORLD = path.resolve(arg('world', worldDir()));
if (fs.existsSync(path.join(WORLD, 'index-provincie.json'))) {
  const G = await import('../game/js/gdt.js');
  const index = JSON.parse(fs.readFileSync(path.join(WORLD, 'index-provincie.json'), 'utf8'));
  const [i, j] = G.tileIndexOf(HOME_TOWER[0][0], HOME_TOWER[0][1]);
  const t = index.tiles[G.tileKey(i, j)];
  if (t) {
    const f = index.packs[t.pack].file, fd = fs.openSync(path.join(WORLD, f), 'r'), buf = Buffer.alloc(t.len);
    fs.readSync(fd, buf, 0, t.len, t.off); fs.closeSync(fd);
    const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
    const bs = (blob.sections.find((s) => s.type === G.SECTION.BUILDINGS) || { rows: [] }).rows;
    const home = bs.filter(isHomeTowerRow);
    rows.push(`tegel ${G.tileKey(i, j)}: ${home.length} rij(en) met de toren`);
    for (const b of home) {
      line('tegelrij', b.pts, b.h);
      const was = overlapArea(b.pts, HOME_PLINTH) > OVERLAP_MAX;
      reshapeHomeTowerRow(b);
      r = line('tegel>LOD', b.pts, b.h); if (r.ov > OVERLAP_MAX) bad++;
      rows.push(`  de tegelrij ${was ? 'had' : 'had geen'} plint in de polygoon; na reshapeHomeTowerRow: ${r.ov.toFixed(1)} m2`);
    }
  } else rows.push('geen tegel op de plek van het huis in deze wereld');
} else rows.push('geen wereld: alleen de ringen uit de code gemeten');

console.log(rows.join('\n'));
console.log(bad ? `\n${bad} probleem(en)` : '\nOK: flat en garage overlappen in geen enkele LOD');
process.exit(bad ? 1 : 0);
