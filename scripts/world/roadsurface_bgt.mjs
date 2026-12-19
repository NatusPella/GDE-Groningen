// De verharding per weg uit de BGT (#1168): het wegdeel onder de as van een weg zegt of hij gesloten verhard is (asfalt, beton),
// open verhard (klinkers, tegels) of half verhard / onverhard (grind, zand). Tot nu toe koos het spel het wegdek met een hash van de
// plek (roadsurface.js roadSurface); een rij met `srf` krijgt nu het echte. De kleur van klinkers (rood of grijs) staat alleen in de
// BGT-plus-velden van de bulkdownload (gebakken klinkers, betonstraatstenen); zonder die velden blijft hij de keuze van het spel.
// Waarom niet uit de luchtfoto: gemeten op de 58 stadstegels ligt de mediane helderheid van hoofdwegen (asfalt, p50 147) en
// woonstraten (vaak klinkers, p50 147) gelijk, en rode fietspaden verschillen op 1 m per pixel nauwelijks van grijs (r - g ~ -2):
// een fotoregel zou meer fout dan goed doen (docs/GROND-REALISME.md).
// Deterministisch: de hele polylijn wordt bemonsterd tegen de BGT-uittreksels van de tegels waar elk monster in ligt, dus elke
// tegel die de weg raakt, geeft hem hetzelfde wegdek.
import { pointInPolygon } from '../../game/js/polygon.js';
import { tileIndexX, tileIndexY, tileKey } from '../../game/js/gdt.js';
import { readBgt } from './bgt_fetch.mjs';

const STEP = 2;          // m tussen monsters langs de as
const MIN_SAMPLES = 5;   // minder monsters in een wegdeel: geen oordeel
const MIN_AGREE = 0.6;   // het meest voorkomende voorkomen moet minstens dit deel hebben

// BGT 'fysiek voorkomen' -> soort verharding
export function pavingOf(v) {
  if (!v) return null;
  if (v.startsWith('gesloten verharding')) return 'closed';
  if (v.startsWith('open verharding')) return 'open';
  if (v.startsWith('half verhard') || v.startsWith('onverhard')) return 'loose';
  return null;
}

// BGT-plus 'fysiek voorkomen' (alleen in de bulkdownload, bgt_bulk.mjs) -> de kleur van klinkers: gebakken klinkers zijn rood,
// betonstraatstenen grijs; anders null (dan kiest het spel)
export function brickTone(pv) {
  if (!pv) return null;
  if (pv.startsWith('gebakken klinkers')) return 'red';
  if (pv.startsWith('betonstraatstenen') || pv.startsWith('betonelement') || pv.startsWith('sierbestrating')) return 'grey';
  return null;
}

// verharding + weg -> een sleutel van SURFACES in roadsurface.js ('klinker': rood of grijs kiest het spel), of null
export function surfaceFor(paving, cat, tone = null) {
  if (!paving || cat === 'major') return null;
  if (paving === 'loose') return 'gravel';
  if (paving === 'open') return cat === 'foot' || cat === 'cycle' ? 'tiles' : tone === 'red' ? 'klinker_red' : tone === 'grey' ? 'klinker_grey' : 'klinker';
  if (cat === 'cycle') return null; // gesloten fietspad: het rode fietspadasfalt van het spel
  return 'asphalt';
}

// Een opzoeker van het wegdeel op een punt: (x, y) -> { f, v } of null. Leest per tegel het uittreksel één keer.
export function bgtLookup(collection = 'wegdeel', read = readBgt) {
  const tiles = new Map();
  const featuresOf = (key) => {
    if (!tiles.has(key)) {
      const d = read(collection, key);
      const list = d ? d.features.map((f) => {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const ring of f.p) for (const [x, y] of ring) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
        return { ...f, b: [x0, y0, x1, y1] };
      }) : null;
      tiles.set(key, list);
    }
    return tiles.get(key);
  };
  const at = (x, y) => {
    const list = featuresOf(tileKey(tileIndexX(x), tileIndexY(y)));
    if (!list) return undefined; // geen uittreksel voor deze tegel
    for (const f of list) {
      if (x < f.b[0] || x > f.b[2] || y < f.b[1] || y > f.b[3]) continue;
      if (f.p.some((ring) => pointInPolygon(x, y, ring))) return f;
    }
    return null;
  };
  return at;
}

// Het wegdek van een weg (rij uit de ROADS-sectie), of null zonder oordeel.
export function roadSurfaceFromBgt(row, at) {
  if (!row || !row.pts || row.cat === 'major' || row.bridge || row.tunnel) return null;
  const votes = new Map(), tones = new Map();
  let n = 0;
  for (let k = 0; k + 1 < row.pts.length; k++) {
    const [ax, ay] = row.pts[k], [bx, by] = row.pts[k + 1], L = Math.hypot(bx - ax, by - ay);
    for (let s = STEP / 2; s < L; s += STEP) {
      const f = at(ax + ((bx - ax) * s) / L, ay + ((by - ay) * s) / L);
      if (f === undefined) return null; // een stuk zonder BGT: niet half oordelen
      const p = f && pavingOf(f.v);
      if (!p) continue;
      votes.set(p, (votes.get(p) || 0) + 1); n++;
      const t = p === 'open' && brickTone(f.pv);
      if (t) tones.set(t, (tones.get(t) || 0) + 1);
    }
  }
  if (n < MIN_SAMPLES) return null;
  const [best, count] = [...votes].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  if (count / n < MIN_AGREE) return null;
  const tone = [...tones].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  return surfaceFor(best, row.cat, tone && tone[1] / count >= MIN_AGREE ? tone[0] : null);
}
