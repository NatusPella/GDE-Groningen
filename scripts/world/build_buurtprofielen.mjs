// Derives game/data/buurtprofielen.json from the CBS Wijk- en Buurtkaart pages (scripts/world/fetch_cbs_buurten.mjs).
// Only aggregated figures per buurt (no individual data). Per buurt: world-frame centroid, area radius, a simplified outline,
// and compact classes (age shares, households, cars, urbanity, price class, distances, businesses). Unknown (CBS -99997 etc.) = null.
// Usage: node scripts/world/build_buurtprofielen.mjs <cache dir> [out file]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
const dir = process.argv[2];
const out = process.argv[3] || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../game/data/buurtprofielen.json');
if (!dir) { console.error('usage: build_buurtprofielen.mjs <cache dir> [out]'); process.exit(1); }
const num = (v) => (typeof v === 'number' && v > -99990 ? v : null);
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
const ri = (v) => (v == null ? null : Math.round(v));
// Douglas-Peucker on world metres
function simplify(pts, tol) {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b]; const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const area = (r) => { let s = 0; for (let i = 0, n = r.length; i < n; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % n]; s += x1 * y2 - x2 * y1; } return s / 2; };
const rows = [];
for (const f of fs.readdirSync(dir).filter((x) => x.startsWith('buurten_')).sort()) {
  for (const ft of JSON.parse(fs.readFileSync(path.join(dir, f))).features) {
    const p = ft.properties;
    const polys = ft.geometry.type === 'MultiPolygon' ? ft.geometry.coordinates : [ft.geometry.coordinates];
    // largest outer ring in world metres
    let best = null, ba = 0, tot = 0;
    for (const poly of polys) {
      const ring = poly[0].map(([lon, lat]) => wgsToWorld(lat, lon));
      const a = Math.abs(area(ring)); tot += a; if (a > ba) { ba = a; best = ring; }
    }
    if (!best) continue;
    const sim = simplify(best, 30).map(([x, y]) => [Math.round(x), Math.round(y)]);
    // area centroid of the largest ring
    let cx = 0, cy = 0, A = 0;
    for (let i = 0, n = best.length; i < n; i++) { const [x1, y1] = best[i], [x2, y2] = best[(i + 1) % n]; const c = x1 * y2 - x2 * y1; A += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c; }
    A /= 2; if (Math.abs(A) < 1) continue; cx /= 6 * A; cy /= 6 * A;
    const land = num(p.oppervlakte_land_in_ha);
    const inw = num(p.aantal_inwoners);
    const stu = (num(p.aantal_studenten_wo) || 0) + (num(p.aantal_studenten_hbo) || 0) + (num(p.aantal_studenten_mbo) || 0);
    const wv = num(p.gemiddelde_woningwaarde); // x 1000 euro; only kept as a class
    rows.push({
      c: p.buurtcode.replace('BU', ''), n: p.buurtnaam, g: p.gemeentenaam,
      x: Math.round(cx), y: Math.round(cy), r: Math.round(Math.sqrt(tot / Math.PI)),
      i: ri(inw), h: ri(num(p.aantal_huishoudens)),
      d: ri(num(p.bevolkingsdichtheid_inwoners_per_km2)),
      a: [num(p.percentage_personen_0_tot_15_jaar), num(p.percentage_personen_15_tot_25_jaar), num(p.percentage_personen_25_tot_45_jaar), num(p.percentage_personen_45_tot_65_jaar), num(p.percentage_personen_65_jaar_en_ouder)].map(ri),
      hs: r1(num(p.gemiddelde_huishoudsgrootte)), e1: ri(num(p.percentage_eenpersoonshuishoudens)), hk: ri(num(p.percentage_huishoudens_met_kinderen)),
      car: r1(num(p.personenautos_per_huishouden)),
      st: ri(num(p.stedelijkheid_adressen_per_km2)), // CBS class 1 (zeer sterk stedelijk) .. 5 (niet stedelijk)
      w: wv == null ? null : wv < 220 ? 1 : wv < 300 ? 2 : wv < 380 ? 3 : wv < 480 ? 4 : 5, // price class only
      stu: inw ? ri((100 * stu) / inw) : null,
      ds: r1(num(p.grote_supermarkt_gemiddelde_afstand_in_km)), dsc: r1(num(p.basisonderwijs_gemiddelde_afstand_in_km)),
      dh: r1(num(p.cafe_gemiddelde_afstand_in_km)), dov: r1(num(p.treinstation_gemiddelde_afstand_in_km)),
      bz: ri(num(p.aantal_bedrijfsvestigingen)), bh: ri(num(p.aantal_bedrijven_handel_en_horeca)),
      o: sim.flat(),
    });
  }
}
// delta-encode the outlines to stay small: first point absolute, the rest relative
for (const r of rows) { const o = r.o; for (let k = o.length - 1; k >= 2; k--) o[k] -= o[k - 2]; }
const data = {
  bron: 'CBS Wijk- en Buurtkaart 2024 via PDOK (CC BY 4.0); alleen geaggregeerde cijfers per buurt',
  jaar: 2024, kader: 'rd-new-wereld', n: rows.length,
  kolommen: 'c code, n naam, g gemeente, x y middelpunt (m), r straal (m), i inwoners, h huishoudens, d dichtheid/km2, a leeftijd% [0-15,15-25,25-45,45-65,65+], hs huishoudgrootte, e1 % eenpersoons, hk % met kinderen, car auto per huishouden, st stedelijkheid 1..5, w woningwaardeklasse 1..5, stu studenten % van inwoners, ds/dsc/dh/dov km tot supermarkt/school/cafe/station, bz bedrijven, bh handel en horeca, o omtrek (delta, m)',
  buurten: rows,
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(data));
console.log(rows.length, 'buurten', (fs.statSync(out).size / 1024).toFixed(0), 'kB', (zlib.gzipSync(fs.readFileSync(out)).length / 1024).toFixed(0), 'kB gz');
