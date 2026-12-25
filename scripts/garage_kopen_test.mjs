// De hele koopflow van voertuigen, op de echte dealers en garages van de kaart (29-11, meldingen van de eigenaar: "ik kan geen
// voertuigen kopen bij de garages", "binnen bij de balie kreeg je ruitenwisservloeistof", "je kon geen trekker kopen of huren" en
// "buiten zweeft het loket in Hoogkerk"). Per dealer: de menulijst heeft elk koopbaar voertuig, de trekker koop je (geld eraf,
// voertuig staat voor de deur en in je bezit), de trekker huur je (een speldag, weg bij het einde, niet van jou). Per garage: het
// loket naast de deur verkoopt namens Ome Harm (prompt, E, menu), staat op de grond en heeft geen zwevend deel. Per landwinkel: het
// bord hangt op de echte muur, en het interieur en de winkel binden alleen als het soort past (nooit een balie die iets anders verkoopt
// dan de deur beloofde). Zonder game/world sluit de test af met SKIP.
//   node scripts/garage_kopen_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { laadShopWereld } from './lib/shopworld.mjs';
import { heeftWereld } from './lib/stadtegels.mjs';

if (!heeftWereld()) { console.log('SKIP garage_kopen_test.mjs: geen game/world (cd desktop && npm run stage, of een junction naar een gebouwde wereld)'); process.exit(0); }
const W = await laadShopWereld();
if (!W) { console.log('SKIP garage_kopen_test.mjs: geen provinciewereld'); process.exit(0); }
const { map, world, S, G, Fac } = W;
const { closeShopMenu } = await import('../game/js/shopui.js');

let n = 0, fails = 0;
const tests = [];
const t = (name, fn) => { tests.push([name, fn]); };
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

const shops = S.getShopsForRender();
const dealers = shops.filter((s) => s.type === 'auto');
const stockAuto = Object.entries(S.VEHICLE_STOCK).filter(([, sp]) => sp.shop === 'auto');
const buyable = stockAuto.filter(([, sp]) => !sp.unlock);
const items = (shop) => S.shopMenuFor(world, shop).sections().flatMap((s) => s.items);
const euro = (x) => Math.round(x);

console.log(`${dealers.length} dealers (${dealers.filter((s) => s.country).length} op het platteland), ${stockAuto.length} voertuigen in hun voorraad, ${buyable.length} te koop voor geld`);
assert.ok(dealers.length >= 10, `te weinig dealers: ${dealers.length}`);

// --- 1. de lijst: elke dealer heeft elk koopbaar voertuig, de trekker voorop in beeld -------------------------------------------------
t('elke dealer toont alle koopbare voertuigen, met prijs en zonder slot', () => {
  for (const d of dealers) {
    world.money = 100000;
    const list = items(d);
    for (const [key, sp] of buyable) {
      const it = list.find((x) => x.id === 'v-' + key);
      assert.ok(it, `${d.name}: ${key} ontbreekt in de lijst`);
      assert.equal(it.price, sp.price, `${d.name}: ${key} heeft de verkeerde prijs`);
      assert.ok(!it.disabled || /Heb je al/.test(it.disabled), `${d.name}: ${key} staat op slot (${it.disabled})`);
    }
  }
});

t('zonder geld staan de voertuigen op "Te weinig geld", niet weg: het assortiment is niet gefilterd op wat je kent', () => {
  world.money = 0;
  const list = items(dealers[0]);
  const trekker = list.find((x) => x.id === 'v-trekker');
  assert.equal(trekker.disabled, 'Te weinig geld');
  assert.ok(buyable.every(([key]) => list.some((x) => x.id === 'v-' + key)), 'een voertuig verdwijnt zonder geld');
  assert.ok(!/garageknown/.test(read('shops.js')), 'shops.js filtert de dealerlijst op ontdekte voertuigen (garageknown)');
});

// --- 2. kopen: de trekker, bij elke dealer van de kaart ---------------------------------------------------------------------------------
const nearOpen = (v) => !map.buildingsNear(v.x, v.y, 1).some((b) => b.pts && b.bounds && v.x >= b.bounds[0] && v.x <= b.bounds[2] && v.y >= b.bounds[1] && v.y <= b.bounds[3] && pointIn(v.x, v.y, b.pts));
const pointIn = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
let boughtAt = 0;
for (const d of dealers) {
  t(`koop de trekker bij ${d.name}: geld eraf, voertuig voor de deur en van jou`, () => {
    world.vehicles.length = 0;
    world.money = 5000;
    const it = items(d).find((x) => x.id === 'v-trekker');
    assert.ok(it && !it.disabled, 'trekker niet te koop');
    const msg = it.buy();
    assert.ok(msg && !/mislukt/.test(msg), `koop mislukt: ${msg}`);
    assert.equal(euro(world.money), 5000 - S.VEHICLE_STOCK.trekker.price, 'het geld klopt niet');
    const o = S.getOwnedEntries().find((e) => e.key === 'trekker');
    assert.ok(o && o.v, 'de trekker staat niet in je bezit');
    assert.ok(world.vehicles.includes(o.v), 'de trekker staat niet in de wereld');
    assert.ok(o.v.playerOwned && o.v.stockKey === 'trekker', 'geen eigen voertuig met ontdekte sleutel');
    const dd = Math.hypot(o.v.x - d.x, o.v.y - d.y);
    assert.ok(dd < 90, `de trekker staat ${Math.round(dd)} m van de dealer`);
    assert.ok(nearOpen(o.v), 'de trekker staat in een gebouw');
    const again = items(d).find((x) => x.id === 'v-trekker');
    assert.equal(again.disabled, 'Heb je al', 'na het kopen moet de lijst "Heb je al" tonen');
    S.removeOwnedEntry(world, 'trekker');
    boughtAt++;
  });
}

t('een auto, een fiets en een boot kopen kan ook: de hele voorraad van de dealer is te leveren', () => {
  const d = dealers.find((s) => s.name.includes('Damsterdiep')) || dealers[0];
  let ok = 0;
  for (const [key, sp] of buyable) {
    world.vehicles.length = 0; world.money = 100000;
    const it = items(d).find((x) => x.id === 'v-' + key);
    const msg = it.buy();
    assert.ok(msg && !/mislukt/.test(msg), `${key} niet geleverd: ${msg}`);
    assert.equal(euro(world.money), 100000 - sp.price, `${key}: geld klopt niet`);
    S.removeOwnedEntry(world, key);
    ok++;
  }
  console.log(`  ${ok} voertuigen bij ${d.name} gekocht en geleverd`);
});

// --- 3. huren: de trekker voor een speldag ------------------------------------------------------------------------------------------------
const day = S.HIRE_DAY_S;
for (const d of dealers) {
  t(`huur de trekker bij ${d.name}: een dag, daarna weg, niet in je bezit`, () => {
    world.vehicles.length = 0; world.messages.length = 0; world.time = 1000; world.money = 100;
    const it = items(d).find((x) => x.id === 'h-trekker');
    assert.ok(it && !it.disabled, 'geen huurknop');
    assert.equal(it.price, S.HIRE_DAY_PRICE);
    const msg = it.buy();
    assert.ok(msg && /speldag/.test(msg), `huur mislukt: ${msg}`);
    assert.equal(euro(world.money), 100 - S.HIRE_DAY_PRICE);
    const h = S.getHire();
    assert.ok(h && world.vehicles.includes(h.v), 'het huurvoertuig staat niet in de wereld');
    assert.ok(h.v.rented && h.v.stockKey === 'trekker' && h.v.playerOwned, 'het huurvoertuig is niet als huur en ontdekt gemerkt');
    assert.ok(!S.getOwnedEntries().some((e) => e.key === 'trekker'), 'een huurtrekker telt als bezit');
    assert.ok(Math.hypot(h.v.x - d.x, h.v.y - d.y) < 90, 'het huurvoertuig staat niet bij de dealer');
    assert.equal(S.getShopSave().vehicles.some((v) => v.key === 'trekker'), false, 'de huur staat in de save');
    // halverwege: nog daar; bij het einde: weg
    world.time = 1000 + day / 2; S.updateHire(world);
    assert.ok(world.vehicles.includes(h.v), 'de huur eindigde te vroeg');
    // verlengen
    const more = items(d).find((x) => x.id === 'h-trekker');
    assert.match(more.label, /verlengen/);
    world.money = 100; more.buy();
    assert.equal(S.getHire().until, 1000 + 2 * day, 'verlengen telt niet een dag erbij');
    world.time = 1000 + 2 * day - 30; S.updateHire(world);
    assert.ok(world.messages.some((m) => /minuut/.test(m)), 'geen melding een minuut voor het einde');
    world.time = 1000 + 2 * day + 1; S.updateHire(world);
    assert.equal(S.getHire(), null, 'de huur loopt niet af');
    assert.ok(!world.vehicles.includes(h.v), 'het huurvoertuig staat er na het einde nog');
  });
}

t('terugbrengen: bij de dealer is de huur klaar, ver weg kan het niet; kapot geeft geen verder verlies', () => {
  const d = dealers[0];
  world.vehicles.length = 0; world.time = 5; world.money = 200;
  items(d).find((x) => x.id === 'h-trekker').buy();
  const back = items(d).find((x) => x.id === 'h-terug');
  assert.ok(back && !back.disabled, 'terugbrengen kan niet bij de deur');
  const h = S.getHire();
  const sx = h.v.x; h.v.x += 500;
  assert.match(items(d).find((x) => x.id === 'h-terug').disabled, /Rij hem eerst/);
  h.v.x = sx;
  back.buy();
  assert.equal(S.getHire(), null);
  assert.ok(!world.vehicles.includes(h.v));
  items(d).find((x) => x.id === 'h-trekker').buy();
  const v2 = S.getHire().v;
  v2.wrecked = true; const before = world.money;
  S.updateHire(world);
  assert.equal(S.getHire(), null, 'een wrak houdt de huur in stand');
  assert.equal(world.money, before, 'een wrak kost nog meer geld');
});

t('de uitleg naar het land staat in het dealermenu en noemt kopen, huren en de loonwerker', () => {
  const it = items(dealers[0]).find((x) => x.id === 'h-uitleg');
  assert.ok(it);
  for (const w of ['kopen', 'huren', 'loonwerker', 'Boerderij', 'Eigen boerderij']) assert.ok(it.desc.includes(w), `uitleg mist "${w}"`);
});

// --- 4. nooit softlock op het ontbreken van een trekker: er is altijd een route ----------------------------------------------------------
t('farmen heeft altijd een trekker-route: kopen, huren bij de dealer, de boerderij zelf en de loonwerker', async () => {
  const { rangSlot, EIS_MACHINE } = await import('../game/js/boerrang.js');
  const M = await import('../game/js/machines.js');
  const PC = await import('../game/js/percelen.js');
  // 1. de eerste landbouwstap vraagt niveau 1: de Wierdetrekker is er dan al (ook voor wie de hoeve kreeg)
  assert.equal(EIS_MACHINE['trekker-klein'], 1);
  assert.equal(rangSlot({ niveau: 1, hoeve: true }, 'machine', 'trekker-klein'), null, 'de eerste trekker zit op slot');
  // 2. de boerderij kan hem per speldag huren (met het startgeld van de hoeve) en een loonwerker doet de eerste klussen
  const cat = PC.MACHINE_CATALOGUS['trekker-klein'];
  assert.ok(cat.huurDag > 0 && cat.huurDag <= 100, `de huur van de eerste trekker is ${cat.huurDag}`);
  assert.equal(typeof M.loonwerkBestaat, 'function');
  assert.ok(M.loonwerkBestaat('ploegen'), 'de loonwerker doet geen ploegwerk');
  // 3. de dealer: huren kan met een paar tientjes, kopen voor een lage prijs
  assert.ok(S.HIRE_DAY_PRICE <= 40, 'huren is te duur voor een beginner');
  assert.ok(S.VEHICLE_STOCK.trekker.price <= 2000);
});

// --- 5. het loket bij elke garage ---------------------------------------------------------------------------------------------------------
const sites = G.getGaragesForRender().filter((s) => s.kind === 'garage');
const withLoket = sites.filter((s) => s.loket);
console.log(`${sites.length} garages, ${withLoket.length} met een loket`);

t('elke garage heeft een loket naast de deur (minstens 90%), nooit in een gebouw of het water', () => {
  assert.ok(sites.length >= 20);
  assert.ok(withLoket.length >= sites.length * 0.9, `${sites.length - withLoket.length} van ${sites.length} garages zonder loket`);
  for (const s of withLoket) {
    const l = s.loket;
    assert.ok(nearOpen({ x: l.x, y: l.y }), `${s.name}: het loket staat in een gebouw`);
    assert.ok(nearOpen({ x: l.fx, y: l.fy }), `${s.name}: de klant staat in een gebouw`);
    // naast de bay, niet erin
    const dx = l.x - s.x, dy = l.y - s.y;
    const side = Math.abs(-dx * Math.sin(s.angle) + dy * Math.cos(s.angle));
    assert.ok(side > 2.6 + 0.2 + 0.9, `${s.name}: het loket staat in de bay (${side.toFixed(1)} m opzij)`);
  }
});

t('het loket staat op zijn eigen grond en geen deel zweeft (hoogtetest op de echte kaart en de geometrie)', () => {
  // #1855: op het reliëf (#269) ligt de grond naast de bay soms decimeters hoger of lager dan de bayvloer. De eis is dus niet 'zo hoog als
  // de garage', maar: de voet van de romp in de gebouwde mesh ligt op de grond onder het loket, en de klant staat op die hoogte.
  let maxDz = 0, maxStap = 0;
  const body0 = G.LOKET_BOXES.find((b) => b.id === 'body');
  for (const s of withLoket) {
    const g = G.buildGarageMesh3D(s), l = s.loket;
    const romp = g.children.find((m) => m.scale.y === body0.sy && m.scale.z === body0.sz && m.scale.x === body0.sx);
    assert.ok(romp, `${s.name}: geen romp in de mesh`);
    maxDz = Math.max(maxDz, Math.abs(g.position.y + romp.position.y - romp.scale.y / 2 - map.spawnZ(l.x, l.y)));
    maxStap = Math.max(maxStap, Math.abs(map.spawnZ(l.fx, l.fy) - map.spawnZ(l.x, l.y)));
  }
  assert.ok(maxDz < 0.05, `de voet van het loket staat ${maxDz.toFixed(2)} m boven of onder de grond`);
  assert.ok(maxStap < 0.2, `de klant staat ${maxStap.toFixed(2)} m hoger of lager dan het loket`);
  // de onderdelen: de romp staat op y = 0, elk ander deel raakt de romp of een deel dat hem raakt (geen zwevend deel)
  const B = G.LOKET_BOXES;
  const lo = (b, a) => [b[a] - b['s' + a] / 2, b[a] + b['s' + a] / 2];
  const touch = (p, q) => ['x', 'y', 'z'].every((a) => { const [p0, p1] = lo(p, a), [q0, q1] = lo(q, a); return p0 <= q1 + 0.011 && q0 <= p1 + 0.011; });
  const body = B.find((b) => b.id === 'body');
  assert.ok(Math.abs(lo(body, 'y')[0]) < 1e-6, 'de romp staat niet op de grond');
  const seen = new Set([body]);
  for (let grew = true; grew;) { grew = false; for (const p of B) if (!seen.has(p) && [...seen].some((q) => touch(p, q))) { seen.add(p); grew = true; } }
  const loose = B.filter((p) => !seen.has(p)).map((p) => p.id);
  assert.deepEqual(loose, [], `zwevende delen: ${loose.join(', ')}`);
  assert.ok(B.every((p) => lo(p, 'y')[0] >= -1e-6), 'een deel zit onder de grond');
  // de meshbouw volgt dezelfde lijst en zet de groep op de grondhoogte van de garage (spawnZ)
  const src = read('garages.js');
  assert.ok(/for \(const p of LOKET_BOXES\) box\(g,/.test(src) && /g\.position\.set\(site\.x, gz, site\.y\)/.test(src));
});

t('prompt en E op het loket: te voet, bij de klantplek; in een voertuig niet; het menu is dat van Ome Harm met alle voertuigen', () => {
  const s = withLoket[0], l = s.loket;
  const pressed = new Set();
  world.input = { wasPressed: (k) => pressed.has(k), consume: (k) => { pressed.delete(k); }, reset() { pressed.clear(); } };
  world.coopRole = null;
  world.player = { x: l.fx, y: l.fy, inVehicle: null, swimming: false };
  const p = G.garagePrompt(world);
  assert.ok(p && p.key === 'E' && /Voertuigen kopen/.test(p.label), `geen loketprompt: ${JSON.stringify(p)}`);
  world.player.x = l.fx + 6;
  assert.equal(G.garagePrompt(world), null, 'de prompt staat te ver weg al aan');
  world.player.x = l.fx;
  world.player.inVehicle = { x: l.fx, y: l.fy, speed: 0 };
  assert.equal(G.loketAt(world), null, 'in een voertuig is er geen loket');
  world.player.inVehicle = null;
  // een gast koopt voor zijn eigen collectie (besluit eigenaar 13-12): hetzelfde loket, geen hostrecht
  world.coopRole = 'client';
  assert.match(G.garagePrompt(world).label, /Voertuigen kopen/);
  world.coopRole = null;
  // E opent het menu
  pressed.add('e');
  assert.equal(G.tryGarageInteract(world), true, 'E bij het loket doet niets');
  const shop = G.loketShop(s);
  const list = items(shop);
  for (const [key] of buyable) assert.ok(list.some((x) => x.id === 'v-' + key), `het loket mist ${key}`);
  assert.ok(list.some((x) => x.id === 'h-trekker'), 'het loket mist het huren');
  // en koopt echt: de trekker staat bij de deur van de garage
  world.vehicles.length = 0; world.money = 3000;
  const msg = list.find((x) => x.id === 'v-trekker').buy();
  assert.ok(msg && !/mislukt/.test(msg), msg);
  const o = S.getOwnedEntries().find((e) => e.key === 'trekker');
  assert.ok(Math.hypot(o.v.x - l.fx, o.v.y - l.fy) < 90, 'de trekker is niet bij het loket afgeleverd');
  S.removeOwnedEntry(world, 'trekker');
  closeShopMenu({ save: false });
  world.input = null;
});

t('de pomp (Pomp & Poets) heeft geen loket en het dak van de pomp staat op twee palen', () => {
  const pompen = G.getGaragesForRender().filter((s) => s.kind === 'pomp');
  assert.ok(pompen.length > 10 && pompen.every((s) => !s.loket));
  const src = read('garages.js');
  assert.ok(/for \(const px of \[-1\.9, 2\.9\]\)/.test(src), 'het pompdak hangt nog aan één paal');
});

// --- 6. de borden van landwinkels hangen aan de echte muur ----------------------------------------------------------------------------------
t('het bord (en de luifel) van elke winkel hangt op de echte muur van het gebouw, de normaal wijst naar buiten', async () => {
  const U = await import('../game/js/util.js');
  let n = 0, worst = 0, worstName = '';
  for (const s of shops) {
    if (!s.face) continue;
    n++;
    let best = 1e9, own = null;
    for (const b of map.buildingsNear(s.face.x, s.face.y, 8)) {
      const P = b.pts;
      for (let i = 0; i < P.length; i++) { const c = U.closestPointOnSegment(s.face.x, s.face.y, P[i][0], P[i][1], P[(i + 1) % P.length][0], P[(i + 1) % P.length][1]); if (Math.sqrt(c.dist2) < best) { best = Math.sqrt(c.dist2); own = b; } }
    }
    if (best > worst) { worst = best; worstName = s.name; }
    const out = { x: s.face.x + s.face.nx * 0.4, y: s.face.y + s.face.ny * 0.4 };
    const inside = !!own && pointIn(out.x, out.y, own.pts);
    if (s.country) assert.ok(!inside, `${s.name}: het bord wijst het gebouw in`);   // (de stadsgevels staan buiten deze opdracht)
  }
  console.log(`  ${n} gevelborden, het verste staat ${worst.toFixed(2)} m van een muur (${worstName})`);
  assert.ok(worst <= 0.3, `${worstName}: het bord hangt ${worst.toFixed(1)} m van de muur`);
});

// --- 7. winkel en interieur zeggen hetzelfde ------------------------------------------------------------------------------------------------
t('een winkel met een interieur opent bij de balie zijn eigen menu, en een dealer nooit ruitenvloeistof (interiors.js bindt op soort)', async () => {
  const I = await import('../game/js/interiors.js');
  const inter = await import('../game/js/shopbind.js');
  I.initInteriors(world);
  let bound = 0, outsideOnly = 0, mismatch = [], shared = [];
  for (const s of shops) {
    if (s.type === 'heli' || s.type === 'boot' || s.type === 'eikea') continue;
    const cand = map.buildingsNear(s.x, s.y, 10).filter((b) => b.pts && !b.dropped);
    for (const b of cand) if (b.entrance === undefined) b.entrance = null; // zoals de gevelbouw bij een pand zonder deur
    for (const b of cand) I.pinInterior(b);
    const has = I.markerHasInterior(s);
    const match = cand.map((b) => I.interiorShopOf(b)).filter((x) => x && x.type === s.type);
    if (has) {
      bound++;
      if (!match.length && (s.country || s.type === 'auto' || s.type === 'tuning')) mismatch.push(`${s.name}: de deur belooft een balie, maar die opent iets anders`);
      else if (!match.length) shared.push(s.name);
    } else outsideOnly++;
    for (const b of cand) I.releaseInterior(b);
    // het kernstuk: een dealer met een werkplaats vlakbij is gebonden
    if (s.country && s.type === 'auto') {
      const werk = cand.some((b) => { const rec = I.planForScene(b); return rec && rec.ok && inter.countryShopFits('auto', rec.plan) && rec.plan.kind === 'garage'; });
      if (werk && !has) mismatch.push(`${s.name}: een werkplaats vlakbij, maar de dealer bindt er niet aan`);
    }
  }
  console.log(`  ${bound} winkels met een balie-menu, ${outsideOnly} alleen buiten, ${shared.length} stadswinkels delen hun pand met een andere winkel (de eerste wint: ${shared.join(', ')})`);
  assert.deepEqual(mismatch, [], mismatch.join('\n'));
});

t('de balie van een dealer bindt aan zijn winkel in de bron: gameShopOf kent landwinkels, de speler is niet geblokkeerd door de missiepoort', () => {
  const src = read('interiors.js');
  assert.ok(/countryShopFits/.test(src) && /markerFits/.test(src), 'interiors.js bindt landwinkels niet op soort');
  // de poort van de speler (playergate.js) houdt een winkel niet tegen: geen import in de winkelcode
  for (const f of ['shops.js', 'interiors.js', 'garages.js', 'shopui.js']) assert.ok(!/playergate/.test(read(f)), `${f} gebruikt playergate`);
});

// --- 8. alle balies en loketten staan op de vloer: buiten (kiosk, loket) en binnen (balie, toonbank) ----------------------------------
// #1855: op het reliëf (#269) staat een pand op de laagste grond onder zijn voetafdruk (terrainlift.js buildingLift, zo bouwen scene3d en
// interiors.js): de hoge kant zakt in de helling, niets zweeft. De vloer mag dan onder de straat liggen, hoogstens zoveel als het terrein onder
// het pand zelf verschilt, en nooit erboven. Zonder reliëf (vlakke wereld) blijft de eis: vloer = straat.
t('balies binnen en bordpalen buiten staan op de grond: de vloer van elk winkelinterieur zweeft niet en ligt niet dieper dan het terrein onder het pand', async () => {
  const I = await import('../game/js/interiors.js');
  const { buildingLift } = await import('../game/js/terrainlift.js');
  const { pointInPolygon, closestPointOnSegment } = await import('../game/js/util.js');
  // buildingsNear geeft alle panden van de rastercel (tot 100 m ver, op een wierde meters hoger): alleen het pand bij de winkel telt
  const bij = (x, y, P) => pointInPolygon(x, y, P) || P.some((p, i) => closestPointOnSegment(x, y, p[0], p[1], P[(i + 1) % P.length][0], P[(i + 1) % P.length][1]).dist2 <= 9);
  I.initInteriors(world);
  let rooms = 0, worst = 0, worstName = '';
  for (const s of shops) {
    if (s.type === 'heli' || s.type === 'boot') continue;
    const cand = map.buildingsNear(s.x, s.y, 10).filter((b) => b.pts && !b.dropped && bij(s.x, s.y, b.pts));
    for (const b of cand) if (b.entrance === undefined) b.entrance = null;
    for (const b of cand) {
      const rec = I.pinInterior(b);   // the plan (null: no interior)
      I.releaseInterior(b);
      if (!rec || !rec.ok && rec.ok !== undefined) continue;
      const fr = rec.frame || (rec.plan && rec.plan.frame);
      if (!fr) continue;
      rooms++;
      const street = map.spawnZ(s.x, s.y);
      let dz;
      if (map.terrainOn) {
        const floor = buildingLift(map, b);
        const hoog = Math.max(...b.pts.map((p) => map.terrainAt(p[0], p[1])));
        dz = Math.max(floor - street, street - floor - (hoog - floor));
      } else dz = Math.abs(map.groundHeightAt(fr.ox, fr.oy, 60) - street);
      if (dz > worst) { worst = dz; worstName = s.name; }
    }
    // a free-standing sign (kiosk): the posts and the board are on the ground the door stands on
    if (s.kiosk && !s.face) assert.ok(Math.abs(map.spawnZ(s.x, s.y)) < 0.5, `${s.name}: de kioskpalen staan niet op de grond`);
  }
  console.log(`  ${rooms} interieurs, de grootste hoogte-afwijking tussen vloer en straat is ${worst.toFixed(2)} m (${worstName})`);
  assert.ok(worst < 0.3, `${worstName}: de vloer ligt ${worst.toFixed(2)} m naast de straat`);
  assert.ok(rooms >= 20, 'te weinig interieurs gemeten');
});

for (const [name, fn] of tests) {
  n++;
  try { await fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n').slice(0, 4).join(' | ')); }
}
console.log(`garage_kopen_test: ${n - fails}/${n} gelukt${fails ? `, ${fails} MISLUKT` : ''}; ${boughtAt} trekkers gekocht bij ${dealers.length} dealers`);
process.exit(fails ? 1 : 0);
