// #1018: een fiets uit een rek of stalling pakken en wegrijden, over ALLE rekken en fietsen van de stad.
// Deel 1 (puur): een nagebouwd rek; zonder de vrijgave bleef de fiets na 0,2 m steken tegen de rekstang, met de vrijgave rijdt hij weg.
// Deel 2 (echte wereld, de OSM-stad zoals de bouw hem maakt; zonder provincie-extract SKIP): voor elke gestalde fiets
// (cityprops.js rekken, streetclutter.js nietjes, brugleuningen, leunende fietsen) pakken, 3 s gas, en meten:
//   - de fiets komt los (verplaatsing >= 5 m, of in de omgekeerde richting als de eerste richting een muur heeft)
//   - hij eindigt niet stilstaand in een gebouw of een nog heel prop
//   - het rek toont na het pakken een lege plek (de prop is uit het raster en onBreak is geroepen)
//   node scripts/fietsrek_alle_test.mjs [--rand=800] [--max=2500]
import './node3d.mjs';
import path from 'node:path';

const arg = (k, d) => { const m = process.argv.find((a) => a.startsWith('--' + k + '=')); return m ? Number(m.split('=')[1]) : d; };
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

const B = await import('../game/js/breakables.js');
const { rideProp } = await import('../game/js/rideprops.js');
const { resolveVehicleBuildingCollision } = await import('../game/js/vehicle.js');
const { insideBuilding } = await import('../game/js/buildinghit.js');

const DT = 1 / 60;
// de speler geeft 3 s gas (W) met de echte voertuigfysica, met prop- en gebouwbotsing zoals het spel
function drive(world, v, steps = 180) {
  const x0 = v.x, y0 = v.y;
  for (let i = 0; i < steps; i++) {
    v.applyControls(DT, 1, 0, 0);
    B.resolvePropCollisions([v], world);
    if (world.map) resolveVehicleBuildingCollision(v, world.map, DT);
  }
  return Math.hypot(v.x - x0, v.y - y0);
}

// ---- deel 1: het nagebouwde rek
{
  const world = { vehicles: [], map: null, time: 0, player: { x: 100, y: 98 } };
  const nn = 4, len = nn * 0.7;
  B.addProp(B.makeProp('rail', 100, 100, { angle: 0, face: Math.PI / 2, half: len / 2 }));
  const bikes = [];
  for (let i = 0; i < nn; i++) {
    const t = -len / 2 + 0.35 + i * 0.7, ba = Math.PI / 2 + (i % 2 ? Math.PI : 0);
    const p = B.makeProp('bike', 100 + t, 100, { angle: ba, face: ba, locked: true });
    B.addProp(p); bikes.push(p);
  }
  for (let i = 0; i < nn; i++) {
    let called = 0;
    bikes[i].onBreak = () => { called++; };
    const v = rideProp(world, bikes[i]);
    ok(!!v, `rek ${i}: de fiets is te pakken`);
    v.driver = 'player';
    ok(called === 1 && B.propsInRadius(bikes[i].x, bikes[i].y, 0.1, ['bike']).length === 0, `rek ${i}: het rek toont een lege plek`);
    const d = drive(world, v);
    ok(d > 5, `rek ${i}: rijdt weg`, d.toFixed(2) + ' m');
    world.vehicles.length = 0;
  }
  // zonder de vrijgave zit hij vast (bewijst dat de test de fout vangt)
  B.restorePropByKey(bikes[1].key); B.addProp(bikes[1]);
  const v = rideProp(world, bikes[1]); v.driver = 'player'; v.passProps = null;
  ok(drive(world, v) < 1, 'zonder vrijgave blijft de rekfiets steken (de oorspronkelijke fout)');
}

// ---- een omgeduwde fiets valt echt om, blijft liggen en rijdt niet
{
  const { settleVehicleHeight } = await import('../game/js/vehicle.js');
  const { makeTwoWheeler } = await import('../game/js/vehicle.js');
  const { valOm, zetRecht, OMVAL_ROL } = await import('../game/js/vehicledamage.js');
  const vlak = { groundHeightAt: () => 0 };
  const v = makeTwoWheeler('bike', 0, 0, 0);
  valOm(v);
  v.speed = 4; v.driftX = 2; // een auto duwt hem: hij krijgt snelheid
  for (let i = 0; i < 180; i++) { v.applyControls(DT, 0, 0, 0); settleVehicleHeight(v, vlak, DT); }
  ok(v.speed === 0, 'een omgevallen fiets rijdt niet door', String(v.speed));
  ok(Math.abs(v.roll - OMVAL_ROL) < 1e-6, 'een omgevallen fiets blijft op zijn zij liggen (na 3 s)', String(v.roll));
  zetRecht(v);
  for (let i = 0; i < 120; i++) settleVehicleHeight(v, vlak, DT);
  ok(Math.abs(v.roll) < 0.2, 'rechtgezet staat hij weer rechtop', String(v.roll));
}

// ---- deel 2: de echte stad
const { haveProvince } = await import('./world/build_province.mjs');
if (!haveProvince()) { console.log('SKIP deel 2: geen data/cache/province'); console.log(`${n - fails}/${n} fietsrek_alle`); process.exit(fails ? 1 : 0); }
const { loadCityData } = await import('./lib/loadworld.mjs');
const { GameMap } = await import('../game/js/mapdata.js');
const CP = await import('../game/js/cityprops.js');
const map = new GameMap(await loadCityData());
const world = { vehicles: [], map, time: 0, player: { x: 0, y: 0 } };
CP.initCityProps(world);
const R = arg('rand', 900), C = CP.CLUTTER_CELL;
const cx = 0, cy = 0;
const props = [];
for (let gx = Math.floor((cx - R) / C); gx <= Math.floor((cx + R) / C); gx++) {
  for (let gy = Math.floor((cy - R) / C); gy <= Math.floor((cy + R) / C); gy++) {
    for (const d of CP.cellPropSpots(map, gx, gy)) {
      const key = B.propKey(d.kind, d.x, d.y);
      const p = B.makeProp(d.kind, d.x, d.y, { key, angle: d.axis ?? d.angle, face: d.face, tint: d.tint, locked: !!d.locked, ...(d.half ? { half: d.half } : null) });
      if (B.addProp(p)) props.push(p);
    }
  }
}
const bikes = props.filter((p) => p.kind === 'bike' || p.kind === 'scooter').slice(0, arg('max', 2500));
const stat = { n: bikes.length, loskort: 0, binnen: 0, leeg: 0 };
const bad = [];
for (const p of bikes) {
  world.player.x = p.x; world.player.y = p.y + 1;
  let called = 0; const old = p.onBreak; p.onBreak = (q) => { called++; if (old) old(q); };
  const v = rideProp(world, p);
  if (!v) { stat.loskort++; bad.push(`niet te pakken ${p.key}`); p.onBreak = old; continue; }
  v.driver = 'player';
  if (!(called === 1 && B.propsInRadius(p.x, p.y, 0.05, ['bike', 'scooter']).every((q) => q !== p))) { stat.leeg++; bad.push(`geen lege plek ${p.key}`); }
  const sx = v.x, sy = v.y, a0 = v.angle;
  let d = drive(world, v);
  let achteruit = false;
  if (d < 5) { // een muur recht voor: de speler draait om
    v.x = sx; v.y = sy; v.angle = a0 + Math.PI; v.speed = 0; v.passProps = null; B.releaseFromProps(v);
    d = Math.max(d, drive(world, v)); achteruit = true;
  }
  const inBld = insideBuilding(map, v.x, v.y), pin = Math.abs(v.speed) < 1 && B.overlappingProps(v).some((q) => q.kind !== 'bike' && q.kind !== 'scooter');
  if (d < 5) { stat.loskort++; bad.push(`vast ${p.key} (${d.toFixed(1)} m${achteruit ? ', ook omgekeerd' : ''}) bij ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`); }
  if (inBld || pin) { stat.binnen++; bad.push(`eindigt in een collider ${p.key}${inBld ? ' (gebouw)' : ' (prop)'}`); }
  world.vehicles.length = 0;
  B.restorePropByKey(p.key); p.onBreak = old; B.addProp(p);
}
console.log(`fietsen ${stat.n}, vast ${stat.loskort}, in collider ${stat.binnen}, geen lege plek ${stat.leeg}`);
for (const b of bad.slice(0, 15)) console.log('  ' + b);
ok(stat.n > 20, 'er staan fietsen in de stad', String(stat.n));
ok(stat.loskort === 0, 'elke gestalde fiets komt los en rijdt minstens 5 m', String(stat.loskort));
ok(stat.binnen === 0, 'geen fiets eindigt vast in een collider', String(stat.binnen));
ok(stat.leeg === 0, 'elk rek toont na het pakken een lege plek', String(stat.leeg));
console.log(`${n - fails}/${n} fietsrek_alle`);
process.exit(fails ? 1 : 0);
