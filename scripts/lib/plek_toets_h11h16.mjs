// Toets een geregisseerde scène op een plek van de echte kaart (zonder spel, zonder Electron): staat iemand of iets in een gebouw of in water,
// zit de camera in een gebouw, gaat hij tussen twee beelden door een gebouw, of kijkt hij door een gebouw naar de spreker?
// De wereld-audit met Electron (scripts/qa/cutscene_wereld_audit.mjs) blijft het eindoordeel (bomen, geparkeerde voertuigen); dit is de
// goedkope voorronde die elke scèneplek op de kaart kiest en bewaakt.
//   const frames = lokaleFrames(comp, total)                      // de scène één keer bemonsterd in lokale maten (anker in de oorsprong)
//   toets(kaart, frames, anchor, { vroegUit }) -> { acteur, prop, camIn, camDoor, zicht, wegAfstand } (aantallen, 0 is goed)
//   zoek(kaart, frames, centrum, { straal, stap, hoeken }) -> de beste ankers rond een centrum

const segHit = (ax, ay, bx, by, cx, cy, dx, dy) => {
  const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-9) return false;
  const t = ((cx - ax) * d2y - (cy - ay) * d2x) / den, u = ((cx - ax) * d1y - (cy - ay) * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
};

export function segmentDoorGebouw(kaart, ax, ay, bx, by) {
  const mx = (ax + bx) / 2, my = (ay + by) / 2, r = Math.hypot(bx - ax, by - ay) / 2 + 3;
  if (kaart.inGebouw(ax, ay) || kaart.inGebouw(bx, by)) return true;
  for (const b of kaart.map.buildingsNear(mx, my, r)) {
    const p = b.pts;
    for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; if (segHit(ax, ay, bx, by, p[i][0], p[i][1], q[0], q[1])) return true; }
  }
  return false;
}

// De scène bemonsterd met het anker in de oorsprong en facing 0: lokale x (voor) en y (links) per tijdstip.
export function lokaleFrames(comp, total, stap = 0.5) {
  const out = [];
  const a0 = { x: 0, y: 0, facing: 0, z: 0 };
  for (let t = 0; t <= total + 1e-9; t += stap) {
    const s = comp.sample(t, a0), c = s.camera;
    const sp = s.speakerActor && s.actors[s.speakerActor];
    out.push({
      t,
      acteurs: Object.values(s.actors).filter((a) => a.visible !== false).map((a) => [a.x, a.y]),
      props: Object.values(s.props).filter((p) => p.visible !== false).map((p) => [p.x, p.y]),
      cam: [c.position.x, c.position.y],
      spreker: sp ? [sp.x, sp.y] : null,
    });
  }
  return out;
}

export function toets(kaart, frames, anchor, { vroegUit = false } = {}) {
  const r = { acteur: 0, prop: 0, camIn: 0, camDoor: 0, zicht: 0, wegAfstand: Infinity };
  const ca = Math.cos(anchor.facing), sa = Math.sin(anchor.facing);
  const W = ([f, s]) => [anchor.x + f * ca - s * sa, anchor.y + f * sa + s * ca];
  const rp = kaart.map.nearestRoadPoint ? kaart.map.nearestRoadPoint(anchor.x, anchor.y, 200, true) : null;
  if (rp) r.wegAfstand = Math.hypot(rp.x - anchor.x, rp.y - anchor.y);
  let prev = null;
  const slecht = (x, y) => kaart.inGebouw(x, y) || kaart.afstandGebouw(x, y, 3) < 0.35 || kaart.vraagXY(x, y).water;
  for (const f of frames) {
    for (const a of f.acteurs) { const [x, y] = W(a); if (slecht(x, y)) r.acteur++; }
    if (vroegUit && r.acteur) return r;
    for (const p of f.props) { const [x, y] = W(p); if (kaart.inGebouw(x, y)) r.prop++; }
    const [cx, cy] = W(f.cam);
    if (kaart.inGebouw(cx, cy) || kaart.afstandGebouw(cx, cy, 3) < 0.5) r.camIn++;
    if (prev && segmentDoorGebouw(kaart, prev[0], prev[1], cx, cy)) r.camDoor++;
    if (f.spreker) { const [sx, sy] = W(f.spreker); if (segmentDoorGebouw(kaart, cx, cy, sx, sy)) r.zicht++; }
    prev = [cx, cy];
    if (vroegUit && (r.camIn || r.camDoor || r.prop)) return r;
  }
  return r;
}

export const slechtste = (r) => r.acteur * 4 + r.camIn * 3 + r.camDoor * 2 + r.zicht * 1 + r.prop * 2;

// Zoek rond `centrum` ([x, y] wereld) de ankers waar de scène schoon staat (zonder overtreding); dichtbij het centrum en een weg zijn een pre.
export function zoek(kaart, frames, centrum, { straal = 150, stap = 12, hoeken = 12, top = 6, maxWeg = 40, weg0 = 6, kijk = null } = {}) {
  const uit = [];
  for (let dx = -straal; dx <= straal; dx += stap) for (let dy = -straal; dy <= straal; dy += stap) {
    const d = Math.hypot(dx, dy);
    if (d > straal) continue;
    const x = centrum[0] + dx, y = centrum[1] + dy;
    if (kaart.inGebouw(x, y) || kaart.vraagXY(x, y).water) continue;
    for (let k = 0; k < hoeken; k++) {
      const facing = (k / hoeken) * Math.PI * 2;
      const anchor = { x, y, facing, z: 0 };
      const r = toets(kaart, frames, anchor, { vroegUit: true });
      if (slechtste(r) > 0) continue;
      const full = toets(kaart, frames, anchor);
      if (slechtste(full) > 0 || full.wegAfstand > maxWeg) continue;
      uit.push({ x, y, facing, d, weg: full.wegAfstand });
    }
  }
  // dichtbij het centrum, bij voorkeur op ca. weg0 m van een weg (op het wegdek zelf staat een gesprek niet) en met het gezicht naar `kijk(x, y)` (een hoek)
  const score = (a) => a.d + Math.abs(Math.min(a.weg, 60) - weg0) * 1.5 + (kijk ? Math.abs(Math.atan2(Math.sin(a.facing - kijk(a.x, a.y)), Math.cos(a.facing - kijk(a.x, a.y)))) * 12 : 0);
  uit.sort((a, b) => score(a) - score(b));
  return uit.slice(0, top);
}
