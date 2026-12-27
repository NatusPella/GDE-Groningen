// Het oppervlak van een voertuigromp, om losse onderdelen (kentekens, grille, lampranden, lichtbalk) er echt tegenaan te zetten in plaats
// van op de nominale maat (±len/2): een ronde romp ligt op die plek vaak 5 tot 20 cm naar binnen en dan zweeft het onderdeel.
// Puur rekenwerk op driehoeken ([[x,y,z],[x,y,z],[x,y,z]]), zonder THREE.
// Samen spelen: puur uiterlijk, volgt uit het model en is bij host en gast gelijk.

export function trianglesOf(geo) {
  const p = geo.attributes.position,
    ix = geo.index,
    n = ix ? ix.count : p.count,
    out = [];
  for (let i = 0; i + 2 < n; i += 3) {
    out.push(
      [0, 1, 2].map((k) => {
        const j = ix ? ix.getX(i + k) : i + k;
        return [p.getX(j), p.getY(j), p.getZ(j)];
      }),
    );
  }
  return out;
}

// Waar een lijn langs as `as` door (u, v) het oppervlak raakt: de buitenste waarde in richting `dir`, of null.
function raak(tris, as, ua, va, u, v, dir) {
  let best = null;
  for (const [a, b, c] of tris) {
    const d = (b[va] - c[va]) * (a[ua] - c[ua]) + (c[ua] - b[ua]) * (a[va] - c[va]);
    if (Math.abs(d) < 1e-9) continue;
    const l1 = ((b[va] - c[va]) * (u - c[ua]) + (c[ua] - b[ua]) * (v - c[va])) / d;
    const l2 = ((c[va] - a[va]) * (u - c[ua]) + (a[ua] - c[ua]) * (v - c[va])) / d;
    const l3 = 1 - l1 - l2;
    if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
    const w = l1 * a[as] + l2 * b[as] + l3 * c[as];
    if (best === null || w * dir > best * dir) best = w;
  }
  return best;
}

// Voorkant (dir 1) of achterkant (dir -1) van de romp op hoogte y en breedte z.
const endX = (tris, y, z, dir) => raak(tris, 0, 1, 2, y, z, dir);
// Het dak op (x, z).
export const topY = (tris, x, z) => raak(tris, 1, 0, 2, x, z, 1);

// Het bereik van endX over een rechthoekje (midden y, z; maat h x w): { uit, in } (buitenste en binnenste), of null.
export function endRange(tris, y, z, h, w, dir) {
  let uit = null,
    inw = null;
  for (const fy of [-0.5, 0, 0.5])
    for (const fz of [-0.5, -0.25, 0, 0.25, 0.5]) {
      const x = endX(tris, y + fy * h, z + fz * w, dir);
      if (x === null) continue;
      if (uit === null || x * dir > uit * dir) uit = x;
      if (inw === null || x * dir < inw * dir) inw = x;
    }
  return uit === null ? null : { uit, in: inw };
}

// De laagste hoogte (vanaf y0) waarop de romp aan dat uiteinde nog bestaat op breedte z.
export function lowestY(tris, z, dir, y0 = 0.15, y1 = 0.8) {
  for (let y = y0; y <= y1; y += 0.01) {
    const x = endX(tris, y, z, dir);
    if (x !== null) return { x, y };
  }
  return null;
}

// Een balk dwars over de neus of kont die de ronding volgt: `n` stukken van z0 tot z1, elk van net in de romp tot `uit` m erbuiten.
export function wrapStrip(B, tris, { y, z0, z1, h, uit = 0.012, color, dir, group = 0, n = 6 }) {
  const w = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * w,
      r = endRange(tris, y, z, h, w, dir);
    if (!r || Math.abs(r.uit - r.in) > 0.3) continue; // de rand van de romp: daar niets ophangen
    const a = r.in - dir * 0.005,
      b = r.uit + dir * uit;
    B.box((a + b) / 2, y, z, Math.abs(b - a), h, w + 0.001, color, group);
  }
}
