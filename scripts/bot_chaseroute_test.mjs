// Spelbot (F3y, #1460): de route van een auto in een achtervolging (scripts/bot/bot.page.js plan, game/js/botlogic.js chaseRoutePick).
//   node scripts/bot_chaseroute_test.mjs                                        (alleen de pure regels)
//   GDE_PREBUILT_WORLD=<map met index-provincie.json> node scripts/bot_chaseroute_test.mjs   (ook op de echte kaart)
// De bot plant in een chase over de looproute (beide kanten op door elke straat en door een voetgangersstraat, M26 #354). In M14 ging die
// 2,6 km voor de sluis van Delfzijl over het fietspad langs de Langelaan (2 m breed tussen twee sloten, fietsbruggen, een fietstunnel): de
// auto stond 100 s tegen de kade bij (22813, -13624) en viel er daarna in. Nu: een looproute met meer dan 25 m pad of een brug op een pad is
// niet voor een auto; dan de autoroute met de eenrichtingswegen genegeerd.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import './node3d.mjs';

const L = await import('../game/js/botlogic.js');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

// --- puur ---------------------------------------------------------------------------------------------------------------------------
{
  const street = { cat: 'normal', type: 'residential' }, plein = { cat: 'foot', type: 'pedestrian' };
  const fietspad = { cat: 'cycle', type: 'cycleway' }, fietsbrug = { cat: 'cycle', type: 'cycleway', bridge: true }, stoep = { cat: 'foot', type: 'footway' };
  ok(!L.isPathRoad(street) && !L.isPathRoad(plein) && L.isPathRoad(fietspad) && L.isPathRoad(stoep) && L.isPathRoad({ cat: 'foot', type: 'steps' }), 'isPathRoad: straat en voetgangersstraat niet, fietspad, stoep en trap wel');
  const route = (segs) => { const pts = [[0, 0]], roads = []; let x = 0; for (const [len, r] of segs) { x += len; pts.push([x, 0]); roads.push(r); } return { pts, roads }; };
  ok(L.carFitRoute(route([[200, street], [60, plein], [150, street]])).fit, 'carFitRoute: door een voetgangersstraat (M26, de Grote Markt) mag de auto');
  ok(L.carFitRoute(route([[200, street], [12, stoep], [150, street]])).fit, 'carFitRoute: een kort stukje pad tussen twee straten mag');
  const lang = L.carFitRoute(route([[200, street], [180, fietspad], [150, street]]));
  ok(!lang.fit && lang.pathM === 180, 'carFitRoute: 180 m fietspad is geen route voor een auto', JSON.stringify(lang));
  const brug = L.carFitRoute(route([[200, street], [15, fietsbrug], [150, street]]));
  ok(!brug.fit && brug.bridge, 'carFitRoute: een fietsbrug is geen route voor een auto, ook kort', JSON.stringify(brug));
  ok(!L.carFitRoute(null).fit, 'carFitRoute: geen route is niet passend');
  const me = { x: 0, y: 0 };
  const walkBad = route([[200, street], [180, fietspad]]), free = route([[300, street], [200, street]]);
  ok(L.chaseRoutePick(me, walkBad, free).why === 'auto', 'chaseRoutePick: looproute over een fietspad: de autoroute');
  ok(L.chaseRoutePick(me, route([[100, street]]), free).why === 'lopen', 'chaseRoutePick: een looproute die past gaat voor');
  const freeFar = { pts: [[130, 0], [300, 0]], roads: [street] };
  ok(L.chaseRoutePick(me, walkBad, freeFar).why === 'lopen-noodgedwongen', 'chaseRoutePick: begint de autoroute 130 m verder (een straat dicht voor auto\'s), dan toch lopen');
  ok(L.chaseRoutePick(me, null, free).why === 'auto' && L.chaseRoutePick(me, null, null).route === null, 'chaseRoutePick: zonder looproute de autoroute, zonder beide niets');
}

// --- echte kaart --------------------------------------------------------------------------------------------------------------------
const env = process.env.GDE_PREBUILT_WORLD;
const root = env ? pathToFileURL(env.replace(/[\/]*$/, '/')) : new URL('../game/world/', import.meta.url);
if (!fs.existsSync(new URL('index-provincie.json', root))) {
  console.log('(echte kaart overgeslagen: geen game/world met de provincie, zet GDE_PREBUILT_WORLD)');
} else {
  const S = await import('../game/js/tilestore.js');
  const TW = await import('../game/js/tileworld.js');
  const PW = await import('../game/js/provinceworld.js');
  const G = await import('../game/js/gdt.js');
  const R = await import('../game/js/routing.js');
  const { roadSpot } = await import('../game/js/missiontarget.js');
  const { buildNieuwDefs } = await import('../game/js/missions_nieuw.js');
  const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
  const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
  const map = T.world;
  PW.initProvince({ index: T.index, world: map });
  const laad = async (x, y, r) => {
    const keys = new Set();
    for (let dx = -r; dx <= r; dx += 100) for (let dy = -r; dy <= r; dy += 100) { const [i, j] = G.tileIndexOf(x + dx, y + dy); const k = G.tileKey(i, j); if (T.index.tiles[k]) keys.add(k); }
    await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
    map.tileQueue.run(1e9);
  };
  const defs = buildNieuwDefs({ map, walk: (x, y) => roadSpot(map, x, y), drive: (x, y) => roadSpot(map, x, y, true) });
  const st = defs.find((d) => d.label === 'De dijk').stages.find((q) => q.kind === 'chase' && q.race);
  const FIN = [st.finish.x, st.finish.y], KADE = { x: 22813, y: -13624 }, VAN = [22483, -14334];
  await laad(KADE.x, KADE.y, 2500);
  const minD = (pts) => Math.min(...pts.map((p) => Math.hypot(p[0] - KADE.x, p[1] - KADE.y)));
  // M14, 2,6 km voor de sluis op de Kustweg (waar de looproute de weg verliet)
  const walk = R.planLandRoute(map, 'walk', VAN, FIN);
  ok(walk && minD(walk.pts) < 30, 'M14: de looproute loopt langs de kade bij (22813, -13624) (zo reed de bot)', walk ? Math.round(minD(walk.pts)) + ' m' : 'geen route');
  const fit = L.carFitRoute(walk);
  ok(!fit.fit && fit.pathM > 500 && fit.bridge, 'M14: die looproute is niet voor een auto (fietspaden, fietsbruggen)', JSON.stringify(fit));
  const free = R.planLandRoute(map, 'drive', VAN, FIN, { free: true });
  const pick = L.chaseRoutePick({ x: VAN[0], y: VAN[1] }, walk, free);
  ok(pick.why === 'auto', 'M14: de bot neemt de autoroute', pick.why);
  ok(pick.route && minD(pick.route.pts) > 200, 'M14: de gekozen route blijft ver van de kade', pick.route ? Math.round(minD(pick.route.pts)) + ' m' : '-');
  ok(pick.route && L.carFitRoute(pick.route, { maxPath: 0 }).fit, 'M14: de gekozen route ligt alleen op wegen voor auto\'s');
  const end = pick.route && pick.route.pts[pick.route.pts.length - 1];
  ok(end && Math.hypot(end[0] - FIN[0], end[1] - FIN[1]) < 80, 'M14: de autoroute komt bij de sluis', end ? Math.round(Math.hypot(end[0] - FIN[0], end[1] - FIN[1])) + ' m' : '-');
  // free volgt een eenrichtingsweg ook tegen de richting in, en elk stuk heeft zijn weg
  ok(free.roads.length >= free.pts.length - 1 && free.roads.every(Boolean), 'planLandRoute free: elk stuk van de route heeft een weg');
  // M26 (#354): de chase begint in de Gelkingestraat (dicht voor auto's); de autoroute begint 130 m verder, dus de looproute blijft
  await laad(225, 233, 1200);
  const m26 = { x: 224.9, y: 233.6 };
  for (const name of ['Oude Boteringestraat', 'Vismarkt']) {
    const r = map.roadsNear(m26.x, m26.y, 1200).find((q) => q.name === name);
    const tgt = r && r.pts[Math.floor(r.pts.length / 2)];
    const p26 = tgt && L.chaseRoutePick(m26, R.planLandRoute(map, 'walk', [m26.x, m26.y], tgt), R.planLandRoute(map, 'drive', [m26.x, m26.y], tgt, { free: true }));
    ok(p26 && p26.route && p26.why.startsWith('lopen') && !L.routeStartsFar(m26, p26.route.pts), `M26: vanuit de Gelkingestraat naar de ${name} blijft de looproute (die bij de auto begint)`, p26 ? p26.why : 'geen straat');
  }
}

console.log(`${fails ? 'FAIL' : 'OK'} bot_chaseroute_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
