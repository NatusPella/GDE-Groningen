import { HC, G_PLAIN, G_BRICK, G_GLASS, G_METAL, G_LIT, G_TILE, edgesOf, insetRing, wallShell, parapet, slab, balconies, entrance, plant, mast, skylights, farRing, longestEdge, pickFront, courses } from './herosteden_kit.js';
import { band } from './herokit.js';
import { awnings, roofDeck } from './herosteden_kit.js';
import { isPitched, addRoof } from './herosteden_roof.js';
import { simplifyRing } from './herosteden_ortho.js';

// Hero-steden: the generic ring building (docs/LANDMARKS-HERO-STEDEN.md). One generator for every building of the group files: the
// walls of the real (rectilinear) outline in up to three height levels, a flat roof deck with parapet, then the group's own extras
// (balconies, entrance, roof furniture, silos ...). `look` is DATA (what the street view showed: material, colours, rhythm of the
// bays, entrance, roof); the group files only hold the shapes. The roof plane stays at the real height `h` (BAG).

// default look, overridden per building in herosteden_look.js
export const BASE_LOOK = {
  floors: 3, ground: 3.4, plinth: 0.6, parapet: 0.9, wall: HC.brick, group: G_BRICK, band: HC.stone, plinthColor: HC.stone,
  win: { w: 1.3, h: 1.5, sillH: 0.9, pitch: 3.0, margin: 1.2, kind: 'flat' }, gwin: null, bandEvery: 0, copingColor: HC.stone, roofColor: HC.charcoal,
};

export function lookFor(d, look) { return { ...BASE_LOOK, ...look, win: { ...BASE_LOOK.win, ...((look && look.win) || {}) } }; }

// the generator: ctx passed to extras = { E, d, L, H, wallTop, B, levels }
export function* ringBuild(B, d, look, extras) {
  const L = lookFor(d, look), H = isPitched(d.roof) && d.roofPlan ? d.roof.ridge : L.roofAt === 'hmax' ? d.hmax : d.h;
  const ring = B.hero || d.local.length <= 24 ? d.local : simplifyRing(d.local, L.l1Tol ?? 2.5, 4); // the mass level: a coarser outline
  const E = edgesOf(ring);
  const pitched = isPitched(d.roof) && !!d.roofPlan; // a real pitched roof (3D BAG): the walls end at its eaves, the wings carry it up to the ridge
  const top = pitched ? d.roof.eave : L.mainH ?? (L.roofAt === 'hmax' ? d.hmax : H); // the top of the main volume (a theatre's fly tower, a hall's lantern rise above it: the group's extras)
  const wallTop = top - L.parapet;
  // window budget: a building with more bays than `maxWin` gets wider bays (the triangle budget of the hero level, ~80 triangles a window)
  const bays = E.edges.reduce((s, e) => s + (e.len - e.a0 < (B.hero ? (L.minWin ?? 2.4) : (L.l1MinWin ?? 4.5)) ? 0 : Math.max(1, Math.floor((e.len - e.a0 - L.win.margin) / L.win.pitch))), 0);
  const estWin = bays * Math.max(1, L.floors - 1 + (L.gwin ? 1 : 0.5));
  const budgetK = Math.max(1, estWin / (L.maxWin ?? 420));
  const coarse = B.hero ? Math.sqrt(budgetK) : Math.max(1.9, Math.sqrt(estWin / 190)); // the mass level: wider bays, fewer windows (~190 windows)
  const upperH = wallTop - L.ground - L.plinth;
  const nUp = Math.max(1, L.floors - 1);
  const mk = (win, floors) => { const fl = B.hero ? floors : Math.max(1, Math.ceil(floors / 2)); return { ...win, w: win.w, h: Math.min(win.h * (B.hero ? 1 : 1.4), (upperH / Math.max(1, fl)) - 0.5), pitch: win.pitch * coarse, floors: fl, color: L.wall, ...(win.spec || {}) }; };
  const levels = [];
  if (L.clerestory) { // a hall: a plain wall and a ribbon of high windows under the roof
    const cy = wallTop - L.clerestory - 0.3;
    levels.push({ y0: 0, y1: cy, spec: { plain: true, color: L.wall, ribs: L.cladding } });
    levels.push({ y0: cy, y1: wallTop, spec: { w: L.win.pitch * coarse * 0.8, h: L.clerestory - 0.3, sillH: 0.15, pitch: L.win.pitch * coarse, floors: 1, color: L.wall, margin: 0.6, kind: 'flat' } });
  } else if (L.ground > 0.5 && L.floors > 1) {
    levels.push({ y0: 0, y1: L.ground + L.plinth, spec: L.gwin === 'plain' ? { plain: true, color: L.wall } : L.gwin ? { ...L.gwin, pitch: (L.gwin.pitch || 4) * coarse, floors: 1, color: L.gwin.color ?? L.wall, kind: 'flat' } : mk({ ...L.win, h: Math.min(L.win.h + 0.6, L.ground - 0.6) }, 1) });
    levels.push({ y0: L.ground + L.plinth, y1: wallTop, spec: L.upperPlain ? { plain: true, color: L.upperPlain.color, ribs: L.upperPlain.ribs } : mk(L.win, nUp) });
  } else levels.push({ y0: 0, y1: wallTop, spec: mk(L.win, L.floors) });
  yield* wallShell(B, E, levels, { color: L.wall, group: L.group, plinth: L.plinth, stone: L.plinthColor, ledge: B.hero && L.bandEvery ? L.band : null, minWin: B.hero ? (L.minWin ?? 2.4) : Math.max(L.l1MinWin ?? 4.5, L.minWin ?? 0) });
  if (B.hero && L.awnings) for (const e of E.edges) if (e.len > 6) awnings(B, e.F, e.a0 + 0.5, e.len - 0.5, L.ground + L.plinth - 0.5, L.awnings);
  yield;
  // floor bands: a ledge at every `bandEvery`-th floor line (hero)
  if (B.hero && L.bandEvery) {
    const fh = upperH / nUp;
    for (const e of E.edges) if (e.len - e.a0 > 0.3) for (let k = L.bandEvery; k < nUp; k += L.bandEvery) band(B, e.F, e.a0, e.len, L.ground + L.plinth + k * fh - 0.07, L.ground + L.plinth + k * fh + 0.07, 0.08, L.band);
  }
  // roof deck and parapet
  roofDeck(B, E, wallTop - 0.3, 0.35, L.roofColor);
  parapet(B, E, wallTop, L.parapet, { color: L.parapetColor ?? L.wall, group: L.group, coping: L.copingColor });
  const wings = pitched ? addRoof(B, d, top, L.roofTile ?? (L.group === 1 ? HC.tile : 0x6d7378), L.group === 1 ? G_TILE : G_PLAIN) : 0;
  yield;
  if (extras) yield* extras(B, { E, d, L, H, wallTop, levels, upperH, nUp, pitch: L.win.pitch * coarse, pitched: wings > 0 });
}

export function farOf(d, look) {
  return function* far(B) { const L = lookFor(d, look); yield* farRing(B, d.local, d.h, { color: L.wall, group: L.group }); };
}
export { pickFront, HC, G_TILE, G_PLAIN, G_BRICK, G_GLASS, G_METAL, G_LIT, plant, mast, skylights, balconies, entrance, longestEdge, courses, band };
