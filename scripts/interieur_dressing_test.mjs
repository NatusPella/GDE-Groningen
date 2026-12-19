// Interieurs levendig en gedetailleerd (#1150, eigenaar 19-12): de aankleding van interiordressing.js op minstens 200 interieurs per soort.
//   dichtheid   per soort ligt de mediaan van de kleine dingen (borden, glazen, kussens, pannen, kassa, prijskaartjes, kaarsen, kranten)
//               binnen een band, en Laag < Middel < Hoog (Instellingen: Interieurdetail)
//   budget      met Hoog blijft elk interieur binnen MAX_TRIANGLES en drie groepen (één mesh, drie draw calls: ADR 0078); de aankleding
//               voegt geen mesh, materiaal of licht toe (ze zit in dezelfde geometrie)
//   veilig      de aankleding verandert de indeling niet (de loop, de audit en Samen spelen blijven gelijk), niets op de vloer staat in de
//               vrije zone van een deur of op een bordes of in een meubel, alles binnen de hal; deterministisch uit de seed
// Draai: node scripts/interieur_dressing_test.mjs [--per-soort=200] [--verbose]   (zonder GPU en zonder Electron)
import './node3d.mjs';
const D = await import('../game/js/interiordressing.js');
const B3 = await import('../game/js/interiorbuild3d.js');
const A = await import('../game/js/interioraudit.js');
const { facadeWindows, rectOf } = await import('../game/js/interiorlayout.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const { KIND_IDS, KINDS } = await import('../game/js/interiorkinds.js');
const { sampleCases } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };
const verbose = process.argv.includes('--verbose');
const PER = Number((process.argv.find((a) => a.startsWith('--per-soort=')) || '').split('=')[1]) || 200;
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const meet = (a, b) => a.u0 < b.u1 - 1e-3 && a.u1 > b.u0 + 1e-3 && a.v0 < b.v1 - 1e-3 && a.v1 > b.v0 + 1e-3;

// de onderkant van de band per soort: de mediaan bij Middel (gemeten 19-12, ruim eronder)
const BAND = { winkel: 12, horeca: 30, kantoor: 10, woning: 12, kerk: 8, station: 5, bibliotheek: 8, garage: 1, publiek: 4 };
ok(KIND_IDS.every((k) => BAND[k] !== undefined), 'elke soort heeft een band');
ok(D.DETAIL_LEVELS.join() === 'laag,middel,hoog' && D.DETAIL.laag.max < D.DETAIL.middel.max && D.DETAIL.middel.max < D.DETAIL.hoog.max, 'drie standen, oplopend');

const cases = sampleCases(KIND_IDS, KINDS, PER, mulberry32(20261219));
const per = {};
let geoBuilt = 0;
for (const c of cases) {
  const plan = planInterior(c.b, { spot: c.spot });
  if (!plan.ok) continue;
  const r = per[c.kind] || (per[c.kind] = { n: 0, laag: [], middel: [], hoog: [], tri: [], triLaag: [], tags: {}, geo: 0 });
  r.n++;
  const L = plan.layout, before = JSON.stringify(L);
  const wins = facadeWindows(plan.hall, plan.door, plan.windows, plan.doorC);
  const ctx = (detail) => ({ kind: plan.kind, sub: plan.sub, seed: plan.seed, era: plan.era, detail, wins });
  const lists = {};
  for (const d of D.DETAIL_LEVELS) { lists[d] = D.dressLayout(L, ctx(d)); r[d].push(lists[d].length); }
  for (const [t, k] of Object.entries(D.dressingCounts(lists.hoog))) r.tags[t] = (r.tags[t] || 0) + k;
  ok(JSON.stringify(L) === before, `${c.kind}/${c.sub}: de aankleding verandert de indeling niet`);
  ok(JSON.stringify(D.dressLayout(L, ctx('hoog'))) === JSON.stringify(lists.hoog), `${c.kind}/${c.sub}: deterministisch (Samen spelen)`);
  ok(lists.hoog.length <= D.DETAIL.hoog.max, `${c.kind}/${c.sub}: hooguit ${D.DETAIL.hoog.max} kleine dingen per verdieping`, String(lists.hoog.length));
  // binnen de hal, en wat op de vloer staat niet in een deurzone, op een bordes of in een meubel
  const zones = [...A.doorZones(L).map((d) => d.zone), ...A.landingZones(L).map((l) => l.zone)], solids = [...L.walls, ...L.items.filter((i) => i.solid).map(rectOf)];
  for (const d of lists.hoog) {
    const H = L.hall;
    if (d.u0 < H.u0 - 0.05 || d.u1 > H.u1 + 0.05 || d.v0 < H.v0 - 0.05 || d.v1 > H.v1 + 0.05) { ok(false, `${c.kind}/${c.sub}: ${d.tag} binnen de hal`); break; }
    if (d.y0 > 0.05 || d.y1 - d.y0 < 0.05) continue; // op een meubel, of plat (een kleed)
    if (zones.some((z) => meet(d, z))) { ok(false, `${c.kind}/${c.sub}: ${d.tag} op de vloer in een deurzone of op een bordes`); break; }
    if (solids.some((q) => meet(d, q))) { ok(false, `${c.kind}/${c.sub}: ${d.tag} op de vloer in een meubel of muur`); break; }
  }
  // de geometrie met Hoog en met Laag, voor een deel van de steekproef (bouwen kost meer dan plannen)
  if (r.geo < 25) {
    r.geo++; geoBuilt++;
    const hi = B3.buildInteriorGeometry(plan, 0, { x: 0, y: 0 }, { detail: 'hoog' }), lo = B3.buildInteriorGeometry(plan, 0, { x: 0, y: 0 }, { detail: 'laag' });
    ok(hi.triangles <= B3.MAX_TRIANGLES, `${c.kind}/${c.sub} ${c.w.toFixed(0)}x${c.d.toFixed(0)}: Hoog binnen ${B3.MAX_TRIANGLES} driehoeken`, String(hi.triangles));
    ok(hi.geometry.groups.length <= 3, `${c.kind}/${c.sub}: een geometrie met hooguit drie groepen (drie draw calls)`, String(hi.geometry.groups.length));
    ok(lo.triangles <= hi.triangles, `${c.kind}/${c.sub}: Laag is niet zwaarder dan Hoog`, `${lo.triangles} > ${hi.triangles}`);
    r.tri.push(hi.triangles); r.triLaag.push(lo.triangles);
    hi.geometry.dispose(); lo.geometry.dispose();
  }
}
for (const [kind, r] of Object.entries(per)) {
  ok(r.n >= PER * 0.6, `${kind}: genoeg interieurs`, String(r.n));
  const [l, m, h] = [med(r.laag), med(r.middel), med(r.hoog)];
  ok(m >= BAND[kind], `${kind}: levendig genoeg bij Middel (mediaan ${m} kleine dingen, band vanaf ${BAND[kind]})`);
  ok(l <= m && m <= h && (l < h || h === 0), `${kind}: Laag < Middel < Hoog`, `${l}, ${m}, ${h}`);
}
ok(geoBuilt >= 200, 'genoeg geometrie gebouwd', String(geoBuilt));
// geen nieuw itemtype: de aankleding is geen item van de indeling (de lijst van te tekenen types blijft gelijk)
ok(B3.DRAWN_TYPES.length === (await import('../game/js/interiorlayout.js')).ITEM_TYPES.length, 'geen nieuwe meubeltypes nodig');

if (verbose) {
  console.log('soort        n    laag  middel  hoog   driehoeken (Laag, Hoog, mediaan)   meest');
  for (const [k, r] of Object.entries(per)) console.log(`${k.padEnd(12)} ${String(r.n).padStart(3)}  ${String(med(r.laag)).padStart(4)}  ${String(med(r.middel)).padStart(6)}  ${String(med(r.hoog)).padStart(4)}   ${String(med(r.triLaag)).padStart(6)} ${String(med(r.tri)).padStart(6)}   ${Object.entries(r.tags).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t).join(', ')}`);
}
console.log(bad ? `interieur_dressing_test: ${bad} van ${n} mislukt` : `interieur_dressing_test: ${n} controles ok (${Object.values(per).reduce((s, r) => s + r.n, 0)} interieurs, ${geoBuilt} gebouwd)`);
process.exit(bad ? 1 : 0);
