// Hotelkamers en bovenwinkels (#1556): een hotel van drie lagen en meer heeft boven een gang met genummerde kamers zonder namen, met
// achter elke deur een hotelkamer (bed, badkamer, bureau); een grote winkel van drie lagen en meer heeft op elke verdieping een
// winkelvloer met lift en trap. Draai: node scripts/interiorhotel_test.mjs
import './node3d.mjs';
const F = await import('../game/js/interiorflat.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const { validateLayout } = await import('../game/js/interiorlayout.js');
const { building } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };
const rnd = mulberry32(99);
ok(F.hasCoreFloors('winkel', null, 600) && !F.hasCoreFloors('winkel', null, 80), 'alleen een grote winkel heeft winkelvloeren boven');
let hotels = 0, winkels = 0, kamers = 0, vloeren = 0;
for (let i = 0; i < 60; i++) {
  const w = 10 + rnd() * 20, d = 12 + rnd() * 18, lagen = 3 + Math.floor(rnd() * 6);
  const { b } = building('publiek', 'hotel', w, d, rnd);
  b.gid = 81000 + i; b.lv = lagen; b.type = 'hotel';
  const plan = planInterior(b);
  if (!plan.ok || !plan.core) continue;
  hotels++;
  for (let f = 1; f < plan.flatFloors; f++) {
    const fp = F.flatFloorPlan(plan, f, plan.flatFloors);
    ok(!!fp, `hotel ${i} verdieping ${f} bestaat`);
    if (!fp || !fp.layout.flat) continue;
    ok(fp.layout.flat.hotel && fp.layout.flat.doors.every((x) => !x.name && Math.floor(x.number / 100) === f), 'kamernummers zonder familienaam');
    ok(validateLayout(fp.layout, fp.layout.use.find((u) => u.id === 'lift')).length === 0, `hotel ${i} gang ${f} klopt`);
    const door = fp.layout.flat.doors[0], room = F.apartmentPlan(plan, f, door, fp.layout.flat.doors.length);
    ok(!!room, `hotel ${i} kamer ${door.number} past`);
    if (!room) continue;
    kamers++;
    const L = room.layout, types = new Set(L.items.map((it) => it.type));
    ok(types.has('bed') && types.has('cubicle') && types.has('sink') && types.has('wardrobe'), 'bed, toilet, wastafel en kast', [...types].join(','));
    const errs = validateLayout(L, L.use.find((u) => u.id === 'gang'));
    ok(errs.length === 0, `hotel ${i} (${w.toFixed(0)}x${d.toFixed(0)}) kamer loopbaar`, errs.join('; '));
    ok(JSON.stringify(F.apartmentPlan(plan, f, door).layout.items) === JSON.stringify(L.items), 'dezelfde kamer bij elke speler');
  }
}
for (let i = 0; i < 60; i++) {
  const w = 14 + rnd() * 24, d = 16 + rnd() * 20, lagen = 3 + Math.floor(rnd() * 4);
  const { b } = building('winkel', null, w, d, rnd);
  b.gid = 82000 + i; b.lv = lagen; b.type = 'retail';
  const plan = planInterior(b);
  if (!plan.ok || plan.kind !== 'winkel' || !plan.core) continue;
  winkels++;
  for (let f = 1; f < plan.flatFloors; f++) {
    const fp = F.flatFloorPlan(plan, f, plan.flatFloors);
    ok(!!fp, `winkel ${i} verdieping ${f} bestaat`);
    if (!fp) continue;
    vloeren++;
    ok(fp.layout.use.some((u) => u.id === 'lift') && fp.layout.use.some((u) => u.id === 'trap'), 'lift en trap');
  }
}
ok(hotels > 20 && kamers > 50, 'genoeg hotels', `${hotels} hotels, ${kamers} kamers`);
ok(winkels > 10 && vloeren > 20, 'genoeg bovenwinkels', `${winkels} winkels, ${vloeren} vloeren`);
const open = Array.from({ length: 200 }, (_, k) => F.hotelAccess(5, 2, 200 + k)).filter((a) => a.open).length;
ok(open > 30 && open < 100, 'een deel van de kamers staat open', String(open));
// de camera gaat niet door een tussenwand (#1556)
{
  const C = await import('../game/js/interiorcam.js');
  const boxes = C.wallBoxes([{ u0: -3, u1: 3, v0: 1, v1: 1.12, h: 2.6 }], (u, v) => [u, v], 0);
  const cam = C.clearCamera([0, 1.6, 0], [0, 2.2, 3], boxes, { maxY: 2.5 });
  ok(cam[2] < 1, 'camera voor de wand', String(cam));
}
console.log(`interiorhotel: ${hotels} hotels, ${kamers} kamers, ${winkels} winkels, ${vloeren} winkelvloeren; ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
