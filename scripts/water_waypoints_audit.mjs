// Audit of every fixed water waypoint (29-11): boat missions, side jobs (rondvaart, veerdienst, binnenvaart, zeeschip), races.
//   node scripts/water_waypoints_audit.mjs [--max=0] [--quiet]
// Per waypoint (the list: scripts/lib/water_waypoints.mjs): on open water of the map (not land), enough free water round it,
// near the vaarnet, reachable by the net from the previous waypoint (graph: planVaarRoute for that boat kind), the ring stands on the
// water surface (waterwaypoint.js markerBaseY), the reach radius is one a boat can hit, no bridge deck right over it.
// Needs the built world (game/world, GDE_PREBUILT_WORLD or a junction); without: SKIP. Exit 1 above --max failures.
import './node3d.mjs';
import { laadBootWereld } from './lib/bootwereld.mjs';
import { collectWaterWaypoints } from './lib/water_waypoints.mjs';

const W = await laadBootWereld();
if (!W) { console.log('SKIP water_waypoints_audit: geen game/world met de provincielaag'); process.exit(0); }
const opt = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const MAX = Number(opt('max', 0)), quiet = process.argv.includes('--quiet');
const { waterPolyAt, waterSurfaceAt, waterAt, waterNearby, DRAFT, BOAT_CLASS } = await import('../game/js/waterlevels.js');
const { waterClearance } = await import('../game/js/waterindex.js');
const { seaAt } = await import('../game/js/regions.js');
const { nearestOnNet } = await import('../game/js/vaarnet.js');
const { planBoatTrip } = await import('../game/js/routing.js');
const { markerBaseY, reachProblem } = await import('../game/js/waterwaypoint.js');
const { BOAT_KINDS } = await import('../game/js/boattypes.js');
const { map, net } = W;

// Known and open (not fixed here): reported as 'bekend', not counted. Remove an entry when its cause is gone.
const KNOWN = [
  { re: /bijbaan binnenvaart . kade oost.*geen vaarroute/, why: 'de sluisdeuren bij Gaarkeuken hebben een loopbrug van 1,8 m boven het water (waterAt.clearanceAbove): het net en het lokale zoeken sluiten het voor een binnenvaartschip; raakvlak schepen-brug (movablebridges.js, boatwater.js)' },
];
const rows = await collectWaterWaypoints(W);
const fails = [], warns = [];
let n = 0;
for (const r of rows) {
  const tag = `${r.src} / ${r.name}`;
  const bad = (m) => fails.push(`${tag} (${Math.round(r.x)}, ${Math.round(r.y)}): ${m}`);
  const warn = (m) => warns.push(`${tag} (${Math.round(r.x)}, ${Math.round(r.y)}): ${m}`);
  n++;
  if (!Number.isFinite(r.x) || !Number.isFinite(r.y)) { bad('geen positie (doel niet te bepalen)'); continue; }
  await W.laadRond(r.x, r.y, 400);
  if (r.role === 'oever') {
    // arrival by travel card: dry, outside a building, can walk away, water within 150 m (the quay)
    if (waterPolyAt(map, r.x, r.y) && !map.isOnBridge(r.x, r.y)) bad('aankomstplek ligt in het water');
    else if (!map.isOpenSpot(r.x, r.y)) { const o = map.openSpotNear(r.x, r.y); warn(`aankomstplek is niet open (gebouw of afgesloten): open plek op ${o ? Math.round(Math.hypot(o.x - r.x, o.y - r.y)) : '?'} m`); }
    if (r.waterNaam && !waterNearby(map, r.x, r.y, 150) && !seaAt(r.x, r.y)) warn('geen water binnen 150 m van de aankomstplek');
    continue;
  }
  if (r.from) await W.laadRond(r.from[0], r.from[1], 400);
  const wet = !!waterPolyAt(map, r.x, r.y) || seaAt(r.x, r.y) || map.isOnBridge(r.x, r.y) || map.inWaterRaw(r.x, r.y);
  if (!wet) { bad('ligt niet op het water (land of oever)'); continue; }
  const clear = waterClearance(map, r.x, r.y, 40);
  if (clear < r.minClear) bad(`te weinig vrij water rond het punt: ${clear.toFixed(1)} m (nodig ${r.minClear} m): aan de oever of ondiep`);
  const w = waterAt(map, r.x, r.y);
  const model = BOAT_KINDS[r.kind] || BOAT_KINDS.sloep;
  if (w && w.wade && (BOAT_CLASS[r.kind] ?? 2) >= 2 && r.role !== 'via') bad(`te ondiep: ${w.depth} m, je waadt er (diepgang ${(DRAFT[r.kind] ?? 0.4)} m)`);
  const on = nearestOnNet(net, r.x, r.y, 400);
  if (!on) bad('geen vaarnet binnen 400 m: niet bereikbaar langs het net');
  else if (on.d > 120) warn(`${Math.round(on.d)} m van het vaarnet`);
  if (w && Number.isFinite(w.clearanceAbove) && w.clearanceAbove < Infinity && r.role !== 'via' && !r.dock && !r.bridge) bad(`brugdek ${w.clearanceAbove.toFixed(1)} m boven het punt: doel onder een brug`);
  // the ring: its base is the water surface (not street level 0)
  const base = markerBaseY(map, r.x, r.y, undefined), surf = waterSurfaceAt(map, r.x, r.y);
  if (!map.isOnBridge(r.x, r.y) && Math.abs(base - surf) > 0.05) bad(`ring staat op ${base.toFixed(2)} m, het water op ${surf.toFixed(2)} m`);
  if (r.role !== 'start' && r.role !== 'via' && r.role !== 'pad') { const rp = reachProblem({ radius: r.radius, model, dock: r.dock }); if (rp) bad(rp); }
  if (r.from && r.role !== 'start') {
    const plan = planBoatTrip(map, r.from, [r.x, r.y], r.kind);
    const straight = Math.hypot(r.x - r.from[0], r.y - r.from[1]);
    if (!plan) bad(`geen vaarroute vanaf de vorige plek voor een ${r.kind}`);
    else if (!plan.net && plan.length > straight * 3 + 300) warn(`omweg ${plan.length} m voor ${Math.round(straight)} m (lokaal)`);
    else if (straight > 60 && plan.length > straight * 6 + 400) warn(`omweg: route ${plan.length} m voor ${Math.round(straight)} m hemelsbreed`);
  }
}
if (!quiet) { for (const m of warns) console.log('warn ' + m); }
const known = fails.filter((m) => KNOWN.some((k) => k.re.test(m)));
for (let i = fails.length - 1; i >= 0; i--) if (known.includes(fails[i])) fails.splice(i, 1);
for (const m of known) console.log('bekend ' + m + '  -> ' + KNOWN.find((k) => k.re.test(m)).why);
for (const m of fails) console.log('FAIL ' + m);
console.log(`water_waypoints_audit: ${n} waypoints, ${fails.length} fouten, ${known.length} bekend, ${warns.length} waarschuwingen`);
process.exit(fails.length > MAX ? 1 : 0);
