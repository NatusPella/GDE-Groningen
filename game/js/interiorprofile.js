// Het gebouwprofiel zoals de interieurs het nodig hebben (opdracht eigenaar 19-12, "interieurs overal waar die passen"; epic #1150):
//   gebouwprofiel(b) -> { type, tijdperk, lagen, oppervlak, woningen, bouwvorm, monument }
// Puur en deterministisch uit de rijvelden van de tegel (OSM type, BAG year/vo/bk/mon, hoogte en de gevel); er wordt niets opgeslagen
// (INTERIEUR-PERFORMANCE eis 1). Dit is de adapter naar het gebouwprofiel van de realisme-squad (buildingprofile.js, docs/GEBOUWEN-REALISME.md,
// nog niet in deze branch): dezelfde regel voor het tijdperk (een rijksmonument telt als voor 1900, anders eraOf(year) uit buildingtype.js).
// Komt dat profiel in main, dan geeft setBuildingProfileSource(buildingProfile) het als bron; de velden hieronder blijven de interface.
// Samen spelen: alleen wereldgegevens, dus elke speler krijgt hetzelfde profiel.
import { eraOf } from './buildingtype.js';

let source = null; // (b, cx, cy) -> { era?, kind? } of de realisme-squad, when it is merged
export function setBuildingProfileSource(fn) { source = typeof fn === 'function' ? fn : null; }

// the area of the footprint (m2), shoelace over b.pts (closed or open ring)
export function footprintArea(pts) {
  if (!pts || pts.length < 3) return 0;
  let a = 0;
  const n = pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1] ? pts.length - 1 : pts.length;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a) / 2;
}

export function gebouwprofiel(b) {
  if (!b) return { type: 'yes', tijdperk: 0, lagen: 1, oppervlak: 0, woningen: 0, bouwvorm: null, monument: false };
  let ext = null;
  if (source) { try { const bb = b.bounds; ext = source(b, bb ? (bb[0] + bb[2]) / 2 : 0, bb ? (bb[1] + bb[3]) / 2 : 0); } catch (e) { ext = null; } }
  const tijdperk = ext && Number.isFinite(ext.era) ? ext.era : b.mon ? 1 : eraOf(b.year);
  const en = b.entrance || null;
  const lagen = Math.max(1, Math.min(30, (b.lv > 0 ? b.lv : 0) || (en && en.floors) || Math.round((b.hm || b.h * 3 || 3) / 3.1) || 1));
  return {
    type: b.type || 'yes',
    tijdperk,
    lagen,
    oppervlak: Math.round(footprintArea(b.pts) * 10) / 10,
    woningen: Math.max(0, b.vo | 0),
    bouwvorm: b.bk || null,
    monument: !!b.mon,
  };
}
