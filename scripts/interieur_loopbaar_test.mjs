// Interieurs loopbaar, deuren en ramen vrij (#1150, eigenaar 19-12: "geen blokkades voor deuren of ramen en wel doorloopbaar"):
// de audit van interioraudit.js op minstens 200 interieurs per soort (alle varianten, van de kleinste hal tot ca. 12 bij 14 m erboven,
// met de bovenverdieping), op de verdiepingen van flats (vanaf de lift), op het verhaalpand (Wiebelwerk, open kantoor) en op de panden
// van de echte-wereld-sets. Per interieur:
//   loopbaar   een capsule van 0,35 m komt vanaf de voordeur bij elke plek van gebruik en elke staande figuur; elke kamer via doorgangen
//              van minstens 0,8 m; geen plek van gebruik in een ingesloten hoek (vastlopen)
//   deuren     voordeur en elke binnendeur: breedte + 0,6 m aan elke kant, 1,2 m diep aan beide kanten zonder meubel, prop of figuur
//   ramen      0,5 m achter elk raam niets boven de vensterbank en geen tussenmuur; geen schap met zijn rug naar een etalage
//   bediening  toonbank, bar, bed, bank en keuken hebben een vrije staanplek aan hun voorkant
//   trap, lift het bordes voor de trap en de lift (1,2 m diep) is vrij
// Plus: de audit vindt zelf wat fout is (een kast voor de deur, een schap voor het raam, een kamer achter een te smalle doorgang) en is
// deterministisch (Samen spelen: elke speler bouwt hetzelfde interieur uit de seed). Geen GPU, geen Electron, geen wereld.
//   node scripts/interieur_loopbaar_test.mjs [--per-soort=200] [--verbose]
import './node3d.mjs';
const A = await import('../game/js/interioraudit.js');
const LAY = await import('../game/js/interiorlayout.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const { KIND_IDS, KINDS } = await import('../game/js/interiorkinds.js');
const F = await import('../game/js/interiorflat.js');
const { REAL_SETS } = await import('../game/js/realsets.js');
const { building, sampleCases } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };
const verbose = process.argv.includes('--verbose');
const PER = Number((process.argv.find((a) => a.startsWith('--per-soort=')) || '').split('=')[1]) || 200;
const show = (list) => list.slice(0, 3).map((b) => `${b.rule}: ${b.what}${b.floor ? ' (boven)' : ''}`).join('; ');

// --- 0. de maten van de audit zijn die van de planner ----------------------------------------------------------------------------
ok(A.AUDIT.DOOR_SIDE === LAY.DOOR_SIDE && A.AUDIT.DOOR_ZONE_D === LAY.DOOR_ZONE_D && A.AUDIT.WINDOW_D === LAY.WINDOW_D && A.AUDIT.SHOPWIN_D === LAY.SHOPWIN_D, 'de audit en de planner gebruiken dezelfde zones');
ok(A.AUDIT.CAPSULE_R >= 0.35 && A.AUDIT.PASSAGE_R * 2 >= 0.8 && A.AUDIT.DOOR_SIDE >= 0.6 && A.AUDIT.DOOR_ZONE_D >= 1.2 && A.AUDIT.WINDOW_D >= 0.5 && A.AUDIT.LANDING_D >= 1.2, 'de maten van de opdracht (capsule 0,35, doorgang 0,8, deur 0,6 en 1,2, raam 0,5, bordes 1,2)');

// --- 1. de audit vindt wat fout is --------------------------------------------------------------------------------------------------
{
  const base = () => ({ hall: { u0: -3, u1: 3, v0: 0.3, v1: 6.3 }, door: { w: 1.0, h: 2.1 }, items: [], walls: [], openings: [], rooms: [], npc: [], use: [], rails: [] });
  const L0 = base();
  ok(A.auditLayout(L0).bad.length === 0, 'een lege hal is in orde', show(A.auditLayout(L0).bad));
  const L1 = base(); L1.items.push({ type: 'cabinet', u: 0.9, v: 0.8, w: 0.8, d: 0.4, h: 1.8, face: 0, solid: true });
  ok(A.auditLayout(L1).bad.some((b) => b.rule === 'deuren'), 'een kast naast de voordeur wordt gevonden');
  const L1b = base(); L1b.items.push({ type: 'rug', u: 0, v: 0.8, w: 1.0, d: 0.6, h: 0.02, face: 0, solid: false });
  ok(!A.auditLayout(L1b).bad.length, 'een deurmat mag voor de deur liggen');
  const wins = LAY.facadeWindows(L0.hall, L0.door, [{ c: 2, w: 1.2, y0: 0.9, y1: 2.1 }], 0);
  const L2 = base(); L2.items.push({ type: 'shelf', u: 2, v: 0.55, w: 1.0, d: 0.5, h: 2.0, face: 2, solid: true });
  ok(A.auditLayout(L2, { wins }).bad.some((b) => b.rule === 'ramen'), 'een hoog schap voor het raam wordt gevonden');
  const L2b = base(); L2b.items.push({ type: 'cabinet', u: 2, v: 0.55, w: 1.0, d: 0.5, h: 0.8, face: 2, solid: true });
  ok(!A.auditLayout(L2b, { wins }).bad.some((b) => b.rule === 'ramen'), 'een laag kastje onder de vensterbank mag');
  const L3 = base(); L3.walls.push({ u0: -3, u1: -0.35, v0: 3.24, v1: 3.36 }, { u0: 0.35, u1: 3, v0: 3.24, v1: 3.36 }); L3.openings.push({ u: 0, v: 3.3, w: 0.7, axis: 'u', h: 2.1 });
  L3.rooms.push({ id: 'achter', role: 'opslag', u0: -3, u1: 3, v0: 3.36, v1: 6.3 });
  ok(A.auditLayout(L3).bad.some((b) => b.what.includes('kamer achter')), 'een kamer achter een doorgang van 0,7 m wordt gevonden');
  const L4 = base(); L4.items.push({ type: 'counter', u: 0, v: 3, w: 2, d: 0.7, h: 1, face: 0, solid: true }, { type: 'shelf', u: 0, v: 2.3, w: 6, d: 0.5, h: 2, face: 2, solid: true });
  ok(A.auditLayout(L4).bad.some((b) => b.rule === 'bediening'), 'een toonbank achter een schap heeft geen staanplek');
  ok(A.clearLayoutSteps && (() => { const it = A.clearLayoutSteps(L4); let r; while (!(r = it.next()).done); return r.value; })(), 'de reparatie haalt het schap weg');
  ok(L4.items.length === 1 && L4.items[0].type === 'counter', 'de toonbank blijft staan (het hart van de zaak)');
}

// --- 2. minstens 200 per soort, met de bovenverdieping --------------------------------------------------------------------------
const per = {};
const cases = sampleCases(KIND_IDS, KINDS, PER, mulberry32(20261219));
const flats = [];
for (const c of cases) {
  const r = per[c.kind] || (per[c.kind] = { n: 0, ok: 0, upper: 0, doors: 0, wins: 0, serve: 0, cleared: 0, walk: 0, fail: 0 });
  r.n++;
  const plan = planInterior(c.b, { spot: c.spot });
  if (!plan.ok) continue;
  r.ok++;
  const a = A.auditPlan(plan);
  if (plan.layout.upper) r.upper++;
  r.doors += a.stats.doors; r.wins += a.stats.windows; r.serve += a.stats.serve; r.walk += a.stats.walkM2; r.cleared += plan.layout.cleared || 0;
  if (a.bad.length) r.fail++;
  ok(!a.bad.length, `${c.kind}/${c.sub} ${c.w.toFixed(1)}x${c.d.toFixed(1)}: loopbaar, deuren en ramen vrij`, show(a.bad));
  if (plan.flatFloors > 1) flats.push(plan);
}
for (const [kind, r] of Object.entries(per)) {
  ok(r.n >= PER, `${kind}: minstens ${PER} panden in de steekproef`, String(r.n));
  ok(r.ok >= r.n * 0.6, `${kind}: de meeste maten zijn te plannen`, `${r.ok} van ${r.n}`);
}
const total = Object.values(per).reduce((s, r) => ({ doors: s.doors + r.doors, wins: s.wins + r.wins, serve: s.serve + r.serve }), { doors: 0, wins: 0, serve: 0 });
ok(total.doors > 2000 && total.wins > 1000 && total.serve > 1000, 'de steekproef heeft genoeg deuren, ramen en toonbanken om iets te bewijzen', JSON.stringify(total));

// --- 3. de verdiepingen van flats, vanaf de lift -----------------------------------------------------------------------------------
let floors = 0;
for (const plan of flats) for (let f = 1; f < plan.flatFloors; f++) {
  const fp = F.flatFloorPlan(plan, f, plan.flatFloors);
  if (!fp) continue;
  floors++;
  const lift = fp.layout.use.find((s) => s.id === 'lift');
  const a = A.auditLayout(fp.layout, { startAt: lift ? { u: lift.u, v: lift.v } : null });
  ok(!a.bad.length, `flat ${plan.seed} verdieping ${f}: gang loopbaar, lift en trap vrij`, show(a.bad));
}
ok(floors >= 20, 'genoeg flatverdiepingen bekeken', String(floors));

// --- 4. het verhaalpand en de panden van de echte-wereld-sets ------------------------------------------------------------------------
{
  let sets = 0;
  for (const [key, spec] of Object.entries(REAL_SETS)) {
    for (const k of spec.kinds || []) {
      const sub = k.sub || null, w = Math.max(KINDS[k.kind].minW + 1, (spec.minHall ? spec.minHall.w : 6) + 1.5), d = Math.max(KINDS[k.kind].minD + 1, (spec.minHall ? spec.minHall.d : 8) + 1.5);
      const c = building(k.kind, sub, w, d, mulberry32(77 + sets));
      for (const fx of spec.fixed || []) c.b.gid = fx.gid;
      const plan = planInterior(c.b, { spot: c.spot || { kind: k.kind, sub } });
      if (!plan.ok) continue;
      sets++;
      const a = A.auditPlan(plan);
      ok(!a.bad.length, `set ${key} (${k.kind}${sub ? '/' + sub : ''}): loopbaar, deuren en ramen vrij`, show(a.bad));
    }
  }
  ok(sets >= 10, 'de panden van de echte-wereld-sets zijn bekeken', String(sets));
  const c = building('kantoor', null, 16, 14, mulberry32(3)); c.b.gid = 20095387; // Wiebelwerk (M18): het open kantoor van het verhaal
  const plan = planInterior(c.b, {});
  ok(plan.ok, 'het verhaalpand Wiebelwerk is te plannen');
  if (plan.ok) ok(!A.auditPlan(plan).bad.length, 'Wiebelwerk: loopbaar, deuren en ramen vrij', show(A.auditPlan(plan).bad));
}

// --- 5. deterministisch ------------------------------------------------------------------------------------------------------------
{
  const c = cases.find((x) => x.kind === 'horeca' && x.w > 10);
  const p1 = planInterior(c.b, { spot: c.spot }), p2 = planInterior(c.b, { spot: c.spot });
  ok(JSON.stringify(p1.layout.items) === JSON.stringify(p2.layout.items) && JSON.stringify(A.auditPlan(p1).bad) === JSON.stringify(A.auditPlan(p2).bad), 'hetzelfde pand geeft dezelfde indeling en dezelfde audit (Samen spelen)');
}

if (verbose) for (const [k, r] of Object.entries(per)) console.log(`${k.padEnd(12)} ${r.ok}/${r.n} gepland, ${r.upper} met bovenverdieping, ${r.doors} deuren, ${r.wins} ramen, ${r.serve} toonbanken/bedden/banken/keukens, ${r.cleared} keer vrijgemaakt, gem. ${(r.walk / Math.max(1, r.ok)).toFixed(0)} m2 loopbaar`);
console.log(bad ? `interieur_loopbaar_test: ${bad} van ${n} mislukt` : `interieur_loopbaar_test: ${n} controles ok (${Object.values(per).reduce((s, r) => s + r.ok, 0)} interieurs, ${floors} flatverdiepingen)`);
process.exit(bad ? 1 : 0);
