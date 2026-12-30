// Straatmeubilair en bomen van de gemeente Groningen (open data, CC BY 4.0) als compact tegelbestand en de samenvoeging in de stad.
// Alleen objectlocaties en soort/type: geen personen of adressen. Build-only (de wereldbouw leest het bestand, het spel niet).
//   data:    godot/data-src/city/stadsmeubilair_groningen.json.gz (scripts/world/build_stadsmeubilair.mjs uit de WFS-lagen van maps.groningen.nl)
//   gebruik: stad_na.mjs tidyCity roept mergeGemeente aan; docs/ECHTE-DATA-STAD.md heeft de bouwcommando's.
// Tegelindeling: sleutel = tileKey (RD-kilometer), posities als gehele decimeters vanaf de tegelhoek (gdt.js tileOrigin).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { tileIndexOf, tileOrigin, tileKey, tileFromKey } from '../../game/js/gdt.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DATA_FILE = path.join(ROOT, 'godot/data-src/city/stadsmeubilair_groningen.json.gz');

// Latijnse geslachtsnaam -> boomsoort van het spel (greenery.js SPECIES-id). Wat het spel (nog) niet kent valt terug via SOORT_TERUGVAL.
export const GENUS_SOORT = {
  quercus: 'eik', tilia: 'linde', platanus: 'plataan', fagus: 'beuk', carpinus: 'beuk', fraxinus: 'es', acer: 'esdoorn',
  aesculus: 'kastanje', castanea: 'kastanje', juglans: 'kastanje', populus: 'populier', salix: 'wilg', betula: 'berk', corylus: 'berk',
  pinus: 'den', picea: 'den', larix: 'den', abies: 'den', taxus: 'den', cupressus: 'den', chamaecyparis: 'den', thuja: 'den',
  juniperus: 'den', pseudotsuga: 'den', metasequoia: 'den', sequoiadendron: 'den', sequoia: 'den', cedrus: 'den', taxodium: 'den', ginkgo: 'es',
  prunus: 'kers', alnus: 'els', ulmus: 'es', robinia: 'es', liquidambar: 'esdoorn', gleditsia: 'es', catalpa: 'es', sophora: 'es',
  ailanthus: 'es', celtis: 'es', zelkova: 'es', liriodendron: 'es', paulownia: 'es', koelreuteria: 'es', morus: 'es',
  malus: 'fruitboom', pyrus: 'fruitboom', crataegus: 'fruitboom', sorbus: 'fruitboom', mespilus: 'fruitboom', cydonia: 'fruitboom', amelanchier: 'fruitboom', cornus: 'fruitboom',
};
// soorten die later in greenery.js komen (v077-g-bomen: els, knotwilg, fruitboom) en hun terugval als de wereld ze nog niet heeft
export const SOORT_TERUGVAL = { els: 'berk', knotwilg: 'wilg', fruitboom: 'kers' };
export const BEKENDE_SOORTEN = ['linde', 'plataan', 'eik', 'beuk', 'es', 'esdoorn', 'kastanje', 'populier', 'wilg', 'berk', 'den', 'kers', 'els', 'knotwilg', 'fruitboom'];

// soort-id voor een boom: knotwilg als de Nederlandse naam dat zegt, anders het geslacht, anders de linde
export function soortVoor(latijn, nl = '') {
  const naam = String(nl || '').toLowerCase();
  const genus = String(latijn || '').trim().toLowerCase().replace(/^×\s*/, '').split(/\s+/)[0];
  if (genus === 'salix' && /knot/.test(naam)) return 'knotwilg';
  if (GENUS_SOORT[genus]) return GENUS_SOORT[genus];
  if (/linde/.test(naam)) return 'linde';
  if (/eik/.test(naam)) return 'eik';
  if (/els\b/.test(naam)) return 'els';
  if (/wilg/.test(naam)) return 'wilg';
  if (/berk/.test(naam)) return 'berk';
  if (/esdoorn/.test(naam)) return 'esdoorn';
  if (/\bes\b/.test(naam)) return 'es';
  if (/den\b|spar|lariks|conifeer|ceder|taxus/.test(naam)) return 'den';
  return 'linde';
}

// hoogteklasse van de gemeente -> decimeters (het midden van de klasse); onbekend = 0 (het spel kiest dan de soortregel)
export function hoogteDm(klasse) {
  const s = String(klasse || '').toLowerCase();
  if (!s || s === 'null') return 0;
  if (/en hoger/.test(s)) return 260;
  const m = s.match(/(\d+)\s*tot\s*(\d+)/);
  if (m) return Math.round(((+m[1] + +m[2]) / 2) * 10);
  const t = s.match(/tot\s*(\d+)/);
  if (t) return Math.round((+t[1] * 0.75) * 10);
  return 0;
}

// speelplek-soort van de gemeente (ASSETTYPE) -> 0 bank, 1 speeltoestel, 2 balspel (basket, doel, pannaveld), 3 fitness, 4 tafeltennis; null = niet getekend
export function speelCode(type) {
  const t = String(type || '');
  if (/^6\.3b/.test(t)) return 0;
  if (/^[12](\.|\s|$)/.test(t)) return 1;
  if (/^6\.2[bce]/.test(t)) return 2;
  if (/^4\.6/.test(t) || /^4\.4/.test(t)) return 3;
  if (/^6\.2f/.test(t)) return 4;
  return null;
}
export const FRACTIE = { RESTAFVAL: 0, GLAS: 1, PAPIER: 2, TEXTIEL: 3 };
export const FRACTIE_NAAM = ['restafval', 'glas', 'papier', 'textiel'];
export const SPEEL_NAAM = ['bank', 'speeltoestel', 'balspel', 'fitness', 'tafeltennis'];

const r1 = (v) => Math.round(v * 10) / 10;
export function loadData(file = DATA_FILE) { return JSON.parse(zlib.gunzipSync(fs.readFileSync(file))); }

// de rijen van het bestand in spelcoordinaten (m): { trees: [[x,y,sp,hdm,flags,jaar]], lamps: [[x,y,type]], ... }
// sp is de index in de SPECIES van de wereld die het bouwt (greenery.js); idx(id) geeft hem, null = onbekende soort valt op de terugval
export function decode(data, idx = null) {
  const out = { trees: [], lamps: [], shelters: [], containers: [], play: [], charge: [], fountains: [], bridges: [], signals: [] };
  const soorten = data.soorten || [];
  const sp = soorten.map((id) => {
    if (!idx) return -1;
    const v = idx(id);
    return v !== undefined && v !== null ? v : idx(SOORT_TERUGVAL[id] || 'linde');
  });
  for (const [key, t] of Object.entries(data.tegels || {})) {
    const [i, j] = tileFromKey(key);
    const [ox, oy] = tileOrigin(i, j);
    const P = (a, k, step) => ({ x: r1(ox + a[k] / 10), y: r1(oy + a[k + 1] / 10) });
    for (let k = 0; t.b && k < t.b.length; k += 5) { const p = P(t.b, k); out.trees.push([p.x, p.y, idx ? sp[t.b[k + 2]] : t.b[k + 2], t.b[k + 3], 0, t.b[k + 4] ? 1900 + t.b[k + 4] : 0]); }
    for (let k = 0; t.l && k < t.l.length; k += 3) { const p = P(t.l, k); out.lamps.push([p.x, p.y, t.l[k + 2]]); }
    for (let k = 0; t.a && k < t.a.length; k += 2) { const p = P(t.a, k); out.shelters.push([p.x, p.y]); }
    for (let k = 0; t.c && k < t.c.length; k += 3) { const p = P(t.c, k); out.containers.push([p.x, p.y, t.c[k + 2]]); }
    for (let k = 0; t.s && k < t.s.length; k += 3) { const p = P(t.s, k); out.play.push([p.x, p.y, t.s[k + 2]]); }
    for (let k = 0; t.p && k < t.p.length; k += 2) { const p = P(t.p, k); out.charge.push([p.x, p.y]); }
    for (let k = 0; t.f && k < t.f.length; k += 2) { const p = P(t.f, k); out.fountains.push([p.x, p.y]); }
    for (let k = 0; t.g && k < t.g.length; k += 3) { const p = P(t.g, k); out.bridges.push([p.x, p.y, t.g[k + 2]]); }
    for (let k = 0; t.v && k < t.v.length; k += 3) { const p = P(t.v, k); out.signals.push([p.x, p.y, t.v[k + 2]]); }
  }
  return out;
}

// De rijen die de kaart kent: furniture { k, pts, v?, gem: 1 } (streetfurniture.js: bench, bin, shelter, lamp; speeltoestel en laadpaal tekent de detaillaag, streetfurniture3d.js detailSteps).
export function furnitureRows(d) {
  const rows = [];
  for (const [x, y, type] of d.lamps) rows.push({ k: 'lamp', pts: [[x, y]], ...(type === 1 ? { v: 'brug' } : null), gem: 1 });
  for (const [x, y] of d.shelters) rows.push({ k: 'shelter', pts: [[x, y]], gem: 1 });
  for (const [x, y, f] of d.containers) rows.push({ k: 'bin', pts: [[x, y]], v: FRACTIE_NAAM[f], gem: 1 });
  for (const [x, y, c] of d.play) { if (c === 0) rows.push({ k: 'bench', pts: [[x, y]], gem: 1 }); else if (c === 1) rows.push({ k: 'speeltoestel', pts: [[x, y]], gem: 1 }); }
  for (const [x, y] of d.charge) rows.push({ k: 'laadpaal', pts: [[x, y]], gem: 1 });
  return rows;
}

// ---- samenvoegen met wat de stad al heeft (OSM-bomen en -meubilair) ----
const key2 = (x, y) => Math.floor(x / 2) + ',' + Math.floor(y / 2);
function gridOfPoints(list, at) {
  const g = new Map();
  for (const o of list) { const [x, y] = at(o); const k = key2(x, y); (g.get(k) || g.set(k, []).get(k)).push(o); }
  return g;
}
function nearest(g, x, y, r, at, pred = () => true) {
  let best = null, bd = r;
  const n = Math.ceil(r / 2);
  const cx = Math.floor(x / 2), cy = Math.floor(y / 2);
  for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) for (const o of g.get(cx + dx + ',' + (cy + dy)) || []) {
    if (!pred(o)) continue;
    const [ox, oy] = at(o); const d = Math.hypot(ox - x, oy - y);
    if (d <= bd) { bd = d; best = o; }
  }
  return best;
}
export const DEDUP_M = 2;      // binnen 2 m is het hetzelfde object (opdracht eigenaar)
export const FILL_CLEAR_M = 4; // een bos- of parkvulboom (vlag fill) binnen 4 m van een echte gemeenteboom vervalt: de echte boom staat er

// Voegt de gemeente-rijen bij de stadsdata (muteert data.trees en data.furniture). ok(x, y, soort) is het plaatsingsfilter (niet in een gebouw, rijbaan
// of water; stad_na.mjs geeft het mee), idx de soortindex van de wereld.
export function mergeGemeente(data, gem, { ok = () => true, fillFlag = 1 } = {}) {
  const st = { trees: 0, treesDupOsm: 0, treesRejected: 0, fillDropped: 0, furniture: 0, furnitureDup: 0, furnitureRejected: 0 };
  data.furniture = data.furniture || [];
  // bomen: eerst afwijzen wat niet kan, dan vervangt de gemeenteboom de OSM-boom binnen 2 m (de gemeente heeft soort en hoogte)
  const keep = [];
  for (const t of gem.trees) { if (ok(t[0], t[1], 'tree')) keep.push(t); else st.treesRejected++; }
  const tg = gridOfPoints(keep, (t) => [t[0], t[1]]);
  const before = data.trees.length;
  data.trees = data.trees.filter((t) => {
    const near = nearest(tg, t[0], t[1], (t[4] & fillFlag) ? FILL_CLEAR_M : DEDUP_M, (o) => [o[0], o[1]]);
    if (!near) return true;
    if (t[4] & fillFlag) st.fillDropped++; else st.treesDupOsm++;
    return false;
  });
  for (const t of keep) data.trees.push([t[0], t[1], t[2], t[3], 0]);
  st.trees = keep.length;
  void before;
  // meubilair: dezelfde soort binnen 2 m = hetzelfde object, de OSM-rij blijft (die heeft eigen kenmerken)
  const fg = gridOfPoints(data.furniture.filter((m) => m.pts && m.pts.length === 1), (m) => m.pts[0]);
  for (const row of furnitureRows(gem)) {
    const [x, y] = row.pts[0];
    if (nearest(fg, x, y, DEDUP_M, (m) => m.pts[0], (m) => m.k === row.k)) { st.furnitureDup++; continue; }
    if (!ok(x, y, row.k)) { st.furnitureRejected++; continue; }
    data.furniture.push(row);
    st.furniture++;
  }
  return st;
}

export { tileIndexOf, tileKey };

// ---- plaatsingsfilter: niet in een gebouw, rijbaan of water ----
const segD = (x, y, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
  return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
};
// ligt de weg bij (x, y) meer dan 3 m boven of onder het maaiveld (viaduct boven de paal)? Zoals de audit in furniture.mjs
const hoog = (x, y, r, i) => {
  if (!r.z) return false;
  const a = r.pts[i], b = r.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1e-9)));
  return Math.abs(r.z[i] + (r.z[i + 1] - r.z[i]) * t) > 3;
};
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const CELL = 32;
function gridOf(list, boundsOf, margin = 0) {
  const g = new Map();
  for (const o of list) {
    const [x0, y0, x1, y1] = boundsOf(o);
    for (let cx = Math.floor((x0 - margin) / CELL); cx <= Math.floor((x1 + margin) / CELL); cx++) for (let cy = Math.floor((y0 - margin) / CELL); cy <= Math.floor((y1 + margin) / CELL); cy++) {
      const k = cx + ',' + cy; (g.get(k) || g.set(k, []).get(k)).push(o);
    }
  }
  return { at: (x, y) => g.get(Math.floor(x / CELL) + ',' + Math.floor(y / CELL)) || [] };
}
const bnds = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { if (p[0] < a) a = p[0]; if (p[1] < b) b = p[1]; if (p[0] > c) c = p[0]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };

// roads: [{ pts, width, cat }], buildings: [{ pts }], water: een index met inWater(x, y) (waterindex.js createWaterIndex). Geeft ok(x, y, soort) en reden(x, y, soort).
// Een auto-weg telt tot de rand van het wegdek (de helft van de breedte minus 1 m verkeersruimte: de OSM-hartlijn en de gedachte breedte zijn niet nauwkeuriger); een voet- of fietspad alleen op zijn hartlijn (0,5 m): een
// boom naast een pad staat gewoon, en een pad dat de OSM een meter te ver trekt kost geen echte boom. Een paal, bak of bank (soort anders dan 'tree') mag
// niet op een rijbaan of fietspad staan (#463).
export function maakPlaatsingsfilter({ roads = [], buildings = [], water = null, marge = 1 }) {
  const rg = gridOf(roads, (r) => bnds(r.pts), 8);
  const bg = gridOf(buildings, (b) => bnds(b.pts), 1);
  const reden = (x, y, soort) => {
    if (water && water.inWater(x, y)) return 'water';
    for (const b of bg.at(x, y)) if (inPoly(x, y, b.pts)) return 'gebouw';
    // palen, bakken en banken (#463): niets vasts op een rijbaan of fietspad, ook niet op een brugdek; dezelfde maat als de audit (furniture.mjs)
    const paal = !!soort && soort !== 'tree';
    for (const r of rg.at(x, y)) {
      const streng = paal && r.cat !== 'foot';
      const pad = r.cat === 'foot' || r.cat === 'cycle' || r.cat === 'track';
      if ((r.tunnel || r.bridge) && !streng) continue; // een paal in een tunnel of op een brugdek staat in het spel gewoon op het pad
      const hw = streng ? (r.width || 4) / 2 - 0.1 : pad ? 0.5 : Math.max(0.8, (r.width || 4) / 2 - marge);
      for (let i = 0; i < r.pts.length - 1; i++) {
        if (segD(x, y, r.pts[i], r.pts[i + 1]) < hw && !(streng && hoog(x, y, r, i))) return 'rijbaan';
      }
    }
    return null;
  };
  return { ok: (x, y, soort) => reden(x, y, soort) === null, reden };
}
