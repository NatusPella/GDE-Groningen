// Kleding met meer detail (#1151): atlas, catalogus, herkenbaarheid in de pure laag, budgetten, het modulaire model, de rolkoppeling, vermomming en de galerij.
//   node scripts/kleding_detail_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const THREE = await import('three');
const A = await import('../game/js/outfitatlas.js');
const D = await import('../game/js/clothingdata.js');
const O = await import('../game/js/outfitdetail.js');
const C = await import('../game/js/clothing.js');
const R = await import('../game/js/outfitrol.js');
const OR = await import('../game/js/outfitreact.js');
const DG = await import('../game/js/disguise.js');
const M = await import('../game/js/modularpeople.js');
const W = await import('../game/js/modularwear.js');
const G = await import('./kleding_galerij.mjs');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));
M.PERSON_LOD.fit = false;   // de tests lezen de punten van de kledingdelen in het mesh terug: zonder de budgetvereenvoudiging van het niveau

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '|', e.message.split('\n')[0]); } };
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const BODIES = [{ female: false, build: 'normal', age: 'adult' }, { female: true, build: 'slim', age: 'adult' }, { female: false, build: 'heavy', age: 'old' }];

t('atlas: vakken binnen de textuur, embleemrijen 16 breed, geen dubbele plek, alle kanalen geldig', () => {
  assert.equal(A.CELL_IDS.length <= A.ATLAS.cols * A.ATLAS.rows, true);
  const seen = new Set();
  for (const id of A.CELL_IDS) {
    const r = A.cellRect(id);
    assert.ok(r && r.x >= 0 && r.y >= 0 && r.x + r.w <= A.ATLAS.width && r.y + r.h <= A.ATLAS.height, id);
    assert.ok(!seen.has(r.index), 'dubbele plek ' + id); seen.add(r.index);
    let tel = 0;
    for (let y = 0; y < A.ATLAS.cellH; y++) for (let x = 0; x < A.ATLAS.cellW; x++) { const c = A.texel(id, x, y); assert.ok(c === '.' || c in A.CHANNELS, id + ' teken ' + c); if (c !== '.') tel++; }
    assert.ok(tel > 0, 'leeg vak ' + id);
  }
  for (const [id, rows] of Object.entries(A.EMBLEM_ROWS)) { assert.ok(rows.length <= 16, id); for (const r of rows) assert.equal(r.length, 16, `${id}: rijbreedte`); }
  const ras = A.rasterAtlas();
  assert.equal(ras.length, A.ATLAS.width * A.ATLAS.height);
  assert.ok(ras.every((b) => b <= 5));
  assert.equal(A.texel('streep_v', 99, 0), '.');
});

t('atlas: het enige woord is het algemene POLITIE (geen korpsnaam of lettertype), het wapen is dat van de verzonnen club', () => {
  const src = fs.readFileSync(new URL('../game/js/outfitatlas.js', import.meta.url), 'utf8');
  assert.ok(src.includes("wordCell('POLITIE')") && (src.match(/wordCell\(/g) || []).length === 3, 'alleen POLITIE als woord');
  assert.deepEqual(Object.keys(A.EMBLEM_ROWS).filter((k) => /^logo$|korps|nationale/i.test(k)), []);
});

t('catalogus: de nieuwe stukken staan achteraan, de oude volgorde en het palet zijn onaangeroerd, elk stuk en elke look is geldig', () => {
  assert.equal(sha(D.ITEMS.slice(0, 67).map((i) => i.id).join(',')), '49830dbafc854dd1');
  assert.equal(D.ITEM_INDEX.stadssjaal, 92);
  const nieuw = D.ITEMS.slice(93);
  assert.ok(nieuw.length >= 24 && nieuw[0].id === 'dienstoverhemd');
  for (const it of nieuw) {
    assert.ok(D.SLOT_IDS.includes(it.slot) && it.colors.length && it.colors.every((c) => D.PALETTE[c]), it.id);
    assert.ok(it.price >= 8 && it.price <= 250 && !it.npc, `${it.id}: prijs ${it.price}`);
    assert.ok(it.kind in D.KIND_LOOK, `${it.id}: soort ${it.kind}`);
  }
  for (const l of D.LOOKS) for (const p of l.pieces) assert.ok(D.parsePiece(p), `${l.id}: ${p}`);
  for (const [role, pool] of Object.entries(D.ROLE_POOLS)) for (const [key, list] of Object.entries(pool)) {
    if (key === 'sets') { for (const [, set] of list) for (const p of set) assert.ok(D.parsePiece(p), `${role}: ${p}`); continue; }
    for (const [id, , cols] of list) {
    if (!id) continue;
    const it = D.ITEM_BY_ID[id]; assert.ok(it, `${role}: ${id}`);
    if (cols) for (const c of cols) assert.ok(it.colors.includes(c), `${role}: ${id}.${c}`);
    }
  }
});

t('merkenregister: geen echte merken, clubs of korpsnamen in de nieuwe stukken, looks, reacties, outfits en de galerij', () => {
  const VERBODEN = /\b(nike|adidas|puma|umbro|fc groningen|euroborg|nationale politie|politie nederland|politie\.nl|korps|arriva|qbuzz|ns |brandweer nederland|rode kruis|ambulance zorg|heineken|grolsch|albert heijn|jumbo|hema|gemeente groningen)\b/i;
  const teksten = [];
  for (const it of D.ITEMS.slice(93)) teksten.push(it.label, it.desc);
  for (const l of D.LOOKS) teksten.push(l.label, l.desc);
  for (const [k, v] of Object.entries(OR.OUTFIT_LINES)) if (k.startsWith('look:')) teksten.push(...v);
  for (const d of O.OUTFIT_DEFS) teksten.push(d.label);
  teksten.push(G.galerijHtml().replace(/<[^>]+>/g, ' '));
  for (const s of teksten) assert.ok(!VERBODEN.test(s), 'echte naam in: ' + String(s).slice(0, 80));
  for (const it of D.ITEMS.filter((i) => /^(dienst)/.test(i.id) && i.slot !== 'bottom')) assert.ok(/verkleedset|overhemd/i.test(it.label), it.label + ' is een verkleedset');
});

t('onderdelen: elke sleutel hoort bij een stuk, kleuren zijn namen uit het detailpalet of afgeleiden, atlasvakken bestaan', () => {
  const ok = new Set([...O.DETAIL_NAMES, 'base', 'base!', 'shade', 'light', 'soft', 'lit', 'contrast', 0]);
  for (const [key, def] of Object.entries(O.DETAIL_DEFS)) {
    assert.ok(D.ITEM_BY_ID[key.split('.')[0]], key);
    for (const p of def.parts) {
      if (p.k === 'decal') { assert.ok(A.hasCell(p.cell) && p.ch.length <= 4 && p.cols >= 1 && p.rows >= 1 && p.y1 > p.y0, `${key}: ${p.cell}`); for (const c of p.ch) assert.ok(ok.has(c), `${key}: kleur ${c}`); }
      else assert.ok(ok.has(p.color), `${key}: kleur ${p.color}`);
      assert.ok(p.lod === 0 || p.lod === 1, key);
    }
  }
});

t('outfits: alle onderdelen aanwezig en elk stuk geldig; elk bestaand detailstuk geeft vlakken zonder NaN', () => {
  assert.ok(O.OUTFIT_DEFS.length >= 17);
  for (const d of O.OUTFIT_DEFS) {
    assert.ok(Object.keys(d.worn).length >= 3 && d.worn.bottom && d.worn.shoes, d.id);
    for (const [slot, p] of Object.entries(d.worn)) { const x = D.parsePiece(p); assert.ok(x && x.item.slot === slot, `${d.id}: ${p}`); }
    for (const b of BODIES) {
      const g = O.buildQuads(O.detailFor(d.worn), O.surfaceOf(b), 1);
      for (const q of [...g.chest, ...g.head, ...g.arm]) { assert.ok(q.q.every((p) => p.every(Number.isFinite)) && Number.isFinite(q.c), d.id); }
    }
  }
  for (const k of ['supporter', 'politie', 'brandweer', 'ambulance', 'gemeente', 'bouwvakker', 'schipper', 'horeca']) assert.ok(O.detailFor(O.OUTFIT_BY_ID[k].worn).length >= 1, k);
});

t('begroting: driehoeken en meshes binnen het figuurbudget, voor elke lichaamsvorm; de menigte houdt minder dan dichtbij', () => {
  for (const d of O.OUTFIT_DEFS) for (const b of BODIES) {
    const sf = O.surfaceOf(b), e = O.detailFor(d.worn);
    const near = O.detailBudget(e, sf, 1), far = O.detailBudget(e, sf, 0);
    assert.ok(near.tris <= O.DETAIL_BUDGET.trisNear && near.meshes <= O.DETAIL_BUDGET.meshes, `${d.id}: ${near.tris} dichtbij`);
    assert.ok(far.tris <= O.DETAIL_BUDGET.trisFar && far.tris <= near.tris, `${d.id}: ${far.tris} afstand`);
    assert.ok(e.reduce((s, x) => s + x.def.parts.length, 0) <= O.DETAIL_BUDGET.partsNear, `${d.id}: te veel onderdelen`);
  }
});

t('vlakken liggen op de romp: een decal ligt 3 tot 8 mm boven het oppervlak', () => {
  const sf = O.surfaceOf(BODIES[0]);
  const g = O.buildQuads(O.detailFor(O.OUTFIT_BY_ID.supporter.worn).filter((e) => e.key === 'supportershirt'), sf, 1);
  assert.ok(g.chest.length > 20);
  for (const q of g.chest) for (const p of q.q) {
    const y = p[1] + O.CHEST_Y, a = Math.atan2(p[2], p[0]), over = Math.hypot(p[0], p[2]) - sf(y, a);
    assert.ok(over > 0.002 && over < 0.012, 'afstand ' + over);
  }
});

t('herkenbaarheid: het patroon van elke outfit komt overeen met de definitie, op afstand en dichtbij', () => {
  for (const d of O.OUTFIT_DEFS) { assert.deepEqual(O.checkHerkenning(d), [], d.id); assert.deepEqual(O.checkHerkenning(d, 1), O.checkHerkenning(d, 1)); }
  // de scherpe eisen uit de opdracht
  const pol = O.histogram(O.cardRegion(O.outfitCard(O.OUTFIT_BY_ID.politie.worn, { level: 0 }), 'romp'));
  assert.ok(pol.donkerblauw >= 0.6 && pol.reflect >= 0.03, JSON.stringify(pol));
  const polBenen = O.histogram(O.cardRegion(O.outfitCard(O.OUTFIT_BY_ID.politie.worn, { level: 0 }), 'benen'));
  assert.ok(polBenen.zwart >= 0.7, 'zwarte broek');
  const sup = O.cardRegion(O.outfitCard(O.OUTFIT_BY_ID.supporter.worn, { level: 0 }), 'romp'), h = O.histogram(sup), m = O.streepMetriek(sup);
  assert.ok(Math.abs(h.groen - 0.5) < 0.12 && Math.abs(h.wit - 0.5) < 0.12, JSON.stringify(h));
  assert.ok(m.zuiverheid >= 0.9 && m.wissels >= 6 && O.rijZuiverheid(sup) < 0.75, `verticaal: ${m.zuiverheid} ${m.wissels} rij ${O.rijZuiverheid(sup)}`);
  const bf = O.histogram(O.cardRegion(O.outfitCard(O.OUTFIT_BY_ID.brandweer.worn, { level: 0 }), 'romp'));
  assert.ok(bf.rood >= 0.55, 'brandweer rood');
});

t('LOD: op afstand blijft het dominante kleurblok gelijk aan dichtbij (verschil hoogstens 20 procentpunt)', () => {
  for (const d of O.OUTFIT_DEFS) {
    const a = O.histogram(O.cardRegion(O.outfitCard(d.worn, { level: 0 }), 'romp')), b = O.histogram(O.cardRegion(O.outfitCard(d.worn, { level: 1 }), 'romp'));
    const top = (x) => Object.entries(x).sort((p, q) => q[1] - p[1])[0];
    assert.equal(top(a)[0], top(b)[0], `${d.id}: dominante klasse`);
    assert.ok(Math.abs(top(a)[1] - (b[top(a)[0]] || 0)) <= 0.2, `${d.id}: aandeel`);
  }
});

t('rollen: NPC met een rol draagt de bijbehorende outfit (vaste kleuren), deterministisch; outfitVoorRol en wedstrijddag', () => {
  for (const d of O.OUTFIT_DEFS.filter((x) => D.UNIFORM_ROLES.has(x.rol) && !['loonwerker', 'marktkoopman', 'wielrenner', 'festivalganger', 'student', 'horecamedewerker', 'supporter'].includes(x.rol))) {   // de supporter heeft twaalf sets: kleding_supporter_test.mjs
    for (let s = 1; s <= 30; s++) {
      const w = C.npcOutfit(s * 13, d.rol, {});
      assert.deepEqual(w, C.npcOutfit(s * 13, d.rol, {}), d.rol + ' deterministisch');
      const fails = O.checkHerkenning({ ...d, worn: { ...w, hat: undefined }, herken: { romp: d.herken.romp } }, 0);
      assert.deepEqual(fails, [], `${d.rol} zaad ${s}`);
    }
  }
  const a = R.outfitVoorRol('agent', 7), b = R.outfitVoorRol('politie', 7);
  assert.deepEqual(a.worn, b.worn); assert.ok(a.detail && a.detail.length >= 2 && a.look.look.detail);
  for (const rol of R.ROLLEN) { const x = R.outfitVoorRol(rol, 3); assert.ok(x.worn.top || x.worn.outer, rol); assert.ok(D.ROLE_POOLS[x.pool], rol); }
  const sups = R.supportersVoorWedstrijd(5, 12);
  assert.equal(sups.length, 12);
  assert.equal(new Set(sups.map((s) => JSON.stringify(s.worn))).size >= 4, true, 'variatie');
  for (const s of sups) assert.ok(/\.(groenwit|groen|wit|bos)$/.test(s.worn.top), 'groen of wit bovenstuk');
  let supp = 0;
  for (let i = 0; i < 400; i++) if (C.pedRole(i * 3.3, { area: 'centrum', hour: 14, matchday: 1 }) === 'supporter') supp++;
  let geen = 0;
  for (let i = 0; i < 400; i++) if (C.pedRole(i * 3.3, { area: 'centrum', hour: 14 }) === 'supporter') geen++;
  assert.ok(supp > 100 && geen === 0, `wedstrijddag: ${supp}, gewone dag: ${geen}`);
});

t('vermomming en reactie: een nepuniform valt op, de supporter wordt gegroet, de politie raakt een ster kwijt bij omkleden', () => {
  const agent = O.OUTFIT_BY_ID.politie.worn, kaal = { top: 'tshirt.wit', bottom: 'jeans.jeans', shoes: 'gympen.wit' };
  assert.equal(OR.outfitKey(agent), 'look:agent');
  assert.ok(OR.outfitLine(agent, 0.1) && OR.outfitStare(agent, 12) > 0 && OR.outfitStare(kaal, 12) === 0);
  assert.equal(OR.outfitKey(O.OUTFIT_BY_ID.supporter.worn), 'look:supporter');
  assert.ok(DG.disguiseStars(kaal, agent) >= 1);
  for (const l of D.LOOKS) assert.ok((OR.OUTFIT_LINES['look:' + l.id] || []).length >= 3, l.id);
});

t('winkel: de nieuwe stukken staan in een afdeling met een prijskaartje', () => {
  const afd = new Set();
  for (const it of D.SHOP_ITEMS.filter((i) => D.ITEM_INDEX[i.id] >= 93)) { assert.ok(it.price > 0 && it.profiles.length, it.id); it.profiles.forEach((p) => afd.add(p));  }
  for (const p of afd) assert.ok(D.PROFILES[p], p);
  for (const it of ['dienstvest', 'supportershirt', 'brandweerjas', 'bouwhelm', 'zonnehoed']) assert.ok(D.SHOP_ITEMS.some((i) => i.id === it), it);
});

t('Samen spelen: de outfitcode draagt elke outfit zonder groei per speler en elke client leidt hetzelfde detail af', () => {
  const maxLen = 2 + 3 + 1 + 4 * D.SLOT_IDS.length;
  for (const d of O.OUTFIT_DEFS) {
    const code = C.encodeOutfit(d.worn);
    assert.ok(code.length <= maxLen && code.length <= 4 + 4 + 4 * 8, `${d.id}: ${code.length} tekens`);
    const back = C.decodeOutfit(code);
    assert.deepEqual(back, d.worn, d.id);
    assert.deepEqual(O.detailLook(back), O.detailLook(d.worn), d.id + ' detail');
  }
  // een oudere client kent de nieuwe stukken niet: onbekende nummers worden overgeslagen, zonder fout
  const code = C.encodeOutfit(O.OUTFIT_BY_ID.politie.worn).replace(/^(k\d.{4})/, '$1') + 'zzzz';
  assert.ok(C.decodeOutfit(code));
  assert.equal(O.DETAIL_VERSION, 2);
});

t('modulair model: elke outfit wordt een mens met één mesh, het detail zit in de lijf-geometrie en kost geen extra materiaal', () => {
  const mats = (m) => { const s = new Set(); m.traverse((x) => { if (x.isMesh) [].concat(x.material).forEach((k) => s.add(k)); }); return s.size; };
  const meshes = (m) => { let c = 0; m.traverse((x) => { if (x.isMesh) c++; }); return c; };
  for (const variant of ['male', 'female']) {
    const kaal = M.buildModularFromAppearance({ skin: 0xd9a47a, seed: 5, variant, shirt: 0x3f6ea8 });
    for (const d of O.OUTFIT_DEFS) {
      const ol = C.outfitToLook(d.worn, {});
      const m = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 5, variant, look: ol.look });
      assert.ok(m && m.userData.qRig, `${d.id} ${variant}`);
      assert.equal(meshes(m), meshes(kaal), `${d.id}: extra meshes`);
      assert.equal(mats(m), mats(kaal), `${d.id}: extra materialen`);
      const nodes = (() => { let c = 0; m.traverse(() => c++); return c; })();
      assert.ok(nodes <= 40, `${d.id}: ${nodes} knopen`);
      const key = JSON.stringify(ol.look.detail);
      if (!ol.look.detail) continue;
      assert.ok(m.userData.qLook.wear.includes('outfitdetail'), `${d.id}: wear`);
      const w = [...m.userData.qRig.wearCache.entries()].find(([k, v]) => v && v.id === 'outfitdetail' && k.includes(JSON.stringify(ol.look.detail)) && k.includes('"level":1'));   // met volume komt er een lift bij (kledingvolume.js)
      assert.ok(w, `${d.id}: kledingdeel gebouwd`);
      const wr = w[1], bones = m.userData.qRig.man.bones;
      assert.ok((wr.tris >= 8 || ol.look.volume) && wr.tris <= W.WEAR_REGISTER.outfitdetail.norm.tris[1], `${d.id}: ${wr.tris} driehoeken`);   // een outfit helemaal in volume heeft geen platte vlakken meer nodig
      assert.ok(wr.pos.every(Number.isFinite) && wr.bone.every((b) => b >= 0 && b < bones.length), `${d.id}: eindige punten`);
      let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < wr.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], wr.pos[i]); hi[i % 3] = Math.max(hi[i % 3], wr.pos[i]); }
      assert.ok(lo[1] > 0.6 && hi[1] < 2.0 && lo[0] > -0.5 && hi[0] < 0.5 && lo[2] > -0.5 && hi[2] < 0.5, `${d.id}: binnen het lichaamsvolume ${lo} ${hi}`);
    }
  }
});

t('modulair model: een gewone voorbijganger krijgt alleen de grote kleurblokken (niveau 0), een speler alles', () => {
  const w = O.OUTFIT_BY_ID.politie.worn, ol = C.outfitToLook(w, {});
  const crowd = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 9, variant: 'male', look: ol.look, vary: true });
  assert.ok(crowd.userData.qLook.wearParams.outfitdetail.level === 0);
  const own = M.buildModularFromAppearance({ ...ol, skin: 0xd9a47a, seed: 9, variant: 'male', look: ol.look });
  assert.ok(own.userData.qLook.wearParams.outfitdetail.level === 1);
});

{
  const Mdl = await import('../game/js/models3d_outfitdetail.js');
  const mk = () => { const g = new THREE.Group(); g.userData.chest = new THREE.Group(); g.userData.head = new THREE.Group(); g.userData.elbowL = new THREE.Group(); g.userData.elbowR = new THREE.Group(); g.add(g.userData.chest, g.userData.head, g.userData.elbowL, g.userData.elbowR); return g; };
  t('eigen model: extra meshes delen één materiaal, hoogstens vier, geometrie gedeeld', () => {
    const mats = new Set();
    for (const d of O.OUTFIT_DEFS) {
      const p = mk(), ol = C.outfitToLook(d.worn, {});
      const made = Mdl.attachOutfitDetail(p, ol.look.detail, { build: 'normal' }, 1);
      assert.ok(made.length <= 4, d.id);
      for (const m of made) { mats.add(m.material); assert.ok(m.geometry.userData.shared); }
    }
    assert.equal(mats.size, 1, 'één gedeeld materiaal');
    assert.equal(Mdl.attachOutfitDetail(mk(), null, {}, 1).length, 0);
  });
}

t('galerij: docs/kleding-galerij.html bestaat, noemt elke outfit en klopt met de code', () => {
  const f = new URL('../docs/kleding-galerij.html', import.meta.url);
  assert.ok(fs.existsSync(f));
  const cur = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), html = G.galerijHtml();
  for (const d of O.OUTFIT_DEFS) assert.ok(cur.includes(`id="${d.id}"`), d.id);
  assert.equal(cur, html, 'draai node scripts/kleding_galerij.mjs');
});

console.log(fails ? `FAIL: ${fails} van ${n}` : `kleding_detail_test: ${n} tests ok`);
process.exit(fails ? 1 : 0);
