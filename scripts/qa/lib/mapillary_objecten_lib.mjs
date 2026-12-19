// Mapillary-wereldcontrole, deel 1 (docs/MAPILLARY-QA.md): objecten uit de Mapillary-kaartdata tegen de objecten van het spel.
// Puur en deterministisch: geen netwerk, geen token, geen bestanden (behalve de wereldlezer onderaan). Alleen voor de ONTWIKKELING.
// Bron: Mapillary-bijdragers, CC BY-SA 4.0 (bronvermelding in elk rapport). Geen afbeeldingen.
import { wgsToRd } from '../../../game/js/rdnew.js';

export const BRON = 'Mapillary-bijdragers (CC BY-SA 4.0), https://www.mapillary.com';
export const STRAAL = 6;          // m: een echt object en een spelobject binnen deze afstand horen bij elkaar
export const WAARNEEMBAAR = 40;   // m: een spelobject telt als "waarneembaar" als er binnen deze afstand iets door Mapillary is gezien

// De klassen. mly: reguliere expressie op object_value zonder --gN; game: de FURNITURE-soorten van de tegels (streetfurniture.js);
// dedupe: straal (m) waarbinnen Mapillary-waarnemingen van dezelfde klasse als een object tellen. game: [] = geen spelcategorie in de tegels.
export const KLASSEN = [
  { id: 'lantaarn', nl: 'Lantaarnpaal', mly: /^object--street-light$/, game: ['lamp'], dedupe: 3, noot: 'het spel zet geen regellantaarns (GAME_OPTS lamps: false); alleen gemapte lantaarns tellen' },
  { id: 'paal', nl: 'Paal / nutspaal', mly: /^object--support--(utility-pole|pole)$/, game: [], dedupe: 3 },
  { id: 'verkeerslicht', nl: 'Verkeerslicht', mly: /^object--traffic-light--/, game: ['signals'], dedupe: 8 },
  { id: 'bank', nl: 'Bank', mly: /^object--bench$/, game: ['bench'], dedupe: 1.5 },
  { id: 'afvalbak', nl: 'Afvalbak', mly: /^object--trash-can$/, game: ['bin', 'afvalzuil'], dedupe: 1.5 },
  { id: 'fietsrek', nl: 'Fietsenrek', mly: /^object--bike-rack$/, game: ['bikerack'], dedupe: 3 },
  { id: 'brandkraan', nl: 'Brandkraan', mly: /^object--fire-hydrant$/, game: [], dedupe: 2 },
  { id: 'brievenbus', nl: 'Brievenbus', mly: /^object--mailbox$/, game: ['postbox', 'brievenbus'], dedupe: 1.5 },
  { id: 'bushalte', nl: 'Bushalte / abri', mly: /^object--(bus-stop|shelter)$/, game: ['stop', 'shelter'], dedupe: 5, geenBron: true },
  { id: 'zebrapad', nl: 'Zebrapad / oversteek', mly: /^(marking--discrete--crosswalk-zebra|construction--flat--crosswalk-plain)$/, game: ['crossing'], dedupe: 8 },
  { id: 'haaientanden', nl: 'Haaientanden (voorrang)', mly: /^marking--discrete--give-way-(row|single)$/, game: ['giveway'], dedupe: 5 },
  { id: 'stopstreep', nl: 'Stopstreep', mly: /^marking--discrete--stop-line$/, game: [], dedupe: 4 },
  { id: 'pijl', nl: 'Wegpijl', mly: /^marking--discrete--arrow--/, game: [], dedupe: 3 },
  { id: 'vangrail', nl: 'Vangrail', mly: /^(object--guard-rail|construction--barrier--guard-rail)$/, game: ['guard_rail'], dedupe: 6, geenBron: true },
  { id: 'hek', nl: 'Hek', mly: /^(object--fence|construction--barrier--fence)$/, game: ['fence'], dedupe: 6, geenBron: true },
  { id: 'paaltje', nl: 'Paaltje', mly: /^(object--bollard|construction--barrier--bollard)$/, game: ['bollard'], dedupe: 1.5, geenBron: true },
  { id: 'verkeersbord', nl: 'Verkeersbord', mly: /^object--traffic-sign--(front|direction-front|information-parking|information-bus-stop)$/, game: ['bord30', 'voorrangsbord'], dedupe: 2, noot: 'alleen de 30- en voorrangsborden van het straatdetail; de overige borden (roadsignrules) zijn niet meegeteld' },
  { id: 'spiegel', nl: 'Verkeersspiegel', mly: /^object--(traffic-mirror|mirror)$/, game: [], dedupe: 3 },
  { id: 'camera', nl: 'Camera', mly: /^object--cctv-camera$/, game: [], dedupe: 3 },
  { id: 'laadpaal', nl: 'Laadpaal', mly: /^object--(ev-charging-station|charging-station)$/, game: ['laadpaal'], dedupe: 3, geenBron: true },
  { id: 'parkeermeter', nl: 'Parkeerautomaat', mly: /^object--parking-meter$/, game: ['parkeerautomaat'], dedupe: 2 },
  { id: 'reclame', nl: 'Reclame / winkelbord', mly: /^object--(sign--advertisement|sign--store|billboard|banner)$/, game: [], dedupe: 3 },
  { id: 'putdeksel', nl: 'Putdeksel', mly: /^object--manhole$/, game: [], dedupe: 1.5 },
  { id: 'kolk', nl: 'Straatkolk', mly: /^object--catch-basin$/, game: [], dedupe: 1.5 },
  { id: 'kegel', nl: 'Verkeerskegel / afzetting', mly: /^(object--traffic-cone|construction--barrier--temporary)$/, game: [], dedupe: 2 },
  { id: 'kast', nl: 'Verdeelkast', mly: /^object--junction-box$/, game: ['kabelkast'], dedupe: 2 },
];
export const KLASSE = Object.fromEntries(KLASSEN.map((k) => [k.id, k]));
// de object_values die we bij Mapillary opvragen (jokers staan toe)
export const OBJECT_VALUES = 'object--*,marking--discrete--*,construction--flat--crosswalk-plain,construction--barrier--*';

export const baseClass = (v) => String(v || '').replace(/--g\d+$/i, '');
export function klasseVan(value) {
  const b = baseClass(value);
  for (const k of KLASSEN) if (k.mly.test(b)) return k.id;
  return null;
}

// Een ruwe map_feature -> { klas, cls, rx, ry, last } of null. Geen bijdrager, geen beeld.
export function parseFeature(f) {
  if (!f || !f.geometry || !Array.isArray(f.geometry.coordinates)) return null;
  const [lon, lat] = f.geometry.coordinates;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lat < 52 || lat > 54 || lon < 5.5 || lon > 8) return null;
  const [rx, ry] = wgsToRd(lat, lon);
  const last = f.last_seen_at ? Date.parse(String(f.last_seen_at).replace(/\+0000$/, 'Z')) : NaN;
  return { klas: klasseVan(f.object_value), cls: baseClass(f.object_value), rx: Math.round(rx * 10) / 10, ry: Math.round(ry * 10) / 10, last: Number.isFinite(last) ? last : null };
}

// ---------------------------------------------------------------- ruimtelijk raster
export class Raster {
  constructor(cel = 20) { this.cel = cel; this.m = new Map(); }
  add(p) { const k = Math.floor(p.x / this.cel) + ',' + Math.floor(p.y / this.cel); (this.m.get(k) || this.m.set(k, []).get(k)).push(p); }
  // dichtstbijzijnde punt binnen r (m) -> { p, d } of null
  naaste(x, y, r) {
    let best = null, bd = r;
    const c = this.cel, a = Math.floor((x - r) / c), b = Math.floor((x + r) / c), e = Math.floor((y - r) / c), f = Math.floor((y + r) / c);
    for (let i = a; i <= b; i++) for (let j = e; j <= f; j++) for (const p of this.m.get(i + ',' + j) || []) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd || (d === bd && best && (p.x < best.x || (p.x === best.x && p.y < best.y)))) { bd = d; best = p; }
    }
    return best ? { p: best, d: bd } : null;
  }
}
const maakRaster = (pts, cel) => { const r = new Raster(cel); for (const p of pts) r.add(p); return r; };

// ontdubbelen: dezelfde klasse binnen r m is een object; deterministisch (gesorteerd op positie)
export function dedupe(punten, r) {
  const sorted = punten.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const ras = new Raster(Math.max(r * 2, 2)), out = [];
  for (const p of sorted) { if (ras.naaste(p.x, p.y, r)) continue; ras.add(p); out.push(p); }
  return out;
}

// Spelregels (FURNITURE-rijen van de tegels, wereldcoordinaten) -> [{ kind, x, y (RD), gid }]; lijnen (hek, vangrail) worden om de 8 m bemonsterd.
const LIJNEN = new Set(['fence', 'guard_rail', 'hedge', 'noise']);
export function rijenNaarObjecten(rows, worldToRd) {
  const out = [];
  for (const r of rows || []) {
    const pts = r.pts || [];
    if (!pts.length) continue;
    if (LIJNEN.has(r.k) && pts.length > 1) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = worldToRd(pts[i][0], pts[i][1]), [bx, by] = worldToRd(pts[i + 1][0], pts[i + 1][1]);
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 8));
        for (let s = 0; s < n; s++) out.push({ kind: r.k, x: ax + ((bx - ax) * (s + 0.5)) / n, y: ay + ((by - ay) * (s + 0.5)) / n, gid: r.gid });
      }
    } else { const [x, y] = worldToRd(pts[0][0], pts[0][1]); out.push({ kind: r.k, x, y, gid: r.gid }); }
  }
  return out;
}

// ---------------------------------------------------------------- vergelijking
// foutverdeling in vakjes van 0,5 m tot 6 m (12 vakjes), zodat gebieden samengevoegd kunnen worden
const histogram = (fouten) => { const h = new Array(12).fill(0); for (const d of fouten) h[Math.min(11, Math.floor(d / 0.5))]++; return h; };
const mediaan = (a) => { if (!a.length) return null; const s = a.slice().sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };
const rond = (v, n = 1) => (v === null || v === undefined ? null : Math.round(v * 10 ** n) / 10 ** n);

// real: [{ klas, rx, ry }] (alle klassen, ruw); game: [{ kind, x, y }]; bbox [x0,y0,x1,y1] in RD (voor de rand: alleen wat erin ligt)
// -> { perKlas: { id: {...} }, onbekend: n, totaalReal, totaalGame }
export function vergelijk(real, game, { straal = STRAAL, waarneembaar = WAARNEEMBAAR, bbox = null, topN = 12 } = {}) {
  const inBox = (x, y) => !bbox || (x >= bbox[0] && x <= bbox[2] && y >= bbox[1] && y <= bbox[3]);
  const reals = real.filter((r) => inBox(r.rx, r.ry));
  const games = game.filter((g) => inBox(g.x, g.y));
  const alleReal = maakRaster(reals.map((r) => ({ x: r.rx, y: r.ry })), 40);
  const perKlas = {};
  let onbekend = 0;
  for (const k of KLASSEN) {
    const eigen = dedupe(reals.filter((r) => r.klas === k.id).map((r) => ({ x: r.rx, y: r.ry })), k.dedupe);
    const spel = games.filter((g) => k.game.includes(g.kind)).map((g) => ({ x: g.x, y: g.y, gid: g.gid, kind: g.kind }));
    const meetbaar = k.game.length > 0;
    const rGame = maakRaster(spel, 20), rReal = maakRaster(eigen, 20);
    const gedekt = [], fouten = [], gemist = [];
    for (const p of eigen) {
      const n = rGame.naaste(p.x, p.y, straal);
      if (n) { gedekt.push(p); fouten.push(n.d); } else if (meetbaar) { const w = rGame.naaste(p.x, p.y, 40); gemist.push({ x: p.x, y: p.y, afstand: w ? rond(w.d) : null, soort: 'ontbreekt' }); }
    }
    const extra = [];
    let ok = 0, waar = 0, waarOk = 0;
    for (const g of spel) {
      const n = rReal.naaste(g.x, g.y, straal);
      const w = alleReal.naaste(g.x, g.y, waarneembaar) !== null;
      if (n) ok++;
      if (w) { waar++; if (n) waarOk++; }
      if (!n && w) { const v = rReal.naaste(g.x, g.y, 40); extra.push({ x: g.x, y: g.y, afstand: v ? rond(v.d) : null, soort: 'extra' }); }
    }
    const ver = (a) => a.sort((p, q) => (q.afstand === null ? 99 : q.afstand) - (p.afstand === null ? 99 : p.afstand) || p.x - q.x || p.y - q.y);
    perKlas[k.id] = {
      nl: k.nl, noot: k.noot || null, geenBron: !!k.geenBron, meetbaar,
      echt: eigen.length, spel: spel.length,
      dekking: meetbaar && eigen.length ? rond(gedekt.length / eigen.length, 3) : null,
      precisie: meetbaar && spel.length ? rond(ok / spel.length, 3) : null,
      precisieWaarneembaar: meetbaar && waar ? rond(waarOk / waar, 3) : null,
      waarneembaar: waar,
      mediaanFout: rond(mediaan(fouten), 2), p90Fout: rond(pct(fouten, 90), 2),
      nGedekt: gedekt.length, nOk: ok, nWaar: waar, nWaarOk: waarOk, foutHist: histogram(fouten),
      afwijkingen: ver(gemist).slice(0, topN).concat(ver(extra).slice(0, topN)),
      nGemist: gemist.length, nExtra: extra.length,
    };
  }
  for (const r of reals) if (!r.klas) onbekend++;
  return { perKlas, onbekend, totaalReal: reals.length, totaalGame: games.length };
}

// ---------------------------------------------------------------- weergave
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const pctTekst = (v) => (v === null || v === undefined ? 'n.v.t.' : Math.round(v * 100) + '%');

// Een klein kaartje (SVG) rond (cx, cy) met halve breedte `half` m: echte punten (blauwe ring), spelpunten (oranje vlak), het onderwerp (rood kruis).
export function kaartje({ cx, cy, half = 40, real = [], game = [], maat = 180 }) {
  const f = maat / (half * 2), X = (x) => ((x - cx + half) * f).toFixed(1), Y = (y) => ((cy + half - y) * f).toFixed(1);
  const inn = (x, y) => Math.abs(x - cx) <= half && Math.abs(y - cy) <= half;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${maat}" height="${maat}" viewBox="0 0 ${maat} ${maat}" role="img" aria-label="Kaartje rond RD ${Math.round(cx)}, ${Math.round(cy)}"><rect width="${maat}" height="${maat}" fill="#f4f1e8" stroke="#999"/>`;
  s += `<circle cx="${maat / 2}" cy="${maat / 2}" r="${(STRAAL * f).toFixed(1)}" fill="none" stroke="#bbb" stroke-dasharray="3 3"/>`;
  for (const p of game) if (inn(p.x, p.y)) s += `<rect x="${(+X(p.x) - 3).toFixed(1)}" y="${(+Y(p.y) - 3).toFixed(1)}" width="6" height="6" fill="#e07a1f"/>`;
  for (const p of real) if (inn(p.x, p.y)) s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4" fill="none" stroke="#1f5fbf" stroke-width="2"/>`;
  s += `<path d="M${maat / 2 - 6} ${maat / 2 - 6}l12 12m0-12l-12 12" stroke="#c00" stroke-width="2"/>`;
  return s + '</svg>';
}

// WGS84 voor een kaartcoordinaat in de tekst (alleen weergave)
export const rdTekst = (x, y) => `RD ${Math.round(x)}, ${Math.round(y)}`;
export { esc, mediaan };

// Gebieden samentellen (de provincie in blokken): sommen van de tellers; mediaan en P90 uit de foutverdeling (vakjes van 0,5 m)
export function somKlassen(lijst) {
  const uit = {};
  for (const g of lijst) for (const [id, c] of Object.entries(g.perKlas)) {
    const t = uit[id] || (uit[id] = { nl: c.nl, noot: c.noot, geenBron: c.geenBron, meetbaar: c.meetbaar, echt: 0, spel: 0, nGedekt: 0, nOk: 0, nWaar: 0, nWaarOk: 0, nGemist: 0, nExtra: 0, foutHist: new Array(12).fill(0), afwijkingen: [] });
    for (const k of ['echt', 'spel', 'nGedekt', 'nOk', 'nWaar', 'nWaarOk', 'nGemist', 'nExtra']) t[k] += c[k];
    c.foutHist.forEach((v, i) => { t.foutHist[i] += v; });
    t.afwijkingen.push(...c.afwijkingen);
  }
  for (const t of Object.values(uit)) {
    t.dekking = t.meetbaar && t.echt ? rond(t.nGedekt / t.echt, 3) : null;
    t.precisie = t.meetbaar && t.spel ? rond(t.nOk / t.spel, 3) : null;
    t.precisieWaarneembaar = t.meetbaar && t.nWaar ? rond(t.nWaarOk / t.nWaar, 3) : null;
    const tot = t.foutHist.reduce((a, b) => a + b, 0), kwant = (q) => { if (!tot) return null; let a = 0; for (let i = 0; i < 12; i++) { a += t.foutHist[i]; if (a >= q * tot) return (i + 0.5) * 0.5; } return 6; };
    t.mediaanFout = kwant(0.5); t.p90Fout = kwant(0.9);
    t.afwijkingen = t.afwijkingen.sort((a, b) => (b.afstand === null ? 99 : b.afstand) - (a.afstand === null ? 99 : a.afstand) || a.x - b.x || a.y - b.y).slice(0, 12);
  }
  return uit;
}
