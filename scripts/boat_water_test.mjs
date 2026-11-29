// Water in de boot (29-11): bij hogere vaart leek het water in de boot te staan. Meting per boottype en snelheid (0, 50, 100%):
// (1) de romp: reling tegenover het wateroppervlak (de dobberlaag van animateBoat), trim begrensd en de boeg omhoog bij vaart;
// (2) het schuim: kielzog en boeggolf liggen nooit binnen de rompomtrek (anders ligt een schuimvlak boven een laag dek).
//   node scripts/boat_water_test.mjs   (WAKE_MODULE=<pad> meet een andere versie van boatwake3d.js)
import './node3d.mjs';
const { BOAT_KINDS } = await import('../game/js/boattypes.js');
const { boatHullProfile, boatHullHalfWidth } = await import('../game/js/models3d_vehicles.js');
const { animateBoat } = await import('../game/js/scene3d/boatbuoy3d.js');
const { waterSwellAt } = await import('../game/js/water3d.js');
const { foamMask, toBoatLocal } = await import('../game/js/boatwakemask.js');
const W = await import(process.env.WAKE_MODULE || '../game/js/boatwake3d.js');
const { WATER_Y } = await import('../game/js/util.js');

let n = 0, bad = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const DT = 1 / 30;
const FRACS = [0, 0.5, 1];
const rows = [];
const LAKE = { waterNear: () => [{ kind: 'meer', pts: [[-1e4, -1e4], [1e4, -1e4], [1e4, 1e4], [-1e4, 1e4]] }] };

function freeboard(v, mesh, world) {
  // laagste reling (steven, hek, beide zijden) boven het plaatselijke water, op de dobberlaag van animateBoat
  const L = v.model.len, Wd = v.model.wid, hl = L / 2, hw = Wd / 2;
  const prof = boatHullProfile(v.model.kind, L, Wd);
  const sp = Math.sin(mesh.rotation.z), sr = Math.sin(mesh.rotation.x);
  const base = WATER_Y + (v._lift || 0);
  const c = Math.cos(v.angle), s = Math.sin(v.angle);
  const sh = v._shore || { d: 24, tx: 1, ty: 0 };
  const lvl = (lx, lz) => waterSwellAt(v.x + c * lx - s * lz, v.y + s * lx + c * lz, world.time, Math.max(0.15, sh.d - Math.abs(lz)), sh.tx, sh.ty);
  const y = mesh.position.y - base;
  const pts = [
    ['hek', y + prof.stern - sp * hl - lvl(-hl, 0)], ['boeg', y + prof.bow + sp * hl - lvl(hl, 0)],
    ['bakboord', y + prof.mid + sr * hw - lvl(0, -hw)], ['stuurboord', y + prof.mid - sr * hw - lvl(0, hw)],
  ];
  return pts.reduce((a, b) => (b[1] < a[1] ? b : a));
}

function fakeScene() { return { add() {}, remove() {} }; }
function insideShare(scene, v) {
  // aandeel schuim (alfa-gewogen) dat binnen de rompomtrek ligt, over alle meshes die de wake maakte
  let inside = 0, total = 0;
  const m = v.model, hwAt = (x) => boatHullHalfWidth(m.kind, m.len, m.wid, x);
  for (const mesh of scene.meshes) {
    const P = mesh.geometry.attributes.position.array, C = mesh.geometry.attributes.color.array;
    const local = mesh.userData.stems != null;
    for (let i = 0; i < P.length / 3; i++) {
      const a = C[i * 4 + 3];
      if (a < 0.02) continue;
      let lx, lz;
      if (local) { lx = P[i * 3]; lz = P[i * 3 + 2]; } else[lx, lz] = toBoatLocal(v, P[i * 3], P[i * 3 + 2]);
      total += a;
      if (foamMask(hwAt, m.len / 2, lx, lz) === 0 && !(m.kind === 'waterfiets')) inside += a;
    }
  }
  return total ? inside / total : 0;
}

for (const [name, model] of Object.entries(BOAT_KINDS)) {
  for (const f of FRACS) {
    const v = { id: 7, isBoat: true, x: 0, y: 0, angle: 0, speed: f * model.maxSpeed, model, driver: 'player' };
    const mesh = { userData: {}, rotation: { x: 0, y: 0, z: 0, order: 'YZX' }, position: { x: 0, y: 0, z: 0, set() {} } };
    const world = { time: 3, map: LAKE, vehicles: [v], player: { x: 0, y: 0 } };
    const scene = fakeScene();
    scene.meshes = [];
    scene.add = (m) => scene.meshes.push(m);
    scene.remove = (m) => { scene.meshes = scene.meshes.filter((x) => x !== m); };
    let minFb = 9, worst = '', maxShare = 0, maxPitch = -9, minPitch = 9;
    const R = f > 0 ? 10 + 2.5 * model.len : 0; // een bocht, zodat het schuim ook langs de romp zwaait
    for (let i = 0; i < 480; i++) {
      world.time += DT;
      if (f > 0) { v.angle += (v.speed / R) * DT; v.x += Math.cos(v.angle) * v.speed * DT; v.y += Math.sin(v.angle) * v.speed * DT; }
      animateBoat(mesh, v, world, DT);
      if (i > 90) { const fb = freeboard(v, mesh, world); if (fb[1] < minFb) { minFb = fb[1]; worst = fb[0]; } maxPitch = Math.max(maxPitch, mesh.rotation.z); minPitch = Math.min(minPitch, mesh.rotation.z); }
      W.syncBoatWakes3D(scene, world, () => true, 0);
      if (i > 120 && i % 10 === 0) maxShare = Math.max(maxShare, insideShare(scene, v));
    }
    W.syncBoatWakes3D(scene, { ...world, vehicles: [] }, () => true, 0); // opruimen
    rows.push([name, f, minFb.toFixed(3), worst, maxPitch.toFixed(3), (maxShare * 100).toFixed(1) + '%']);
    check(`${name}@${f}: reling boven water`, minFb >= 0.03, `${minFb.toFixed(3)} (${worst})`);
    check(`${name}@${f}: trim begrensd (|pitch| <= 0.14 rad)`, Math.abs(maxPitch) <= 0.14 && Math.abs(minPitch) <= 0.14, `${minPitch.toFixed(3)}..${maxPitch.toFixed(3)}`);
    check(`${name}@${f}: hek zakt hooguit 0,4 m door trim (squat begrensd)`, Math.max(Math.abs(maxPitch), Math.abs(minPitch)) * model.len / 2 <= 0.4, `${(Math.max(Math.abs(maxPitch), Math.abs(minPitch)) * model.len / 2).toFixed(2)} m`);
    if (f === 1 && ['rubberboot', 'sloep', 'dinghy'].includes(model.kind) && model.kind !== 'rondvaart') check(`${name}: bij volle vaart de boeg omhoog`, minPitch > -0.02, `${minPitch.toFixed(3)}`);
    check(`${name}@${f}: schuim niet in de romp`, maxShare < 0.01, `${(maxShare * 100).toFixed(1)}%`);
  }
}
if (process.argv.includes('--table')) console.table(rows.map(([a, b, c, d, e, g]) => ({ boot: a, vaart: b, vrijboord: c, laagste: d, maxPitch: e, schuimInRomp: g })));
console.log(`${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
