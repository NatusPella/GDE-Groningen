// Echte reizigers in de trein (29-11): gebakken modulaire mensen in plaats van blokken, een begrensd driehoeksbudget per wagen,
// deterministisch per zaadje en per uur.   node scripts/trainpassengers_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const L = await import('../game/js/treinlayout.js');
const TP = await import('../game/js/trainpassengers.js');
const { TRAIN_TYPES } = await import('../game/js/railway.js');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

const cfg = TRAIN_TYPES.virm || TRAIN_TYPES.gtw;
const cl = L.trainLayout(cfg).find((c) => c && c.kind === 'car');
ok(TP.bakedPassengerGeometry(L.passengers(cl, 3), cl.floorY) === null, 'zonder geladen rigs: geen gebakken reizigers (terugval op blokken)');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

// plafond en spits
for (const h of [3, 8, 12, 17, 21]) {
  const fill = L.paxFillAt(h), caps = L.paxCaps(fill);
  ok(caps.seated >= 5 && caps.seated <= 7 && caps.standing >= 0 && caps.standing <= 2, `uur ${h}: plafond ${caps.seated} zittend en ${caps.standing} staand`);
}
ok(L.paxFillAt(8) > L.paxFillAt(3) && L.paxFillAt(17) > L.paxFillAt(12), 'spits drukker dan nacht en middag');

// driehoeksbudget: een mens is ruim boven de norm van een blokfiguur en de wagen blijft onder het plafond
const MAXTRI = (7 + 2) * 1800;
let worst = 0;
for (let seed = 1; seed <= 12; seed++) {
  const pax = L.passengers(cl, seed, 0.55);
  const g = TP.bakedPassengerGeometry(pax, cl.floorY);
  const tris = g.index.count / 3;
  worst = Math.max(worst, tris);
  const n = pax.seated.length + pax.standing.length;
  ok(g.attributes.position.array.every(Number.isFinite), `zaad ${seed}: eindige geometrie`);
  ok(tris / n >= 1000, `zaad ${seed}: ${Math.round(tris / n)} driehoeken per reiziger (echte mensen, geen blokken)`);
  ok(!g.attributes.skinIndex && g.attributes.color, `zaad ${seed}: vaste geometrie met kleur, zonder huid`);
  // reizigers staan in de wagen: tussen de wanden en op of boven de vloer
  g.computeBoundingBox();
  ok(g.boundingBox.min.y > cl.floorY - 0.1 && g.boundingBox.max.y < cl.floorY + 2.1 && Math.abs(g.boundingBox.max.z) < L.WALL_Z + 0.2 && Math.abs(g.boundingBox.min.z) < L.WALL_Z + 0.2, `zaad ${seed}: binnen de wagen`);
}
ok(worst <= MAXTRI, `hoogstens ${MAXTRI} driehoeken per wagen (zwaarste ${worst})`);
// zelfde zaadje, zelfde mensen
const a = TP.bakedPassengerGeometry(L.passengers(cl, 5), cl.floorY), b = TP.bakedPassengerGeometry(L.passengers(cl, 5), cl.floorY);
ok(a.attributes.position.count === b.attributes.position.count && a.attributes.position.array.every((v, i) => v === b.attributes.position.array[i]), 'deterministisch per zaadje');
// minstens twee verschillende looks komen voor
const looks = new Set(); for (let s = 1; s <= 30; s++) for (const p of L.passengers(cl, s).seated) { const v = TP.variantOf(p); looks.add(`${v.female}${v.look}`); }
ok(looks.size >= 6, `${looks.size} verschillende reizigerslooks over 30 zaden`);
console.log(`${n - fails}/${n} trainpassengers ok`);
process.exit(fails ? 1 : 0);
