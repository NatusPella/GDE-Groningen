// Kwaliteitsnorm voor modellen dichtbij (29-11): dieren (driehoeken dichtbij per register-dier, pakketmodellen voor koe en paard op
// de weide), de props van de Grote Markt (terrasstel, kramen, bank, afvalbak, fietsenrek) en het merkenverbod in de nieuwe bestanden.
//   node scripts/modelquality_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const NORM = await import('../game/js/modelquality.js');
const { auditAnimals } = await import('./animal_quality_audit.mjs');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

// dieren: elk dier haalt zijn norm, behalve de bekende schuld (die mag alleen korter worden)
const rows = await auditAnimals();
for (const r of rows) {
  if (r.fout) { ok(false, `${r.id}: ${r.fout}`); continue; }
  if (/^vis$/.test(r.id)) continue;   // de visboekvissen zijn pakketmodellen die apart geladen worden
  const debt = NORM.ANIMAL_DEBT.includes(r.id);
  ok(debt ? r.tris < r.min : r.tris >= r.min, `${r.id}: ${r.tris} driehoeken dichtbij (norm ${r.min}${debt ? ', bekende schuld' : ''})`);
}
ok(NORM.ANIMAL_DEBT.length <= 3, 'de schuldlijst groeit niet');
const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
ok(byId.koe.tris >= 2000 && byId.paard.tris >= 2000, `koe en paard op de weide uit het pakket (${byId.koe.tris} en ${byId.paard.tris} driehoeken, voorheen 1450 en 1180)`);

// de kudde ver weg: een gebakken lichte geometrie in het pakketmodel (countryside.js herdTemplateGeometry)
{
  const CS = await import('../game/js/countryside.js');
  const AM = await import('../game/js/animalmodels.js');
  for (const [key, id] of [['P:koe:1', 'koe'], ['P:paard:0.72', 'paard'], ['P:paard_wit:1', 'paard_wit'], ['P:ezel:1', 'ezel']]) {
    const t = CS.herdTemplateGeometry(key), g = t.geo;
    g.computeBoundingBox(); const b = g.boundingBox;
    ok(g.attributes.color && g.attributes.position.array.every(Number.isFinite), `${key}: eindige kudde-geometrie met kleur`);
    ok(b.min.y > -0.15 && b.min.y < 0.2 && b.max.y > 0.8 && b.max.y < 2.6, `${key}: voeten op de grond en een dier van ${b.max.y.toFixed(2)} m`);
    ok((b.max.x - b.min.x) > 1.0 && (b.max.x - b.min.x) > (b.max.z - b.min.z), `${key}: lengte ${(b.max.x - b.min.x).toFixed(2)} m, kijkt langs x`);
    ok(AM.animalModelTris(id)[2] < AM.animalModelTris(id)[0] * 0.5, `${id}: het verre niveau heeft minder dan de helft van de driehoeken`);
  }
}

// props: de prototypes van cityprops.js halen de norm per soort
{
  const CP = await import('../game/js/cityprops.js');
  const P = CP.cityPropProtos();
  const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const min = NORM.PROP_NEAR_MIN;
  ok(tri(P.table) >= min.tafel, `terrastafel ${tri(P.table)} driehoeken (norm ${min.tafel})`);
  for (const [i, g] of P.chairs.entries()) ok(tri(g) >= min.stoel, `terrasstoel ${i}: ${tri(g)} driehoeken (norm ${min.stoel})`);
  for (const [i, g] of P.parasols.entries()) ok(tri(g) >= min.parasol, `parasol ${i}: ${tri(g)} driehoeken (norm ${min.parasol})`);
  for (const [i, g] of P.stalls.entries()) ok(tri(g) >= min.kraam, `marktkraam ${i}: ${tri(g)} driehoeken (norm ${min.kraam})`);
  ok(tri(P.bench) >= min.bank && tri(P.bin) >= min.prullenbak && P.rails.every((g) => tri(g) >= min.fietsrek), 'bank, afvalbak en fietsenrek halen de norm');
  ok(new Set(P.stalls.map(tri)).size === 6, 'zes verschillende kramen (groente, kaas, vis, bloemen, worst, ontbijtkoek)');
  // instancing: een geometrie per soort (de cel voegt ze samen), geen geometrie per stuk
  ok(P.chairs.length === 3 && P.parasols.length === 4 && P.stalls.length === 6, 'een gedeelde geometrie per kleur of soort');
  for (const g of [P.table, ...P.chairs, ...P.parasols, ...P.stalls]) { g.computeBoundingBox(); ok(g.attributes.position.array.every(Number.isFinite) && g.boundingBox.min.y > -0.05, 'eindig en op de grond'); }
  g0: { const g = P.chairs[0]; g.computeBoundingBox(); const b = g.boundingBox; ok(b.max.y > 0.85 && b.max.y < 1.0 && b.max.x - b.min.x < 0.6, `stoel ${(b.max.y).toFixed(2)} m hoog en smal genoeg voor het terras`); }
  { const g = P.parasols[0]; g.computeBoundingBox(); ok(g.boundingBox.max.y > 2.3 && g.boundingBox.max.x - g.boundingBox.min.x < 3.2, 'parasol van 3 m'); }
}

// geen merknamen in de nieuwe bestanden
for (const f of ['game/js/marketprops.js', 'game/js/trainpassengers.js', 'game/js/modelquality.js']) {
  const src = fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  ok(!/\b(heineken|grolsch|coca|pepsi|nike|adidas|albert heijn|jumbo|ikea|mcdonald|starbucks|nokia|apple)\b/i.test(src), `${f}: geen merknaam`);
}
console.log(`${n - fails}/${n} modelquality ok`);
process.exit(fails ? 1 : 0);
