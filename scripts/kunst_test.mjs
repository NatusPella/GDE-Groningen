// De kunstwerken (v077-x-kunst): de bouwbibliotheek per soort. Per soort en sub-soort: het aantal driehoeken per niveau van detail (LOD0 300-1.500 gewoon,
// 2.000-8.000 hero; LOD1 en LOD2 binnen het budget), de omhullende doos tegen de opgegeven maten, de sokkel op maaiveld, geen gelijkvlakse overlap (z-fighting),
// deterministisch, en het geheugen per zone. Geen kaart en geen wereld nodig; de plaatsing en de budgetten op de echte rijen staan in scripts/kunst_world_test.mjs.
//   node scripts/kunst_test.mjs
import './node3d.mjs';
const M = await import('../game/js/kunst/kunstmodels.js');
const D = await import('../game/js/kunst/kunstdata.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// Een voorbeeldrij per soort en sub-soort (zonder opties), op een sokkel waar dat past.
const rijen = [];
for (const soort of D.SOORTEN) for (const sub of D.SUBS[soort]) {
  const af = D.defaultAfmeting(soort, sub, soort + sub);
  rijen.push({ id: `t-${soort}-${sub}`, naam: soort + sub, soort, sub, materiaal: soort === 'muur' ? 'kleurig' : 'brons', h: Math.max(1, af.h), b: Math.max(0.8, af.b), sok: D.sokkelHoogte(soort, af.h) });
}
ok(rijen.length >= 30, 'een rij per soort en sub-soort', String(rijen.length));
ok(D.SOORTEN.length === 12, 'twaalf soorten (staand, zittend, ruiter, dier, buste, zuil, fontein, abstract, poort, stele, muur, kinetisch)');
ok(JSON.stringify(M.kunstSoorten().sort()) === JSON.stringify([...D.SOORTEN].sort()), 'elke soort heeft een bouwer');

const tri = (g) => g.attributes.position.count / 3;
function bbox(g) { g.computeBoundingBox(); return g.boundingBox; }

// Gelijkvlakse overlap: twee driehoeken in hetzelfde vlak (binnen 1 mm), naar dezelfde kant gericht, waarvan de zwaartepunten in elkaar liggen, vlak-fouten die flikkeren.
function zFighting(g) {
  const p = g.attributes.position.array, T = p.length / 9;
  const vlakken = new Map();
  for (let t = 0; t < T; t++) {
    const i = t * 9;
    const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue;
    nx /= l; ny /= l; nz /= l;
    const d = nx * p[i] + ny * p[i + 1] + nz * p[i + 2];
    const key = [Math.round(nx * 20), Math.round(ny * 20), Math.round(nz * 20), Math.round(d / 0.002)].join(',');
    const cx = (p[i] + p[i + 3] + p[i + 6]) / 3, cy = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
    (vlakken.get(key) || vlakken.set(key, []).get(key)).push({ t, cx, cy, cz, i, area: l / 2 });
  }
  let fouten = 0;
  const binnen = (px, py, pz, a) => { // is (px,py,pz) binnen driehoek a (3D, zelfde vlak)?
    const i = a.i;
    const A = [p[i], p[i + 1], p[i + 2]], B = [p[i + 3], p[i + 4], p[i + 5]], C = [p[i + 6], p[i + 7], p[i + 8]];
    const v0 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], v1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v2 = [px - A[0], py - A[1], pz - A[2]];
    const dot = (a1, b1) => a1[0] * b1[0] + a1[1] * b1[1] + a1[2] * b1[2];
    const d00 = dot(v0, v0), d01 = dot(v0, v1), d02 = dot(v0, v2), d11 = dot(v1, v1), d12 = dot(v1, v2);
    const inv = 1 / (d00 * d11 - d01 * d01 || 1e-12), u = (d11 * d02 - d01 * d12) * inv, v = (d00 * d12 - d01 * d02) * inv;
    return u > 0.02 && v > 0.02 && u + v < 0.98;
  };
  for (const lijst of vlakken.values()) {
    if (lijst.length < 2 || lijst.length > 400) continue;
    for (let a = 0; a < lijst.length; a++) for (let b = a + 1; b < lijst.length; b++) {
      const x = lijst[a], y = lijst[b];
      if (Math.abs(x.cx - y.cx) + Math.abs(x.cy - y.cy) + Math.abs(x.cz - y.cz) < 1e-5) { fouten++; continue; } // dubbele driehoek
      if (binnen(y.cx, y.cy, y.cz, x) || binnen(x.cx, x.cy, x.cz, y)) fouten++;
    }
  }
  return fouten;
}

// Het geheugen van een geometrie: positie 4 bytes, normaal en kleur 1 byte per component.
const bytes = (g) => g.attributes.position.count * (12 + 3 + 3);

for (const r of rijen) {
  const tag = `${r.soort}/${r.sub}`;
  const per = [0, 1, 2].map((lod) => M.kunstGeometrie(r, lod, false));
  const t = per.map((p) => tri(p.geo));
  const [lo0, lo1, lo2] = D.LOD_DRIEHOEKEN[r.soort];
  ok(t[0] > 0 && t[0] <= D.KUNST_BUDGET.gewoonLod0[1], `${tag}: LOD0 binnen het budget`, String(t[0]));
  ok(t[0] <= lo0 * 1.05, `${tag}: LOD0 binnen het budget van de soort`, `${t[0]} > ${lo0}`);
  ok(t[1] <= lo1 * 1.05 + 40, `${tag}: LOD1 binnen het budget van de soort`, `${t[1]} > ${lo1}`);
  ok(t[2] <= 80, `${tag}: LOD2 is een proxy van ca. 80 driehoeken of minder`, String(t[2]));
  ok(t[1] <= t[0] && t[2] <= t[1] + 12, `${tag}: elk niveau is lichter dan het vorige`, t.join('/'));
  // omhullende doos: hoogte (sokkel + beeld) binnen de toelating, laagste punt op het maaiveld (de sokkel staat op de grond)
  const bb = bbox(per[0].geo), hoog = bb.max.y - bb.min.y;
  const wil = r.sok + r.h;
  if (r.sub !== 'plaat' && r.soort !== 'muur') ok(hoog > wil * 0.55 && hoog < wil * 1.5, `${tag}: de hoogte volgt de opgegeven maat`, `${hoog.toFixed(2)} vs ${wil.toFixed(2)}`);
  ok(Math.abs(bb.min.y) < 0.2, `${tag}: de voet staat op het maaiveld`, bb.min.y.toFixed(2));
  ok(Number.isFinite(bb.max.x) && Number.isFinite(bb.min.z), `${tag}: geen NaN in de geometrie`);
  ok(bb.max.x - bb.min.x < 14 && bb.max.z - bb.min.z < 14, `${tag}: breedte in redelijke maat`);
  const p0 = per[0].geo.attributes.position.array;
  ok(!p0.some((v) => Number.isNaN(v)), `${tag}: geen NaN in de posities`);
  // deterministisch
  const again = M.kunstGeometrie(r, 0, false).geo.attributes.position.array;
  ok(again.length === p0.length && again.every((v, i) => v === p0[i]), `${tag}: deterministisch`);
  // z-fighting
  const zf = zFighting(per[0].geo) + zFighting(per[1].geo);
  ok(zf === 0, `${tag}: geen gelijkvlakse overlap (z-fighting)`, String(zf));
  // geheugen van een beeld op alle drie niveaus
  ok(per.reduce((s, p) => s + bytes(p.geo), 0) < 400 * 1024, `${tag}: geheugen onder 400 kB`, String(per.reduce((s, p) => s + bytes(p.geo), 0)));
  for (const p of per) { p.geo.dispose(); if (p.draai) p.draai.dispose(); }
}

// Heroes: eigen opbouw met meer detail
for (const [soort, sub] of [['staand', 'man'], ['dier', 'paard'], ['abstract', 'bollen'], ['zuil', 'obelisk'], ['zittend', 'zit'], ['buste', 'buste']]) {
  const r = rijen.find((q) => q.soort === soort && q.sub === sub);
  const g = [0, 1, 2].map((lod) => tri(M.kunstGeometrie(r, lod, true).geo));
  ok(g[0] >= 2000 && g[0] <= 8000, `hero ${soort}/${sub}: LOD0 tussen 2.000 en 8.000 driehoeken`, String(g[0]));
  ok(g[1] <= 700, `hero ${soort}/${sub}: LOD1 ongeveer 400 (hooguit 700)`, String(g[1]));
  ok(g[2] <= 80, `hero ${soort}/${sub}: LOD2 ongeveer 80 (hooguit 80)`, String(g[2]));
}
ok(M.kunstHeroIds([{ id: 'a', score: 3 }, { id: 'b', score: 9 }, { id: 'c', score: 5 }], 2).join() === 'b,c', 'de heroes zijn de hoogste scores');

// kinetisch: het draaiende deel is een aparte geometrie
const kin = M.kunstGeometrie(rijen.find((q) => q.soort === 'kinetisch'), 0, false);
ok(kin.draai && tri(kin.draai) > 0, 'kinetisch: het draaiende deel is een aparte geometrie');
ok(!M.kunstGeometrie(rijen.find((q) => q.soort === 'kinetisch'), 2, false).draai, 'kinetisch: het verste niveau staat stil');

// materialen: elk materiaal heeft kleuren, de patina is groen
for (const m of D.MATERIALEN) ok(Array.isArray(D.MATERIAAL_KLEUR[m]) && D.MATERIAAL_KLEUR[m].length === 3, `materiaal ${m} heeft drie kleuren`);
ok(((D.MATERIAAL_KLEUR.patina[0] >> 8) & 255) > ((D.MATERIAAL_KLEUR.patina[0] >> 16) & 255), 'patina is groen');

// indeling
ok(D.classify({ naam: 'Peerd van Ome Loeks', klassen: ['sculptuur'], tags: {} }).soort === 'dier', 'een paard is een dier');
ok(D.classify({ naam: 'Muurschildering Korte Nieuwstraat', klassen: [], tags: {} }).soort === 'muur', 'een muurschildering is een muur');
ok(D.classify({ naam: 'Graaf', klassen: [], tags: {} }).soort !== 'dier', 'Graaf is geen vogel (raaf) maar een naam met woordgrens');
ok(D.isPersoonsNaam('Aletta Jacobs', [], '') && !D.isPersoonsNaam('Peerd van Ome Loeks', [], ''), 'een persoonsnaam wordt herkend, een titel niet');
ok(!/Jacobs|Aletta/.test(D.naamZonderPersoon('staand', { naam: 'Groningen', stad: true }, 53.2194, 6.5665)), 'de naam zonder persoon heeft geen persoonsnaam');
ok(D.naamZonderPersoon('staand', { naam: 'Groningen', stad: true }, 53.2194, 6.5665) === 'Standbeeld in het centrum van Groningen', 'een standbeeld in het centrum heet zo');
ok(D.plaatsVan(53.2194, 6.5665).stad && !D.plaatsVan(53.0067, 7.1921).stad && D.plaatsVan(53.0067, 7.1921).naam === 'Bourtange', 'stad en provincie, de plaats bij de coördinaat');

console.log(`${n - bad}/${n} ok${bad ? ` (${bad} FOUT)` : ''}`);
process.exit(bad ? 1 : 0);
