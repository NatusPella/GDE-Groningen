// Hero-landmarks: het geheugen in het slechtste geval (docs/LANDMARKS-GEHEUGEN.md). Niet de ruwe som van alle modellen telt (die groeit met elk model: bij 650 modellen
// ruim 1,5 GB als alles tegelijk gebouwd was) maar wat er TEGELIJK resident is: de bouwcache met zijn regels (hooguit 4 x niveau 0, hooguit 20 x niveau 1 binnen 1,5 km,
// silhouetten, verre niveaus). Dit script rekent het uit met de echte regels van herolod.js (allowHero0, evictHero0, nearestHero1, residentBytes):
//   1. de absolute bovengrens (alle modellen op hun zwaarst);
//   2. een simulatie: een wereld van N = 700 modellen (alle groepen van alle branches, parametrisch) met willekeurige maten en een dichte kern, een camera die erdoor rijdt, per stap de
//      resident-set volgens de regels, het maximum over de rit;
//   3. de eigen modellen van deze branch: hun gemeten maten (herotest_lib.mjs).
// De groepen van de andere branches zijn een SCHATTING (aantal uit hun docs, maten: de grenzen van ADR 0077); de merge-agent meet ze met de echte bouwers (zie het doc).
//   node scripts/hero_geheugen_test.mjs
import * as LOD from '../game/js/landmarks/herolod.js';
import { instances, buildModel } from './lib/herotest_lib.mjs';

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };
const MB = 1048576;
const GROUPS = [ // aantal modellen per groep (docs van de branches, 19-12); erfgoed en stations: aanname
  { naam: 'de eerste zeventien', n: 17 }, { naam: 'stad 2', n: 212 }, { naam: 'steden', n: 224 }, { naam: 'provincie', n: 90 },
  { naam: 'stad 3', n: 6 }, { naam: 'erfgoed (aanname)', n: 100 }, { naam: 'stations (aanname)', n: 60 },
];
const N = GROUPS.reduce((s, g) => s + g.n, 0);

// 1. de absolute bovengrens: alle modellen op hun zwaarst (niveau 0: 60.000, niveau 1: 6.500), zoveel als de regels toelaten
{
  const l0 = new Array(N).fill(60000), l1 = new Array(N).fill(6500);
  const b = LOD.residentBytes({ l0, l1, sil: N, far: N });
  ok(b <= LOD.BYTES_BUDGET, `bovengrens: ${LOD.MAX_RESIDENT0} x 60.000 + ${LOD.MAX_HERO1} x 6.500 + ${LOD.MAX_SIL} silhouetten + ${N} verre niveaus <= ${LOD.BYTES_BUDGET / MB} MB`, (b / MB).toFixed(1) + ' MB');
  const raw = N * (60000 + 6500 + 800 + 60) * LOD.BYTES_PER_TRI;
  console.log(`ruwe som als alle ${N} modellen op hun zwaarst tegelijk gebouwd waren: ${(raw / MB).toFixed(0)} MB (geen budget); de resident-bovengrens: ${(b / MB).toFixed(1)} MB`);
  ok(raw > 10 * b, 'de regels zijn nodig: de ruwe som is meer dan 10 keer de resident-bovengrens');
}

// 2. de simulatie
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const R = rng(77);
const world = [];
for (let i = 0; i < N; i++) {
  const core = i % 3 === 0; // een derde in een dichte kern van 1,2 km (de binnenstad), de rest verspreid over 8 km
  const x = core ? (R() - 0.5) * 1200 : (R() - 0.5) * 8000, y = core ? (R() - 0.5) * 1200 : (R() - 0.5) * 8000;
  world.push({ id: 'm' + i, x, y, t0: Math.round(15000 + R() * 45000), t1: Math.round(1000 + R() * 5500), reach: 1 + R() * 0.6, sil: R() < 0.15 });
}
function simulate(step) {
  const r0 = (m) => LOD.heroRadius(step, m.reach);
  let res0 = new Set(), res1 = new Set(), worst = 0, worstAt = null, maxL1 = 0, maxL0 = 0;
  for (let k = 0; k < 600; k++) {
    // de rit: door de kern heen en eruit
    const cx = -3000 + k * 10, cy = Math.sin(k / 60) * 400;
    const list = world.map((m) => ({ id: m.id, d: Math.hypot(m.x - cx, m.y - cy), tris0: m.t0, tris1: m.t1, wantsHero: r0(m) > 0 && Math.hypot(m.x - cx, m.y - cy) < r0(m) * (1 + LOD.HYSTERESIS) }));
    const allowed = LOD.allowHero0(list), near1 = LOD.nearestHero1(list), keep1 = LOD.nearestHero1(list, { max: LOD.HERO1_KEEP });
    // niveau 0: gebouwd binnen 1,5 x de straal als het mag, losgelaten voorbij 2,2 x (evictHero0: hooguit 4)
    const next0 = new Set([...res0].filter((id) => true));
    for (const m of world) { const d = list[+m.id.slice(1)].d; if (allowed.has(m.id) && d < r0(m) * 1.5) next0.add(m.id); }
    const drop = new Set(LOD.evictHero0([...next0].map((id) => { const m = world[+id.slice(1)]; return { id, d: list[+id.slice(1)].d, r0: r0(m) }; })));
    res0 = new Set([...next0].filter((id) => !drop.has(id)));
    // niveau 1: de dichtstbijzijnde die mogen; wat gebouwd is blijft zolang het tot de dichtstbijzijnde HERO1_KEEP hoort
    const next1 = new Set();
    for (const id of res1) if (keep1.has(id)) next1.add(id);
    for (const id of near1) next1.add(id);
    res1 = next1;
    const near = list.filter((h) => h.d < LOD.LOD2_DIST).length; // silhouetten van wat binnen 1,5 km staat (alleen die met een oude vorm)
    const silN = world.filter((m, i) => m.sil && list[i].d < LOD.LOD2_DIST * 1.2).length;
    const bytes = ([...res0].reduce((s, id) => s + world[+id.slice(1)].t0, 0) + [...res1].reduce((s, id) => s + world[+id.slice(1)].t1, 0) + Math.min(silN, LOD.MAX_SIL) * 800 + N * 60) * LOD.BYTES_PER_TRI;
    void near;
    maxL0 = Math.max(maxL0, res0.size); maxL1 = Math.max(maxL1, res1.size);
    if (bytes > worst) { worst = bytes; worstAt = { k, l0: res0.size, l1: res1.size, sil: Math.min(silN, LOD.MAX_SIL) }; }
  }
  return { worst, worstAt, maxL0, maxL1 };
}
for (const step of ['middel', 'hoog', 'ultra']) {
  const r = simulate(step);
  ok(r.maxL0 <= LOD.MAX_RESIDENT0, `simulatie ${step}: hooguit ${LOD.MAX_RESIDENT0} x niveau 0 resident`, String(r.maxL0));
  ok(r.maxL1 <= LOD.HERO1_KEEP, `simulatie ${step}: hooguit ${LOD.HERO1_KEEP} (20 + hysterese 4) x niveau 1 resident`, String(r.maxL1));
  ok(r.worst <= LOD.BYTES_BUDGET, `simulatie ${step}: resident slechtste geval <= ${LOD.BYTES_BUDGET / MB} MB`, (r.worst / MB).toFixed(1) + ' MB');
  console.log(`simulatie ${step.padEnd(6)}: max niveau 0 ${r.maxL0}, max niveau 1 ${r.maxL1}; N=${N}, maximum resident ${(r.worst / MB).toFixed(1)} MB (niveau 0: ${r.worstAt.l0}, niveau 1: ${r.worstAt.l1}, silhouetten: ${r.worstAt.sil})`);
}

// 3. de eigen modellen van deze branch (gemeten)
{
  const rows = instances().map(({ entry, fp }) => ({ id: entry.id, a: buildModel(entry, fp, 0).tris, b: buildModel(entry, fp, 1).tris }));
  const b = LOD.residentBytes({ l0: rows.map((r) => r.a), l1: rows.map((r) => r.b), sil: rows.length, far: rows.length });
  const raw = rows.reduce((s, r) => s + (r.a + r.b + 860) * LOD.BYTES_PER_TRI, 0);
  ok(b <= LOD.BYTES_BUDGET, `de ${rows.length} gemeten modellen van deze branch: residente slechtste geval <= ${LOD.BYTES_BUDGET / MB} MB`, (b / MB).toFixed(1) + ' MB');
  console.log(`gemeten: ${rows.length} modellen, ruwe som ${(raw / MB).toFixed(1)} MB, resident slechtste geval ${(b / MB).toFixed(1)} MB`);
}
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
