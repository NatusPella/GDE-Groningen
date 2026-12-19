// De parkeerdata van het spel (docs/ECHTE-DATA-PARKEREN.md): twee databestanden die scripts/world/build_parkeren.mjs maakt,
//   data/parkeren_groningen.json.gz  parkeervakken, zones, tarieven en automaten van de gemeente Groningen (CC BY 4.0)
//   data/parkeren_osm.json.gz        losse plekken, parkeerterreinen, fietsstallingen en verboden uit OpenStreetMap (ODbL)
// Het spel leest alleen deze bestanden uit zijn eigen map (location.href); niets wordt opgehaald of verstuurd.
// Puur zonder three.js en zonder kaart: parkeerdata_test.mjs keurt het met de echte bestanden. De wereld is van iedereen: elke speler
// (ook een gast) leest dezelfde bestanden en krijgt dezelfde plekken. Plekken zijn data, geen toestand.
export const GROEPEN = ['betaald', 'vergunning', 'laad', 'deelauto', 'laden', 'invalide', 'taxi', 'arts', 'kiss', 'overig', 'oprit'];
export const VORMEN = ['langs', 'haaks', 'visgraat', 'onbekend'];
// [lengte van de auto-as, breedte] per vorm, in meters (hetzelfde als scripts/world/parkeren_parse.mjs MAAT)
export const PLEK_MAAT = [[6.0, 2.0], [5.0, 2.5], [5.0, 2.5], [5.0, 2.5]];
const CEL = 256;
const EMPTY = [];

export const PARK = { ready: false, gem: null, osm: null, bgt: null, zones: EMPTY, automaten: EMPTY, terreinen: EMPTY, fiets: EMPTY, laad: EMPTY, aantal: 0 };
let terreinGrid = new Map();
let verbodGrid = new Map();
let automaatGrid = new Map();
let fietsGrid = new Map();

export const decodeGroep = (kind) => kind & 15;
export const decodeVorm = (kind) => (kind >> 4) & 3;
export const decodeMarkering = (kind) => (kind >> 6) & 1;
export const decodeInformeel = (kind) => (kind >> 8) & 1;

const push = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
const key = (cx, cy) => cx + ',' + cy;

function inPoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
    const yi = P[i + 1], yj = P[j + 1];
    if ((yi > y) !== (yj > y) && x < ((P[j] - P[i]) * (y - yi)) / (yj - yi) + P[i]) c = !c;
  }
  return c;
}

// Zet de twee gelezen JSON-objecten klaar (gem en/of osm mogen ontbreken: dan werkt het spel zonder die laag).
export function initParkeerdata(gem, osm, bgt = null) {
  PARK.ready = false;
  PARK.gem = gem || null; PARK.osm = osm || null; PARK.bgt = bgt || null;
  PARK.zones = gem && gem.zones ? gem.zones : EMPTY;
  PARK.automaten = gem && gem.automaten ? gem.automaten.map(([x, y, z, c]) => ({ x: x / 10, y: y / 10, zone: z, cent: c })) : EMPTY;
  PARK.fiets = osm && osm.fietsstallingen ? osm.fietsstallingen.map(([x, y, c]) => ({ x: x / 10, y: y / 10, cap: c })) : EMPTY;
  PARK.laad = osm && osm.laadpunten ? osm.laadpunten.map(([x, y, c]) => ({ x: x / 10, y: y / 10, cap: c })) : EMPTY;
  terreinGrid = new Map(); verbodGrid = new Map(); automaatGrid = new Map(); fietsGrid = new Map();
  for (const a of PARK.automaten) push(automaatGrid, key(Math.floor(a.x / CEL), Math.floor(a.y / CEL)), a);
  for (const a of PARK.fiets) push(fietsGrid, key(Math.floor(a.x / CEL), Math.floor(a.y / CEL)), a);
  PARK.terreinen = [];
  for (const r of (osm && osm.terreinen) || EMPTY) {
    const [x, y, type, cap, fee, maxMin, toegang, vlag, invalide, laad, om] = r;
    const t = { x: x / 10, y: y / 10, type, cap, fee, maxMin, toegang, parkRide: !!(vlag & 1), toezicht: !!(vlag & 2), overdekt: !!(vlag & 4), prive: !!(vlag & 8), invalide, laad, poly: null, r: 15 };
    if (om && om.length >= 6) {
      t.poly = []; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i + 1 < om.length; i += 2) {
        const px = t.x + om[i] / 10, py = t.y + om[i + 1] / 10;
        t.poly.push(px, py);
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      }
      t.box = [x0, y0, x1, y1];
    } else t.box = [t.x - t.r, t.y - t.r, t.x + t.r, t.y + t.r];
    PARK.terreinen.push(t);
    for (let cx = Math.floor(t.box[0] / CEL); cx <= Math.floor(t.box[2] / CEL); cx++) for (let cy = Math.floor(t.box[1] / CEL); cy <= Math.floor(t.box[3] / CEL); cy++) push(terreinGrid, key(cx, cy), t);
  }
  for (const flat of (osm && osm.verboden) || EMPTY) {
    for (let i = 0; i + 3 < flat.length; i += 2) {
      const s = [flat[i] / 10, flat[i + 1] / 10, flat[i + 2] / 10, flat[i + 3] / 10];
      for (const [px, py] of [[s[0], s[1]], [s[2], s[3]], [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2]]) push(verbodGrid, key(Math.floor(px / CEL), Math.floor(py / CEL)), s);
    }
  }
  let n = 0;
  for (const src of [gem, osm, bgt]) if (src && src.cellen) for (const v of Object.values(src.cellen)) n += v.length / 5;
  PARK.aantal = n;
  PARK.ready = !!(gem || osm || bgt);
  return PARK;
}

export async function laadParkeerdata(base) {
  const root = base || (typeof location !== 'undefined' ? location.href : 'file:///');
  const lees = async (naam) => {
    try {
      const res = await fetch(new URL('data/' + naam, root).href);
      if (!res.ok || typeof DecompressionStream === 'undefined') return null;
      return JSON.parse(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).text());
    } catch (e) { console.warn('parkeerdata niet geladen', naam, e); return null; }
  };
  const [gem, osm, bgt] = await Promise.all([lees('parkeren_groningen.json.gz'), lees('parkeren_osm.json.gz'), lees('parkeren_bgt.json.gz')]);
  return initParkeerdata(gem, osm, bgt);
}

// Alle plekken met het midden in de doos: cb(x, y, hoekRad, soort, zoneIndex, bron, volgnummer). bron 0 = gemeente, 1 = OSM, 2 = BGT.
// Geen toewijzing in de lus; de aanroeper filtert verder.
export function forEachPlek(x0, y0, x1, y1, cb) {
  if (!PARK.ready) return;
  const cx0 = Math.floor(x0 / CEL), cx1 = Math.floor((x1 - 1e-6) / CEL), cy0 = Math.floor(y0 / CEL), cy1 = Math.floor((y1 - 1e-6) / CEL);
  for (let bron = 0; bron < 3; bron++) {
    const src = bron === 0 ? PARK.gem : bron === 1 ? PARK.osm : PARK.bgt;
    if (!src || !src.cellen) continue;
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const a = src.cellen[cx + ',' + cy];
        if (!a) continue;
        for (let i = 0; i < a.length; i += 5) {
          const x = cx * CEL + a[i] / 10, y = cy * CEL + a[i + 1] / 10;
          if (x >= x0 && x < x1 && y >= y0 && y < y1) cb(x, y, (a[i + 2] * Math.PI) / 180, a[i + 3], a[i + 4], bron, ((cx * 73856093) ^ (cy * 19349663)) + i / 5);
        }
      }
    }
  }
}

// De dichtstbijzijnde plek (van de gemeente of OSM) binnen r meter: { x, y, soort, zone, bron, d } of null (een gedeeld object: niet bewaren).
const _best = { x: 0, y: 0, soort: 0, zone: -1, bron: 0, d: 0 };
export function plekNabij(x, y, r = 3) {
  let bd = r * r, hit = false;
  forEachPlek(x - r, y - r, x + r, y + r, (px, py, a, soort, zone, bron) => {
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bd) { bd = d; hit = true; _best.x = px; _best.y = py; _best.soort = soort; _best.zone = zone; _best.bron = bron; }
  });
  if (!hit) return null;
  _best.d = Math.sqrt(bd);
  return _best;
}

// De zone (betaald parkeren) rond een punt: de zone van de dichtstbijzijnde vak van de gemeente binnen r meter, of null.
export function zoneNabij(x, y, r = 25) {
  if (!PARK.gem) return null;
  let bd = r * r, zi = -1;
  forEachPlek(x - r, y - r, x + r, y + r, (px, py, a, soort, zone, bron) => {
    if (bron !== 0 || zone < 0) return;
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bd) { bd = d; zi = zone; }
  });
  return zi >= 0 ? PARK.zones[zi] : null;
}

// Het parkeerterrein (OSM) waar een punt in ligt, of null.
export function terreinOp(x, y) {
  const a = terreinGrid.get(key(Math.floor(x / CEL), Math.floor(y / CEL)));
  if (!a) return null;
  let best = null;
  for (const t of a) {
    if (x < t.box[0] || x > t.box[2] || y < t.box[1] || y > t.box[3]) continue;
    if (t.poly ? inPoly(x, y, t.poly) : Math.hypot(x - t.x, y - t.y) < t.r) { if (!best || t.poly) best = t; }
  }
  return best;
}

// Ligt dit punt binnen r meter van een weg waar langs niet geparkeerd mag worden (parking:both=no)?
export function verbodNabij(x, y, r = 6) {
  const a = verbodGrid.get(key(Math.floor(x / CEL), Math.floor(y / CEL)));
  if (!a) return false;
  const r2 = r * r;
  for (const s of a) {
    const dx = s[2] - s[0], dy = s[3] - s[1], l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / l2)) : 0;
    if ((x - s[0] - t * dx) ** 2 + (y - s[1] - t * dy) ** 2 < r2) return true;
  }
  return false;
}

// De dichtstbijzijnde parkeerautomaat van de gemeente binnen r meter, of null.
export function automaatNabij(x, y, r = 40) {
  let best = null, bd = r * r;
  const cx = Math.floor(x / CEL), cy = Math.floor(y / CEL);
  for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) {
    const a = automaatGrid.get(key(i, j));
    if (!a) continue;
    for (const m of a) { const d = (m.x - x) ** 2 + (m.y - y) ** 2; if (d < bd) { bd = d; best = m; } }
  }
  return best;
}

export function fietsstallingNabij(x, y, r = 30) {
  let best = null, bd = r * r;
  const cx = Math.floor(x / CEL), cy = Math.floor(y / CEL);
  for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) {
    const a = fietsGrid.get(key(i, j));
    if (!a) continue;
    for (const m of a) { const d = (m.x - x) ** 2 + (m.y - y) ** 2; if (d < bd) { bd = d; best = m; } }
  }
  return best;
}

// De parkeerautomaten van de gemeente met het punt in de doos [x0, x1) x [y0, y1): voor de straatmeubilairlaag (streetdetail.js zet er een Parkeerpaal op).
export function automatenIn(x0, y0, x1, y1) {
  const out = [];
  for (let cx = Math.floor(x0 / CEL); cx <= Math.floor((x1 - 1e-6) / CEL); cx++) for (let cy = Math.floor(y0 / CEL); cy <= Math.floor((y1 - 1e-6) / CEL); cy++) {
    const a = automaatGrid.get(key(cx, cy));
    if (a) for (const m of a) if (m.x >= x0 && m.x < x1 && m.y >= y0 && m.y < y1) out.push(m);
  }
  return out;
}
