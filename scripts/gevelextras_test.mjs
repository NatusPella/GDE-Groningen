// Gevel- en dakdetails per bouwjaar en soort (#1353): dakgoot, regenpijp en erker. Pure regels plus de echte generator op verzonnen panden.
//   node scripts/gevelextras_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { gootPlan, pijpKant, erkerPlan, wederopbouwPlan, isKopgevel, kolomPlekken, zetWederopbouwGevel, WEDEROPBOUW } from '../game/js/gevelextras.js';
const { buildBuildingMesh } = await import('../game/js/models3d_buildings.js');
let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };

t('dakgoot: geen bij industrie, kerk of woonboot; zink voor 1945, aluminium tot 1990, antraciet daarna; een monument krijgt zink', () => {
  for (const a of ['industrial', 'church', 'houseboat']) assert.equal(gootPlan({ era: 2, archetype: a }), null);
  assert.equal(gootPlan({ era: 1 }).color, gootPlan({ era: 2 }).color);
  assert.notEqual(gootPlan({ era: 3 }).color, gootPlan({ era: 2 }).color);
  assert.notEqual(gootPlan({ era: 5 }).color, gootPlan({ era: 3 }).color);
  assert.equal(gootPlan({ era: 5, hist: true }).color, gootPlan({ era: 1 }).color);
  assert.ok(gootPlan({ era: 2 }).h > gootPlan({ era: 5 }).h, 'een hanggoot is groter');
});
t('pijpkant: beide kanten komen voor en het is deterministisch', () => { assert.equal(pijpKant(0.1), -1); assert.equal(pijpKant(0.9), 1); });
t('erker: alleen voor 1945 of in een monumentgebied, nooit in een winkel, tegen een buur of bij een korte gevel; nooit in de deurtravee', () => {
  const basis = { era: 2, archetype: 'house', n: 4, doorBay: 0, bw: 2.5, w: 1.0, floorH: 3, floorCount: 2, r: 0.1 };
  const e = erkerPlan(basis);
  assert.ok(e && e.bay !== 0 && e.bay >= 0 && e.bay < 4 && e.hw >= 0.7 && e.uit > 0.3 && e.uit < 0.8);
  for (const era of [0, 3, 4, 5]) assert.equal(erkerPlan({ ...basis, era }), null, 'era ' + era);
  assert.ok(erkerPlan({ ...basis, era: 5, hist: true }));
  assert.equal(erkerPlan({ ...basis, shop: true }), null); assert.equal(erkerPlan({ ...basis, party: true }), null);
  assert.equal(erkerPlan({ ...basis, n: 2 }), null); assert.equal(erkerPlan({ ...basis, archetype: 'industrial' }), null);
  assert.equal(erkerPlan({ ...basis, r: 0.9 }), null);
  for (let door = 0; door < 4; door++) assert.notEqual(erkerPlan({ ...basis, doorBay: door }).bay, door);
});
const mk = (x, y, w, d, extra) => ({ pts: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], bounds: [x, y, x + w, y + d], h: 3, type: 'house', ...extra });
const tris = (g) => { let k = 0; g.traverse((o) => { if (o.geometry && o.geometry.attributes.position) k += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return k; };
t('de generator: oudere woningen krijgen soms een erker en de drie periodes hebben elk een eigen goot; alles is eindig en deterministisch', () => {
  let erkers = 0;
  for (let i = 0; i < 60; i++) {
    const b = mk(500 + i * 23, 700 + (i % 7) * 31, 14, 10, { year: 1925 });
    const g = buildBuildingMesh(b);
    if (b.erker) { erkers++; assert.ok(b.erker.hw > 0.5 && Number.isFinite(b.erker.c)); }
    g.traverse((o) => { if (o.geometry && o.geometry.attributes.position) for (const v of o.geometry.attributes.position.array) assert.ok(Number.isFinite(v)); });
  }
  assert.ok(erkers >= 3, 'erkers: ' + erkers);
  const jong = mk(900, 900, 14, 10, { year: 2012 });
  buildBuildingMesh(jong);
  assert.equal(jong.erker, undefined, 'een nieuwbouwwoning krijgt geen erker');
  const a = mk(1200, 1200, 10, 12, { year: 1930 }), c = mk(1200, 1200, 10, 12, { year: 1930 });
  assert.equal(tris(buildBuildingMesh(a)), tris(buildBuildingMesh(c)), 'zelfde pand, zelfde geometrie');
});
t('wederopbouwflat: plan alleen met de stand aan, voor era 3 flats vanaf drie lagen; kolommen verdeeld, kopgevels blind', () => {
  const basis = { era: 3, archetype: 'apartments', floorCount: 4, longest: 40 };
  zetWederopbouwGevel(false);
  assert.equal(wederopbouwPlan(basis), null, 'standaard uit: beeldneutraal');
  zetWederopbouwGevel(true);
  const p = wederopbouwPlan(basis);
  assert.ok(p && p.balustradeColor === WEDEROPBOUW.balustradeColor);
  for (const alt of [{ era: 2 }, { era: 4 }, { archetype: 'house' }, { floorCount: 2 }, { hist: true }, { longest: 6 }]) assert.equal(wederopbouwPlan({ ...basis, ...alt }), null, JSON.stringify(alt));
  const ks = kolomPlekken(p, 40);
  assert.equal(ks.length, 3); assert.ok(ks.every((c, i) => c > 1 && c < 39 && (i === 0 || c > ks[i - 1])));
  assert.deepEqual(kolomPlekken(p, 8), [], 'een korte gevel krijgt geen kolom');
  assert.ok(isKopgevel(p, 10, false)); assert.ok(!isKopgevel(p, 10, true)); assert.ok(!isKopgevel(p, 30, false)); assert.ok(!isKopgevel(null, 10, false));
  zetWederopbouwGevel(false);
});
t('wederopbouwflat in de generator: met de stand andere geometrie dan zonder (blinde koppen weg, balustrades erbij), zonder de stand gelijk, alles eindig', () => {
  const flat = (year = 1958) => mk(300, 300, 36, 12, { year, type: 'apartments', h: 14 });
  zetWederopbouwGevel(false);
  const uit = tris(buildBuildingMesh(flat()));
  zetWederopbouwGevel(true);
  const g = buildBuildingMesh(flat());
  const aan = tris(g);
  const nieuw = tris(buildBuildingMesh(flat(2005)));
  zetWederopbouwGevel(false);
  assert.ok(aan !== uit, `aan ${aan} uit ${uit}`);
  g.traverse((o) => { if (o.geometry && o.geometry.attributes.position) for (const v of o.geometry.attributes.position.array) assert.ok(Number.isFinite(v)); });
  assert.equal(tris(buildBuildingMesh(flat())), uit, 'weer uit: dezelfde geometrie als eerst');
  assert.equal(nieuw, tris(buildBuildingMesh(flat(2005))), 'nieuwbouw verandert niet met de stand');
});
console.log(`gevelextras_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
