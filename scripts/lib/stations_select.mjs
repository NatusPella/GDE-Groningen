// Stations-hero: welke gebouwen uit de OSM-omgeving van een station een stationsmodel krijgen (docs/STATIONS-HERO.md).
// Pure functie op de inventaris van scripts/stations_inventory.mjs (geen bestanden, geen netwerk).
const HOUSE = new Set(['house', 'semidetached_house', 'detached', 'terrace', 'apartments', 'residential', 'farm', 'barn', 'industrial', 'garage', 'garages', 'shed', 'service', 'construction', 'outbuilding', 'warehouse', 'church', 'school']);

export function distToPolyline(px, py, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return best;
}
const minD = (b, lines) => { let m = Infinity; for (const l of lines) if (l.pts && l.pts.length > 1) m = Math.min(m, distToPolyline(b.x, b.y, l.pts)); return m; };

// local side of the track: +1 when the nearest rail lies on the +z side of the box frame (x along the long axis), -1 other side
export function trackSide(b, rails) {
  let best = null;
  for (const r of rails) for (let i = 0; i < r.pts.length - 1; i++) {
    const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / l2)) : 0;
    const qx = ax + t * dx, qy = ay + t * dy, d = Math.hypot(b.x - qx, b.y - qy);
    if (!best || d < best.d) best = { d, qx, qy };
  }
  if (!best) return { side: 0, dist: null };
  const c = Math.cos(b.box.angle), s = Math.sin(b.box.angle);
  const wx = best.qx - b.box.x, wy = best.qy - b.box.y;
  const lz = -s * wx + c * wy; // local z = R(-angle) applied to the world offset
  return { side: lz >= 0 ? 1 : -1, dist: +best.d.toFixed(1) };
}

export function selectStation(st) {
  const out = [];
  const plats = st.platforms, bus = st.bus;
  const pieces = (type, b, extra = {}) => ({ id: b.id, type, d: b.d, area: b.area, box: b.box, start: b.tags.start_date || null, bag: b.tags['ref:bag'] || null, building: b.tags.building, layer: b.tags.layer || null, track: trackSide({ ...b, box: b.box }, st.rails), ...extra });
  const taken = new Set();
  // A: the station building: tagged, or the oldest plausible public building next to the platforms (estimate)
  let tagged = st.buildings.filter((b) => b.tags.building === 'train_station' && b.tags.location !== 'underground');
  let A = tagged[0] ? { b: tagged.sort((a, b) => a.d - b.d)[0], est: false } : null;
  if (!A) {
    const c = st.buildings.filter((b) => b.d <= 90 && !HOUSE.has(b.tags.building) && b.tags.building !== 'roof' && b.area >= 60 && b.area <= 900 && b.box.len / b.box.wid >= 1.4 && (b.tags.start_date ? +b.tags.start_date <= 1960 : false) && minD(b, plats) <= 40)
      .sort((a, b) => minD(a, plats) - minD(b, plats));
    if (c[0]) A = { b: c[0], est: true };
  }
  if (A) { out.push(pieces(A.b.area > 450 ? 'stationsgebouw' : 'streekstation', A.b, { est: A.est })); taken.add(A.b.id); }
  for (const b of st.buildings) {
    if (taken.has(b.id)) continue;
    const t = b.tags, dp = minD(b, plats), db = minD(b, bus);
    if (t.amenity === 'bicycle_parking' && b.area >= 12 && b.d <= 250) { out.push(pieces('fietsenstalling', b)); continue; }
    if (t.building === 'roof' || t.amenity === 'shelter') {
      if (t.building === 'roof' && +(t.layer || 0) >= 1 && b.area >= 150 && b.box.len / b.box.wid >= 3 && dp <= 25) out.push(pieces('perrondak', b));
      else if ((t.amenity === 'shelter' || (t.building === 'roof' && b.area >= 8 && b.area < 150)) && dp <= 35) out.push(pieces('halte', b));
      else if (t.building === 'roof' && b.area >= 40 && db <= 40 && dp > 25) out.push(pieces('busoverkapping', b));
    } else if (t.amenity === 'shelter' && b.area >= 8) out.push(pieces('halte', b));
  }
  return out;
}
