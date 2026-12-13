// Slijtage en variatie per voertuig (#1421, game/js/vehiclewear.js en applyVehicleWear in vehiclelook3d.js):
// deterministisch uit het id (host en gast zien hetzelfde), alleen gewone auto's, hoogstens 1 extra drawcall, binnen het voertuig.
//   node scripts/vehiclewear_test.mjs   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
const { wearFor, wearEligible, WEAR_STICKERS } = await import('../game/js/vehiclewear.js');
const { buildVehicleMesh } = await import('../game/js/models3d_vehicles.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };
const car = (id, name = 'sedan', len = 4.6, wid = 1.8, extra = {}) => ({ id, model: { name, len, wid, color: '#2e5f9e', maxSpeed: 20, accel: 5, brake: 9, ...(extra.model || {}) }, health: 100, ...(extra.v || {}) });

// deterministisch: zelfde id, zelfde slijtage; andere ids lopen uiteen
ok(JSON.stringify(wearFor(car(41))) === JSON.stringify(wearFor(car(41))), 'zelfde id geeft dezelfde slijtage');
const samples = Array.from({ length: 400 }, (_, i) => wearFor(car(i + 1)));
const share = (f) => samples.filter(f).length / samples.length;
ok(share((w) => w.dirt > 0) > 0.3 && share((w) => w.dirt > 0) < 0.9, 'een deel van de auto is vuil', String(share((w) => w.dirt > 0)));
ok(share((w) => w.dirt === 0) > 0.1, 'een deel blijft schoon');
ok(share((w) => w.rust > 0) > 0.03 && share((w) => w.rust > 0) < 0.3, 'roest is zeldzaam', String(share((w) => w.rust > 0)));
ok(share((w) => !!w.sticker) > 0.05 && share((w) => !!w.sticker) < 0.35, 'plakkers zijn zeldzaam', String(share((w) => !!w.sticker)));
ok(samples.every((w) => !w.sticker || WEAR_STICKERS.includes(w.sticker)), 'plakkers komen uit de lijst');
const roest = Array.from({ length: 400 }, (_, i) => wearFor(car(i + 1, 'hatch', 3.9, 1.7, { model: { rusty: true } })));
ok(roest.filter((w) => w.rust > 0).length > samples.filter((w) => w.rust > 0).length, 'een roestbak heeft vaker roest');

// wie komt in aanmerking
ok(!wearEligible(car(1, 'sedan', 4.6, 1.8, { v: { playerOwned: true } })), 'de eigen auto blijft schoon');
ok(!wearEligible(car(1, 'sedan', 4.6, 1.8, { v: { look: { finish: 'gloss' } } })), 'een getunede auto blijft zoals gekozen');
ok(!wearEligible(car(1, 'sedan', 4.6, 1.8, { v: { wrecked: true } })), 'een wrak niet');
ok(!wearEligible(car(1, 'sedan', 4.6, 1.8, { v: { isPolice: true } })), 'politie niet');
ok(!wearEligible(car(1, 'taxi')), 'taxi niet');
ok(!wearEligible({ id: 1, isBike: true, model: { name: 'bike' } }), 'fiets niet');
ok(wearEligible(car(1, 'hatch')), 'een gewone auto wel');

// beeld: het materiaal van dit voertuig kleurt, hoogstens 1 extra drawcall, overlay eindig en binnen het voertuig
let vuil = 0, overlays = 0;
for (let id = 1; id <= 120; id++) {
  const w = wearFor(car(id));
  const m = buildVehicleMesh(car(id));
  const kaal = buildVehicleMesh({ ...car(id), model: { ...car(id).model }, playerOwned: true });
  const mats = m.userData.body.material, kmats = kaal.userData.body.material;
  if (w.dirt) { vuil++; ok(mats[0].color.r !== kmats[0].color.r || mats[0].color.b !== kmats[0].color.b, 'vuil kleurt de lak', String(id)); ok(mats[0] !== kmats[0], 'materialen zijn per voertuig'); }
  else ok(Math.abs(mats[0].color.r - kmats[0].color.r) < 1e-9, 'schoon blijft schoon', String(id));
  ok((m.userData.wearCalls || 0) <= 1, 'hoogstens 1 drawcall', String(id));
  const ov = m.userData.wearOverlay;
  if (ov) {
    overlays++;
    const p = ov.geometry.attributes.position.array;
    ok(Array.from(p).every(Number.isFinite), 'overlay eindig', String(id));
    ov.geometry.computeBoundingBox();
    const bb = ov.geometry.boundingBox;
    ok(bb.min.x > -2.6 && bb.max.x < 2.6 && Math.abs(bb.max.z) < 1.1 && bb.min.y > 0.1 && bb.max.y < 1.2, 'overlay binnen het voertuig', JSON.stringify(bb));
    ok(w.rust > 0 || w.sticker, 'overlay alleen bij roest of plakker', String(id));
  } else ok(!w.rust && !w.sticker, 'geen overlay zonder roest en plakker', String(id));
}
ok(vuil > 20 && overlays > 5, 'er zijn vuile en beplakte auto\'s in de steekproef', `${vuil} ${overlays}`);
// dezelfde id bouwt twee keer hetzelfde (host en gast)
const a = buildVehicleMesh(car(77)), b = buildVehicleMesh(car(77));
ok(a.userData.body.material[0].color.getHex() === b.userData.body.material[0].color.getHex(), 'dezelfde id, dezelfde kleur');
ok(!!a.userData.wearOverlay === !!b.userData.wearOverlay, 'dezelfde id, dezelfde overlay');
// bussen, fietsen en boten raken we niet aan
const bus = buildVehicleMesh({ id: 5, isBus: true, model: { name: 'midibus', len: 8.4, wid: 2.3, color: '#132a44' }, health: 100 });
ok(!bus.userData.wearOverlay, 'een bus krijgt geen roest of plakker');
ok(wearFor({ id: 5, isBus: true, model: { name: 'midibus' } }).dirt <= 0.5 && wearFor({ id: 5, isBus: true, model: { name: 'midibus' } }).rust === 0, 'een bus krijgt hoogstens wat vuil');

console.log(`vehiclewear_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
