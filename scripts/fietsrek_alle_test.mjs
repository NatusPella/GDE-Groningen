// #1018: een fiets uit een rek of stalling pakken en wegrijden, over ALLE rekken en fietsen van de stad.
// Deel 1 (puur): een nagebouwd rek; zonder de vrijgave bleef de fiets na 0,2 m steken tegen de rekstang, met de vrijgave rijdt hij weg.
// Deel 2 (echte wereld, de OSM-stad zoals de bouw hem maakt; zonder provincie-extract SKIP): voor elke gestalde fiets
// (cityprops.js rekken, streetclutter.js nietjes, brugleuningen, leunende fietsen) pakken, 3 s gas, en meten:
//   - de fiets komt los (verplaatsing >= 3,5 m; heeft de eerste richting een muur of prop, dan draait de speler: omgekeerd, links, rechts en schuin)
//   - hij eindigt niet stilstaand in een gebouw of een nog heel prop
//   - het rek toont na het pakken een lege plek (de prop is uit het raster en onBreak is geroepen)
//   node scripts/fietsrek_alle_test.mjs [--rand=700] [--max=N] [--x=0 --y=0]
import './node3d.mjs';
import path from 'node:path';

const arg = (k, d) => { const m = process.argv.find((a) => a.startsWith('--' + k + '=')); return m ? Number(m.split('=')[1]) : d; };
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

const B = await import('../game/js/breakables.js');
const { rideProp } = await import('../game/js/rideprops.js');
const { resolveVehicleBuildingCollision } = await import('../game/js/vehicle.js');
const { insideBuilding } = await import('../game/js/buildinghit.js');
const { isInWater } = await import('../game/js/util.js');

const DT = 1 / 60;
const MIN_M = 3.5; // na 3 s gas minstens zoveel meter verplaatst (in een van de acht richtingen) = niet vast; de kleinste echte dode hoek in de stad meet ruim 3,7 m
// de speler geeft 3 s gas (W) met de echte voertuigfysica, met prop- en gebouwbotsing zoals het spel
function drive(world, v, steps = 180) {
  const x0 = v.x, y0 = v.y;
  for (let i = 0; i < steps; i++) {
    const slecht = (stap) => { const k = ['x', 'y', 'angle', 'speed', 'yawVel', 'driftX', 'driftY'].find((q) => !Number.isFinite(v[q])); if (k && !world.nan) world.nan = stap + ':' + k + ' bij ' + B.overlappingProps(v).map((q) => q.kind).join(','); return !!k; };
    v.applyControls(DT, 1, 0, 0);
    if (world.trace && i % 15 === 0) console.log('trace', i, v.x.toFixed(2), v.y.toFixed(2), 'v', v.speed.toFixed(2), 'hoek', v.angle.toFixed(2), B.overlappingProps(v).map((q) => q.kind + '@' + q.key + (q.cell ? '' : '(los)')).join(' '));
    if (slecht('controls')) break;
    B.resolvePropCollisions([v], world);
    if (slecht('props')) break;
    if (world.map) resolveVehicleBuildingCollision(v, world.map, DT);
    if (slecht('gebouw')) break;
  }
  return Math.hypot(v.x - x0, v.y - y0);
}

// ---- deel 1: het nagebouwde rek
{
  const world = { vehicles: [], map: null, time: 0, player: { x: 100, y: 98 }, particles: [] }; // G49: de fiets trekt sneller op en tikt nu hard genoeg tegen het rek voor een botsvonk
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
    ok(d > 5, `rek ${i}: rijdt weg (meer dan 5 m)`, d.toFixed(2) + ' m');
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
// de gebouwde wereld (zoals de speler hem krijgt): GDE_PREBUILT_WORLD, game/world of desktop/build/game/world; zonder SKIP
const fs = await import('node:fs');
const { findWorld } = await import('./lib/worldlocator.mjs');
const { fileURLToPath } = await import('node:url');
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wdir = findWorld(rootDir);
if (!wdir) { console.log('SKIP deel 2: geen gebouwde wereld (game/world)'); console.log(`${n - fails}/${n} fietsrek_alle`); process.exit(fails ? 1 : 0); }
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const CP = await import('../game/js/cityprops.js');
const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(path.join(wdir, f))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
const world = { vehicles: [], map, time: 0, player: { x: 0, y: 0 }, particles: [], messages: [], addMessage() {} };
CP.initCityProps(world);
const R = arg('rand', 700), C = CP.CLUTTER_CELL;
const cx = arg('x', 0), cy = arg('y', 0);
const keys = new Set();
for (let dx = -R - 100; dx <= R + 100; dx += 100) for (let dy = -R - 100; dy <= R + 100; dy += 100) {
  const [i, j] = G.tileIndexOf(cx + dx, cy + dy);
  const k = G.tileKey(i, j);
  if (T.index.tiles[k]) keys.add(k);
}
await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
map.tileQueue.run(1e9);
const props = [];
for (let gx = Math.floor((cx - R) / C); gx <= Math.floor((cx + R) / C); gx++) {
  for (let gy = Math.floor((cy - R) / C); gy <= Math.floor((cy + R) / C); gy++) {
    for (const d of CP.cellPropSpots(map, gx, gy)) {
      const key = B.propKey(d.kind, d.x, d.y);
      const p = B.makeProp(d.kind, d.x, d.y, { ...d.opts, key, angle: d.axis ?? d.angle, face: d.face, tint: d.tint, locked: !!d.locked, ...(d.half ? { half: d.half } : null) });
      if (B.addProp(p)) props.push(p);
    }
  }
}
const bikes = props.filter((p) => p.kind === 'bike' || p.kind === 'scooter').slice(0, arg('max', 1e9));
// het midden van het voertuig ligt in het lichaam van de prop zelf (niet alleen ertegenaan)
const centreInProp = (v, q) => {
  const L2 = q.hx * q.hx + q.hy * q.hy;
  const t = L2 ? Math.max(-1, Math.min(1, ((v.x - q.x) * q.hx + (v.y - q.y) * q.hy) / L2)) : 0;
  return Math.hypot(v.x - (q.x + q.hx * t), v.y - (q.y + q.hy * t)) < (q.r || 0.2);
};
const stat = { n: bikes.length, loskort: 0, binnen: 0, leeg: 0 };
const oorzaak = {};
const byKey = new Map(props.map((p) => [p.key, p]));
const telOorzaak = (k) => { oorzaak[k] = (oorzaak[k] || 0) + 1; };
const bad = [];
for (const p of bikes) {
  world.player.x = p.x; world.player.y = p.y + 1;
  let called = 0; const old = p.onBreak; p.onBreak = (q) => { called++; if (old) old(q); };
  const v = rideProp(world, p);
  if (!v) { stat.loskort++; bad.push(`niet te pakken ${p.key}`); p.onBreak = old; continue; }
  v.driver = 'player';
  if (!(called === 1 && B.propsInRadius(p.x, p.y, 0.05, ['bike', 'scooter']).every((q) => q !== p))) { stat.leeg++; bad.push(`geen lege plek ${p.key}`); }
  world.nan = null; world.trace = process.env.TRACE === p.key;
  const sx = v.x, sy = v.y, a0 = v.angle;
  let d = drive(world, v), draai = 0, eind = v;
  const eerste = d;
  const wie1 = eerste < 5 ? (B.overlappingProps(v).map((q) => q.kind).sort().join('+') || (insideBuilding(map, v.x, v.y) ? 'gebouw' : 'muur of niets')) : '';
  const ex = v.x, ey = v.y;
  // een muur of ander ding recht voor: de speler draait (omgekeerd, links en rechts, schuin) en rijdt dan weg
  for (const da of [Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4]) {
    if (d >= 5) break;
    v.x = sx; v.y = sy; v.angle = a0 + da; v.speed = 0; v.driftX = 0; v.driftY = 0; v.passProps = null; B.releaseFromProps(v);
    const dd = drive(world, v); draai++;
    if (dd > d) d = dd;
  }
  if (eerste < 5) { telOorzaak(d >= 5 ? 'eerste richting dicht, na draaien vrij' : 'nergens heen'); telOorzaak('eerste richting dicht door ' + wie1 + (eerste < 1 ? ' (<1 m)' : eerste < 3 ? ' (1-3 m)' : ' (3-5 m)')); }
  const startBinnen = insideBuilding(map, sx, sy), inBld = insideBuilding(map, v.x, v.y), pin = Math.abs(v.speed) < 1 && B.overlappingProps(v).some((q) => q.kind !== 'bike' && q.kind !== 'scooter' && centreInProp(v, q));
  const wie = B.overlappingProps(v).map((q) => q.kind).sort().join('+') || (inBld ? 'gebouw' : 'niets');
  const diag = d < MIN_M ? ` nan ${world.nan} start ${sx.toFixed(1)},${sy.toFixed(1)} hoek ${a0.toFixed(2)} gebouwen<3m ${map.buildingsNear(sx, sy, 3).length} water ${isInWater(map, sx, sy)} eind ${v.x.toFixed(1)},${v.y.toFixed(1)} snelheid ${v.speed.toFixed(2)} z ${(v.z || 0).toFixed(2)} props ${B.propsInRadius(sx, sy, 3).map((q) => q.kind).join(',')} raakt ${B.overlappingProps(v).map((q) => `${q.kind}(bs ${q.breakSpeed}, r ${q.r}, half ${q.half || 0}, hoek ${(q.angle || 0).toFixed(2)}, ${q.x.toFixed(1)},${q.y.toFixed(1)})`).join(' ')}` : '';
  if (d < MIN_M) { stat.loskort++; telOorzaak('vast tegen ' + wie); bad.push(`vast ${p.key} (${d.toFixed(1)} m na ${draai} draaien, tegen ${wie}) bij ${p.x.toFixed(1)}, ${p.y.toFixed(1)}${diag}`); }
  if (inBld) telOorzaak('na de rit midden in een gebouw (gebouwbotsing, niet de fiets)');
  if (startBinnen || pin) { stat.binnen++; bad.push(`${startBinnen ? 'start in een gebouw' : 'eindigt in een prop'} ${p.key}`); }
  world.vehicles.length = 0;
  // wat de rit kapotreed (buurfietsen) komt terug, zodat elke fiets onder dezelfde omstandigheden start
  for (const key of B.brokenKeysAll(5000)) { B.restorePropByKey(key); const q = byKey.get(key); if (q) B.addProp(q); }
  p.onBreak = old;
}
console.log(JSON.stringify(oorzaak));
console.log(`fietsen ${stat.n}, vast ${stat.loskort}, in collider ${stat.binnen}, geen lege plek ${stat.leeg}`);
for (const b of bad.slice(0, arg('lijst', 15))) console.log('  ' + b);
ok(stat.n > 20, 'er staan fietsen in de stad', String(stat.n));
ok(stat.loskort === 0, `elke gestalde fiets komt los en rijdt minstens ${MIN_M} m`, String(stat.loskort));
ok(stat.binnen === 0, 'geen fiets start in een gebouw of eindigt vast in een prop', String(stat.binnen));
ok(stat.leeg === 0, 'elk rek toont na het pakken een lege plek', String(stat.leeg));
console.log(`${n - fails}/${n} fietsrek_alle`);
process.exit(fails ? 1 : 0);
