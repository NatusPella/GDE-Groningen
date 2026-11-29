// The bridges a boat meets on its heading (#180): the live source of the boat
// layer in missionmap.js. Pure: the caller hands in the clearance query
// (waterlevels.clearanceOver), so the test needs no map.

// Samples the clearance every `step` m along the heading up to `reach` m.
// Neighbouring samples under a deck are one bridge, placed at its lowest
// sample; a sample with no deck (Infinity) or an open bridge ends it.
export function bridgesAhead(boat, clearanceAt, { reach = 240, step = 12 } = {}) {
  const out = [];
  let run = null;
  const flush = () => { if (run) out.push(run); run = null; };
  const c = Math.cos(boat.angle), s = Math.sin(boat.angle);
  for (let d = step; d <= reach; d += step) {
    const x = boat.x + c * d, y = boat.y + s * d;
    const clearance = clearanceAt(x, y);
    if (!Number.isFinite(clearance)) { flush(); continue; }
    if (!run) run = { x, y, clearance, name: 'Brug' };
    else if (clearance < run.clearance) { run.x = x; run.y = y; run.clearance = clearance; }
  }
  flush();
  return out;
}

// The movable bridges worth an icon for a boat on the map: on a sailing route (`onRoute(b)`), within `reach` m of the boat, with the
// state they have now. A fixed bridge never comes here. Pure: the caller hands in the bridges (movablebridges.js) and the route test.
export function movableBridgeMarks(bridges, boat, { onRoute = () => true, reach = 600, secondsToOpen = () => null, max = 6 } = {}) {
  const out = [];
  for (const b of bridges || []) {
    if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y)) continue;
    const d = Math.hypot(b.x - boat.x, b.y - boat.y);
    if (d > reach || !onRoute(b)) continue;
    // the twin bridge beside it (the cycle bridge next to the road bridge) is one icon
    if (out.some((o) => Math.hypot(o.x - b.x, o.y - b.y) < 30)) continue;
    out.push({ x: b.x, y: b.y, name: b.name || '', state: b.state, secs: secondsToOpen(b), d });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, max);
}
