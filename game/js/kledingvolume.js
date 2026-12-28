// Kleding met volume (#1151): echte low-poly kledingstukken met silhouet (kragen, revers, panden, mouwen, capuchons, zolen, randen) in plaats van platte vlakken.
// Pure rekenkunde zonder three.js of DOM. Elk model bouwt rond het lijf: het leest doorsneden uit de punten van het lijf (ctx.points), legt ringen
// met een marge van minstens 1 cm om romp, armen en benen en hangt elk punt aan een bot of aan twee botten (bone + bone2/w2: de elleboog en de knie
// buigen zonder scheuren). Het resultaat gaat als kledingdeel `kledingvolume` in de geometrie van het ene lijf-mesh (modularwear.js, modularpeople.js):
// nul extra drawcalls, nul extra materialen, vertexkleuren. Per combinatie van stukken en lichaam één gedeelde geometrie (de cache van de rig).
//
// Niveaus: 0 = menigte (grove vorm: weinig zijden en ringen, alleen de grote delen), 1 = dichtbij (kragen, zakken, boorden, zolen, riemen).
// Begroting per figuur (alle kleding samen, gemeten in scripts/kleding_volume_test.mjs): menigte hoogstens VOLUME_BUDGET.near0 driehoeken, dichtbij near1.
// Samen spelen: niets over het net: de outfit-code draagt de stukken, elke client leidt het volume zelf af (VOLUME_VERSION; een oudere client toont
// het stuk zonder volume). Constitution: geen merken of echte clubs; De Stadjers is verzonnen.
//
// Het ctx-contract (modularpeople.js wearContext): ctx.bone(naam) -> { i, p }, ctx.points(slots, botten?) -> platte lijst xyz, ctx.cap (hoofdkader),
// ctx.face (ogen, mond). Assen: de mens kijkt langs +x, links is -z, y is omhoog.
export const VOLUME_VERSION = 1;
export const VOLUME_MODELS = ['basis', 'torso', 'broek', 'rok', 'schoen', 'hoed', 'sjaal', 'tas', 'bril', 'handschoen', 'schort'];
export const VOLUME_BUDGET = Object.freeze({ near0: 1400, near1: 3000, margin: 0.003 });   // 1350 / 2900 plus de mouwdeksels en de schouderkap-ringen (schoudernaad, v077-x-kleding3d)

const TAU = Math.PI * 2;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export const shadeHex = (hex, f) => {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return (c((hex >> 16) & 255) << 16) | (c((hex >> 8) & 255) << 8) | c(hex & 255);
};
const luma = (hex) => (0.2126 * ((hex >> 16) & 255) + 0.7152 * ((hex >> 8) & 255) + 0.0722 * (hex & 255)) / 255;
const REFLECT = 0xdde4a6, LEATHER = 0x16181c, SOLE = 0x1b1c1f, WHITE = 0xe8e6e0, GOLD = 0xc9a24a, DARK = 0x16171a;

// twee assen loodrecht op `as`, de eerste zo dicht mogelijk bij +x (voor); hoek t loopt van u naar v
export function basisOf(as) {
  const n = norm(as);
  let u = sub([1, 0, 0], mul(n, n[0]));
  if (len(u) < 0.2) u = sub([0, 0, 1], mul(n, n[2]));
  u = norm(u);
  return [u, cross(n, u)];
}

// ------------------------------------------------------------------------------------------------ de bouwer
function mesh() {
  const pos = [], col = [], bone = [], bone2 = [], w2 = [], idx = [], hid = [];   // hid: 1 = binnenrand (een mouwopening in de schouder, de bovenkant van een pijp): hoort verborgen onder een ander deel te liggen
  const B = {
    pos, col, bone, bone2, w2, idx, hid,
    // b2 = -1 of w = 0: één bot; anders deelt het punt zijn gewicht met een tweede bot (w van 0 tot 255)
    v(p, c, b, b2 = -1, w = 0) { pos.push(p[0], p[1], p[2]); col.push(c); bone.push(b); bone2.push(b2); w2.push(b2 < 0 ? 0 : w); hid.push(0); return pos.length / 3 - 1; },
    P: (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]],
    tri(a, b, c) { idx.push(a, b, c); },
    // een vierhoek met de voorkant naar `want` (het materiaal tekent alleen de voorkant)
    quad(a, b, c, d, want) {
      const n = cross(sub(B.P(b), B.P(a)), sub(B.P(c), B.P(a)));
      if (dot(n, want) >= 0) idx.push(a, b, c, a, c, d); else idx.push(a, d, c, a, c, b);
    },
    triDir(a, b, c, want) {
      const n = cross(sub(B.P(b), B.P(a)), sub(B.P(c), B.P(a)));
      if (dot(n, want) >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    },
  };
  return B;
}

// ------------------------------------------------------------------------------------------------ doorsneden van het lijf
const ptsCache = new WeakMap();
// ctx.memo (modulaire mens: per rig en combinatie van delen bewaard) of anders een geheugen per ctx
function memoOf(ctx, key, fn) {
  if (ctx.memo) return ctx.memo(key, fn);
  let m = ptsCache.get(ctx);
  if (!m) { m = new Map(); ptsCache.set(ctx, m); }
  if (!m.has(key)) m.set(key, fn());
  return m.get(key);
}
function bodyPoints(ctx, slots, only) { return memoOf(ctx, 'p:' + slots.join('+') + '|' + (only ? only.join('+') : ''), () => ctx.points(slots, only)); }
// De doorsnede van de punten in de plak `thick` rond c loodrecht op as: middelpunt (zwaartepunt) en per zijde (n rond de as, 0 = voor) de grootste straal.
// Lege zijden krijgen de waarde van hun buren, daarna een lichte egalisatie die nooit onder het origineel zakt (de straal is dus een bovengrens van het lijf).
export function sliceOf(pts, c, as, n, thick, fallback = 0.06, reach = 0.32) {
  const a = norm(as), [u, v] = basisOf(a);
  const sel = [];
  for (let k = 0; k < pts.length; k += 3) {
    const dx = pts[k] - c[0], dy = pts[k + 1] - c[1], dz = pts[k + 2] - c[2];
    if (Math.abs(dx * a[0] + dy * a[1] + dz * a[2]) > thick) continue;
    if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
    sel.push(pts[k], pts[k + 1], pts[k + 2]);
  }
  if (sel.length < 12) return { c, r: new Array(n).fill(fallback), count: sel.length / 3 };
  let mx = 0, my = 0, mz = 0;
  for (let k = 0; k < sel.length; k += 3) { mx += sel[k]; my += sel[k + 1]; mz += sel[k + 2]; }
  const m = sel.length / 3, cm = [mx / m, my / m, mz / m];
  // het middelpunt op de as van de plak (loodrecht verschoven, niet langs de as)
  const off = sub(cm, c), c2 = add(c, sub(off, mul(a, dot(off, a))));
  const r = new Array(n).fill(0);
  for (let k = 0; k < sel.length; k += 3) {
    const d = [sel[k] - c2[0], sel[k + 1] - c2[1], sel[k + 2] - c2[2]], x = dot(d, u), y = dot(d, v), rad = Math.hypot(x, y);
    const s = Math.round(((Math.atan2(y, x) / TAU) * n + n) % n) % n;
    if (rad > r[s]) r[s] = rad;
  }
  for (let i = 0; i < n; i++) if (!r[i]) {
    let lo = -1, hi = -1;
    for (let d = 1; d < n; d++) { if (lo < 0 && r[(i - d + n) % n]) lo = d; if (hi < 0 && r[(i + d) % n]) hi = d; if (lo > 0 && hi > 0) break; }
    r[i] = lo > 0 && hi > 0 ? (r[(i - lo + n) % n] * hi + r[(i + hi) % n] * lo) / (lo + hi) : fallback;
  }
  const r2 = r.map((x, i) => Math.max(x, 0.5 * x + 0.25 * (r[(i - 1 + n) % n] + r[(i + 1) % n])));
  return { c: c2, r: r2, count: m };
}

// ------------------------------------------------------------------------------------------------ het skelet in maten
const LOWER = ['Hips', 'Abdomen', 'Torso', 'Body', 'Root', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR'];   // romp en benen, zonder armen en handen
const TORSO = ['Hips', 'Abdomen', 'Torso', 'Chest', 'Body', 'Root', 'ShoulderL', 'ShoulderR'];
export function frameOf(ctx) {
  const g = (n) => ctx.bone(n);
  const hips = g('Hips'), neck = g('Neck'), chest = g('Chest');
  const yH = hips.p[1], yN = neck.p[1], H = yN - yH, sh = g('ShoulderL').p[1];
  const arm = (sd) => { const up = g('UpperArm' + sd), lo = g('LowerArm' + sd), wr = g('Wrist' + sd), shd = g('Shoulder' + sd); return { sd, up, lo, wr, start: lerp(up.p, shd.p, 0.9), path: [lerp(up.p, shd.p, 0.9), lo.p, wr.p] }; };
  const leg = (sd) => { const up = g('UpperLeg' + sd), lo = g('LowerLeg' + sd), ft = g('Foot' + sd); return { sd, up, lo, ft, ankle: lerp(lo.p, ft.p, 0.86), path: [up.p, lo.p, lerp(lo.p, ft.p, 0.86)] }; };
  return {
    yH, yN, H, shoulderY: sh, arms: [arm('L'), arm('R')], legs: [leg('L'), leg('R')],
    // hoogte op een niveau van de romp: 0 = heup, 1 = hals
    at: (k) => yH + k * H, crotch: yH - 0.085 * (H / 0.614), kneeY: g('LowerLegL').p[1],
    spine: [[g('Hips'), yH], [g('Abdomen'), g('Abdomen').p[1]], [g('Torso'), g('Torso').p[1]], [g('Chest'), g('Chest').p[1]]],
    chest, neck, hips,
  };
}
// bot of botten voor een punt op hoogte y van de romp (twee botten met een gewicht tussen hun hoogtes)
export function spineBone(F, y) {
  const s = F.spine;
  if (y <= s[0][1]) return [s[0][0].i, -1, 0];
  if (y >= s[3][1]) return [s[3][0].i, -1, 0];
  for (let k = 0; k < 3; k++) if (y <= s[k + 1][1]) { const t = clamp((y - s[k][1]) / (s[k + 1][1] - s[k][1]) , 0, 1); return t < 0.02 ? [s[k][0].i, -1, 0] : t > 0.98 ? [s[k + 1][0].i, -1, 0] : [s[k][0].i, s[k + 1][0].i, Math.round(t * 255)]; }
  return [s[3][0].i, -1, 0];
}
// bot of botten voor een punt op afstand f (0..1) langs een lid met twee delen (opper, onder) en een gewricht op fraction `joint`
function limbBone(ctx, nameUp, nameLo, f, joint, width = 0.2) {
  const a = ctx.bone(nameUp).i, b = ctx.bone(nameLo).i, t = clamp((f - (joint - width)) / (2 * width), 0, 1);
  // de schouder: de bovenste ringen van een arm delen hun gewicht met de borst (vloeiende schoudergordel bij armzwaai en armen omhoog: de ringen bij de schouder volgen half de romp, geen harde knik of spleet)
  if (ctx.shape && nameUp.startsWith('UpperArm') && f < SHOULDER_BLEND && t < 0.02) return [a, ctx.bone('Chest').i, Math.round(255 * 0.25 * (1 - f / SHOULDER_BLEND))];
  return t < 0.02 ? [a, -1, 0] : t > 0.98 ? [b, -1, 0] : [a, b, Math.round(t * 255)];
}

// Een rij stations langs een lid: [{ c, a, r[n], f }] op de afstanden fs (0..1) langs de polylijn path.
// only the bake for the Godot port sets this: a sleeve or trouser leg is nowhere wider near its end than higher up (the slice at the ankle or wrist takes in the foot or hand: a bell at the hem)
const straightBake = () => globalThis.gdeStraightBake === true;   // a global, not an export: the game itself never uses it
function limbStations(ctx, F, path, fs, n, only, slots, thick, extra = {}) {
  const l1 = len(sub(path[1], path[0])), l2 = len(sub(path[2], path[1])), tot = l1 + l2, joint = l1 / tot;
  const pts = bodyPoints(ctx, slots, only);
  const at = (f) => { const d = f * tot; return d <= l1 ? [lerp(path[0], path[1], d / l1), norm(sub(path[1], path[0]))] : [lerp(path[1], path[2], (d - l1) / l2), norm(sub(path[2], path[1]))]; };
  return fs.map((f) => {
    // één as voor het hele lid (het midden tussen boven- en onderdeel): alle ringen staan evenwijdig en op gelijke afstand. Met een as per deel komen de ringen aan de
    // binnenkant van de elleboog op elkaar (1 cm) en rekken ze te ver als de arm strekt; evenwijdige ringen houden hun afstand bij elke buiging
    const c0 = at(f)[0], a = norm(add(norm(sub(path[1], path[0])), norm(sub(path[2], path[1]))));
    const s = sliceOf(pts, c0, a, n, thick, extra.fallback ?? 0.05, 0.2);
    let radii = s.r;
    // and no ball at the shoulder: the top of a sleeve is hardly wider than the upper arm below it (the slice there takes in the trunk)
    if (straightBake() && extra.straight && f < 0.25 && only[0].startsWith('UpperArm')) { const below = sliceOf(pts, at(0.3)[0], a, n, thick, extra.fallback ?? 0.05, 0.2).r; radii = radii.map((r, i) => Math.min(r, below[i] * 1.12)); }
    // the top of a trouser leg is hardly wider than the thigh below it: the slice at the hip takes in the trunk, a ring that
    // stood out of the side as a flap and came through coats. Only outside and behind: front and crotch cover the hips
    if (straightBake() && extra.straight && f < 0.25 && only[0].startsWith('UpperLeg')) { const below = sliceOf(pts, at(0.27)[0], a, n, thick, extra.fallback ?? 0.05, 0.2).r; const side = only[0].endsWith('L') ? -1 : 1; radii = radii.map((r, i) => (Math.sin((i / radii.length) * TAU) * side > 0.15 || Math.cos((i / radii.length) * TAU) < -0.3 ? Math.min(r, below[i] * 1.06) : r)); }
    if (straightBake() && extra.straight) for (const cap of [0.6, 0.75]) if (f > cap) { const above = sliceOf(pts, at(cap)[0], a, n, thick, extra.fallback ?? 0.05, 0.2).r; radii = radii.map((r, i) => Math.min(r, above[i])); }
    return { c: s.c, a, r: ctx.shape ? radii.map((r) => Math.max(0.02, r - BODY_SHIFT)) : radii, f, joint, count: s.count };
  });
}

// Ringen om een station: punt i op hoek i/n, straal r + ease (ease mag een getal of een lijst per zijde zijn)
function ringPts(st, ease, nOverride = null) {
  const n = st.r.length, [u, v] = basisOf(st.a || [0, 1, 0]), out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU, e = Array.isArray(ease) ? ease[i] : ease, r = st.r[i] + e;
    out.push(add(st.c, add(mul(u, Math.cos(t) * r), mul(v, Math.sin(t) * r))));
  }
  return out;
}
// een koker door een rij ringen (elke ring: { pts, color, bone: [b, b2, w] }); `open` laat boven- en onderkant open, anders worden ze afgesloten
function tube(B, rings, want, { capTop = false, capBottom = false, flip = false, skip = null, topDir = [0, 1, 0], bottomDir = [0, -1, 0] } = {}) {
  const n = rings[0].pts.length;
  const ids = rings.map((r) => r.pts.map((p, i) => { const bn = r.boneAt ? r.boneAt(i) : r.bone, id = B.v(p, Array.isArray(r.color) ? r.color[i] : r.color, bn[0], bn[1], bn[2]); if (r.hidden) B.hid[id] = 1; return id; }));
  for (let k = 0; k < rings.length - 1; k++) {
    if (skip && skip(k)) continue;   // volledig bedekt door kleding (kledingverberg): geen driehoeken
    // twee ringen op dezelfde plek (een scherpe kleurgrens): geen driehoeken zonder oppervlak
    if (rings[k].pts.every((q, i) => Math.hypot(q[0] - rings[k + 1].pts[i][0], q[1] - rings[k + 1].pts[i][1], q[2] - rings[k + 1].pts[i][2]) < 1e-7)) continue;
    for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, mid = mul(add(add(B.P(ids[k][i]), B.P(ids[k][j])), add(B.P(ids[k + 1][i]), B.P(ids[k + 1][j]))), 0.25);
    const ax = rings[k].c || mul(rings[k].pts.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / n);
    const w = want ? want(mid, ax) : sub(mid, ax);
    if (rings[k].flat) {   // strepen: elke vierhoek een eigen kleur uit rings[k].flat[i], met eigen punten (scherpe randen, geen verloop)
      const q = [ids[k][i], ids[k + 1][i], ids[k + 1][j], ids[k][j]].map((id, z) => { const bb = z < 2 ? (z === 0 ? rings[k] : rings[k + 1]) : (z === 3 ? rings[k] : rings[k + 1]); return B.v(B.P(id), rings[k].flat[i], bb.bone[0], bb.bone[1], bb.bone[2]); });
      B.quad(q[0], q[1], q[2], q[3], flip ? mul(w, -1) : w);
      continue;
    }
    B.quad(ids[k][i], ids[k + 1][i], ids[k + 1][j], ids[k][j], flip ? mul(w, -1) : w);
    }
  }
  const cap = (ring, ids0, dirv) => { const c = ring.c || mul(ring.pts.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / n), ci = B.v(c, Array.isArray(ring.color) ? ring.color[0] : ring.color, ring.bone[0], ring.bone[1], ring.bone[2]); for (let i = 0; i < n; i++) B.triDir(ids0[i], ids0[(i + 1) % n], ci, dirv); };
  if (capTop) cap(rings[rings.length - 1], ids[rings.length - 1], topDir);
  if (capBottom) cap(rings[0], ids[0], bottomDir);
  return ids;
}

// ------------------------------------------------------------------------------------------------ gedeelde stukken van een kledingstuk
// Opties per niveau
const LV = (level) => (level < -1 ? { nT: 5, nA: 4, nL: 4, step: 0.34, level: 0 } : level < 0 ? { nT: 6, nA: 5, nL: 5, step: 0.25, level: 0 } : { nT: level ? 12 : 8, nA: level ? 8 : 6, nL: level ? 8 : 6, step: level ? 0.085 : 0.15, level });

// De romp als veld: doorsneden op een vaste rij hoogtes (elke 4 cm), per aantal zijden één keer genomen en per ctx bewaard. Elk romp-kledingstuk leest er
// door lineaire menging uit, dus een jas en het hemd eronder verschillen overal precies hun ease (anders prikt de laag eronder door op een bult).
// Schoudergordel en hals van het basismodel (alleen modulaire mensen: ctx.shape; het eigen model heeft zijn eigen torsoshape.js). De romp van het pack is smal bij de
// schouders (de armen hangen direct aan de romp) en eindigt vlak op de hals. Hier krijgen de rijen vanaf de borst een breedte naar de heup (man 1,10 keer de halve heupbreedte op
// schouderhoogte, vrouw 1,02, kind 0,94: samen met de schouderkap van de arm 1,3 / 1,2 / 1,1 keer de heupbreedte), een zachte helling van de schouder naar de hals
// (trapezius) en een ronde hals (man 0,39, vrouw 0,31, kind 0,28 keer de halve heupbreedte als straal). Dit is een correctie van de maat van het lijf, niet van het skelet.
const SH_TABLE = [[-0.17, 0.95], [-0.07, 1.06], [-0.01, 1.1], [0.03, 1.09], [0.06, 1.0], [0.075, 0.85], [0.09, 0.6], [0.105, 0.42], [0.12, 0.39]];   // [hoogte boven schouderbot, breedte per halve heupbreedte (man)]
export const YOKE = { top: 0.12, neck: { man: 0.42, vrouw: 0.35 }, wide: { man: 1.1, vrouw: 1.06 } };   // geen kindermaat meer (besluit eigenaar: alleen student, volwassene en bejaarde)
const shKind = (ctx) => (ctx.shape && ctx.shape.female ? 'vrouw' : 'man');
function tableAt(dy) {
  if (dy <= SH_TABLE[0][0]) return SH_TABLE[0][1];
  for (let k = 0; k < SH_TABLE.length - 1; k++) if (dy <= SH_TABLE[k + 1][0]) { const t = (dy - SH_TABLE[k][0]) / (SH_TABLE[k + 1][0] - SH_TABLE[k][0]); return SH_TABLE[k][1] + (SH_TABLE[k + 1][1] - SH_TABLE[k][1]) * smooth(t); }
  return SH_TABLE[SH_TABLE.length - 1][1];
}
export const hipHalf = (grid, F, n) => {   // de halve heupbreedte uit de rijen rond de heup
  let sum = 0, cnt = 0;
  for (const row of grid) if (row.y >= F.yH - 0.02 && row.y <= F.yH + 0.1) for (let i = 0; i < n; i++) { const w = Math.abs(Math.sin((i / n) * TAU)); if (w > 0.8) { sum += row.r[i]; cnt++; } }
  return cnt ? sum / cnt : 0.15;
};
export function neckRadius(ctx, F, n = 12) { const g = torsoField(ctx, F, n); return ctx.shape ? hipHalf(g, F, n) * YOKE.neck[shKind(ctx)] : 0.065; }
function yokeShape(grid, ctx, F, n) {
  const kind = shKind(ctx), h = hipHalf(grid, F, n), k = YOKE.wide[kind], rN = h * YOKE.neck[kind], nk = F.neck.p;
  for (const row of grid) {
    const dy = row.y - F.shoulderY, fade = smooth((row.y - 1.1) / 0.12);
    if (fade <= 0) continue;
    let side = 0, cnt = 0;
    for (let i = 0; i < n; i++) { const w = Math.abs(Math.sin((i / n) * TAU)); if (w > 0.8) { side += row.r[i]; cnt++; } }
    const cur = cnt ? side / cnt : h, target = Math.max(cur * 0.9, h * tableAt(dy) * k), grow = 1 + (target / cur - 1) * fade;
    if (kind === 'vrouw') { const u = (row.y - F.at(0.55)) / (F.at(0.74) - F.at(0.55)); if (u > 0 && u < 1) { const bump = 0.016 * Math.sin(u * Math.PI); row.r = row.r.map((r, i) => r + bump * Math.max(0, Math.cos((i / n) * TAU) - 0.35) / 0.65); } }   // de borst zit in het lijf, zodat de kleding eroverheen ligt
    const bl = smooth((dy - 0.03) / 0.075);   // naar de hals: alle zijden naar de halsstraal
    row.r = row.r.map((r, i) => { const s2 = Math.sin((i / n) * TAU) ** 2, r1 = r * (1 + (grow - 1) * s2); return r1 + (rN - r1) * bl; });
    if (bl > 0) row.c = [row.c[0] + (nk[0] - row.c[0]) * bl, row.c[1], row.c[2] + (nk[2] - row.c[2]) * bl];
  }
}
// Eén fijn veld (48 zijden) voor elke zijdenaantal: een n-hoek neemt de straal van het fijne veld op zijn hoek en ligt als omgeschreven veelhoek om de gladde vorm (straal / cos(pi/n)).
// Zo liggen de basislaag (12 zijden) en een kledingstuk (8, 12 of 16 zijden) altijd om dezelfde vorm, en niet elk om de bin-maxima van zijn eigen indeling.
export function torsoField(ctx, F, n, thick = 0.045) {
  if (!ctx.shape || n === 48) return torsoFieldRaw(ctx, F, n, thick);
  return memoOf(ctx, 'fr:' + n + ':' + (ctx.shape.child ? 'k' : ctx.shape.female ? 'v' : 'm'), () => {
    // dunne plakken hebben weinig punten per zijde: de dalen tussen punten opvullen (een bovengrens van het lijf, nooit eronder), drie keer 1-2-1
    const fine = torsoFieldRaw(ctx, F, 48, thick).map((row) => { let r = row.r; for (let pass = 0; pass < 3; pass++) r = r.map((x, i) => Math.max(x, 0.5 * x + 0.25 * (r[(i + 47) % 48] + r[(i + 1) % 48]))); return { y: row.y, c: row.c, r }; }), k = 1 / Math.cos(Math.PI / Math.max(4, n));
    return fine.map((row) => ({ y: row.y, c: row.c, r: Array.from({ length: n }, (_, i) => { const f = (i * 48) / n, i0 = Math.floor(f) % 48, i1 = (i0 + 1) % 48, t = f - Math.floor(f); return (row.r[i0] + (row.r[i1] - row.r[i0]) * t) * k; }) }));
  });
}
function torsoFieldRaw(ctx, F, n, thick = 0.045) {
  return memoOf(ctx, 'f:' + n + ':' + thick + (ctx.shape ? (ctx.shape.child ? 'k' : ctx.shape.female ? 'v' : 'm') : ''), () => {
    const grid = [], y0 = 0.4, y1 = F.shoulderY + (ctx.shape ? YOKE.top : 0.07);
    for (let y = y0; y <= y1 + 1e-6; y += 0.04) {
      // rond de heup en eronder de benen mee (een lange jas, een rok, de zoom van een korte jas); erboven alleen wat aan de romp hangt
      const low = y < F.yH + 0.1, pts = low ? bodyPoints(ctx, ['romp', 'benen'], LOWER) : bodyPoints(ctx, ['romp', 'benen'], TORSO);
      const s = sliceOf(pts, [0.05, y, 0], [0, 1, 0], n, thick, 0.12, 0.45);
      grid.push({ y, c: s.c, r: s.r });
    }
    if (ctx.shape) { yokeShape(grid, ctx, F, n); for (const row of grid) row.r = row.r.map((r) => r - BODY_SHIFT); }   // het lichaam van het basismodel, niet het gekleede pack
    return grid;
  });
}
function torsoStations(ctx, F, y0, y1, n, step, lowStep = 0.14) {
  const grid = torsoField(ctx, F, n), out = [], ys = [];
  // boven de heup om de `step`, eronder (een lange jas, een rok) om de `lowStep`: daar verandert het lijf weinig
  for (let y = y0; y < y1 - 1e-6; y += y < F.yH ? lowStep : step) ys.push(ctx.shape && y > y0 + 1e-6 && y >= F.yH ? Math.round((y - grid[0].y) / 0.04) * 0.04 + grid[0].y : y);   // modulair: de ringen op de rijen van het veld (basislaag en kleding evenwijdig)
  ys.push(y1);
  if (ctx.shape) {   // de schoudergordel: elke rij van het veld (de breedte verandert hier snel)
    for (const r of grid) if (r.y >= F.at(0.36) && r.y > y0 + 0.01 && r.y < y1 - 0.01) ys.push(r.y);
    ys.sort((a, b) => a - b);
    for (let k = ys.length - 1; k > 0; k--) if (ys[k] - ys[k - 1] < 0.012) ys.splice(k === ys.length - 1 ? k - 1 : k, 1);
  }
  if (ys.length < 2) ys.unshift(y0 - 0.01);
  for (const y of ys) {
    let i = Math.floor((y - grid[0].y) / 0.04);
    i = clamp(i, 0, grid.length - 2);
    const t = clamp((y - grid[i].y) / 0.04, 0, 1), A = grid[i], Bq = grid[i + 1];
    out.push({ y, c: [A.c[0] + (Bq.c[0] - A.c[0]) * t, y, A.c[2] + (Bq.c[2] - A.c[2]) * t], a: [0, 1, 0], r: A.r.map((x, j) => x + (Bq.r[j] - x) * t), bone: spineBone(F, y) });
  }
  return out;
}
function neckStation(ctx, F, n, y) {
  // de hals zit bij de een in het hoofddeel, bij de ander in de romp: beide delen, alleen vlak rond de as van de hals
  const pts = bodyPoints(ctx, ['romp', 'hoofd'], null);
  const s = sliceOf(pts, [F.neck.p[0], y, F.neck.p[2]], [0, 1, 0], n, 0.025, 0.055, 0.085);
  if (ctx.shape) { const rN = neckRadius(ctx, F, 12); return { y, c: [F.neck.p[0], y, F.neck.p[2]], a: [0, 1, 0], r: s.r.map((x) => clamp(x, rN, rN * 1.15)), bone: spineBone(F, F.yN) }; }   // de eigen ronde hals van het basismodel
  return { y, c: s.c, a: [0, 1, 0], r: s.r.map((x) => clamp(x, 0.045, 0.1)), bone: spineBone(F, F.yN) };
}

// De doorsneden van het pack zijn de maat van het gekleede pack-lijf; het lichaam van het basismodel is er BODY_SHIFT (de dikte van de pack-kleding) binnen. Kleding ligt dikte + pasvorm
// (kledingdikte.js) buiten het lichaam: voor de modulaire mens (ctx.shape) is de doorsnede dus al verschoven, voor het eigen model (geen ctx.shape) blijft de oude maat.
export const BODY_SHIFT = 0.012;
export const MIN_EASE = 0.006;

// ------------------------------------------------------------------------------------------------ de schil van de romp (voor reliëf: zakken, revers, banden)
// Een punt op de schil op hoogte y, hoek t (0 = voor, pi/2 = links van het figuur) en `lift` boven de schil.
function interpStations(sts, y) {
  if (y <= sts[0].y) return { c: sts[0].c, r: sts[0].r, bone: sts[0].bone };
  const last = sts[sts.length - 1];
  if (y >= last.y) return { c: last.c, r: last.r, bone: last.bone };
  for (let k = 0; k < sts.length - 1; k++) if (y <= sts[k + 1].y) {
    const t = (y - sts[k].y) / (sts[k + 1].y - sts[k].y || 1);
    return { c: lerp(sts[k].c, sts[k + 1].c, t), r: sts[k].r.map((x, i) => x + (sts[k + 1].r[i] - x) * t), bone: t < 0.5 ? sts[k].bone : sts[k + 1].bone };
  }
  return { c: last.c, r: last.r, bone: last.bone };
}
function shellAt(sts, ease, y, t, lift = 0) {
  const s = interpStations(sts, y), n = s.r.length, f = ((t / TAU) * n + n * 8) % n, i0 = Math.floor(f), fr = f - i0;
  const r = s.r[i0 % n] * (1 - fr) + s.r[(i0 + 1) % n] * fr + (typeof ease === 'function' ? ease(y, t) : ease) + lift;
  return [s.c[0] + Math.cos(t) * r, y, s.c[2] - Math.sin(t) * r];   // basis [0,1,0]: u = +x, v = -z
}
// een reliëfvlak op de schil: rows x cols vierhoeken tussen y0..y1 en t0..t1, `lift` boven de schil; met kanten als edge
function emboss(B, ctx, sts, ease, F, { y0, y1, t0, t1, rows = 2, cols = 1, lift = 0.006, color, edge = false, edgeColor }) {
  const pts = [], ids = [];
  for (let j = 0; j <= rows; j++) {
    const y = y1 + ((y0 - y1) * j) / rows, row = [];
    for (let i = 0; i <= cols; i++) { const t = t0 + ((t1 - t0) * i) / cols; const b = spineBone(F, y); row.push(B.v(shellAt(sts, ease, y, t, lift), color, b[0], b[1], b[2])); }
    ids.push(row);
  }
  const mid = shellAt(sts, ease, (y0 + y1) / 2, (t0 + t1) / 2, 0), cen = interpStations(sts, (y0 + y1) / 2).c;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) B.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i], sub(mid, cen));
  if (edge) {
    const ec = edgeColor ?? shadeHex(color, 0.7), out = (y, t) => { const b = spineBone(F, y); return B.v(shellAt(sts, ease, y, t, lift * 0.1), ec, b[0], b[1], b[2]); };
    const sides = [[[y1, t0], [y1, t1]], [[y0, t1], [y0, t0]], [[y1, t1], [y0, t1]], [[y0, t0], [y1, t0]]];
    for (const [a, b] of sides) {
      const ba = spineBone(F, a[0]), bb = spineBone(F, b[0]);
      const ia = B.v(shellAt(sts, ease, a[0], a[1], lift), ec, ba[0], ba[1], ba[2]), ib = B.v(shellAt(sts, ease, b[0], b[1], lift), ec, bb[0], bb[1], bb[2]);
      const oa = out(a[0], a[1]), ob = out(b[0], b[1]);
      B.quad(ia, ib, ob, oa, sub(mul(add(B.P(ia), B.P(ib)), 0.5), cen));
    }
  }
}
// een ring als band op de schil (reflectie, boord, zoom): twee ringen op y0 en y1 net boven de schil
function bandOn(B, sts, ease, F, y0, y1, color, lift = 0.004, n = null) {
  const s0 = interpStations(sts, y0), nn = n || s0.r.length, mk = (y) => Array.from({ length: nn }, (_, i) => shellAt(sts, ease, y, (i / nn) * TAU, lift));
  const mkRing = (y) => { const b = spineBone(F, y), pts = mk(y); return { pts, c: interpStations(sts, y).c, color, bone: b }; };
  tube(B, [mkRing(y0), mkRing(y1)]);
}

// ------------------------------------------------------------------------------------------------ mouwen
// de schouderkap (deltaspier) van de basislaag: stations en uitstulping, gedeeld met de mouwen
const SHOULDER_BLEND = 0.1;
const CAP_F = [0, 0.1];
const capBump = (f) => 0.01 * Math.sin(Math.PI * clamp(f / 0.34, 0, 1));
const ZIP_METAL = 0xc9c7c0;
// De ritsband: op een donkere jas bijna zwart zou hij niet te zien zijn (bekeken in beeld, 21-12: de band was een smalle donkere streep van 2 cm), dus daar een lichter grijs en breder (t is een hoek in radialen); op een lichte stof blijft hij donker.
const zipTape = (c) => ((((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) < 70 ? 0x6a6f78 : DARK);
const HEM_THIN = 0.012, HEM_EASE = 0.0025, HEM_SHADE = 0.88;   // de zoom van een shirt, een mouw of een broekspijp zonder boord: 1,2 cm, 2,5 mm buiten de stof, iets donkerder
// de rand van een mouwloos stuk om de armopening: een smalle ring om de bovenarm onder de schouder (een omgeslagen rand), in de kleur van de zoom
function armholes(B, ctx, F, o, p, col, ease) {
  for (const A of F.arms) {
    const sts = limbStations(ctx, F, A.path, [0.02, 0.065], o.nA, ['UpperArm' + A.sd, 'LowerArm' + A.sd], ['romp'], 0.028);
    tube(B, sts.map((s) => ({ pts: ringPts(s, ease + (ctx.shape ? capBump(s.f) : 0) + 0.003), c: s.c, color: p.hemColor ?? shadeHex(col, HEM_SHADE), bone: limbBone(ctx, 'UpperArm' + A.sd, 'LowerArm' + A.sd, s.f, s.joint) })));
  }
}
const SLEEVE_END = { geen: 0, kort: 0.34, elleboog: 0.5, driekwart: 0.74, lang: 0.985 };
function sleeves(B, ctx, F, o, p, col, ease, cuffColor, stripes = null) {
  const end = typeof p.sleeve === 'number' ? p.sleeve : SLEEVE_END[p.sleeve ?? 'lang'];
  if (!end) { if (o.level && p.sleeve === 'geen' && p.armhole !== false) armholes(B, ctx, F, o, p, col, ease); return; }
  const cnt = Math.max(2, Math.round(end * (o.level ? 7 : 3.5)) + 1);
  // p.sleeveStripe = { c: kleur, w: [sectoren t.o.v. de buitenkant] }: een streep in de lengte van schouder tot manchet (trackjacket): 16 zijden, elke zijde (vierhoek) een eigen scherpe kleur
  const ss = p.sleeveStripe && o.level && stripes == null ? p.sleeveStripe : null, nA = ss ? 16 : o.nA;
  for (const A of F.arms) {
    let fs = Array.from({ length: cnt }, (_, k) => (end * k) / (cnt - 1));
    if (ctx.shape) fs = [...new Set([...fs, ...CAP_F.filter((f) => f < end - 0.02)])].sort((a, b) => a - b);   // de ringen van de schouderkap van de basislaag: de mouw ligt er overal een ease buiten (anders prikt de huid door de mouw)
    const slim = !p.sleeveWide, sts = limbStations(ctx, F, A.path, fs, nA, ['UpperArm' + A.sd, 'LowerArm' + A.sd], ['romp'], 0.028, { straight: slim }), outer = Math.round((A.sd === 'L' ? 0.75 : 0.25) * nA), flatS = ss ? Array.from({ length: nA }, (_, i) => (ss.w.some((d) => (outer + d + nA) % nA === i) ? ss.c : col)) : null;
    const total = len(sub(A.path[1], A.path[0])) + len(sub(A.path[2], A.path[1]));
    const wide = (f) => ease * (p.sleeveWide ? 1 + p.sleeveWide * smooth(f / end) : 1);
    const rings = sts.map((s, k) => ({ pts: ringPts(s, wide(s.f) + (ctx.shape ? capBump(s.f) * (straightBake() ? 0.6 : 1) : 0)), c: s.c, color: col, hidden: k === 0, flat: stripes != null ? Array.from({ length: o.nA }, (_, i) => (i % 2 ? stripes : col)) : flatS, bone: limbBone(ctx, 'UpperArm' + A.sd, 'LowerArm' + A.sd, s.f, s.joint) }));
    if (ctx.shape) tube(B, rings.slice().reverse(), null, { capTop: true }); else tube(B, rings);   // modulair: de mouw sluit bovenaan met een deksel (de schouderkap), anders zie je door de opening de huid van de basislaag
    // boord of manchet: een smalle ring met meer volume aan het einde; zonder manchet een zoom van 1,2 cm (een omgeslagen rand met stikselrand)
    if (o.level && (p.cuff || p.sleeveHem !== false)) {
      const h = p.cuff ? Math.min(0.045, end * total * 0.4) : Math.min(HEM_THIN, end * total * 0.4), f0 = Math.max(0, end - h / total), fs2 = [f0, end];
      const c2 = limbStations(ctx, F, A.path, fs2, o.nA, ['UpperArm' + A.sd, 'LowerArm' + A.sd], ['romp'], 0.028, { straight: slim });
      tube(B, c2.map((s) => ({ pts: ringPts(s, wide(s.f) + (p.cuff ? p.cuffEase ?? 0.006 : HEM_EASE)), c: s.c, color: p.cuff ? cuffColor : p.hemColor ?? shadeHex(col, HEM_SHADE), bone: limbBone(ctx, 'UpperArm' + A.sd, 'LowerArm' + A.sd, s.f, s.joint) })));
    }
    for (const [f0, f1, c] of p.sleeveBands || []) {
      if (f1 > end + 0.01 || (!o.level && f1 - f0 < 0.04)) continue;
      const bs = limbStations(ctx, F, A.path, [f0, f1], o.nA, ['UpperArm' + A.sd, 'LowerArm' + A.sd], ['romp'], 0.028, { straight: slim });
      tube(B, bs.map((s) => ({ pts: ringPts(s, wide(s.f) + 0.004), c: s.c, color: c, bone: limbBone(ctx, 'UpperArm' + A.sd, 'LowerArm' + A.sd, s.f, s.joint) })));
    }
  }
}

// ------------------------------------------------------------------------------------------------ kragen en capuchons
function collar(B, ctx, F, o, kind, col, col2, ease, N, noPoints = false) {
  const n = N.r.length, nb = N.bone, y = N.y;
  // elke ring neemt zijn eigen doorsnede van de hals (de hals staat een tikje voorover): middelpunt en straal op die hoogte
  const mk = (dy, extra, color) => { const st = neckStation(ctx, F, n, y + dy); return { pts: ringPts(st, ease + extra), c: st.c, color, bone: nb }; };
  if (kind === 'kraag' || kind === 'opstaand' || kind === 'rond') {
    const h = kind === 'opstaand' ? 0.06 : kind === 'rond' ? 0.02 : 0.045, fl = (kind === 'opstaand' ? 0.008 : kind === 'rond' ? 0.004 : 0.028) * (straightBake() ? 0.5 : 1);
    tube(B, [mk(-0.012, 0.004, col2), mk(h * 0.5, fl * 0.7, col2), mk(h, fl, col2)]);
    if (o.level && kind === 'kraag') tube(B, [mk(h, fl, shadeHex(col2, 0.85)), mk(h - 0.008, fl - 0.004, shadeHex(col2, 0.7))], (m, a) => sub(a, m));   // de onderkant van de omslag
    // kraagpunten (alleen dichtbij): aan weerszijden van de voorkant een puntje dat over de borst valt (twee vierhoeken, in de kleur van de onderkant van de omslag)
    if (o.level && kind === 'kraag' && !noPoints) {
      const st = neckStation(ctx, F, n, y + h), top = ringPts(st, ease + fl), pc = shadeHex(col2, 1.05);
      for (const sg of [1, -1]) {
        const i1 = sg > 0 ? 1 : n - 1, i2 = sg > 0 ? 2 : n - 2, a0 = top[0], a1 = top[i1], a2 = top[i2], out = (q) => norm(sub(q, st.c));
        const lo = (q, d, k) => add(add(q, [0, -d, 0]), mul(out(q), k));   // omlaag en een tikje naar buiten (over de borst)
        const v = (q, c) => B.v(q, c, nb[0], nb[1], nb[2]);
        B.quad(v(a0, pc), v(a2, pc), v(lo(a2, 0.02, 0.022), shadeHex(col2, 0.95)), v(lo(a1, 0.075, 0.026), shadeHex(col2, 0.95)), out(a1));   // een puntje: van de voorkant naar opzij, de punt hangt naar beneden
      }
    }
  } else if (kind === 'rol') {
    tube(B, [mk(-0.015, 0.006, col), mk(0.03, 0.026, col), mk(0.075, 0.03, col), mk(0.1, 0.014, shadeHex(col, 0.85))]);
  } else if (kind === 'v') {
    tube(B, [mk(-0.012, 0.004, col2), mk(0.012, 0.006, col2)]);
  }
}
function hood(B, ctx, F, o, col, col2, N, up) {
  const n = o.level ? 9 : 5, bone = N.bone;
  // de onderste ringen liggen op de schil van de bovenrug (de capuchon hangt op de schouders), de bovenste om de achterkant van de nek
  const sts = torsoStations(ctx, F, N.y - 0.2, N.y + 0.02, o.nT, 0.05), shellEase = 0.02;
  const rows = o.level ? [{ dy: -0.12, k: 'shell', lift: 0.03 }, { dy: -0.05, k: 'shell', lift: 0.045 }, { dy: 0.03, k: 'ell', rx: 0.115, rz: 0.145, cx: 0.05 }, { dy: 0.085, k: 'ell', rx: 0.095, rz: 0.125, cx: 0.04 }] : [{ dy: -0.1, k: 'shell', lift: 0.035 }, { dy: 0.02, k: 'ell', rx: 0.115, rz: 0.145, cx: 0.05 }, { dy: 0.085, k: 'ell', rx: 0.095, rz: 0.125, cx: 0.04 }];
  const ids = rows.map((r, j) => Array.from({ length: n }, (_, i) => {
    const t = Math.PI * (0.62 + (0.76 * i) / (n - 1)), y = N.y + r.dy;   // de achterste helft: van links naar rechts om de nek
    const p = r.k === 'shell' ? shellAt(sts, shellEase, y, t, r.lift) : [N.c[0] - r.cx + Math.cos(t) * r.rx, y + (up ? 0.04 : 0), N.c[2] - Math.sin(t) * r.rz];
    return B.v(p, j === rows.length - 1 ? col2 : col, bone[0], bone[1], bone[2]);
  }));
  const cen = [N.c[0] - 0.05, N.y, N.c[2]], rn = rows.length;
  for (let j = 0; j < rn - 1; j++) for (let i = 0; i < n - 1; i++) B.quad(ids[j][i], ids[j + 1][i], ids[j + 1][i + 1], ids[j][i + 1], sub(mul(add(B.P(ids[j][i]), B.P(ids[j + 1][i + 1])), 0.5), cen));
  // de rand van de capuchon aan de voorkant: een smalle band langs de bovenrand
  if (o.level) for (let i = 0; i < n - 1; i++) {
    const a = B.P(ids[rn - 1][i]), b = B.P(ids[rn - 1][i + 1]);
    const a2 = B.v(add(a, [0.012, 0.004, 0]), shadeHex(col2, 0.75), bone[0], bone[1], bone[2]), b2 = B.v(add(b, [0.012, 0.004, 0]), shadeHex(col2, 0.75), bone[0], bone[1], bone[2]);
    B.quad(ids[rn - 1][i], ids[rn - 1][i + 1], b2, a2, [1, 0.5, 0]);
  }
}
function lapels(B, sts, ease, F, N, col, lift = 0.01) {
  for (const sg of [1, -1]) {
    const yTop = N.y - 0.03, yBot = N.y - 0.2, tIn = 0.12, tOut = 0.5;
    const pt = (y, t, l) => { const b = spineBone(F, y); return B.v(shellAt(sts, ease, y, sg * t, l), col, b[0], b[1], b[2]); };   // dezelfde botten als de schil eronder
    const a = pt(yTop, tIn * 0.6, lift), b = pt(yTop + 0.015, tOut * 0.75, lift), c = pt(yBot + 0.03, tOut, lift), d = pt(yBot, tIn * 0.4, lift);
    B.quad(a, b, c, d, [1, 0, 0]);
  }
}

// ------------------------------------------------------------------------------------------------ het romp-kledingstuk (jas, trui, hemd, shirt, vest, schort, jurk)
function torsoGarment(ctx, p, level) {
  if (p.bikini) return bikiniGarment(ctx, p, level);
  const B = mesh(), F = frameOf(ctx), o = LV(level);
  const col = p.color ?? 0x556070, col2 = p.color2 ?? shadeHex(col, 0.82), ease0 = Math.max(MIN_EASE, p.ease ?? 0.016) + (ctx.shape ? 0.002 : BODY_SHIFT);   // modulair: 2 mm extra tegen de koorde-afwijking tussen de ringen (de basislaag leest alle rijen van het veld, de kleding om de 8 cm)
  const hemY = F.at(p.hem ?? 0.17), topY = F.shoulderY + (ctx.shape ? 0.08 : 0.05), n = p.stripes != null ? (o.level ? 16 : 8) : o.nT;   // gestreept: meer zijden, elke zijde een streep
  const sts = torsoStations(ctx, F, hemY, topY, n, o.step);
  const N = neckStation(ctx, F, n, ctx.shape ? F.shoulderY + YOKE.top - 0.005 : F.yN - 0.02);   // met de schoudergordel van het basismodel ligt de hals boven aan het veld
  const flare = p.flare ?? 0, pad = straightBake() ? 0 : p.pad ?? 0;   // padded shoulders read as armour in the port
  // p.lowEase: de ruimte die de broek eronder inneemt (wijde pijpen): een lange jas ligt daar ruim omheen, van de heup tot het kruis
  const lowExtra = Math.max(0, (p.lowEase ?? 0) - ease0), easeAt = (y, t) => ease0 + (y < F.yH ? flare * (F.yH - y) + lowExtra * smooth((F.yH - y) / (F.yH - F.crotch)) : 0) + pad * smooth((y - (F.shoulderY - 0.09)) / 0.07) * Math.pow(Math.sin(t), 2);
  const easeRing = (st) => Array.from({ length: n }, (_, i) => easeAt(st.y, (i / n) * TAU));
  const stripeCols = p.stripes != null ? Array.from({ length: n }, (_, i) => (i % 2 ? p.stripes : col)) : null;   // verticale strepen over romp en mouwen
  const rings = sts.map((s) => ({ pts: ringPts(s, easeRing(s)), c: s.c, color: col, flat: stripeCols, bone: s.bone }));
  // het bovenste stuk: van de schouders naar de hals (de pas); de halsring hoort bij de kraag of is de halsboord
  const neckRing = { pts: ringPts(N, ease0 * 0.8), c: N.c, color: p.collar === 'geen' || !p.collar ? col2 : col, bone: N.bone, hidden: !!(p.collar && p.collar !== 'geen') || !!p.hood };
  rings.push(neckRing);
  tube(B, rings);
  // zoom: een smalle rand onderaan met meer volume (boord, omslag, zoom)
  // zonder boord (hemBand false) krijgt een gewoon shirt of hemd toch een zoom van 1,2 cm; p.thinHem false schakelt dat uit
  const thin = p.hemBand === false && p.thinHem !== false;
  if ((p.hemBand !== false || thin) && o.level) {
    const hb = thin ? HEM_THIN : p.hemBand === true || p.hemBand == null ? 0.03 : p.hemBand, yy = [hemY, hemY + hb];
    const hs = yy.map((y) => ({ ...interpStations(sts, y), y }));
    tube(B, hs.map((s, k) => ({ pts: ringPts({ ...s, a: [0, 1, 0] }, easeRing({ y: s.y }).map((e) => e + (p.hemEase ?? (thin ? HEM_EASE : 0.007)))), c: s.c, color: p.hemColor ?? (thin ? shadeHex(col, HEM_SHADE) : col2), bone: s.bone })));
  }
  // mouwen
  sleeves(B, ctx, F, o, p, col, ease0 * 1.05, p.cuffColor ?? col2, p.stripes);
  // kraag, capuchon, revers
  if (p.collar && p.collar !== 'geen') collar(B, ctx, F, o, p.collar, col, p.collarColor ?? col2, ease0 * 0.8, N, p.collarPoints === false);
  if (p.hood) hood(B, ctx, F, o, col, col2, N, false);
  if (p.lapel && o.level) lapels(B, sts, easeAt, F, N, p.lapelColor ?? shadeHex(col, 0.78), 0.012);
  // reliëf: banden, zakken, buidel, rits, knopen
  for (const [k0, k1, c] of p.bands || []) if (o.level || k1 - k0 > 0.05) bandOn(B, sts, easeAt, F, F.at(k0), F.at(k1), c, 0.004);
  if (o.level) {
    for (const z of p.pockets || []) {
      const [y0, y1, t0, t1] = z.box, lift = z.lift ?? 0.008;
      emboss(B, ctx, sts, easeAt, F, { y0: F.at(y0), y1: F.at(y1), t0, t1, rows: z.rows ?? 2, cols: z.cols ?? 1, lift, color: z.color ?? col2, edge: true });
    }
    if (p.zip) {
      emboss(B, ctx, sts, easeAt, F, { y0: hemY + 0.01, y1: N.y - 0.02, t0: -0.09, t1: 0.09, rows: 3, cols: 1, lift: 0.006, color: p.zipColor ?? (straightBake() ? shadeHex(col, 0.62) : zipTape(col)) });
      // trekker bovenaan en een eindstop onderaan (een lichte metaalkleur), alleen dichtbij
      if (p.zipPull !== false) for (const [ya, yb, tw, c] of [[N.y - 0.1, N.y - 0.03, 0.06, ZIP_METAL], [hemY + 0.01, hemY + 0.04, 0.08, ZIP_METAL]]) emboss(B, ctx, sts, easeAt, F, { y0: ya, y1: yb, t0: -tw, t1: tw, rows: 1, cols: 1, lift: 0.01, color: c });
    }
    // knoopsluiting (een smalle strook onder de kraag tot de laatste knoop) bij overhemd, polo en blouse
    if (p.buttons && p.collar === 'kraag' && p.placket !== false) emboss(B, ctx, sts, easeAt, F, { y0: F.at(0.2) - 0.01, y1: N.y - 0.03, t0: -0.05, t1: 0.05, rows: 2, cols: 1, lift: 0.003, color: shadeHex(col, 0.93) });
    if (p.buttons) for (let k = 0; k < p.buttons; k++) {
      const y = F.at(0.2) + ((N.y - 0.07 - F.at(0.2)) * k) / Math.max(1, p.buttons - 1);
      emboss(B, ctx, sts, easeAt, F, { y0: y - 0.008, y1: y + 0.008, t0: -0.04, t1: 0.04, rows: 1, cols: 1, lift: 0.006, color: p.buttonColor ?? shadeHex(col, 1.25) });
    }
    if (p.cord) for (const sg of [1, -1]) emboss(B, ctx, sts, easeAt, F, { y0: F.at(0.62), y1: N.y - 0.03, t0: sg * 0.1, t1: sg * 0.16, rows: 3, cols: 1, lift: 0.005, color: p.cordColor ?? WHITE });
  }
  return B;
}

// ------------------------------------------------------------------------------------------------ bikinitop, sporttop
// p.bikini: 'triangel' (driehoekjes met bandjes in de nek en op de rug), 'bandeau' (een band zonder bandjes), 'sport' (steviger, met brede bandjes over de schouders en een rug-band).
// Geen buis om de romp maar echte delen: een band onder de borst, kopjes als reliëf op de schil en bandjes als linten. Het basislaag-lijf toont daaronder huid (volumedefs.js hideSpec: bareTop).
function bikiniGarment(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), col = p.color ?? 0x222226, col2 = p.color2 ?? shadeHex(col, 0.8), kind = p.bikini, n = o.nT + 4;
  const sts = torsoStations(ctx, F, F.at(0.3), F.shoulderY + 0.05, n, o.level ? 0.04 : 0.1), ease = MIN_EASE + 0.004 + (ctx.shape ? 0.002 : BODY_SHIFT), sf = spineFn(F);
  const yLo = F.at(kind === 'sport' ? 0.47 : 0.5), yBust0 = F.at(0.55), yBust1 = F.at(p.top ?? (kind === 'bandeau' ? 0.78 : kind === 'sport' ? 0.76 : 0.74));
  const N = neckStation(ctx, F, 10, F.yN + 0.005), Rn = N.r.reduce((a, b) => Math.max(a, b), 0) + 0.03, neckAt = (a) => [N.c[0] + Math.cos(a) * Rn, F.yN - 0.005, N.c[2] - Math.sin(a) * Rn];
  const seg = (y0, y1, c) => { const m = o.level ? 3 : 2; for (let k = 0; k < m; k++) bandOn(B, sts, ease, F, y0 + ((y1 - y0) * k) / m, y0 + ((y1 - y0) * (k + 1)) / m, c, 0.003, n); };
  if (kind === 'bandeau') seg(yLo, yBust1, col);
  else {
    seg(yLo, yBust0, col2);   // de band onder de borst, ook over de rug
    for (const sg of [-1, 1]) {
      const rowsT = kind === 'triangel' ? [[0.12, 0.85], [0.2, 0.7], [0.3, 0.52]] : [[0.05, 0.9], [0.05, 0.9], [0.1, 0.8]];
      rowsT.forEach(([a, b], k) => { const y0 = yBust0 + ((yBust1 - yBust0) * k) / 3, y1 = yBust0 + ((yBust1 - yBust0) * (k + 1)) / 3; emboss(B, ctx, sts, ease, F, { y0, y1, t0: sg * a, t1: sg * b, rows: 1, cols: 2, lift: 0.006, color: col, edge: !!o.level, edgeColor: col2 }); });
    }
    const top = kind === 'triangel' ? F.at(0.72) : F.at(0.74);
    for (const sg of [-1, 1]) {
      // nekbandje (triangel): van de top van het kopje om de hals; schouderbandje (sport): over de schouder naar de rug
      if (kind === 'triangel') ribbon(B, [shellAt(sts, ease, top, sg * 0.4, 0.01), ...[0.45, 1.1, 1.9, 2.7].map((a) => neckAt(sg * a))], 0.012, col2, sf, [0, 1, 0]);
      else { const A = F.arms.find((q) => (q.sd === 'L') === (sg > 0)); ribbon(B, [shellAt(sts, ease, top, sg * 0.45, 0.01), [A.start[0] + 0.045, A.start[1] + 0.075, A.start[2] * 0.62], shellAt(sts, ease, F.shoulderY + 0.02, Math.PI + sg * 0.55, 0.01), shellAt(sts, ease, F.at(0.6), Math.PI + sg * 0.25, 0.006)], 0.028, col2, sf, [0, 1, 0]); }
    }
    if (kind === 'triangel' && o.level) emboss(B, ctx, sts, ease, F, { y0: yLo, y1: yBust0 + 0.012, t0: Math.PI - 0.12, t1: Math.PI + 0.12, rows: 1, cols: 1, lift: 0.009, color: col, edge: true });   // het strikje op de rug
  }
  return B;
}

// ------------------------------------------------------------------------------------------------ broeken, rokken
// de riem en tailleband liggen minder dan een millimeter boven de romp van de broek: een strak shirt (ease 0,8 cm) ligt er zo altijd overheen (bij 6 mm stak de zwarte riem door elk shirt)
const BELT_LIFT = 0.0008;
const LEG_END = { kort: 0.33, bermuda: 0.5, knie: 0.56, driekwart: 0.78, lang: 1 };
const LEG_EASE = { skinny: 0.012, recht: 0.02, wijd: 0.045 };
function bottomGarment(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), col = p.color ?? 0x2f3b52, col2 = p.color2 ?? shadeHex(col, 0.78);
  const e0 = Math.max(MIN_EASE, p.ease ?? (straightBake() && p.wide === 'wijd' ? 0.027 : LEG_EASE[p.wide ?? 'recht']) ?? 0.02) + (ctx.shape ? 0 : BODY_SHIFT), waistY = F.at(p.waist ?? 0.2), n = o.nT;
  // de romp van de heup: van de tailleband tot de kruis (een koker om beide benen)
  const bcut = p.brief && p.cut ? p.cut : 0;   // slip, bikinibroekje: geen pijpen, de onderrand zakt voor en achter naar het kruis en ligt aan de zijkant hoog (p.cut meter): de beenopening loopt schuin omhoog
  const sts = torsoStations(ctx, F, F.crotch + 0.01 + bcut, waistY, n, bcut ? 0.025 : o.level ? 0.06 : 0.14, bcut ? 0.025 : undefined);
  const trunkEase = MIN_EASE + 0.001 + (straightBake() ? 0.004 : 0);   // the bake: 4 mm more, or specks of skin show at the hips   // vast: een hemd of jas (ease >= 2 cm) ligt altijd om de tailleband heen
  const lin = (st, hidden = false) => ({ pts: ringPts(st, trunkEase), c: st.c, color: col, hidden, bone: st.bone });
  const rings = sts.map((st, k) => lin(st, k === 0 && !bcut));
  if (bcut) rings.unshift({ ...rings[0], pts: rings[0].pts.map((q, i) => [q[0], q[1] - bcut * Math.pow(Math.cos((i / n) * TAU), 2), q[2]]), c: [rings[0].c[0], rings[0].c[1] - bcut * 0.5, rings[0].c[2]] });
  if (bcut) wrapLegs(ctx, F, o, rings, trunkEase);
  tube(B, rings);
  // het kruis (de onderkant van de romp): een schuin vlak tussen de benen
  const cb = rings[0], nR = n, mid = B.v(cb.c, col, cb.bone[0], cb.bone[1], cb.bone[2]);
  { const ids = cb.pts.map((q) => B.v(q, col, cb.bone[0], cb.bone[1], cb.bone[2])); for (let i = 0; i < nR; i++) B.triDir(ids[i], ids[(i + 1) % nR], mid, [0, -1, 0]); }
  // tailleband en riem
  const topS = interpStations(sts, waistY);
  if (o.level || p.belt) {
    const h = p.belt ? 0.035 : 0.025, y0 = waistY - h, ts = [y0, waistY].map((y) => ({ ...interpStations(sts, y), y, a: [0, 1, 0] }));
    tube(B, ts.map((s) => ({ pts: ringPts(s, trunkEase + BELT_LIFT), c: s.c, color: p.belt ? LEATHER : col2, bone: s.bone })));
    if (p.belt && o.level) emboss(B, ctx, sts, trunkEase + BELT_LIFT, F, { y0: y0 + 0.004, y1: waistY - 0.004, t0: -0.07, t1: 0.07, rows: 1, cols: 1, lift: BELT_LIFT, color: GOLD, edge: true });
  }
  // the bake has no trouser pockets: they came through the coats and stood out under their hems as flaps
  if (o.level && !straightBake()) for (const z of p.pockets || []) emboss(B, ctx, sts, trunkEase, F, { y0: z.y0 ?? waistY - 0.13, y1: z.y1 ?? waistY - 0.04, t0: z.t0, t1: z.t1, rows: 2, cols: 1, lift: z.lift ?? 0.007, color: z.color ?? col2, edge: true });
  if (p.rokPanel) { /* een rok heeft geen benen: zie skirtGarment */ }
  // de benen
  const end = typeof p.len === 'number' ? p.len : LEG_END[p.len ?? 'lang'], cnt = Math.max(3, Math.round(end * (o.level ? 6 : 4)) + 1);
  for (const L of bcut ? [] : F.legs) {
    const f0 = Math.min(0.06, Math.max(0.02, end - 0.05)), fs = Array.from({ length: cnt }, (_, k) => f0 + ((end - f0) * k) / (cnt - 1));
    const slim = !p.flare, stl = limbStations(ctx, F, L.path, fs, o.nL, ['UpperLeg' + L.sd, 'LowerLeg' + L.sd], ['benen'], 0.03, { fallback: 0.07, straight: slim });
    // een strakke pijp wordt onder de kuit nooit weer wijder (de meting bij de enkel pakt de voet mee: een bel aan de zoom)
    if (p.wide === 'skinny') for (let k = 1; k < stl.length; k++) if (stl[k].f > 0.5) stl[k].r = stl[k].r.map((r, i) => Math.min(r, stl[k - 1].r[i] + 0.002));
    const flare = (f) => (p.flare ?? (p.wide === 'wijd' && !straightBake() ? 0.02 : 0)) * Math.pow(f / end, 2) - (e0 - trunkEase) * (1 - smooth((f - 0.06) / 0.25));   // de pijp begint bij de romp en wordt in de dij wijder
    // een rij kleuren per ring voor een zijstreep (trainingsbroek, brandweerbroek): de buitenkant van het been
    const outerIdx = (L.sd === 'L' ? 0.75 : 0.25) * o.nL;
    const colors = (f) => Array.from({ length: o.nL }, (_, i) => (p.stripe != null && Math.min(Math.abs(i - outerIdx), o.nL - Math.abs(i - outerIdx)) < 0.6 ? p.stripe : col));
    const lr = stl.map((s, k) => ({ pts: ringPts(s, e0 + flare(s.f)), c: s.c, color: colors(s.f), hidden: k === 0, bone: limbBone(ctx, 'UpperLeg' + L.sd, 'LowerLeg' + L.sd, s.f, s.joint) }));
    // een slip of bikinibroekje: de beenopening loopt schuin omhoog (buitenkant hoger dan de binnenkant, bij p.cut meter), de rand is een dun boordje
    if (p.cut) {
      const last = lr[lr.length - 1], sgn = L.sd === 'L' ? -1 : 1;
      last.pts = last.pts.map((q) => { const out = (q[2] - last.c[2]) * sgn, front = q[0] - last.c[0], k = smooth(clamp((out / 0.06 + 0.35) / 1.2, 0, 1)) * (1 + 0.3 * clamp(front / 0.06, -1, 1)); return [q[0], q[1] + p.cut * k, q[2]]; });
    }
    tube(B, lr);
    // omslag of boord aan de pijp
    const thinL = !p.cuff && !p.hemBand && !p.brief && !p.cut && p.thinHem !== false;   // een gewone pijp zonder omslag: een zoom van 1,2 cm
    if (o.level && (p.cuff || p.hemBand || thinL)) {
      const tot = len(sub(L.path[1], L.path[0])) + len(sub(L.path[2], L.path[1])), h = p.cuff ? 0.04 : thinL ? HEM_THIN : 0.025, f0 = Math.max(0.1, end - h / tot);
      const cs = limbStations(ctx, F, L.path, [f0, end], o.nL, ['UpperLeg' + L.sd, 'LowerLeg' + L.sd], ['benen'], 0.03, { fallback: 0.07, straight: slim });
      tube(B, cs.map((s) => ({ pts: ringPts(s, e0 + flare(s.f) + (p.cuff ? 0.01 : thinL ? HEM_EASE : 0.006)), c: s.c, color: thinL ? shadeHex(col, HEM_SHADE) : col2, bone: limbBone(ctx, 'UpperLeg' + L.sd, 'LowerLeg' + L.sd, s.f, s.joint) })));
    }
    // een zak op de dij (werkbroek, brandweerbroek): reliëf op de voorkant van het bovenbeen
    if (o.level && p.thighPocket) {
      const st = limbStations(ctx, F, L.path, [0.3, 0.4], o.nL, ['UpperLeg' + L.sd, 'LowerLeg' + L.sd], ['benen'], 0.03, { fallback: 0.07 });
      const [a, b] = st.map((s) => ringPts(s, e0 + 0.004)), i0 = 0, i1 = 1, w = o.nL;
      const pick = (r, i) => B.v(r[(i + w) % w], col2, ctx.bone('UpperLeg' + L.sd).i);
      const q = [pick(a, -1), pick(a, 1), pick(b, 1), pick(b, -1)].map((id) => { const P = B.P(id); return B.v(add(P, [0.008, 0, 0]), col2, ctx.bone('UpperLeg' + L.sd).i); });
      B.quad(q[0], q[1], q[2], q[3], [1, 0, 0]);
    }
  }
  return B;
}
function skirtGarment(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), col = p.color ?? 0x7a2e2e, n = o.nT + (o.level ? 2 : 0);
  const waistY = F.at(p.waist ?? 0.2), hipY = F.at(0.0), hemY = p.hemY != null ? p.hemY : p.len === 'lang' ? F.kneeY - 0.18 : p.len === 'kort' ? F.at(-0.42) : F.kneeY + 0.06;
  const pts = bodyPoints(ctx, ['romp', 'benen'], LOWER);
  const from = Math.min(waistY, hipY - 0.04);   // a skirt that starts under a coat (the bake) starts below the hip
  const ys = [...new Set([waistY, F.at(0.08), from])].filter((y) => y > hemY + 0.05 && y <= waistY);
  const sw = ys.map((y) => sliceOf(pts, [0.05, y, 0], [0, 1, 0], n, 0.045, 0.14, y < F.yH + 0.1 ? 0.45 : 0.3));
  const hipS = sw[sw.length - 1], flareW = p.flare ?? 0.35, steps = o.level ? 4 : 2, rings = [];
  const mk = (y, c, r, e, color = col) => ({ pts: ringPts({ c: [c[0], y, c[2]], r, a: [0, 1, 0] }, e), c: [c[0], y, c[2]], color, bone: y < F.yH ? [F.hips.i, -1, 0] : spineBone(F, y) });
  sw.forEach((s, k) => rings.push(mk(ys[k], s.c, s.r, Math.max(MIN_EASE, 0.012))));
  rings.reverse();   // van onder naar boven: eerst de heup, dan de taille
  const flared = [];
  for (let k = steps; k >= 1; k--) {
    const t = k / steps, y = from + (hemY - from) * t, w = smooth(t) * flareW, pl = p.pleats ? 0.025 : 0;
    const r = hipS.r.map((x, i) => Math.max(x, 0.1) * (1 + w) + 0.012 + (pl ? pl * t * Math.cos((i / n) * TAU * 3) : 0) + t * 0.03 + t * (p.swing ?? 0.095) * Math.pow(Math.cos((i / n) * TAU), 2));   // voor en achter extra ruim: de benen zwaaien daar naar voren en achteren (de rok hangt aan de heup, niet aan de bovenbenen)
    const rg = mk(y, hipS.c, r, 0);
    // lichte beweging bij lopen: de zijkanten van de zoom volgen het been aan die kant voor een derde (nooit meer: de benen blijven eronder gewoon op eigen dikte)
    rg.boneAt = (i) => { const sn = Math.sin((i / n) * TAU), lb = ctx.bone('UpperLeg' + (sn > 0 ? 'L' : 'R')).i; const w = Math.round(255 * 0.5 * t * Math.abs(sn)); return w > 0 ? [F.hips.i, lb, w] : [F.hips.i, -1, 0]; };
    flared.push(rg);
  }
  const all = [...flared, ...rings];
  tube(B, all);
  if (o.level) { const last = all[0]; tube(B, [{ ...last, pts: last.pts.map((q) => [q[0] + (q[0] - last.c[0]) * 0.02, q[1], q[2] + (q[2] - last.c[2]) * 0.02]), color: shadeHex(col, 0.8) }, { ...last, pts: last.pts.map((q) => [q[0], q[1] + 0.035, q[2]]), color: shadeHex(col, 0.8) }]); }
  return B;
}

// ------------------------------------------------------------------------------------------------ schoenen
// type: sneaker | leather | boot | cleat; p.shaft (m) = hoogte van de schacht boven de enkel; p.sole = zoolkleur; p.heel = extra hakhoogte (m)
function shoeGarment(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), col = p.color ?? 0x23242a, type = p.type || 'sneaker';
  const light = ((col >> 16) & 255) + ((col >> 8) & 255) + (col & 255) > 600;   // een witte of ecru schoen krijgt een grijze zool: anders is het een lichte klomp zonder zool en zonder neus (#1611)
  const soleCol = p.sole ?? (type === 'sneaker' ? (light ? 0xa9adb5 : WHITE) : SOLE), soleH = p.soleH ?? (type === 'sneaker' ? 0.02 : type === 'boot' ? 0.022 : 0.012);
  const heel = p.heel ?? (type === 'leather' ? 0.014 : 0), n = o.level ? 8 : 6;
  for (const L of F.legs) {
    const thin = (a, max) => { if (a.length / 3 <= max) return a; const st = Math.ceil(a.length / 3 / max), o = []; for (let k = 0; k < a.length; k += 3 * st) o.push(a[k], a[k + 1], a[k + 2]); return o; };
    const fb = ctx.bone('Foot' + L.sd), all = thin(bodyPoints(ctx, ['voeten'], null), 900), mine = thin(bodyPoints(ctx, ['voeten'], ['Foot' + L.sd]), 60), other = thin(bodyPoints(ctx, ['voeten'], ['Foot' + (L.sd === 'L' ? 'R' : 'L')]), 60), fpts = [];
    // de voet van deze kant: elk punt van het voetdeel hoort bij het dichtstbijzijnde punt dat aan een voetbot hangt (het pack deelt de botten niet netjes over de schoen)
    const nearest = (q, list) => { let d = 81; for (let k = 0; k < list.length; k += 3) { const x = q[0] - list[k], y = q[1] - list[k + 1], z = q[2] - list[k + 2], s = x * x + y * y + z * z; if (s < d) d = s; } return d; }; // kwadraat: alleen om te vergelijken (#1613)
    // een schoen is laag: de hoge enkel van het pack (boven 10 cm) hoort bij de schacht van een laars, niet bij zool en neus (anders staat er een punt op de hiel)
    const top = type === 'boot' ? 0.12 : 0.105;
    for (let k = 0; k < all.length; k += 3) { const q = [all[k], all[k + 1], all[k + 2]]; if (q[1] <= top && nearest(q, mine) <= nearest(q, other)) fpts.push(...q); }
    if (fpts.length < 30) continue;
    // de lengteas in het grondvlak: het zwaartepunt naar de verste punt (teen), horizontaal
    let cx = 0, cz = 0, m = fpts.length / 3, ymin = 9, ymax = -9;
    for (let k = 0; k < fpts.length; k += 3) { cx += fpts[k]; cz += fpts[k + 2]; ymin = Math.min(ymin, fpts[k + 1]); ymax = Math.max(ymax, fpts[k + 1]); }
    cx /= m; cz /= m;
    let sxx = 0, sxz = 0, szz = 0;
    for (let k = 0; k < fpts.length; k += 3) { const dx = fpts[k] - cx, dz = fpts[k + 2] - cz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
    const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz); let ax = [Math.cos(ang), 0, Math.sin(ang)];
    if (ax[0] < 0) ax = mul(ax, -1);
    let lo = 9, hi = -9;
    for (let k = 0; k < fpts.length; k += 3) { const d = (fpts[k] - cx) * ax[0] + (fpts[k + 2] - cz) * ax[2]; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const fracs = o.level ? [0, 0.12, 0.35, 0.6, 0.82, 1] : [0, 0.5, 1];
    const sts = fracs.map((f) => { const d = lo + (hi - lo) * f, c0 = [cx + ax[0] * d, (ymin + ymax) / 2, cz + ax[2] * d], sl = sliceOf(fpts, c0, ax, n, (hi - lo) / fracs.length * 0.7 + 0.01, 0.04, 0.16); return { ...sl, a: ax, f }; });
    const [u, v] = basisOf(ax);
    const down = Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, dir = add(mul(u, Math.cos(t)), mul(v, Math.sin(t))); return -dir[1]; });
    const eases = (st) => Array.from({ length: n }, (_, i) => 0.018 + (down[i] > 0.55 ? soleH : down[i] > 0.2 ? soleH * 0.4 : 0) + (down[i] > 0.4 && st.f < 0.25 ? heel : 0));
    const cols = Array.from({ length: n }, (_, i) => (down[i] > 0.45 ? soleCol : col));
    // hakken (kledingcatalogus.js): p.hak en p.plat in cm. De schil buigt om de bal (0,72 van de lengte): de hiel gaat omhoog, de enkel blijft staan; onder de hiel komt een hak
    // (blok, naald of sleehak). p.open = de banden van een sandaal (delen van de lengte): de rest van de bovenkant is de huid van de voet (p.skin); hideSpec verbergt dan het lijf-voet.
    const hak = (p.hak || 0) / 100, plat = (p.plat || 0) / 100, pd = lo + (hi - lo) * 0.72, th = hak > 0 ? Math.min(0.85, Math.asin(Math.min(0.95, Math.max(0, hak - plat) / Math.max(0.1, pd - lo)))) : 0;
    const bend = (q) => {
      if (!th && !plat) return q;
      const d = (q[0] - cx) * ax[0] + (q[2] - cz) * ax[2] - pd, w = clamp(1 - (q[1] - ymin) / 0.16, 0, 1), a = th * w, dd = d < 0 ? d * (Math.cos(a) - 1) : 0;
      return [q[0] + ax[0] * dd, q[1] + (d < 0 ? -d * Math.sin(a) : 0) + plat * w, q[2] + ax[2] * dd];
    };
    const skinCol = p.skin ?? 0xd9a47a, strap = (t) => !p.open || p.open.some(([a, b]) => t >= a && t <= b);   // p.open: [[van, tot]] als deel van de lengte (0 hiel, 1 teen)
    const bone = [fb.i, -1, 0];
    // gesloten, afgeronde teenkap en hiel (bug eigenaar: 'kappotte neus'): de laatste doorsnede krimpt in drie stappen naar een punt in plaats van met een vlakke wand te eindigen
    const roundEnd = (st, dir, steps) => steps.map(([sc, sh]) => ({ ...st, c: add(st.c, mul(ax, dir * sh)), r: st.r.map((x) => x * sc), f: dir > 0 ? 1 : 0 }));
    sts.push(...roundEnd(sts[sts.length - 1], 1, p.pointed ? (o.level ? [[0.92, 0.02], [0.66, 0.045], [0.34, 0.065], [0.12, 0.075]] : [[0.5, 0.05]]) : o.level ? [[0.88, 0.012], [0.62, 0.022], [0.3, 0.028]] : [[0.6, 0.018]]));   // p.pointed: een spitse neus (pumps, westernlaars)
    sts.unshift(...roundEnd(sts[0], -1, o.level ? [[0.62, 0.016], [0.88, 0.008]] : [[0.7, 0.01]]).reverse());
    const ringsF = sts.map((st, k) => ({ pts: ringPts(st, eases(st)).map((q) => { const b = bend(q); return [b[0], Math.max(0, b[1]), b[2]]; }), c: bend(st.c), color: cols.map((c, i) => (st.f > 0.8 && down[i] <= 0.45 ? shadeHex(col, 1.18) : c)), bone,
      flat: p.open ? cols.map((c, i) => (down[i] > 0.45 ? c : strap(k / (sts.length - 1)) ? col : skinCol)) : null }));
    const ends = { capTop: true, capBottom: true, topDir: ax, bottomDir: mul(ax, -1) };   // de schoen ligt: de dopjes wijzen langs de lengteas, niet omhoog (anders gaten in neus en hiel)
    tube(B, ringsF, null, ends);
    // #1611: de zoolkleur zit alleen onderop en is van opzij niet te zien; een lichte gymp krijgt daarom een grijze rand rondom
    if (light && o.level && type === 'sneaker' && !p.open) {
      const lo0 = Math.min(...ringsF.flatMap((r) => r.pts.map((q) => q[1])));
      tube(B, ringsF.filter((_, i, a) => i % 2 === 0 || i === a.length - 1).map((r) => ({ pts: r.pts.map((q) => [r.c[0] + (q[0] - r.c[0]) * 1.1, Math.min(q[1] - 0.001, lo0 + soleH + 0.012), r.c[2] + (q[2] - r.c[2]) * 1.1]), c: [r.c[0], lo0 + soleH / 2, r.c[2]], color: shadeHex(soleCol, 0.72), bone })), null, ends);
    }
    if (hak >= 0.02 || plat >= 0.01) {
      const axs = [ax, [0, 1, 0], [-ax[2], 0, ax[0]]], hc = p.hakColor ?? shadeHex(col, 0.8), hw = p.wedge ? (pd - lo) * 0.5 : p.stiletto ? 0.008 : 0.016, wd = p.wedge ? 0.036 : p.stiletto ? 0.008 : 0.024;
      const dh = lo + (p.wedge ? (pd - lo) * 0.5 : 0.026), hy = Math.max(0.004, hak / 2 + 0.002);
      if (hak >= 0.02) box(B, [cx + ax[0] * dh, hy, cz + ax[2] * dh], [hw, hy, wd], axs, hc, bone);
      if (plat >= 0.01) box(B, [cx + ax[0] * (pd + (hi - pd) * 0.45), plat / 2 + 0.002, cz + ax[2] * (pd + (hi - pd) * 0.45)], [(hi - pd) * 0.55, plat / 2, 0.04], axs, shadeHex(soleCol, 1.1), bone);
    }
    // schacht (laars, wandelschoen): een koker om de enkel omhoog
    const shaft = p.shaft ?? (type === 'boot' ? 0.14 : 0);
    if (shaft > 0) {
      // de ringen van de schacht op hoogte (van net onder de enkel, in de schoen, tot de schachthoogte boven de zool): ze volgen het onderbeen van het knieskelet naar de enkel
      const tot = len(sub(L.path[1], L.path[0])) + len(sub(L.path[2], L.path[1])), joint = len(sub(L.path[1], L.path[0])) / tot, yK = L.path[1][1], yA = L.path[2][1];
      const fAt = (y) => clamp(joint + (1 - joint) * ((yK - y) / (yK - yA)), joint + 0.05, 1.12);
      const yTop = Math.min(yK - 0.05, yA + shaft), fs = (o.level ? [yA, yA + (yTop - yA) * 0.5, yTop] : [yA, yTop]).map(fAt), stl = limbStations(ctx, F, L.path, fs, o.nL, ['UpperLeg' + L.sd, 'LowerLeg' + L.sd], ['benen'], 0.03, { fallback: 0.06 });
      const lb = ctx.bone('LowerLeg' + L.sd).i;
      // the bake: the shaft lies close round the trouser leg and never widens towards the ankle (that slice takes in the foot)
      const over = straightBake() ? 0.006 : 0;
      if (straightBake()) { const most = stl[stl.length - 1].r; for (const s of stl) s.r = s.r.map((r, i) => Math.min(r, most[i])); }
      const lr = stl.map((s, k) => ({ pts: ringPts(s, over + 0.03 - (k === 0 ? 0.008 : 0) + (k === stl.length - 1 ? 0 : 0.002)),   // buiten een broekspijp (recht 2 cm, wijd 4,5 cm tot de enkel): de laars hoort om de spijp
   c: s.c, color: col, bone: [lb, -1, 0] }));
      tube(B, lr);
      if (o.level) { const top = stl[stl.length - 1]; tube(B, [{ pts: ringPts(top, over + 0.03), c: top.c, color: shadeHex(col, 0.7), bone: [lb, -1, 0] }, { pts: ringPts({ ...top, c: [top.c[0], top.c[1] + 0.025, top.c[2]] }, over + (straightBake() ? 0.032 : 0.036)), c: [top.c[0], top.c[1] + 0.03, top.c[2]], color: shadeHex(col, 0.7), bone: [lb, -1, 0] }].reverse()); }
    }
    // de schoenopening (lage gesloten schoen): een gevoerde rand met een donkere binnenkant rond de enkel, zodat de schoen een voet en een opening heeft
    // the bake draws the shoe in closer to the ankle, so that this collar would float above it
    if (o.level && shaft <= 0 && !p.open && type !== 'cleat' && !straightBake()) {
      const yA = L.path[2][1], yK = L.path[1][1], tot = len(sub(L.path[1], L.path[0])) + len(sub(L.path[2], L.path[1])), joint = len(sub(L.path[1], L.path[0])) / tot;
      const fAt = (y) => clamp(joint + (1 - joint) * ((yK - y) / (yK - yA)), joint + 0.05, 1.12), stc = limbStations(ctx, F, L.path, [fAt(yA + 0.012), fAt(yA + 0.04)], o.nL, ['UpperLeg' + L.sd, 'LowerLeg' + L.sd], ['benen'], 0.03, { fallback: 0.05 }), lb2 = ctx.bone('LowerLeg' + L.sd).i;
      tube(B, [{ pts: ringPts(stc[0], 0.024), c: stc[0].c, color: col, bone: [lb2, -1, 0] }, { pts: ringPts(stc[1], 0.026), c: stc[1].c, color: shadeHex(col, 0.9), bone: [lb2, -1, 0] }]);
      tube(B, [{ pts: ringPts(stc[1], 0.026), c: stc[1].c, color: shadeHex(col, 0.45), bone: [lb2, -1, 0] }, { pts: ringPts(stc[1], 0.012), c: stc[1].c, color: shadeHex(col, 0.45), bone: [lb2, -1, 0] }], (m, a) => sub(a, m));
    }
    // noppen onder de zool (voetbalschoen): kleine piramides
    // versieringen van het schoenmodel (alleen dichtbij): veters met tong, bandje, kwastje, neuskap, zijstreep, hielleus, bandje om de enkel, gevoerde kraag, teenpost.
    // Elk catalogusstuk krijgt zo een eigen vorm (kleding_uniek_test.mjs: geen twee schoenen met dezelfde vorm).
    if (o.level) {
      const hz = [-ax[2], 0, ax[0]], axs = [ax, [0, 1, 0], hz], col2 = shadeHex(col, 0.72), lacec = light ? 0xe9e7e1 : 0xd9d6cf;
      const sAt = (f) => sts.reduce((b, st) => (Math.abs(st.f - f) < Math.abs(b.f - f) ? st : b));
      const topP = (f) => { const st = sAt(f), d = lo + (hi - lo) * f; let ty = -9; for (let i = 0; i < n; i++) if (down[i] < -0.8) ty = Math.max(ty, st.c[1] + st.r[i] * -down[i] + 0.018); return bend([cx + ax[0] * d, ty, cz + ax[2] * d]); };
      const lat = (f) => { const st = sAt(f); let r = 0.03; for (let i = 0; i < n; i++) if (Math.abs(down[i]) < 0.35) r = Math.max(r, st.r[i] + 0.018); return r; };
      const bx = (f, dy, hs, c) => { const q = topP(f); box(B, [q[0], q[1] + dy, q[2]], hs, axs, c, bone); };
      if (p.lace) {
        bx(0.64, 0.002, [(hi - lo) * 0.17, 0.0025, 0.02], shadeHex(col, 0.85));   // de tong
        const nl = Math.min(6, p.lace);
        for (let k = 0; k < nl; k++) bx(0.47 + (0.3 * k) / Math.max(1, nl - 1), 0.005, [0.0035, 0.0035, 0.03], lacec);
      }
      if (p.strap) bx(p.strap, 0.004, [0.009, 0.004, 0.036], col2);
      if (p.tassel) { bx(0.6, 0.004, [0.006, 0.004, 0.036], col2); for (const sg of [-1, 1]) bx(0.66, 0.0, [0.008, 0.011, 0.006], shadeHex(col, 0.55)); }
      if (p.toecap) bx(0.9, 0.002, [0.005, 0.003, 0.032], col2);
      if (p.stripe) for (const sg of [-1, 1]) { const q = topP(0.5), d = lat(0.5); box(B, [q[0] + hz[0] * sg * d, q[1] - 0.034, q[2] + hz[2] * sg * d], [(hi - lo) * 0.2, 0.012, 0.0025], axs, p.stripeColor ?? (light ? col2 : lacec), bone); }
      if (p.heelTab) { const q = topP(0.05); box(B, [q[0], q[1] + 0.004, q[2]], [0.007, 0.02, 0.014], axs, col2, bone); }
      if (p.thong) { bx(0.93, 0.008, [0.005, 0.012, 0.005], col2); bx(0.8, 0.003, [0.016, 0.0025, 0.0045], col2); }
      if (p.collar || p.ankleBand || p.heelStrap) {
        const yA = L.path[2][1], yK = L.path[1][1], tot = len(sub(L.path[1], L.path[0])) + len(sub(L.path[2], L.path[1])), joint = len(sub(L.path[1], L.path[0])) / tot, lb3 = ctx.bone('LowerLeg' + L.sd).i;
        const fAt = (y) => clamp(joint + (1 - joint) * ((yK - y) / (yK - yA)), joint + 0.05, 1.12);
        const bands = [];
        if (p.collar) bands.push([yA + 0.012, yA + 0.046, 0.036, col2]);   // gevoerde kraag (pantoffel, hoge voetbalschoen)
        if (p.ankleBand) bands.push([yA + 0.034, yA + 0.046, 0.021, col2]);   // enkelbandje
        if (p.heelStrap) bands.push([yA + 0.014, yA + 0.03, 0.021, col2]);   // hielband
        for (const [y0, y1, e, bc] of bands) { const sb = limbStations(ctx, F, L.path, [fAt(y0), fAt(y1)], o.nL, ['UpperLeg' + L.sd, 'LowerLeg' + L.sd], ['benen'], 0.03, { fallback: 0.05 }); tube(B, sb.map((q) => ({ pts: ringPts(q, e), c: q.c, color: bc, bone: [lb3, -1, 0] }))); }
      }
    }
    if (type === 'cleat' && o.level) for (const [f, side] of (p.studF || [[0.18, -1], [0.18, 1], [0.5, -1], [0.5, 1], [0.8, -1], [0.8, 1]])) {
      const d = lo + (hi - lo) * f, base = [cx + ax[0] * d, ymin + 0.004, cz + ax[2] * d], sd = mul(v, side * 0.02), a0 = add(base, mul(ax, 0.008)), a1 = sub(base, mul(ax, 0.008)), apex = add(base, [0, -0.014, 0]);
      const ids = [add(a0, sd), sub(a1, sd), add(a1, sd), add(a0, sd)].slice(0, 3).map((q) => B.v(q, 0xc8ccd0, fb.i)), ap = B.v(apex, 0xc8ccd0, fb.i);
      for (let k = 0; k < 3; k++) B.triDir(ids[k], ids[(k + 1) % 3], ap, sub(mul(add(B.P(ids[k]), B.P(ids[(k + 1) % 3])), 0.5), base));
    }
  }
  return B;
}

// ------------------------------------------------------------------------------------------------ hoeden, petten, mutsen, helmen
function hatGarment(ctx, p, level) {
  const B = mesh(), o = LV(level), f = ctx.cap, hb = ctx.bone('Head').i, col = p.color ?? 0x2b2f36, col2 = p.color2 ?? shadeHex(col, 0.78), kind = p.type || 'pet';
  if (!f) return B;
  const n = o.level ? 14 : 8, bone = [hb, -1, 0];
  // koepel: ringen van de rand (a = 0) naar de top (a = pi/2); k = straal t.o.v. de kapmaat, sy = hoogtefactor
  const prof = { baret: [[0, 1.0], [0.4, 1.2], [0.9, 1.18], [1.3, 0.85]], pet: [[0, 1.04], [0.5, 1.05], [1.0, 1.0], [1.35, 0.78]], platpet: [[0, 1.1], [0.45, 1.13], [0.95, 1.06], [1.3, 0.8]], mutsje: [[0, 1.06], [0.55, 1.1], [1.05, 1.02], [1.4, 0.72]], bouwhelm: [[0, 1.1], [0.5, 1.13], [1.0, 1.08], [1.35, 0.85]], fietshelm: [[0, 1.08], [0.45, 1.1], [0.95, 1.0], [1.3, 0.8]], brandweerhelm: [[0, 1.1], [0.5, 1.13], [1.0, 1.07], [1.35, 0.85]], zuidwester: [[0, 1.08], [0.55, 1.1], [1.0, 1.0], [1.35, 0.75]], zonnehoed: [[0, 1.06], [0.5, 1.05], [0.95, 0.95], [1.3, 0.7]], dienstpet: [[0, 1.05], [0.35, 1.1], [0.75, 1.16], [1.0, 1.15]] }[kind] || [[0, 1.05], [0.6, 1.05], [1.1, 0.95]];
  const sy = { baret: 0.5, pet: 0.95, platpet: 0.5, mutsje: 1.18, bouwhelm: 1.0, fietshelm: 0.78, brandweerhelm: 1.0, zuidwester: 0.95, zonnehoed: 0.7, dienstpet: 0.7 }[kind] ?? 1;
  const nr = o.level ? prof.length : Math.max(3, prof.length - 1), P = o.level ? prof : prof.filter((_, i) => i % 2 === 0 || i === prof.length - 1);
  const at = (a, k, t) => [f.cx + f.rx * k * Math.cos(a) * Math.cos(t), f.cy + f.ry * sy * k * Math.sin(a) + (a === 0 ? capRim(f, Math.cos(t)) : 0), f.zc + f.rz * k * Math.cos(a) * Math.sin(t)];
  const rim = (t) => Math.cos(t);
  const ringsH = P.map(([a, k], j) => ({ pts: Array.from({ length: n }, (_, i) => at(a, k, (i / n) * TAU)), c: [f.cx, f.cy + f.ry * sy * k * Math.sin(a), f.zc], color: kind === 'bouwhelm' || kind === 'fietshelm' ? col : j === 0 && p.band ? p.band : col, bone }));
  const top = ringsH[ringsH.length - 1];
  tube(B, ringsH, (m, a) => sub(m, [f.cx, f.cy, f.zc]), { capTop: true });
  // een band om de rand (pet, muts, dienstpet): kleur 2, iets meer volume
  if (o.level && (kind === 'mutsje' || kind === 'dienstpet' || kind === 'zonnehoed' || p.band)) {
    const h = kind === 'mutsje' ? 0.055 : 0.03, mkb = (dy, k) => ({ pts: Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU; return [f.cx + f.rx * k * Math.cos(t), f.cy + dy + capRim(f, Math.cos(t)), f.zc + f.rz * k * Math.sin(t)]; }), c: [f.cx, f.cy + dy, f.zc], color: p.band ?? col2, bone });
    tube(B, [mkb(-0.006, P[0][1] + 0.012), mkb(h * 0.5, P[0][1] + 0.016), mkb(h, P[0][1] + 0.012)], (m, a) => sub(m, [f.cx, f.cy, f.zc]));
  }
  // klep of rand
  const vis = (len2, drop, wid, color, t0 = -Math.PI / 2, t1 = Math.PI / 2) => {
    const m = o.level ? 8 : 4, up = [], dn = [];
    for (let k = 0; k <= m; k++) {
      const t = t0 + ((t1 - t0) * k) / m, e = [f.cx + f.rx * 1.04 * Math.cos(t), f.cy + capRim(f, Math.cos(t)) - 0.004, f.zc + f.rz * 1.04 * Math.sin(t)];
      const out = [e[0] + len2 * Math.pow(Math.max(0, Math.cos(t)), wid) + 0.01 * Math.cos(t), e[1] - drop * Math.pow(Math.max(0, Math.cos(t)), wid), e[2] + 0.02 * Math.sin(t) * Math.cos(t)];
      up.push([B.v(e, color, hb), B.v(out, color, hb)]);
      dn.push([B.v([e[0], e[1] - 0.005, e[2]], shadeHex(color, 0.7), hb), B.v([out[0], out[1] - 0.005, out[2]], shadeHex(color, 0.7), hb)]);
    }
    for (let k = 0; k < m; k++) { B.quad(up[k][0], up[k][1], up[k + 1][1], up[k + 1][0], [0.2, 1, 0]); B.quad(dn[k][0], dn[k][1], dn[k + 1][1], dn[k + 1][0], [0, -1, 0]); }
  };
  if (p.knob || kind === 'baret') { const c = [f.cx, f.cy + f.ry * sy * (kind === 'baret' ? 1.3 : 1.03) + 0.008, f.zc], hh = kind === 'baret' ? 0.012 : 0.01; box(B, c, [0.008, hh, 0.008], AX3, col2, [hb, -1, 0]); }
  if (p.seams && o.level) for (const z of [-0.06, 0.06]) box(B, [f.cx + 0.02, f.cy + f.ry * sy * 0.98 + 0.004, f.zc + z], [0.05, 0.002, 0.004], AX3, col2, [hb, -1, 0]);   // naden van de panelen
  if (kind === 'pet') vis(p.peak ?? 0.075, 0.015, 1, col);
  else if (kind === 'platpet') vis(p.peak ?? 0.05, 0.008, 1, col);
  else if (kind === 'dienstpet') vis(0.075, 0.02, 1, 0x101114);
  else if (kind === 'bouwhelm') { vis(0.045, 0.01, 1, col, -1.2, 1.2); }
  else if (kind === 'fietshelm') vis(0.05, 0.012, 1, col2, -1.0, 1.0);
  else if (kind === 'zuidwester') vis(0.05, 0.015, 1, col, -1.2, 1.2);
  else if (kind === 'zonnehoed') vis(0.085, 0.03, 0.0, col, -Math.PI, Math.PI - 0.0001);
  // kam, nekflap, ribbels en bol
  const ridge = (hgt, wid, color, a0 = 0.05, a1 = Math.PI - 0.05, off = 0) => {
    const m = o.level ? 7 : 4, pts = [];
    for (let k = 0; k <= m; k++) {
      const t = a0 + ((a1 - a0) * k) / m, dx = f.rx * 1.12 * Math.cos(t), dy = f.ry * sy * 1.12 * Math.sin(t);
      pts.push([f.cx + dx, f.cy + dy + hgt, f.zc + off]);
    }
    for (let k = 0; k < m; k++) {
      const a = B.v(add(pts[k], [0, 0, -wid]), color, hb), b = B.v(add(pts[k], [0, 0, wid]), color, hb), c = B.v(add(pts[k + 1], [0, 0, wid]), color, hb), d = B.v(add(pts[k + 1], [0, 0, -wid]), color, hb);
      B.quad(a, b, c, d, [0, 1, 0]);
      const a2 = B.v(add(pts[k], [0, -hgt, -wid]), shadeHex(color, 0.7), hb), d2 = B.v(add(pts[k + 1], [0, -hgt, -wid]), shadeHex(color, 0.7), hb), b2 = B.v(add(pts[k], [0, -hgt, wid]), shadeHex(color, 0.7), hb), c2 = B.v(add(pts[k + 1], [0, -hgt, wid]), shadeHex(color, 0.7), hb);
      B.quad(a2, a, d, d2, [0, 0, -1]); B.quad(b, b2, c2, c, [0, 0, 1]);
    }
  };
  if (kind === 'bouwhelm') ridge(0.012, 0.022, col2);
  if (kind === 'brandweerhelm') ridge(0.02, 0.026, col2);
  if (kind === 'fietshelm' && o.level) for (const off of [-0.045, 0, 0.045]) ridge(0.008, 0.012, col2, 0.2, Math.PI - 0.2, off);
  if (kind === 'mutsje' && p.pompom) { const c = [f.cx, f.cy + f.ry * sy * 1.04 + 0.02, f.zc], r = 0.035, ids = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((d) => B.v(add(c, mul(d, r)), p.pompom, hb)); for (const [a, b, d] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) B.triDir(ids[a], ids[b], ids[d], sub(mul(add(add(B.P(ids[a]), B.P(ids[b])), B.P(ids[d])), 1 / 3), c)); }
  if ((kind === 'brandweerhelm' || kind === 'zuidwester') ) {
    // nekflap: een deel van de rand aan de achterkant, naar beneden en naar buiten
    const m = o.level ? 7 : 4, t0 = Math.PI * 0.62, t1 = Math.PI * 1.38, drop = kind === 'zuidwester' ? 0.13 : 0.1, spread = kind === 'zuidwester' ? 0.06 : 0.035, ids = [];
    for (let k = 0; k <= m; k++) {
      const t = t0 + ((t1 - t0) * k) / m, e = [f.cx + f.rx * 1.05 * Math.cos(t), f.cy + capRim(f, Math.cos(t)) - 0.004, f.zc + f.rz * 1.05 * Math.sin(t)];
      const w = 1 - Math.pow(Math.abs(k / m - 0.5) * 2, 2) * 0.35;
      ids.push([B.v(e, col, hb), B.v([e[0] - spread * 0.7, e[1] - drop * w, e[2] * 1.12], kind === 'zuidwester' ? col : col2, hb)]);
    }
    for (let k = 0; k < m; k++) B.quad(ids[k][0], ids[k][1], ids[k + 1][1], ids[k + 1][0], [-1, 0, 0]);
  }
  if (kind === 'brandweerhelm' && o.level) { const c = [f.cx + f.rx * 1.12, f.cy + 0.07, f.zc], ids = [[0, 0.04, -0.03], [0, 0.04, 0.03], [0, -0.012, 0.025], [0, -0.025, 0], [0, -0.012, -0.025]].map((d) => B.v(add(c, d), 0xd9c27a, hb)); const ce = B.v(add(c, [0.006, 0.01, 0]), 0xd9c27a, hb); for (let k = 0; k < 5; k++) B.triDir(ids[k], ids[(k + 1) % 5], ce, [1, 0, 0]); }
  return B;
}
const capRim = (f, c) => -0.005 + 0.025 * c;

// ------------------------------------------------------------------------------------------------ een lint langs punten (riem, band, hengsel)
function ribbon(B, pts, w, color, bone, up = [1, 0, 0], thick = 0.006) {
  const rows = [];
  for (let k = 0; k < pts.length; k++) {
    const t = norm(sub(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)])), side = norm(cross(t, up));
    const b = typeof bone === 'function' ? bone(pts[k]) : bone;
    rows.push([B.v(add(pts[k], mul(side, w / 2)), color, b[0], b[1], b[2]), B.v(sub(pts[k], mul(side, w / 2)), color, b[0], b[1], b[2]), B.v(add(add(pts[k], mul(side, w / 2)), mul(up, -thick)), shadeHex(color, 0.7), b[0], b[1], b[2]), B.v(add(sub(pts[k], mul(side, w / 2)), mul(up, -thick)), shadeHex(color, 0.7), b[0], b[1], b[2])]);
  }
  for (let k = 0; k < pts.length - 1; k++) {
    B.quad(rows[k][0], rows[k + 1][0], rows[k + 1][1], rows[k][1], up);
    B.quad(rows[k][0], rows[k][2], rows[k + 1][2], rows[k + 1][0], sub(B.P(rows[k][0]), B.P(rows[k][1])));
    B.quad(rows[k][1], rows[k + 1][1], rows[k + 1][3], rows[k][3], sub(B.P(rows[k][1]), B.P(rows[k][0])));
  }
}
// een kist (scherpe hoeken, een kleine afschuining via de maat) met middelpunt c, halve maten h en assen ax, aan een bot
function box(B, c, h, ax, color, bone, topColor = null) {
  const p = [];
  for (let i = 0; i < 8; i++) {
    const sg = [(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1];
    const b = typeof bone === 'function' ? bone(c) : bone;
    p.push(B.v(add(c, add(mul(ax[0], sg[0] * h[0]), add(mul(ax[1], sg[1] * h[1]), mul(ax[2], sg[2] * h[2])))), color, b[0], b[1], b[2]));
  }
  const F = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
  for (const f of F) { const m = mul(add(add(B.P(p[f[0]]), B.P(p[f[1]])), add(B.P(p[f[2]]), B.P(p[f[3]]))), 0.25); B.quad(p[f[0]], p[f[1]], p[f[2]], p[f[3]], sub(m, c)); }
}
const AX3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const spineFn = (F) => (pt) => spineBone(F, pt[1]);

// ------------------------------------------------------------------------------------------------ sjaal, das, nekdoek
function scarfGarment(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), col = p.color ?? 0x7a2e2e, stripe = Number.isFinite(p.stripe) ? p.stripe : null;
  const N = neckStation(ctx, F, o.level ? (straightBake() ? 14 : 10) : 8, F.yN + 0.005), n = N.r.length, m = o.level ? (straightBake() ? 7 : 4) : 3, bone = N.bone;
  // the bake: a woollen scarf is one soft roll close round the neck, not two thick rings that the collar cuts into red blocks
  const soft = straightBake();
  const R = N.r.reduce((a, b) => Math.max(a, b), 0) + (p.kind === 'nekdoek' ? 0.03 : soft ? 0.036 : 0.045), rt = p.kind === 'nekdoek' ? 0.022 : p.kind === 'strand' ? 0.018 : soft ? 0.029 : 0.032, loops = !soft && (p.kind === 'wol' || !p.kind) ? 2 : 1;
  for (let l = 0; l < loops; l++) {
    const dy = l * 0.035 - (loops - 1) * 0.0175;
    const ids = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU, c = stripe != null && Math.floor((i / n) * (p.stripes || 4) * 2) % 2 ? stripe : col, ring = [];
      for (let k = 0; k < m; k++) { const ph = (k / m) * TAU, rr = R + rt * Math.cos(ph) * 0.9; ring.push(B.v([N.c[0] + Math.cos(t) * rr, N.c[1] + dy + rt * Math.sin(ph) * 0.8, N.c[2] - Math.sin(t) * rr], c, bone[0], bone[1], bone[2])); }
      ids.push(ring);
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = ids[i][k], b = ids[i][(k + 1) % m], c2 = ids[(i + 1) % n][(k + 1) % m], d = ids[(i + 1) % n][k]; B.quad(a, b, c2, d, sub(B.P(a), [N.c[0], N.c[1] + dy, N.c[2]].map((v, j) => v + (j === 1 ? 0 : 0)))); }
  }
  if (p.knot) box(B, [N.c[0] + R * 0.95, N.c[1] - 0.012, N.c[2] - R * 0.2], [0.016, 0.016, 0.02], AX3, shadeHex(col, 0.85), bone);   // de knoop
  // de slip: een lint over de borst (dichtbij) of een korte punt; op afstand van de romp (de jas eronder is dikker: 4 cm)
  const long = typeof p.long === 'number' ? p.long : p.long === false ? 0.1 : p.kind === 'nekdoek' || p.kind === 'strand' ? 0.1 : 0.3;
  const sts = torsoStations(ctx, F, F.yN - 0.025 - long - 0.03, F.shoulderY + 0.02, n, o.level ? 0.06 : 0.12), ease = 0.04, nS = stripe != null ? Math.max(2, Math.min(6, p.stripes || 4)) : 1;
  const yTop = F.yN - 0.05, yBot = yTop - long;
  // the bake: the end hangs narrower and flatter against the chest
  const t0 = soft ? -0.46 : -0.62, t1 = soft ? -0.14 : -0.12, rise = soft ? 0.008 : 0.014;
  for (let k = 0; k < nS; k++) {
    const y1 = yTop - (long * k) / nS, y0 = yTop - (long * (k + 1)) / nS;
    emboss(B, ctx, sts, ease, F, { y0, y1, t0, t1, rows: o.level ? (soft ? 4 : 2) : 1, cols: soft ? 2 : 1, lift: rise, color: stripe != null && k % 2 ? stripe : col, edge: o.level });
  }
  if (p.kind === 'wol' || !p.kind) emboss(B, ctx, sts, ease, F, { y0: yBot - 0.025, y1: yBot, t0, t1, rows: 1, cols: 1, lift: rise + 0.002, color: shadeHex(col, 0.8), edge: false });   // franje
  return B;
}

// ------------------------------------------------------------------------------------------------ tassen
function bagGarment(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), col = p.color ?? 0x2f3b52, col2 = p.color2 ?? shadeHex(col, 0.7), strapCol = p.strap ?? 0x1c1c1f, sf = spineFn(F), kind = p.type || 'rugzak', n = o.nT;
  const sts = torsoStations(ctx, F, F.at(-0.1), F.shoulderY + 0.05, n, o.level ? 0.07 : 0.16), ease = 0.03;
  const yC = F.at(0.55);
  if (kind === 'rugzak') {
    const back = shellAt(sts, ease, yC, Math.PI, 0.01), d = 0.085, hh = [d, 0.2, 0.135], c = [back[0] - d, yC - 0.02, back[2]];
    box(B, c, hh, AX3, col, sf);
    if (o.level) {
      box(B, [back[0] - d * 2 - 0.01, yC - 0.1, back[2]], [0.022, 0.07, 0.1], AX3, col2, sf);   // buitenvak
      box(B, [back[0] - d, yC + 0.2, back[2]], [d * 0.95, 0.012, 0.125], AX3, col2, sf);   // klep
      box(B, [back[0] - d, yC + 0.235, back[2]], [0.02, 0.018, 0.04], AX3, col2, sf);   // hengsel
    }
    for (const sg of [1, -1]) {
      const pts = [shellAt(sts, ease, yC - 0.12, Math.PI + sg * 0.55, 0.012), shellAt(sts, ease, yC + 0.1, Math.PI + sg * 0.5, 0.012), [back[0] + 0.01, F.shoulderY + 0.06, sg * -0.12 + back[2] * 0], shellAt(sts, ease, F.shoulderY - 0.02, sg * 0.5, 0.014), shellAt(sts, ease, yC - 0.02, sg * 0.45, 0.014)];
      ribbon(B, pts.map((q, k) => (k === 2 ? [q[0] - 0.04, q[1], -sg * 0.1] : q)), 0.04, strapCol, sf, [0, 1, 0]);
    }
  } else if (kind === 'schouder' || kind === 'camera') {
    const hipY = F.at(0.04), side = shellAt(sts, ease, hipY, Math.PI / 2, 0.012), w = kind === 'camera' ? [0.07, 0.05, 0.035] : [0.14, 0.1, 0.04];
    box(B, [side[0] + 0.02, hipY - 0.04, side[2] - w[2]], w, AX3, col, sf);
    if (o.level) box(B, [side[0] + 0.02, hipY + 0.02, side[2] - w[2] - 0.004], [w[0] * 1.02, w[1] * 0.45, w[2] * 1.1], AX3, col2, sf);
    const pts = [[side[0] + 0.02, hipY + 0.05, side[2] - 0.02], shellAt(sts, ease, F.at(0.28), 0.5, 0.016), shellAt(sts, ease, F.at(0.62), -0.35, 0.016), [F.chest.p[0] + 0.02, F.shoulderY + 0.05, 0.1], shellAt(sts, ease, F.at(0.7), Math.PI - 0.5, 0.016)];
    ribbon(B, pts, 0.035, strapCol, sf, [1, 0, 0]);
    if (kind === 'camera' && o.level) box(B, [side[0] + 0.07, hipY - 0.03, side[2] - w[2]], [0.03, 0.03, 0.03], AX3, 0x26262a, sf);
  } else if (kind === 'sport' || kind === 'tote') {
    const hipY = F.at(0.0), side = shellAt(sts, ease, hipY, Math.PI / 2, 0.01), w = kind === 'sport' ? [0.26, 0.1, 0.09] : p.big ? [0.19, 0.2, 0.065] : [0.14, 0.15, 0.05];
    box(B, [side[0] + 0.02, hipY - (kind === 'sport' ? 0.03 : 0.12), side[2] - w[2]], w, AX3, col, sf);
    if (o.level && kind === 'sport') box(B, [side[0] + 0.02, hipY + 0.07, side[2] - w[2]], [0.2, 0.018, 0.03], AX3, col2, sf);
    if (o.level && kind === 'tote') box(B, [side[0] + 0.02, hipY - 0.15, side[2] - w[2] * 2 - 0.006], [w[0] * 0.6, w[1] * 0.35, 0.006], AX3, col2, sf);   // een opgestikte zak
    const handle = [[side[0] - 0.05, hipY + 0.04, side[2] - w[2]], [side[0] - 0.03, hipY + 0.12, side[2] - w[2]], [side[0] + 0.05, hipY + 0.12, side[2] - w[2]], [side[0] + 0.07, hipY + 0.04, side[2] - w[2]]];
    ribbon(B, handle.map((q) => [q[0] + 0.02, q[1] + (kind === 'tote' ? 0.0 : 0), q[2]]), 0.03, strapCol, sf, [0, 0, -1]);
  } else if (kind === 'mat') {
    // een opgerolde yogamat schuin op de rug, met twee bandjes
    const back = shellAt(sts, ease, yC, Math.PI, 0.02), A0 = [0.85, 0.52, 0], A1 = [-0.52, 0.85, 0], axs = [A0, A1, [0, 0, 1]], c0 = [back[0] - 0.06, yC, back[2]];
    box(B, c0, [0.045, 0.3, 0.045], axs, col, sf);
    if (o.level) for (const t of [-0.12, 0.12]) box(B, add(c0, mul(A1, t)), [0.049, 0.012, 0.049], axs, strapCol, sf);
  } else if (kind === 'vlag') {
    const back = shellAt(sts, ease, yC, Math.PI, 0.02);
    box(B, [back[0] - 0.03, F.at(1.05), back[2] + 0.05], [0.007, 0.65, 0.007], AX3, 0x5a4632, sf);
    box(B, [back[0] - 0.03, F.at(1.05) + 0.52, back[2] + 0.05 - 0.14], [0.004, 0.14, 0.14], AX3, col, sf);
    box(B, [back[0] - 0.034, F.at(1.05) + 0.52, back[2] + 0.05 - 0.14], [0.002, 0.14, 0.02], AX3, WHITE, sf);
    if (o.level) box(B, [back[0] - 0.03, F.at(1.05) + 0.67, back[2] + 0.05], [0.014, 0.014, 0.014], AX3, GOLD, sf);   // de knop boven op de stok
  }
  return B;
}

// ------------------------------------------------------------------------------------------------ bril
function glassesGarment(ctx, p, level) {
  const B = mesh(), o = LV(level), f = ctx.face, hb = ctx.bone('Head').i, dark = p.frame ?? DARK, shades = !!p.shades;
  if (!f) return B;
  const zm = (f.eyes[0].c[2] + f.eyes[1].c[2]) / 2, m = o.level ? 8 : 4;
  for (const e of f.eyes) {
    const cy = e.c[1], cz = e.c[2], x = e.x + 0.009, hw = (e.w / 2 + 0.016) * (p.hwK ?? 1), hh = (e.h / 2 + 0.014) * (p.hhK ?? 1), rim = 0.0045 * (p.rimK ?? 1), sd = cz > zm ? 1 : -1;
    const ringAt = (dx, kk, ph) => Array.from({ length: m }, (_, i) => { const a = (i / m) * TAU + ph; return B.v([x + dx, cy + Math.sin(a) * hh * kk, cz + Math.cos(a) * hw * kk], dark, hb); });
    const oF = ringAt(0, 1, Math.PI / m), iF = ringAt(0, 1 - rim / hh * 1.3, Math.PI / m), oB = ringAt(-0.004, 1, Math.PI / m);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; B.quad(oF[i], iF[i], iF[j], oF[j], [1, 0, 0]); B.quad(oB[i], oF[i], oF[j], oB[j], sub(B.P(oF[i]), [x, cy, cz])); }
    // glas: alleen bij een zonnebril een donker vlak in de ring; een heldere bril (lees- of gewone bril) heeft geen glasvlak, zodat het oog erdoorheen zichtbaar is (bug eigenaar: 'de leesbril heeft geen transparante glazen';
    // het kledingmateriaal is ondoorzichtig en gedeeld, een eigen transparant materiaal per bril kost een draw call: een open montuur is de goedkoopste echte transparantie)
    if (shades) { const gc = B.v([x + 0.001, cy, cz], 0x0d0e10, hb); for (let i = 0; i < m; i++) B.triDir(iF[i], iF[(i + 1) % m], gc, [1, 0, 0]); }
    // pootje naar het oor
    box(B, [x - 0.07, cy + hh * 0.4, cz + sd * (hw + 0.004)], [0.07, 0.0035 * (p.templeK ?? 1), 0.0035], AX3, dark, [hb, -1, 0]);
  }
  const my = (f.eyes[0].c[1] + f.eyes[1].c[1]) / 2, gap = Math.abs(f.eyes[0].c[2] - f.eyes[1].c[2]) / 2 - f.eyes[0].w / 2 - 0.016;
  box(B, [f.eyes[0].x + 0.009, my + 0.006, zm], [0.0035, 0.0035, Math.max(0.004, gap)], AX3, dark, [hb, -1, 0]);
  return B;
}

// ------------------------------------------------------------------------------------------------ handschoenen
function gloveGarment(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), col = p.color ?? 0x2a2a2e, col2 = p.color2 ?? shadeHex(col, 0.7), big = p.type === 'keeper', n = o.level ? 7 : 5;
  for (const A of F.arms) {
    const a = norm(sub(A.wr.p, A.lo.p)), tip = add(A.wr.p, mul(a, p.tipLen ?? (big ? 0.2 : 0.17))), path = [A.lo.p, A.wr.p, tip];
    const l1 = len(sub(path[1], path[0])), tot = l1 + len(sub(path[2], path[1]));
    const cuffL = p.cuffL ?? 0.06, fs = o.level ? [(l1 - cuffL) / tot, (l1 - 0.005) / tot, (l1 + 0.06) / tot, 0.985] : [(l1 - Math.min(cuffL, 0.05)) / tot, (l1 + 0.06) / tot, 0.985];
    const sts = limbStations(ctx, F, path, fs, n, ['LowerArm' + A.sd, 'Wrist' + A.sd], ['romp'], 0.03, { fallback: 0.04 });
    const k = (big ? 0.014 : 0.01) + (p.thick ?? 0);
    tube(B, sts.map((s, i) => ({ pts: ringPts(s, k + (i === 0 ? 0.004 : i === sts.length - 1 ? -0.002 : 0.002) * 1), c: s.c, color: i === 0 ? col2 : col, bone: [s.f * tot < l1 ? A.lo.i : A.wr.i, -1, 0] })), null, { capTop: true });
    if (o.level) {
      // duim: een klein blok langs de zijkant van de hand
      const side = norm(cross(a, [1, 0, 0])), sgn = A.sd === 'L' ? 1 : -1;
      box(B, add(add(A.wr.p, mul(a, 0.05)), mul(side, sgn * 0.034)), [0.014, 0.014, 0.03], [side, [0, 1, 0], a].map((v) => v), col, [A.wr.i, -1, 0]);
    }
  }
  return B;
}

// ------------------------------------------------------------------------------------------------ schort (voorschoot)
function apronGarment(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), col = p.color ?? 0xe8e6e0, n = o.nT;
  const lowY = p.hemY ?? F.at(-0.45), sts = torsoStations(ctx, F, lowY, F.shoulderY + 0.03, n, o.level ? 0.06 : 0.14), ease = 0.026, hh = 0.5;
  const waist = F.at(0.2), bibTop = F.shoulderY - 0.03;
  // het slabbetje: smal bovenaan, breed bij de taille; het schort: breed tot de zoom, met een lichte uitwaaiering
  emboss(B, ctx, sts, ease, F, { y0: waist, y1: bibTop, t0: -0.3, t1: 0.3, rows: o.level ? 3 : 1, cols: 1, lift: 0.01, color: col, edge: o.level });
  emboss(B, ctx, sts, ease, F, { y0: lowY, y1: waist, t0: -0.62, t1: 0.62, rows: o.level ? 4 : 2, cols: 2, lift: 0.012, color: col, edge: o.level });
  if (o.level) {
    for (const sg of [1, -1]) ribbon(B, [shellAt(sts, ease, bibTop, sg * 0.28, 0.012), [F.chest.p[0] + 0.02, F.shoulderY + 0.05, sg * 0.1], shellAt(sts, ease, F.shoulderY, Math.PI + sg * 0.5, 0.012)], 0.028, shadeHex(col, 0.8), spineFn(F), [0, 1, 0]);   // halsband
    bandOn(B, sts, ease, F, waist - 0.025, waist, shadeHex(col, 0.75), 0.016);   // strik om het middel
    emboss(B, ctx, sts, ease, F, { y0: waist - 0.12, y1: waist - 0.05, t0: 0.05, t1: 0.3, rows: 1, cols: 1, lift: 0.02, color: shadeHex(col, 0.88), edge: true });   // zak
  }
  return B;
}

// ------------------------------------------------------------------------------------------------ de basislaag: het lijf in onderkleding
// Het basismodel is het lijf met alleen onderkleding (docs/KLEDING-BASISMODEL.md): man = een gewone boxer, vrouw = een onderbroek en een sport-bh, neutraal en niet suggestief.
// Gebouwd rond de doorsneden van het pack (1,2 cm naar binnen: de kleding van het pack was die dikte), zodat elk kledingstuk (ease >= 1,2 cm op die doorsneden) er 2 cm buiten
// ligt en nooit door het lijf steekt. Een kind heeft geen onderkleding: zijn basislaag is een gewoon T-shirt en een korte broek (p.child, nooit bloot).
// p = { skin, under, female, child, shirt, shorts }. Hoofd, handen en hals blijven de huid van het pack.
export const BASE_UNDER = Object.freeze([0x1b1c1f, 0xe8e6e0, 0x6b6e74, 0x2c4a7a, 0x3d5a45, 0x5a4a3a]);   // zwart, wit, grijs, marine, bosgroen, bruin
const INSET = 0.012;
// Een voet met hiel, wreef, voorvoet en teen (modulaire mens): een koker van zes punten door acht doorsneden van de hiel naar de teen, rond het enkelpunt van het skelet, met de
// bovenkant tegen de onderbeen-ring aan. Lengte ~15% van de lichaamslengte (Lf), breedte en hoogte volgen die maat. De oriëntatie ax is de voetrichting uit de punten van het pack.
const FOOT_ST = [[0, 0.026, 0.045], [0.1, 0.034, -1], [0.22, 0.037, -2], [0.4, 0.04, 0.06], [0.62, 0.046, 0.042], [0.82, 0.043, 0.03], [0.95, 0.032, 0.022], [1, 0.015, 0.015]];   // [fractie, halve breedte, hoogte; -1/-2: enkelhoogte]
function footShape(B, L, ax, Lf, ra, level, skin, bone) {
  const A = L.ankle, sc = Lf / 0.26, floor = 0.01, ah = A[1] + 0.008, side = norm([-ax[2], 0, ax[0]]);
  const sts = (level ? FOOT_ST : FOOT_ST.filter((_, i) => i % 2 === 0 || i === FOOT_ST.length - 1));
  const rings = sts.map(([f, w0, h0]) => {
    const w = Math.max(w0 * sc, h0 === -2 ? ra * 0.9 : 0), top = (h0 === -1 ? ah - 0.01 : h0 === -2 ? ah : h0 * sc), s = Lf * f - 0.055 * sc * 1.0;
    const c = [A[0] + ax[0] * s, floor, A[2] + ax[2] * s], y = (k) => floor + top * k;
    const P = (lat, k) => [c[0] + side[0] * lat, y(k), c[2] + side[2] * lat];
    return { pts: [P(-w * 0.8, 0), P(w * 0.8, 0), P(w, 0.45), P(w * 0.6, 1), P(-w * 0.6, 1), P(-w, 0.45)], c: [c[0], y(0.5), c[2]], color: skin, bone: [bone, -1, 0] };
  });
  tube(B, rings, null, { capTop: true, capBottom: true });
}
// De bovenbenen van het basislijf: dezelfde doorsneden voor het lijf (baseBody) en voor een slip die eromheen moet (wrapLegs).
function baseLegStations(ctx, F, L, o, hemF) {
  const cnt = o.level ? 7 : 4, fs = Array.from({ length: cnt }, (_, k) => 0.06 + (0.94 * k) / (cnt - 1));
  if (hemF > 0) fs.splice(1, 0, hemF, hemF);
  fs.sort((a, b) => a - b);
  return limbStations(ctx, F, L.path, fs, o.nL, ['UpperLeg' + L.sd, 'LowerLeg' + L.sd], ['benen'], 0.03, { fallback: 0.07 });
}
// Een slip of bikinibroekje heeft geen pijpen (#1611): de koker om de heup volgde alleen het profiel van de romp en de bovenbenen van het lijf staken er als
// huidvlekken doorheen. Hier wordt elke ring per richting minstens zo wijd als de bovenbenen op die hoogte.
function wrapLegs(ctx, F, o, rings, ease) {
  const legs = F.legs.map((L) => baseLegStations(ctx, F, L, o, ctx.shape && ctx.shape.female ? 0 : 0.2).map((st) => ringPts(st, 0.002)));
  const yOf = (pts) => pts.reduce((a, q) => a + q[1], 0) / pts.length;
  // de punten van de twee bovenbenen op hoogte y (tussen de doorsneden in, ook halverwege de zijden)
  const at = (y) => {
    const out = [];
    for (const leg of legs)
      for (let k = 0; k < leg.length - 1; k++) {
        const y0 = yOf(leg[k]), y1 = yOf(leg[k + 1]);
        if (y > y0 || y < y1 || y0 - y1 < 1e-6) continue;   // het been loopt omlaag
        const t = (y0 - y) / (y0 - y1), cur = leg[k].map((q, i) => lerp(q, leg[k + 1][i], t));
        cur.forEach((q, i) => { out.push(q, lerp(q, cur[(i + 1) % cur.length], 0.5)); });
      }
    return out;
  };
  for (const ring of rings) {
    const n = ring.pts.length;
    ring.pts = ring.pts.map((q) => {
      const dx = q[0] - ring.c[0], dz = q[2] - ring.c[2], r = Math.hypot(dx, dz) || 1, ux = dx / r, uz = dz / r, wedge = Math.cos(TAU / n);
      let need = 0;
      for (const p of at(q[1])) {
        const px = p[0] - ring.c[0], pz = p[2] - ring.c[2], d = Math.hypot(px, pz);
        if (d && (px * ux + pz * uz) / d >= wedge) need = Math.max(need, d / Math.cos(Math.PI / n) + ease);
      }
      return need > r ? [ring.c[0] + ux * need, q[1], ring.c[2] + uz * need] : q;
    });
  }
}
function baseBody(ctx, p, level) {
  const B = mesh(), F = frameOf(ctx), o = LV(level), n = o.nT, skin = p.skin ?? 0xd9a47a, under = p.under ?? BASE_UNDER[0];
  const child = !!p.child, female = !!p.female, shirt = p.shirt ?? 0xe3ddd0, shorts = p.shorts ?? 0x2f3b52, hide = p.hide || null, underLow = hide && hide.bareLow ? skin : under, underTop = hide && hide.bareTop ? skin : under;   // hide: wat onder kleding ligt (volumedefs.js hideSpec)
  const grid = torsoField(ctx, F, n);
  const at = (y) => {
    let i = clamp(Math.floor((y - grid[0].y) / 0.04), 0, grid.length - 2);
    const t = clamp((y - grid[i].y) / 0.04, 0, 1), A = grid[i], Bq = grid[i + 1];
    return { y, c: [A.c[0] + (Bq.c[0] - A.c[0]) * t, y, A.c[2] + (Bq.c[2] - A.c[2]) * t], a: [0, 1, 0], r: A.r.map((x, j) => x + (Bq.r[j] - x) * t), bone: spineBone(F, y) };
  };
  // de romp: van het kruis tot de hals; per hoogte een kleur (huid, onderbroek, bh, of bij een kind shirt en korte broek); op elke zone-grens twee ringen op dezelfde hoogte (een scherpe rand)
  const yoke = !!ctx.shape, yLow = F.crotch + 0.01, yWaist = F.at(0.07), yTop = yoke ? grid[grid.length - 1].y : F.shoulderY + 0.04;
  // de ringen van de schoudergordel liggen precies op de rijen van het veld (de kleding leest dezelfde rijen: dan liggen basislaag en kleding overal evenwijdig)
  const yokeYs = yoke ? grid.filter((r, k) => r.y >= F.shoulderY - 0.07 && k < grid.length - 1 && (o.level || level === 0 || k % 2 === 0)).map((r) => r.y) : [];
  const bustLo = F.at(0.55), bustMid = F.at(0.64), bustHi = F.at(0.74);
  const zones = [];   // [y, kleurfunctie(sector) , extra ease per sector]
  const all = (c) => () => c;
  if (child) { zones.push([yLow, all(shorts)], [yWaist, all(shorts)], [yWaist, all(shirt)]); for (const y of yokeYs) zones.push([y, all(shirt)]); zones.push([yTop, all(skin)]); }
  else {
    zones.push([yLow, all(underLow)], [yWaist, all(underLow)], [yWaist, all(skin)]);
    if (female) {
      const front = (t) => Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 1.35;
      zones.push([bustLo, all(skin)], [bustLo, all(underTop)], [bustMid, all(underTop)], [bustMid, (t) => (front(t) ? underTop : skin)], [bustHi, (t) => (front(t) ? underTop : skin)], [bustHi, all(skin)]);
    }
    for (const y of yokeYs) zones.push([y, all(skin)]);
    zones.push([yTop, all(skin)]);
  }
  // tussenringen in elke zone (om de stap van het niveau): anders loopt het lijf als een kegel van taille naar schouder en steekt de borst door de kleding
  const dense = [];
  zones.forEach((z, k) => {
    dense.push(z);
    const nx = zones[k + 1];
    if (nx && nx[0] - z[0] > o.step * 1.2) { const m = Math.ceil((nx[0] - z[0]) / o.step); for (let j = 1; j < m; j++) dense.push([z[0] + ((nx[0] - z[0]) * j) / m, z[1]]); }
  });
  const rings = dense.map(([y, colorOf], k) => {
    const st = at(y), pts = [], cols = [];
    const bump = female && !child && y >= bustLo - 1e-6 && y <= bustHi + 1e-6 ? Math.sin(((y - bustLo) / (bustHi - bustLo)) * Math.PI) : 0;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU, front = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 1.0, r = Math.max(0.03, st.r[i] - (yoke ? 0 : INSET) + (front && !yoke ? 0.014 * bump : 0));
      const [u, v] = basisOf(st.a);
      pts.push(add(st.c, add(mul(u, Math.cos(t) * r), mul(v, Math.sin(t) * r)))); cols.push(colorOf(t));
    }
    return { pts, c: st.c, color: cols, bone: st.bone, hidden: false };
  });
  // de zone-grenzen zijn dubbele ringen: de strook ertussen heeft hoogte 0 en de kleur springt
  // bedekt: een strook tussen twee ringen blijft weg als beide ringen binnen een bedekt hoogtebereik liggen (minstens 3 cm van de rand van het kledingstuk, zie hideSpec)
  const ys = dense.map((d) => d[0]), covered = (y0, y1) => !!hide && (hide.k || []).some(([a, b]) => y0 >= F.at(a) - 1e-6 && y1 <= F.at(b) + 1e-6);
  tube(B, rings, null, { capBottom: true, skip: (k) => covered(Math.min(ys[k], ys[k + 1]), Math.max(ys[k], ys[k + 1])) });
  // de hals: een eigen ronde koker van de top van de schoudergordel tot onder de kin (het pack levert geen hals meer: die was een dikke buis), zodat een kraag er altijd omheen ligt
  { const nb = spineBone(F, F.yN), rN = neckRadius(ctx, F, 12), top = F.yN + 0.098, c0 = grid[grid.length - 1].c, ys2 = [F.shoulderY + YOKE.top - 0.01, F.yN + 0.02, top];
    tube(B, ys2.map((y, k) => ({ pts: ringPts({ c: [c0[0], y, c0[2]], a: [0, 1, 0], r: new Array(Math.min(n, 10)).fill(rN * (k === 0 ? 1 : 0.97)) }, -0.006), c: [c0[0], y, c0[2]], color: skin, bone: nb }))); }
  // armen: van de schouder tot de pols; bij een kind een shirtmouw tot halverwege de bovenarm
  for (const A of F.arms) {
    const cnt = o.level ? 5 : 3, fs = Array.from({ length: cnt }, (_, k) => (0.985 * k) / (cnt - 1));
    if (yoke) { fs.splice(1, 0, 0.1); fs[fs.length - 1] = 1.1; }   // een schouderkap (deltaspier) bij de schouder, en de arm loopt tot over de pols zodat er geen gat naar de hand is
    const sl = limbStations(ctx, F, A.path, fs, o.nA, ['UpperArm' + A.sd, 'LowerArm' + A.sd], ['romp'], 0.028);
    const mkR = (s, c, ease = -0.008) => ({ pts: ringPts(s, ease), c: s.c, color: c, bone: limbBone(ctx, 'UpperArm' + A.sd, 'LowerArm' + A.sd, s.f, s.joint) });
    const list = [];
    sl.forEach((s) => { const sleeve = child && s.f <= 0.36, delta = yoke ? capBump(s.f) : 0; list.push(mkR(s, sleeve ? shirt : skin, (yoke ? 0 : sleeve ? -0.004 : -0.01) + delta)); });
    tube(B, list, null, { skip: (k) => hide && hide.arm && sl[k].f >= 0.12 && sl[k + 1].f <= hide.arm && !(sl[k + 1].f > sl[k].joint - 0.1 && sl[k].f < sl[k].joint + 0.1) });
  }
  // benen: van de heup tot de enkel; een boxer (man) of een korte broek (kind) tot f = 0,2 of 0,3
  const hemF = child ? 0.32 : female ? 0 : 0.2, hemCol = child ? shorts : underLow;
  const legEnd = {};
  for (const L of F.legs) {
    const sl = baseLegStations(ctx, F, L, o, hemF);
    if (yoke) for (const st of sl) if (st.f > 0.6) st.r = st.r.map((r) => Math.min(r, 0.036 + (1 - Math.min(1, st.f)) * 0.15));   // de enkel is dun (de pack-benen eindigen in de wijde pijp van een broek)
    const list = sl.map((s, k) => {
      const cov = hemF > 0 && (s.f < hemF - 1e-6 || (Math.abs(s.f - hemF) < 1e-6 && k === sl.findIndex((x) => Math.abs(x.f - hemF) < 1e-6)));
      return { pts: ringPts(s, cov ? (yoke ? 0.002 : -0.004) : (yoke ? 0 : -INSET)), c: s.c, color: cov ? hemCol : skin, bone: limbBone(ctx, 'UpperLeg' + L.sd, 'LowerLeg' + L.sd, s.f, s.joint), hidden: false };
    });
    { const last = sl[sl.length - 1]; legEnd[L.sd] = last.r.reduce((a, b) => a + b, 0) / last.r.length; }
    tube(B, list, null, { skip: (k) => hide && hide.leg && sl[k].f >= 0.2 && sl[k + 1].f <= hide.leg && !(sl[k + 1].f > sl[k].joint - 0.1 && sl[k].f < sl[k].joint + 0.1) });
  }
  // voeten: een lage huidkleurige schil (de schoen komt erbovenop)
  const thin = (a, max) => { if (a.length / 3 <= max) return a; const st = Math.ceil(a.length / 3 / max), r = []; for (let k = 0; k < a.length; k += 3 * st) r.push(a[k], a[k + 1], a[k + 2]); return r; };
  for (const L of F.legs) {
    const fb = ctx.bone('Foot' + L.sd), all2 = thin(bodyPoints(ctx, ['voeten'], null), 900), mine = thin(bodyPoints(ctx, ['voeten'], ['Foot' + L.sd]), 60), other = thin(bodyPoints(ctx, ['voeten'], ['Foot' + (L.sd === 'L' ? 'R' : 'L')]), 60), fpts = [];
    const nearest = (q, list) => { let d = 81; for (let k = 0; k < list.length; k += 3) { const x = q[0] - list[k], y = q[1] - list[k + 1], z = q[2] - list[k + 2], s = x * x + y * y + z * z; if (s < d) d = s; } return d; }; // kwadraat: alleen om te vergelijken (#1613)
    for (let k = 0; k < all2.length; k += 3) { const q = [all2[k], all2[k + 1], all2[k + 2]]; if (q[1] <= 0.105 && nearest(q, mine) <= nearest(q, other)) fpts.push(...q); }
    if (fpts.length < 30 || (hide && hide.feet)) continue;   // een schoen bedekt de hele voet
    let cx = 0, cz = 0, m = fpts.length / 3, ymin = 9, ymax = -9;
    for (let k = 0; k < fpts.length; k += 3) { cx += fpts[k]; cz += fpts[k + 2]; ymin = Math.min(ymin, fpts[k + 1]); ymax = Math.max(ymax, fpts[k + 1]); }
    cx /= m; cz /= m;
    let sxx = 0, sxz = 0, szz = 0;
    for (let k = 0; k < fpts.length; k += 3) { const dx = fpts[k] - cx, dz = fpts[k + 2] - cz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
    const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz); let ax = [Math.cos(ang), 0, Math.sin(ang)];
    if (ax[0] < 0) ax = mul(ax, -1);
    let lo = 9, hi = -9;
    for (let k = 0; k < fpts.length; k += 3) { const d = (fpts[k] - cx) * ax[0] + (fpts[k + 2] - cz) * ax[2]; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    if (yoke) { footShape(B, L, ax, Math.min(0.265, Math.max(0.2, hi - lo)), legEnd[L.sd] || 0.04, o.level, skin, fb.i); continue; }
    const fr = o.level ? [0, 0.3, 0.65, 1] : [0, 1], nn = o.level ? 6 : 5;
    const sts = fr.map((f) => { const d = lo + (hi - lo) * f, c0 = [cx + ax[0] * d, (ymin + ymax) / 2, cz + ax[2] * d], sl = sliceOf(fpts, c0, ax, nn, (hi - lo) / fr.length * 0.7 + 0.01, 0.04, 0.16); return { ...sl, a: ax }; });
    tube(B, sts.map((st) => ({ pts: ringPts(st, -0.004).map((q) => [q[0], Math.max(0.014, q[1]), q[2]]), c: st.c, color: skin, bone: [fb.i, -1, 0] })), null, { capTop: true, capBottom: true });
  }
  return B;
}

// De straal van de romp vanaf de oorsprong op hoogte y in richting ang (0 = voor, +pi/2 = links = +z in deze assen), voor de vlakken van outfitdetail.js die op de
// stof van het volume moeten liggen: dezelfde doorsneden als de kleding zelf (torsoField), als veelhoek met de straal vanuit de oorsprong.
const polyCache = new WeakMap();
export function bodySurface(ctx, n = 24) {
  const F = frameOf(ctx), grid = torsoField(ctx, F, n);
  return (y, ang) => {
    let i = clamp(Math.floor((y - grid[0].y) / 0.04), 0, grid.length - 2);
    const t = clamp((y - grid[i].y) / 0.04, 0, 1), A = grid[i], Bq = grid[i + 1], poly = [];
    for (let k = 0; k < n; k++) {
      const th = (k / n) * TAU, r = A.r[k] + (Bq.r[k] - A.r[k]) * t, cx = A.c[0] + (Bq.c[0] - A.c[0]) * t, cz = A.c[2] + (Bq.c[2] - A.c[2]) * t;
      poly.push([cx + Math.cos(th) * r, cz - Math.sin(th) * r]);
    }
    const dx = Math.cos(ang), dz = Math.sin(ang);
    let best = 0;
    for (let k = 0; k < n; k++) {
      const p = poly[k], q = poly[(k + 1) % n], ex = q[0] - p[0], ez = q[1] - p[1], den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const tt = (p[0] * ez - p[1] * ex) / den, u = (p[0] * dz - p[1] * dx) / den;
      if (tt > 0 && u >= -1e-9 && u <= 1 + 1e-9 && tt > best) best = tt;
    }
    return best;
  };
}

// ------------------------------------------------------------------------------------------------ het register
const BUILD = { basis: baseBody, torso: torsoGarment, broek: bottomGarment, rok: skirtGarment, schoen: shoeGarment, hoed: hatGarment, sjaal: scarfGarment, tas: bagGarment, bril: glassesGarment, handschoen: gloveGarment, schort: apronGarment };
export function buildVolume(model, ctx, params = {}, level = 1) {
  const f = BUILD[model];
  if (!f) return null;
  const B = f(ctx, params || {}, level < -1 ? -2 : level < 0 ? -1 : level === 0 ? 0 : 1);
  return { id: model, pos: B.pos, col: B.col, bone: B.bone, bone2: B.bone2, w2: B.w2, hid: B.hid, idx: B.idx, tris: B.idx.length / 3 };
}
