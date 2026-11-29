// Het vee op niet-gekochte weilanden (weiland-dieren, 29-11, #1438): de dierkeuze per streek en perceelvorm, de samenstelling van een kudde (veulens, kalfjes,
// lammeren, dekentjes), begrensde aantallen, determinisme (host en gast), en het gedrag van de dieren zelf (jong volgt de moeder, drinken bij de bak,
// wegschrikken in plaats van kapot gaan, schrik van onweer). Gedrag, geen bronregex.
import fs from 'node:fs';
import path from 'node:path';
import './node3d.mjs';
import { worldDir } from './lib/worldlocator.mjs';

const A = await import('../game/js/parcelambience.js');
const PI = await import('../game/js/parcelindex.js');
const C = await import('../game/js/countryside.js');
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };

// ---- 1. de gewichten per streek en perceelvorm
const share = (w, ks) => ks.reduce((s, k) => s + (w[k] || 0), 0) / KINDS.reduce((s, k) => s + (w[k] || 0), 0);
const KINDS = ['cow', 'cowred', 'sheep', 'horse', 'pony', 'donkey', 'alpaca'];
const plot = { ha: 3, len: 120, wid: 40 };
const W = (s, o = {}) => A.herdWeights(s, { ...plot, ...o });
ok(share(W('hogeland'), ['sheep', 'cow', 'cowred']) > 0.7, 'Hogeland: vooral schapen en koeien');
ok(share(W('westerkwartier'), ['horse', 'pony']) > share(W('hogeland'), ['horse', 'pony']) * 3, 'Westerkwartier: veel meer paarden en pony\'s dan het Hogeland');
ok(share(W('westerkwartier'), ['horse', 'pony']) > share(W('westerkwartier'), ['cow', 'cowred']) * 0.8, 'Westerkwartier: paarden en koeien (paarden zeker even vaak)');
ok(A.FAUNA.veenkolonien.herdChance < 0.7 && A.FAUNA.hogeland.herdChance === 1, 'Veenkoloniën: weinig vee (niet elke graasplek een kudde)');
ok(W('lauwerskust').sheep > W('lauwerskust').cow, 'Waddenkust: schapen');
ok(W('westerkwartier', { ha: 3 }).horse > W('westerkwartier', { ha: 12 }).horse * 10, 'kleine weide (tot 4 ha) krijgt paarden, een grote nauwelijks');
const dike = W('westerkwartier', { len: 300, wid: 20 });
ok(A.pickHerdKind(dike, 0.5) === 'sheep' && dike.sheep > dike.horse * 4, 'een dijk (lange smalle strook) krijgt schapen, ook in paardenland');
ok(A.herdWeights('bestaat-niet', plot).cow > 0 && A.herdWeights(null, plot).cow > 0, 'onbekende streek: terugval op de standaardmix');
const seen = new Set();
for (let i = 0; i < 400; i++) seen.add(A.pickHerdKind(W('westerkwartier'), i / 400));
ok(['cow', 'sheep', 'horse', 'pony'].every((k) => seen.has(k)), 'de keuze bereikt alle gangbare soorten');
ok(A.pickHerdKind(W('hogeland'), 0) !== undefined && A.pickHerdKind(W('hogeland'), 1) !== undefined, 'de randen van de worp zijn geldig');

// ---- 2. de samenstelling van een kudde
const kinds = ['cow', 'cowred', 'sheep', 'horse', 'pony', 'donkey', 'alpaca', 'fowl'];
let foals = 0, blankets = 0, lambs = 0, calves = 0, hens = 0, geese = 0, ezels = 0, alpacas = 0, ponies = 0, horseHerds = 0;
for (const kind of kinds) for (let s = 1; s <= 300; s++) {
  const h = { kind, seed: s * 7919, area: 300 + (s % 20) * 150 };
  const m = A.herdMembers(h), m2 = A.herdMembers({ ...h });
  ok(JSON.stringify(m) === JSON.stringify(m2), 'een kudde is deterministisch (host en gast)');
  ok(m.length >= 1 && m.length <= A.MAX_HERD, `kudde ${kind} heeft 1 tot ${A.MAX_HERD} dieren (${m.length})`);
  for (let i = 0; i < m.length; i++) {
    const d = m[i];
    ok(Math.abs(d.ox) <= 0.5 && Math.abs(d.oy) <= 0.5 && d.size > 0.3 && d.size <= 1, 'plek en maat binnen grenzen');
    if (d.mother !== null) ok(d.mother >= 0 && d.mother < m.length && m[d.mother].mother === null && d.size < 0.7, 'een jong heeft een volwassen moeder en is kleiner');
    if (d.kind === 'horse') ok(Number.isInteger(d.variant) && d.variant >= 0 && d.variant < 8, 'paardenvacht bestaat');
  }
  if (kind === 'horse') {
    horseHerds++;
    const ad = m.filter((d) => d.size === 1);
    ok(ad.length >= 2 && ad.length <= 6, `een kudde paarden: 2 tot 6 volwassenen (${ad.length})`);
    foals += m.filter((d) => d.mother !== null).length; blankets += m.filter((d) => d.variant >= 6).length;
    ok(m.filter((d) => d.mother !== null).every((d) => d.variant < 6), 'een veulen draagt geen dekentje');
  }
  if (kind === 'sheep') lambs += m.filter((d) => d.mother !== null).length;
  if (kind === 'cow') calves += m.filter((d) => d.mother !== null).length;
  if (kind === 'fowl') { hens += m.filter((d) => d.kind === 'chicken').length; geese += m.filter((d) => d.kind === 'goose').length; }
  if (kind === 'donkey') ezels += m.filter((d) => d.variant === 4).length;
  if (kind === 'alpaca') alpacas += m.length;
  if (kind === 'pony') ponies += m.filter((d) => d.size < 0.8 && d.size > 0.6).length;
}
ok(foals > horseHerds * 0.3 && blankets > 0, `veulens en dekentjes komen voor (${foals} veulens, ${blankets} dekentjes in ${horseHerds} kudden)`);
ok(lambs > 0 && calves > 0 && hens > 0 && geese > 0 && ezels > 0 && alpacas > 0 && ponies > 0, 'lammeren, kalfjes, kippen, ganzen, ezels, alpaca\'s en pony\'s komen voor');

// ---- 3. de echte wereld: verdeling per streek en vorm, aantallen en geen dier op een weg (de kudden zelf: zie parcel_ambience_audit)
const out = worldDir();
if (out && fs.existsSync(path.join(out, 'bezit-percelen.json')) && fs.existsSync(path.join(out, 'bezit-vormen.json'))) {
  const ix = PI.createParcelIndex(JSON.parse(fs.readFileSync(path.join(out, 'bezit-percelen.json'), 'utf8')));
  ix.attachShapes(JSON.parse(fs.readFileSync(path.join(out, 'bezit-vormen.json'), 'utf8')));
  const per = {}, tot = {};
  let herds = 0, maxPerParcel = 0;
  for (const p of ix.all()) {
    if (p.ha < A.MIN_HA || p.kind !== 'w') continue;
    const pl = ix.shapeOf(p.id);
    if (!pl) continue;
    const d = A.designParcel(p, pl);
    if (!d) continue;
    const d2 = A.designParcel(p, pl);
    ok(JSON.stringify(d.herds) === JSON.stringify(d2.herds), 'de kudden van een perceel zijn deterministisch');
    maxPerParcel = Math.max(maxPerParcel, d.herds.reduce((s, h) => s + h.n, 0));
    for (const h of d.herds) {
      herds++;
      const s = A.streekIdOf(p.x, p.y) || 'default';
      (per[s] ||= {})[h.kind] = ((per[s] || {})[h.kind] || 0) + 1;
      tot[h.kind] = (tot[h.kind] || 0) + 1;
      if (h.trough) ok(h.trough[0] >= h.rect[0] && h.trough[0] <= h.rect[2] && h.trough[1] >= h.rect[1] && h.trough[1] <= h.rect[3], 'de waterbak staat binnen de weide van de kudde');
      ok(!!h.trough === (h.kind === 'horse' || h.kind === 'pony' || h.kind === 'donkey'), 'alleen paarden, pony\'s en ezels krijgen een waterbak');
    }
  }
  const sum = (o, ks) => ks.reduce((s, k) => s + ((o || {})[k] || 0), 0), all = (o) => Object.values(o || {}).reduce((s, v) => s + v, 0);
  console.log('kudden per streek (weiden > 2 ha):', JSON.stringify(per));
  ok(herds > 100, 'er zijn honderden kudden');
  ok(maxPerParcel <= 2 * A.MAX_HERD, 'hoogstens twee kudden per perceel, elk begrensd');
  if (all(per.hogeland) > 20) ok(sum(per.hogeland, ['sheep', 'cow', 'cowred']) / all(per.hogeland) > 0.75, 'Hogeland: schapen en koeien vormen de meeste kudden');
  if (all(per.westerkwartier) > 10) ok(sum(per.westerkwartier, ['horse', 'pony']) / all(per.westerkwartier) > 0.25, 'Westerkwartier: een flink deel van de kudden is paard of pony');
} else console.log('SKIP wereldcontrole: geen game/world met Bezit-index');

// ---- 4. de tekenlaag: dieren ambient, jongen volgen hun moeder, totaal begrensd, weg bij aankoop
const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
const T = await import('../game/js/parcelambience3d.js');
const rect = (cx, cy, w, h, a) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]);
{
  const rows = [], shapes = {}, own = new Set();
  // veertig weiden van 3 ha in een raster van 150 m: meer dieren dan de grens toestaat
  for (let i = 0; i < 40; i++) {
    const id = 'pfauna' + String(i).padStart(7, '0'), cx = 1000 + (i % 8) * 150, cy = 2000 + Math.floor(i / 8) * 150;
    rows.push([id, cx, cy, 300, 0, 0, cx, cy]);
    shapes[id] = rect(cx, cy, 130, 60, 0.2);
  }
  const parcels = PI.createParcelIndex({ v: 1, kinds: ['w', 'a', 'b'], access: ['weg', 'pad', 'wegNabij', 'padNabij', 'geen'], places: [], rows });
  const fake = { parcels: { inRect: (x0, y0, x1, y1) => parcels.inRect(x0, y0, x1, y1), shapeOf: (id) => shapes[id], hasShapes: () => true } };
  const added = [], removed = [];
  const scene = new THREE.Scene();
  const amb = T.createAmbience({ scene, getIndex: () => fake, isOwned: (id) => own.has(id), groundAt: () => 0, blocked: () => false, busy: () => false, reduced: () => true,
    makeAnimal: (kind, variant, x, y) => ({ kind, variant, x, y, size: 1 }), addAnimals: (l) => { added.push(...l); return true; }, removeAnimals: (l) => { for (const a of l) removed.push(a); } });
  const view = { x: 1500, y: 2300, day: 5, clock: 12 };
  const budget = JSON.parse(fs.readFileSync(new URL('./perf/frame_budget.json', import.meta.url), 'utf8')).systems.ambience;
  const ms = [];
  for (let i = 0; i < 40; i++) { const t0 = performance.now(); amb.update(3, view); ms.push(performance.now() - t0); }
  const st = amb.stats();
  // een tik per 2,5 s (150 beelden): het gemiddelde per beeld is de duur van een tik gedeeld door 150; het langste beeld is de eerste tik (ontwerpen)
  ok(Math.max(...ms) < budget.maxMs, `het langste beeld blijft onder het budget (${Math.max(...ms).toFixed(1)} ms van ${budget.maxMs})`);
  ok(ms.reduce((a, b) => a + b, 0) / ms.length / 150 < budget.avgMs, `gemiddeld per beeld onder het budget (${(ms.reduce((a, b) => a + b, 0) / ms.length / 150).toFixed(3)} ms van ${budget.avgMs})`);
  ok(added.length > 0 && added.length <= T.ANIMAL_CAP, `het aantal dieren is begrensd (${added.length} van ten hoogste ${T.ANIMAL_CAP})`);
  ok(added.every((a) => a.ambient === true && a.size > 0.3), 'alle dieren van de landelijkheid zijn sfeer (nooit stuk door een auto)');
  const young = added.filter((a) => a.follow);
  ok(young.every((a) => added.includes(a.follow) && a.follow.size > a.size), 'elk jong volgt een grotere moeder uit dezelfde kudde');
  ok(st.troughs >= 0 && st.troughs <= T.TROUGH_CAP, 'waterbakken begrensd');
  const snap = JSON.stringify(added.map((a) => [a.kind, a.variant, +a.x.toFixed(2), +a.y.toFixed(2), a.size]));
  // een tweede, schone run (de gast): hetzelfde vee op dezelfde plek
  const added2 = [];
  const amb2 = T.createAmbience({ scene: new THREE.Scene(), getIndex: () => fake, isOwned: () => false, groundAt: () => 0, blocked: () => false, busy: () => false, reduced: () => true,
    makeAnimal: (kind, variant, x, y) => ({ kind, variant, x, y, size: 1 }), addAnimals: (l) => { added2.push(...l); return true; }, removeAnimals: () => {} });
  for (let i = 0; i < 40; i++) amb2.update(3, view);
  ok(JSON.stringify(added2.map((a) => [a.kind, a.variant, +a.x.toFixed(2), +a.y.toFixed(2), a.size])) === snap, 'host en gast zien dezelfde dieren op dezelfde plekken');
  for (let i = 0; i < 40; i++) own.add('pfauna' + String(i).padStart(7, '0'));
  for (let i = 0; i < 10; i++) amb.update(1, view);
  ok(amb.stats().herds === 0 && amb.stats().troughs === 0, 'na aankoop geen vee en geen waterbakken meer');
  ok(removed.length === added.length, 'alle dieren gaan weer weg bij aankoop');
  amb.dispose(); amb2.dispose();
}

// ---- 5. het gedrag van de dieren zelf (countryside.js)
const rectA = [0, 0, 60, 60], quiet = { x: 1e5, y: 1e5, r: 1 };
{
  // een veulen blijft bij zijn moeder
  const mare = C.makeCountryAnimal('horse', 0, 30, 30, rectA, Math.random), foal = C.makeCountryAnimal('horse', 0, 10, 10, rectA, Math.random);
  foal.size = 0.55; foal.follow = mare; mare.hx = 30; mare.hy = 30; mare.spread = 20;
  let far = 0;
  for (let i = 0; i < 2400; i++) { C.simAnimal(mare, 0.05, quiet, i * 0.05, {}); C.simAnimal(foal, 0.05, quiet, i * 0.05, {}); if (i > 400) far = Math.max(far, Math.hypot(foal.x - mare.x, foal.y - mare.y)); }
  ok(far < 14, `het veulen blijft in de buurt van zijn moeder (grootste afstand ${far.toFixed(1)} m)`);
  // drinken bij de waterbak
  const horse = C.makeCountryAnimal('horse', 1, 10, 50, rectA, Math.random);
  horse.trough = [50, 10, 0]; horse.hx = 30; horse.hy = 30; horse.spread = 25; horse.timer = 0;
  let near = 0, t = 0;
  for (let i = 0; i < 20000; i++) { C.simAnimal(horse, 0.05, quiet, t += 0.05, {}); if (Math.hypot(horse.x - 50, horse.y - 10) < 3.5) near++; }
  ok(near > 100, `een paard gaat af en toe naar de waterbak (${near} stappen bij de bak)`);
  ok(horse.x >= rectA[0] && horse.x <= rectA[2] && horse.y >= rectA[1] && horse.y <= rectA[3], 'het paard blijft in zijn weide');
  // een auto die te hard komt: het dier wijkt uit en gaat niet kapot (ambient), een gewoon dier uit de generator wel
  const cow = C.makeCountryAnimal('cow', null, 30, 30, rectA, Math.random);
  cow.ambient = true;
  const car = { x: 20, y: 30, r: 30, v: { speed: 14, halfLen: 2.2, isBike: false, x: 20, y: 30, angle: 0, width: 1.9 }, horn: false };
  let flee = false;
  for (let i = 0; i < 40; i++) { C.simAnimal(cow, 0.05, car, i * 0.05, { time: i, audioEvents: [] }); if (cow.flee > 0) flee = true; }
  ok(!cow.dead && !cow.gone && flee, 'een auto die te hard komt jaagt het dier weg, het gaat niet kapot');
  ok(Math.hypot(cow.x - 20, cow.y - 30) > 10, 'het dier is weggerend van de auto');
  // onweer: een knal laat het dier rennen
  const sheep = C.makeCountryAnimal('sheep', null, 30, 30, rectA, Math.random);
  C.scareByThunder(sheep);
  ok(sheep.flee > 2 && Number.isFinite(sheep.fx) && Math.hypot(sheep.fx, sheep.fy) > 0.9, 'onweer jaagt het dier op');
  for (let i = 0; i < 40; i++) C.simAnimal(sheep, 0.05, quiet, i * 0.05, {});
  ok(sheep.speed > 1, 'het dier rent na een knal');
  // een kip, een alpaca en een ezelsvacht bestaan in de soortentabel van de generator
  const hen = C.makeCountryAnimal('chicken', 3, 30, 30, rectA, Math.random), alp = C.makeCountryAnimal('alpaca', null, 30, 30, rectA, Math.random);
  for (let i = 0; i < 400; i++) { C.simAnimal(hen, 0.05, quiet, i * 0.05, {}); C.simAnimal(alp, 0.05, quiet, i * 0.05, {}); }
  ok(Number.isFinite(hen.x) && Number.isFinite(alp.x) && hen.x >= 0 && hen.x <= 60 && alp.y >= 0 && alp.y <= 60, 'kip en alpaca bewegen zonder fouten binnen hun weide');
  const donkey = C.makeCountryAnimal('horse', C.HORSE_DONKEY, 5, 5, rectA, Math.random);
  ok(donkey.variant === 4 && C.HORSE_PLAIN === 4, 'de generator kiest alleen gewone paarden, de ezel heeft een eigen vacht');
}

console.log(fail ? `${fail} van ${n} mislukt` : `OK ${n} controles`);
process.exit(fail ? 1 : 0);
