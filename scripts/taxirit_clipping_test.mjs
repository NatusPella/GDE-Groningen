// Clipping tijdens de rit (taxi en bus), gemeten op de echte kaart (eigenaar 29-11: "in de taxi clipt het soms visueel wat").
//   node scripts/taxirit_clipping_test.mjs [--paren=40] [--straal=1800] [--verbose]
// Per route (zoals taxirit_wereld_audit.mjs: echte autoroute, ritRoute, rechterbaan) wordt de rit om de halve seconde nagespeeld en gemeten:
//   voertuig   de vier hoeken van het voertuig staan niet in een gebouw of boom (de rit negeert botsingen: dit is de overlap met de omgeving)
//   camera     de camera in de cabine (het oog van de passagier) en elke buitencamera (achter, zij, boven) staat niet in een gebouw of boom
//              en er zit geen muur tussen camera en voertuig; zonder de camerawacht (kiesBuitenCamera) staat de buitencamera daar wel vaak
// Zonder game/world: SKIP. Wat deze test niet meet: overlap met bewegend verkeer (de scène verbergt dat, cinehide.js) en met geparkeerde auto's
// (verbergStilstaand in reisrit3d.js verbergt ze; de wereld zonder verkeer kent ze hier niet), en de figuur tegen de stoel (taxi-interieur).
import './node3d.mjs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? +a.slice(k.length + 3) : d; };
const PAREN = arg('paren', 40), STRAAL = arg('straal', 1800), VERBOSE = process.argv.includes('--verbose');
let seed = 29112025;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
Math.random = rnd;
await import('../game/js/player.js');
const { loadGameWorld, loadArea } = await import('./worldload.mjs');
const T = await loadGameWorld();
if (!T) { console.log('SKIP taxirit_clipping_test: geen game/world'); process.exit(0); }
const map = T.world;
const { planDriveRoute, planLandRoute, insideBuilding } = await import('../game/js/routing.js');
const { ritRoute } = await import('../game/js/ridepath.js');
const { roofAt } = await import('../game/js/camerapath.js');
const { treeBlocksPoint } = await import('../game/js/greenery.js');
const P = await import('../game/js/ritpad.js');
await loadArea(T, [-STRAAL, -STRAAL, STRAAL, STRAAL]);
planLandRoute(map, 'drive', [0, 0], [50, 50]);

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL', m, info); } };
const blocked = (x, y, z) => {
  if (roofAt(map, x, y) > z - 0.2) return true;
  for (const t of map.treesNear(x, y, 12)) if (treeBlocksPoint(t, x, y, z, 0.35)) return true;
  return false;
};
const hoeken = (v, len, wid) => {
  const c = Math.cos(v.angle), s = Math.sin(v.angle), out = [];
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) out.push({ x: v.x + c * len / 2 * a - s * wid / 2 * b, y: v.y + s * len / 2 * a + c * wid / 2 * b });
  return out;
};
const punt = () => {
  for (let k = 0; k < 50; k++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * STRAAL;
    const q = map.nearestRoadPoint(Math.cos(a) * r, Math.sin(a) * r, 60, true);
    if (q) return q;
  }
  return null;
};
const world = { map, vehicles: [], pedestrians: [], time: 0, wanted: 0, addMessage() {}, stats: {} };
const tel = { oudGebouw: 0, frames: 0, voertuigBinnen: 0, voertuigGebouw: 0, oogBinnen: 0 };
const cams = { achter: { kaal: 0, wacht: 0, nabij: 0 }, zij: { kaal: 0, wacht: 0, nabij: 0 }, boven: { kaal: 0, wacht: 0, nabij: 0 } };
let paren = 0, pogingen = 0, geenRoute = 0;
const slecht = [];
while (paren < PAREN && pogingen++ < PAREN * 20) {
  const a = punt(), b = punt();
  if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 300) continue;
  const start = { x: a.x, y: a.y, inVehicle: null }, dest = { x: b.x, y: b.y };
  world.player = start; world.lokaalLichaam = start;
  const r = planDriveRoute(world, dest, start);
  if (!r || r.noRoute) { geenRoute++; continue; }
  const rr = ritRoute(r.pts, { start: { x: start.x, y: start.y }, doel: dest, binnen: (x, y) => insideBuilding(map, x, y) });
  const pad = rr.pad;
  paren++;
  const plan = P.metHaltes(P.ritTijdplan(pad.len, { mode: 'taxi' }), []);
  let routeSlecht = 0;
  for (let t = 0; t <= plan.totaalS; t += 0.5) {
    const stand = P.ritStandMetHaltes(plan, t);
    const q0 = pad.at(stand.s), binnen0 = (x, y) => insideBuilding(map, x, y);
    const q = P.rechterBaan(q0, 1.3), q1 = P.rechterBaan(q0, P.baanAfstand(binnen0, q0, 4.6, 1.8));
    // oude baan (altijd 1,3 m rechts): hoeken in een gebouw tellen apart
    let oudBinnen = 0;
    for (const h of hoeken({ x: q.x, y: q.y, angle: q.a }, 4.6, 1.8)) if (insideBuilding(map, h.x, h.y)) oudBinnen++;
    if (oudBinnen) tel.oudGebouw++;
    const v = { x: q1.x, y: q1.y, z: 0, angle: q1.a };
    tel.frames++;
    // het voertuig: de hoeken in een gebouw (de rit gaat door de straat; een hoek in een gevel is clipping)
    let binnen = 0;
    for (const h of hoeken(v, 4.6, 1.8)) if (insideBuilding(map, h.x, h.y)) binnen++;
    if (binnen) { tel.voertuigGebouw++; routeSlecht++; }
    // het oog van de passagier
    const oog = P.taxiOog(v);
    if (blocked(oog.x, oog.y, oog.z != null ? oog.z : 1.3)) tel.oogBinnen++;
    // de buitencamera's: kaal (zoals vroeger) en met de wacht
    for (const kies of ['achter', 'zij', 'boven']) {
      const kaal = P.ritBuitenCamera(v, kies), doel = { x: v.x, y: v.y, z: 1.1 };
      if (!P.cameraVrij(blocked, kaal, doel)) cams[kies].kaal++;
      const g = P.kiesBuitenCamera(blocked, v, kies);
            if (!P.cameraVrij(blocked, g.pose, doel)) cams[kies].wacht++;
      if (g.nabij !== 1) cams[kies].nabij++;
    }
  }
  if (routeSlecht && slecht.length < 5) slecht.push(`(${start.x.toFixed(0)},${start.y.toFixed(0)}) > (${dest.x.toFixed(0)},${dest.y.toFixed(0)}): ${routeSlecht} frames met een hoek in een gebouw`);
}
const pct = (x) => `${(100 * x / Math.max(1, tel.frames)).toFixed(1)}%`;
console.log(`${paren} routes (${geenRoute} zonder), ${tel.frames} frames`);
console.log(`  voertuig met een hoek in een gebouw: ${tel.voertuigGebouw} (${pct(tel.voertuigGebouw)}; zonder de baankeuze ${tel.oudGebouw}, ${pct(tel.oudGebouw)}); oog van de passagier in een gebouw of boom: ${tel.oogBinnen}`);
for (const k of Object.keys(cams)) console.log(`  camera ${k}: zonder wacht geblokkeerd ${cams[k].kaal} (${pct(cams[k].kaal)}), met wacht ${cams[k].wacht}, dichterbij gezet ${cams[k].nabij} (${pct(cams[k].nabij)})`);
if (VERBOSE) for (const m of slecht) console.log('  ' + m);
ok(paren >= PAREN * 0.5, 'de meeste paren hebben een autoroute', `${paren}/${PAREN}`);
// #1511: `blocked` telt ook bomen. Een boom op of vlak naast de weg in de kaartdata (1 van ca. 1700 frames op de wereld van 0.73) is geen clipping van de rit;
// een gebouw wordt niet getolereerd (het voertuig staat dan zelf in het gebouw) en meer dan 0,2% van de frames ook niet.
ok(tel.oogBinnen <= tel.voertuigGebouw + Math.ceil(tel.frames * 0.002), 'het oog van de passagier zit alleen in een gebouw waar ook het voertuig in zit, of (hooguit 0,2% van de frames) in een boom langs de weg (data van de kaart)', String(tel.oogBinnen));
for (const k of Object.keys(cams)) ok(cams[k].wacht === 0, `de buitencamera ${k} staat met de wacht nooit in een gebouw of boom`, String(cams[k].wacht));
ok(tel.voertuigGebouw <= Math.ceil(tel.frames * 0.003) && tel.voertuigGebouw <= tel.oudGebouw, 'hooguit 0,3% van de frames heeft een voertuighoek in een gebouw (de rest is een weg door een pand in de kaartdata)', pct(tel.voertuigGebouw));
console.log(fails ? `${fails} van ${n} mislukt` : `taxirit_clipping_test: ok (${n} controles)`);
process.exit(fails ? 1 : 0);
