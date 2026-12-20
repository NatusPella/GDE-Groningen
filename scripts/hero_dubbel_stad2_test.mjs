// Hero-landmarks: nooit twee modellen op een plek. Weigert dubbele dekking van een pand of plek (middelpunten binnen 15 m, of meer dan
// 50% overlap van de voetafdruk) tussen alle heromodellen (de eerste zeventien en herocity2_*) en de bekende bestaande modellen
// (scripts/lib/hero_bestaande_modellen.json: de hero-branches stad3, erfgoed, steden, provincie, de kits, de hand geplaatste landmarks,
// thuis3d en landmarks3d; vul die lijst aan als een branch gemerged is of er een model bij komt). Controleert ook de koppeling in
// landmarks3d.js: een gebouw met b.model, b.landmark of een naam uit de oude landmarklijst krijgt geen tweede (hero)model.
//   node scripts/hero_dubbel_stad2_test.mjs (naast hero_dubbel_test.mjs, dat op het gebouwregister draait)
import './node3d.mjs';
import fs from 'node:fs';

const REG = await import('../game/js/landmarks/herocity2_registry.js');
const GEO = await import('../game/js/landmarks/herocity2_geom.js');
const HF = await import('../game/js/landmarks/herofootprints.js');
const L3 = await import('../game/js/landmarks3d.js');
const KNOWN = JSON.parse(fs.readFileSync(new URL('./lib/hero_bestaande_modellen.json', import.meta.url), 'utf8')).items;

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const NEAR = 15;
const world = (e) => { const s = e.site, ca = Math.cos(s.angle), sa = Math.sin(s.angle); return s.poly.map(([x, z]) => [s.c[0] + x * ca - z * sa, s.c[1] + x * sa + z * ca]); };

// 1. tegen de bekende bestaande modellen
for (const e of REG.STAD2_ENTRIES) {
  const hit = KNOWN.filter((k) => Math.hypot(k.x - e.site.cen[0], k.y - e.site.cen[1]) < NEAR);
  ok(hit.length === 0, `${e.id}: staat al in een ander model`, hit.map((k) => `${k.src}:${k.name}`).join(', '));
}
// 2. tegen de eerste zeventien (voetafdrukkentabel van heroregistry.js)
for (const e of REG.STAD2_ENTRIES) for (const f of HF.HERO_FOOTPRINTS) ok(Math.hypot(f.x - e.site.c[0], f.y - e.site.c[1]) >= NEAR, `${e.id}: ligt niet op de plek van ${f.key}`);
// 3. onderling: geen twee modellen met middelpunten binnen 15 m of meer dan 50% overlap
const polys = REG.STAD2_ENTRIES.map((e) => ({ e, w: world(e) }));
for (let i = 0; i < polys.length; i++) for (let j = i + 1; j < polys.length; j++) {
  const a = polys[i], b = polys[j];
  const d = Math.hypot(a.e.site.cen[0] - b.e.site.cen[0], a.e.site.cen[1] - b.e.site.cen[1]);
  if (d > 120) continue;
  ok(d >= NEAR || GEO.area(a.w) < 60 || GEO.area(b.w) < 60 ? d >= NEAR : false, `${a.e.id} en ${b.e.id}: middelpunten ${d.toFixed(0)} m uit elkaar`);
  if (d < 100) {
    const j2 = GEO.jaccard(a.w.map((p) => [p[0], p[1]]), b.w.map((p) => [p[0], p[1]]), 1.5);
    const inter = j2 ? j2 * (GEO.area(a.w) + GEO.area(b.w)) / (1 + j2) : 0;
    ok(inter / Math.min(GEO.area(a.w), GEO.area(b.w)) <= 0.5, `${a.e.id} en ${b.e.id}: overlap van de voetafdruk`, `${(inter / Math.min(GEO.area(a.w), GEO.area(b.w)) * 100).toFixed(0)}%`);
  }
}
// 4. de koppeling: een gebouw met een eigen model krijgt geen hero van herocity2
const e0 = REG.STAD2_ENTRIES[0], pts = world(e0);
ok(L3.isHeroBuilding({ pts }) === true, 'een gewoon gebouw op een herocity2-plek krijgt zijn hero');
ok(L3.isHeroBuilding({ pts, model: 'thuis-house-of-groningen' }) === false, 'een gebouw met b.model krijgt geen tweede model');
ok(L3.isHeroBuilding({ pts, name: 'Forum Groningen' }) === false, 'een gebouw met een naam uit de oude landmarklijst krijgt geen herocity2-hero');
ok(L3.isHeroBuilding({ pts, landmark: 'Groninger Museum' }) === false, 'een gebouw met b.landmark krijgt geen herocity2-hero');
console.log(`${REG.STAD2_ENTRIES.length} modellen tegen ${KNOWN.length} bekende modellen en ${HF.HERO_FOOTPRINTS.length} hero-voetafdrukken`);
console.log(`${n - bad}/${n} gelukt, ${bad} mislukt`);
process.exit(bad ? 1 : 0);
