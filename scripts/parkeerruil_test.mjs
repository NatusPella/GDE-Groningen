// Ruilen van geparkeerde auto's (#1548): het budget van 60 gaat naar waar je heen rijdt. Rijdend in een wijk met veel meer plekken dan
// het budget ruilt parkedcars.js een auto ver achter je voor een vak vooruit; stil, te voet en met losse groepen verandert er niets.
//   node scripts/parkeerruil_test.mjs   (met --meting: print de cijfers)
import './node3d.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const D = await import('../game/js/parkeerdata.js');
const P = await import(process.env.GDE_PARKEDCARS || '../game/js/parkedcars.js');
const { SpatialGrid } = await import('../game/js/spatialgrid.js');
let n = 0,
  fails = 0;
const ok = (c, name, extra = '') => {
  n++;
  if (!c) {
    fails++;
    console.log('FAIL', name, extra);
  }
};
const lees = (p) => JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL(p, import.meta.url))).toString('utf8'));
D.initParkeerdata(
  lees('../game/data/parkeren_groningen.json.gz'),
  lees('../game/data/parkeren_osm.json.gz'),
  lees('../game/data/parkeren_bgt.json.gz'),
);

const RUIL_MIN_R = 90; // gelijk aan parkedcars.js

// de strook van 400 m (oostwaarts) met de meeste echte plekken: daar is het budget ruim te klein
let start = null;
for (const k of Object.keys(D.PARK.gem.cellen)) {
  const [cx, cy] = k.split(',').map(Number),
    x = cx * 256,
    y = cy * 256 + 128;
  let c = 0;
  D.forEachPlek(x, y - 100, x + 400, y + 100, () => {
    c++;
  });
  if (!start || c > start.c) start = { x, y, c };
}
const mkWereld = (rijdt) => {
  const player = { x: start.x, y: start.y, id: 1 };
  if (rijdt) player.inVehicle = { speed: 14, angle: 0, parked: false, x: start.x, y: start.y };
  return {
    map: {
      roadGrid: new SpatialGrid(64),
      hasRoads: () => true,
      roadsNear: () => [],
      buildingsNear: () => [],
      treesNear: () => [],
      isOnBridge: () => false,
      bounds: [start.x - 5000, start.y - 5000, start.x + 5000, start.y + 5000],
      neighbourhoodPoints: [],
      meta: {},
      reservedAt: () => false,
      nearestRoadPoint: () => null,
    },
    vehicles: [],
    time: 100,
    calendar: { day: 100 },
    dayNight: { hour: 3 },
    player,
    bootWarming: true,
  };
};
// 25 s rijden op 14 m/s met 60 beelden per seconde; bij elke nieuwe auto de afstand waarop hij verschijnt
function rit(rijdt, extra = () => {}) {
  const w = mkWereld(rijdt);
  extra(w);
  P.manageParkedCars(w);
  for (let i = 0; i < 3000; i++) {
    P.tickParkedCars(w);
    if (i % 90 === 0) P.manageParkedCars(w);
  }
  w.bootWarming = false;
  w.time = 200;
  const gezien = new Set(P.sleepingParkedCars(w));
  const nieuw = [],
    vooruit = [],
    weg = [];
  let max = 0,
    vorige = new Set(gezien);
  for (let i = 0; i < 1500; i++) {
    const p = w.player;
    p.x += 14 / 60;
    if (p.inVehicle) p.inVehicle.x = p.x;
    w.time += 1 / 60;
    if (i % 90 === 0) P.manageParkedCars(w);
    P.tickParkedCars(w);
    const nu = P.sleepingParkedCars(w);
    max = Math.max(max, nu.size);
    for (const v of nu)
      if (!gezien.has(v)) {
        gezien.add(v);
        if (v.x > p.x) nieuw.push(Math.hypot(v.x - p.x, v.y - p.y));
      }
    for (const v of vorige)
      if (!nu.has(v) && !w.vehicles.includes(v)) weg.push({ voor: v.x >= p.x, d: Math.hypot(v.x - p.x, v.y - p.y) });
    vorige = new Set(nu);
    if (i % 60 === 0) {
      let c = 0;
      for (const v of nu) if (v.x - p.x > 0 && v.x - p.x < 140) c++;
      vooruit.push(c);
    }
  }
  nieuw.sort((a, b) => a - b);
  return {
    max,
    nieuw: nieuw.length,
    p50: Math.round(nieuw[nieuw.length >> 1] || 0),
    binnen90: nieuw.filter((d) => d < 90).length,
    vooruit: Math.round(vooruit.reduce((a, b) => a + b, 0) / vooruit.length),
    weg,
  };
}
const rijd = rit(true);
const voet = rit(false); // te voet: niet ruilen
const groep = rit(true, (w) => {
  w.coopFoci = [w.player];
}); // samen spelen met losse groepen: niet ruilen
if (process.argv.includes('--meting'))
  console.log({ plekken: start.c, rijd: { ...rijd, weg: rijd.weg.length }, voet: { ...voet, weg: voet.weg.length } });
ok(start.c > 120, 'de meetstrook heeft veel meer plekken dan het budget', start.c);
ok(rijd.max <= 60, 'het budget van 60 blijft staan', rijd.max);
ok(
  rijd.weg.every((q) => !q.voor || q.d >= 140),
  'voor je verdwijnt niets',
  JSON.stringify(rijd.weg.filter((q) => q.voor && q.d < 140).slice(0, 3)),
);
ok(
  rijd.weg.every((q) => q.d >= RUIL_MIN_R - 1),
  'niets verdwijnt dichterbij dan RUIL_MIN_R',
  JSON.stringify(rijd.weg.filter((q) => q.d < RUIL_MIN_R - 1).slice(0, 3)),
);
ok(
  rijd.vooruit >= 20 && rijd.nieuw >= 80,
  "vooruit staan er duidelijk meer auto's (zonder ruilen: 15 en 52)",
  `${rijd.vooruit} ${rijd.nieuw}`,
);
ok(
  voet.weg.every((q) => q.d >= P.parkedRadius().despawn - 1),
  'te voet verdwijnt alleen wat buiten de ruimstraal valt',
  voet.weg.length,
);
ok(
  groep.weg.every((q) => q.d >= P.parkedRadius().despawn - 1),
  'met losse groepen ruilt er niets',
  groep.weg.length,
);
console.log(`parkeerruil_test: ${n - fails}/${n} ok`);
if (fails) process.exitCode = 1;
