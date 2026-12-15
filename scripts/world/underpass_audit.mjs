// Onderdoorgangen en viaducten (bug "Europaweg: je kunt niet onder de weg door, dan kom je bovenop"):
// elke plek waar een weg boven een andere weg loopt (dek, brug, oprit over een straat) en elke vlakke brug
// waaronder een straat door loopt, op de gebouwde kaart.
//   node scripts/world/underpass_audit.mjs [--strict] [--list]     (game/world of GAME_WORLD; zonder: SKIP)
//
// Per kruising (bovenweg, onderweg, plek van 30 m) meet dit, op het hoogtemodel dat het spel zelf gebruikt (map.elev):
//   vrije hoogte   onderkant dek min hoogte van de onderweg; te laag voor een voetganger of fiets: FREE_MIN_PATH, voor een
//                  auto: FREE_MIN_CAR (de eis van de wegklasse zelf, roadprofile.js CLEARANCE, is ruimer: dat is de ontwerpwens)
//   hoogtekeuze    wie op de onderweg staat (zijn hoogte en laag) blijft er op: surfaceAt geeft niet het dek erboven ("bovenop")
//   begaanbaar     op de onderweg staat geen muur of keerwand van het dek in de weg (resolveElevWalls)
//   leuning        vlakke bruggen (zonder profiel, bridgerails.js): de leuning laat de loopvlakte van de straat eronder open
// De zuivere regels (clearanceUnder, crossingFindings) staan los van de kaart, zodat een test ze met een proefkaart voedt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../node3d.mjs';
import { DECK_T, surfaceAt, resolveElevWalls, ribbonAt, surfaceHalfWidth } from '../../game/js/elevation.js';
import { closestPointOnSegment } from '../../game/js/util.js';
import { nodeKey } from '../../game/js/roadprofile.js';
import { worldDir } from '../lib/worldlocator.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export { worldDir };
export const heeftWereld = () => fs.existsSync(path.join(worldDir(), 'index.json'));

// de loopvlakte moet een mens (1,8 m) en een auto (2,0 m) erdoor laten, met een hand lucht
export const FREE_MIN_PATH = 2.3;
export const FREE_MIN_CAR = 2.5;
// hoogtekeuze: zoveel mag het antwoord hoger zijn dan de onderweg (een helling onder de voeten) voor het "bovenop" heet
export const UP_TOL = 0.45;
const MIN_ABOVE = 0.7;   // een weg telt als boven een andere als hij minstens zoveel hoger ligt (onderkant dek inbegrepen komt in de vrije hoogte)
const STEP = 3;          // m tussen twee metingen langs de bovenweg
const CELL = 30;         // kruisingen binnen een vak van 30 m tussen dezelfde twee wegen tellen als één plek

export const isPath = (r) => !!r && (r.cat === 'foot' || r.cat === 'cycle' || r.cat === 'path' || r.type === 'steps');
export const freeMinFor = (lower) => (isPath(lower) ? FREE_MIN_PATH : FREE_MIN_CAR);

// Vrije hoogte onder een dek: de hoogte van de bovenweg min de dikte van het dek min de hoogte van de onderweg.
export const clearanceUnder = (zUpper, zLower) => zUpper - DECK_T - zLower;

// Zuivere beoordeling van één kruising: { clearance, stays, wall, lower } -> lijst met bevindingen ('laag' | 'bovenop' | 'muur').
export function crossingFindings(c) {
  const out = [];
  if (c.clearance < freeMinFor(c.lower)) out.push('laag');
  if (!c.stays) out.push('bovenop');
  if (c.wall) out.push('muur');
  return out;
}

// is dit stuk van een opgehoogde weg echt een dek boven de grond (een brug of een oprit die over een straat loopt), geen aarden dijk?
function isOverPiece(s, t) {
  if (s.deck) return true;
  if (!s.pieces) return false;
  const p = s.pieces[Math.min(s.pieces.length - 1, Math.floor(t * s.pieces.length))];
  return !!(p && p.over);
}

// Twee wegen die een hoekpunt delen lopen in elkaar over (een afrit naast zijn rijbaan, een samenvoeging): dat is geen kruising.
const _nodes = new WeakMap();
const nodesOf = (r) => { let k = _nodes.get(r); if (!k) _nodes.set(r, k = new Set((r.pts || []).map(nodeKey))); return k; };
export function joined(a, b) {
  const A = nodesOf(a);
  for (const k of nodesOf(b)) if (A.has(k)) return true;
  return false;
}

const nameOf = (r) => (r && (r.name || r.ref || r.type)) || '?';

// De onderwegen op (x, y) die minstens MIN_ABOVE onder zUpper liggen: straten op maaiveld en lagere opgehoogde wegen.
function lowerSurfaces(elev, x, y, zUpper, upperRoad) {
  const out = [];
  const flat = elev.flatGrid && elev.flatGrid.at(x, y);
  if (flat) for (const f of flat) {
    if (f.r === upperRoad) continue;
    if (closestPointOnSegment(x, y, f.ax, f.ay, f.bx, f.by).dist2 < f.hs * f.hs && zUpper - 0 >= MIN_ABOVE) out.push({ r: f.r, z: 0, seg: null });
  }
  const list = elev.grid.at(x, y);
  if (list) for (const s of list) {
    if (s.rail || s.r === upperRoad || s.covered) continue;
    const cp = closestPointOnSegment(x, y, s.ax, s.ay, s.bx, s.by);
    if (cp.dist2 > s.hs * s.hs) continue;
    const z = s.za + (s.zb - s.za) * cp.t;
    if (z <= zUpper - MIN_ABOVE && Math.abs(z) < zUpper) out.push({ r: s.r, z, seg: s });
  }
  return out;
}

// Alle kruisingen op map.elev: [{ upper, lower, x, y, zUpper, zLower, clearance, stays, wall, findings }] (per paar en vak de slechtste meting).
export function auditRaisedCrossings(map) {
  const elev = map.elev;
  const found = new Map();
  if (!elev || !elev.has) return [];
  for (const s of elev.segs) {
    if (s.rail || s.covered) continue;
    if (Math.max(s.za, s.zb) < MIN_ABOVE) continue;
    for (let d = 0; d <= s.len; d += STEP) {
      const t = d / s.len;
      const x = s.ax + (s.bx - s.ax) * t, y = s.ay + (s.by - s.ay) * t, zU = s.za + (s.zb - s.za) * t;
      if (zU < MIN_ABOVE || !isOverPiece(s, t)) continue;
      for (const low of lowerSurfaces(elev, x, y, zU, s.r)) {
        if (joined(s.r, low.r)) continue;
        const clearance = clearanceUnder(zU, low.z);
        // wie op de onderweg staat: hoogte en laag van die onderweg
        const st = { z: low.z, ribbon: low.z > 0.3 ? ribbonAt(elev, x, y, low.z) : null };
        surfaceAt(elev, x, y, st, null, null);
        const stays = st.z - low.z <= UP_TOL;
        const wall = !!resolveElevWalls(elev, x, y, low.z, 0.3);
        const key = `${nameOf(s.r)}|${nameOf(low.r)}|${Math.round(x / CELL)},${Math.round(y / CELL)}`;
        const row = { upper: s.r, lower: low.r, x: Math.round(x), y: Math.round(y), zUpper: +zU.toFixed(2), zLower: +low.z.toFixed(2), clearance: +clearance.toFixed(2), stays, wall };
        row.findings = crossingFindings({ clearance, stays, wall, lower: low.r });
        const cur = found.get(key);
        if (!cur) { found.set(key, row); continue; }
        // de slechtste meting van de plek: een bevinding wint van geen, anders de laagste vrije hoogte
        if (row.findings.length > cur.findings.length || (row.findings.length === cur.findings.length && row.clearance < cur.clearance)) found.set(key, row);
        else { cur.stays = cur.stays && stays; cur.wall = cur.wall || wall; }
      }
    }
  }
  return [...found.values()];
}

// Vlakke bruggen (zonder profiel, met leuning) waar een straat op maaiveld onderdoor loopt: tel de loopcellen van die straat
// (dwars over zijn hele loopvlak, 14 m aan weerszijden van de bruglijn) waar de leuning de voetganger tegenhoudt.
function segCross(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? { t, u } : null;
}
export async function auditFlatBridges(map, { roadsOf }) {
  const { resolveRailings, hasRailings } = await import('../../game/js/bridgerails.js');
  const rows = [];
  for (const B of roadsOf.filter((r) => hasRailings(r))) {
    for (const O of map.roadsNear(B.pts[0][0], B.pts[0][1], Math.max(60, Math.hypot(B.pts[B.pts.length - 1][0] - B.pts[0][0], B.pts[B.pts.length - 1][1] - B.pts[0][1]) + 30))) {
      if (O === B || O.bridge || O.tunnel || (O.z && O.z.some((v) => Math.abs(v) > 0.3))) continue;
      for (let i = 0; i < B.pts.length - 1; i++) for (let j = 0; j < O.pts.length - 1; j++) {
        const h = segCross(B.pts[i], B.pts[i + 1], O.pts[j], O.pts[j + 1]);
        if (!h) continue;
        const dx = O.pts[j + 1][0] - O.pts[j][0], dy = O.pts[j + 1][1] - O.pts[j][1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, hs = surfaceHalfWidth(O);
        const x = O.pts[j][0] + dx * h.u, y = O.pts[j][1] + dy * h.u;
        let blocked = 0, cells = 0;
        // Gevelsmalling (F4a) knipt een straat in stukken met een eigen breedte: een cel telt alleen als hij op het echte
        // loopvlak ligt van een stuk van deze straat, niet in de breedte van het ene stuk naast het smallere volgende.
        const pieces = map.roadsNear(x, y, 22).filter((q) => q !== B && !q.bridge && !q.tunnel && !(q.z && q.z.some((v) => Math.abs(v) > 0.3)) && (q === O || (q.name && q.name === O.name && q.cat === O.cat)));
        const onSurface = (px, py) => pieces.some((q) => { const hq = surfaceHalfWidth(q) - 0.4; for (let k = 0; k < q.pts.length - 1; k++) if (closestPointOnSegment(px, py, q.pts[k][0], q.pts[k][1], q.pts[k + 1][0], q.pts[k + 1][1]).dist2 <= hq * hq) return true; return false; });
        for (let s = -14; s <= 14; s += 0.5) for (let o = -hs + 0.4; o <= hs - 0.4; o += 0.5) {
          const px = x + ux * s - uy * o, py = y + uy * s + ux * o;
          if (map.inWaterRaw && map.inWaterRaw(px, py)) continue;
          if (!onSurface(px, py)) continue;
          cells++;
          const p = resolveRailings(px, py, 0.35, map);
          if (Math.hypot(p[0] - px, p[1] - py) > 0.02) blocked++;
        }
        rows.push({ bridge: B, lower: O, x: Math.round(x), y: Math.round(y), blocked, cells, movable: B.movable || '' });
      }
    }
  }
  return rows;
}

// De gebouwde wereld (stad; de provincie hoort bij de tegels die het spel zelf streamt) als GameMap-achtig object.
export async function laadWereld() {
  const dir = worldDir();
  const S = await import('../../game/js/tilestore.js');
  const TW = await import('../../game/js/tileworld.js');
  const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(path.join(dir, f))))) : undefined) });
  const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false });
  const { gridItems } = await import('../../game/js/spatialgrid.js');
  return { map: T.world, roads: [...gridItems(T.world.roadGrid)] };
}

// Samenvatting voor het rapport en de test.
export function summarize(rows) {
  const by = (f) => rows.filter((r) => r.findings.includes(f));
  const crossings = rows.length;
  const viaducts = new Set(rows.map((r) => nameOf(r.upper)));
  return {
    crossings, viaducts: viaducts.size,
    minClearance: rows.length ? Math.min(...rows.map((r) => r.clearance)) : null,
    laag: by('laag'), bovenop: by('bovenop'), muur: by('muur'),
  };
}

const show = (r) => `${nameOf(r.upper)} (z ${r.zUpper}) over ${nameOf(r.lower)} (z ${r.zLower}) bij ${r.x},${r.y}: vrij ${r.clearance} m${r.stays ? '' : ', hoogtekeuze springt omhoog'}${r.wall ? ', muur' : ''}`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!heeftWereld()) { console.log(`SKIP underpass_audit: geen gebouwde wereld in ${worldDir()}`); process.exit(0); }
  const strict = process.argv.includes('--strict'), list = process.argv.includes('--list');
  const { map, roads } = await laadWereld();
  const rows = auditRaisedCrossings(map);
  const S = summarize(rows);
  console.log(`Kruisingen met een dek boven een weg: ${S.crossings} (${S.viaducts} bovenwegen), laagste vrije hoogte ${S.minClearance} m`);
  console.log(`  te laag: ${S.laag.length}, hoogtekeuze springt omhoog: ${S.bovenop.length}, muur op de onderweg: ${S.muur.length}`);
  for (const r of [...S.laag, ...S.bovenop, ...S.muur]) if (list || r.findings.length) console.log('  - ' + show(r) + ` [${r.findings.join(',')}]`);
  const flat = await auditFlatBridges(map, { roadsOf: roads });
  const bad = flat.filter((f) => f.blocked > 0);
  console.log(`Vlakke bruggen met een straat eronder: ${flat.length} kruisingen, leuning houdt de voetganger tegen bij ${bad.length}`);
  for (const f of bad) console.log(`  - ${nameOf(f.bridge)}${f.movable ? ' (' + f.movable + ')' : ''} over ${nameOf(f.lower)} bij ${f.x},${f.y}: ${f.blocked} van ${f.cells} loopcellen dicht`);
  if (strict && (S.bovenop.length || S.muur.length || bad.length)) process.exit(1);
}
