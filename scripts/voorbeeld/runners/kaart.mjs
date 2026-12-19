// Runner (cwd = uitgepakte v077-k-kaart): rendert de nieuwe kaart met de echte kaartmodules (kaartmodel, maptiers, activitytypes,
// activityshapes, fogmask) op vijf zoomniveaus en vijf vaste plekken, met mist (fog of war), als SVG. Geen beeld uit het spel.
import { bron, schrijf } from './lib.mjs';
const T = await bron('game/js/activitytypes.js');
const S = await bron('game/js/activityshapes.js');
const M = await bron('game/js/maptiers.js');
const FG = await bron('game/js/fogmask.js');
const KM = await bron('scripts/lib/kaartmodel.mjs');
const { SCREEN, ZOOMS, PX_PER_M_AT_1 } = KM;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const PLEKKEN = [
  { id: 'binnenstad', naam: 'Binnenstad (Grote Markt)', x: 0, y: 0 },
  { id: 'paddepoel', naam: 'Paddepoel (wijk)', x: -1634, y: -1030 },
  { id: 'dorp', naam: 'Bedum (dorp)', x: 2533, y: -8892 },
  { id: 'platteland', naam: 'Garmerwolde (platteland)', x: 6285, y: -3616 },
  { id: 'ring', naam: 'Ring Zuid (de ring)', x: -1612, y: 3644 },
];
const TYPE = Object.fromEntries(T.ACTIVITY_TYPES.map((t) => [t.id, t]));

function mistVoor(p) {
  const mask = FG.createFogMask();
  FG.revealCircle(mask, p.x, p.y, 700);
  // een eerder gereden stuk richting het stadscentrum en een uitkijkpunt verderop
  const dx = -p.x, dy = -p.y, len = Math.hypot(dx, dy) || 1;
  for (let k = 1; k <= 18; k++) FG.revealCircle(mask, p.x + dx / len * k * 320, p.y + dy / len * k * 320, 240);
  FG.revealCircle(mask, p.x + 9000, p.y + 2500, 1800);
  // eerder bezochte uitkijkpunten en een gekochte streekkaart: het land rondom het stadscentrum en twee verdere stukken
  FG.revealCircle(mask, 0, 0, FG.MAP_BUY_R);
  FG.revealCircle(mask, -9000, -6000, FG.VIEWPOINT_R);
  FG.revealCircle(mask, 12000, 8000, FG.VIEWPOINT_R);
  FG.revealCircle(mask, p.x + 3500, p.y - 3000, FG.VIEWPOINT_R);
  return mask;
}

function scherm(p, zid, metMist) {
  const zoom = ZOOMS[zid], tier = M.TIERS[M.tierIndex(zoom)];
  const mask = metMist ? mistVoor(p) : null;
  const fog = mask ? (x, y) => !FG.isRevealed(mask, x, y) : () => false;
  const sel = KM.screenModel(p, zoom, 'nieuw', { fog });
  const { w, h } = SCREEN, sc = PX_PER_M_AT_1 * zoom;
  let lijn = '', pins = '', labels = '', n = 0;
  for (const c of sel) {
    const [x0, y0, x1, y1] = c.box.map((v) => Math.round(v * 10) / 10);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (c.lijn) { lijn += `<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>`; continue; }
    if (c.id === 'speler') { pins += `<circle cx="${cx}" cy="${cy}" r="13" fill="#f9c80e" stroke="#1d1b17" stroke-width="3"/>`; continue; }
    n++;
    if (c.soort === 'pin') {
      const t = TYPE[c.type] || TYPE.winkel, kleur = t.fam ? T.familyColor(t.fam) : '#e8e6de', open = t.shape === 'ruit-open';
      pins += `<path d="${S.shapePath(t.shape, 11, cx, cy)}" fill="${open ? 'none' : kleur}" stroke="${open ? kleur : '#14161a'}" stroke-width="${open ? 3 : 1.6}" stroke-linejoin="round"/>`;
    } else if (c.soort === 'label') {
      labels += `<text x="${cx}" y="${cy + c.px * 0.35}" font-size="${c.px}">${esc(c.text)}</text>`;
    }
  }
  // mist: cellen van 40 px, rij voor rij als runs
  let nevel = '';
  if (mask) {
    const C = 40, GW = Math.ceil(w / C), GH = Math.ceil(h / C);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const wx = p.x + ((i + 0.5) * C - w / 2) / sc, wy = p.y + ((j + 0.5) * C - h / 2) / sc;
      if (FG.isRevealed(mask, wx, wy)) continue;
      let k = i;
      while (k + 1 < GW && !FG.isRevealed(mask, p.x + ((k + 1.5) * C - w / 2) / sc, wy)) k++;
      nevel += `<rect x="${i * C}" y="${j * C}" width="${(k - i + 1) * C}" height="${C}"/>`;
      i = k;
    }
  }
  const id = `${p.id}-${zid}-${metMist ? 'm' : 'z'}`;
  const svg = `<svg class="vb-kaart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Kaart ${esc(p.naam)}, niveau ${esc(tier.naam)}"><rect width="${w}" height="${h}" fill="#3d5a45"/><g fill="#c9c2b0" fill-opacity=".7">${lijn}</g>${nevel ? `<defs><filter id="z${id}"><feGaussianBlur stdDeviation="10"/></filter></defs><g fill="#14161a" fill-opacity=".82" filter="url(#z${id})">${nevel}</g>` : ''}<g stroke-linejoin="round" font-family="Arial,sans-serif" font-weight="700" text-anchor="middle" fill="#f0ede4" stroke="#14161a" stroke-width="4" paint-order="stroke">${labels}</g>${pins}</svg>`;
  return { id, svg, n, tier: tier.naam, zoom };
}

const schermen = [];
for (const p of PLEKKEN) for (const zid of Object.keys(ZOOMS)) schermen.push({ plek: p.naam, plekId: p.id, zid, ...scherm(p, zid, true) });
for (const zid of Object.keys(ZOOMS)) schermen.push({ plek: PLEKKEN[0].naam + ', zonder mist', plekId: 'binnenstad-open', zid, ...scherm(PLEKKEN[0], zid, false) });

// legenda: de veertien activiteitentypen met vorm en kleur
const legenda = T.ACTIVITY_TYPES.map((t) => {
  const kleur = t.fam ? T.familyColor(t.fam) : '#e8e6de', open = t.shape === 'ruit-open';
  return { id: t.id, label: t.label || t.id, fam: T.FAMILY_LABEL[t.fam] || '', shape: t.shape, kleur, svg: `<svg width="40" height="40" viewBox="0 0 44 44"><path d="${S.shapePath(t.shape, 15, 22, 22)}" fill="${open ? 'none' : kleur}" stroke="${open ? kleur : '#14161a'}" stroke-width="${open ? 3.5 : 1.8}" stroke-linejoin="round"/></svg>` };
});
schrijf({ plekken: PLEKKEN.map((p) => ({ id: p.id, naam: p.naam })), niveaus: M.TIERS.map((t, i) => ({ id: t.id, naam: t.naam, zoom: Object.values(ZOOMS)[i] })), schermen, legenda });
