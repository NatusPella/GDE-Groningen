// Softwarerenderer voor gebouwmodellen (z-buffer, perspectief, vlakke belichting, hoekkleuren) voor de beeldvergelijking en de
// beeldcontrole zonder GPU. Geen textuur, geen schaduw, geen mist: vorm, verhouding en kleurvlakken.
//   renderModel(groups, place, cam, W, H) -> { w, h, rgb: Uint8Array, mask: Uint8Array (1 = model), depth: Float32Array }
// groups: [{ p: positiesx3 (lokaal, y omhoog), c: kleuren x3 (lineair) }] zoals HeroBuilder.groups.
// place: { x, y, angle } (kaartmeters, hoek zoals herolayer3d: lokaal x langs de lange as; kaart x oost, y zuid), cam: { eye:[x,y,z], yaw, pitch, fov }
//   yaw: kompasrichting in radialen (0 = noord, met de klok mee); eye in kaartframe (x oost, y omhoog, z = kaart-y zuid); fov: horizontaal in radialen.
export function cameraFromLookAt(eye, target, fovDeg = 60) {
  const dx = target[0] - eye[0], dy = target[1] - eye[1], dz = target[2] - eye[2];
  return { eye, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: (fovDeg * Math.PI) / 180 };
}

const toS = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * Math.max(0, v) : 1.055 * Math.pow(Math.min(1, v), 1 / 2.4) - 0.055));

export function renderModel(groups, place, cam, W, H, { sun = [0.5, 0.8, 0.35], ground = [118, 118, 112] } = {}) {
  const ca = Math.cos(place.angle), sa = Math.sin(place.angle);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const f = [Math.sin(cam.yaw) * cp, sp, -Math.cos(cam.yaw) * cp];
  const r = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const fpx = (W / 2) / Math.tan(cam.fov / 2);
  const rgb = new Uint8Array(W * H * 3), mask = new Uint8Array(W * H), zb = new Float32Array(W * H).fill(0); // zb = 1/diepte (groter = dichterbij)
  const sl = Math.hypot(...sun); const L = sun.map((v) => v / sl);
  const near = 0.3;
  // wereldpunt -> camera (x rechts, y omhoog, d diepte)
  const toCam = (lx, ly, lz) => {
    const wx = place.x + lx * ca - lz * sa, wz = place.y + lx * sa + lz * ca;
    const X = wx - cam.eye[0], Y = ly - cam.eye[1], Z = wz - cam.eye[2];
    return [X * r[0] + Y * r[1] + Z * r[2], X * u[0] + Y * u[1] + Z * u[2], X * f[0] + Y * f[1] + Z * f[2], wx, ly, wz];
  };
  const tri = (P, rgbc) => {
    const S = P.map((q) => [W / 2 + (q[0] / q[2]) * fpx, H / 2 - (q[1] / q[2]) * fpx, 1 / q[2]]);
    const minx = Math.max(0, Math.floor(Math.min(S[0][0], S[1][0], S[2][0]))), maxx = Math.min(W - 1, Math.ceil(Math.max(S[0][0], S[1][0], S[2][0])));
    const miny = Math.max(0, Math.floor(Math.min(S[0][1], S[1][1], S[2][1]))), maxy = Math.min(H - 1, Math.ceil(Math.max(S[0][1], S[1][1], S[2][1])));
    const d = (S[1][1] - S[2][1]) * (S[0][0] - S[2][0]) + (S[2][0] - S[1][0]) * (S[0][1] - S[2][1]);
    if (Math.abs(d) < 1e-9) return;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const l1 = ((S[1][1] - S[2][1]) * (x + 0.5 - S[2][0]) + (S[2][0] - S[1][0]) * (y + 0.5 - S[2][1])) / d;
      const l2 = ((S[2][1] - S[0][1]) * (x + 0.5 - S[2][0]) + (S[0][0] - S[2][0]) * (y + 0.5 - S[2][1])) / d;
      const l3 = 1 - l1 - l2;
      if (l1 < -0.001 || l2 < -0.001 || l3 < -0.001) continue;
      const iz = l1 * S[0][2] + l2 * S[1][2] + l3 * S[2][2];
      const k = y * W + x;
      if (iz > zb[k]) { zb[k] = iz; mask[k] = 1; rgb[k * 3] = rgbc[0]; rgb[k * 3 + 1] = rgbc[1]; rgb[k * 3 + 2] = rgbc[2]; }
    }
  };
  for (const g of groups) {
    for (let i = 0; i < g.p.length; i += 9) {
      const P = [toCam(g.p[i], g.p[i + 1], g.p[i + 2]), toCam(g.p[i + 3], g.p[i + 4], g.p[i + 5]), toCam(g.p[i + 6], g.p[i + 7], g.p[i + 8])];
      const U = [P[1][3] - P[0][3], P[1][4] - P[0][4], P[1][5] - P[0][5]], V = [P[2][3] - P[0][3], P[2][4] - P[0][4], P[2][5] - P[0][5]];
      let N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
      const nl = Math.hypot(...N) || 1; N = N.map((v) => v / nl);
      const lam = Math.abs(N[0] * L[0] + N[1] * L[1] + N[2] * L[2]);
      const sh = 0.5 + 0.7 * lam;
      const col = [toS(g.c[i] * sh), toS(g.c[i + 1] * sh), toS(g.c[i + 2] * sh)];
      const inside = P.filter((q) => q[2] > near);
      if (inside.length === 3) tri(P, col);
      else if (inside.length === 0) continue;
      else {
        // knippen tegen het nabije vlak
        const poly = [];
        for (let k = 0; k < 3; k++) {
          const a = P[k], b = P[(k + 1) % 3];
          if (a[2] > near) poly.push(a);
          if ((a[2] > near) !== (b[2] > near)) { const t = (near - a[2]) / (b[2] - a[2]); poly.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]); }
        }
        for (let k = 1; k + 1 < poly.length; k++) tri([poly[0], poly[k], poly[k + 1]], col);
      }
    }
  }
  // lucht en grond voor wat niet door het model gedekt is
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x; if (mask[k]) continue;
    const dy = f[1] - ((y + 0.5 - H / 2) / fpx) * u[1] - ((x + 0.5 - W / 2) / fpx) * 0 + 0;
    const ry = f[1] + ((x + 0.5 - W / 2) / fpx) * r[1] - ((y + 0.5 - H / 2) / fpx) * u[1];
    void dy;
    if (ry < 0) { rgb[k * 3] = ground[0]; rgb[k * 3 + 1] = ground[1]; rgb[k * 3 + 2] = ground[2]; }
    else { const t = Math.min(1, ry * 2); rgb[k * 3] = Math.round(210 - 60 * t); rgb[k * 3 + 1] = Math.round(225 - 40 * t); rgb[k * 3 + 2] = 245; }
  }
  return { w: W, h: H, rgb, mask, depth: zb };
}

// camera voor een Mapillary-beeld: positie (kaartframe x, z), kijkrichting in graden (kompas), ooghoogte en horizontale beeldhoek
export const cameraFromImage = (x, z, headingDeg, { eyeH = 2, fovDeg = 62 } = {}) => ({ eye: [x, eyeH, z], yaw: (headingDeg * Math.PI) / 180, pitch: 0, fov: (fovDeg * Math.PI) / 180 });

// THREE.BufferGeometry van een kit (positie, kleur als Uint8 sRGB, niet-geindexeerd) -> groepen voor renderModel
export function groupsFromGeometry(geo) {
  const pos = geo.attributes.position.array, col = geo.attributes.color && geo.attributes.color.array;
  const c = new Float32Array(pos.length);
  const norm = col && col.BYTES_PER_ELEMENT === 1;
  for (let i = 0; i < pos.length; i++) { const v = col ? (norm ? col[i] / 255 : col[i]) : 0.6; c[i] = Math.pow(v, 2.2); }
  return [{ p: pos, c }];
}
