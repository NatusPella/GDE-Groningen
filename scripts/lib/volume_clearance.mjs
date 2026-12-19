// Afstand van punten tot het lijf (de dichtstbijzijnde driehoek van de goede lichaamsgroep) voor scripts/kleding_volume_test.mjs (#1151).
// De afstand is getekend: positief = buiten het oppervlak (de normaal volgens de winding van het pack), negatief = erin.
export const GROUPS = {
  torso: ['Root', 'Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'ShoulderL', 'ShoulderR', 'UpperLegL', 'UpperLegR'],
  armL: ['UpperArmL', 'LowerArmL', 'WristL', 'ShoulderL'], armR: ['UpperArmR', 'LowerArmR', 'WristR', 'ShoulderR'],
  legL: ['UpperLegL', 'LowerLegL', 'Hips'], legR: ['UpperLegR', 'LowerLegR', 'Hips'],
  footL: ['FootL', 'LowerLegL'], footR: ['FootR', 'LowerLegR'], head: ['Head', 'Neck'],
};
export const groupOf = (name) => Object.keys(GROUPS).find((k) => GROUPS[k].includes(name) && (name !== 'Hips' || k === 'torso')) || 'torso';

function closest(p, a, b, c) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const d1 = ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2], d2 = ac[0] * ap[0] + ac[1] * ap[1] + ac[2] * ap[2];
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = [p[0] - b[0], p[1] - b[1], p[2] - b[2]], d3 = ab[0] * bp[0] + ab[1] * bp[1] + ab[2] * bp[2], d4 = ac[0] * bp[0] + ac[1] * bp[1] + ac[2] * bp[2];
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]; }
  const cp = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], d5 = ab[0] * cp[0] + ab[1] * cp[1] + ab[2] * cp[2], d6 = ac[0] * cp[0] + ac[1] * cp[1] + ac[2] * cp[2];
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
}
// body: { P (positie), I (index), lo en hi (het bereik van de punten van de basislaag: het lijf), bones (namen), SI, SW (huid) }; geeft per groep de driehoeken met omhullende
export function bodyGroups(body) {
  const { P, I, lo, hi, bones, SI, SW } = body, dom = (k) => { let b = SI[k * 4], w = SW[k * 4]; for (let j = 1; j < 4; j++) if (SW[k * 4 + j] > w) { w = SW[k * 4 + j]; b = SI[k * 4 + j]; } return bones[b].name; };
  const out = {};
  for (const [g, names] of Object.entries(GROUPS)) {
    const set = new Set(names), tris = [];
    for (let t = 0; t < I.length; t += 3) {
      if (I[t] < lo || I[t] >= hi || I[t + 1] < lo || I[t + 1] >= hi || I[t + 2] < lo || I[t + 2] >= hi) continue;
      let c = 0; for (let j = 0; j < 3; j++) if (set.has(dom(I[t + j]))) c++;
      if (c < 2) continue;
      const a = [P[I[t] * 3], P[I[t] * 3 + 1], P[I[t] * 3 + 2]], b = [P[I[t + 1] * 3], P[I[t + 1] * 3 + 1], P[I[t + 1] * 3 + 2]], cc = [P[I[t + 2] * 3], P[I[t + 2] * 3 + 1], P[I[t + 2] * 3 + 2]];
      tris.push({ a, b, c: cc, lo: [Math.min(a[0], b[0], cc[0]), Math.min(a[1], b[1], cc[1]), Math.min(a[2], b[2], cc[2])], hi: [Math.max(a[0], b[0], cc[0]), Math.max(a[1], b[1], cc[1]), Math.max(a[2], b[2], cc[2])] });
    }
    out[g] = tris;
  }
  return out;
}
export function clearance(tris, p, reach = 0.12) {
  let best = reach, nrm = null, q0 = null;
  for (const t of tris) {
    if (p[0] < t.lo[0] - best || p[0] > t.hi[0] + best || p[1] < t.lo[1] - best || p[1] > t.hi[1] + best || p[2] < t.lo[2] - best || p[2] > t.hi[2] + best) continue;
    const q = closest(p, t.a, t.b, t.c), d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    if (d < best) {
      best = d; q0 = q;
      const e1 = [t.b[0] - t.a[0], t.b[1] - t.a[1], t.b[2] - t.a[2]], e2 = [t.c[0] - t.a[0], t.c[1] - t.a[1], t.c[2] - t.a[2]];
      nrm = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    }
  }
  if (!nrm) return reach;
  const s = (p[0] - q0[0]) * nrm[0] + (p[1] - q0[1]) * nrm[1] + (p[2] - q0[2]) * nrm[2];
  return s >= 0 ? best : -best;
}
