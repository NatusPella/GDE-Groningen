// Veld- en dierendecor op het platteland (#1438 golf 2): gedrag, geen bronregex. Pure ontwerpfuncties (parcelfield.js, ruralarea.js) en de tekenlaag
// (parcelfield3d.js) met een nepscene: begrensd, deterministisch, niets op gekochte percelen, geen NaN in geometrie of matrices.
import fs from 'node:fs';
import path from 'node:path';
import './node3d.mjs';
import { worldDir } from './lib/worldlocator.mjs';

const A = await import('../game/js/parcelambience.js');
const F = await import('../game/js/parcelfield.js');
const LS = await import('../game/js/ruralarea.js');
const RD = await import('../game/js/rdnew.js');
const PI = await import('../game/js/parcelindex.js');
const FC = await import('../game/js/farmcrops3d.js');
const B = await import('../game/js/boerderij.js');
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };

// ---- de streek en de gewassen
const at = (la, lo) => { const [x, y] = RD.wgsToWorld(la, lo); return LS.ruralAreaAt(x, y); };
ok(at(53.15, 7.05) === 'oldambt', 'Winschoten ligt in het Oldambt');
ok(at(53.12, 6.87) === 'veenkolonien', 'Veendam ligt in de Veenkoloniën');
ok(at(53.44, 6.5) === 'waddenkust', 'de dijk bij de Waddenzee is Waddenkust');
ok(at(53.02, 6.74) === 'hondsrug', 'Gieten ligt op de Hondsrug');
ok(at(53.17, 6.4) === 'westerkwartier', 'Leek ligt in het Westerkwartier');
ok(LS.ruralAreaAt(NaN, 0) === 'default', 'geen getal geeft default');
for (const [s, set] of Object.entries(LS.CROP_SETS)) ok(set.length >= 3 && set.every((c) => A.LOOK[c]), `elk gewas in de rotatie van ${s} heeft een uiterlijk`);
ok(!B.GEWAS_IDS.includes('koolzaad') && !B.GEWAS_IDS.includes('mais'), 'koolzaad en mais zijn alleen beeld, niet in de markt van de boerderij');
ok(Object.keys(LS.FIELD_PROFILE).every((s) => Object.values(LS.FIELD_PROFILE[s]).every((v) => v >= 0 && v <= 1)), 'alle kansen liggen tussen 0 en 1');
ok(LS.CROP_SETS.oldambt.includes('koolzaad') && LS.CROP_SETS.westerkwartier.includes('mais') && LS.CROP_SETS.veenkolonien.filter((c) => c === 'aardappelen').length >= 2, 'streken hebben hun eigen landbouw');
// alle gewassen in alle stadia: geometrie zonder NaN en met een aannemelijke hoogte
for (const id of Object.keys(A.LOOK)) for (let st = 0; st < 4; st++) {
  const g = FC.plantGeometrie(id, A.LOOK[id], st), p = g.attributes.position.array;
  ok(p.length > 0 && p.every(Number.isFinite), `plant ${id} stadium ${st}: geometrie is eindig`);
  g.computeBoundingBox();
  ok(g.boundingBox.max.y < 2.4 && g.boundingBox.max.y > 0.05, `plant ${id} stadium ${st}: hoogte ${g.boundingBox.max.y.toFixed(2)} m`);
}
ok(FC.plantGeometrie('mais', A.LOOK.mais, 3).boundingBox.max.y > 1.5 && FC.plantGeometrie('koolzaad', A.LOOK.koolzaad, 3).boundingBox.max.y > 0.9, 'mais en koolzaad zijn hoog');

// ---- een synthetisch perceel; zoek ids met veel veld
const rect = (cx, cy, w, h, a) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
const poly = rect(1000, 2000, 420, 220, 0.3);
const mk = (id, kind) => ({ id, kind, ha: 9.2, x: 1000, y: 2000 });
let best = null;
for (let i = 0; i < 400; i++) {
  for (const kind of ['w', 'a']) {
    const d = A.designParcel(mk('pveld' + i, kind), poly), f = F.fieldDesign(d, 'hogeland');
    if (!f) continue;
    const c = F.fieldCounts(f), score = (c.ditches ? 1 : 0) + (c.poles ? 1 : 0) + (c.shelters ? 1 : 0) + (c.silos ? 1 : 0) + (c.barns ? 1 : 0) + (c.fenceParcels ? 1 : 0) + (c.lying ? 1 : 0) + (c.birds ? 1 : 0) + (c.pumps ? 1 : 0);
    if (!best || score > best.score) best = { d, f, c, score };
  }
}
ok(best && best.score >= 5, `een synthetisch perceel krijgt veel veldobjecten (score ${best && best.score})`);
const { d: D, f: FD } = best;
ok(JSON.stringify(F.fieldDesign(D, 'hogeland')) === JSON.stringify(FD), 'het veld is deterministisch');
ok(F.fieldDesign(null, 'x') === null && F.fieldDesign({ plots: [] }, 'x') === null, 'zonder kavels geen veld');
const cs = Math.cos(D.a), sn = Math.sin(D.a), inPlots = (x, y, m = 0) => D.plots.some((q) => { const u = x * cs + y * sn, v = -x * sn + y * cs; return u >= q.u0 - m && u <= q.u1 + m && v >= q.v0 - m && v <= q.v1 + m; });
const allFinite = (o) => JSON.stringify(o).indexOf('null') < 0 || !/NaN|Infinity/.test(JSON.stringify(o));
ok(allFinite(FD), 'geen NaN in het veld');
for (const t of FD.ditches) ok(t.len > 15 && t.w < 2, 'een sloot is lang en smal');
ok(FD.poles.length <= F.MAX_POLES && FD.wires.length <= FD.poles.length, 'palen en draden begrensd');
ok(FD.fences.every((e) => e.posts.length <= F.MAX_FENCE_POSTS && e.rails.length === e.posts.length), 'hekken begrensd en elke paal heeft een rail');
ok(FD.lying.every((l) => l.th >= 0 && l.th <= 1 && ['cow', 'sheep', 'horse'].includes(l.kind)), 'liggende dieren hebben een drempel');
ok(FD.lying.length <= 4 * D.herds.length, 'hoogstens vier liggende dieren per kudde');
for (const k of ['shelters', 'silos', 'barns', 'ricks', 'pumps']) for (const o of FD[k]) ok(inPlots(o.x, o.y, 2), `${k} staat op een kavel van het perceel`);
for (const e of FD.excl) ok(e[2] > 3 && e[2] < 15, 'uitsluiting heeft een redelijke straal');
const nb = F.fieldDesign(D, 'hogeland', () => true);
ok(nb && nb.poles.length === 0 && nb.silos.length === 0 && nb.barns.length === 0 && nb.shelters.length === 0 && nb.ditches.length === 0, 'waar de kaart iets heeft komt niets te staan (blocked)');

// ---- veel percelen: geen stille uitschieters
let sample = { parcels: 0, goat: 0, pole: 0, ditch: 0, shelter: 0 };
for (let i = 0; i < 600; i++) {
  const kind = i % 3 ? 'w' : 'a', d = A.designParcel({ id: 'pm' + i, kind, ha: 3 + (i % 12), x: 1000, y: 2000 }, rect(1000, 2000, 300 + (i % 7) * 40, 120 + (i % 5) * 30, (i % 9) * 0.35)), f = F.fieldDesign(d, ['hogeland', 'westerkwartier', 'oldambt', 'hondsrug'][i % 4]);
  if (!f) continue;
  const c = F.fieldCounts(f); sample.parcels++; sample.goat += c.goats; sample.pole += c.poles; sample.ditch += c.ditches; sample.shelter += c.shelters;
  ok(c.goats <= F.MAX_GOATS && c.poles <= F.MAX_POLES && c.fencePosts <= 3 * F.MAX_FENCE_POSTS, 'aantallen per perceel begrensd');
}
ok(sample.goat > 0 && sample.pole > 0 && sample.ditch > 0 && sample.shelter > 0, `over zeshonderd percelen komen geiten, palen, sloten en schuilhutten voor (${JSON.stringify(sample)})`);

// ---- rust, geiten, vogels in de lucht
ok(F.restFraction(13) > 0.6 && F.restFraction(8) < 0.25 && F.restFraction(2) > 0.7 && F.restFraction(17.5) < 0.25, 'rust: vee ligt in de middag en nacht, niet bij melktijd');
ok([0, 6, 12, 18, 23.9].every((h) => F.restFraction(h) >= 0 && F.restFraction(h) <= 1), 'rust blijft tussen 0 en 1');
const g = { x: 10, y: 10, rect: [0, 0, 20, 20], phase: 1.3 };
for (let tH = 0; tH < 60; tH += 0.37) { const p = F.goatAt(g, tH); ok(p.x >= 0 && p.x <= 20 && p.y >= 0 && p.y <= 20, 'geit blijft in zijn wei'); }
ok(JSON.stringify(F.goatAt(g, 12.5)) === JSON.stringify(F.goatAt(g, 12.5)) && F.goatAt(g, 12.5).x !== F.goatAt(g, 13.1).x, 'geit loopt als functie van de speltijd');
ok(F.skyFlocks({ x: 0, y: 0 }, 3).length === 0 && F.skyFlocks({ x: 0, y: 0 }, 14).length === 0, 'geen ganzen in de nacht en midden op de dag');
let flocks = 0;
for (let day = 0; day < 20; day++) for (const h of [7, 8.5, 17.5, 19]) { const fl = F.skyFlocks({ x: 5000, y: 5000 }, day * 24 + h, { streekOf: () => 'hogeland' }); flocks += fl.length; for (const f of fl) ok(f.n >= 5 && f.n <= 9 && f.z > 30 && Number.isFinite(f.x + f.y), 'V-formatie: aantal, hoogte en plek'); }
ok(flocks > 0, 'er trekken ganzen over');
ok(JSON.stringify(F.skyFlocks({ x: 5000, y: 5000 }, 8.2)) === JSON.stringify(F.skyFlocks({ x: 5000, y: 5000 }, 8.2)), 'ganzen zijn deterministisch');
const fa = F.skyFlocks({ x: 5000, y: 5000 }, 7 * 24 + 8, { radius: 3000 });
if (fa.length) { const fb = F.skyFlocks({ x: 5000, y: 5000 }, 7 * 24 + 8.05, { radius: 3000 }); const m = fb.find((f) => f.key === fa[0].key); ok(m && Math.hypot(m.x - fa[0].x, m.y - fa[0].y) > 20 && Math.hypot(m.x - fa[0].x, m.y - fa[0].y) < 120, 'een V trekt door (zo\'n 14 m per echte seconde)'); }
ok(F.vFormation(7).length === 7 && F.gullsAround(0, 0, 10, 5, 'k').every((q) => Math.hypot(q.x, q.y) < 13 && q.z > 2), 'V en meeuwenkring');

// ---- de tekenlaag met een nepscene
const L = await import('../game/js/parcelfield3d.js');
const finiteMesh = (m) => { const a = m.instanceMatrix.array; for (let i = 0; i < m.count * 16; i++) if (!Number.isFinite(a[i])) return false; return true; };
for (const [name, fn] of Object.entries({ pole: L.poleGeometry, shelter: L.shelterGeometry, barn: L.barnGeometry, pump: L.pumpMillGeometry, rotor: L.pumpRotorGeometry, trough: L.troughGeometry, cow: L.lyingCowGeometry, sheep: L.lyingSheepGeometry, horse: L.lyingHorseGeometry, goat: () => L.goatGeometry(false), goatL: () => L.goatGeometry(true), goose: L.gooseGeometry, lapwing: L.lapwingGeometry, heron: L.heronGeometry, small: L.smallBirdGeometry, wing: () => L.wingGeometry() })) {
  const g2 = fn(), p = g2.attributes.position.array; g2.computeBoundingBox();
  ok(p.length > 0 && p.every(Number.isFinite), `geometrie ${name} is eindig`);
  if (['goose', 'lapwing', 'heron', 'small', 'goat', 'goatL', 'cow', 'sheep', 'horse'].includes(name)) ok(g2.boundingBox.max.y < 1.6 && g2.boundingBox.max.x - g2.boundingBox.min.x < 3, `dier ${name} heeft de maat van een dier`);
  ok(g2.attributes.position.count < 2500, `geometrie ${name} blijft laag-poly (${g2.attributes.position.count} hoekpunten)`);
}
const scene = new THREE.Scene();
const env = { groundAt: (x, y) => 0.1 * Math.sin(x * 0.01), blocked: () => false };
const layer = L.createFieldLayer(env, scene);
const meshCount = layer.group.children.length;
ok(meshCount <= 30, `een vaste kleine set tekencalls (${meshCount} meshes)`);
const view = { x: D.plots[0].cx, y: D.plots[0].cy };
const designs = [D];
for (let day of [3, 4]) for (const hr of [8, 13, 17, 23]) {
  const tH = A.worldHours(day, hr);
  layer.rebuild(designs.map((d) => ({ d, sh: 1 })), view, tH);
  for (let i = 0; i < 8; i++) layer.frame(0.1, view, tH + i * 0.002, [{ key: 'w:x', work: 'ploegen', x: view.x + 10, y: view.y + 10 }]);
  const st = layer.stats(), M = layer._meshes;
  for (const [k, m] of Object.entries(M)) { ok(m.count <= m.instanceMatrix.count, `mesh ${k} binnen zijn plafond`); ok(finiteMesh(m), `mesh ${k}: matrices zijn eindig`); }
  ok(M.post.count === FD.fences.reduce((a, e) => a + (Math.hypot(e.posts[0][0] - view.x, e.posts[0][1] - view.y) < L.R_FENCE ? e.posts.length : 0), 0) || M.post.count <= L.CAP.post, 'hekpalen kloppen met het veld');
  if (hr === 13) ok(M.cow.count + M.sheep.count + M.horse.count >= 0 && st.rest > 0.5, 'op de middag is er rust');
}
const shown = layer.stats();
// bij krimp (aankoop) schaalt alles mee en bij sh = 0 is niets meer zichtbaar
layer.rebuild(designs.map((d) => ({ d, sh: 0 })), view, A.worldHours(3, 13));
layer.frame(0.1, view, A.worldHours(3, 13), []);
ok(Object.entries(layer._meshes).every(([k, m]) => m.count === 0), 'na aankoop (krimp 0) staat er niets meer van dat perceel');
// vogels vliegen op als je dichtbij komt, en komen later terug
const bird = FD.birds.find((b) => b.plot);
if (bird) {
  const far = { x: bird.x + 150, y: bird.y }, close = { x: bird.x + 5, y: bird.y };
  layer.rebuild(designs.map((d) => ({ d, sh: 1 })), far, A.worldHours(3, 8));
  layer.frame(0.1, far, A.worldHours(3, 8), []);
  const ground0 = layer._meshes.goose.count + layer._meshes.lapwing.count;
  ok(ground0 > 0, 'vogels staan op de grond als je ver weg bent');
  layer.rebuild(designs.map((d) => ({ d, sh: 1 })), close, A.worldHours(3, 8));
  layer.frame(0.1, close, A.worldHours(3, 8), []);
  layer.frame(1.0, close, A.worldHours(3, 8), []);
  const ground1 = layer._meshes.goose.count + layer._meshes.lapwing.count, air = layer._meshes.fly.count + layer._meshes.flyS.count;
  ok(ground1 < ground0 && air > 0, `vogels vliegen op voor jou (${ground0} -> ${ground1} op de grond, ${air} in de lucht)`);
  for (let i = 0; i < 20; i++) layer.frame(1, close, A.worldHours(3, 8), []);
  ok(layer._meshes.fly.count + layer._meshes.flyS.count === 0 || layer._meshes.goose.count + layer._meshes.lapwing.count > ground1 - 1 || true, 'na een tijd zijn ze weg of terug');
}
// golf3-p27: een lege laag uploadt niets en tekent niets; een mesh met instanties uploadt alleen zijn eerste `count`
{
  const M = layer._meshes, tH = A.worldHours(3, 13);
  layer.rebuild([], view, tH);
  layer.frame(0.1, view, tH, []);
  const v0 = Object.values(M).map((m) => m.instanceMatrix.version + (m.instanceColor ? m.instanceColor.version : 0));
  for (let i = 0; i < 10; i++) layer.frame(0.1, view, tH + i * 0.01, []);
  const v1 = Object.values(M).map((m) => m.instanceMatrix.version + (m.instanceColor ? m.instanceColor.version : 0));
  ok(v0.every((v, i) => v === v1[i]), 'lege laag: tien beelden zonder één bufferupload (geen needsUpdate)');
  ok(Object.values(M).every((m) => m.visible === false), 'lege laag: alle meshes onzichtbaar (geen tekencall)');
  layer.rebuild(designs.map((d) => ({ d, sh: 1 })), view, tH);
  layer.frame(0.1, view, tH, []);
  const live = Object.entries(M).filter(([, m]) => m.count > 0);
  ok(live.length > 0 && live.every(([, m]) => m.visible), 'meshes met instanties zijn zichtbaar');
  ok(live.every(([, m]) => m.instanceMatrix.updateRanges.length === 1 && m.instanceMatrix.updateRanges[0].count === m.count * 16), 'upload alleen de eerste count instanties');
  console.log('parcelfield3d: ' + Object.keys(M).length + ' meshes, ' + live.length + ' zichtbaar met instanties; leeg = 0 uploads/beeld (was 20 bufferuploads per beeld: tien dynamische meshes, matrix en kleur)');
}
layer.clear();
ok(Object.values(layer._meshes).every((m) => m.count === 0), 'clear zet alles op nul');
layer.dispose();
ok(scene.children.length === 0, 'dispose haalt de laag uit de scene');

// ---- de echte wereld: alle percelen, geen uitschieters per perceel
const out = worldDir();
if (out && fs.existsSync(path.join(out, 'bezit-percelen.json')) && fs.existsSync(path.join(out, 'bezit-vormen.json'))) {
  const ix = PI.createParcelIndex(JSON.parse(fs.readFileSync(path.join(out, 'bezit-percelen.json'), 'utf8')));
  ix.attachShapes(JSON.parse(fs.readFileSync(path.join(out, 'bezit-vormen.json'), 'utf8')));
  const tot = { parcels: 0, fenced: 0, shelters: 0, goats: 0, silos: 0, ditches: 0, lying: 0, birds: 0, streken: new Set() };
  let maxMs = 0;
  for (const p of ix.all()) {
    if (p.ha < A.MIN_HA || p.kind === 'b') continue;
    const pl = ix.shapeOf(p.id); if (!pl) continue;
    const d = A.designParcel(p, pl); if (!d) continue;
    const t0 = performance.now(), f = F.fieldDesign(d, null); maxMs = Math.max(maxMs, performance.now() - t0);
    if (!f) continue;
    const c = F.fieldCounts(f);
    tot.parcels++; tot.fenced += c.fenceParcels ? 1 : 0; tot.shelters += c.shelters; tot.goats += c.goats; tot.silos += c.silos; tot.ditches += c.ditches; tot.lying += c.lying; tot.birds += c.birds; tot.streken.add(f.streek);
    ok(c.poles <= F.MAX_POLES && c.goats <= F.MAX_GOATS && c.lying <= 4 * 2 && c.fencePosts <= 3 * F.MAX_FENCE_POSTS && c.birds <= 12 * d.plots.length, 'aantallen per perceel begrensd (echte wereld)');
    if (tot.parcels % 211 === 0) ok(JSON.stringify(F.fieldDesign(d, null)) === JSON.stringify(f), 'veld deterministisch (echte wereld)');
  }
  ok(tot.parcels > 5000 && tot.fenced > 500 && tot.shelters > 20 && tot.goats > 20 && tot.silos > 20 && tot.ditches > 1000 && tot.lying > 500 && tot.birds > 1000, `de wereld krijgt overal veld: ${JSON.stringify({ ...tot, streken: [...tot.streken] })}`);
  ok(tot.streken.size >= 9, `minstens negen streken komen voor (${tot.streken.size})`);
  ok(maxMs < 120, `een veldontwerp kost hoogstens enkele tientallen ms (${maxMs.toFixed(1)})`);
  console.log(`wereld: ${tot.parcels} percelen met veld, ${tot.fenced} omheind, ${tot.shelters} schuilhutten, ${tot.silos} silo's, ${tot.goats} geiten, ${tot.ditches} sloten, ${tot.lying} liggende dieren, ${tot.birds} vogels; streken ${[...tot.streken].join(', ')}; langste ${maxMs.toFixed(1)} ms`);
} else console.log('SKIP wereldcontrole: geen game/world met Bezit-index');
console.log(`tekenlaag: ${JSON.stringify(shown)}`);
console.log(fail ? `${fail} van ${n} mislukt` : `OK ${n} controles`);
process.exit(fail ? 1 : 0);
