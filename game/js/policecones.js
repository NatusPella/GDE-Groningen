// The sight cones of the police on the minimap (golf4-g1, audit open wereld C3): in the search phase every police icon gets a fan in the
// direction it looks, so you can see where you can get past (the reference games do this and it turns the strongest column, stars and
// police, into something you can read). Only in the search phase ('zoeken'): in a chase they see you anyway. Pure: a position, a
// heading and a kind in, points out; the HUD draws them. Per player on his own minimap, from the units of his own world.
export const KEGEL = Object.freeze({
  police: { r: 55, half: 0.5 },      // a patrol car, a boat
  policeBike: { r: 38, half: 0.55 },
  policeHorse: { r: 42, half: 0.55 },
  policeFoot: { r: 32, half: 0.6 },
  heli: { r: 80, half: 0.9 },
});
export const MAX_KEGELS = 5;          // the nearest few, as the icons themselves
export const kegelsZichtbaar = (phase) => phase === 'zoeken';

// the fan as a polygon in world metres: the unit itself and then the arc; null for a unit without a heading
export function kegelPunten(x, y, angle, kind = 'police', stappen = 6) {
  const k = KEGEL[kind] || KEGEL.police;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(angle)) return null;
  const pts = [[x, y]];
  for (let i = 0; i <= stappen; i++) {
    const a = angle - k.half + (2 * k.half * i) / stappen;
    pts.push([x + Math.cos(a) * k.r, y + Math.sin(a) * k.r]);
  }
  return pts;
}
// which units get a fan: units = [{ x, y, kind, angle, d }] (d: squared distance to the player), the nearest MAX_KEGELS with a heading
export function kegelsVoor(units, phase) {
  if (!kegelsZichtbaar(phase) || !units) return [];
  return units.filter((u) => Number.isFinite(u.angle)).sort((a, b) => (a.d || 0) - (b.d || 0)).slice(0, MAX_KEGELS)
    .map((u) => ({ kind: u.kind, punten: kegelPunten(u.x, u.y, u.angle, u.kind) })).filter((k) => k.punten);
}
