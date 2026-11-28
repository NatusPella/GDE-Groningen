// De zitplekken in de interieurs (#1400): dezelfde ankers als waar de mensen van het pand op zitten (interioractivity.js anchorsOf: stoel,
// kruk, bank, kerkbank, bankje), met dezelfde bezetting (stage.taken). Een wandelaar van het pand pakt dus nooit de stoel waar jij op zit,
// en jij pakt nooit de stoel waar al iemand zit. De recepten van de interieurs veranderen niet: dit leest alleen de ankers.
// Pure koppeling (geen three.js): de lijst levende interieurs komt van interiors.js (liveInteriorList), de rest is meetkunde.
import { makeStage } from './interioractivity.js';
import { walkGrid, reachable, footprint } from './interiorlayout.js';
import { toWorld, dirToWorld } from './interiorframe.js';
import { SEAT_H, MAX_SPAN, anyBodySittingAt } from './sitspots.js';

const KIND = { chair: 'chair', stool: 'stool', bench: 'bench', sofa: 'sofa', pew: 'pew' };

// Het looppad en de ankers van dit levende interieur, als ze er nog niet zijn (addNpcs in interiors.js maakt dezelfde, met `if (!ls.grid)`).
function ensureStage(ls) {
  if (!ls || !ls.plan || !ls.plan.layout) return null;
  if (!ls.grid) { ls.grid = walkGrid(ls.plan.layout); ls.reach = reachable(ls.plan.layout, ls.grid); ls.stage = makeStage(ls.plan.layout, ls.grid, ls.reach); }
  return ls.stage || null;
}

// De zitplekken van één levend interieur binnen r van (x, y). ls = { plan, ground, stage?, walk? } zoals interiors.js ze bewaart.
export function interiorSeatsOf(ls, x, y, r, ctx = null) {
  const st = ensureStage(ls);
  if (!st || !st.anchors) return [];
  const f = ls.plan.frame, out = [];
  for (const a of st.anchors.seat) {
    const it = a.item;
    if (!it || !KIND[it.type] || !a.ap) continue;
    const [sx, sy] = toWorld(f, a.u, a.v);
    if (Math.abs(sx - x) > r || Math.abs(sy - y) > r) continue;
    const [wx, wy] = dirToWorld(f, a.hu, a.hv);
    const [apx, apy] = toWorld(f, a.ap.u, a.ap.v);
    const kind = KIND[it.type];
    // een lange zitplek (kerkbank, bank): je zit waar je bij staat; de breedte loopt dwars op de kijkrichting
    const fp = footprint(it), width = Math.abs(a.hu) > 0 ? fp.sv : fp.su;
    const [ax, ay] = dirToWorld(f, -a.hv, a.hu);
    const span = Math.min(MAX_SPAN, Math.max(0, width / 2 - 0.35));
    out.push({
      id: `i:${ls.b && ls.b.id != null ? ls.b.id : Math.round(f.ox) + '_' + Math.round(f.oy)}:${a.key}`, kind, x: sx, y: sy, angle: Math.atan2(wy, wx), h: SEAT_H[kind], ap: { x: apx, y: apy }, span, ax, ay,
      // de bezetting van het pand zelf: een wandelaar die er zit of heen loopt, of een speler die hier zit
      taken: (w) => {
        const v = st.taken.get(a.key);
        if (v == null) return false;
        if (typeof v === 'string' && v.startsWith('speler') && !(w && anyBodySittingAt(w, sx, sy))) { st.taken.delete(a.key); return false; } // niemand zit er meer (een gast viel weg)
        return true;
      },
      claim: () => { st.taken.set(a.key, 'speler'); },
      release: () => { if (st.taken.get(a.key) === 'speler') st.taken.delete(a.key); },
      holder: () => null,
      // opstaan: een plek die de wandeling van het pand vrij vindt (binnen is de aanloop van het anker al gecontroleerd)
      free: (px, py) => { const r = ls.walk ? ls.walk.resolve(px, py, 0.3) : null; return r === true || (Array.isArray(r) && Math.hypot(r[0] - px, r[1] - py) < 0.05); },
    });
  }
  return out;
}

// Voor sitspots.registerSeatProvider: alle levende interieurs; wie op de bovenverdieping staat, kan geen zitplek beneden pakken.
export function interiorSeatProvider(liveList) {
  return (x, y, r, ctx) => {
    const out = [];
    const gz = ctx && ctx.b && Number.isFinite(ctx.b.gz) ? ctx.b.gz : null;
    for (const ls of liveList()) {
      const f = ls.plan.frame;
      if (Math.hypot(f.ox - x, f.oy - y) > 40) continue; // een hal is hoogstens 26 m breed
      if (gz != null && Number.isFinite(ls.ground) && gz - ls.ground > 1.5) continue; // op de verdieping
      out.push(...interiorSeatsOf(ls, x, y, r, ctx));
    }
    return out;
  };
}
