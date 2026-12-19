// Bouwt de parkeerdata van het spel uit de ruwe bronnen (ontwikkeltijd; het spel leest alleen het resultaat):
//   game/data/parkeren_groningen.json.gz  de parkeervakken, zones, tarieven en automaten van de gemeente Groningen (CC BY 4.0)
//   game/data/parkeren_osm.json.gz        de losse plekken, parkeerterreinen, fietsstallingen en verboden uit OpenStreetMap (ODbL)
//   ophalen: node scripts/world/fetch_parkeren.mjs <cachemap>  en  data/cache/venv/Scripts/python.exe scripts/world/parkeren_osm.py
//   bouwen:  node scripts/world/build_parkeren.mjs <cachemap> [--osm=data/parkeren_osm_raw.json.gz] [--uit=game/data]
// Posities RD -> spelkader (rdnew.js, y naar het zuiden); plekken per cel van 256 m als decimeters vanaf de celhoek.
// Een plek is [dx, dy, hoek (graden 0..179, de as van de auto), soort, zone-index of -1]; soort = groep + 16 * vorm + 64 * markering + 256 * informeel.
// Geen kentekens, geen namen, geen personen: alleen plek, vorm en regel.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { rdToWorld, wgsToWorld } from '../../game/js/rdnew.js';
import { parseTarief, parseMaxTijd, parseTijden, parseDagMax, zoneKlasse, GROEPEN, GROEP_VAN, SOORTEN, SOORT_VAN, MAAT } from './parkeren_parse.mjs';

export const CEL = 256;
const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const opt = (n, d) => (args.find((a) => a.startsWith('--' + n + '=')) || '').split('=')[1] || d;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const uitDir = path.resolve(opt('uit', path.join(root, 'game/data')));
const osmRaw = path.resolve(opt('osm', path.join(root, 'data/parkeren_osm_raw.json.gz')));

// ---- meetkunde (puur, ook voor de test) ----
export function shoelace(P) { let a = 0; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; a += x0 * y1 - x1 * y0; } return Math.abs(a) / 2; }
export function inPoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
  }
  return c;
}
// de kleinste omsluitende rechthoek (langs de richting van een zijde): { ang, cx, cy, L (langs ang), W (dwars) }
export function minRect(P) {
  let best = null;
  for (let i = 0; i < P.length; i++) {
    const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length];
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 0.2) continue;
    const ux = dx / len, uy = dy / len;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of P) { const a = x * ux + y * uy, b = -x * uy + y * ux; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area) best = { area, ux, uy, a0, a1, b0, b1 };
  }
  if (!best) return null;
  const { ux, uy, a0, a1, b0, b1 } = best;
  const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
  return { ang: Math.atan2(uy, ux), cx: ca * ux - cb * uy, cy: ca * uy + cb * ux, L: a1 - a0, W: b1 - b0 };
}
// Plekken in een vlak: een rij of een raster van plekken van `bay` = [lengte van de auto-as, breedte], met de auto-as langs de lange of de korte zijde.
// Geeft [{ x, y, ang }] (ang in radialen, de as van de auto). Altijd minstens een plek als het vlak groot genoeg is.
export function plekkenIn(P, soort) {
  const r = minRect(P);
  if (!r) return [];
  const [depth, wid] = MAAT[soort] || MAAT.onbekend;
  const A = shoelace(P), bayA = depth * wid;
  const opties = [];
  for (const carAlong of [true, false]) {
    const along = carAlong ? r.L : r.W, across = carAlong ? r.W : r.L;
    const nA = Math.max(1, Math.round(along / depth)), nB = Math.max(1, Math.round(across / wid));
    opties.push({ carAlong, nA, nB, fout: Math.abs(nA * nB * bayA - A) + (carAlong === (soort === 'langs') ? 0 : bayA * 0.4) });
  }
  opties.sort((a, b) => a.fout - b.fout);
  const o = opties[0];
  const aAng = o.carAlong ? r.ang : r.ang + Math.PI / 2; // de as van de auto
  const ux = Math.cos(aAng), uy = Math.sin(aAng), vx = -uy, vy = ux;
  const along = o.carAlong ? r.L : r.W, across = o.carAlong ? r.W : r.L;
  const out = [];
  for (let i = 0; i < o.nA; i++) {
    for (let j = 0; j < o.nB; j++) {
      const a = (i + 0.5) / o.nA * along - along / 2, b = (j + 0.5) / o.nB * across - across / 2;
      const x = r.cx + a * ux + b * vx, y = r.cy + a * uy + b * vy;
      if (o.nA * o.nB === 1 || inPoly(x, y, P)) out.push({ x, y, ang: aAng });
    }
  }
  if (!out.length) out.push({ x: r.cx, y: r.cy, ang: aAng });
  return out.slice(0, 80);
}

const cellOf = (x, y) => [Math.floor(x / CEL), Math.floor(y / CEL)];
const graden = (a) => ((Math.round((a * 180) / Math.PI) % 180) + 180) % 180;
function zetPlek(cellen, x, y, ang, soort, zone) {
  const [cx, cy] = cellOf(x, y);
  const k = cx + ',' + cy;
  (cellen[k] || (cellen[k] = [])).push(Math.round((x - cx * CEL) * 10), Math.round((y - cy * CEL) * 10), graden(ang), soort, zone);
}

export function bouwGemeente(feats) {
  const { vakken, zones: zoneFeats, automaten, schil } = feats;
  const zones = [], zoneIdx = new Map();
  for (const f of zoneFeats) {
    const p = f.properties;
    const t = parseTarief(p.TARIEF_PER_UUR);
    const naam = String(p.BUURT || '').trim();
    if (!naam) continue;
    const mt = parseMaxTijd(p.MAX_PARKEE);
    const tijden = parseTijden(p.TARIEFTIJD);
    const z = {
      id: p.BELZONE == null ? 0 : Number(p.BELZONE), naam, klasse: zoneKlasse(naam, t ? t.cent : 0),
      cent: t ? t.cent : 0, introMin: t ? t.introMin : 0, introCent: t ? t.introCent : 0,
      maxMin: mt.min, dagMax: mt.dag || parseDagMax(p.TARIEFTIJD) || parseDagMax(p.MAX_PARKEE), vergunning: mt.vergunning,
      tijden, open24: /24 uur open/i.test(p.OPENINGSTI || ''),
    };
    // een belzone kan uit meer vlakken bestaan (Binnenstad-Oost heeft er twee): de eerste telt voor de index, de rest deelt het getal
    if (!zoneIdx.has(z.id) || z.id === 0) { zoneIdx.set(z.id, zones.length); zones.push(z); }
  }
  const cellen = {};
  const tel = { vakken: 0, plekken: 0, groep: {}, vorm: {}, zonder_zone: 0 };
  for (const f of vakken) {
    const p = f.properties;
    const g = GROEP_VAN[p.GROEPERING] || 'overig';
    const so = SOORT_VAN[p.SOORT] || 'onbekend';
    const soortIdx = SOORTEN.indexOf(so);
    const mark = p.MARKERING === 'gemarkeerd' ? 1 : 0;
    const informeel = p.TYPE === 'informeel' ? 1 : 0;
    const kind = GROEPEN.indexOf(g) + 16 * soortIdx + 64 * mark + 256 * informeel;
    const zi = p.BELZONE != null && zoneIdx.has(Number(p.BELZONE)) ? zoneIdx.get(Number(p.BELZONE)) : -1;
    const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((c) => c[0]) : [f.geometry.coordinates[0]];
    tel.vakken++;
    for (const ring of polys) {
      const P = ring.slice(0, -1).map(([rx, ry]) => rdToWorld(rx, ry));
      if (P.length < 3) continue;
      for (const q of plekkenIn(P, so)) {
        zetPlek(cellen, q.x, q.y, q.ang, kind, zi);
        tel.plekken++; tel.groep[g] = (tel.groep[g] || 0) + 1; tel.vorm[so] = (tel.vorm[so] || 0) + 1;
        if (zi < 0) tel.zonder_zone++;
      }
    }
  }
  const auto = [];
  for (const f of automaten) {
    const p = f.properties;
    const [x, y] = rdToWorld(f.geometry.coordinates[0], f.geometry.coordinates[1]);
    const zi = zoneIdx.has(Number(p.BELZONE)) ? zoneIdx.get(Number(p.BELZONE)) : -1;
    const t = parseTarief(p.TARIEF_PER_UUR);
    auto.push([Math.round(x * 10), Math.round(y * 10), zi, t ? t.cent : 0]);
  }
  tel.automaten = auto.length;
  tel.zones = zones.length;
  tel.schilwijken = schil.length;
  tel.schil_tarieven = [...new Set(schil.map((s) => s.properties.KOSTEN))];
  return { zones, cellen, automaten: auto, tel };
}

// ---- OSM ----
const LOT_TYPE = ['surface', 'street_side', 'multi-storey', 'underground', 'lane', 'garage', 'carports', 'rooftop', 'layby', 'onbekend'];
const ACCESS = ['yes', 'public', 'customers', 'permissive', 'private', 'permit', 'no', 'delivery', 'destination', 'onbekend'];
function maxstayMin(s) {
  const m = /(\d+(?:[.,]\d+)?)\s*(min|h|hour|uur|d|day)?/i.exec(String(s || ''));
  if (!m) return 0;
  const n = Number(m[1].replace(',', '.'));
  const u = (m[2] || 'h').toLowerCase();
  return Math.round(n * (u.startsWith('m') ? 1 : u.startsWith('d') ? 1440 : 60));
}
export function bouwOsm(raw, gemCellen) {
  const toW = (flat) => { const o = []; for (let i = 0; i + 1 < flat.length; i += 2) o.push(wgsToWorld(flat[i], flat[i + 1])); return o; };
  // de bestaande plekken van de gemeente (om dubbelen te laten vallen): centra in een rooster van 3 m
  const rooster = new Set();
  for (const [k, v] of Object.entries(gemCellen)) {
    const [cx, cy] = k.split(',').map(Number);
    for (let i = 0; i < v.length; i += 5) rooster.add(Math.round((cx * CEL + v[i] / 10) / 3) + '|' + Math.round((cy * CEL + v[i + 1] / 10) / 3));
  }
  const cellen = {}, lots = [], fiets = [], laad = [], verbod = [], motor = [];
  const tel = { plekken_osm: 0, dubbel: 0, parkeerterreinen: 0, fietsstalling: 0, laadpunt: 0, verbod_segmenten: 0, toegang: 0, motor: 0 };
  const lotTel = {};
  for (const e of raw.lots) {
    const t = e.t, am = t.amenity;
    const P = toW(e.poly);
    if (P.length < 3) continue;
    if (am === 'parking_space') {
      const r = minRect(P);
      if (!r || r.L < 3 || r.L > 8 || r.W < 1.4 || r.W > 6) continue;
      const lang = Math.max(r.L, r.W) > 5.5 || Math.min(r.L, r.W) < 2.2;
      const kind = GROEPEN.indexOf('overig') + 16 * SOORTEN.indexOf(lang ? 'langs' : 'haaks') + 64;
      const ang = r.L >= r.W ? r.ang : r.ang + Math.PI / 2;
      if (rooster.has(Math.round(r.cx / 3) + '|' + Math.round(r.cy / 3))) { tel.dubbel++; continue; }
      zetPlek(cellen, r.cx, r.cy, ang, kind, -1); tel.plekken_osm++;
    } else if (am === 'parking') {
      const x = P.reduce((a, p) => a + p[0], 0) / P.length, y = P.reduce((a, p) => a + p[1], 0) / P.length;
      const area = shoelace(P);
      if (area < 20) continue;
      const ti = Math.max(0, LOT_TYPE.indexOf(t.parking || 'onbekend')), ai = Math.max(0, ACCESS.indexOf(t.access || 'onbekend'));
      const fee = t.fee === 'yes' || t['fee:conditional'] ? 1 : t.fee === 'no' ? 0 : 2;
      const flags = (t.park_ride && t.park_ride !== 'no' ? 1 : 0) | (t.supervised === 'yes' ? 2 : 0) | (t.covered === 'yes' ? 4 : 0) | (t.private === 'yes' ? 8 : 0);
      const cap = Number(t.capacity) || 0;
      lots.push([Math.round(x * 10), Math.round(y * 10), ti, cap, fee, maxstayMin(t.maxstay), ai, flags, Number(t['capacity:disabled']) || 0, Number(t['capacity:charging']) || 0,
        P.slice(0, 60).flatMap(([px, py]) => [Math.round((px - x) * 10), Math.round((py - y) * 10)])]);
      lotTel[LOT_TYPE[ti]] = (lotTel[LOT_TYPE[ti]] || 0) + 1; tel.parkeerterreinen++;
    } else if (am === 'bicycle_parking') {
      const x = P.reduce((a, p) => a + p[0], 0) / P.length, y = P.reduce((a, p) => a + p[1], 0) / P.length;
      fiets.push([Math.round(x * 10), Math.round(y * 10), Number(t.capacity) || 0]); tel.fietsstalling++;
    } else if (am === 'motorcycle_parking') { tel.motor++; } else if (am === 'charging_station') { const x = P.reduce((a, p) => a + p[0], 0) / P.length, y = P.reduce((a, p) => a + p[1], 0) / P.length; laad.push([Math.round(x * 10), Math.round(y * 10), Number(t.capacity) || 0]); tel.laadpunt++; }
  }
  // opritten (highway=service + service=driveway): een tot drie auto's per oprit, naar zijn lengte, langs de oprit (alleen het middenstuk)
  const OPRIT = GROEPEN.indexOf('oprit');
  tel.opritten = 0; tel.oprit_plekken = 0;
  for (const [la0, lo0, la1, lo1] of raw.opritten || []) {
    const [ax, ay] = wgsToWorld(la0, lo0), [bx, by] = wgsToWorld(la1, lo1);
    const L = Math.hypot(bx - ax, by - ay);
    tel.opritten++;
    if (L < 4 || L > 60) continue;
    const n = L < 7 ? 1 : L < 13 ? 2 : 3;
    const ux = (bx - ax) / L, uy = (by - ay) / L, ang = Math.atan2(uy, ux);
    for (let i = 0; i < n; i++) {
      const t = L / 2 + (i - (n - 1) / 2) * 5.5;
      zetPlek(cellen, ax + ux * t, ay + uy * t, ang, OPRIT, -1); tel.oprit_plekken++;
    }
  }
  for (const e of raw.points) {
    const t = e.t, [x, y] = wgsToWorld(e.p[0], e.p[1]);
    if (t.amenity === 'bicycle_parking') { fiets.push([Math.round(x * 10), Math.round(y * 10), Number(t.capacity) || 0]); tel.fietsstalling++; }
    else if (t.amenity === 'charging_station') { laad.push([Math.round(x * 10), Math.round(y * 10), Number(t.capacity) || 0]); tel.laadpunt++; }
    else if (t.amenity === 'parking_entrance') { tel.toegang++; }
    else if (t.amenity === 'parking') {
      const ti = Math.max(0, LOT_TYPE.indexOf(t.parking || 'onbekend')), ai = Math.max(0, ACCESS.indexOf(t.access || 'onbekend'));
      const fee = t.fee === 'yes' ? 1 : t.fee === 'no' ? 0 : 2;
      lots.push([Math.round(x * 10), Math.round(y * 10), ti, Number(t.capacity) || 0, fee, maxstayMin(t.maxstay), ai, (t.park_ride && t.park_ride !== 'no' ? 1 : 0), Number(t['capacity:disabled']) || 0, Number(t['capacity:charging']) || 0, []]);
      lotTel[LOT_TYPE[ti]] = (lotTel[LOT_TYPE[ti]] || 0) + 1; tel.parkeerterreinen++;
    } else if (t.amenity === 'motorcycle_parking') tel.motor++;
  }
  // wegen waar langs niet geparkeerd mag worden: "parking:*=no", "no_parking", "no_stopping" aan beide of een kant (een stuk per weg)
  for (const e of raw.lanes) {
    const both = Object.entries(e.t).some(([k, val]) => /^parking:(lane:|condition:)?both$/.test(k) && /^(no|no_parking|no_stopping)$/.test(val));
    if (!both) continue;
    const pts = toW(e.pts);
    verbod.push(pts.flatMap(([px, py]) => [Math.round(px * 10), Math.round(py * 10)]));
    tel.verbod_segmenten++;
  }
  return { cellen, lots, fiets, laad, verbod, tel: { ...tel, lotsPerType: lotTel } };
}

// ---- BGT: parkeervlakken (wegdeel met functie parkeervlak, CC0) naar plekken: een rij of rijen met gangpaden ----
// Strook smaller dan 4,5 m: een rij langsparkeerplekken; tot 10,5 m: een rij haakse plekken tegen een zijde; breder: dubbele rijen met een gangpad van 6 m.
export function terreinPlekken(P) {
  const r = minRect(P);
  if (!r) return [];
  const along = r.L >= r.W ? r.ang : r.ang + Math.PI / 2, short = Math.min(r.L, r.W), long = Math.max(r.L, r.W);
  const ux = Math.cos(along), uy = Math.sin(along), vx = -uy, vy = ux; // u: lange as, v: korte as
  const out = [];
  const zet = (u, v, ang) => { const x = r.cx + u * ux + v * vx, y = r.cy + u * uy + v * vy; if (inPoly(x, y, P)) out.push({ x, y, ang }); };
  if (short < 4.5) {
    if (short < 1.9 || long < 5) return [];
    const n = Math.floor(long / 6);
    for (let i = 0; i < n; i++) zet((i + 0.5) * (long / n) - long / 2, 0, along);
    return out;
  }
  const rijen = []; // v-posities van het midden van een rij
  if (short < 10.5) rijen.push(-short / 2 + 2.5);
  else {
    let v = -short / 2;
    while (v + 5 <= short / 2 + 0.01) {
      rijen.push(v + 2.5); v += 5;
      if (v + 5 <= short / 2 + 0.01) { rijen.push(v + 2.5); v += 5; }
      v += 6;
    }
  }
  const n = Math.floor(long / 2.5);
  for (const v of rijen) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * (long / n) - long / 2;
    // beide uiteinden van de plek in het vlak
    const x1 = r.cx + u * ux + (v - 2.2) * vx, y1 = r.cy + u * uy + (v - 2.2) * vy, x2 = r.cx + u * ux + (v + 2.2) * vx, y2 = r.cy + u * uy + (v + 2.2) * vy;
    if (inPoly(x1, y1, P) && inPoly(x2, y2, P)) zet(u, v, along + Math.PI / 2);
  }
  return out.slice(0, 400);
}
export function bouwBgt(bgtDir, bestaand) {
  const wegdeel = path.join(bgtDir, 'wegdeel');
  const rooster = new Map(), sleutel = (x, y) => Math.round(x / 3) + '|' + Math.round(y / 3);
  const voeg = (x, y) => { const k = sleutel(x, y); (rooster.get(k) || rooster.set(k, []).get(k)).push(x, y); };
  for (const cellen of bestaand) for (const [k, v] of Object.entries(cellen)) { const [cx, cy] = k.split(',').map(Number); for (let i = 0; i < v.length; i += 5) voeg(cx * CEL + v[i] / 10, cy * CEL + v[i + 1] / 10); }
  const dichtbij = (x, y) => { const gx = Math.round(x / 3), gy = Math.round(y / 3); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = rooster.get((gx + i) + '|' + (gy + j)); if (a) for (let q = 0; q < a.length; q += 2) if ((a[q] - x) ** 2 + (a[q + 1] - y) ** 2 < 4.84) return true; } return false; };
  const cellen = {}, tel = { vlakken: 0, plekken: 0, dubbel: 0, vlakken_gedekt: 0, tegels: 0, kleiner_dan_10: 0 };
  const kind = GROEPEN.indexOf('overig') + 16 * SOORTEN.indexOf('haaks') + 64;
  const kindLangs = GROEPEN.indexOf('overig') + 16 * SOORTEN.indexOf('langs') + 64;
  for (const f of fs.readdirSync(wegdeel).sort()) {
    tel.tegels++;
    const t = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(wegdeel, f))).toString('utf8'));
    for (const q of t.features) {
      if (q.f !== 'parkeervlak') continue;
      const P = q.p[0];
      if (!P || P.length < 4 || shoelace(P) < 10) { tel.kleiner_dan_10++; continue; }
      tel.vlakken++;
      const kand = terreinPlekken(P);
      if (!kand.length) continue;
      const vrij = kand.filter((c) => !dichtbij(c.x, c.y));
      if (vrij.length < kand.length * 0.6) { tel.vlakken_gedekt++; tel.dubbel += kand.length - vrij.length; continue; } // al gedekt door de gemeente of OSM
      const strook = minRect(P).W < 4.5 || minRect(P).L < 4.5;
      for (const c of vrij) { zetPlek(cellen, c.x, c.y, c.ang, strook ? kindLangs : kind, -1); voeg(c.x, c.y); tel.plekken++; }
      tel.dubbel += kand.length - vrij.length;
    }
  }
  return { cellen, tel };
}

function bewaar(pad, data) {
  fs.mkdirSync(path.dirname(pad), { recursive: true });
  fs.writeFileSync(pad, zlib.gzipSync(Buffer.from(JSON.stringify(data)), { level: 9 }));
  return (fs.statSync(pad).size / 1024).toFixed(0) + ' kB gz';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!dir) { console.error('gebruik: build_parkeren.mjs <cachemap> [--osm=pad] [--uit=map]'); process.exit(1); }
  const lees = (n) => JSON.parse(fs.readFileSync(path.join(dir, n + '.json'), 'utf8')).features;
  const feats = { vakken: lees('Parkeervakken_gemeente_Groningen'), zones: lees('Parkeerzones_gemeente_Groningen'), automaten: lees('Parkeerautomaten_gemeente_Groningen'), schil: lees('Schilwijk_parkeren_gemeente_Groningen') };
  const g = bouwGemeente(feats);
  const datum = new Date().toISOString().slice(0, 10);
  const gem = {
    bron: 'Gemeente Groningen open data (WFS maps.groningen.nl/geoserver/geo_info: Parkeervakken, Parkeerzones, Parkeerautomaten, Schilwijk parkeren), CC BY 4.0',
    opgehaald: datum, kader: 'rd-new-wereld (EPSG:28992 naar spelkader, y zuidwaarts), cellen van 256 m, decimeters vanaf de celhoek',
    plek: '[dx, dy, hoek 0..179 (as van de auto), soort, zone-index of -1]; soort = groep + 16 * vorm + 64 * markering + 256 * informeel',
    groepen: GROEPEN, vormen: SOORTEN, cel: CEL,
    tarieven: 'De tarieven, maximale duur en tijden komen uit de bron (Parkeerzones); de bedragen van een naheffing zijn benaderd (zie parkeerbeleid.js)',
    zones: g.zones, automaten: g.automaten, aantallen: g.tel, cellen: g.cellen,
  };
  console.log('gemeente:', bewaar(path.join(uitDir, 'parkeren_groningen.json.gz'), gem), JSON.stringify(g.tel));
  if (fs.existsSync(osmRaw)) {
    const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(osmRaw)).toString('utf8'));
    const o = bouwOsm(raw, g.cellen);
    const osm = {
      bron: 'OpenStreetMap-bijdragers (ODbL), Geofabrik-extract van de provincie Groningen', opgehaald: datum, kader: 'spelkader, cellen van 256 m, decimeters',
      plek: 'zelfde vorm als parkeren_groningen.json.gz; zone is altijd -1', cel: CEL,
      terrein: '[x dm, y dm, type, capaciteit, betaald (0 nee, 1 ja, 2 onbekend), max verblijf min, toegang, vlaggen (1 P+R, 2 toezicht, 4 overdekt, 8 privé), invalide, laadpunten, omtrek [dx,dy] dm]',
      typen: LOT_TYPE, toegang: ACCESS, fiets: '[x dm, y dm, capaciteit]', laad: '[x dm, y dm, capaciteit]', verbod: 'polylijnen [x,y,...] dm langs wegen met parking:both=no',
      aantallen: o.tel, cellen: o.cellen, terreinen: o.lots, fietsstallingen: o.fiets, laadpunten: o.laad, verboden: o.verbod,
    };
    console.log('osm:', bewaar(path.join(uitDir, 'parkeren_osm.json.gz'), osm), JSON.stringify(o.tel));
  } else console.log('geen OSM-ruwbestand op', osmRaw);
  const bgtDir = opt('bgt', '');
  if (bgtDir && fs.existsSync(bgtDir)) {
    const osmCellen = fs.existsSync(path.join(uitDir, 'parkeren_osm.json.gz')) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(uitDir, 'parkeren_osm.json.gz'))).toString('utf8')).cellen : {};
    const o2 = bouwBgt(bgtDir, [g.cellen, osmCellen]);
    const bgt = { bron: 'Basisregistratie Grootschalige Topografie (BGT, PDOK, CC0): wegdeel met functie parkeervlak', opgehaald: datum, kader: 'spelkader, cellen van 256 m, decimeters', plek: 'zelfde vorm als parkeren_groningen.json.gz; zone is altijd -1; rijen en gangpaden gelegd door build_parkeren.mjs (aanname)', cel: CEL, aantallen: o2.tel, cellen: o2.cellen };
    console.log('bgt:', bewaar(path.join(uitDir, 'parkeren_bgt.json.gz'), bgt), JSON.stringify(o2.tel));
  }
}
