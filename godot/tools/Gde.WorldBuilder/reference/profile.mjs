// Reference output of the height profiles (package P7) for `Gde.WorldBuilder verify-profile`, see docs/GODOT-WERELDBOUW-CSHARP.md.
//   node profile.mjs <out.jsonl> <pack.json.gz>...
// Per pack: one input line (rows of the pack plus made-up crossings, platforms, busways and terrain) and one line per step.
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as WB from '../../../../game/js/worldbuilder.js';
import { dropDuplicateBridges } from '../../../../scripts/world/bridgededupe.mjs';
import { profileFeats, cutZ, isFlat, sameProfileAcrossPacks } from '../../../../scripts/world/province_profile.mjs';
import { segmentStructures, gradeOrder, heightRows } from '../../../../game/js/roadprofile.js';
import * as PR from '../../../../scripts/world/profile.mjs';
import * as RP from '../../../../scripts/world/railprofile.mjs';
import { ringHeights, railItemsFrom } from '../../../../scripts/world/ring_elevation.mjs';
import { wholeWay } from '../../../../scripts/world/road_seams.mjs';
import { fillRailValleys, pierSpots } from '../../../../game/js/railvalley.js';
import { deckTerrainAt, roadTerrainAt, deckRefs, arcPosition, deckProfile } from '../../../../game/js/deckterrain.js';
import { wgsToWorld } from '../../../../game/js/rdnew.js';

const [out, ...packs] = process.argv.slice(2);
const fd = fs.openSync(out, 'w');
const emit = (tag, v) => fs.writeSync(fd, tag + ' ' + JSON.stringify(v) + '\n');
const clone = (v) => structuredClone(v);
const terrain = (x, y) => ((((Math.floor(x / 60) + Math.floor(y / 60)) % 3) + 3) % 3) * 0.4;
const geo = (rows) => rows.map((r) => [r.pts, r.z ?? null]);
const seen = new Map();

for (const file of packs) {
  const elements = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')).elements;
  const feats = [];
  for (const el of elements)
    for (const f of WB.fromOsm(el, { signs: true }))
      if (['roads', 'rails', 'water'].includes(f.kind)) feats.push({ kind: f.kind, row: f.row });
  const rows = (list, kind) => list.filter((f) => f.kind === kind).map((f) => f.row);
  const roads0 = rows(feats, 'roads'),
    rails0 = rows(feats, 'rails'),
    water = rows(feats, 'water');
  const railEls = elements.filter(
    (e) => e.type === 'way' && e.tags && e.g && (e.tags.railway === 'rail' || e.tags.railway === 'platform'),
  );
  // made up, to walk the city's branches on real geometry
  const mid = (P) => P[Math.floor(P.length / 2)];
  const levelCrossings = roads0.filter((r, n) => n % 97 === 0).map((r) => ({ x: r.pts[0][0], y: r.pts[0][1] }));
  for (const r of rails0.filter((q, n) => n % 9 === 4)) levelCrossings.push({ x: mid(r.pts)[0], y: mid(r.pts)[1] });
  const railLifts = rails0
    .filter((q, n) => n % 13 === 2)
    .map((r) => ({ x: mid(r.pts)[0], y: mid(r.pts)[1], h: 5.5, plateau: 20, ramp: 140 }));
  const railPlatforms = rails0
    .filter((q, n) => n % 11 === 3)
    .map((r, n) => {
      const [x, y] = mid(r.pts);
      return {
        pts: [
          [x - 40, y - 4],
          [x + 40, y - 4],
          [x + 40, y + 4],
          [x - 40, y + 4],
        ],
        layer: n % 2,
      };
    });
  const railRoutes = rails0
    .filter((q, n) => n % 17 === 5)
    .map((r) => ({
      pts: r.pts,
      stops: [
        { s: 10, offmap: false },
        { s: 200, offmap: true },
        { s: 60, offmap: false },
      ],
    }));
  const bridges = roads0.filter((r) => r.bridge && !r.tunnel);
  const floors = bridges.filter((r, n) => n % 3 === 0).map((r) => [mid(r.pts)[0], mid(r.pts)[1], 30, 5.3, r.cat]);
  const pins = bridges.filter((r, n) => n % 4 === 1).map((r) => [mid(r.pts)[0], mid(r.pts)[1], 12, 3.5, r.cat]);
  const busLanes = roads0.filter((r, n) => n % 31 === 0).map((r) => ({ pts: r.pts.slice(0, 2) }));
  const busRoads = roads0
    .filter((r, n) => n % 53 === 7)
    .map((r, n) => ({
      pts: r.pts.map(([x, y]) => [x + 9, y + 9]),
      width: n % 2 ? 7 : 0,
      oneway: n % 3 === 0,
      name: n % 2 ? 'Busbaan' : '',
      bridge: n % 5 === 0,
    }));
  emit('input', {
    name: file.split(/[\\/]/).pop(),
    roads: roads0,
    rails: rails0,
    water,
    railEls,
    levelCrossings,
    railLifts,
    railPlatforms,
    railRoutes,
    floors,
    pins,
    busLanes,
    busRoads,
  });

  // ---- the province
  const kept = dropDuplicateBridges(clone(feats));
  const roadsK = rows(kept, 'roads');
  emit(
    'dedupe',
    roadsK.map((r) => [r.pts[0], r.movable ?? null]),
  );
  const pr = profileFeats(kept);
  emit('profile', pr);
  emit('profiled', geo(roadsK));
  emit('shared', sameProfileAcrossPacks(roadsK, seen).reused);
  emit('sharedz', geo(roadsK));
  emit(
    'cut',
    roadsK
      .filter((r) => r.z)
      .map((r) => {
        const piece = r.pts.slice(0, Math.max(2, r.pts.length >> 1)).map(([x, y]) => [x + 0.3, y - 0.2]);
        const z = cutZ(r, piece);
        return [z, isFlat(z), segmentStructures({ ...r, z }), gradeOrder(r)];
      }),
  );
  emit('heights', [...heightRows(roadsK).values()]);
  const way = wholeWay(roadsK.map((r, n) => ({ ...r, sp: n % 7 === 0 ? 1 : 0 })));
  emit(
    'ways',
    roadsK.map((r) => way(r).length),
  );

  // ---- the city's solver
  const d = { roads: clone(roads0), rails: clone(rails0), water: clone(water), levelCrossings, railLifts };
  const bus = PR.busRoadsOf(d, { busRoads: clone(busRoads) });
  for (const { road } of bus) d.roads.push(road);
  const protect = PR.protectedRoads(d, { busLanes, busRoads });
  emit('bus', [bus.length, d.roads.map((r, i) => (protect.has(r) ? i : -1)).filter((i) => i >= 0)]);
  emit('audit0', counts(PR.audit(d)));
  for (const [pass, opts] of [
    { terrain, protect, pins: PR.deckPins(d.roads, pins) },
    { paths: true, coupleAll: true },
    { couple: false, clear: false, iters: 100 },
  ].entries()) {
    const sol = PR.solve(d, opts);
    emit('solve' + pass, [sol.stats, PR.apply(d, sol), sol.pts.size]);
    emit('solved' + pass, geo(d.roads));
  }
  emit('floors', PR.applyDeckFloors(d.roads, floors));
  emit('flat', PR.flattenBusLaneCrossings(d.roads, { maxRise: 3 }));
  emit('flatz', geo(d.roads));
  emit('restore', [PR.restoreBusRoads(bus), bus.map((b) => [b.entry.pts, b.entry.z ?? null])]);
  emit('audit1', counts(PR.audit(d)));

  // ---- the city's track
  const t = { roads: d.roads, rails: clone(rails0), railLifts, levelCrossings, railPlatforms, railRoutes };
  const geom = railEls.map((e) => ({ ...e, geometry: e.g.map(([lat, lon]) => ({ lat, lon })) }));
  emit('platforms', RP.platformsFrom(geom));
  emit('tags', [RP.matchRailTags(t.rails, geom), t.rails]);
  const sol = RP.solve(t, { terrain });
  emit('rail', [
    sol.stats.nodes,
    sol.stats.networks,
    sol.stats.exceptionalEdges,
    sol.stats.lc,
    sol.stats.platform,
    sol.stats.under,
    sol.stats.over,
    sol.shortfall,
  ]);
  emit('railed', [RP.apply(t, sol).changed, t.rails]);
  d.rails = t.rails;
  const again = PR.solve(d, {});
  PR.apply(d, again);
  emit('resolved', geo(d.roads));
  emit('audit2', counts(PR.audit(d)));

  // ---- the ring
  const g = { roads: clone(roads0), water };
  const rep = ringHeights(g, railItemsFrom(railEls, wgsToWorld));
  emit('ring', [rep.roads, rep.crossings, rep.fallbacks, rep.lowClearance, rep.filled]);
  emit('ringz', geo(g.roads));

  // ---- valleys, piers and the deck terrain
  const v = clone(rails0).map((r, n) => {
    r.z = r.pts.map((p, i) => ((n + i) % 11 < 7 ? 3 + ((i * 7) % 5) / 10 : 0.5));
    return r;
  });
  const obstacle = (x, y) => ((((Math.floor(x / 40) * 7 + Math.floor(y / 40)) % 23) + 23) % 23 === 0 ? 'weg' : null);
  const fill = fillRailValleys(v, { obstacle, pins: levelCrossings.map((c) => [c.x, c.y, 30]) });
  emit('valleys', [
    fill.ketens,
    fill.gevuld.map((q) => [q.x, q.y, q.naarX, q.naarY, q.lengte]),
    fill.geblokkeerd.map((q) => [q.x, q.y, q.reden]),
    fill.dekMetersVoor,
    fill.dekMetersNa,
  ]);
  emit(
    'valleyz',
    v.map((r) => r.z),
  );
  emit(
    'piers',
    v.map((r) =>
      pierSpots(
        r.pts.map(([x, y]) => ({ x, y })),
        { blocked: (i) => i % 5 === 2, low: (i) => i % 13 === 7 },
      ),
    ),
  );
  emit(
    'deck',
    bridges.map((r) => {
      const q = { pts: r.pts };
      const [x, y] = [mid(r.pts)[0] + 3, mid(r.pts)[1] - 2];
      const h = (a, b) => terrain(a, b) * 3;
      return [
        deckTerrainAt(q, x, y, h),
        roadTerrainAt(q, x, y, h),
        deckRefs(r.pts, h),
        arcPosition(r.pts, deckProfile(r.pts, h).cum, x, y),
      ];
    }),
  );
}
function counts(rep) {
  return Object.fromEntries(Object.entries(rep).map(([k, v]) => [k, Array.isArray(v) ? v.length : v]));
}
fs.closeSync(fd);
