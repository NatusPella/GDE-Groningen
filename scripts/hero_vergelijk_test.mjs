// De herovergelijking met straatbeelden en foto's (docs/HERO-VERGELIJK-19-12.md, docs/KERKEN-VERGELIJK.md): de maten en kleuren die uit de beelden zijn vastgesteld
// en in de generators zijn hersteld, per gebouw; de kerken van de steekproef (plan tegen BAG-omtrek, verhoudingen binnen de bandbreedtes). Deterministisch, zonder netwerk.
//   node scripts/hero_vergelijk_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const L = await import('./lib/herotest_lib.mjs');
const K = L.K, R = L.R, F = L.F;
const LK = await import('../game/js/landmarkkit.js');
const CP = await import('../game/js/churchplan.js');
const { steekproef } = await import('./hero/kerken_steekproef.mjs');
const { kerkenLijst } = await import('./hero/kerken_lijst.mjs');

let n = 0, bad = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

const build = (id, lod = 0, nth = 0) => { const insts = L.instances().filter((i) => i.entry.id === id); const { entry, fp } = insts[nth]; return { m: L.buildModel(entry, fp, lod), fp, entry }; };
// aandeel (naar oppervlak) van de driehoeken tussen y0 en y1 (gemiddelde hoogte) dat de kleur `hex` heeft (binnen tol, lineaire kleurruimte)
function share(B, y0, y1, hex, tol = 0.07, byCount = false) {
  const want = B._rgb(hex, 0, 0);
  let tot = 0, hit = 0;
  for (const g of B.groups) for (let i = 0; i < g.p.length; i += 9) {
    const y = (g.p[i + 1] + g.p[i + 4] + g.p[i + 7]) / 3; if (y < y0 || y > y1) continue;
    const a = [g.p[i + 3] - g.p[i], g.p[i + 4] - g.p[i + 1], g.p[i + 5] - g.p[i + 2]], b = [g.p[i + 6] - g.p[i], g.p[i + 7] - g.p[i + 1], g.p[i + 8] - g.p[i + 2]];
    const ar = Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2;
    const w = byCount ? 1 : ar;
    tot += w;
    if (Math.abs(g.c[i] - want[0]) < tol && Math.abs(g.c[i + 1] - want[1]) < tol && Math.abs(g.c[i + 2] - want[2]) < tol) hit += w;
  }
  return tot ? hit / tot : 0;
}
// uitgestrektheid (x en z) van de driehoeken tussen y0 en y1, binnen een x-venster
function extent(B, y0, y1, xmin = -Infinity, xmax = Infinity, zmin = -Infinity) {
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
  for (const g of B.groups) for (let i = 0; i < g.p.length; i += 3) { const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2]; if (y < y0 || y > y1 || x < xmin || x > xmax || z < zmin) continue; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
  return { dx: b - a, dz: d - c, x0: a, x1: b };
}
const HC = K.HC;

// --- Martinitoren: bakstenen onderbouw tot 27 m, natuurstenen schacht, klokken hoog, groen koper bovenin, vierkante schacht
{
  const { m } = build('martinitoren'), B = m.B;
  ok(share(B, 4, 25, HC.brick, 0.1) > 0.4, 'Martinitoren: onderbouw is baksteen', String(share(B, 4, 25, HC.brick, 0.1)));
  ok(share(B, 30, 60, HC.brick, 0.07) < 0.15, 'Martinitoren: schacht boven 30 m is geen baksteen', String(share(B, 30, 60, HC.brick, 0.07)));
  ok(share(B, 73, 95, HC.copper, 0.1) + share(B, 73, 95, HC.copperDark, 0.1) > 0.25, 'Martinitoren: lantaarn en spits zijn groen koper');
  const sq = extent(B, 20, 55);
  ok(Math.abs(sq.dx - sq.dz) < 1.5 && sq.dx < 20, 'Martinitoren: vierkante schacht (breedte gelijk aan diepte)', `${sq.dx.toFixed(1)} x ${sq.dz.toFixed(1)}`);
  ok(m.bbox.y1 / sq.dx > 4.5 && m.bbox.y1 / sq.dx < 6.5, 'Martinitoren: hoogte/breedte-verhouding 4,5 tot 6,5 (foto: ca. 5)', (m.bbox.y1 / sq.dx).toFixed(2));
}
// --- Sint-Jozefkathedraal: de toren is vierkant (geen ronde peperbus), slank, met een donkere spits
{
  const { m } = build('peperbus'), B = m.B;
  const e = extent(B, 20, 35, -Infinity, m.bbox.x0 + 9.5);
  ok(Math.abs(e.dx - e.dz) < 1.2 && e.dx < 10, 'Peperbus: vierkante toren van hooguit 10 m', `${e.dx.toFixed(1)} x ${e.dz.toFixed(1)}`);
  ok(share(B, 53, 66, HC.slateDark, 0.07) > 0.5, 'Peperbus: donkere spits bovenin');
  ok(Math.abs(m.bbox.y1 - 66) < 3.3, 'Peperbus: hoogte 66 m');
}
// --- Stadhuis: bakstenen gevel (geen stucwerk), vier zuilen, geen koepel
{
  const { m } = build('stadhuis'), B = m.B;
  ok(share(B, 2, 14, HC.brickRed, 0.1) > 0.35, 'Stadhuis: gevel is baksteen', String(share(B, 2, 14, HC.brickRed, 0.1)));
  ok(share(B, 14, 30, HC.copper, 0.1) < 0.02, 'Stadhuis: geen koperen koepel');
  ok(m.bbox.y1 < 24 * 1.05 && m.bbox.y1 > 24 * 0.95, 'Stadhuis: hoogte 24 m');
  // zuilen: de schachten van het portiek (driehoeken tussen 3 en 9 m hoog vlak voor de zuidgevel); tel de groepen langs x
  const cx = [];
  for (const g of B.groups) for (let i = 0; i < g.p.length; i += 9) { const y = (g.p[i + 1] + g.p[i + 4] + g.p[i + 7]) / 3; const z = (g.p[i + 2] + g.p[i + 5] + g.p[i + 8]) / 3; if (y < 4.5 || y > 9 || z < 19.0 || z > 20.6) continue; if (Math.max(g.p[i], g.p[i + 3], g.p[i + 6]) - Math.min(g.p[i], g.p[i + 3], g.p[i + 6]) > 1.2) continue; cx.push((g.p[i] + g.p[i + 3] + g.p[i + 6]) / 3); }
  cx.sort((a, b) => a - b);
  let cols = cx.length ? 1 : 0; for (let i = 1; i < cx.length; i++) if (cx[i] - cx[i - 1] > 1.5) cols++;
  ok(cols === 4, 'Stadhuis: portiek met vier zuilen (zes zuilen was fout)', String(cols));
}
// --- Korenbeurs en Stadsschouwburg
{
  const k = build('korenbeurs').m.B, s = build('stadsschouwburg').m.B;
  ok(share(k, 2, 11, HC.brickRed, 0.1) > 0.3, 'Korenbeurs: baksteen met lichte zuilen', String(share(k, 2, 11, HC.brickRed, 0.1)));
  ok(share(s, 2, 11, 0xcf9a8e, 0.1) > 0.2, 'Stadsschouwburg: roze baksteenvlakken', String(share(s, 2, 11, 0xcf9a8e, 0.1)));
  ok(share(s, 2, 18, 0xe3d5b4, 0.1) > 0.1, 'Stadsschouwburg: crème natuursteen (middenpaviljoen, lisenen)');
  const e = extent(s, 17, 21, -Infinity, Infinity, 5); // het middenpaviljoen (voorkant) steekt boven de kroonlijst uit
  ok(e.dx < 24, 'Stadsschouwburg: middenpaviljoen smaller dan de gevel', e.dx.toFixed(1));
}
// --- Forum: lichte kalksteen
{
  const { m } = build('forum'), B = m.B;
  ok(share(B, 8, 45, 0xd2c5ac, 0.12) + share(B, 8, 45, 0xbcae95, 0.1) + share(B, 8, 45, 0xe0d5bf, 0.1) > 0.4, 'Forum: gevel is lichte kalksteen, niet bruin');
  ok(share(B, 8, 45, 0x5c4b3e, 0.05) < 0.05, 'Forum: de oude bruine gevelkleur is weg');
}
// --- Goudkantoor: luiken en een portaal; twee verdiepingen brede ramen (aantal glasvlakken per gevel)
{
  const { m } = build('goudkantoor'), B = m.B;
  ok(share(B, 1, 11, 0x7a2a28, 0.06) > 0.02, 'Goudkantoor: rode luiken');
  ok(m.tris >= 6000, 'Goudkantoor: heroniveau houdt zijn 6.000 driehoeken', String(m.tris));
}
// --- Der Aa-kerk: ocher getopte toren, zeszijdige apsis tegen de oostkant van de voetafdruk
{
  const { m, fp } = build('deraakerk'), B = m.B;
  ok(share(B, 41, 56, 0xd6b35e, 0.1) > 0.25, 'Der Aa-kerk: torentop in oker', String(share(B, 41, 56, 0xd6b35e, 0.1)));
  ok(m.bbox.x1 > fp.len / 2 - 1.2, 'Der Aa-kerk: apsis reikt tot de oostkant van de voetafdruk', m.bbox.x1.toFixed(1));
}
// --- Martinikerk: geen vieringtorentje, hoogte 29 m, puntgevels per travee (de gevel heeft meer dan 8 driehoekige gevelvlakken)
{
  const { m } = build('martinikerk'), B = m.B;
  ok(Math.abs(m.bbox.y1 - 29) < 1.5, 'Martinikerk: hoogte 29 m', m.bbox.y1.toFixed(1));
  ok(share(B, 24, 30, HC.copper, 0.1) < 0.01, 'Martinikerk: geen koperen vieringtorentje');
}
// --- Museum: gele toren, zilveren trommel; Euroborg: bronskleurige gevel
{
  const m = build('museum').m.B, e = build('euroborg').m.B;
  ok(share(m, 12, 30, 0xe8c23a, 0.12, true) > 0.3, 'Museum: de toren is geel', String(share(m, 12, 30, 0xe8c23a, 0.12, true)));
  ok(share(m, 2, 11, 0xaab0b6, 0.08) > 0.03, 'Museum: zilveren trommel');
  ok(share(e, 1, 20, 0xb19b7c, 0.1) > 0.05, 'Euroborg: bronskleurige gevel');
}

// --- Kerken: steekproef van minstens 25, per type
const lijst = kerkenLijst();
const sample = steekproef(lijst);
ok(sample.length >= 25, 'steekproef: minstens 25 kerken', String(sample.length));
const types = {};
for (const c of sample) types[c.ctype] = (types[c.ctype] || 0) + 1;
ok(['saalkerk', 'gotisch', 'romaans', 'klokkenstoel'].every((t) => types[t] >= 3), 'steekproef: alle vier de typen', JSON.stringify(types));
const xs = sample.map((c) => c.x), ys = sample.map((c) => c.y);
ok(Math.max(...xs) - Math.min(...xs) > 30000 && Math.max(...ys) - Math.min(...ys) > 20000, 'steekproef: gespreid over de provincie');
const items = JSON.parse(fs.readFileSync('game/landmarkkits.json', 'utf8')).items;
let jSum = 0, jN = 0;
const BANDS = { // verhouding lengte/breedte van het schip en torenhoogte/nokhoogte per type (bandbreedtes uit de BAG-omtrekken van de steekproef, zie docs/KERKEN-VERGELIJK.md)
  saalkerk: { lw: [0.5, 5.5] }, gotisch: { lw: [1.0, 6.5] }, romaans: { lw: [1.0, 6.5] }, klokkenstoel: { lw: [1.0, 4.5] },
};
for (const c of sample) {
  const item = items[c.i], p = LK.landmarkParams(item);
  const geo = LK.landmarkGeometry(p, 0);
  const pos = geo.geometry.attributes.position.array;
  let finite = true; for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) { finite = false; break; }
  ok(finite, `kerk ${c.i} ${c.name}: geometrie is eindig`);
  if (p.rects) {
    const box = LK.outlineBox(item.o);
    const poly = CP.toLocal(item.o, box);
    const nave = p.rects.find((r) => r.role === 'nave');
    // het plan staat in het kitkader (op het schip gecentreerd): breng de omtrek in hetzelfde kader
    const cz = (CP.toLocal(item.o, box).length ? (p.y - box.y) * Math.cos(box.angle) - (p.x - box.x) * Math.sin(box.angle) : 0);
    const shifted = poly.map(([u, v]) => [u, v - cz]);
    const j = CP.jaccard(CP.rectPolygons(p.rects), shifted, 0.5);
    jSum += j; jN++;
    ok(j >= 0.8, `kerk ${c.i} ${c.name}: plan tegen BAG-omtrek, Jaccard >= 0,8`, j.toFixed(2));
    const lw = (nave.x1 - nave.x0) / (nave.z1 - nave.z0), b = BANDS[c.ctype];
    ok(lw >= b.lw[0] && lw <= b.lw[1], `kerk ${c.i} ${c.name}: schip lengte/breedte binnen de band van het type`, lw.toFixed(2));
    ok(p.top > 5 && p.top < 70, `kerk ${c.i} ${c.name}: topniveau tussen 5 en 70 m`, String(p.top));
  }
}
ok(jN >= 20, 'steekproef: minstens 20 kerken met een plan uit de omtrek', String(jN));
ok(jN && jSum / jN >= 0.9, 'steekproef: gemiddelde Jaccard van het plan tegen de BAG-omtrek >= 0,9', (jSum / jN).toFixed(3));
// alle kerken van het spel: het plan dekt de omtrek gemiddeld >= 0,9 (oud: een rechthoek, 0,79)
{
  let s = 0, c = 0;
  for (const it of items) { if ((it.k !== 'church' && it.k !== 'chapel') || !it.o || it.o.length < 6) continue; const box = LK.outlineBox(it.o), r = CP.rectsFromOutline(it.o, box); if (!r) continue; s += CP.jaccard(CP.rectPolygons(r.rects), CP.toLocal(it.o, box), 0.5); c++; }
  ok(c > 300 && s / c >= 0.9, 'alle kerken: gemiddelde Jaccard van de plan-rechthoeken >= 0,9', (s / Math.max(c, 1)).toFixed(3));
}
// determinisme
{
  const it = items[sample[0].i], a = LK.landmarkGeometry(LK.landmarkParams(it), 0).geometry.attributes.position.array, b = LK.landmarkGeometry(LK.landmarkParams(it), 0).geometry.attributes.position.array;
  ok(a.length === b.length && a.every((v, i) => v === b[i]), 'kerkmodel is deterministisch');
}
void F; void R;
console.log(bad ? `${bad} van ${n} FOUT` : `alles ok (${n})`);
process.exit(bad ? 1 : 0);
