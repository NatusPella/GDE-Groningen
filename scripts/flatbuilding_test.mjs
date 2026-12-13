// Het gebouwmodel van de woontoren (#1556): vloeren, gang, trappenhuis, lift, appartementen met eigen deur, indelingen, camera per verdieping,
// lazy laden per verdieping en één footprint voor alle LOD's (flat en garage overlappen nooit).
// node scripts/flatbuilding_test.mjs
import * as B from '../game/js/flatbuilding.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const T = B.makeTower();
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

ok(T.length === B.FLOORS, 'alle verdiepingen bestaan');
ok(JSON.stringify(B.makeTower()) === JSON.stringify(T), 'deterministisch');
ok(T[0].apartments.length === 0, 'de begane grond is de hal, zonder appartementen');
for (const f of T) {
  ok(f.stair && f.lift && f.corridor, `verdieping ${f.n}: gang, trappenhuis en lift`);
  ok(near(f.top - f.y, B.FLOOR_H), `verdieping ${f.n}: vaste verdiepingshoogte`);
  if (f.n > 1) ok(near(f.y, T[f.n - 1].top), `verdieping ${f.n} sluit op de vorige`);
  // trap en lift liggen op elke verdieping op dezelfde plek (verticale schacht)
  ok(JSON.stringify(f.stair) === JSON.stringify(T[0].stair) && JSON.stringify(f.lift) === JSON.stringify(T[0].lift), `verdieping ${f.n}: schacht gelijk`);
}
const apts = B.allApartments(T);
ok(new Set(apts.map((a) => a.id)).size === apts.length, 'elk appartementsnummer is uniek');
ok(T[1].apartments.length === 6 && T[B.PENTHOUSE_FLOOR].apartments.length === 5, 'zes appartementen per verdieping, de bovenste heeft er vijf en een penthouse');
ok(apts.filter((a) => a.layout === 'penthouse').length === 1 && B.findApartment(T, 1203).layout === 'penthouse', 'één penthouse, bovenaan');
ok(new Set(apts.map((a) => a.layout)).size === 4, 'alle vier de indelingen komen voor');
ok(apts.some((a) => a.layout === 'studio') && apts.some((a) => a.layout === 'tweekamer'), 'studio en tweekamer variëren');
ok(B.findApartment(T, 1101) && B.findApartment(T, 1101).floor === 11, 'de verhaalflat 1101 bestaat op verdieping 11');
for (const a of apts) {
  const d = a.door, c = T[a.floor].corridor;
  ok(d.w >= 0.9 && d.h >= 2.0 && d.h <= 2.2, `${a.id}: deurmaat`);
  ok(d.z >= c.z0 - 1e-9 && d.z <= c.z1 + 1e-9 && d.x >= a.rect.x0 - 1e-9 && d.x <= a.rect.x1 + 1e-9, `${a.id}: voordeur aan de gang, binnen de eenheid`);
  // kamers vullen de eenheid exact en overlappen niet
  const area = (r) => (r.x1 - r.x0) * (r.z1 - r.z0);
  ok(near(a.rooms.reduce((s, r) => s + area(r), 0), area(a.rect), 1e-6), `${a.id}: kamers vullen de eenheid`);
  ok(a.rooms.every((r) => r.x0 >= a.rect.x0 - 1e-9 && r.x1 <= a.rect.x1 + 1e-9 && r.z0 >= a.rect.z0 - 1e-9 && r.z1 <= a.rect.z1 + 1e-9), `${a.id}: kamers binnen de eenheid`);
  for (let i = 0; i < a.rooms.length; i++) for (let j = i + 1; j < a.rooms.length; j++) {
    const p = a.rooms[i], q = a.rooms[j];
    ok(!(p.x0 < q.x1 - 1e-9 && q.x0 < p.x1 - 1e-9 && p.z0 < q.z1 - 1e-9 && q.z0 < p.z1 - 1e-9), `${a.id}: ${p.id} en ${q.id} overlappen niet`);
  }
  ok(a.rooms.some((r) => r.id === 'badkamer') && a.rooms.some((r) => /woon/.test(r.id)), `${a.id}: badkamer en woonruimte`);
  // de eenheden overlappen de gang, het trappenhuis en de lift niet
  const hit = (r) => a.rect.x0 < r.x1 - 1e-9 && r.x0 < a.rect.x1 - 1e-9 && a.rect.z0 < r.z1 - 1e-9 && r.z0 < a.rect.z1 - 1e-9;
  ok(!hit(T[a.floor].stair) && !hit(T[a.floor].lift), `${a.id}: raakt trap en lift niet`);
}

// camera per verdieping
for (let c = 0; c < B.FLOORS; c++) {
  ok(B.floorVisible(c, c), `verdieping ${c} zichtbaar als je erop staat`);
  ok(c + 1 >= B.FLOORS || !B.floorVisible(c + 1, c), `boven verdieping ${c} is verborgen`);
  ok(B.visibleFloors(c).every((m) => m <= c) && B.visibleFloors(c).length === c + 1, `zichtbare lijst bij ${c}`);
  const b = B.cameraBand(c);
  ok(b.yMin >= B.floorY(c) && b.yMax <= B.floorTop(c) && b.yMax > b.yMin, `cameraband ${c} binnen de eigen verdieping`);
  for (const y of [-5, B.floorY(c) + 1, B.floorTop(c) + 9]) { const k = B.clampCameraY(y, c); ok(k >= b.yMin && k <= b.yMax, `camera-y ${y} geklemd bij ${c}`); }
  for (const pitch of [0.3, 0.9, -0.5]) {
    const eye = B.floorY(c) + 1.6, L = B.armLimit(eye, pitch, 4, c);
    const camY = eye + Math.sin(pitch) * L;
    ok(L <= 4 + 1e-9 && L >= 0.4 && (L === 0.4 || (camY >= b.yMin - 1e-6 && camY <= b.yMax + 1e-6)), `arm bij ${c} pitch ${pitch} blijft op de verdieping`, camY);
  }
  ok(B.floorOfY(B.floorY(c) + 1) === c, `floorOfY ${c}`);
}

// lazy laden
for (let c = 0; c < B.FLOORS; c++) {
  const s = B.loadSet(c);
  ok(s.interiors.length === 1 && s.interiors[0] === c, `alleen interieurs op de eigen verdieping ${c}`);
  ok(s.shells.every((m) => m !== c && m < c), `schillen alleen onder ${c}, niets boven`);
}
const apt = B.findApartment(T, 1105);
ok(B.interiorWanted(apt, 11, true) && !B.interiorWanted(apt, 11, false) && !B.interiorWanted(apt, 10, true), 'interieur alleen op de eigen verdieping met open deur');

// één footprint voor alle LOD's: flat en garage overlappen niet
ok(B.polyArea(B.HOUSE_FOOTPRINT.tower) > 400 && B.polyArea(B.HOUSE_FOOTPRINT.plinth) > 400, 'beide footprints hebben een oppervlak');
for (const r of B.auditLods()) ok(r.overlap < 0.5, `LOD ${r.level}: flat en garage overlappen niet`, r.overlap.toFixed(2) + ' m2');
ok(B.overlapArea([[0, 0], [4, 0], [4, 4], [0, 4]], [[2, 2], [6, 2], [6, 6], [2, 6]]) > 3.5, 'de overlapmeting vindt echte overlap');
for (const l of B.LOD_LEVELS) ok(JSON.stringify(B.lodFootprint(l, 'tower')) === JSON.stringify(B.HOUSE_FOOTPRINT.tower), `LOD ${l}: torenomtrek is de gedeelde bron`);

console.log(fails ? `${fails} van ${n} controles faalden` : `OK: ${n} controles`);
process.exit(fails ? 1 : 0);
