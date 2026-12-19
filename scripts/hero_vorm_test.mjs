// Hero-landmarks op hun echte vorm (docs/MODELGATEN-19-12.md, vervolg op scripts/forum_vorm_test.mjs): elk heromodel tegen het complex
// van BAG-panden waar het voor staat (scripts/lib/hero_complex_footprints.json, gemaakt door scripts/world/hero_complex.mjs) en de
// 3D BAG-hoogte. Puur node, geen GPU, geen cache nodig.
//   - bovenaanzicht van niveau 0 en 1 tegen de vereniging van de panden: Jaccard >= 0,9;
//   - de top van niveau 0 binnen 5% van de 3D BAG-top van het complex (hmax - maaiveld) en van realH;
//   - een kleine lijst bekende afwijkingen (SHAPE_KNOWN, HEIGHT_KNOWN) met een reden en een ondergrens: daar mag het niet slechter worden.
//   node scripts/hero_vorm_test.mjs [--verbose]
import './node3d.mjs';
import fs from 'node:fs';

const L = await import('./lib/modelgaten_lib.mjs');
const H = await import('./lib/herotest_lib.mjs');
const verbose = process.argv.includes('--verbose');
let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// Vorm: nog niet op de echte omtrek; de waarde mag niet onder de ondergrens zakken (docs/MODELGATEN-19-12.md, tabel "vorm").
export const SHAPE_KNOWN = {
  martinitoren: { min: 0.86, reason: 'de toren blijft zoals hij is (opdracht): de BAG-omtrek heeft de traptoren en de steunberen als uitstulpingen' },
  martinikerk: { min: 0.74, reason: 'nog een rechthoekig schip met koor; de BAG heeft de kooromgang en de kapellen' },
  hoofdstation: { min: 0.66, reason: 'nog de rechthoek met overkapping; de BAG-omtrek is de stationshal zonder perronkappen' },
  euroborg: { min: 0.81, reason: 'de lange tribunes (#1, #3) uit de handlaag: de hoeken van het stadion staan in de rechthoek' },
  museum: { min: 0.62, reason: 'de paviljoens staan nog als rechthoeken in de omtrek van de handlaag' },
  deraakerk: { min: 0.76, reason: 'nog schip, toren en koor als rechthoeken; de BAG heeft de kruisvorm en de kapellen' },
  korenbeurs: { min: 0.79, reason: 'nog de rechthoek; de BAG-omtrek springt in aan de achterkant' },
  stadsschouwburg: { min: 0.76, reason: 'nog de rechthoek; de BAG-omtrek heeft de toneeltoren en de aanbouwen' },
  peperbus: { min: 0.63, reason: 'nog schip en toren als rechthoeken; de BAG heeft de kruisvorm' },
};
// Hoogte: waar de 3D BAG de echte top mist (een slanke spits valt tussen de laserpunten door).
export const HEIGHT_KNOWN = {
  martinitoren: { h: 97, reason: 'officieel 97 m; de 3D BAG meet 90,2 m, de spits valt tussen de punten' },
  peperbus: { h: 66, reason: 'de slanke torenspits: de 3D BAG meet 56,1 m, de spits zelf valt tussen de punten' },
};

const CX = JSON.parse(fs.readFileSync(new URL('./lib/hero_complex_footprints.json', import.meta.url), 'utf8')).complexes;
const seen = {};
const rows = [];
for (const fp of H.F.HERO_FOOTPRINTS) {
  const entry = H.R.heroEntry(fp.entry);
  seen[fp.entry] = (seen[fp.entry] || 0) + 1;
  const tag = `${fp.entry}${fp.n ? '#' + fp.n : ''}`;
  const cx = CX.filter((c) => c.entry === fp.entry)[seen[fp.entry] - 1];
  ok(!!cx, `${tag}: complex in hero_complex_footprints.json`);
  if (!cx) continue;
  const rings = cx.members.map((m) => L.toLocal(m.pts, fp));
  const known = SHAPE_KNOWN[fp.entry];
  const row = { tag, panden: cx.panden, area: cx.area };
  for (const lod of [0, 1]) {
    const T = L.fromBuilder(H.buildModel(entry, fp, lod).B).P;
    const j = L.planJaccard(T, rings).jaccard;
    row['j' + lod] = j;
    if (known) ok(j >= known.min, `${tag} L${lod}: vorm niet slechter dan bekend (${known.min})`, j.toFixed(3));
    else ok(j >= 0.9, `${tag} L${lod}: bovenaanzicht ~ BAG-complex (Jaccard >= 0,9)`, j.toFixed(3));
    if (lod === 0) {
      const top = L.topOf(T);
      row.top = top;
      const hk = HEIGHT_KNOWN[fp.entry];
      const want = hk ? hk.h : cx.top3d;
      row.want = want;
      if (want != null) ok(Math.abs(top - want) / want <= 0.05, `${tag}: hoogte binnen 5% van ${hk ? 'de bekende hoogte' : 'de 3D BAG'} (${want} m)`, top.toFixed(1));
      ok(Math.abs(top - entry.realH) / entry.realH <= 0.05, `${tag}: hoogte binnen 5% van realH (${entry.realH} m)`, top.toFixed(1));
    }
  }
  rows.push(row);
}
for (const k of Object.keys(SHAPE_KNOWN)) ok(!!H.R.heroEntry(k), `bekende vormafwijking ${k} bestaat`);
for (const k of Object.keys(HEIGHT_KNOWN)) ok(!!H.R.heroEntry(k), `bekende hoogteafwijking ${k} bestaat`);
if (verbose) for (const r of rows) console.log(`${r.tag.padEnd(26)} ${r.panden} pand  J0 ${r.j0.toFixed(3)}  J1 ${r.j1.toFixed(3)}  top ${r.top.toFixed(1)} / ${r.want ?? '-'} m`);
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
