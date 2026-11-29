// Waar de knipperlichten (richtingaanwijzers) van een voertuig zitten. Eén gedeelde tabel per carrosserieklasse (hoogte, afstand
// tot de zijkant, formaat) plus een meting op de echte romp: een straal langs de lengteas zoekt het oppervlak van de romp op die
// hoogte, zodat een lamp op de neus of de staart van de getekende romp zit en niet op de botsmaat (v.model.len/wid), de
// hybride rompen hebben immers een afgeronde neus. Twee- en driewielers hangen aan de handvatten (userData.riderGrip) of aan de
// uiterste punten van het frame.
// Assen van het model: x = voorkant, y = omhoog, z = rechts (links in rijrichting is dus z < 0, zoals de bestuurder in een auto).
// updateIndicatorLamps (models3d_vehicles.js) maakt er de lampen van; scripts/indicator_geometry_test.mjs keurt de uitkomst.

// De klassen. y: hoogte van het midden van de lamp (m boven de grond) voor en achter; zFrac: waar op de halve breedte van de romp op
// die hoogte de lamp zit; maat: [diepte, hoogte, breedte] van de lamp; tol: hoeveel de lamp van het uiterste vlak van het eind af
// mag zitten (afgeronde neus) voordat hij naar binnen schuift.
export const INDICATOR_CLASSES = {
  car: { y: [0.6, 0.8], zFrac: 0.8, maat: [0.06, 0.09, 0.2], tol: 0.32 },
  van: { y: [0.82, 1.0], zFrac: 0.84, maat: [0.06, 0.11, 0.22], tol: 0.3 },
  truck: { y: [0.98, 0.98], zFrac: 0.8, maat: [0.06, 0.11, 0.26], tol: 0.3 },
  bus: { y: [0.62, 1.3], zFrac: 0.85, maat: [0.06, 0.12, 0.22], tol: 0.3 },
  tractor: { y: [0.85, 1.1], zFrac: 0.78, maat: [0.06, 0.1, 0.18], tol: 0.4 },
  quad: { y: [0.7, 0.62], zFrac: 0.8, maat: [0.05, 0.08, 0.14], tol: 0.25 },
  trekkerlimo: { y: [0.8, 0.95], zFrac: 0.8, maat: [0.06, 0.09, 0.2], tol: 0.4 },
};
export const INDICATOR_TWO_WHEELER = { maat: [0.05, 0.05, 0.08], bicycle: [0.04, 0.04, 0.06] };

// Welke klasse een voertuig is: 'bicycle' | 'scooter' | 'motorbike' of een sleutel van INDICATOR_CLASSES.
export function indicatorClass(v) {
  const m = (v && v.model) || {};
  if (m.motorbike || m.name === 'motor') return 'motorbike';
  if (v.isBike || m.name === 'bike') return 'bicycle';
  if (v.isScooter || m.name === 'scooter') return 'scooter';
  const n = m.name;
  if (v.isBus || n === 'bus' || n === 'midibus') return 'bus';
  if (n === 'truck') return 'truck';
  if (n === 'van' || n === 'cashvan' || n === 'foodtruck' || v.isAmbulance) return 'van';
  if (n === 'tractor' || n === 'maaidorser' || n === 'laadmachine') return 'tractor';
  if (n === 'quad') return 'quad';
  if (n === 'trekkerlimo') return 'trekkerlimo';
  return 'car';
}

// --- driehoeken van de romp, in de assen van het hoofdobject -------------------------------------------------------------------------
const mul = (a, b) => {
  const o = new Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// Alle driehoeken (als platte lijst x,y,z x9) van de lichamen onder `parent`, in de assen van `parent` (het object waar de lamp aan
// komt). skip: objecten die niet meetellen (wielen, lampen, LOD's, berijder).
export function bodyTriangles(parent, skip) {
  const out = [];
  const walk = (o, m) => {
    if (skip(o)) return;
    o.updateMatrix();
    const mm = mul(m, o.matrix.elements);
    if (o.isMesh && o.geometry && o.geometry.attributes.position) {
      const p = o.geometry.attributes.position, idx = o.geometry.index;
      const n = idx ? idx.count : p.count;
      const get = (i) => {
        const k = idx ? idx.getX(i) : i;
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        return [mm[0] * x + mm[4] * y + mm[8] * z + mm[12], mm[1] * x + mm[5] * y + mm[9] * z + mm[13], mm[2] * x + mm[6] * y + mm[10] * z + mm[14]];
      };
      for (let i = 0; i + 2 < n; i += 3) out.push(...get(i), ...get(i + 1), ...get(i + 2));
    }
    for (const c of o.children) walk(c, mm);
  };
  for (const c of parent.children) walk(c, IDENT);
  return out;
}

// De buitenste x op (y, z): de grootste (end = 1) of kleinste (end = -1) x van alle driehoeken die dat punt in het aanzicht langs x dekken.
export function hitX(tris, y, z, end) {
  let best = null;
  for (let i = 0; i < tris.length; i += 9) {
    const y0 = tris[i + 1], z0 = tris[i + 2], y1 = tris[i + 4], z1 = tris[i + 5], y2 = tris[i + 7], z2 = tris[i + 8];
    if (y < Math.min(y0, y1, y2) || y > Math.max(y0, y1, y2) || z < Math.min(z0, z1, z2) || z > Math.max(z0, z1, z2)) continue;
    const d = (z1 - z2) * (y0 - y2) + (y2 - y1) * (z0 - z2);
    if (Math.abs(d) < 1e-9) continue;
    const a = ((z1 - z2) * (y - y2) + (y2 - y1) * (z - z2)) / d, b = ((z2 - z0) * (y - y2) + (y0 - y2) * (z - z2)) / d, c = 1 - a - b;
    if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
    const x = a * tris[i] + b * tris[i + 3] + c * tris[i + 6];
    if (best === null || (end > 0 ? x > best : x < best)) best = x;
  }
  return best;
}

// De halve breedte van de romp op hoogte y (dunne band van de driehoeken).
function halfWidthAt(tris, y) {
  let w = 0;
  for (let i = 0; i < tris.length; i += 3) if (Math.abs(tris[i + 1] - y) < 0.12) w = Math.max(w, Math.abs(tris[i + 2]));
  return w;
}

// Eén eind van een stijf voertuig: [{ x, y, z, side }] voor links (-1) en rechts (+1). null als het eind geen romp heeft op die hoogte.
export function solveEnd(tris, cls, end) {
  const spec = INDICATOR_CLASSES[cls] || INDICATOR_CLASSES.car;
  const y = spec.y[end > 0 ? 0 : 1];
  const hw = halfWidthAt(tris, y);
  if (hw < 0.2) return null;
  const step = 0.02, zMax = hw * spec.zFrac;
  // elke kant apart (een ladder of luik maakt de romp soms scheef); de lamp komt op de plek die op beide kanten op de romp ligt
  const kant = (sign) => {
    const samples = [];
    let ref = null;
    for (let z = 0; z <= zMax + 1e-9; z += step) {
      const x = hitX(tris, y, sign * z, end);
      samples.push([z, x]);
      if (x !== null && (ref === null || (end > 0 ? x > ref : x < ref))) ref = x;
    }
    if (ref === null) return null;
    // van buiten naar binnen: het eerste punt dat op het uiterste vlak van dit eind ligt
    for (let i = samples.length - 1; i >= 0; i--) {
      const [z, x] = samples[i];
      if (x !== null && Math.abs(x - ref) <= spec.tol) return { z, x };
    }
    return null;
  };
  const l = kant(-1), r = kant(1);
  if (!l || !r) return null;
  const z = Math.min(l.z, r.z);
  const xs = [hitX(tris, y, -z, end), hitX(tris, y, z, end)];
  if (xs[0] === null || xs[1] === null) return null;
  // z is links en rechts gelijk; x volgt per kant de eigen romp (een ladder of luik aan een kant laat het vlak daar anders liggen)
  return [-1, 1].map((side, i) => ({ x: xs[i] + end * (spec.maat[0] / 2 - 0.015), y, z: side * z, side, end, maat: spec.maat }));
}

// De ankers van een tweewieler uit het frame: handvatten voor (riderGrip of de uiterste punten van het frame), staart achter.
export function solveTwoWheeler(tris, cls, grip) {
  const out = [];
  const spec = cls === 'bicycle' ? INDICATOR_TWO_WHEELER.bicycle : INDICATOR_TWO_WHEELER.maat;
  let minX = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < tris.length; i += 3) { minX = Math.min(minX, tris[i]); maxX = Math.max(maxX, tris[i]); maxY = Math.max(maxY, tris[i + 1]); }
  if (!isFinite(minX)) return out;
  // voor: de uiteinden van het stuur
  let fx, fy, fz;
  if (grip) { fx = grip.x; fy = grip.y - 0.02; fz = grip.z + 0.05; } else {
    let best = null;
    for (let i = 0; i < tris.length; i += 3) if (tris[i] > maxX * 0.1 && tris[i + 1] > maxY * 0.75 && (best === null || Math.abs(tris[i + 2]) > Math.abs(best[2]))) best = [tris[i], tris[i + 1], tris[i + 2]];
    if (best) { fx = best[0]; fy = best[1] - 0.02; fz = Math.abs(best[2]) + 0.02; }
  }
  if (fx !== undefined) for (const side of [-1, 1]) out.push({ x: fx, y: fy, z: side * fz, side, end: 1, maat: spec });
  if (cls === 'bicycle') return out;
  // achter: de staart van het frame, op de hoogte van het achterlicht
  let ty = -Infinity, tz = 0;
  for (let i = 0; i < tris.length; i += 3) if (tris[i] < minX + 0.1 && tris[i + 1] > 0.15) { ty = Math.max(ty, tris[i + 1]); tz = Math.max(tz, Math.abs(tris[i + 2])); }
  if (ty > -Infinity) for (const side of [-1, 1]) out.push({ x: minX - 0.005, y: ty - 0.04, z: side * Math.max(0.05, Math.min(tz, 0.16)), side, end: -1, maat: spec });
  return out;
}

// Terugval zonder meetbare romp (een leeg of nog niet gebouwd model): op de botsmaat van het model, zoals vóór de meting.
export function fallbackAnchors(cls, model) {
  const m = model || {};
  const len = m.len || 4, wid = m.wid || 1.7;
  const out = [];
  if (cls === 'bicycle') {
    for (const side of [-1, 1]) out.push({ x: 0.22, y: 1.02, z: side * 0.3, side, end: 1, maat: INDICATOR_TWO_WHEELER.bicycle });
  } else if (cls === 'scooter' || cls === 'motorbike') {
    for (const side of [-1, 1]) {
      out.push({ x: len * 0.3, y: 0.95, z: side * 0.3, side, end: 1, maat: INDICATOR_TWO_WHEELER.maat });
      out.push({ x: -len / 2 + 0.1, y: 0.7, z: side * 0.12, side, end: -1, maat: INDICATOR_TWO_WHEELER.maat });
    }
  } else {
    const spec = INDICATOR_CLASSES[cls] || INDICATOR_CLASSES.car;
    for (const side of [-1, 1]) for (const end of [1, -1]) out.push({ x: end * (len / 2 + 0.01), y: spec.y[end > 0 ? 0 : 1], z: side * (wid / 2 - 0.16), side, end, maat: spec.maat });
  }
  return out;
}
