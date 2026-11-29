// De randen van je percelen op de minikaart en de grote kaart (percelen-29-11, melding eigenaar: "Op de mini-map zie je de randen van je percelen niet").
// Puur: geen DOM, geen THREE, geen klok, geen opslag (scripts/parceloutline_test.mjs). De omtrek is de echte vorm uit bezit-vormen.json (parcelindex.shapeOf);
// zonder vorm (de index of de vormen zijn nog niet geladen, of het perceel is te klein voor een vorm) geen rand: er komt nooit een verzonnen rechthoek (#1092).
//   - collectOutlines: de omtrekken van je eigen percelen (eigen kleur) en van de claims van medespelers (hun kleur), eenmaal per versie van het bezit gemaakt;
//   - outlineSegments(outlines, view): de lijnstukken die bij dit zoomniveau en deze plek in beeld zijn, met een detailniveau per zoom (hoekpunten die dichter
//     dan MIN_STEP_PX bij elkaar liggen vervallen; een perceel dat kleiner is dan MIN_BOX_PX wordt een vast vierkantje, zodat het bij elke zoom zichtbaar blijft);
//   - drawOutlines: tekent die lijnstukken met een donkere onderlijn en de kleur erbovenop; eigen rand doorgetrokken, andermans rand gestreept (vorm naast kleur).
// Samen spelen: de rand van je eigen percelen staat in jouw kleur, de rand van een medespeler in zijn kleur en gestreept; wat niemand heeft staat er niet.
export const MIN_STEP_PX = 2.5;        // hoekpunten dichter dan dit (in schermpixels) vervallen
export const MIN_BOX_PX = 7;           // een perceel dat op de kaart kleiner is dan dit wordt een vierkantje van deze maat
export const MAX_OUTLINES = 400;       // hoogstens zoveel randen per beeld (de dichtstbijzijnde)
const SHAPE_STEP_M = 5;                // de stap van bezit-vormen.json: het fijnste detail

const finite = (q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]);

// De omtrekken van wat van jou is en van de claims van medespelers. bezit: uit bezit.js ({ parcels }); index: { parcels } uit parcelindex.js met shapeOf;
// claims: [{ id, name, color }]. Eigen kleur: die van je eigen claim in een sessie (dat is je spelerskleur), anders ownColor.
export function collectOutlines({ bezit, index = null, claims = [], ownColor = null } = {}) {
  const out = [];
  if (!bezit || !bezit.parcels || !index || !index.parcels || !index.parcels.shapeOf) return { outlines: out, ownColor };
  const own = bezit.parcels;
  let mine = ownColor;
  for (const cl of claims) if (cl && own[cl.id] && cl.color) { mine = cl.color; break; }
  const add = (id, state, color, name) => {
    const pts = index.parcels.shapeOf(id);
    if (!pts || pts.length < 3 || !pts.every(finite)) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    out.push({ id, state, color, name: name || '', pts, x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, lods: new Map() });
  };
  for (const id of Object.keys(own)) { const r = own[id]; if (r && !r.lg && (r.c || r.a)) add(id, 'own', mine, ''); }   // de hand-gezette percelen (lg) hebben geen echte omtrek
  for (const cl of claims) if (cl && typeof cl.id === 'string' && !own[cl.id] && index.parcels.byId && index.parcels.byId(cl.id)) add(cl.id, 'claimed', cl.color || null, cl.name);
  return { outlines: out, ownColor: mine };
}

// Hoekpunten dichter dan minStep (m) bij het vorige behouden punt vervallen; een ring houdt altijd minstens drie punten.
export function simplifyRing(pts, minStep) {
  if (!(minStep > SHAPE_STEP_M * 1.01) || pts.length <= 3) return pts;
  const out = [pts[0]];
  let last = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const q = pts[i];
    if (Math.hypot(q[0] - last[0], q[1] - last[1]) >= minStep) { out.push(q); last = q; }
  }
  if (out.length < 3) return [pts[0], pts[Math.floor(pts.length / 3)], pts[Math.floor((2 * pts.length) / 3)]];
  return out;
}
const lodOf = (o, minStep) => {
  const level = minStep <= SHAPE_STEP_M * 1.01 ? 0 : Math.ceil(Math.log2(minStep / SHAPE_STEP_M));
  let p = o.lods.get(level);
  if (!p) { p = simplifyRing(o.pts, SHAPE_STEP_M * 2 ** level); o.lods.set(level, p); }
  return p;
};

// De lijnstukken in beeld. view: { x, y, r (m, de halve zijde van wat zichtbaar is rond (x, y)), scale (schermpixels per meter) }.
// -> { runs: [{ id, state, color, segs: [ax, ay, bx, by, ...] }], segments, parcels }, hoogstens MAX_OUTLINES randen, dichtstbijzijnde eerst.
export function outlineSegments(outlines, view, { max = MAX_OUTLINES } = {}) {
  const res = { runs: [], segments: 0, parcels: 0 };
  if (!outlines || !outlines.length || !view || !(view.scale > 0) || !Number.isFinite(view.x) || !Number.isFinite(view.y)) return res;
  const r = view.r, boxM = MIN_BOX_PX / view.scale, minStep = MIN_STEP_PX / view.scale;
  const seen = [];
  for (const o of outlines) {
    if (o.x1 < view.x - r || o.x0 > view.x + r || o.y1 < view.y - r || o.y0 > view.y + r) continue;
    seen.push(o);
  }
  if (seen.length > max) seen.sort((a, b) => Math.hypot(a.cx - view.x, a.cy - view.y) - Math.hypot(b.cx - view.x, b.cy - view.y)).length = max;
  for (const o of seen) {
    let segs;
    if (Math.max(o.x1 - o.x0, o.y1 - o.y0) < boxM) {   // te klein voor een omtrek: een vierkantje op zijn plek
      const h = boxM / 2;
      segs = [o.cx - h, o.cy - h, o.cx + h, o.cy - h, o.cx + h, o.cy - h, o.cx + h, o.cy + h, o.cx + h, o.cy + h, o.cx - h, o.cy + h, o.cx - h, o.cy + h, o.cx - h, o.cy - h];
    } else {
      const p = lodOf(o, minStep);
      segs = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        if (Math.max(a[0], b[0]) < view.x - r || Math.min(a[0], b[0]) > view.x + r || Math.max(a[1], b[1]) < view.y - r || Math.min(a[1], b[1]) > view.y + r) continue;   // dit stuk ligt buiten beeld
        segs.push(a[0], a[1], b[0], b[1]);
      }
    }
    if (!segs.length) continue;
    res.runs.push({ id: o.id, state: o.state, color: o.color, segs });
    res.segments += segs.length / 4;
    res.parcels++;
  }
  return res;
}

// Tekent de lijnstukken. toScreen(x, y, out) vult out met [sx, sy] (hud_panel: toScreen.into, mapview: zijn eigen afbeelding); colors: { own, claimed, casing }.
// De breedte volgt de kaart (width in schermpixels), de onderlijn houdt de rand leesbaar op elk land. Eigen rand effen, andermans rand gestreept.
export function drawOutlines(ctx, result, toScreen, { width = 2, own = '#3fc97a', claimed = '#e0a030', casing = 'rgba(20,28,22,0.55)' } = {}) {
  if (!result || !result.runs.length) return 0;
  const xy = [0, 0];
  let n = 0;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const pass of [0, 1]) {
    for (const run of result.runs) {
      const claimedRun = run.state === 'claimed';
      ctx.setLineDash(pass === 1 && claimedRun ? [width * 2.6, width * 1.8] : []);
      ctx.lineWidth = pass === 0 ? width + 2 : width;
      ctx.strokeStyle = pass === 0 ? casing : (run.color || (claimedRun ? claimed : own));
      ctx.beginPath();
      const s = run.segs;
      for (let i = 0; i < s.length; i += 4) {
        toScreen(s[i], s[i + 1], xy); ctx.moveTo(xy[0], xy[1]);
        toScreen(s[i + 2], s[i + 3], xy); ctx.lineTo(xy[0], xy[1]);
        if (pass === 1) n++;
      }
      ctx.stroke();
    }
  }
  ctx.restore();
  return n;
}
