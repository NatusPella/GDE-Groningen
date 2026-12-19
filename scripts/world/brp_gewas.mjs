// Van BRP-gewas naar het gewas dat het spel kan tekenen (docs/ECHTE-WERELD-DEKKING.md, klasse landgebruik en gewassen), en de
// koppeling van de BRP-omtrekken (fetch_brp.mjs) aan de percelen van de wereld (bezit_index.mjs). Puur: geen netwerk, geen klok.
//
//   lookOfGewas(naam, categorie)        -> 'aardappelen' | 'bieten' | 'graan' | 'uien' | 'mais' | 'koolzaad' | 'gras' | 'fruit' | null
//   decodeBrp(file)                     -> [{ code, look, m2, ring: [[x, y], ...], bb: [x0, y0, x1, y1] }]
//   brpIndex(list)                      -> { at(x, y) } het BRP-perceel onder een punt (raster van 250 m)
//   cropOfParcel(index, ring, samples)  -> { look, share } het gewas met de meeste steekproefpunten binnen de omtrek, of null
//
// De gewassen buiten de lijst (bloembollen, groenten, hennep, natuur) krijgen null: daar blijft de rotatie van de streek
// (ruralarea.js) het beeld. Altijd zomer: de BRP is de stand van 15 mei, het spel toont het gewas in zijn zomerstadia.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { insideInset } from '../../game/js/parcelambience.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// de ontwikkelingsdata van fetch_brp.mjs (gitignored, nooit door het spel opgehaald)
export const BRP_FILE = path.join(ROOT, 'data/cache/brp/brp_gewassen.json.gz');
// -> het uitgepakte bestand, of null als het er niet is (de wereldbouw werkt dan zonder echte gewassen)
export function readBrp(file = BRP_FILE) {
  if (!file || !fs.existsSync(file)) return null;
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
}

export const LOOKS = ['aardappelen', 'bieten', 'graan', 'uien', 'mais', 'koolzaad', 'gras', 'fruit'];

// Volgorde telt: de eerste regel die past wint (de "maïs" van "snijmaïs" vóór alles, "gras" pas na "graszaad" niet: graszaad is gras).
const RULES = [
  [/aardappel/i, 'aardappelen'],
  [/biet/i, 'bieten'],
  [/ma[iï]s/i, 'mais'],
  [/koolzaad|raapzaad/i, 'koolzaad'],
  [/tarwe|gerst|rogge|haver|triticale|spelt|granen|graan|boekweit/i, 'graan'],
  [/\buien\b|zaaiui|plantui|pootui|sjalot/i, 'uien'],
  [/fruit|appel|peren|kersen|pruim|noten|walnoot/i, 'fruit'],
  [/gras|raaigras|klaver|luzerne|groene braak/i, 'gras'],
];

export function lookOfGewas(naam, categorie = '') {
  const n = String(naam || '');
  for (const [re, look] of RULES) if (re.test(n)) return look;
  if (/^grasland$/i.test(String(categorie))) return 'gras';
  return null;
}

// Het bestand van fetch_brp.mjs (al uitgepakt) -> een lijst met ringen in wereldmeters.
export function decodeBrp(file) {
  const out = [];
  const gew = (file && file.gewassen) || {};
  for (const r of (file && file.rows) || []) {
    const [code, m2, d] = r;
    if (!Array.isArray(d) || d.length < 6) continue;
    const ring = [];
    let x = d[0], y = d[1], x0 = x, y0 = y, x1 = x, y1 = y;
    ring.push([x, y]);
    for (let i = 2; i + 1 < d.length; i += 2) {
      x += d[i]; y += d[i + 1];
      ring.push([x, y]);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const g = gew[code] || ['', ''];
    out.push({ code, look: lookOfGewas(g[0], g[1]), m2, ring, bb: [x0, y0, x1, y1] });
  }
  return out;
}

const CELL = 250;
const key = (cx, cy) => cx * 100003 + cy;

export function brpIndex(list) {
  const grid = new Map();
  for (const p of list) {
    for (let cx = Math.floor(p.bb[0] / CELL); cx <= Math.floor(p.bb[2] / CELL); cx++) for (let cy = Math.floor(p.bb[1] / CELL); cy <= Math.floor(p.bb[3] / CELL); cy++) {
      const k = key(cx, cy);
      let c = grid.get(k);
      if (!c) grid.set(k, (c = []));
      c.push(p);
    }
  }
  return {
    size: list.length,
    // het BRP-perceel onder (x, y), of null; bij overlap (komt in de BRP niet voor) het kleinste
    at(x, y) {
      let best = null;
      for (const p of grid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) || []) {
        if (x < p.bb[0] || x > p.bb[2] || y < p.bb[1] || y > p.bb[3]) continue;
        if (insideInset(x, y, p.ring, 0) && (!best || p.m2 < best.m2)) best = p;
      }
      return best;
    },
  };
}

// Steekproefpunten op een raster binnen de omtrek (hoogstens ~n punten, deterministisch).
export function samplePoints(ring, n = 36) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const step = Math.max(5, Math.sqrt(((x1 - x0) * (y1 - y0)) / n));
  const out = [];
  for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) if (insideInset(x, y, ring, 0)) out.push([x, y]);
  return out;
}

// Het gewas van een wereldperceel: de meeste steekproefpunten winnen. share = aandeel van de punten met dat gewas (0..1), hit = aandeel
// punten dat op een BRP-perceel viel. Minder dan MIN_HIT van de punten op de BRP (natuur, erf, een OSM-vlak dat niet meer bestaat): null.
export const MIN_HIT = 0.3;
export function cropOfParcel(index, ring, samples = samplePoints(ring)) {
  if (!samples.length) return null;
  const votes = new Map();
  let hit = 0;
  for (const [x, y] of samples) {
    const b = index.at(x, y);
    if (!b) continue;
    hit++;
    const k = b.look || '';
    votes.set(k, (votes.get(k) || 0) + 1);
  }
  if (hit / samples.length < MIN_HIT) return null;
  let best = null, bv = 0;
  for (const [k, v] of [...votes].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) if (v > bv) { bv = v; best = k; }
  return { look: best || null, share: bv / hit, hit: hit / samples.length };
}
