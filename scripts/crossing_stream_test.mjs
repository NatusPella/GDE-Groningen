// Overwegen streamen op afstand en statische geometrie samenvoegen per materiaal:
//   node scripts/crossing_stream_test.mjs
import './node3d.mjs';
const THREE = await import('three');
const { SpatialGrid } = await import('../game/js/spatialgrid.js');
const { initRailway, getLevelCrossings } = await import('../game/js/railway.js');
const { initRailway3D, updateRailway3D, prewarmRailAt, CROSSING_LAMPS } = await import('../game/js/railway3d.js');
const { RAIL_COOL_S } = await import('../game/js/railbudget.js');
const { census } = await import('./perf/nodecensus.mjs');

let n = 0,
  bad = 0;
const ok = (c, name, info = '') => {
  n++;
  if (!c) {
    bad++;
    console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`);
  }
};

// Mock clock so we can deterministically advance past RAIL_COOL_S without sleeping.
let fakeNow = 1000;
const origNow = performance.now.bind(performance);
performance.now = () => fakeNow;

try {
  let heightBias = 0;
  const groundHeightAt = (x, y) => 2.5 + x * 0.005 + y * 0.002 + heightBias;

  const makeMajorCrossing = (x, y, prov = 1) => ({
    x,
    y,
    railAngle: Math.PI / 2,
    prov,
    roads: [
      {
        x,
        y,
        angle: 0,
        t0: -2,
        t1: 2,
        width: 8,
        cat: 'major',
        oneway: false,
        beacons: [
          [x - 240, y - 4, 0, 3],
          [x - 160, y - 4, 0, 2],
          [x - 80, y - 4, 0, 1],
          [x + 240, y + 4, Math.PI, 3],
          [x + 160, y + 4, Math.PI, 2],
          [x + 80, y + 4, Math.PI, 1],
        ],
      },
    ],
  });

  const makeUnprotectedCrossing = (x, y) => ({
    x,
    y,
    railAngle: Math.PI / 2,
    prov: 0,
    roads: [
      {
        x,
        y,
        angle: 0,
        t0: -2,
        t1: 2,
        width: 5,
        cat: 'minor',
        oneway: false,
        barrier: 'no',
        light: false,
        bell: false,
      },
    ],
  });

  const levelCrossings = [makeMajorCrossing(0, 0, 1), makeUnprotectedCrossing(60, 0)];
  for (let i = 1; i <= 18; i++) {
    levelCrossings.push(makeMajorCrossing(i * 1200, 0, 1));
  }

  const map = {
    meta: { bounds: [-25000, -25000, 25000, 25000] },
    railRoutes: [],
    railLifts: [],
    railGrid: new SpatialGrid(250),
    countryRails: [],
    levelCrossings,
    terrainOn: true,
    terrain: new Map([['0,0', true]]),
    terrainAt: (x, y) => groundHeightAt(x, y),
    groundHeightAt,
  };
  const world = { map, player: { x: 0, y: 0 }, dayNight: { night: 0 } };
  const scene = new THREE.Scene();

  initRailway(world);
  initRailway3D(scene, map);

  const crossingGroups = () => scene.children.filter((g) => g.name !== 'seinpalen');

  // 1. Lazy proximity streaming: only the 2 nearby crossings are built on frame 1.
  updateRailway3D(0.016, world, { x: 0, y: 0 }, 200);
  const nearGroups = crossingGroups();
  ok(
    nearGroups.length === 2,
    'alleen nabije overwegen worden aan de scène toegevoegd',
    `${nearGroups.length} van ${levelCrossings.length}`,
  );

  const fullGroup = nearGroups[0];
  const unprotGroup = nearGroups[1];
  const fullStats = census(fullGroup);
  const unprotStats = census(unprotGroup);

  // 2. Bounded per-crossing mesh and node counts (was 59 meshes / 76 nodes for a full-barrier rural crossing).
  ok(fullStats.meshes <= 20, 'volle overweg met 6 bakens: hooguit 20 meshes', JSON.stringify(fullStats));
  ok(fullStats.nodes <= 25, 'volle overweg met 6 bakens: hooguit 25 knopen', JSON.stringify(fullStats));
  ok(unprotStats.meshes <= 10, 'onbewaakte overweg: hooguit 10 meshes', JSON.stringify(unprotStats));
  ok(unprotStats.nodes <= 12, 'onbewaakte overweg: hooguit 12 knopen', JSON.stringify(unprotStats));
  console.log(
    `overweg-budget: vol ${fullStats.meshes} meshes / ${fullStats.nodes} knopen, onbewaakt ${unprotStats.meshes} meshes / ${unprotStats.nodes} knopen`,
  );

  // 3. Immediate terrain height placement on frame 1 (no 60-frame lag).
  const expectedZ0 = groundHeightAt(0, 0);
  ok(
    Math.abs(fullGroup.position.y - expectedZ0) < 1e-6,
    'overweg staat direct op maaiveldhoogte in beeld 1',
    `${fullGroup.position.y} vs ${expectedZ0}`,
  );

  // Verify beacon vertices were shifted to their own ground height on frame 1.
  const beaconMeshes = fullGroup.children.filter(
    (o) => o.isMesh && o.material && o.material.map && o.geometry && !o.geometry.userData.shared,
  );
  // 3 beacon meshes (n=1,2,3) + 1 cross mesh (CROSS_MAT also has a map). Check bounding box of beacon meshes (x near +-80..+-240).
  const farBeacons = beaconMeshes.filter((m) => {
    m.geometry.computeBoundingBox();
    return m.geometry.boundingBox.max.x > 50;
  });
  ok(farBeacons.length === 3, 'bakens samengevoegd tot 3 meshes (1, 2 en 3 strepen)', `${farBeacons.length}`);
  const b240 = farBeacons.find((m) => m.geometry.boundingBox.max.x > 200);
  ok(!!b240, 'baken op 240 m gevonden in samengevoegde geometrie');
  if (b240) {
    // East beacon at (+240, +4) has groundHeightAt(240, 4) - expectedZ0 = +1.208 m above z0, so top vertex (0.95 + 0.65 = 1.6) sits at ~2.808.
    const expectedTop = 1.6 + (groundHeightAt(240, 4) - expectedZ0);
    ok(
      Math.abs(b240.geometry.boundingBox.max.y - expectedTop) < 1e-3,
      'baken op 240 m staat direct op eigen maaiveldhoogte',
      `${b240.geometry.boundingBox.max.y.toFixed(3)} vs ${expectedTop.toFixed(3)}`,
    );
  }

  // 4. Cached boom geometry sharing.
  const pivots = fullGroup.children.filter((o) => o.isGroup);
  ok(pivots.length === 4, 'volle overweg heeft 4 draaibomen', `${pivots.length}`);
  const boomGeos = pivots.map((p) => p.children[0].geometry);
  ok(
    boomGeos.every((g) => g === boomGeos[0] && g.userData.shared === true),
    'bomen met gelijke lengte delen gecachte boomgeometrie',
  );

  // 5. Lamp flashing, barrier easing, snapped-boom hiding, noBoom and noLight.
  const crossings = getLevelCrossings();
  const cFull = crossings[0];
  const cUnprot = crossings[1];
  cFull.warn = true;
  cFull.flash = 0;
  cFull.boom = 1;
  cUnprot.warn = true;
  cUnprot.flash = 0;
  cUnprot.boom = 1;
  updateRailway3D(0.016, world, { x: 0, y: 0 }, 200);

  const fullLamps = fullGroup.children.filter(
    (o) => o.isMesh && (o.material === CROSSING_LAMPS.on || o.material === CROSSING_LAMPS.off),
  );
  ok(fullLamps.length === 8, 'volle overweg heeft 8 lampen', `${fullLamps.length}`);
  ok(
    fullLamps[0].material === CROSSING_LAMPS.on && fullLamps[1].material === CROSSING_LAMPS.off,
    'fase 0: eerste lamp aan, tweede uit',
  );
  ok(
    pivots.every((p) => Math.abs(p.rotation.z) < 1e-6),
    'gesloten boom staat horizontaal (rotation.z = 0)',
  );

  cFull.flash = 0.6; // floor(0.6 * 1.9) % 2 === 1
  cFull.snapped = [true, false, false, false];
  updateRailway3D(0.016, world, { x: 0, y: 0 }, 200);
  ok(
    fullLamps[0].material === CROSSING_LAMPS.off && fullLamps[1].material === CROSSING_LAMPS.on,
    'fase 1: eerste lamp uit, tweede aan',
  );
  ok(pivots[0].visible === false && pivots[1].visible === true, 'afgebroken boom wordt verborgen via c.snapped');

  const unprotLamps = unprotGroup.children.filter(
    (o) => o.isMesh && (o.material === CROSSING_LAMPS.on || o.material === CROSSING_LAMPS.off),
  );
  ok(
    unprotLamps.every((l) => l.material === CROSSING_LAMPS.off),
    'noLight-overweg blijft uit bij waarschuwing',
  );
  ok(unprotGroup.children.filter((o) => o.isGroup).length === 0, 'noBoom-overweg maakt geen boom-pivots aan');

  // 6. Clean disposal when moving away, without disposing shared geometries.
  const mergedGeos = new Set();
  const sharedGeos = new Set();
  const disposed = new Set();
  for (const g of [fullGroup, unprotGroup]) {
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const geo = o.geometry;
      if (geo.userData.shared) sharedGeos.add(geo);
      else mergedGeos.add(geo);
      if (!geo._spied) {
        geo._spied = true;
        const origDispose = geo.dispose.bind(geo);
        geo.dispose = () => {
          disposed.add(geo);
          origDispose();
        };
      }
    });
  }
  ok(
    mergedGeos.size > 0 && sharedGeos.size > 0,
    'zowel samengevoegde als gedeelde geometrieën aanwezig',
    `${mergedGeos.size} / ${sharedGeos.size}`,
  );

  // Move far away: groups hide immediately, but wait for cooldown before disposal.
  fakeNow += 2000;
  updateRailway3D(0.016, world, { x: 5000, y: 5000 }, 200);
  ok(fullGroup.visible === false && unprotGroup.visible === false, 'verre overwegen worden direct verborgen');
  ok(crossingGroups().length === 2 && disposed.size === 0, 'voor het afkoelen blijven ze nog even staan');

  // Advance past RAIL_COOL_S: cooled crossings detach and dispose only per-crossing geometries.
  fakeNow += (RAIL_COOL_S + 2) * 1000;
  updateRailway3D(0.016, world, { x: 5000, y: 5000 }, 200);
  ok(
    crossingGroups().length === 0,
    'na afkoelen zijn alle verre overwegen uit de scène verwijderd',
    `${crossingGroups().length}`,
  );
  ok(
    [...mergedGeos].every((g) => disposed.has(g)),
    'elke samengevoegde overweggeometrie is vrijgegeven',
  );
  ok(
    [...sharedGeos].every((g) => !disposed.has(g)),
    'gedeelde geometrieën (lamp, boom) zijn nooit vrijgegeven',
  );

  // 7. Prewarming in prewarmRailAt builds nearby crossings hidden and shows them on frame 1.
  prewarmRailAt(0, 0);
  const prewarmed = crossingGroups();
  ok(prewarmed.length === 2, 'prewarmRailAt bouwt nabije overwegen vooraf', `${prewarmed.length}`);
  ok(
    prewarmed.every((g) => g.visible === false),
    'vooraf gebouwde overwegen staan verborgen tot de camera er is',
  );

  heightBias = 1.5;
  fakeNow += 100;
  updateRailway3D(0.016, world, { x: 0, y: 0 }, 200);
  const shown = crossingGroups();
  ok(
    shown.length === 2 && shown.every((g) => g.visible === true),
    'op beeld 1 bij de doelplek zijn de voorgewarmde overwegen direct zichtbaar',
  );
  ok(
    Math.abs(shown[0].position.y - groundHeightAt(0, 0)) < 1e-6,
    'voorgewarmde overweg pakt op beeld 1 direct de actuele maaiveldhoogte',
  );
} finally {
  performance.now = origNow;
}

console.log(`crossing_stream_test: ${n - bad}/${n} ok`);
process.exit(bad ? 1 : 0);
